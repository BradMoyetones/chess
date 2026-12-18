"use client";
// Revisión de partida en el análisis (7.8): Stockfish (en el navegador) busca las dos mejores líneas de cada posición de
// la línea principal y cada jugada sale con su categoría (classify.ts), una explicación por plantillas y, en el resumen,
// la precisión de cada bando y cuántas de cada categoría hizo.
import { lineTo, mainlinePath, positionOf, sanLine, type Color, type Evaluation, type Shape, type TreeNode } from "@chess-fw/core";
import type { Engine, Line } from "@chess-fw/engine";
import { ScanSearch } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { evalText } from "@/features/analysis/eval";
import { formatSan } from "@/features/board/san";
import { loadOpenings, openingOf } from "@/features/openings/opening";
import { btn } from "@/features/shell/panel";
import { review, winPercent } from "./accuracy";
import { CATEGORY, CategoryIcon, KEY_MOMENT, ORDER } from "./categories";
import { classify, type Category, type ClassifiedMove, type SearchedPosition } from "./classify";

// shortcut: profundidad fija; si 40 jugadas tardan más de ~40 s en equipos lentos, bajar a 12 o medir y ajustar
const DEPTH = 14;

export type ReviewedMove = ClassifiedMove & {
  readonly path: string;
  readonly uci: string;
  readonly san: string;
  readonly ply: number;
  /** La posición antes y después de la jugada */
  readonly fen: string;
  readonly fenAfter: string;
  /** Evaluación tras la jugada (blancas); null si terminó la partida */
  readonly after: Evaluation | null;
  /** La mejor línea del rival tras la jugada: su amenaza o la idea que sigue */
  readonly reply: readonly string[];
  /** La segunda mejor jugada, para explicar Genial */
  readonly second: string | null;
  /** El nombre de la apertura, en las de Teoría */
  readonly opening: string | null;
};

type State =
  | { readonly status: "idle" }
  | { readonly status: "running"; readonly done: number; readonly total: number }
  | { readonly status: "done"; readonly accuracy: { readonly white: number; readonly black: number }; readonly moves: readonly ReviewedMove[] };

export type GameReviewState = ReturnType<typeof useGameReview>;

export function useGameReview(tree: TreeNode, engine: Engine | null, onRunning: (running: boolean) => void) {
  const [state, setState] = useState<State>({ status: "idle" });
  const run = useRef(0);
  const main = mainlinePath(tree);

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
    const nodes = lineTo(tree, main);
    onRunning(true);
    setState({ status: "running", done: 0, total: nodes.length });
    const [openings] = await Promise.all([loadOpenings(), new Promise((r) => setTimeout(r, 50))]); // que el análisis en vivo suelte el motor
    const positions: SearchedPosition[] = [];
    const evals: (Evaluation | null)[] = [];
    for (const [i, node] of nodes.entries()) {
      if (run.current !== id) return;
      const end = positionOf(node.fen).end;
      if (end) {
        positions.push({ fen: node.fen, win: end.winner === "white" ? 100 : end.winner === "black" ? 0 : 50, lines: [] });
        evals.push(null);
      } else {
        const { lines } = await engine.search({ fen: node.fen, depth: DEPTH, multiPv: 2 }).catch(() => ({ lines: [] as readonly Line[] }));
        const top = lines.slice(0, 2).map((l) => ({ win: winPercent(l.eval), pv: l.pv }));
        positions.push({ fen: node.fen, win: top[0]?.win ?? positions.at(-1)?.win ?? 50, lines: top });
        evals.push(lines[0]?.eval ?? null);
      }
      setState({ status: "running", done: i + 1, total: nodes.length });
    }
    if (run.current !== id) return;
    const ucis = nodes.slice(1).map((n) => n.uci!);
    const classified = classify(positions, ucis, (fen) => openingOf(openings, [fen]) !== null);
    const moves = classified.map((c, i): ReviewedMove => ({
      ...c,
      path: main.slice(0, 2 * (i + 1)),
      uci: ucis[i]!,
      san: nodes[i + 1]!.san ?? "",
      ply: nodes[i + 1]!.ply,
      fen: nodes[i]!.fen,
      fenAfter: nodes[i + 1]!.fen,
      after: evals[i + 1] ?? null,
      reply: positions[i + 1]!.lines[0]?.pv ?? [],
      second: positions[i]!.lines[1]?.pv[0] ?? null,
      opening: c.category === "book" ? (openingOf(openings, [nodes[i + 1]!.fen])?.name ?? null) : null,
    }));
    setState({ status: "done", accuracy: review(positions.map((p) => p.win), positionOf(tree.fen).turn).accuracy, moves });
    onRunning(false);
  };

  const byPath = useMemo(() => new Map(state.status === "done" ? state.moves.map((m) => [m.path, m]) : []), [state]);
  return { state, start, byPath, length: lineTo(tree, main).length };
}

const COLOR_NAME: Record<Color, string> = { white: "las blancas", black: "las negras" };
const IS: Record<Category, string> = {
  brilliant: "es brillante", great: "es genial", best: "es la mejor", excellent: "es excelente", good: "es buena", book: "es teoría",
  forced: "es forzada", inaccuracy: "es una imprecisión", mistake: "es un error", miss: "es una oportunidad perdida", blunder: "es un error grave",
};

export function ReviewSection({ review: r, path, ready, notation, onSelect, onShapes, onPlay }: {
  review: GameReviewState;
  /** La posición que se ve: su jugada, si se revisó, sale explicada */
  path: string;
  ready: boolean;
  notation: "figurine" | "text";
  onSelect: (path: string) => void;
  /** Flechas de la idea o la amenaza sobre el tablero */
  onShapes: (shapes: Shape[]) => void;
  /** Jugar la mejor como variante desde la posición anterior */
  onPlay: (from: string, uci: string) => void;
}) {
  const { state } = r;
  if (r.length < 3) return null;
  if (state.status === "idle")
    return (
      <button type="button" className={`${btn.ghost} w-full`} disabled={!ready} onClick={() => void r.start()}>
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

  const viewed = r.byPath.get(path);
  const next = () => {
    const after = state.moves.find((m) => m.ply > (viewed?.ply ?? 0) && KEY_MOMENT.has(m.category));
    if (after) onSelect(after.path);
  };
  return (
    <div className="flex flex-col gap-3">
      {viewed ? <Coach move={viewed} notation={notation} onShapes={onShapes} onPlay={onPlay} onNext={next} /> : (
        <button type="button" className={`${btn.ghost} w-full`} onClick={next}>Ir al primer momento clave</button>
      )}
      <Summary accuracy={state.accuracy} moves={state.moves} />
    </div>
  );
}

function Coach({ move, notation, onShapes, onPlay, onNext }: { move: ReviewedMove; notation: "figurine" | "text"; onShapes: (shapes: Shape[]) => void; onPlay: (from: string, uci: string) => void; onNext: () => void }) {
  const san = (fen: string, uci: string | undefined) => (uci ? formatSan(sanLine(fen, [uci])[0] ?? uci, notation) : "");
  const best = san(move.fen, move.best?.[0]);
  // Lo que sigue tras la jugada: la mejor línea del rival y la respuesta
  const line = sanLine(move.fenAfter, move.reply.slice(0, 4)).map((s) => formatSan(s, notation)).join(" ");
  const threat = san(move.fenAfter, move.reply[0]);
  const rival = COLOR_NAME[move.color === "white" ? "black" : "white"];
  const points = Math.round(move.loss);
  const text: Record<Category, string> = {
    brilliant: `Entregas material y no quedas peor${line ? `: la mejor línea sigue ${line}` : ""}.`,
    great: `Era la única jugada buena: la siguiente mejor${move.second ? `, ${san(move.fen, move.second)},` : ""} perdía ${Math.round(move.gap ?? 0)} puntos.`,
    best: "La mejor jugada de la posición.",
    excellent: `Casi tan buena como la mejor, ${best}.`,
    good: `Correcta, aunque ${best} era mejor.`,
    book: move.opening ? `Teoría: ${move.opening}.` : "Jugada de teoría.",
    forced: "Era la única jugada legal.",
    inaccuracy: `Pierdes ${points} puntos de ventaja. Era mejor ${best}.`,
    mistake: `Pierdes ${points} puntos de ventaja. Era mejor ${best}.${threat ? ` Ahora ${rival} tienen ${threat}.` : ""}`,
    blunder: `Pierdes ${points} puntos de ventaja. Era mejor ${best}.${threat ? ` Ahora ${rival} tienen ${threat}.` : ""}`,
    miss: `${rival[0]!.toUpperCase() + rival.slice(1)} acababan de fallar: con ${best} quedabas ganando, y esta jugada lo deja pasar.`,
  };
  const arrow = (uci: string, brush: string): Shape => ({ orig: uci.slice(0, 2), dest: uci.slice(2, 4), brush });
  const bad = move.category === "inaccuracy" || move.category === "mistake" || move.category === "blunder" || move.category === "miss";
  const from = move.path.slice(0, -2);
  return (
    <div className="grid gap-2 rounded-xl p-3.5 ring-1 ring-(--border)">
      <div className="flex items-center gap-2.5">
        <CategoryIcon category={move.category} size={28} />
        <p className="flex-1 font-semibold">{Math.ceil(move.ply / 2)}{move.color === "white" ? "." : "…"} {formatSan(move.san, notation)} {IS[move.category]}</p>
        {move.after && <span className="rounded-md bg-(--card-muted) px-1.5 py-0.5 font-mono text-[13px] font-bold">{evalText(move.after)}</span>}
      </div>
      <p className="text-sm text-muted-foreground">{text[move.category]}</p>
      <div className="flex flex-wrap gap-1.5">
        {bad ? (
          <>
            {best && <button type="button" className={btn.ghost} onClick={() => onPlay(from, move.best![0]!)}>Mejor: {best}</button>}
            {threat && <button type="button" className={btn.ghost} onClick={() => onShapes([arrow(move.reply[0]!, "R")])}>Ver la amenaza</button>}
          </>
        ) : (
          <>
            {move.reply.length > 0 && <button type="button" className={btn.primary} onClick={() => onShapes(move.reply.slice(0, 2).map((u, i) => arrow(u, i ? "G" : "B")))}>Ver la idea</button>}
            <button type="button" className={btn.ghost} onClick={onNext}>Siguiente momento</button>
          </>
        )}
      </div>
    </div>
  );
}

const pct = (n: number) => n.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Summary({ accuracy, moves }: { accuracy: { white: number; black: number }; moves: readonly ReviewedMove[] }) {
  const count = (color: Color, c: Category) => moves.filter((m) => m.color === color && m.category === c).length;
  return (
    <table className="w-full text-[13.5px]">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th className="text-start font-normal" />
          <th className="w-14 text-end font-normal">Blancas</th>
          <th className="w-14 text-end font-normal">Negras</th>
        </tr>
        <tr className="border-b border-(--border)">
          <th className="pb-1.5 text-start font-normal text-muted-foreground">Precisión</th>
          <td className="pb-1.5 text-end text-xl font-bold tabular-nums">{pct(accuracy.white)}</td>
          <td className="pb-1.5 text-end text-xl font-bold tabular-nums">{pct(accuracy.black)}</td>
        </tr>
      </thead>
      <tbody>
        {ORDER.map((c) => (
          <tr key={c} className="h-6">
            <th className="text-start font-normal"><span className="flex items-center gap-2"><CategoryIcon category={c} />{CATEGORY[c].label}</span></th>
            <td className="text-end font-semibold tabular-nums">{count("white", c)}</td>
            <td className="text-end font-semibold tabular-nums">{count("black", c)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
