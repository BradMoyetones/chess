import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePgn } from "@chess-fw/core";
import { openingOf } from "../openings/opening.ts";
import openings from "../openings/openings.json" with { type: "json" };
import { pgnOf, treeOf } from "./pgn.ts";

const moves = ["e2e4", "c7c5", "g1f3", "d7d6"];
const info = {
  event: "Blitz con rating", site: "https://chess.example/game/Ab12Cd34", startedAt: new Date("2026-12-15T21:05:09Z"),
  white: "ana", black: "bea", result: "1-0", elo: { white: 1500, black: 1490 }, diff: { white: 8, black: -8 },
  timeControl: { base: 180, increment: 2 }, termination: "timeout", gameId: "Ab12Cd34",
};

test("cabeceras de Lichess, apertura de la lista y [%clk] por jugada", () => {
  const pgn = pgnOf(treeOf(moves, [180000, 179500, 178000, 61234]), info, openings);
  for (const h of ['[Date "2026.12.15"]', '[UTCTime "21:05:09"]', '[WhiteRatingDiff "+8"]', '[BlackRatingDiff "-8"]', '[TimeControl "180+2"]', '[ECO "B50"]', '[Opening "Sicilian Defense: Modern Variations"]', '[Termination "Time forfeit"]'])
    assert.ok(pgn.includes(h), h);
  assert.ok(pgn.includes("1. e4 { [%clk 0:03:00] } 1... c5 { [%clk 0:02:59.5] }"));
  const back = parsePgn(pgn);
  assert.equal(back.headers.White, "ana");
});

test("sin relojes: los de antes de la migración 0010 o con ?clocks=0", () => {
  assert.ok(!pgnOf(treeOf(moves, null), info, openings).includes("%clk"));
  assert.ok(!pgnOf(treeOf(moves, [1, 2]), info, openings).includes("%clk"));
  assert.ok(!pgnOf(treeOf(moves, [1, 2, 3, 4]), info, openings, { clocks: false }).includes("%clk"));
});

test("la apertura es la última posición de la línea que está en la lista", () => {
  const fens = (ms: string[]) => { const t = treeOf(ms, null); const out = [t.fen]; let n = t; while (n.children[0]) { n = n.children[0]; out.push(n.fen); } return out; };
  assert.equal(openingOf(openings, fens(["e2e4"]))?.name, "King's Pawn Game");
  assert.equal(openingOf(openings, fens(["e2e4", "e7e5", "g1f3", "b8c6", "f1b5"]))?.eco, "C60");
  assert.equal(openingOf(openings, fens([])), null);
});
