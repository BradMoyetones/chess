// Integración con clientes WebSocket de verdad: lo que el cliente manda nunca decide un resultado; el servidor sí.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { parseServer, type ServerMessage } from "@chess/contracts";
import { signTicket } from "@chess/contracts/ticket";
import { WebSocket } from "ws";
import { createRealtimeServer } from "./server.ts";
import { memoryStore, type GameRecord } from "./store.ts";

const SECRET = "s".repeat(40);
const ana = { id: "u-ana", name: "ana", rating: 1500, provisional: true };
const bea = { id: "u-bea", name: "bea", rating: 1500, provisional: true };
const guestAna = { id: "u-inv", name: "Invitado-0042", rating: null, provisional: false, guest: true };
const record = (id: string, base = 180): GameRecord => ({ id, white: ana, black: bea, timeControl: { base, increment: 0 }, rated: false, moves: [] });

const store = memoryStore([record("Fools000"), record("Resign00"), record("Draw0000"), record("Flag0000", 1), record("Again000"), record("Spoof000"), record("Chat0000"), record("Closed00"), record("Moved000"), { ...record("Frozen00"), moves: ["e2e4", "e7e5"], clock: { white: 100_000, black: 90_000, at: Date.now() - 60_000 }, outcome: { result: "1-0", termination: "resign", ratings: null } }, { ...record("Flagged0"), moves: ["e2e4", "e7e5"], clock: { white: 100_000, black: 90_000, at: Date.now() - 60_000 }, outcome: { result: "1-0", termination: "timeout", ratings: null } }, { ...record("Guest000"), white: guestAna }]);
const server = createRealtimeServer({ port: 0, secret: SECRET, store, offlineGraceMs: 50 });
after(() => server.close());

type Client = { ws: WebSocket; seen: ServerMessage[]; send(m: object | string): void; until(pred: (m: ServerMessage) => boolean, ms?: number): Promise<ServerMessage>; close(): void };
async function connect(user: { id: string; name: string; guest?: boolean } | null, ticket?: string): Promise<Client> {
  const t = ticket ?? (user ? signTicket({ sub: user.id, name: user.name, guest: user.guest }, SECRET) : "");
  const ws = new WebSocket(`ws://localhost:${server.port()}/?ticket=${encodeURIComponent(t)}`);
  const seen: ServerMessage[] = [];
  const waiters = new Set<() => void>();
  ws.on("message", (d) => {
    const m = parseServer(String(d));
    assert.ok(m, `mensaje del servidor fuera de contrato: ${d}`);
    seen.push(m);
    for (const w of waiters) w();
  });
  await new Promise<void>((resolve, reject) => { ws.once("open", () => resolve()); ws.once("close", () => resolve()); ws.once("error", reject); });
  return {
    ws,
    seen,
    send: (m) => ws.send(typeof m === "string" ? m : JSON.stringify(m)),
    until(pred, ms = 3000) {
      const found = seen.find(pred);
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no llegó; visto: ${JSON.stringify(seen.map((m) => m.type))}`)), ms);
        const check = () => { const m = seen.find(pred); if (m) { clearTimeout(timer); waiters.delete(check); resolve(m); } };
        waiters.add(check);
      });
    },
    close: () => ws.close(),
  };
}
const closed = (c: Client) => new Promise<number>((r) => (c.ws.readyState === WebSocket.CLOSED ? r(1006) : c.ws.once("close", (code) => r(code))));

test("sin ticket, con uno falso o caducado, el socket se cierra", async () => {
  for (const ticket of ["", "falso.firma", signTicket({ sub: ana.id, name: "ana" }, SECRET, Date.now() - 120_000)]) {
    const c = await connect(null, ticket);
    assert.equal(await closed(c), 4401);
  }
});

test("mate del pastor bobo: turnos, ilegales, repetidas y un espectador que no puede jugar", async () => {
  const w = await connect(ana), b = await connect(bea), watcher = await connect({ id: "u-otro", name: "otro" });
  for (const c of [w, b, watcher]) c.send({ type: "hello", game: "Fools000" });
  const st = (await w.until((m) => m.type === "state")) as Extract<ServerMessage, { type: "state" }>;
  assert.equal(st.you, "white");
  assert.equal(((await watcher.until((m) => m.type === "state")) as Extract<ServerMessage, { type: "state" }>).you, null);

  b.send({ type: "move", uci: "e7e5", ply: 0 });
  await b.until((m) => m.type === "error" && m.code === "not-your-turn");
  w.send({ type: "move", uci: "e2e5", ply: 0 });
  await w.until((m) => m.type === "error" && m.code === "illegal");
  watcher.send({ type: "move", uci: "f2f3", ply: 0 });
  await watcher.until((m) => m.type === "error" && m.code === "not-player");

  w.send({ type: "move", uci: "f2f3", ply: 0 });
  w.send({ type: "move", uci: "f2f3", ply: 0 }); // reintento: se descarta
  await b.until((m) => m.type === "move" && m.uci === "f2f3");
  b.send({ type: "move", uci: "e7e5", ply: 1 });
  await w.until((m) => m.type === "move" && m.uci === "e7e5");
  w.send({ type: "move", uci: "g2g4", ply: 2 });
  await b.until((m) => m.type === "move" && m.uci === "g2g4");
  b.send({ type: "move", uci: "d8h4", ply: 3 });

  for (const c of [w, b, watcher]) {
    const end = await c.until((m) => m.type === "end");
    assert.deepEqual([end.type === "end" && end.result, end.type === "end" && end.termination], ["0-1", "checkmate"]);
  }
  assert.equal(w.seen.filter((m) => m.type === "move" && m.uci === "f2f3").length, 1);
  assert.deepEqual(store.games.get("Fools000")!.moves, ["f2f3", "e7e5", "g2g4", "d8h4"]);
  w.send({ type: "move", uci: "a2a3", ply: 4 });
  await w.until((m) => m.type === "error" && m.code === "ended");
  for (const c of [w, b, watcher]) c.close();
});

test("lo que no es del protocolo no cambia nada", async () => {
  const w = await connect(ana);
  w.send({ type: "hello", game: "Spoof000" });
  await w.until((m) => m.type === "state");
  for (const bad of ['{"type":"end","result":"1-0"}', "basura", '{"type":"move","uci":"e2e4"}']) w.send(bad);
  await w.until((m) => w.seen.filter((x) => x.type === "error" && x.code === "bad-message").length === 3);
  assert.equal(store.games.get("Spoof000")!.moves.length, 0);
  assert.equal(w.seen.some((m) => m.type === "end"), false);
  w.close();
});

test("rendirse termina la partida y la revancha cambia los colores", async () => {
  const w = await connect(ana), b = await connect(bea);
  w.send({ type: "hello", game: "Resign00" });
  b.send({ type: "hello", game: "Resign00" });
  await b.until((m) => m.type === "state");
  w.send({ type: "move", uci: "e2e4", ply: 0 });
  await b.until((m) => m.type === "move");
  w.send({ type: "resign" });
  const end = await b.until((m) => m.type === "end");
  assert.deepEqual(end.type === "end" && [end.result, end.termination], ["0-1", "resign"]);
  w.send({ type: "rematch", action: "offer" });
  await b.until((m) => m.type === "rematch" && m.action === "offer");
  b.send({ type: "rematch", action: "accept" });
  const next = await w.until((m) => m.type === "next");
  const nextGame = store.games.get(next.type === "next" ? next.game : "")!;
  assert.deepEqual([nextGame.white.id, nextGame.black.id], [bea.id, ana.id]);
  w.close(); b.close();
});

test("tablas de mutuo acuerdo", async () => {
  const w = await connect(ana), b = await connect(bea);
  w.send({ type: "hello", game: "Draw0000" });
  b.send({ type: "hello", game: "Draw0000" });
  await b.until((m) => m.type === "state");
  w.send({ type: "draw", action: "accept" }); // aceptar sin oferta: nada
  w.send({ type: "draw", action: "offer" });
  await b.until((m) => m.type === "draw" && m.action === "offer");
  b.send({ type: "draw", action: "accept" });
  const end = await w.until((m) => m.type === "end");
  assert.deepEqual(end.type === "end" && [end.result, end.termination], ["1/2-1/2", "agreement"]);
  w.close(); b.close();
});

test("el reloj del servidor decide el tiempo", async () => {
  const w = await connect(ana), b = await connect(bea);
  w.send({ type: "hello", game: "Flag0000" });
  b.send({ type: "hello", game: "Flag0000" });
  await b.until((m) => m.type === "state");
  w.send({ type: "move", uci: "e2e4", ply: 0 });
  await b.until((m) => m.type === "move");
  b.send({ type: "move", uci: "e7e5", ply: 1 }); // aquí empieza a correr el reloj de blancas: 1 s
  const end = await w.until((m) => m.type === "end", 4000);
  assert.deepEqual(end.type === "end" && [end.result, end.termination], ["0-1", "timeout"]);
  w.close(); b.close();
});

test("al volver con `since` llega solo lo que faltaba", async () => {
  const w = await connect(ana), b = await connect(bea);
  w.send({ type: "hello", game: "Again000" });
  b.send({ type: "hello", game: "Again000" });
  await w.until((m) => m.type === "state");
  w.send({ type: "move", uci: "d2d4", ply: 0 });
  const first = await b.until((m) => m.type === "move");
  const lastSeen = "v" in first ? first.v : 0;
  b.close();
  w.send({ type: "move", uci: "d7d5", ply: 1 }); // no: es turno de negras
  await w.until((m) => m.type === "error" && m.code === "not-your-turn");
  const b2 = await connect(bea);
  b2.send({ type: "hello", game: "Again000", since: lastSeen });
  await b2.until((m) => m.type === "presence" && m.color === "black" && m.online);
  assert.equal(b2.seen.some((m) => m.type === "state"), false);
  assert.equal(b2.seen.some((m) => m.type === "move"), false); // la jugada ya la tenía
  b2.send({ type: "move", uci: "d7d5", ply: 1 });
  await w.until((m) => m.type === "move" && m.uci === "d7d5");
  w.close(); b2.close();
});

// Con tiempos cortos para no esperar 30 s ni 60 s
const quick = memoryStore([record("Idle0000"), record("Gone0000"), record("Lagg0000")]);
const fast = createRealtimeServer({ port: 0, secret: SECRET, store: quick, timing: { firstMoveMs: 150, abandonMs: 200 } });
after(() => fast.close());
const connectFast = async (user: { id: string; name: string }) => {
  const ws = new WebSocket(`ws://localhost:${fast.port()}/?ticket=${encodeURIComponent(signTicket({ sub: user.id, name: user.name }, SECRET))}`);
  const seen: ServerMessage[] = [];
  ws.on("message", (d) => seen.push(parseServer(String(d))!));
  await new Promise((r) => ws.once("open", r));
  const until = async (pred: (m: ServerMessage) => boolean, ms = 2000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 10))) { const m = seen.find(pred); if (m) return m; }
    throw new Error(`no llegó; visto: ${JSON.stringify(seen.map((m) => m.type))}`);
  };
  return { ws, seen, send: (m: object) => ws.send(JSON.stringify(m)), until };
};

test("si nadie hace su primera jugada a tiempo, la partida se aborta", async () => {
  const w = await connectFast(ana), b = await connectFast(bea);
  w.send({ type: "hello", game: "Idle0000" });
  b.send({ type: "hello", game: "Idle0000" });
  const end = await w.until((m) => m.type === "end");
  assert.equal(end.type === "end" && end.termination, "abort");
  w.ws.close(); b.ws.close();
});

test("quien se desconecta y no vuelve pierde por abandono", async () => {
  const w = await connectFast(ana), b = await connectFast(bea);
  w.send({ type: "hello", game: "Gone0000" });
  b.send({ type: "hello", game: "Gone0000" });
  await b.until((m) => m.type === "state");
  w.send({ type: "move", uci: "e2e4", ply: 0 });
  await b.until((m) => m.type === "move");
  b.send({ type: "move", uci: "e7e5", ply: 1 });
  await w.until((m) => m.type === "move" && m.uci === "e7e5");
  b.ws.close();
  await w.until((m) => m.type === "presence" && !m.online);
  const end = await w.until((m) => m.type === "end");
  assert.deepEqual(end.type === "end" && [end.result, end.termination], ["1-0", "abandon"]);
  w.ws.close();
});

test("el lag reportado vuelve al reloj de quien juega, dentro de su cuota", async () => {
  const w = await connectFast(ana), b = await connectFast(bea);
  w.send({ type: "hello", game: "Lagg0000" });
  b.send({ type: "hello", game: "Lagg0000" });
  await b.until((m) => m.type === "state");
  w.send({ type: "move", uci: "e2e4", ply: 0 });
  await b.until((m) => m.type === "move");
  b.send({ type: "move", uci: "e7e5", ply: 1 }); // desde aquí corre el reloj de blancas
  await w.until((m) => m.type === "move" && m.uci === "e7e5");
  w.send({ type: "move", uci: "g1f3", ply: 2, lag: 300 });
  const moved = await b.until((m) => m.type === "move" && m.uci === "g1f3");
  // Sin compensación quedaría por debajo de 180 000 ms; con 300 ms devueltos, por encima
  assert.ok(moved.type === "move" && moved.clock.white > 180_000, JSON.stringify(moved));
  w.ws.close(); b.ws.close();
});

test("emparejamiento rápido: dos que buscan el mismo ritmo reciben la misma partida, con colores distintos", async () => {
  const a = await connect(ana), b = await connect(bea);
  a.send({ type: "pool", action: "join", timeControl: { base: 7, increment: 0 }, rated: true });
  await a.until((m) => m.type === "error" && m.code === "bad-message"); // fuera de la rejilla
  a.send({ type: "pool", action: "join", timeControl: { base: 300, increment: 0 }, rated: true });
  b.send({ type: "pool", action: "join", timeControl: { base: 300, increment: 0 }, rated: true });
  await a.until((m) => m.type === "pool" && m.status === "waiting");
  const pa = await a.until((m) => m.type === "pool" && m.status === "paired", 3000);
  const pb = await b.until((m) => m.type === "pool" && m.status === "paired", 3000);
  const game = pa.type === "pool" ? pa.game! : "";
  assert.equal(pb.type === "pool" && pb.game, game);
  a.send({ type: "hello", game });
  b.send({ type: "hello", game });
  const sa = await a.until((m) => m.type === "state"), sb = await b.until((m) => m.type === "state");
  assert.notEqual(sa.type === "state" && sa.you, sb.type === "state" && sb.you);
  a.close(); b.close();
});

test("nunca dos partidas: con una en juego, la cola devuelve a ella; otra pestaña reemplaza la búsqueda", async () => {
  const cas = { id: "u-cas", name: "cas" };
  store.busy.set(cas.id, "Fools000");
  const c = await connect(cas);
  c.send({ type: "pool", action: "join", timeControl: { base: 300, increment: 0 }, rated: false });
  assert.deepEqual(await c.until((m) => m.type === "pool"), { type: "pool", status: "busy", game: "Fools000" });
  store.busy.delete(cas.id);

  const tab2 = await connect(cas);
  c.send({ type: "pool", action: "join", timeControl: { base: 300, increment: 0 }, rated: false });
  await c.until((m) => m.type === "pool" && m.status === "waiting");
  tab2.send({ type: "pool", action: "join", timeControl: { base: 600, increment: 0 }, rated: false });
  await c.until((m) => m.type === "pool" && m.status === "left");
  tab2.send({ type: "pool", action: "leave" });
  await tab2.until((m) => m.type === "pool" && m.status === "left");
  for (const x of [c, tab2]) x.close();
});

test("canal personal: la presencia solo la ven los amigos y cada aviso llega a quien va", async () => {
  const [p, q, r] = [{ id: "u-pia", name: "pia" }, { id: "u-quim", name: "quim" }, { id: "u-rui", name: "rui" }];
  // pia y quim se siguen (amigos); rui sigue a pia, pero ella no a él
  for (const f of [`${p.id}>${q.id}`, `${q.id}>${p.id}`, `${r.id}>${p.id}`]) store.follows.add(f);
  const pia = await connect(p);
  pia.send({ type: "inbox" });
  assert.deepEqual(await pia.until((m) => m.type === "friends"), { type: "friends", online: [] });
  const quim = await connect(q), rui = await connect(r);
  quim.send({ type: "inbox" });
  rui.send({ type: "inbox" });
  assert.deepEqual(await quim.until((m) => m.type === "friends"), { type: "friends", online: [p.id] });
  assert.deepEqual(await pia.until((m) => m.type === "friend"), { type: "friend", id: q.id, online: true });
  assert.ok(store.lastSeen.has(q.id));

  const notice = { id: 1, kind: "follow" as const, actor: { id: r.id, handle: "rui", image: null, country: null }, game: null, at: Date.now() };
  store.notify(p.id, notice);
  assert.deepEqual(await pia.until((m) => m.type === "notice"), { type: "notice", notice });

  // Una recarga (cerrar y abrir dentro de la gracia) no avisa nada; cerrar de verdad, sí
  quim.close();
  const again = await connect(q);
  again.send({ type: "inbox" });
  await again.until((m) => m.type === "friends");
  await new Promise((done) => setTimeout(done, 120));
  assert.equal(pia.seen.filter((m) => m.type === "friend").length, 1);
  again.close();
  assert.deepEqual(await pia.until((m) => m.type === "friend" && !m.online), { type: "friend", id: q.id, online: false });

  // rui no es amigo: no supo de nadie ni nadie de él, y no recibió el aviso de pia
  await new Promise((done) => setTimeout(done, 50));
  assert.deepEqual(rui.seen.map((m) => m.type), ["friends"]);
  assert.equal(pia.seen.filter((m) => m.type === "friend" && m.id === r.id).length, 0);
  for (const c of [pia, rui]) c.close();
});

test("al hacerse amigos con el sitio abierto, cada uno ve al otro en línea sin recargar", async () => {
  const [s1, s2] = [{ id: "u-sol", name: "sol" }, { id: "u-teo", name: "teo" }];
  const sol = await connect(s1), teo = await connect(s2);
  for (const c of [sol, teo]) c.send({ type: "inbox" });
  for (const c of [sol, teo]) await c.until((m) => m.type === "friends");
  for (const f of [`${s1.id}>${s2.id}`, `${s2.id}>${s1.id}`]) store.follows.add(f);
  store.notify(s1.id, { id: 9, kind: "friend", actor: { id: s2.id, handle: "teo", image: null, country: null }, game: null, at: Date.now() });
  assert.deepEqual(await sol.until((m) => m.type === "friend"), { type: "friend", id: s2.id, online: true });
  assert.deepEqual(await teo.until((m) => m.type === "friend"), { type: "friend", id: s1.id, online: true });
  for (const c of [sol, teo]) c.close();
});

test("chat: solo los jugadores lo ven, vuelve al reconectar, tiene límite de ritmo y respeta el cierre", async () => {
  const w = await connect(ana), b = await connect(bea), watcher = await connect({ id: "u-mira", name: "mira" });
  for (const c of [w, b, watcher]) c.send({ type: "hello", game: "Chat0000" });
  const first = (await w.until((m) => m.type === "chats")) as Extract<ServerMessage, { type: "chats" }>;
  assert.deepEqual(first, { type: "chats", lines: [], open: true });
  // Los jugadores saben quién mira; el espectador no recibe el chat ni puede escribir
  await w.until((m) => m.type === "watchers" && m.names.includes("mira"));
  w.send({ type: "chat", text: "  ¡suerte!  " });
  const got = (await b.until((m) => m.type === "chat")) as Extract<ServerMessage, { type: "chat" }>;
  assert.equal(got.line.text, "¡suerte!");
  assert.equal(got.line.by, "white");
  watcher.send({ type: "chat", text: "hola" });
  await watcher.until((m) => m.type === "error" && m.code === "not-player");
  assert.ok(!watcher.seen.some((m) => m.type === "chat" || m.type === "chats"));

  // Ritmo: el sexto en menos de 10 s se rechaza
  for (let i = 0; i < 5; i++) b.send({ type: "chat", text: `m${i}` });
  b.send({ type: "chat", text: "de más" });
  await b.until((m) => m.type === "error" && m.code === "chat-rate");

  // Al volver, el historial llega entero (1 + 5)
  b.close();
  const again = await connect(bea);
  again.send({ type: "hello", game: "Chat0000" });
  const back = (await again.until((m) => m.type === "chats")) as Extract<ServerMessage, { type: "chats" }>;
  assert.deepEqual(back.lines.map((l) => l.text), ["¡suerte!", "m0", "m1", "m2", "m3", "m4"]);
  for (const c of [w, again, watcher]) c.close();

  // Chat cerrado (privacidad o bloqueo): se avisa al entrar y se rechaza al escribir
  store.chatClosed.add(`${ana.id}|${bea.id}`);
  const w2 = await connect(ana);
  w2.send({ type: "hello", game: "Closed00" });
  assert.equal(((await w2.until((m) => m.type === "chats")) as Extract<ServerMessage, { type: "chats" }>).open, false);
  w2.send({ type: "chat", text: "hola" });
  await w2.until((m) => m.type === "error" && m.code === "chat-closed");
  w2.close();
});

test("invitado: sin cola con rating ni avisos, y con él los dos solo mandan frases rápidas", async () => {
  const g = await connect(guestAna), b = await connect(bea);
  g.send({ type: "pool", action: "join", timeControl: { base: 300, increment: 0 }, rated: true });
  await g.until((m) => m.type === "error" && m.message.includes("sin rating"));
  g.send({ type: "inbox" });

  for (const c of [g, b]) c.send({ type: "hello", game: "Guest000" });
  await g.until((m) => m.type === "chats");
  g.send({ type: "chat", text: "hola, ¿de dónde eres?" });
  await g.until((m) => m.type === "error" && m.code === "chat-closed");
  b.send({ type: "chat", text: "texto libre" });
  await b.until((m) => m.type === "error" && m.code === "chat-closed");
  g.send({ type: "chat", text: "Suerte" });
  const got = (await b.until((m) => m.type === "chat")) as Extract<ServerMessage, { type: "chat" }>;
  assert.deepEqual([got.line.text, got.line.by], ["Suerte", "white"]);
  assert.ok(!g.seen.some((m) => m.type === "friends" || m.type === "friend"));
  for (const c of [g, b]) c.close();
});

test("la jugada que termina la partida se guarda antes de cerrarla", async () => {
  // Como Postgres: guardar tarda y solo vale mientras la partida sigue en juego (saveMove ... where status = 'playing')
  const base = memoryStore([record("LastMv00")]);
  let finished = false;
  const slow = { ...base, saveMove: async (...a: Parameters<typeof base.saveMove>) => { await new Promise((r) => setTimeout(r, 30)); if (!finished) await base.saveMove(...a); }, finish: async (...a: Parameters<typeof base.finish>) => { finished = true; return base.finish(...a); } };
  const srv = createRealtimeServer({ port: 0, secret: SECRET, store: slow, offlineGraceMs: 50 });
  try {
    const open = (u: typeof ana) => new WebSocket(`ws://localhost:${srv.port()}/?ticket=${encodeURIComponent(signTicket({ sub: u.id, name: u.name }, SECRET))}`);
    const w = open(ana), b = open(bea);
    const ended = new Promise<void>((r) => w.on("message", (d) => parseServer(String(d))?.type === "end" && r()));
    await Promise.all([w, b].map((s) => new Promise((r) => s.once("open", r))));
    for (const s of [w, b]) s.send(JSON.stringify({ type: "hello", game: "LastMv00" }));
    await new Promise((r) => setTimeout(r, 50));
    const moves = [[w, "f2f3"], [b, "e7e5"], [w, "g2g4"], [b, "d8h4"]] as const;
    for (const [i, [s, uci]] of moves.entries()) (s.send(JSON.stringify({ type: "move", uci, ply: i })), await new Promise((r) => setTimeout(r, 60)));
    await ended;
    assert.deepEqual((await base.load("LastMv00"))?.moves, ["f2f3", "e7e5", "g2g4", "d8h4"]);
    w.close(), b.close();
  } finally {
    srv.close();
  }
});

test("terminada y sin nadie, la sala se suelta: la próxima visita la lee de la base (el invitado que creó cuenta ya es dueño)", async () => {
  const w = await connect(ana), b = await connect(bea);
  w.send({ type: "hello", game: "Moved000" });
  b.send({ type: "hello", game: "Moved000" });
  await b.until((m) => m.type === "state");
  w.send({ type: "resign" });
  await b.until((m) => m.type === "end");
  w.close(); b.close();
  await Promise.all([closed(w), closed(b)]);
  await new Promise((r) => setTimeout(r, 50));
  // Como hace moveGuest en la web: las negras pasan a otra persona
  const cora = { id: "u-cora", name: "cora", rating: 1500, provisional: true };
  store.games.set("Moved000", { ...store.games.get("Moved000")!, black: cora });
  const c = await connect(cora);
  c.send({ type: "hello", game: "Moved000" });
  const st = await c.until((m) => m.type === "state");
  assert.deepEqual(st.type === "state" && [st.you, st.game.status], ["black", "ended"]);
  c.close();
});

test("una terminada que se vuelve a cargar muestra el reloj como quedó; por tiempo, el del que perdió en 0", async () => {
  const c = await connect(ana);
  c.send({ type: "hello", game: "Frozen00" });
  const st = await c.until((m) => m.type === "state");
  assert.deepEqual(st.type === "state" && [st.game.clock?.white, st.game.clock?.black], [100_000, 90_000]);
  c.send({ type: "hello", game: "Flagged0" });
  const st2 = await c.until((m) => m.type === "state" && m.game.id === "Flagged0");
  assert.deepEqual(st2.type === "state" && [st2.game.clock?.white, st2.game.clock?.black], [100_000, 0]);
  c.close();
});
