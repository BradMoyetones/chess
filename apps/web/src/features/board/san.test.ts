import assert from "node:assert/strict";
import { test } from "node:test";
import { sanEs } from "./san.ts";

test("pasa las piezas a letras en español y deja enroques, casillas y promociones bien", () => {
  assert.deepEqual(["Nf3", "Qxe7+", "Rad1", "Bb5#", "Kxh2", "e8=Q", "O-O-O", "exd5"].map(sanEs), ["Cf3", "Dxe7+", "Tad1", "Ab5#", "Rxh2", "e8=D", "O-O-O", "exd5"]);
});
