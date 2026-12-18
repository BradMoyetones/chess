// El servidor WebSocket de partidas en vivo. Al conectar exige el ticket firmado por el sitio (?ticket=…); el primer
// mensaje dice a qué partida entra (`hello`) y desde ahí cada mensaje validado va al actor de esa partida.
import { categoryOf, parseClient, TIME_CONTROLS } from "@chess/contracts";
import { verifyTicket } from "@chess/contracts/ticket";
import { WebSocketServer, type WebSocket } from "ws";
import { createLive, type Conn, type Live, type Timing } from "./live.ts";
import { createPool } from "./pool.ts";
import type { GameStore } from "./store.ts";

export interface RealtimeOptions {
  readonly port: number;
  readonly secret: string;
  readonly store: GameStore;
  readonly now?: () => number;
  readonly timing?: Timing;
  /** Cada cuánto se emparejan las colas (ms) */
  readonly poolWaveMs?: number;
  /** Cuánto espera tras cerrar el último canal personal antes de avisar «desconectado» (una recarga no cuenta) */
  readonly offlineGraceMs?: number;
}

/** Cada cuánto se renueva «última vez en línea» de quien tiene el sitio abierto */
const SEEN_EVERY_MS = 60_000;

export function createRealtimeServer({ port, secret, store, now = Date.now, timing, poolWaveMs = 1000, offlineGraceMs = 5000 }: RealtimeOptions) {
  const wss = new WebSocketServer({ port, maxPayload: 4 * 1024 });
  // Una sola carga por partida aunque entren dos a la vez
  const games = new Map<string, Promise<Live | null>>();
  const liveOf = (id: string) => {
    let live = games.get(id);
    if (!live) {
      live = store.load(id).then((record) => (record ? createLive(record, { store, now, ...(timing ? { timing } : {}) }) : null));
      games.set(id, live);
      void live.then((l) => !l && games.delete(id));
    }
    return live;
  };
  // Solo quien sale último la deja vacía, así que se suelta una vez; sin esto cada partida terminada queda en memoria
  const leaveLive = (l: Live | null, conn: Conn) => {
    l?.leave(conn);
    if (l?.idle()) (l.dispose(), games.delete(l.id));
  };

  // Emparejamiento: una oleada por intervalo; colores al azar; las dos personas reciben la partida nueva
  const pool = createPool<Conn>({ now });
  const waves = setInterval(() => {
    for (const [a, b] of pool.wave()) {
      const [white, black] = Math.random() < 0.5 ? [a, b] : [b, a];
      // Pudo empezar otra mientras esperaba (un reto aceptado): esa persona vuelve a ella y la otra sigue buscando
      Promise.all([store.activeGame(a.userId), store.activeGame(b.userId)])
        .then(([busyA, busyB]) => {
          if (!busyA && !busyB) return store.createGame({ white: { id: white.userId, name: white.conn.user.name }, black: { id: black.userId, name: black.conn.user.name }, timeControl: a.timeControl, rated: a.rated });
          for (const [s, busy] of [[a, busyA], [b, busyB]] as const) {
            if (busy) s.conn.send({ type: "pool", status: "busy", game: busy });
            else pool.join(s);
          }
          return null;
        })
        .then((game) => {
          if (game) for (const s of [a, b]) s.conn.send({ type: "pool", status: "paired", game });
        })
        .catch((error) => console.error("[realtime]", error));
    }
  }, poolWaveMs);

  // Canal personal: los sockets abiertos de cada persona. La presencia solo la ven sus amigos.
  const inbox = new Map<string, Set<Conn>>();
  const leaving = new Map<string, ReturnType<typeof setTimeout>>();
  const tellFriends = async (userId: string, online: boolean) => {
    for (const friend of await store.friendsOf(userId)) for (const c of inbox.get(friend) ?? []) c.send({ type: "friend", id: userId, online });
  };
  const openInbox = async (conn: Conn) => {
    const id = conn.user.sub;
    let mine = inbox.get(id);
    const arriving = !mine && !leaving.has(id);
    clearTimeout(leaving.get(id));
    leaving.delete(id);
    if (!mine) inbox.set(id, (mine = new Set()));
    mine.add(conn);
    const friends = await store.friendsOf(id);
    conn.send({ type: "friends", online: friends.filter((f) => inbox.has(f)) });
    if (arriving) await Promise.all([store.seen([id]), tellFriends(id, true)]);
  };
  const closeInbox = (conn: Conn) => {
    const id = conn.user.sub, mine = inbox.get(id);
    if (!mine?.delete(conn) || mine.size) return;
    inbox.delete(id);
    leaving.set(
      id,
      setTimeout(() => {
        leaving.delete(id);
        if (inbox.has(id)) return;
        Promise.all([store.seen([id]), tellFriends(id, false)]).catch((error) => console.error("[realtime]", error));
      }, offlineGraceMs),
    );
  };
  const heartbeat = setInterval(() => void store.seen([...inbox.keys()]).catch((error) => console.error("[realtime]", error)), SEEN_EVERY_MS);
  const stopNotices = store.onNotice((to, notice) => {
    for (const c of inbox.get(to) ?? []) c.send({ type: "notice", notice });
    // Se acaban de hacer amigos: cada uno ve al otro en línea sin recargar (la lista llega solo al abrir el canal)
    if (notice.kind === "friend") {
      const other = notice.actor.id;
      if (inbox.has(other)) for (const c of inbox.get(to) ?? []) c.send({ type: "friend", id: other, online: true });
      if (inbox.has(to)) for (const c of inbox.get(other) ?? []) c.send({ type: "friend", id: to, online: true });
    }
  });

  wss.on("connection", (ws: WebSocket, req) => {
    const ticket = new URL(req.url ?? "/", "http://realtime").searchParams.get("ticket");
    const user = ticket ? verifyTicket(ticket, secret, now()) : null;
    if (!user) return ws.close(4401, "ticket");

    const conn: Conn = { user, send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)) };
    let live: Live | null = null;
    let inInbox = false;
    // Los mensajes de un mismo socket, en orden aunque alguno espere a la base
    let queue = Promise.resolve();

    ws.on("message", (data) => {
      queue = queue.then(async () => {
        const message = parseClient(String(data));
        if (!message) return conn.send({ type: "error", code: "bad-message", message: "Mensaje no válido." });
        if (message.type === "ping") return conn.send({ type: "pong", t: message.t });
        if (message.type === "pool") {
          if (message.action === "leave") {
            pool.leave(conn);
            return conn.send({ type: "pool", status: "left" });
          }
          const tc = message.timeControl;
          if (!tc || message.rated === undefined || !TIME_CONTROLS.some((t) => t.base === tc.base && t.increment === tc.increment))
            return conn.send({ type: "error", code: "bad-message", message: "Ritmo no válido." });
          if (user.guest && message.rated) return conn.send({ type: "error", code: "bad-message", message: "Como invitado solo juegas sin rating." });
          const busy = await store.activeGame(user.sub);
          if (busy) return conn.send({ type: "pool", status: "busy", game: busy });
          const [rating, blocks] = await Promise.all([store.ratingOf(user.sub, categoryOf(tc)), store.blocksOf(user.sub)]);
          for (const other of pool.join({ conn, userId: user.sub, timeControl: tc, rated: message.rated, rating, blocks })) other.send({ type: "pool", status: "left" });
          return conn.send({ type: "pool", status: "waiting" });
        }
        if (message.type === "inbox") {
          if (user.guest) return; // sin amigos ni avisos
          if (!inInbox) (inInbox = true), await openInbox(conn);
          return;
        }
        if (message.type === "hello") {
          leaveLive(live, conn);
          live = await liveOf(message.game);
          if (!live) return conn.send({ type: "error", code: "not-found", message: "No existe esa partida." });
          return live.join(conn, message.since);
        }
        if (!live) return conn.send({ type: "error", code: "bad-message", message: "Primero entra a una partida." });
        await live.handle(conn, message);
      }).catch((error) => console.error("[realtime]", error));
    });
    ws.on("close", () => {
      leaveLive(live, conn);
      pool.leave(conn);
      if (inInbox) closeInbox(conn);
    });
  });

  return {
    port: () => (wss.address() as { port: number }).port,
    async close() {
      clearInterval(waves);
      clearInterval(heartbeat);
      for (const t of leaving.values()) clearTimeout(t);
      stopNotices();
      for (const live of games.values()) (await live)?.dispose();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    },
  };
}
