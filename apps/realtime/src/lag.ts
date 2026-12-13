// Compensación de lag (el modelo LagTracker de scalachess, MIT): el cliente dice cuánto tardó su jugada en llegar y se
// le devuelve ese tiempo al reloj, pero solo hasta una cuota que se recarga despacio. Así una mala conexión no pierde
// por tiempo y mentir sobre el lag no da más que unos segundos en toda la partida.
//   comp = min(lag, cuota) · ganancia = min(1 s, estimado·2/5 + 150 ms) · cuota inicial 3×, máxima 7× la ganancia
export interface LagState {
  readonly quota: number;
  /** Lag estimado (media móvil de lo reportado), en ms */
  readonly estimate: number;
}

const gainOf = (estimate: number) => Math.min(1000, (estimate * 2) / 5 + 150);

export const initialLag = (): LagState => ({ quota: 3 * gainOf(0), estimate: 0 });

/** Lo que se devuelve al reloj por una jugada que reporta `lag` ms, y el estado para la siguiente */
export function compensate(state: LagState, lag: number): { comp: number; next: LagState } {
  const reported = Math.max(0, Math.min(lag, 5000));
  const comp = Math.min(reported, state.quota);
  const estimate = state.estimate === 0 ? reported : state.estimate * 0.8 + reported * 0.2;
  const gain = gainOf(estimate);
  return { comp, next: { estimate, quota: Math.min(state.quota - comp + gain, 7 * gain) } };
}
