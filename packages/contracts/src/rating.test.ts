import assert from "node:assert/strict";
import { test } from "node:test";
import { currentDeviation, isProvisional } from "./rating.ts";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 17);
const at = (days: number) => new Date(now - days * DAY);

test("la desviación crece con los días sin jugar y vuelve a provisional a los cinco o seis meses", () => {
  const r = { deviation: 60, volatility: 0.09 };
  assert.ok(Math.abs(currentDeviation({ ...r, updatedAt: at(0) }, now) - 60) < 1e-9);
  const month = currentDeviation({ ...r, updatedAt: at(30) }, now);
  assert.ok(month > 70 && month < 74, `30 días: ${month}`);
  assert.ok(!isProvisional({ ...r, updatedAt: at(150) }, now));
  assert.ok(isProvisional({ ...r, updatedAt: at(200) }, now));
  // Nunca pasa de 500, y una fecha futura (relojes desfasados) no la baja
  assert.equal(currentDeviation({ ...r, updatedAt: at(1e6) }, now), 500);
  assert.ok(Math.abs(currentDeviation({ ...r, updatedAt: at(-5) }, now) - 60) < 1e-9);
  // Llega como texto cuando pasa por la caché de Next
  assert.equal(currentDeviation({ ...r, updatedAt: at(30).toISOString() }, now), month);
});
