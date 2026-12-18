import assert from "node:assert/strict";
import { test } from "node:test";
import { ago, noticeHref, noticeText } from "./format.ts";

const actor = { id: "u1", handle: "Ana B", image: null, country: null };

test("el texto y el enlace de cada aviso", () => {
  assert.equal(noticeText({ kind: "follow", game: null }), "empezó a seguirte");
  assert.equal(noticeText({ kind: "challenge", game: { id: "Abcdefgh", base: 180, increment: 2, rated: true } }), "te retó a 3+2 con rating");
  assert.equal(noticeText({ kind: "challenge", game: { id: "Abcdefgh", base: 600, increment: 0, rated: false } }), "te retó a 10+0 sin rating");
  assert.equal(noticeHref({ actor, game: null }), "/u/Ana%20B");
  assert.equal(noticeHref({ actor, game: { id: "Abcdefgh", base: 60, increment: 0, rated: false } }), "/game/Abcdefgh");
});

test("hace cuánto, en español", () => {
  const now = Date.UTC(2026, 11, 13, 12);
  assert.equal(ago(now - 20_000, now), "ahora");
  assert.equal(ago(now - 20 * 60_000, now), "hace 20 minutos");
  assert.equal(ago(now - 2 * 3_600_000, now), "hace 2 horas");
  assert.equal(ago(now - 86_400_000, now), "ayer");
});
