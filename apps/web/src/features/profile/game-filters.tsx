"use client";
// Los filtros de Partidas (como lichess): un botón por vista, el ritmo y la búsqueda por rival. Todo va en la URL
// (?tab=games&show=&tc=&q=), así el servidor filtra y el enlace se comparte; cambiar un filtro vuelve a la página 1.
import { Download, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, SHOW, type GameFilter } from "./tracks";

const ALL = "all";
const exportQuery = (f: GameFilter) =>
  new URLSearchParams({ ...(f.show !== ALL ? { show: f.show } : {}), ...(f.category ? { tc: f.category } : {}), ...(f.q ? { q: f.q } : {}) });

export function GameFilters({ filter }: { filter: GameFilter }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(filter.q);

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.set("tab", "games");
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (!v || v === ALL) next.delete(k);
      else next.set(k, v);
    }
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  // La búsqueda espera a que dejes de escribir
  useEffect(() => {
    if (q.trim() === filter.q) return;
    const t = setTimeout(() => go({ q: q.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="Mostrar" className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
        {(Object.keys(SHOW) as GameFilter["show"][]).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={filter.show === s}
            onClick={() => go({ show: s })}
            className="h-8 shrink-0 rounded-full px-3.5 text-sm font-semibold ring-1 ring-(--border) transition-colors hover:bg-foreground/5 aria-checked:bg-primary aria-checked:text-primary-foreground aria-checked:ring-primary"
          >
            {SHOW[s]}
          </button>
        ))}
      </div>
      <div className="flex w-full gap-2 sm:ms-auto sm:w-auto">
        <Select value={filter.category ?? ALL} onValueChange={(v) => go({ tc: String(v) })}>
          <SelectTrigger aria-label="Ritmo" className="w-40 shrink-0">
            <SelectValue>{(v: string) => (v === ALL ? "Todos los ritmos" : CATEGORIES[v as keyof typeof CATEGORIES])}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los ritmos</SelectItem>
            {Object.entries(CATEGORIES).map(([k, label]) => (
              <SelectItem key={k} value={k}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="relative min-w-0 flex-1 sm:w-52 sm:flex-none">
          <span className="sr-only">Buscar rival</span>
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar rival" maxLength={40} className="ps-8" />
        </label>
        {/* Todas las partidas con estos filtros, en un PGN (/u/[handle]/games.pgn) */}
        <a href={`${pathname}/games.pgn?${exportQuery(filter)}`} download aria-label="Descargar estas partidas en PGN" title="Descargar estas partidas en PGN" className={buttonVariants({ variant: "outline", size: "icon", className: "shrink-0" })}>
          <Download className="size-4" aria-hidden />
        </a>
      </div>
    </div>
  );
}
