import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PREFERENCES, parsePreferences, SETTINGS, validChanges } from "./preferences.ts";

test("lo guardado vale si existe; lo desconocido, vacío o de otro tipo toma el valor por defecto", () => {
  assert.deepEqual(parsePreferences(null), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences({ pieceSet: "staunty", boardTheme: "no-existe", coordinates: "outside", premoves: "sí", showDests: false, extra: 1 }), {
    ...DEFAULT_PREFERENCES,
    pieceSet: "staunty",
    coordinates: "outside",
    showDests: false,
  });
});

test("de un cambio solo pasan las claves y valores válidos", () => {
  assert.deepEqual(validChanges({ boardTheme: "blue", coordinates: "diagonal", autoQueen: true, engineLines: 4, admin: true }), { boardTheme: "blue", autoQueen: true });
});

test("cada valor por defecto es una opción válida de su ajuste", () => {
  for (const [key, s] of Object.entries(SETTINGS)) assert.ok(s.kind === "toggle" || Object.hasOwn(s.options, s.default), key);
});
