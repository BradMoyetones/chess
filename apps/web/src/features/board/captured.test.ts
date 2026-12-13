import assert from "node:assert/strict";
import { test } from "node:test";
import { captured } from "./captured.ts";

test("lista las piezas de ventaja de cada lado, de la más valiosa a la menos, con sus puntos", () => {
  const material = { white: { p: 2, r: 1 }, black: { n: 1 }, score: 4 };
  assert.deepEqual(captured(material, "white"), { roles: ["r", "p", "p"], points: 4 });
  assert.deepEqual(captured(material, "black"), { roles: ["n"], points: 0 });
});
