import assert from "node:assert/strict";
import { test } from "node:test";
import { soundForMove } from "./sounds.ts";

test("cada jugada suena según su SAN, con la prioridad de chess.com", () => {
  assert.deepEqual(["e4", "Nxe5", "O-O", "O-O-O", "e8=Q", "exd8=Q+", "Qh4#", "Bb5+"].map(soundForMove), ["move", "capture", "castle", "castle", "promote", "check", "check", "check"]);
});
