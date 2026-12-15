import assert from "node:assert/strict";
import { test } from "node:test";
import { answerLog } from "./chat-rules.ts";

test("el rechazo va en la línea de su oferta; sin ella, aparte", () => {
  const log = [{ at: 0, text: "Partida iniciada" }, { at: 5, text: "ana ofreció tablas" }, { at: 9, text: "ana volvió" }];
  assert.deepEqual(answerLog(log, "ana ofreció tablas", " · rechazadas", "bea rechazó las tablas", 20), [log[0], { at: 5, text: "ana ofreció tablas · rechazadas" }, log[2]]);
  // Una oferta ya respondida no se vuelve a marcar: la nueva respuesta queda aparte
  const answered = answerLog(log, "ana ofreció tablas", " · rechazadas", "x", 20);
  assert.deepEqual(answerLog(answered, "ana ofreció tablas", " · rechazadas", "bea rechazó las tablas", 30).at(-1), { at: 30, text: "bea rechazó las tablas" });
});
