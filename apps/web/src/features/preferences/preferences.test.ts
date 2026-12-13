import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PREFERENCES, parsePreferences, validChanges } from "./preferences.ts";

test("lo guardado vale si existe; lo desconocido o vacío toma el valor por defecto", () => {
  assert.deepEqual(parsePreferences(null), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences({ pieceSet: "staunty", boardTheme: "no-existe", coordinates: "outside", extra: 1 }), {
    ...DEFAULT_PREFERENCES,
    pieceSet: "staunty",
    coordinates: "outside",
  });
});

test("de un cambio solo pasan las claves válidas", () => {
  assert.deepEqual(validChanges({ boardTheme: "blue", coordinates: "diagonal", admin: true }), { boardTheme: "blue" });
});
