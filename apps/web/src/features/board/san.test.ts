import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSan, sanEs } from "./san.ts";

test("pasa las piezas a letras en español y deja enroques, casillas y promociones bien", () => {
  assert.deepEqual(["Nf3", "Qxe7+", "Rad1", "Bb5#", "Kxh2", "e8=Q", "O-O-O", "exd5"].map(sanEs), ["Cf3", "Dxe7+", "Tad1", "Ab5#", "Rxh2", "e8=D", "O-O-O", "exd5"]);
});

test("con figuras, cada pieza es su símbolo; con texto, la letra en español", () => {
  assert.deepEqual(["Nf3", "e8=Q", "O-O"].map((s) => formatSan(s, "figurine")), ["♘f3", "e8=♕", "O-O"]);
  assert.equal(formatSan("Qxe7+", "text"), "Dxe7+");
});
