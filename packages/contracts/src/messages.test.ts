import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryOf, gameId, newGameId, parseClient, TIME_CONTROLS } from "./messages.ts";

test("solo pasan mensajes con forma válida", () => {
  assert.deepEqual(parseClient('{"type":"move","uci":"e7e8q","ply":12}'), { type: "move", uci: "e7e8q", ply: 12 });
  for (const bad of ['{"type":"move","uci":"e9e4","ply":0}', '{"type":"move","uci":"e2e4"}', '{"type":"admin"}', '{"type":"draw","action":"force"}', "no es json", '{"type":"hello","game":"../etc"}'])
    assert.equal(parseClient(bad), null, bad);
});

test("la categoría sale de base + 40·incremento, como lichess", () => {
  assert.deepEqual(TIME_CONTROLS.map(categoryOf), ["bullet", "blitz", "blitz", "blitz", "rapid", "rapid", "classical"]);
});

test("los ids nuevos cumplen el formato y no se repiten", () => {
  const ids = Array.from({ length: 200 }, newGameId);
  assert.ok(ids.every((id) => gameId.safeParse(id).success));
  assert.equal(new Set(ids).size, ids.length);
});

test("chat: se recorta, no puede ir vacío ni pasar de CHAT_MAX", () => {
  assert.deepEqual(parseClient('{"type":"chat","text":"  gg  "}'), { type: "chat", text: "gg" });
  for (const bad of ['{"type":"chat","text":"   "}', `{"type":"chat","text":"${"a".repeat(141)}"}`, '{"type":"chat"}']) assert.equal(parseClient(bad), null, bad);
});
