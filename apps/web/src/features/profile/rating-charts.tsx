"use client";
// Las gráficas de rating del perfil con evilcharts (como Koma): la línea pequeña de cada tarjeta por ritmo y la curva
// completa de Estadísticas, con un botón por ritmo y puzzles.
import { useState } from "react";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { RatingPoint, Track } from "./tracks";

const config = { rating: { label: "Rating", colors: { light: ["var(--chart-1)"] } } } satisfies ChartConfig;
const day = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });
// Una curva de pocos días repetiría la misma fecha en cada punto: lleva la hora
const hour = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
// Que la curva llene el alto: sin esto el eje arranca en 0 y un rating de 1500 se ve plano
const domain: [string, string] = ["dataMin - 15", "dataMax + 15"];

/** La línea de una tarjeta: los últimos 30 puntos, sin ejes ni tooltip */
export function Sparkline({ points }: { points: RatingPoint[] }) {
  if (points.length < 2) return <div className="mt-2 h-9 border-b border-dashed border-(--border)" aria-hidden />;
  const data = points.slice(-30).map((p) => ({ rating: p.rating }));
  return (
    <div className="mt-2 h-9" aria-hidden>
      <EvilAreaChart data={data} config={config} curveType="monotone" className="aspect-auto size-full">
        <EvilAreaChart.YAxis hide domain={domain} />
        <EvilAreaChart.Area dataKey="rating" variant="gradient" strokeVariant="solid" strokeWidth={1.5} />
      </EvilAreaChart>
    </div>
  );
}

/** Estadísticas: la curva del ritmo elegido (o de puzzles) */
export function RatingChart({ history, labels, initial }: { history: Record<Track, RatingPoint[]>; labels: Record<Track, string>; initial: Track }) {
  const [track, setTrack] = useState<Track>(initial);
  const points = history[track];
  const fmt = points.length > 1 && +points.at(-1)!.t - +points[0]!.t < 2 * 86_400_000 ? hour : day;
  const data = points.map((p) => ({ label: fmt.format(p.t), rating: p.rating }));
  return (
    <section aria-label="Historial de rating" className="rounded-2xl p-4 ring-1 ring-(--border) sm:p-5">
      <div role="radiogroup" aria-label="Ritmo" className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(labels) as Track[]).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={t === track}
            onClick={() => setTrack(t)}
            className="h-8 rounded-full px-3.5 text-sm font-semibold ring-1 ring-(--border) transition-colors hover:bg-foreground/5 aria-checked:bg-primary aria-checked:text-primary-foreground aria-checked:ring-primary"
          >
            {labels[t]}
          </button>
        ))}
      </div>
      {data.length < 2 ? (
        <p className="grid h-56 place-items-center text-sm text-muted-foreground sm:h-64">
          {track === "puzzles" ? "Aún no hay puzzles resueltos para dibujar la curva." : `Aún no hay partidas de ${labels[track].toLowerCase()} con rating.`}
        </p>
      ) : (
        <EvilAreaChart key={track} data={data} config={config} curveType="monotone" className="aspect-auto h-56 w-full sm:h-64">
          <EvilAreaChart.Grid />
          <EvilAreaChart.XAxis dataKey="label" minTickGap={24} interval="preserveStartEnd" />
          <EvilAreaChart.YAxis width={44} allowDecimals={false} domain={domain} />
          <EvilAreaChart.Tooltip variant="frosted-glass" roundness="xl" />
          <EvilAreaChart.Area dataKey="rating" variant="gradient" strokeVariant="solid" strokeWidth={2}>
            <EvilAreaChart.ActiveDot variant="default" />
          </EvilAreaChart.Area>
        </EvilAreaChart>
      )}
    </section>
  );
}
