import assert from "node:assert/strict";
import { test } from "node:test";
import { NEW_PLAYER, update } from "./glicko.ts";

test("reproduce el ejemplo del paper de Glickman (tau 0,5)", () => {
  const r = update({ rating: 1500, deviation: 200, volatility: 0.06 }, [
    { opponent: { rating: 1400, deviation: 30, volatility: 0.06 }, score: 1 },
    { opponent: { rating: 1550, deviation: 100, volatility: 0.06 }, score: 0 },
    { opponent: { rating: 1700, deviation: 300, volatility: 0.06 }, score: 0 },
  ], 0.5);
  // El paper da 1464,06 / 151,52 / 0,05999 calculando con valores intermedios redondeados
  assert.ok(Math.abs(r.rating - 1464.06) < 0.02, String(r.rating));
  assert.ok(Math.abs(r.deviation - 151.52) < 0.01, String(r.deviation));
  assert.ok(Math.abs(r.volatility - 0.05999) < 1e-5, String(r.volatility));
});

test("dos jugadores nuevos: el que gana sube lo que el otro baja y la desviación se acota", () => {
  const win = update(NEW_PLAYER, [{ opponent: NEW_PLAYER, score: 1 }]);
  const loss = update(NEW_PLAYER, [{ opponent: NEW_PLAYER, score: 0 }]);
  assert.ok(win.rating > 1500 && loss.rating < 1500);
  assert.equal(Math.round(win.rating - 1500), Math.round(1500 - loss.rating));
  assert.ok(win.deviation < 500 && win.deviation >= 45);
  assert.ok(win.deviation >= 110); // sigue provisional tras una partida
  const draw = update(NEW_PLAYER, [{ opponent: NEW_PLAYER, score: 0.5 }]);
  assert.equal(Math.round(draw.rating), 1500);
});
