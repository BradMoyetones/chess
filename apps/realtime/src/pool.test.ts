import assert from "node:assert/strict";
import { test } from "node:test";
import { createPool, windowFor } from "./pool.ts";

const tc = { base: 300, increment: 0 };
const seeker = (conn: string, rating: number, extra: Partial<{ userId: string; rated: boolean; timeControl: typeof tc; blocks: Set<string> }> = {}) => ({ conn, userId: extra.userId ?? conn, timeControl: extra.timeControl ?? tc, rated: extra.rated ?? true, rating, ...(extra.blocks ? { blocks: extra.blocks } : {}) });

test("la ventana se abre con la espera", () => {
  assert.deepEqual([0, 1999, 2000, 10_000, 19_999, 20_000].map(windowFor), [100, 100, 150, 350, 550, Infinity]);
});

test("empareja a los cercanos al momento y a los lejanos cuando la espera abre la ventana", () => {
  let t = 0;
  const pool = createPool<string>({ now: () => t });
  pool.join(seeker("a", 1500));
  pool.join(seeker("b", 1560));
  pool.join(seeker("c", 2100));
  assert.deepEqual(pool.wave().map(([x, y]) => [x.conn, y.conn]), [["a", "b"]]);
  t = 10_000; // c lleva 10 s (±350) y entra d, a 600 de distancia
  pool.join(seeker("d", 1500));
  assert.deepEqual(pool.wave(), []);
  t = 20_000; // pasados 20 s, cualquiera… pero ambos deben aceptar: d lleva 10 s
  assert.deepEqual(pool.wave(), []);
  t = 30_000;
  assert.deepEqual(pool.wave().map(([x, y]) => [x.conn, y.conn]), [["d", "c"]]);
  assert.equal(pool.size(), 0);
});

test("ritmos, rating y personas: nunca se mezclan, ni consigo mismo, ni con un bloqueado", () => {
  const pool = createPool<string>({ now: () => 0 });
  pool.join(seeker("a", 1500, { timeControl: { base: 60, increment: 0 } }));
  pool.join(seeker("b", 1500));
  pool.join(seeker("c", 1500, { rated: false }));
  pool.join(seeker("t1", 1500, { userId: "same" }));
  pool.join(seeker("t2", 1500, { userId: "same" }));
  pool.join(seeker("x1", 1700, { userId: "x", blocks: new Set(["y"]) }));
  pool.join(seeker("y1", 1700, { userId: "y" }));
  const pairs = pool.wave().map(([p, q]) => [p.userId, q.userId].sort().join());
  assert.deepEqual(pairs, ["b,same"]);
});

test("una búsqueda por persona: la de otra pestaña se reemplaza y se devuelve para avisarle", () => {
  const pool = createPool<string>({ now: () => 0 });
  assert.deepEqual(pool.join(seeker("tab1", 1500, { userId: "ana" })), []);
  assert.deepEqual(pool.join(seeker("tab2", 1500, { userId: "ana", timeControl: { base: 600, increment: 0 } })), ["tab1"]);
  assert.equal(pool.size(), 1);
  assert.ok(pool.has("tab2") && !pool.has("tab1"));
});
