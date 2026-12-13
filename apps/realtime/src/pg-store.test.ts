// Contra el Postgres local (DATABASE_URL); sin base, se salta. Crea y borra sus propios usuarios de prueba.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { newGameId } from "@chess/contracts";
import { db, game, rating, user, userProfile } from "@chess/db";
import { eq, inArray } from "drizzle-orm";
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

  await store.saveMove(id, "e2e4", { white: 180_000, black: 180_000 });
  await store.saveMove(id, "e7e5", { white: 178_400, black: 179_100 });
  const again = await store.load(id);
  assert.deepEqual(again?.moves, ["e2e4", "e7e5"]);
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
