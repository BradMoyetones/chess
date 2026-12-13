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
}

export function createRealtimeServer({ port, secret, store, now = Date.now, timing, poolWaveMs = 1000 }: RealtimeOptions) {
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

  // Emparejamiento: una oleada por intervalo; colores al azar; las dos personas reciben la partida nueva
  const pool = createPool<Conn>({ now });
  const waves = setInterval(() => {
    for (const [a, b] of pool.wave()) {
      const [white, black] = Math.random() < 0.5 ? [a, b] : [b, a];
      store
        .createGame({ white: { id: white.userId, name: white.conn.user.name }, black: { id: black.userId, name: black.conn.user.name }, timeControl: a.timeControl, rated: a.rated })
        .then((game) => {
          for (const s of [a, b]) s.conn.send({ type: "pool", status: "paired", game });
        })
        .catch((error) => console.error("[realtime]", error));
    }
  }, poolWaveMs);

  wss.on("connection", (ws: WebSocket, req) => {
    const ticket = new URL(req.url ?? "/", "http://realtime").searchParams.get("ticket");
    const user = ticket ? verifyTicket(ticket, secret, now()) : null;
    if (!user) return ws.close(4401, "ticket");

    const conn: Conn = { user, send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)) };
    let live: Live | null = null;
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
          const [rating, blocks] = await Promise.all([store.ratingOf(user.sub, categoryOf(tc)), store.blocksOf(user.sub)]);
          pool.join({ conn, userId: user.sub, timeControl: tc, rated: message.rated, rating, blocks });
          return conn.send({ type: "pool", status: "waiting" });
        }
        if (message.type === "hello") {
          live?.leave(conn);
          live = await liveOf(message.game);
          if (!live) return conn.send({ type: "error", code: "not-found", message: "No existe esa partida." });
          return live.join(conn, message.since);
        }
        if (!live) return conn.send({ type: "error", code: "bad-message", message: "Primero entra a una partida." });
        await live.handle(conn, message);
      }).catch((error) => console.error("[realtime]", error));
    });
    ws.on("close", () => {
      live?.leave(conn);
      pool.leave(conn);
    });
  });

  return {
    port: () => (wss.address() as { port: number }).port,
    async close() {
      clearInterval(waves);
      for (const live of games.values()) (await live)?.dispose();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    },
  };
}
