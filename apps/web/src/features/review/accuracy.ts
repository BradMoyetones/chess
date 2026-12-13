// Precisión por jugada y por partida, como lichess, reimplementada desde la matemática (lila es AGPL; esto es propio):
//   % de victoria (blancas) = 50 + 50·(2 / (1 + e^(−0,00368208·cp)) − 1)
//   precisión de una jugada = 103,1668·e^(−0,04354·pérdida) − 3,1669 (+1 por lo imperfecto del análisis), entre 0 y 100
//   precisión de la partida = (media ponderada por volatilidad + media armónica) / 2; el peso de cada jugada es la
//   desviación típica del % de victoria en una ventana deslizante (tamaño n/10 entre 2 y 8), entre 0,5 y 12.
// Imprecisión, error y error grave: pérdidas de 5, 10 y 15 puntos de % de victoria (los 0,1/0,2/0,3 de lichess en −1…1).
export type Evaluation = { readonly cp: number } | { readonly mate: number };

export const winPercent = (e: Evaluation): number => {
  if ("mate" in e) return e.mate > 0 ? 100 : e.mate < 0 ? 0 : 50;
  const cp = Math.max(-1000, Math.min(1000, e.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
};

export const moveAccuracy = (before: number, after: number): number => {
  const loss = Math.max(0, before - after);
  return Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * loss) - 3.166924740191411 + 1));
};

export type Judgement = "inaccuracy" | "mistake" | "blunder" | null;
export const judge = (loss: number): Judgement => (loss >= 15 ? "blunder" : loss >= 10 ? "mistake" : loss >= 5 ? "inaccuracy" : null);

const std = (xs: readonly number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

export interface Review {
  readonly accuracy: { readonly white: number; readonly black: number };
  /** Por jugada (índice 0 = la primera jugada): quién la hizo, cuánto % perdió, su precisión y su juicio */
  readonly moves: readonly { readonly color: "white" | "black"; readonly loss: number; readonly accuracy: number; readonly judgement: Judgement }[];
}

/** `wins`: % de victoria de blancas en cada posición, desde la inicial (n jugadas → n + 1 posiciones) */
export function review(wins: readonly number[], firstMover: "white" | "black" = "white"): Review {
  const moves = wins.slice(1).map((after, i) => {
    const color = (i % 2 === 0) === (firstMover === "white") ? ("white" as const) : ("black" as const);
    // Desde el punto de vista de quien juega
    const b = color === "white" ? wins[i]! : 100 - wins[i]!, a = color === "white" ? after : 100 - after;
    const loss = Math.max(0, b - a);
    return { color, loss, accuracy: moveAccuracy(b, a), judgement: judge(loss) };
  });
  const size = Math.max(2, Math.min(8, Math.floor(wins.length / 10)));
  const windows = wins.length <= size ? [wins] : [...Array(size - 2).fill(wins.slice(0, size)), ...Array.from({ length: wins.length - size + 1 }, (_, i) => wins.slice(i, i + size))];
  const weights = moves.map((_, i) => Math.max(0.5, Math.min(12, std(windows[Math.min(i, windows.length - 1)]!))));
  const side = (color: "white" | "black") => {
    const own = moves.map((m, i) => ({ ...m, w: weights[i]! })).filter((m) => m.color === color);
    if (!own.length) return 100;
    const weighted = own.reduce((s, m) => s + m.accuracy * m.w, 0) / own.reduce((s, m) => s + m.w, 0);
    const harmonic = own.length / own.reduce((s, m) => s + 1 / Math.max(m.accuracy, 1e-3), 0);
    return (weighted + harmonic) / 2;
  };
  return { accuracy: { white: side("white"), black: side("black") }, moves };
}
