import assert from "node:assert/strict";
import { test } from "node:test";
import { checkHandle } from "./handle.ts";

test("acepta handles válidos y recorta espacios", () => {
  assert.deepEqual(checkHandle("  Magnus_99 "), { ok: true, handle: "Magnus_99" });
  assert.equal(checkHandle("a-b").ok, true);
});

test("rechaza largos, símbolos y el primer carácter", () => {
  for (const bad of ["ab", "a".repeat(21), "_magnus", "-x1", "peón", "con espacio", "a.b"]) assert.equal(checkHandle(bad).ok, false, bad);
});
