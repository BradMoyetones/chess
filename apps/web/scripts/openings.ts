// Genera src/features/openings/openings.json desde la lista de aperturas de Lichess (CC0,
// https://github.com/lichess-org/chess-openings), fijada en un commit para que el resultado no cambie solo.
// Clave: la posición sin contadores (las 4 primeras partes del FEN, como la escribe @chess-fw/core). Valor: [ECO, nombre].
// Correr desde apps/web: node scripts/openings.ts
import { writeFileSync } from "node:fs";
import { lineTo, mainlinePath, parsePgn } from "@chess-fw/core";

const COMMIT = "48a8c0e733facfdc9a3723fe882e51ec28014074";
const out: Record<string, [string, string]> = {};
for (const file of ["a", "b", "c", "d", "e"]) {
  const res = await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}/${file}.tsv`);
  if (!res.ok) throw new Error(`${file}.tsv: ${res.status}`);
  for (const row of (await res.text()).trim().split("\n").slice(1)) {
    const [eco, name, pgn] = row.split("\t");
    const { tree } = parsePgn(pgn!);
    const fen = lineTo(tree, mainlinePath(tree)).at(-1)!.fen;
    out[fen.split(" ").slice(0, 4).join(" ")] ??= [eco!, name!];
  }
}
writeFileSync(new URL("../src/features/openings/openings.json", import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, "posiciones");
