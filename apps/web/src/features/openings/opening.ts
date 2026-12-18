// La apertura de una partida o de una posición, según la lista CC0 de Lichess (openings.json, de scripts/openings.ts).
// En el servidor se importa entera; en el navegador, con loadOpenings(), en su propio trozo y solo al necesitarla.
export type Opening = { readonly eco: string; readonly name: string };
/** Posición (4 primeras partes del FEN) → [ECO, nombre] */
export type OpeningTable = Readonly<Record<string, readonly string[]>>;

const epd = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

/** La última posición de la línea que está en la lista: la más precisa, como Lichess */
export function openingOf(table: OpeningTable, fens: readonly string[]): Opening | null {
  for (let i = fens.length - 1; i >= 0; i--) {
    const hit = table[epd(fens[i]!)];
    if (hit) return { eco: hit[0]!, name: hit[1]! };
  }
  return null;
}

export const loadOpenings = (): Promise<OpeningTable> => import("./openings.json").then((m) => m.default as OpeningTable);
