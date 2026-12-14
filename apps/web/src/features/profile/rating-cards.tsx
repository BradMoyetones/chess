// Una tarjeta por ritmo y otra de puzzles (propuesta de la Fase 7, como chess.com): el rating de hoy, cuánto subió o
// bajó en los últimos 30 días y la línea de sus últimos resultados.
import { Sparkline } from "./rating-charts";
import { TRACKS, trend, type RatingPoint, type Track } from "./tracks";

export type TrackCard = { track: Track; rating: number | null; provisional: boolean; points: RatingPoint[] };

export function RatingCards({ cards }: { cards: TrackCard[] }) {
  return (
    <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c) => {
        const d = trend(c.points);
        return (
          <li key={c.track} className="rounded-2xl bg-card px-4 pt-3 pb-2 ring-1 ring-(--border)">
            <p className="text-sm text-muted-foreground">{TRACKS[c.track]}</p>
            <p className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tracking-[-0.02em] tabular-nums">{c.rating === null ? "—" : `${c.rating}${c.provisional ? "?" : ""}`}</span>
              {d !== null && d !== 0 && (
                <span className={`text-[13px] font-semibold tabular-nums ${d > 0 ? "text-emerald-600" : "text-destructive"}`} title="En los últimos 30 días">
                  {d > 0 ? "↑" : "↓"}{Math.abs(d)}
                </span>
              )}
            </p>
            <Sparkline points={c.points} />
          </li>
        );
      })}
    </ul>
  );
}
