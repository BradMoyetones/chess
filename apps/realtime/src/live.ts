// Una partida en vivo: el actor que la lleva. Usa el mismo @chess-fw/core que el navegador (una jugada ilegal no entra),
// lleva el reloj con su temporizador y decide el final. Lo que cambia la partida se emite como evento numerado (`v`) a
// todos los conectados y queda en un registro para reponer a quien vuelve. Un cliente solo pide; nunca decide.
import { createGame, lineTo, remaining, type Color, type Ended } from "@chess-fw/core";
import type { ClientMessage, GameState, ServerMessage } from "@chess/contracts";
import type { GameRecord, GameStore, Ratings, Termination } from "./store.ts";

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
  /** Para tests y apagado: para el reloj */
  dispose(): void;
}

export function createLive(record: GameRecord, deps: { store: GameStore; now: () => number; onLog?: (error: unknown) => void }): Live {
  const { store, now } = deps;
  const log = deps.onLog ?? ((e) => console.error("[realtime]", e));
  const game = createGame({ clock: { initial: record.timeControl.base * 1000, increment: record.timeControl.increment * 1000 }, now });
  for (const uci of record.moves) game.move(uci); // retomar tras un reinicio (el reloj se repone en 4.4)

  const conns = new Map<Conn, Color | null>();
  const events: Event[] = [];
  let drawOffer: Color | null = null;
  let rematchOffer: Color | null = null;
  let ratings: Ratings | null = null;
  let rematching = false;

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

  // Todo final pasa por aquí (mate, ahogado, tiempo, abandono, tablas…): el core lo decide y lo avisa una sola vez
  game.on("end", (end: Ended) => {
    drawOffer = null;
    const termination = (end.termination === "other" ? "abort" : end.termination) as Termination;
    // Tras el evento de la jugada que lo causó, que el core emite justo antes
    queueMicrotask(async () => {
      try {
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
      // Ponerse al día: solo lo que falta si el registro lo tiene; si no (otro proceso, otro arranque), el estado entero
      if (since !== undefined && since > 0 && since <= events.length) for (const e of events.slice(since)) conn.send(e);
      else conn.send({ type: "state", v: events.length || 1, game: state(), you: color });
      if (color && !wasOnline) emit({ type: "presence", color, online: true });
    },

    leave(conn) {
      const color = conns.get(conn);
      conns.delete(conn);
      if (color && ![...conns.values()].includes(color)) emit({ type: "presence", color, online: false });
    },

    async handle(conn, message) {
      const color = colorOf(conn);
      const s = game.getSnapshot();
      const playing = s.status.kind === "playing";
      if (message.type === "hello" || message.type === "ping") return;
      if (!color) return error(conn, "not-player", "Estás mirando esta partida.");

      if (message.type === "rematch") {
        if (playing) return error(conn, "bad-message", "La partida sigue.");
        if (message.action === "offer" || message.action === "accept") {
          if (rematchOffer === other(color) && !rematching) {
            rematching = true;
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
          const after = game.getSnapshot();
          emit({ type: "move", uci: result.move.uci, san: result.move.san, clock: clockNow(), running: after.clock?.running ?? null });
          store.saveMove(record.id, result.move.uci, clockNow()).catch(log);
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

    dispose() {
      game.dispose();
    },
  };
}
