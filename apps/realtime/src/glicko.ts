// Glicko-2 (Glickman, «Example of the Glicko-2 system», 2013), con los parámetros de lichess: empieza en 1500 ± 500,
// volatilidad 0,09, tau 0,75 y la desviación entre 45 y 500. Se actualiza tras cada partida (un periodo = una partida).
// shortcut: sin el aumento de la desviación por inactividad que aplica lichess; añadirlo cuando haya jugadores inactivos.
export interface Glicko {
  readonly rating: number;
  readonly deviation: number;
  readonly volatility: number;
}

export const NEW_PLAYER: Glicko = { rating: 1500, deviation: 500, volatility: 0.09 };
/** Provisional mientras la desviación sea alta (lichess: RD ≥ 110) */
export const isProvisional = (g: Glicko) => g.deviation >= 110;

const SCALE = 173.7178;
const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));

/** El nuevo rating de `player` tras jugar contra `opponents` con `scores` (1 gana, 0,5 tablas, 0 pierde) */
export function update(player: Glicko, games: readonly { opponent: Glicko; score: number }[], tau = 0.75, limits = { min: 45, max: 500 }): Glicko {
  const mu = (player.rating - 1500) / SCALE, phi = player.deviation / SCALE, sigma = player.volatility;
  if (!games.length) return { ...player, deviation: Math.min(limits.max, Math.sqrt(phi * phi + sigma * sigma) * SCALE) };
  let vInv = 0, sum = 0;
  for (const { opponent, score } of games) {
    const muJ = (opponent.rating - 1500) / SCALE, gJ = g(opponent.deviation / SCALE);
    const e = 1 / (1 + Math.exp(-gJ * (mu - muJ)));
    vInv += gJ * gJ * e * (1 - e);
    sum += gJ * (score - e);
  }
  const v = 1 / vInv, delta = v * sum;

  // Nueva volatilidad: método de Illinois (paso 5 del paper)
  const a = Math.log(sigma * sigma);
  const f = (x: number) => (Math.exp(x) * (delta * delta - phi * phi - v - Math.exp(x))) / (2 * (phi * phi + v + Math.exp(x)) ** 2) - (x - a) / (tau * tau);
  let A = a, B: number;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else {
    let k = 1;
    while (f(a - k * tau) < 0) k++;
    B = a - k * tau;
  }
  let fA = f(A), fB = f(B);
  while (Math.abs(B - A) > 1e-6) {
    const C = A + ((A - B) * fA) / (fB - fA), fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const sigmaNew = Math.exp(A / 2);

  const phiStar = Math.sqrt(phi * phi + sigmaNew * sigmaNew);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muNew = mu + phiNew * phiNew * sum;
  return { rating: SCALE * muNew + 1500, deviation: Math.min(limits.max, Math.max(limits.min, SCALE * phiNew)), volatility: sigmaNew };
}
