import assert from "node:assert/strict";
import { test } from "node:test";
import { signTicket, verifyTicket } from "./ticket.ts";

const SECRET = "x".repeat(40);
const user = { sub: "user-1", name: "consola" };

test("un ticket firmado vale hasta que caduca", () => {
  const t = signTicket(user, SECRET, 1_000);
  assert.deepEqual(verifyTicket(t, SECRET, 1_000 + 59_999), user);
  assert.equal(verifyTicket(t, SECRET, 1_000 + 60_001), null);
});

test("otra clave, un payload tocado o basura no valen", () => {
  const t = signTicket(user, SECRET, 0);
  assert.equal(verifyTicket(t, "y".repeat(40), 0), null);
  const [data, mac] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "admin", name: "x", exp: 9e15 })).toString("base64url");
  assert.equal(verifyTicket(`${forged}.${mac}`, SECRET, 0), null);
  assert.equal(verifyTicket(`${data}.${mac}.extra`, SECRET, 0), null);
  assert.equal(verifyTicket("nada", SECRET, 0), null);
});

test("no firma con una clave corta", () => {
  assert.throws(() => signTicket(user, "corta"));
});

test("el ticket de un invitado lo marca; el de una cuenta no lleva la marca", () => {
  const guest = { sub: "anon-1", name: "Invitado-0042", guest: true };
  assert.deepEqual(verifyTicket(signTicket(guest, SECRET, 1_000), SECRET, 1_001), guest);
  assert.deepEqual(verifyTicket(signTicket({ ...user, guest: false }, SECRET, 1_000), SECRET, 1_001), user);
});
