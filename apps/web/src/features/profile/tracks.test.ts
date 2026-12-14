import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFilter, trend } from "./tracks.ts";

const DAY = 86_400_000;

test("parseFilter: valores válidos pasan; los raros vuelven a «todas»", () => {
  assert.deepEqual(parseFilter({ show: "win", tc: "blitz", q: "  camila " }), { show: "win", category: "blitz", q: "camila" });
  assert.deepEqual(parseFilter({ show: "toString", tc: "hyper", q: ["a", "b"] }), { show: "all", category: null, q: "" });
  assert.equal(parseFilter({ q: "x".repeat(80) }).q.length, 40);
});

test("trend: contra el último punto de hace 30 días, o contra el primero si empezó después", () => {
  const now = 100 * DAY;
  assert.equal(trend([], now), null);
  assert.equal(trend([{ t: now, rating: 1500 }], now), null);
  // Empezó hace 10 días: contra el primero
  assert.equal(trend([{ t: now - 10 * DAY, rating: 1500 }, { t: now, rating: 1540 }], now), 40);
  // Hace 40 y 35 días había 1600 y 1580: cuenta el de 35 (el último de hace más de un mes)
  assert.equal(trend([{ t: now - 40 * DAY, rating: 1600 }, { t: now - 35 * DAY, rating: 1580 }, { t: now - 5 * DAY, rating: 1560 }, { t: now, rating: 1570 }], now), -10);
});
