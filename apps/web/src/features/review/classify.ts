// La categoría de cada jugada en la revisión (7.8), con reglas propias sobre el % de victoria de Stockfish. Los cortes son
// los que publica chess.com (pérdida frente a la mejor jugada: 2, 5, 10 y 20 puntos); Genial, Brillante y Oportunidad
// perdida siguen las ideas públicas de chess.com y de WintrChess (GPL-3, solo como referencia: nada de su código).
import { attackers, positionOf, type Color, type Square } from "@chess-fw/core";

export type Category = "book" | "forced" | "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder" | "great" | "brilliant" | "miss";

export type SearchedPosition = {
  readonly fen: string;
  /** % de victoria de blancas aquí: la mejor línea o, si la partida acabó, el resultado */
  readonly win: number;
  /** Las mejores líneas desde aquí (MultiPV 2): % de blancas y jugadas en UCI. Vacío si la partida acabó */
  readonly lines: readonly { readonly win: number; readonly pv: readonly string[] }[];
};

export type ClassifiedMove = {
  readonly category: Category;
  readonly color: Color;
  /** Puntos de % de victoria perdidos frente a la mejor jugada, para quien jugó */
  readonly loss: number;
  /** La mejor jugada y su línea (UCI); null si no se buscó */
  readonly best: readonly string[] | null;
  /** Lo que pierde la segunda mejor frente a la mejor (Genial) */
  readonly gap: number | null;
};

/** Sin ella seguías ganando de sobra: ni Genial ni Brillante */
const WINNING = 90;
/** La jugada deja perdiendo: no es Genial */
const LOSING = 30;
/** Brillante: no quedas peor después */
const NOT_WORSE = 45;
/** Oportunidad perdida: la mejor respuesta al fallo del rival dejaba ganando */
const WON = 70;

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const other = (c: Color): Color => (c === "white" ? "black" : "white");
const turnOf = (fen: string): Color => (fen.split(" ")[1] === "b" ? "black" : "white");

export function baseCategory(loss: number, playedBest: boolean): Category {
  if (playedBest || loss < 0.5) return "best";
  return loss < 2 ? "excellent" : loss < 5 ? "good" : loss < 10 ? "inaccuracy" : loss < 20 ? "mistake" : "blunder";
}

/** Una pieza propia (no peón ni rey) queda a merced del rival tras la jugada, por más de lo que se tomó: atacada por una
 *  de menos valor o con más atacantes que defensores */
export function sacrifices(after: string, color: Color, captured: number): boolean {
  const { pieces } = positionOf(after);
  for (const [square, piece] of pieces) {
    if (piece.color !== color || piece.role === "p" || piece.role === "k" || VALUE[piece.role]! <= captured) continue;
    const hits = attackers(after, square, other(color));
    if (!hits.length) continue;
    const cheaper = hits.some((s) => VALUE[pieces.get(s)!.role]! < VALUE[piece.role]!);
    if (cheaper || hits.length > attackers(after, square, color).length) return true;
  }
  return false;
}

/** `positions`: las n + 1 posiciones de la partida (la inicial y una tras cada jugada); `moves`: las n jugadas (UCI).
 *  `inBook`: si una posición está en la lista de aperturas; la teoría cuenta mientras no se salga de ella. */
export function classify(positions: readonly SearchedPosition[], moves: readonly string[], inBook: (fen: string) => boolean): ClassifiedMove[] {
  const out: ClassifiedMove[] = [];
  let book = true;
  for (const [i, uci] of moves.entries()) {
    const before = positions[i]!, after = positions[i + 1]!;
    const color = turnOf(before.fen);
    const pov = (w: number) => (color === "white" ? w : 100 - w);
    const top = before.lines[0], second = before.lines[1];
    const bestWin = pov(top?.win ?? before.win), afterWin = pov(after.win);
    const loss = Math.max(0, bestWin - afterWin);
    const gap = second ? bestWin - pov(second.win) : null;
    const move = (category: Category): ClassifiedMove => ({ category, color, loss, best: top?.pv ?? null, gap });

    book = book && inBook(after.fen);
    if (book) { out.push(move("book")); continue; }
    const position = positionOf(before.fen);
    if ([...position.dests.values()].reduce((n, d) => n + d.length, 0) === 1) { out.push(move("forced")); continue; }

    let category = baseCategory(loss, top?.pv[0] === uci);
    const to = uci.slice(2, 4) as Square;
    const taken = position.pieces.get(to);
    const captured = taken ? VALUE[taken.role]! : 0;
    const withoutIt = second ? pov(second.win) : bestWin;
    const prev = out.at(-1);

    if ((category === "mistake" || category === "blunder") && prev && prev.color !== color && prev.loss >= 10 && bestWin >= WON) category = "miss";
    else if ((category === "best" || category === "excellent") && uci.length === 4 && afterWin >= NOT_WORSE && withoutIt < WINNING && sacrifices(after.fen, color, captured)) category = "brilliant";
    else if (
      category === "best" && gap !== null && gap >= 10 && withoutIt < WINNING && afterWin >= LOSING && !position.check &&
      // Tomar una pieza suelta es obvio, aunque sea la única buena
      !(taken && attackers(before.fen, to, other(color)).length === 0)
    ) category = "great";
    out.push(move(category));
  }
  return out;
}
