// Una partida en vivo: el actor que la lleva. Usa el mismo @chess-fw/core que el navegador (una jugada ilegal no entra),
// lleva el reloj con su temporizador y decide el final. Lo que cambia la partida se emite como evento numerado (`v`) a
// todos los conectados y queda en un registro para reponer a quien vuelve. Un cliente solo pide; nunca decide.
import { createGame, lineTo, remaining, type Color, type Ended } from "@chess-fw/core";
import { ABANDON_SECONDS, FIRST_MOVE_SECONDS, isQuickPhrase, type ChatLine, type ClientMessage, type GameState, type ServerMessage } from "@chess/contracts";
import { compensate, initialLag, type LagState } from "./lag.ts";
import type { GameRecord, GameStore, Ratings, StoredChat, Termination } from "./store.ts";

export interface Conn {
  readonly user: { readonly sub: string; readonly name: string };
  send(message: ServerMessage): void;
}

type Event = ServerMessage & { v: number };
type Unversioned<T> = T extends unknown ? Omit<T, "v"> : never;

const other = (c: Color): Color => (c === "white" ? "black" : "white");

export interface Live {
  readonly id: string;
  join(conn: Conn, since?: number): void;
  leave(conn: Conn): void;
  handle(conn: Conn, message: ClientMessage): Promise<void>;
  /** Terminada y sin nadie: el servidor la suelta y la próxima visita la carga de la base (con los dueños al día) */
  idle(): boolean;
  /** Para tests y apagado: para el reloj */
  dispose(): void;
}

export interface Timing {
  /** Tiempo para la primera jugada de cada uno; si no llega, la partida se aborta (como lichess) */
  readonly firstMoveMs: number;
  /** Tiempo desconectado tras el que se pierde por abandono */
  readonly abandonMs: number;
}
export const DEFAULT_TIMING: Timing = { firstMoveMs: FIRST_MOVE_SECONDS * 1000, abandonMs: ABANDON_SECONDS * 1000 };

/** Ritmo del chat: hasta CHAT_BURST mensajes por jugador en CHAT_WINDOW_MS */
export const CHAT_BURST = 5;
export const CHAT_WINDOW_MS = 10_000;

export function createLive(record: GameRecord, deps: { store: GameStore; now: () => number; timing?: Timing; onLog?: (error: unknown) => void }): Live {
  const { store, now } = deps;
  const timing = deps.timing ?? DEFAULT_TIMING;
  const log = deps.onLog ?? ((e) => console.error("[realtime]", e));
  const game = createGame({ clock: { initial: record.timeControl.base * 1000, increment: record.timeControl.increment * 1000 }, now });
  // Retomar tras un reinicio: las jugadas, el reloj donde iba y, si ya terminó, su final (antes de escuchar `end`)
  for (const uci of record.moves) game.move(uci);
  const restored = game.getSnapshot();
  // Terminada: el reloj queda quieto como quedó (si no, al recargarla seguiría corriendo hasta 0); por tiempo, el del que perdió en 0
  const ended = record.outcome;
  const flagged = ended?.termination === "timeout" && ended.result !== "1/2-1/2" ? (ended.result === "1-0" ? "black" : "white") : null;
  if (record.clock && restored.clock && restored.live.ply - lineTo(restored.tree, "")[0]!.ply >= 2)
    game.setClock({
      ...restored.clock,
      white: flagged === "white" ? 0 : record.clock.white,
      black: flagged === "black" ? 0 : record.clock.black,
      running: ended ? null : restored.live.turn,
      since: record.clock.at,
    });
  if (record.outcome) game.end(record.outcome.result, record.outcome.termination);

  const conns = new Map<Conn, Color | null>();
  const events: Event[] = [];
  let drawOffer: Color | null = null;
  let rematchOffer: Color | null = null;
  let ratings: Ratings | null = record.outcome?.ratings ?? null;
  let rematching = false;
  const lag: Record<Color, LagState> = { white: initialLag(), black: initialLag() };
  const timers = { first: undefined as ReturnType<typeof setTimeout> | undefined, white: undefined as ReturnType<typeof setTimeout> | undefined, black: undefined as ReturnType<typeof setTimeout> | undefined };
  const playedPlies = () => { const s = game.getSnapshot(); return s.live.ply - lineTo(s.tree, "")[0]!.ply; };
  const playing = () => game.getSnapshot().status.kind === "playing";

  // Chat: solo entre los dos jugadores. El historial se carga de la base la primera vez que alguien lo pide
  let chat: Promise<ChatLine[]> | null = null;
  const toLine = (r: StoredChat): ChatLine => ({ id: r.id, by: r.userId === record.white.id ? "white" : "black", text: r.text, at: r.at });
  const chatLines = () => (chat ??= store.chatOf(record.id).then((rows) => rows.map(toLine)));
  const chatSent: Record<Color, number[]> = { white: [], black: [] };
  const sendChats = (conn: Conn) =>
    Promise.all([chatLines(), store.chatOpen(record.white.id, record.black.id)])
      .then(([lines, open]) => conn.send({ type: "chats", lines, open }))
      .catch(log);
  // Quiénes miran (sin los jugadores; una persona con dos pestañas cuenta una vez), a todos los conectados
  const tellWatchers = () => {
    const names = [...new Map([...conns].filter(([, c]) => !c).map(([conn]) => [conn.user.sub, conn.user.name])).values()];
    for (const conn of conns.keys()) conn.send({ type: "watchers", names });
  };

  // Primera jugada de cada uno: si no llega a tiempo, se aborta (no cuenta para el rating)
  const armFirstMove = () => {
    clearTimeout(timers.first);
    const ply = playedPlies();
    if (ply < 2 && playing()) timers.first = setTimeout(() => playing() && playedPlies() === ply && game.abort(), timing.firstMoveMs);
  };
  armFirstMove();

  const emit = (message: Unversioned<ServerMessage>) => {
    const event = { ...message, v: events.length + 1 } as Event;
    events.push(event);
    for (const conn of conns.keys()) conn.send(event);
  };
  const colorOf = (conn: Conn): Color | null => (conn.user.sub === record.white.id ? "white" : conn.user.sub === record.black.id ? "black" : null);
  const clockNow = () => {
    const c = game.getSnapshot().clock!;
    return { white: remaining(c, "white", now()), black: remaining(c, "black", now()) };
  };

  // La última jugada guardándose: el final la espera, porque saveMove solo vale con la partida en juego y, sin esperar,
  // el cierre ganaba la carrera y el mate no quedaba en la base
  let saving: Promise<unknown> = Promise.resolve();

  // Todo final pasa por aquí (mate, ahogado, tiempo, abandono, tablas…): el core lo decide y lo avisa una sola vez
  game.on("end", (end: Ended) => {
    drawOffer = null;
    for (const t of Object.values(timers)) clearTimeout(t);
    const termination = (end.termination === "other" ? "abort" : end.termination) as Termination;
    // Tras el evento de la jugada que lo causó, que el core emite justo antes
    queueMicrotask(async () => {
      try {
        await saving;
        ratings = await store.finish(record.id, end.result, termination);
      } catch (error) {
        log(error);
      }
      emit({ type: "end", result: end.result, termination, ratings });
    });
  });

  const state = (): GameState => {
    const s = game.getSnapshot();
    const ended = s.status.kind === "ended" ? s.status : null;
    return {
      id: record.id,
      white: record.white,
      black: record.black,
      timeControl: record.timeControl,
      rated: record.rated,
      moves: lineTo(s.tree, s.livePath).slice(1).map((n) => n.uci!),
      clock: clockNow(),
      running: s.clock?.running ?? null,
      status: ended ? "ended" : "playing",
      result: ended?.result ?? "*",
      termination: ended ? ((ended.termination === "other" ? "abort" : ended.termination) as Termination) : null,
      drawOffer,
      rematchOffer,
      ratings,
    };
  };
  const error = (conn: Conn, code: Extract<ServerMessage, { type: "error" }>["code"], message: string) => conn.send({ type: "error", code, message });

  return {
    id: record.id,

    join(conn, since) {
      const color = colorOf(conn);
      const wasOnline = color && [...conns.values()].includes(color);
      conns.set(conn, color);
      if (color) clearTimeout(timers[color]); // volvió a tiempo
      // Ponerse al día: solo lo que falta si el registro lo tiene; si no (otro proceso, otro arranque), el estado entero
      if (since !== undefined && since > 0 && since <= events.length) for (const e of events.slice(since)) conn.send(e);
      else conn.send({ type: "state", v: events.length || 1, game: state(), you: color });
      if (color && !wasOnline) emit({ type: "presence", color, online: true });
      if (color) void sendChats(conn);
      tellWatchers();
    },

    leave(conn) {
      const color = conns.get(conn);
      conns.delete(conn);
      if (color === null) tellWatchers();
      if (color && ![...conns.values()].includes(color)) {
        emit({ type: "presence", color, online: false });
        // Si no vuelve, pierde por abandono (o se aborta si aún no se había jugado)
        if (playing()) timers[color] = setTimeout(() => {
          if (!playing() || [...conns.values()].includes(color)) return;
          if (playedPlies() < 2) game.abort();
          else game.end(color === "white" ? "0-1" : "1-0", "abandon");
        }, timing.abandonMs);
      }
    },

    async handle(conn, message) {
      const color = colorOf(conn);
      const s = game.getSnapshot();
      const playing = s.status.kind === "playing";
      if (message.type === "hello" || message.type === "ping" || message.type === "pool") return;
      if (!color) return error(conn, "not-player", "Estás mirando esta partida.");

      // El chat sigue abierto al terminar (el «buena partida» de después)
      if (message.type === "chat") {
        const t = now();
        const recent = chatSent[color].filter((at) => t - at < CHAT_WINDOW_MS);
        if (recent.length >= CHAT_BURST) return error(conn, "chat-rate", "Vas muy rápido: espera unos segundos.");
        // Se mira en cada mensaje: un bloqueo o un cambio de ajuste a mitad de partida cierra el chat al momento
        if (!(await store.chatOpen(record.white.id, record.black.id))) return error(conn, "chat-closed", "El chat de esta partida está cerrado.");
        // Con un invitado, los dos solo mandan frases rápidas (7.11)
        if ((record.white.guest || record.black.guest) && !isQuickPhrase(message.text)) return error(conn, "chat-closed", "Con un invitado solo se mandan frases rápidas.");
        chatSent[color] = [...recent, t];
        const lines = await chatLines(); // antes de guardar: si aún no estaba cargado, la línea nueva no sale dos veces
        const line = toLine(await store.saveChat(record.id, conn.user.sub, message.text));
        lines.push(line);
        for (const [c, col] of conns) if (col) c.send({ type: "chat", line });
        return;
      }

      if (message.type === "rematch") {
        if (playing) return error(conn, "bad-message", "La partida sigue.");
        if (message.action === "offer" || message.action === "accept") {
          if (rematchOffer === other(color) && !rematching) {
            rematching = true;
            // Nadie juega dos a la vez: si uno ya empezó otra, la revancha no va
            if ((await store.activeGame(record.white.id)) || (await store.activeGame(record.black.id))) {
              rematching = false;
              rematchOffer = null;
              emit({ type: "rematch", action: "decline", by: color });
              return error(conn, "bad-message", "Uno de los dos ya está jugando otra partida.");
            }
            rematchOffer = null;
            emit({ type: "next", game: await store.rematch(record) });
          } else if (!rematchOffer) {
            rematchOffer = color;
            emit({ type: "rematch", action: "offer", by: color });
          }
        } else if (rematchOffer === other(color)) {
          rematchOffer = null;
          emit({ type: "rematch", action: "decline", by: color });
        }
        return;
      }

      if (!playing) return error(conn, "ended", "La partida terminó.");
      const ply = s.live.ply - lineTo(s.tree, "")[0]!.ply;

      switch (message.type) {
        case "move": {
          if (message.ply !== ply) return; // repetida o vieja (reintento tras reconectar): ya está o ya no vale
          if (s.live.turn !== color) return error(conn, "not-your-turn", "No es tu turno.");
          const result = game.move(message.uci);
          if (!result.ok) return error(conn, "illegal", "Jugada no válida.");
          if (drawOffer === other(color)) drawOffer = null; // jugar es rechazar la oferta del rival
          // Lag: se devuelve al reloj de quien jugó lo que tardó en llegar, dentro de su cuota
          const { comp, next } = compensate(lag[color], message.lag ?? 0);
          lag[color] = next;
          const c = game.getSnapshot().clock;
          if (comp > 0 && c && game.getSnapshot().status.kind === "playing") game.setClock({ ...c, [color]: c[color] + comp });
          armFirstMove();
          const after = game.getSnapshot();
          emit({ type: "move", uci: result.move.uci, san: result.move.san, clock: clockNow(), running: after.clock?.running ?? null });
          saving = store.saveMove(record.id, result.move.uci, clockNow(), color).catch(log);
          return;
        }
        case "resign":
          return game.resign(color);
        case "abort":
          // Solo antes de que cada uno haya hecho su primera jugada
          if (ply >= 2) return error(conn, "bad-message", "Ya no se puede abortar.");
          return game.abort();
        case "draw":
          if (message.action === "decline") {
            if (drawOffer !== other(color)) return;
            drawOffer = null;
            return emit({ type: "draw", action: "decline", by: color });
          }
          if (drawOffer === other(color)) return game.draw(); // ofrecer cuando el otro ya ofreció = aceptar
          if (message.action === "accept" || drawOffer === color) return;
          drawOffer = color;
          return emit({ type: "draw", action: "offer", by: color });
      }
    },

    idle: () => !conns.size && !playing(),

    dispose() {
      for (const t of Object.values(timers)) clearTimeout(t);
      game.dispose();
    },
  };
}
