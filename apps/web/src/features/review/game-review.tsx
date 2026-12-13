"use client";
// Revisión de partida en el análisis: Stockfish (en el navegador) evalúa cada posición de la línea principal y salen la
// precisión de cada bando, las imprecisiones, errores y errores graves, y los momentos clave para ir a verlos.
import { lineTo, mainlinePath, positionOf, type TreeNode } from "@chess-fw/core";
import type { Engine } from "@chess-fw/engine";
import { ScanSearch } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatSan } from "@/features/board/san";
import { btn } from "@/features/shell/panel";
import { review, winPercent, type Judgement, type Review } from "./accuracy";

const DEPTH = 12; // rápido en el navegador y suficiente para la precisión
const LABEL: Record<NonNullable<Judgement>, { text: string; color: string }> = {
  inaccuracy: { text: "Imprecisión", color: "rgb(247 192 69)" },
  mistake: { text: "Error", color: "rgb(229 143 42)" },
  blunder: { text: "Error grave", color: "rgb(202 52 49)" },
};

export function GameReview({ tree, engine, notation, onRunning, onSelect }: { tree: TreeNode; engine: Engine | null; notation: "figurine" | "text"; onRunning: (running: boolean) => void; onSelect: (path: string) => void }) {
  const [state, setState] = useState<{ status: "idle" } | { status: "running"; done: number; total: number } | { status: "done"; result: Review; sans: string[]; paths: string[] }>({ status: "idle" });
  const run = useRef(0);
  const main = mainlinePath(tree);
  const nodes = lineTo(tree, main);

  // Otra partida cargada: la revisión anterior ya no vale
  useEffect(() => {
    run.current++;
    setState({ status: "idle" });
    onRunning(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar la partida
  }, [tree.fen, main]);

  const start = async () => {
    if (!engine) return;
    const id = ++run.current;
    onRunning(true);
    setState({ status: "running", done: 0, total: nodes.length });
    await new Promise((r) => setTimeout(r, 50)); // que el análisis en vivo suelte el motor
    const wins: number[] = [];
    for (const [i, node] of nodes.entries()) {
      if (run.current !== id) return;
      const end = positionOf(node.fen).end;
      if (end) wins.push(end.winner === "white" ? 100 : end.winner === "black" ? 0 : 50);
      else {
        const { lines } = await engine.search({ fen: node.fen, depth: DEPTH }).catch(() => ({ lines: [] }));
        wins.push(lines[0] ? winPercent(lines[0].eval) : (wins.at(-1) ?? 50));
      }
      setState({ status: "running", done: i + 1, total: nodes.length });
    }
    if (run.current !== id) return;
    const firstMover = positionOf(tree.fen).turn;
    setState({ status: "done", result: review(wins, firstMover), sans: nodes.slice(1).map((n) => formatSan(n.san ?? "", notation)), paths: nodes.slice(1).map((_, i) => main.slice(0, 2 * (i + 1))) });
    onRunning(false);
  };

  if (nodes.length < 3) return null;
  if (state.status === "idle")
    return (
      <button type="button" className={`${btn.ghost} w-full`} disabled={!engine} onClick={() => void start()}>
        <ScanSearch className="size-4" aria-hidden /> Revisar partida
      </button>
    );
  if (state.status === "running")
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="text-sm font-medium">Revisando la partida… {state.done}/{state.total}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(state.done / state.total) * 100}%` }} />
        </div>
      </div>
    );

  const { result, sans, paths } = state;
  const count = (color: "white" | "black", j: NonNullable<Judgement>) => result.moves.filter((m) => m.color === color && m.judgement === j).length;
  const key = result.moves.map((m, i) => ({ ...m, i })).filter((m) => m.judgement);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {(["white", "black"] as const).map((c) => (
          <div key={c} className="rounded-xl p-3 ring-1 ring-(--border)">
            <p className="text-xs text-muted-foreground">{c === "white" ? "Blancas" : "Negras"}</p>
            <p className="text-2xl font-extrabold tabular-nums">{result.accuracy[c].toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">precisión</p>
            <ul className="mt-2 flex flex-col gap-0.5 text-xs">
              {(Object.keys(LABEL) as NonNullable<Judgement>[]).map((j) => (
                <li key={j} className="flex justify-between"><span style={{ color: LABEL[j].color }}>{LABEL[j].text}</span><span className="tabular-nums">{count(c, j)}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {key.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm font-medium">Momentos clave</p>
          <ul className="flex flex-col">
            {key.map((m) => (
              <li key={m.i}>
                <button type="button" onClick={() => onSelect(paths[m.i]!)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-foreground/5">
                  <span className="w-10 shrink-0 text-muted-foreground tabular-nums">{Math.floor(m.i / 2) + 1}{m.color === "white" ? "." : "…"}</span>
                  <span className="font-semibold">{sans[m.i]}</span>
                  <span className="ms-auto text-xs font-medium" style={{ color: LABEL[m.judgement!].color }}>{LABEL[m.judgement!].text} · −{m.loss.toFixed(0)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
