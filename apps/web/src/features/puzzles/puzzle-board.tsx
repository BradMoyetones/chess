"use client";
// Un puzzle: el rival ya jugó; encuentra la continuación. El primer error o el acierto se anotan una vez (con sesión) y
// ajustan tu rating; pedir la pista cuenta como fallo. «Siguiente» pide otro al servidor.
import { createPuzzle, type Shape } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { Note } from "@/features/settings/ui";
import type { Look } from "@/features/themes/catalog";
import { recordAttempt } from "./actions";

const btn = "inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40";
const ghost = `${btn} bg-(--card-muted) text-foreground hover:bg-foreground/10`;
const primary = `${btn} bg-primary text-primary-foreground hover:bg-primary/85`;

export type PuzzleData = { id: string; fen: string; moves: string; rating: number };

export function PuzzleBoard({ data, look, rating: initialRating, signedIn }: { data: PuzzleData; look: Look; rating: number; signedIn: boolean }) {
  const router = useRouter();
  const puzzle = useGame(() => createPuzzle({ fen: data.fen, moves: data.moves.split(" ") }));
  const color = useStore(puzzle, (s) => s.color);
  const status = useStore(puzzle, (s) => s.status);
  const failed = useStore(puzzle, (s) => s.failed);
  const [wrong, setWrong] = useState(false);
  const [hint, setHint] = useState<Shape[]>([]);
  const [rating, setRating] = useState({ value: initialRating, delta: 0 });
  const [helped, setHelped] = useState(false);
  const recorded = useRef(false);

  const record = useCallback((win: boolean) => {
    if (recorded.current || !signedIn) return;
    recorded.current = true;
    void recordAttempt(data.id, win).then((r) => r && setRating({ value: r.rating, delta: r.delta }));
  }, [data.id, signedIn]);

  useEffect(() => {
    const offs = [
      puzzle.on("fail", () => { setWrong(true); setHint([]); record(false); }),
      puzzle.on("move", ({ solver }) => { if (solver) { setWrong(false); setHint([]); } }),
      puzzle.on("solved", ({ failed }) => record(!failed)),
    ];
    return () => offs.forEach((off) => off());
  }, [puzzle, record]);

  const showHint = () => {
    const m = puzzle.hint();
    if (!m) return;
    setHint([{ orig: m.from, dest: m.to, brush: "G" }]);
    setHelped(true);
    record(false);
  };
  const solved = status === "solved";
  const side = color === "white" ? "blancas" : "negras";

  return (
    <div className="gap-6 grid lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-200px))] min-w-[280px]">
        <ChessBoard look={look} store={puzzle} orientation={color} shapes={hint} />
      </div>

      <aside className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10">
        <div role="status">
          <p className="text-xl font-extrabold tracking-[-0.02em]">
            {solved ? (failed || helped ? "Resuelto, con ayuda" : "¡Resuelto!") : wrong ? "Esa no es" : `Juegan ${side}`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {solved ? `Puzzle de ${data.rating}.` : wrong ? "Prueba otra jugada." : "Encuentra la mejor jugada."}
          </p>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-extrabold tracking-[-0.04em]">{rating.value}</span>
          {rating.delta !== 0 && (
            <span className={`text-sm font-semibold ${rating.delta > 0 ? "text-emerald-500" : "text-destructive"}`}>
              {rating.delta > 0 ? `+${rating.delta}` : rating.delta}
            </span>
          )}
        </div>
        {!signedIn && (
          <Note>
            <Link href="/login?next=/puzzles" className="font-medium text-foreground underline underline-offset-4">Entra</Link> para guardar tu rating.
          </Note>
        )}

        <div className="mt-auto flex flex-wrap gap-2">
          {!solved && <button type="button" className={ghost} onClick={showHint}>Pista</button>}
          <Link href={`/analysis?fen=${encodeURIComponent(data.fen)}`} className={ghost}>Analizar</Link>
          <button type="button" className={solved ? primary : ghost} onClick={() => router.refresh()}>
            {solved ? "Siguiente" : "Saltar"}
          </button>
        </div>
      </aside>
    </div>
  );
}
