// El traspaso de un invitado a su cuenta, contra el Postgres local (DATABASE_URL); sin base, se salta.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { db, game, gameChat, user } from "@chess/db";
import { eq, inArray } from "drizzle-orm";
import { guestName, moveGuest } from "./guest.ts";

const skip = !process.env.DATABASE_URL && "sin DATABASE_URL";
const G = "web-test-guest", N = "web-test-new", R = "web-test-rival";
const ids = ["WebGst01", "WebGst02", "WebGst03"];

after(async () => {
  if (skip) return;
  await db.delete(game).where(inArray(game.id, ids));
  await db.delete(user).where(inArray(user.id, [G, N, R]));
  await db.$client.end();
});

test("el nombre de invitado lleva cuatro cifras", () => {
  for (let i = 0; i < 50; i++) assert.match(guestName(), /^Invitado-\d{4}$/);
});

test("al crear la cuenta, asientos, retos y chat pasan a ella; la partida contra sí misma no", { skip }, async () => {
  await db.delete(user).where(inArray(user.id, [G, N, R]));
  await db.insert(user).values([
    { id: G, name: "Invitado-0042", email: `${G}@test.invalid`, isAnonymous: true },
    { id: N, name: "Nueva", email: `${N}@test.invalid` },
    { id: R, name: "Rival", email: `${R}@test.invalid` },
  ]);
  const base = { base: 600, increment: 0, rated: false } as const;
  await db.insert(game).values([
    { id: ids[0]!, whiteId: G, blackId: R, createdBy: G, status: "ended", ...base },
    { id: ids[1]!, whiteId: R, blackId: null, createdBy: R, invitedId: G, status: "open", ...base },
    { id: ids[2]!, whiteId: N, blackId: G, createdBy: N, status: "ended", ...base },
  ]);
  await db.insert(gameChat).values({ gameId: ids[0]!, userId: G, text: "Suerte" });

  await moveGuest(G, N);
  const rows = await db.select().from(game).where(inArray(game.id, ids)).orderBy(game.id);
  assert.deepEqual(rows.map((g) => [g.id, g.whiteId, g.blackId, g.createdBy, g.invitedId]), [
    [ids[0], N, R, N, null],
    [ids[1], R, null, R, N],
    [ids[2], N, G, N, null], // contra sí misma: se queda; al borrar al invitado pasa a null
  ]);
  const [line] = await db.select().from(gameChat).where(eq(gameChat.gameId, ids[0]!));
  assert.equal(line?.userId, N);
});
