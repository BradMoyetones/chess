import assert from "node:assert/strict";
import { test } from "node:test";
import { judge, moveAccuracy, review, winPercent } from "./accuracy.ts";

test("% de victoria: igualdad 50, ventaja de blancas por encima, mate en los extremos", () => {
  assert.equal(winPercent({ cp: 0 }), 50);
  assert.ok(Math.abs(winPercent({ cp: 100 }) - 59.1) < 0.1);
  assert.equal(winPercent({ mate: 3 }), 100);
  assert.equal(winPercent({ mate: -2 }), 0);
});

test("una jugada sin pérdida vale 100; perder 15 puntos, mucho menos", () => {
  assert.equal(moveAccuracy(60, 60), 100);
  assert.ok(moveAccuracy(60, 45) < 55 && moveAccuracy(60, 45) > 45);
  assert.deepEqual([judge(4), judge(5), judge(10), judge(15)], [null, "inaccuracy", "mistake", "blunder"]);
});

test("en una partida, quien regala pierde precisión y su error se marca", () => {
  // Blancas juegan bien; negras regalan en su segunda jugada (de 48 % para blancas a 80 %)
  const r = review([50, 52, 51, 53, 80, 81, 80, 82, 81]);
  assert.ok(r.accuracy.white > 90, String(r.accuracy.white));
  assert.ok(r.accuracy.black < r.accuracy.white - 20, JSON.stringify(r.accuracy));
  assert.equal(r.moves[3]!.color, "black");
  assert.equal(r.moves[4]!.judgement, null);
  assert.deepEqual(r.moves.map((m) => m.judgement).filter(Boolean), ["blunder"]);
});
