"use client";
// Análisis: tablero libre con árbol de variantes, Stockfish en la posición que se ve (3 líneas, profundidad 20) con
// barra de evaluación y flechas, e importar/exportar PGN o FEN. ← → recorren las jugadas.
import { createAnalysis, lineTo, mainlinePath, sanLine, writePgn, type Color, type Shape } from "@chess-fw/core";
import type { Line } from "@chess-fw/engine";
import { useGame, useStore } from "@chess-fw/react";
import { FlipVertical2, Microscope, Share2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { site } from "@/config/site";
import { ChessBoard } from "@/features/board/chess-board";
import { MoveTree } from "@/features/board/move-tree";
import { NavControls } from "@/features/board/nav-controls";
import { InitialAvatar, PlayerBar } from "@/features/board/player-bar";
import { endBadges } from "@/features/board/end-badges";
import { formatSan } from "@/features/board/san";
import { useEngine } from "@/features/engine/use-engine";
import { withoutClocks } from "@/features/live/pgn";
import { loadOpenings, openingOf, type OpeningTable } from "@/features/openings/opening";
import { usePreferences } from "@/features/preferences/provider";
import { CategoryIcon, categoryBadge } from "@/features/review/categories";
import { ReviewSection, useGameReview } from "@/features/review/game-review";
import { useShare, type ShareSource } from "@/features/share/share-dialog";
import { Choice, Note } from "@/features/settings/ui";
import { BarIcon, BarNav, BarRow, BarSeparator } from "@/features/shell/game-bar";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { EvalBar } from "./eval-bar";
import { evalText } from "./eval";

const FORMATS = { pgn: "PGN", fen: "FEN" } as const;
const section = "border-b border-(--border) p-4";

/** El PGN o FEN del enlace; si no se puede leer, el tablero inicial y el aviso */
function start(pgn?: string, fen?: string): { analysis: ReturnType<typeof createAnalysis>; error: boolean } {
  try {
    return { analysis: createAnalysis(pgn ? { pgn } : fen ? { fen } : {}), error: false };
  } catch {
    return { analysis: createAnalysis(), error: true };
  }
}

export function AnalysisBoard({ pgn, fen }: { pgn?: string; fen?: string }) {
  const { prefs } = usePreferences();
  const multiPv = Number(prefs.engineLines);
  const engineTime = prefs.engineTime;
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
  const headers = useStore(analysis, (s) => s.headers);
  const [orientation, setOrientation] = useState<Color>("white");
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [format, setFormat] = useState<keyof typeof FORMATS>("pgn");
  const [text, setText] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [note, setNote] = useState<{ tone?: "ok" | "error"; text: string } | null>(() => (failed.current ? { tone: "error", text: "No se pudo leer la partida del enlace." } : null));

  // Stockfish en la posición que se ve; las líneas se pintan como mucho una vez por cuadro
  useEffect(() => {
    setLines([]);
    if (!engine || viewed.end || reviewing) return; // la revisión usa el motor mientras dura
    let cancelled = false;
    let frame = 0;
    let latest: readonly Line[] = [];
    engine
      .search({
        fen: viewed.fen,
        // «Sin límite»: hasta cambiar de posición (profundidad 99, más de lo que se llega a esperar)
        ...(engineTime === "none" ? { depth: 99 } : { movetime: Number(engineTime) * 1000 }),
        multiPv,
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
  }, [engine, viewed.fen, viewed.end, engineTime, multiPv, reviewing]);

  // La apertura de la línea hasta la posición que se ve (la lista de Lichess, en su propio trozo)
  const [openings, setOpenings] = useState<OpeningTable | null>(null);
  useEffect(() => void loadOpenings().then(setOpenings, () => {}), []);
  const opening = openings && openingOf(openings, lineTo(tree, path).map((n) => n.fen));

  const source = useMemo<ShareSource>(() => ({
    title: "Compartir análisis",
    link: new URL(`/analysis?pgn=${encodeURIComponent(writePgn(tree, headers))}`, site.url).href,
    pgn: async (clocks) => writePgn(clocks ? tree : withoutClocks(tree), headers),
    clocks: lineTo(tree, mainlinePath(tree)).some((n) => n.clock !== undefined),
    fen: viewed.fen,
    pieces: viewed.pieces,
    lastMove: viewed.lastMove,
    orientation,
    name: "chess_analisis",
  }), [tree, headers, viewed, orientation]);
  const { share, dialog: shareDialog } = useShare(source);

  const reviewed = useGameReview(tree, engine, setReviewing);
  const move = reviewed.byPath.get(path);
  // La idea o la amenaza de la revisión, hasta cambiar de posición
  const [reviewShapes, setReviewShapes] = useState<Shape[] | null>(null);
  useEffect(() => setReviewShapes(null), [path]);

  const navigate = useCallback((to: Parameters<typeof analysis.navigate>[0]) => analysis.navigate(to), [analysis]);
  const shapes: Shape[] = reviewShapes ?? lines.flatMap((l, i) => (l.pv[0] ? [{ orig: l.pv[0].slice(0, 2), dest: l.pv[0].slice(2, 4), brush: i === 0 ? "G" : "B" }] : []));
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
  const bar = (color: Color) => {
    const name = headers[color === "white" ? "White" : "Black"] ?? (color === "white" ? "Blancas" : "Negras");
    const elo = headers[color === "white" ? "WhiteElo" : "BlackElo"];
    return <PlayerBar name={name} rating={elo} avatar={<InitialAvatar name={name} />} color={color} material={viewed.material} pieceSet={prefs.pieceSet} active={viewed.turn === color && !viewed.end} />;
  };
  const other: Color = orientation === "white" ? "black" : "white";

  return (
    <>
    <GameLayout
      outside={prefs.coordinates === "outside"}
      aside={<EvalBar value={best?.eval ?? null} flipped={orientation === "black"} />}
      top={bar(other)}
      board={<ChessBoard badges={[...endBadges(viewed.end, viewed.pieces), ...(move ? [categoryBadge(move.category, move.uci.slice(2, 4))] : [])]} store={analysis} orientation={orientation} shapes={shapes} />}
      bottom={bar(orientation)}
      panel={
        <Panel
          icon={Microscope}
          title="Análisis"
          bar={
            <BarRow>
              <BarNav onNavigate={navigate} first />
              <BarSeparator />
              <BarIcon label="Girar tablero" icon={FlipVertical2} onClick={() => setOrientation(other)} />
              <BarIcon label="Compartir" icon={Share2} onClick={share} />
            </BarRow>
          }
          footer={
            <>
              <NavControls onNavigate={navigate} />
              <div className="flex gap-2">
                <button type="button" className={`${btn.ghost} flex-1`} onClick={() => setOrientation(other)}>
                  <FlipVertical2 className="size-4" aria-hidden /> Girar tablero
                </button>
                <button type="button" className={`${btn.ghost} flex-1`} onClick={share}>
                  <Share2 className="size-4" aria-hidden /> Compartir
                </button>
              </div>
            </>
          }
        >
          <section className={section} aria-label="Motor">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-mono text-2xl font-semibold">{best ? evalText(best.eval) : viewed.end ? "—" : "…"}</p>
              <p className="text-xs text-muted-foreground">{best ? `Stockfish 19 · prof. ${best.depth}` : viewed.end ? "Partida terminada" : "Calculando"}</p>
            </div>
            <ol className="mt-3 flex flex-col gap-1.5 text-sm">
              {lines.map((l) => (
                <li key={l.multiPv} className="flex gap-2">
                  <span className="w-12 shrink-0 font-mono font-semibold">{evalText(l.eval)}</span>
                  <span className="truncate text-muted-foreground">{sanLine(viewed.fen, l.pv.slice(0, 8)).map((s) => formatSan(s, prefs.notation)).join(" ")}</span>
                </li>
              ))}
            </ol>
          </section>
          <section className={section} aria-label="Jugadas">
            {opening && (
              <p className="mb-2 text-sm font-medium">
                <span className="me-1.5 font-mono text-muted-foreground">{opening.eco}</span>
                {opening.name}
              </p>
            )}
            <MoveTree root={tree} path={path} onSelect={(p) => analysis.navigate(p)} badge={(p) => { const m = reviewed.byPath.get(p); return m && <CategoryIcon category={m.category} />; }} />
          </section>
          <section className={section} aria-label="Revisión">
            <ReviewSection
              review={reviewed}
              path={path}
              ready={!!engine}
              notation={prefs.notation}
              onSelect={(p) => analysis.navigate(p)}
              onShapes={setReviewShapes}
              onPlay={(from, uci) => { analysis.navigate(from); analysis.move(uci); }}
            />
          </section>
          <section className="flex flex-col gap-3 p-4" aria-label="Importar y exportar">
            <Choice value={format} options={FORMATS} label="Formato" onChange={(f) => { setFormat(f); setNote(null); }} />
            <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} spellCheck={false} placeholder={format === "pgn" ? "Pega un PGN: 1. e4 e5 2. Cf3…" : "Pega un FEN"} className="font-mono text-xs" aria-label={FORMATS[format]} />
            <div className="flex gap-2">
              <button type="button" className={`${btn.ghost} flex-1`} disabled={!text.trim()} onClick={load}>Cargar</button>
              <button type="button" className={`${btn.ghost} flex-1`} onClick={copy}>Copiar {format === "pgn" ? "partida" : "posición"}</button>
            </div>
            {note && <Note tone={note.tone}>{note.text}</Note>}
          </section>
        </Panel>
      }
    />
    {shareDialog}
    </>
  );
}
