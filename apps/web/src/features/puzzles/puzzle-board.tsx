"use client";
// Un puzzle: se ve la posición, el rival juega (animado, tras una pausa) y te toca. Cada respuesta suya también llega
// tras una pausa, nunca en el mismo instante que tu jugada. Se puede ir atrás y adelante para repasar. El primer error o el acierto se anotan una vez (con sesión) y
// ajustan tu rating; pedir la pista cuenta como fallo. «Siguiente» pide otro al servidor.
import { createPuzzle, type Shape } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Lightbulb, Microscope, Puzzle as PuzzleIcon, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChessBoard } from "@/features/board/chess-board";
import { missBadge } from "@/features/board/end-badges";
import { formatSan } from "@/features/board/san";
import { NavControls } from "@/features/board/nav-controls";
import { usePreferences } from "@/features/preferences/provider";
import { playSound } from "@/features/sound/sounds";
import { Note } from "@/features/settings/ui";
import { BarRow } from "@/features/shell/game-bar";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { recordAttempt } from "./actions";

export type PuzzleData = { id: string; fen: string; moves: string; rating: number };

// Pausas antes de la jugada del rival: al empezar, para ver la posición; después de la tuya, para que no sea brusca
const FIRST_MS = 700;
const REPLY_MS = 450;

export function PuzzleBoard({ data, rating: initialRating, signedIn }: { data: PuzzleData; rating: number; signedIn: boolean }) {
  const { prefs } = usePreferences();
  const router = useRouter();
  const puzzle = useGame(() => createPuzzle({ fen: data.fen, moves: data.moves.split(" ") }));
  const color = useStore(puzzle, (s) => s.color);
  const status = useStore(puzzle, (s) => s.status);
  const failed = useStore(puzzle, (s) => s.failed);
  const pending = useStore(puzzle, (s) => s.pending);
  const sound = prefs.sound ? prefs.soundSet : null;
  const started = useStore(puzzle, (s) => s.livePath !== "");
  const mistake = useStore(puzzle, (s) => s.mistake);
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
      puzzle.on("fail", () => { setHint([]); record(false); if (sound) playSound(sound, "illegal"); }),
      puzzle.on("move", ({ solver }) => { if (solver) setHint([]); }),
      puzzle.on("solved", ({ failed }) => record(!failed)),
    ];
    return () => offs.forEach((off) => off());
  }, [puzzle, record, sound]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => puzzle.advance(), started ? REPLY_MS : FIRST_MS);
    return () => clearTimeout(timer);
  }, [puzzle, pending, started]);

  const showHint = () => {
    const m = puzzle.hint();
    if (!m) return;
    setHint([{ orig: m.from, dest: m.to, brush: "G" }]);
    setHelped(true);
    record(false);
  };
  const solved = status === "solved";
  const title = solved ? (failed || helped ? "Resuelto, con ayuda" : "¡Resuelto!") : mistake ? `${formatSan(mistake.san, prefs.notation)} no es correcto` : `Juegan ${color === "white" ? "blancas" : "negras"}`;
  const sub = solved ? `Puzzle de ${data.rating}.` : mistake ? "Olvídate de ese error y vuelve a intentarlo." : !started ? "Mira la jugada del rival." : "Encuentra la mejor jugada.";

  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      board={
        <ChessBoard
          store={puzzle}
          orientation={prefs.whiteOnBottom ? "white" : color}
          shapes={hint}
          // Como chess.com: la jugada equivocada se queda, en rojo salmón y con una ✗, hasta «Reintentar»
          showLastMove={!mistake}
          marks={mistake ? [mistake.from, mistake.to].map((square) => ({ square, color: "rgb(255 119 105 / 0.5)" })) : []}
          badges={mistake ? [missBadge(mistake.to)] : []}
        />
      }
      panel={
        <Panel
          icon={PuzzleIcon}
          title="Puzzles"
          bar={
            <BarRow>
              {mistake ? (
                <Button variant="destructive" size="lg" className="flex-1" onClick={() => puzzle.retry()}><RotateCcw aria-hidden /> Reintentar</Button>
              ) : solved ? (
                <Button size="lg" className="flex-1" onClick={() => router.refresh()}>Siguiente</Button>
              ) : (
                <Button size="lg" className="flex-1" disabled={pending} onClick={showHint}><Lightbulb aria-hidden /> Pista</Button>
              )}
              {!solved && <Button variant="secondary" size="lg" className="flex-1" onClick={() => router.refresh()}>Saltar</Button>}
              <Link href={`/analysis?fen=${encodeURIComponent(data.fen)}`} className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1" })}><Microscope aria-hidden /> Analizar</Link>
            </BarRow>
          }
          inline={<NavControls onNavigate={(to) => puzzle.navigate(to)} />}
          footer={
            <>
              <NavControls onNavigate={(to) => puzzle.navigate(to)} />
              {mistake ? (
                <button type="button" className={btn.danger} onClick={() => puzzle.retry()}><RotateCcw className="size-5" aria-hidden /> Reintentar</button>
              ) : solved ? (
                <button type="button" className={btn.big} onClick={() => router.refresh()}>Siguiente</button>
              ) : (
                <button type="button" className={btn.big} disabled={pending} onClick={showHint}><Lightbulb className="size-5" aria-hidden /> Pista</button>
              )}
              <div className="flex gap-2">
                {!solved && <button type="button" className={`${btn.ghost} flex-1`} onClick={() => router.refresh()}>Saltar</button>}
                <Link href={`/analysis?fen=${encodeURIComponent(data.fen)}`} className={`${btn.ghost} flex-1`}>Analizar</Link>
              </div>
            </>
          }
        >
          <div role="status" className="flex items-center gap-3 border-b border-(--border) p-4">
            <span aria-hidden className={`size-9 shrink-0 rounded-lg ring-1 ring-black/10 dark:ring-white/15 ${color === "white" ? "bg-white" : "bg-neutral-900"} ${solved ? "bg-emerald-500!" : mistake ? "bg-destructive!" : ""}`} />
            <div>
              <p className="text-lg leading-tight font-extrabold tracking-[-0.02em]">{title}</p>
              <p className="text-sm text-muted-foreground">{sub}</p>
            </div>
          </div>
          <div className="p-4">
            <p className="text-sm font-medium text-muted-foreground">Tu rating</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-[-0.04em]">{rating.value}</span>
              {rating.delta !== 0 && (
                <span className={`text-sm font-semibold ${rating.delta > 0 ? "text-emerald-500" : "text-destructive"}`}>{rating.delta > 0 ? `+${rating.delta}` : rating.delta}</span>
              )}
            </p>
            {!signedIn && (
              <Note>
                <Link href="/login?next=/puzzles" className="font-medium text-foreground underline underline-offset-4">Entra</Link> para guardar tu rating.
              </Note>
            )}
          </div>
        </Panel>
      }
    />
  );
}
