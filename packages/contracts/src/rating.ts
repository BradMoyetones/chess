// Glicko-2 al leer: la desviación crece con el tiempo sin jugar (lichess, scalachess: 0,21436 periodos por día), así
// quien vuelve tras meses mueve más su rating y, tras unos seis meses sin jugar, vuelve a ser provisional. No se guarda: se calcula
// con la guardada y la fecha de su última partida con rating (`rating.updated_at`).
const SCALE = 173.7178;
const DAY_MS = 86_400_000;
export const RATING_PERIODS_PER_DAY = 0.21436;
export const MAX_DEVIATION = 500;
/** Provisional mientras la desviación sea alta (lichess: RD ≥ 110) */
export const PROVISIONAL_DEVIATION = 110;

export interface StoredRating {
  readonly deviation: number;
  readonly volatility: number;
  readonly updatedAt: Date | string;
}

/** La desviación de hoy: la guardada más σ² por cada periodo sin jugar, hasta 500 */
export function currentDeviation(r: StoredRating, now = Date.now()): number {
  const periods = (Math.max(0, now - new Date(r.updatedAt).getTime()) / DAY_MS) * RATING_PERIODS_PER_DAY;
  const phi = r.deviation / SCALE;
  return Math.min(MAX_DEVIATION, Math.sqrt(phi * phi + periods * r.volatility * r.volatility) * SCALE);
}

export const isProvisional = (r: StoredRating, now?: number) => currentDeviation(r, now) >= PROVISIONAL_DEVIATION;
