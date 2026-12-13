"use client";
// Análisis: tablero libre con árbol de variantes, Stockfish en la posición que se ve (3 líneas, profundidad 20) con
// barra de evaluación y flechas, e importar/exportar PGN o FEN. ← y → recorren las jugadas.
import { createAnalysis, sanLine, type Color, type Shape } from "@chess-fw/core";
import type { Line } from "@chess-fw/engine";
import { useGame, useStore } from "@chess-fw/react";
import { useEffect, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { ChessBoard } from "@/features/board/chess-board";
import { MoveTree } from "@/features/board/move-tree";
import { sanEs } from "@/features/board/san";
import { useEngine } from "@/features/engine/use-engine";
import { Choice, Note } from "@/features/settings/ui";
import type { Look } from "@/features/themes/catalog";
import { EvalBar } from "./eval-bar";
import { evalText } from "./eval";

const DEPTH = 20;
const LINES = 3;
const FORMATS = { pgn: "PGN", fen: "FEN" } as const;

const btn = "inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40";
const ghost = `${btn} bg-(--card-muted) text-foreground hover:bg-foreground/10`;
const panel = "flex min-w-0 flex-col gap-4 rounded-[24px] bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10";

/** El PGN o FEN de la URL; si no se puede leer, el tablero inicial y el aviso */
function start(pgn?: string, fen?: string): { analysis: ReturnType<typeof createAnalysis>; error: boolean } {
  try {
    return { analysis: createAnalysis(pgn ? { pgn } : fen ? { fen } : {}), error: false };
  } catch {
    return { analysis: createAnalysis(), error: true };
  }
}

export function AnalysisBoard({ look, pgn, fen }: { look: Look; pgn?: string; fen?: string }) {
  const failed = useRef(false);
  // useGame vuelve a llamar a esto tras el desmontaje de StrictMode: siempre uno nuevo
  const analysis = useGame(() => {
    const started = start(pgn, fen);
    failed.current = started.error;
    return started.analysis;
  });
  const engine = useEngine();
  const viewed = useStore(analysis, (s) => s.viewed);
  const tree = useStore(analysis, (s) => s.tree);
  const path = useStore(analysis, (s) => s.path);
  const [orientation, setOrientation] = useState<Color>("white");
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [format, setFormat] = useState<keyof typeof FORMATS>("pgn");
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ tone?: "ok" | "error"; text: string } | null>(() => (failed.current ? { tone: "error", text: "No se pudo leer la partida del enlace." } : null));

  // Stockfish en la posición que se ve; las líneas se pintan como mucho una vez por cuadro
  useEffect(() => {
    setLines([]);
    if (!engine || viewed.end) return;
    let cancelled = false;
    let frame = 0;
    let latest: readonly Line[] = [];
    engine
      .search({
        fen: viewed.fen,
        depth: DEPTH,
        multiPv: LINES,
        onInfo: (info) => {
          latest = info;
          if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (!cancelled) setLines(latest); });
        },
      })
      .then(({ lines }) => !cancelled && setLines(lines))
      .catch(() => {}); // stop() al cambiar de posición
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      engine.stop();
    };
  }, [engine, viewed.fen, viewed.end]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft") analysis.navigate("prev");
      else if (e.key === "ArrowRight") analysis.navigate("next");
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [analysis]);

  const shapes: Shape[] = lines.flatMap((l, i) => (l.pv[0] ? [{ orig: l.pv[0].slice(0, 2), dest: l.pv[0].slice(2, 4), brush: i === 0 ? "G" : "B" }] : []));
  const best = lines[0];

  const load = () => {
    try {
      analysis.load(format === "pgn" ? { pgn: text } : { fen: text.trim() });
      setNote({ tone: "ok", text: "Cargado." });
    } catch {
      setNote({ tone: "error", text: format === "pgn" ? "Ese PGN no es válido." : "Ese FEN no es válido." });
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(format === "pgn" ? analysis.pgn() : viewed.fen);
    setNote({ tone: "ok", text: `${FORMATS[format]} copiado.` });
  };

  return (
    <div className="gap-6 grid lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100dvh-200px))] min-w-[280px] gap-2 sm:gap-3">
        <EvalBar value={best?.eval ?? null} flipped={orientation === "black"} />
        <div className="min-w-0 flex-1">
          <ChessBoard look={look} store={analysis} orientation={orientation} shapes={shapes} />
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-4">
        <section className={panel} aria-label="Motor">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-2xl font-semibold">{best ? evalText(best.eval) : viewed.end ? "—" : "…"}</p>
            <p className="text-xs text-muted-foreground">{best ? `Stockfish 19 · profundidad ${best.depth}` : viewed.end ? "Partida terminada" : "Calculando"}</p>
          </div>
          <ol className="flex flex-col gap-1.5 text-sm">
            {lines.map((l) => (
              <li key={l.multiPv} className="flex gap-2">
                <span className="w-12 shrink-0 font-mono font-semibold">{evalText(l.eval)}</span>
                <span className="truncate text-muted-foreground">{sanLine(viewed.fen, l.pv.slice(0, 8)).map(sanEs).join(" ")}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={panel} aria-label="Jugadas">
          <div className="max-h-64 min-h-16 overflow-y-auto">
            <MoveTree root={tree} path={path} onSelect={(p) => analysis.navigate(p)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ghost} aria-label="Primera" onClick={() => analysis.navigate("first")}>«</button>
            <button type="button" className={ghost} aria-label="Anterior" onClick={() => analysis.navigate("prev")}>‹</button>
            <button type="button" className={ghost} aria-label="Siguiente" onClick={() => analysis.navigate("next")}>›</button>
            <button type="button" className={ghost} aria-label="Última" onClick={() => analysis.navigate("last")}>»</button>
            <button type="button" className={ghost} onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}>Girar</button>
          </div>
        </section>

        <section className={panel} aria-label="Importar y exportar">
          <Choice value={format} options={FORMATS} label="Formato" onChange={(f) => { setFormat(f); setNote(null); }} />
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} spellCheck={false} placeholder={format === "pgn" ? "1. e4 e5 2. Cf3…" : "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"} className="font-mono text-xs" aria-label={FORMATS[format]} />
          <div className="flex gap-2">
            <button type="button" className={ghost} disabled={!text.trim()} onClick={load}>Cargar</button>
            <button type="button" className={ghost} onClick={copy}>Copiar {format === "pgn" ? "la partida" : "la posición"}</button>
          </div>
          {note && <Note tone={note.tone}>{note.text}</Note>}
        </section>
      </aside>
    </div>
  );
}
