import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ended, Piece } from "@chess-fw/core";
import { endBadges } from "./end-badges.ts";

const pieces = new Map<string, Piece>([["e1", { role: "k", color: "white" }], ["e8", { role: "k", color: "black" }], ["h4", { role: "q", color: "black" }]]);
const end = (termination: Ended["termination"], winner: Ended["winner"]): Ended => ({ kind: "ended", result: winner === "white" ? "1-0" : winner ? "0-1" : "1/2-1/2", termination, winner });

test("mate: corona verde al ganador y mate rojo al rey que lo recibe", () => {
  assert.deepEqual(endBadges(end("checkmate", "black"), pieces).map((b) => [b.square, b.label]), [["e8", "Ganador"], ["e1", "Jaque mate"]]);
});

test("tablas y ahogado marcan a los dos reyes; sin final o con partida anulada, nada", () => {
  assert.deepEqual(endBadges(end("stalemate", null), pieces).map((b) => b.label), ["Ahogado", "Ahogado"]);
  assert.deepEqual(endBadges(end("agreement", null), pieces).map((b) => b.label), ["Tablas", "Tablas"]);
  assert.deepEqual(endBadges(null, pieces), []);
  assert.deepEqual(endBadges(end("abort", null), pieces), []);
});
