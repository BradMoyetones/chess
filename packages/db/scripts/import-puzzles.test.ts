import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLine, stripSkippableFrames, topByBucket } from "./import-puzzles.ts";

test("lee una línea del CSV y descarta las impopulares o inestables", () => {
  const ok = "00sHx,q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17,e8d7 a2e6 d7d8 f7f8,1760,80,83,72,mate mateIn2 middlegame short,https://lichess.org/yyznGmXs/black#34,Italian_Game";
  assert.deepEqual(parseLine(ok), { id: "00sHx", fen: "q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17", moves: "e8d7 a2e6 d7d8 f7f8", rating: 1760, themes: "mate mateIn2 middlegame short", plays: 72 });
  assert.equal(parseLine(ok.replace(",80,83,", ",80,40,")), null); // popularidad 40
  assert.equal(parseLine(ok.replace(",80,83,", ",120,83,")), null); // rating inestable
  assert.equal(parseLine("PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags"), null);
});

test("se queda con los más jugados de cada franja de 100", () => {
  const row = (id: string, rating: number, plays: number) => ({ id, fen: "", moves: "", themes: "", rating, plays });
  const rows = [row("a", 1510, 5), row("b", 1590, 50), row("c", 1550, 20), row("d", 1610, 1), row("e", 1505, 9)];
  assert.deepEqual(topByBucket(rows, 2).map(r => r.id).sort(), ["b", "c", "d"]);
});

test("quita los frames skippable de pzstd y deja los frames reales, aunque lleguen partidos", async () => {
  const skip = (size: number) => Buffer.concat([Buffer.from("502a4d1804000000", "hex"), Buffer.from(Uint32Array.of(size).buffer)]);
  const a = Buffer.from("28b52ffd0458ffff", "hex");
  const b = Buffer.from("28b52ffd01", "hex");
  const whole = Buffer.concat([skip(a.length), a, skip(b.length), b]);
  async function* chunks() { yield whole.subarray(0, 5); yield whole.subarray(5, 14); yield whole.subarray(14, 25); yield whole.subarray(25); }
  const out: Buffer[] = [];
  for await (const c of stripSkippableFrames(chunks())) out.push(c);
  assert.deepEqual(Buffer.concat(out), Buffer.concat([a, b]));
});
