import assert from "node:assert/strict";
import { test } from "node:test";
import { compensate, initialLag } from "./lag.ts";

test("devuelve el lag real mientras haya cuota", () => {
  const { comp } = compensate(initialLag(), 120);
  assert.equal(comp, 120);
});

test("quien miente sobre el lag solo gana su cuota, que se recarga despacio", () => {
  let state = initialLag(), total = 0;
  for (let i = 0; i < 40; i++) {
    const r = compensate(state, 5000);
    total += r.comp;
    state = r.next;
  }
  // Con lag de 5 s reportado en cada jugada, la ganancia topa en 1 s por jugada (cuota inicial 450 ms)
  assert.ok(total <= 450 + 40 * 1000, String(total));
  assert.ok(state.quota <= 7000);
  assert.equal(compensate(initialLag(), 99_999).comp, 450);
});

test("un lag negativo o raro no resta tiempo", () => {
  assert.equal(compensate(initialLag(), -300).comp, 0);
});
