// El servidor WebSocket de partidas en vivo. Al conectar exige el ticket firmado por el sitio (?ticket=…); el primer
// mensaje dice a qué partida entra (`hello`) y desde ahí cada mensaje validado va al actor de esa partida.
import { parseClient } from "@chess/contracts";
import { verifyTicket } from "@chess/contracts/ticket";
import { WebSocketServer, type WebSocket } from "ws";
import { createLive, type Conn, type Live, type Timing } from "./live.ts";
import type { GameStore } from "./store.ts";

export interface RealtimeOptions {
  readonly port: number;
  readonly secret: string;
  readonly store: GameStore;
  readonly now?: () => number;
  readonly timing?: Timing;
}

export function createRealtimeServer({ port, secret, store, now = Date.now, timing }: RealtimeOptions) {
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
    ws.on("close", () => live?.leave(conn));
  });

  return {
    port: () => (wss.address() as { port: number }).port,
    async close() {
      for (const live of games.values()) (await live)?.dispose();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    },
  };
}
