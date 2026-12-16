import assert from "node:assert/strict";
import { test } from "node:test";
import { baseCategory, classify, sacrifices, type SearchedPosition } from "./classify.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const at = (fen: string, win: number, ...lines: [number, string][]): SearchedPosition => ({ fen, win, lines: lines.map(([w, m]) => ({ win: w, pv: [m] })) });
const never = () => false;

test("cortes de chess.com: 2, 5, 10 y 20 puntos", () => {
  assert.deepEqual([0.3, 1.9, 4.9, 9.9, 19.9, 20].map((l) => baseCategory(l, false)), ["best", "excellent", "good", "inaccuracy", "mistake", "blunder"]);
  assert.equal(baseCategory(3, true), "best");
});

test("teoría mientras la posición siga en la lista; forzada si era la única legal", () => {
  const book = (fen: string) => fen === AFTER_E4;
  const [e4, e5] = classify([at(START, 50, [50, "e2e4"]), at(AFTER_E4, 50, [50, "e7e5"]), at(AFTER_E5, 50)], ["e2e4", "e7e5"], book);
  assert.equal(e4!.category, "book");
  assert.equal(e5!.category, "best"); // fuera de la lista ya no es teoría
  const only = classify([at("k7/8/8/8/8/8/1q6/K7 w - - 0 1", 50, [50, "a1b2"]), at("k7/8/8/8/8/8/1K6/8 b - - 0 1", 50)], ["a1b2"], never);
  assert.equal(only[0]!.category, "forced");
});

test("genial: la única buena; no si solo toma una pieza suelta", () => {
  const [great] = classify([at(START, 60, [60, "e2e4"], [45, "d2d4"]), at(AFTER_E4, 60)], ["e2e4"], never);
  assert.equal(great!.category, "great");
  const take = "4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1";
  const [obvious] = classify([at(take, 80, [80, "d1d5"], [50, "e1f2"]), at("4k3/8/8/3Q4/8/8/8/4K3 b - - 0 1", 80)], ["d1d5"], never);
  assert.equal(obvious!.category, "best");
});

test("brillante: el alfil que se entrega en h7; un cambio no lo es", () => {
  const before = "rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 7";
  const after = "rnbq1rk1/pppn1ppB/4p3/3pP3/1b1P4/2N2N2/PPP2PPP/R1BQK2R b KQ - 0 7";
  assert.ok(sacrifices(after, "white", 1));
  const [greek] = classify([at(before, 62, [62, "d3h7"], [55, "e1g1"]), at(after, 62)], ["d3h7"], never);
  assert.equal(greek!.category, "brilliant");
  // Cf6xe6 toma un caballo y el peón de d7 lo retoma: caballo por caballo
  assert.ok(!sacrifices("4k3/3p4/4N3/8/8/8/8/4K3 b - - 0 1", "white", 3));
});

test("oportunidad perdida: el rival falló y la jugada lo devuelve", () => {
  const moves = classify([at(START, 50, [50, "d2d4"]), at(AFTER_E4, 35, [25, "d7d5"]), at(AFTER_E5, 50)], ["e2e4", "e7e5"], never);
  assert.deepEqual(moves.map((m) => m.category), ["mistake", "miss"]);
  assert.equal(moves[1]!.loss, 25);
});
