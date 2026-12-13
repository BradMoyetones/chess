import assert from "node:assert/strict";
import { test } from "node:test";
import { evalText, whiteWinPercent } from "./eval.ts";

test("win% de blancas: 50 en igualdad, sube con ventaja y el mate es definitivo", () => {
  assert.equal(whiteWinPercent({ cp: 0 }), 50);
  assert.ok(whiteWinPercent({ cp: 300 }) > 75 && whiteWinPercent({ cp: 300 }) < 80);
  assert.equal(whiteWinPercent({ mate: 2 }), 100);
  assert.equal(whiteWinPercent({ mate: -1 }), 0);
});

test("texto de la evaluación", () => {
  assert.equal(evalText({ cp: 40 }), "+0,4");
  assert.equal(evalText({ cp: -120 }), "-1,2");
  assert.equal(evalText({ mate: 3 }), "#3");
  assert.equal(evalText({ mate: -2 }), "-#2");
});
