import assert from "node:assert/strict";
import { test } from "node:test";
import { ratedAfter } from "./rating.ts";

test("contra un puzzle de tu nivel se mueve la mitad de K", () => {
  assert.equal(ratedAfter(1500, 1500, true), 1516);
  assert.equal(ratedAfter(1500, 1500, false), 1484);
});

test("resolver uno difícil sube más que uno fácil, y nunca baja de 100", () => {
  assert.ok(ratedAfter(1500, 1900, true) - 1500 > ratedAfter(1500, 1100, true) - 1500);
  assert.equal(ratedAfter(100, 2000, false), 100);
});
