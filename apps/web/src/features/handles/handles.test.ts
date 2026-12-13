import assert from "node:assert/strict";
import { test } from "node:test";
import { handleProblem, sanitizeHandle } from "./handles.ts";

test("sanitizeHandle deja solo lo que puede ir en un nombre público", () => {
  assert.equal(sanitizeHandle("Brad Moyetones"), "brad-moyetones");
  assert.equal(sanitizeHandle("José_Ñandú!"), "jose_nandu");
  assert.equal(sanitizeHandle("a".repeat(40)).length, 30);
});

test("handleProblem: largo, forma y reservados", () => {
  assert.equal(handleProblem("itsbrad"), null);
  assert.equal(handleProblem("ab"), "short");
  assert.equal(handleProblem("-brad"), "invalid");
  assert.equal(handleProblem("brad-"), "invalid");
  assert.equal(handleProblem("Brad"), "invalid");
  for (const r of ["play", "login", "api", "signup", "welcome", "puzzles"]) assert.equal(handleProblem(r), "reserved", r);
});
