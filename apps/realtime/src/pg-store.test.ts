// Contra el Postgres local (DATABASE_URL); sin base, se salta. Crea y borra sus propios usuarios de prueba.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { INBOX_CHANNEL, newGameId, type Notice } from "@chess/contracts";
import { block, db, follow, game, rating, user, userProfile } from "@chess/db";
import { eq, inArray, sql } from "drizzle-orm";
import { pgStore } from "./pg-store.ts";

const skip = !process.env.DATABASE_URL && "sin DATABASE_URL";
const A = "rt-test-a", B = "rt-test-b";
const games: string[] = [];

before(async () => {
  if (skip) return;
  await db.delete(user).where(inArray(user.id, [A, B]));
  await db.insert(user).values([{ id: A, name: "A", email: "rt-test-a@test.invalid" }, { id: B, name: "B", email: "rt-test-b@test.invalid" }]);
  await db.insert(userProfile).values([{ userId: A, handle: "rt_test_a" }, { userId: B, handle: "rt_test_b" }]);
});
after(async () => {
  if (skip) return;
  if (games.length) await db.delete(game).where(inArray(game.id, games));
  await db.delete(user).where(inArray(user.id, [A, B]));
  await db.$client.end();
});

test("carga, guarda jugadas, cuenta el rating una sola vez y crea la revancha", { skip }, async () => {
  const store = pgStore();
  const id = newGameId();
  games.push(id);
  await db.insert(game).values({ id, whiteId: A, blackId: B, createdBy: A, base: 180, increment: 0, rated: true, status: "playing" });

  const loaded = await store.load(id);
  assert.deepEqual([loaded?.white.name, loaded?.white.rating, loaded?.white.provisional, loaded?.moves], ["rt_test_a", 1500, true, []]);

  await store.saveMove(id, "e2e4", { white: 180_000, black: 180_000 }, "white");
  await store.saveMove(id, "e7e5", { white: 178_400, black: 179_100 }, "black");
  const again = await store.load(id);
  assert.deepEqual(again?.moves, ["e2e4", "e7e5"]);
  // El reloj de quien jugó, uno por jugada (el [%clk] del PGN)
  const [saved] = await db.select({ clocks: game.clocks }).from(game).where(eq(game.id, id));
  assert.deepEqual(saved?.clocks, [180_000, 179_100]);
  assert.deepEqual([again?.clock?.white, again?.clock?.black], [178_400, 179_100]);

  const ratings = await store.finish(id, "1-0", "resign");
  assert.ok(ratings && ratings.white.after > 1500 && ratings.black.after < 1500, JSON.stringify(ratings));
  assert.equal(await store.finish(id, "0-1", "timeout"), null); // un segundo final no cuenta
  const rows = await db.select().from(rating).where(inArray(rating.userId, [A, B]));
  assert.deepEqual(rows.map((r) => [r.category, r.games]), [["blitz", 1], ["blitz", 1]]);

  const ended = await store.load(id);
  assert.deepEqual([ended?.outcome?.result, ended?.outcome?.termination, ended?.outcome?.ratings?.white.after], ["1-0", "resign", ratings.white.after]);

  const next = await store.rematch(ended!);
  games.push(next);
  const [row] = await db.select().from(game).where(eq(game.id, next));
  assert.deepEqual([row?.whiteId, row?.blackId, row?.status], [B, A, "playing"]);
});

test("una partida terminada carga sin el asiento de una cuenta eliminada; una en juego, no", { skip }, async () => {
  const store = pgStore();
  const ended = newGameId(), playing = newGameId();
  games.push(ended, playing);
  await db.insert(game).values([
    { id: ended, whiteId: A, blackId: null, base: 180, increment: 0, rated: true, status: "ended", result: "1-0", termination: "resign", whiteRating: 1500, blackRating: 1612 },
    { id: playing, whiteId: A, blackId: null, base: 180, increment: 0, rated: false, status: "playing" },
  ]);
  const loaded = await store.load(ended);
  assert.deepEqual([loaded?.black.id, loaded?.black.name, loaded?.black.rating, loaded?.white.name], ["", "Cuenta eliminada", 1612, "rt_test_a"]);
  assert.equal(await store.load(playing), null);
});

test("amigos = se siguen los dos, «visto» y los avisos de pg_notify", { skip }, async () => {
  const store = pgStore();
  await db.insert(follow).values({ userId: A, targetId: B });
  assert.deepEqual(await store.friendsOf(A), []);
  await db.insert(follow).values({ userId: B, targetId: A });
  assert.deepEqual(await store.friendsOf(A), [B]);

  await store.seen([A]);
  const [p] = await db.select({ at: userProfile.lastSeenAt }).from(userProfile).where(eq(userProfile.userId, A));
  assert.ok(p?.at && Date.now() - p.at.getTime() < 60_000);

  const got = new Promise<[string, Notice]>((resolve) => {
    const stop = store.onNotice((to, n) => (stop(), resolve([to, n])));
  });
  const notice: Notice = { id: 7, kind: "friend", actor: { id: B, handle: "rt_test_b", image: null, country: null }, game: null, at: 1 };
  // La conexión del LISTEN tarda un momento en abrirse
  await new Promise((r) => setTimeout(r, 500));
  await db.execute(sql`select pg_notify(${INBOX_CHANNEL}, ${JSON.stringify({ to: A, notice })})`);
  assert.deepEqual(await got, [A, notice]);
});

test("chat: guarda y devuelve en orden; se cierra con un bloqueo o con el ajuste de privacidad", { skip }, async () => {
  const store = pgStore();
  const id = newGameId();
  games.push(id);
  await db.insert(game).values({ id, whiteId: A, blackId: B, createdBy: A, base: 180, increment: 0, rated: false, status: "playing" });
  await store.saveChat(id, A, "hola");
  await store.saveChat(id, B, "suerte");
  assert.deepEqual((await store.chatOf(id)).map((l) => [l.userId, l.text]), [[A, "hola"], [B, "suerte"]]);

  await db.delete(follow).where(inArray(follow.userId, [A, B]));
  assert.equal(await store.chatOpen(A, B), true); // por defecto, todos
  await db.update(userProfile).set({ preferences: { chat: "friends" } }).where(eq(userProfile.userId, B));
  assert.equal(await store.chatOpen(A, B), false); // B solo con amigos, y no lo son
  await db.insert(follow).values([{ userId: A, targetId: B }, { userId: B, targetId: A }]);
  assert.equal(await store.chatOpen(A, B), true); // ahora son amigos
  await db.insert(block).values({ userId: A, targetId: B });
  assert.equal(await store.chatOpen(B, A), false); // un bloqueo lo cierra en los dos sentidos
  await db.delete(block).where(eq(block.userId, A));
  await db.delete(follow).where(inArray(follow.userId, [A, B]));
  await db.update(userProfile).set({ preferences: {} }).where(eq(userProfile.userId, B));
});

test("un invitado carga con su nombre de Better Auth, sin rating y marcado", { skip }, async () => {
  const store = pgStore();
  const G = "rt-test-guest", id = newGameId();
  await db.delete(user).where(eq(user.id, G));
  await db.insert(user).values({ id: G, name: "Invitado-0042", email: "rt-test-guest@test.invalid", isAnonymous: true });
  games.push(id);
  try {
    await db.insert(game).values({ id, whiteId: G, blackId: A, createdBy: G, base: 600, increment: 0, rated: false, status: "playing" });
    const loaded = await store.load(id);
    assert.deepEqual(loaded?.white, { id: G, name: "Invitado-0042", rating: null, provisional: false, guest: true });
    assert.equal(loaded?.black.name, "rt_test_a");
    assert.equal(await store.activeGame(G), id); // la partida en juego a la que vuelve
    await db.update(game).set({ status: "ended" }).where(eq(game.id, id));
    assert.equal(await store.activeGame(G), null);
  } finally {
    await db.delete(game).where(eq(game.id, id));
    await db.delete(user).where(eq(user.id, G));
  }
});


test("quien lleva meses sin jugar sale provisional y su rating se mueve más (RD por inactividad)", { skip }, async () => {
  const store = pgStore();
  const id = newGameId();
  games.push(id);
  const old = new Date(Date.now() - 300 * 86_400_000);
  await db.insert(rating).values([
    { userId: A, category: "rapid", rating: 1700, deviation: 60, volatility: 0.09, games: 40, updatedAt: old },
    { userId: B, category: "rapid", rating: 1700, deviation: 60, volatility: 0.09, games: 40 },
  ]);
  await db.insert(game).values({ id, whiteId: A, blackId: B, createdBy: A, base: 600, increment: 0, rated: true, status: "playing" });
  const loaded = await store.load(id);
  assert.deepEqual([loaded?.white.provisional, loaded?.black.provisional], [true, false]);
  const ratings = await store.finish(id, "1-0", "resign");
  assert.ok(ratings && ratings.white.after - 1700 > 1700 - ratings.black.after, JSON.stringify(ratings));
});
