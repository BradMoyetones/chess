// shortcut: Elo con K fijo de 32; la Fase 4 lo cambia por Glicko-2 (con desviación, como Lichess).
const K = 32;

/** El rating de puzzles tras un intento: sube más al resolver uno difícil y baja más al fallar uno fácil */
export function ratedAfter(player: number, puzzle: number, win: boolean): number {
  const expected = 1 / (1 + 10 ** ((puzzle - player) / 400));
  return Math.max(100, Math.round(player + K * ((win ? 1 : 0) - expected)));
}
