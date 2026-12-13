// Todo el contenido compila y su YAML es válido: un error rompe los tests, no la página (como en Koma)
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { compileEntry, VERSION } from "../changelog/entry.ts";
import { compileDoc } from "./compile.ts";
import { parseDocMeta } from "./source.ts";

const dir = (d: string) => new URL(`../../content/${d}/`, import.meta.url);

test("cada documento compila y su YAML es válido; los órdenes no se repiten", async () => {
  const orders = [];
  for (const f of readdirSync(dir("docs"))) {
    const { frontmatter, toc } = await compileDoc(readFileSync(new URL(f, dir("docs")), "utf8"));
    const meta = parseDocMeta(frontmatter, f.replace(/\.mdx$/, ""));
    assert.ok(toc.length > 0, `${f}: sin secciones para el índice`);
    orders.push(meta.order);
  }
  assert.equal(new Set(orders).size, orders.length);
});

test("cada lanzamiento compila, su YAML es válido y sus destacados apuntan a títulos que existen", async () => {
  const files = readdirSync(dir("changelog"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const version = f.replace(/\.mdx$/, "");
    assert.match(version, VERSION, f);
    const { meta } = await compileEntry(readFileSync(new URL(f, dir("changelog")), "utf8"), version);
    assert.equal(meta.version, version);
  }
});

test("un campo de más o de menos falla con un mensaje claro", () => {
  assert.throws(() => parseDocMeta({ title: "x", description: "y", order: 1, extra: 1 }, "doc"), /"extra" no existe/);
  assert.throws(() => parseDocMeta({ title: "x", order: 1 }, "doc"), /falta "description"/);
});
