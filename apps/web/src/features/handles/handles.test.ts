import assert from "node:assert/strict";
import { test } from "node:test";
import { handleProblem, sameHandle, sanitizeHandle } from "./handles.ts";

test("sanitizeHandle deja solo lo que puede ir en un nombre público", () => {
  assert.equal(sanitizeHandle("Brad Moyetones"), "Brad-Moyetones");
  assert.equal(sanitizeHandle("José_Ñandú!"), "Jose_Nandu");
  assert.equal(sanitizeHandle("a".repeat(40)).length, 30);
});

test("handleProblem: largo, forma y reservados", () => {
  assert.equal(handleProblem("itsbrad"), null);
  assert.equal(handleProblem("ab"), "short");
  assert.equal(handleProblem("-brad"), "invalid");
  assert.equal(handleProblem("brad-"), "invalid");
  assert.equal(handleProblem("Brad"), null);
  assert.equal(handleProblem("PLAY"), "reserved");
  assert.equal(handleProblem("brad.m"), "invalid");
  for (const r of ["play", "login", "api", "signup", "welcome", "puzzles"]) assert.equal(handleProblem(r), "reserved", r);
  for (const r of ["Invitado-0042", "invitado", "INVITADOS"]) assert.equal(handleProblem(r), "reserved", r);
});

test("sameHandle no distingue mayúsculas", () => {
  assert.equal(sameHandle("Bradfield", "bradfield"), true);
  assert.equal(sameHandle("brad", "brad2"), false);
});
