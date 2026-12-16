"use client";
// Editor de posiciones: reservas arriba y abajo del tablero (cada color de su lado). Una pieza de la
// reserva se arrastra a cualquier casilla, y si ya había otra la reemplaza; las del tablero se arrastran a donde sea y,
// soltadas fuera, se quitan. Tocar una pieza de la reserva la deja elegida para ponerla casilla por casilla (tocar otra
// igual la quita); la goma borra tocando y el clic derecho quita. Turno, enroques, al paso, FEN y enlace al lado.
import type { Board } from "@chess-fw/board";
import { createEditor, type Castling, type Color, type Piece, type Role, type Square } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { Eraser, FlipVertical2, Hand, PencilRuler } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChessBoard } from "@/features/board/chess-board";
import { usePreferences } from "@/features/preferences/provider";
import { Choice, Note, Switch } from "@/features/settings/ui";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { pieceSrc } from "@/features/themes/catalog";

const SQUARES = [..."abcdefgh"].flatMap((f) => [..."12345678"].map((r) => f + r));
const ROLES: readonly Role[] = ["k", "q", "r", "b", "n", "p"];
const NAMES: Record<string, string> = { k: "rey", q: "dama", r: "torre", b: "alfil", n: "caballo", p: "peón" };
const TURNS = { white: "Blancas", black: "Negras" } as const;
const NO_EP = "-";
// Cada enroque pide el rey y la torre en su casilla inicial
const CASTLING: { key: keyof Castling; label: string; color: Color; king: Square; rook: Square }[] = [
  { key: "whiteShort", label: "Blancas O-O", color: "white", king: "e1", rook: "h1" },
  { key: "whiteLong", label: "Blancas O-O-O", color: "white", king: "e1", rook: "a1" },
  { key: "blackShort", label: "Negras O-O", color: "black", king: "e8", rook: "h8" },
  { key: "blackLong", label: "Negras O-O-O", color: "black", king: "e8", rook: "a8" },
];

const is = (pieces: ReadonlyMap<Square, Piece>, square: Square, color: Color, role: Role) => {
  const p = pieces.get(square);
  return p?.color === color && p.role === role;
};

/** La mano (arrastrar, el modo por defecto), la goma o una pieza para poner tocando */
type Tool = Piece | "erase" | null;

export function PositionEditor() {
  const { prefs } = usePreferences();
  const params = useSearchParams();
  const editor = useGame(() => createEditor({ fen: validStart(params.get("fen")) }));
  const snap = useStore(editor);
  const board = useRef<Board>(null);
  const [tool, setTool] = useState<Tool>(null);
  const [orientation, setOrientation] = useState<Color>("white");
  const [fen, setFen] = useState<string | null>(null); // lo que se escribe en el campo, hasta que se cargue
  const [fenError, setFenError] = useState(false);
  const [copied, setCopied] = useState<"fen" | "link" | null>(null);
  const src = (p: Piece) => pieceSrc(prefs.pieceSet, p.color === "white" ? "w" : "b", p.role);
  const path = `/editor?fen=${encodeURIComponent(snap.fen)}`;

  // La dirección sigue a la posición, para compartirla o recargar sin perderla (sin pasar por el router: no hay que
  // volver a pintar la página)
  useEffect(() => history.replaceState(history.state, "", path), [path]);

  // Cualquier pieza va a cualquier casilla, con cualquier herramienta
  const dests = useMemo(() => new Map([...snap.pieces.keys()].map((from) => [from, SQUARES.filter((to) => to !== from)])), [snap.pieces]);

  const tap = (square: Square) => {
    if (tool === "erase") editor.put(square, null);
    else if (tool) editor.put(square, is(snap.pieces, square, tool.color, tool.role) ? null : tool);
  };
  const move = ({ from, to }: { from: Square; to: Square }) => {
    const piece = snap.pieces.get(from);
    if (!piece) return;
    editor.put(from, null);
    editor.put(to, piece);
  };
  const loadFen = () => {
    const ok = editor.load((fen ?? "").trim());
    setFenError(!ok);
    if (ok) setFen(null);
  };
  const copy = (what: "fen" | "link") => {
    void navigator.clipboard.writeText(what === "fen" ? snap.fen : new URL(path, location.origin).href);
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 1500);
  };
  const reserve = (color: Color) => (
    <Reserve color={color} tool={tool} onTool={setTool} src={src} onDrag={(piece, e) => board.current?.dragNew(piece, e.nativeEvent)} />
  );
  const other: Color = orientation === "white" ? "black" : "white";

  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={reserve(other)}
      bottom={reserve(orientation)}
      board={
        <ChessBoard
          ref={board}
          pieces={snap.pieces}
          dests={dests}
          showDests={false}
          // Con una pieza o la goma elegida, tocar pone o borra: tocar dos casillas no debe mover la primera
          {...(tool ? { moveMethod: "drag" as const } : {})}
          onMove={move}
          onSquareTap={tap}
          onDrop={({ piece, to }) => editor.put(to, piece)}
          onDropOff={(from) => editor.put(from, null)}
          onRightClick={(square) => editor.put(square, null)}
          orientation={orientation}
        />
      }
      panel={
        <Panel
          icon={PencilRuler}
          title="Editor"
          footer={
            <>
              {snap.valid.ok ? (
                <Link href={`/analysis?fen=${encodeURIComponent(snap.fen)}`} className={btn.big}>Analizar</Link>
              ) : (
                <span aria-disabled className={`${btn.big} pointer-events-none opacity-40`}>Analizar</span>
              )}
              <div className="flex gap-2">
                <button type="button" className={`${btn.ghost} flex-1`} onClick={() => editor.reset()}>Inicial</button>
                <button type="button" className={`${btn.ghost} flex-1`} onClick={() => editor.clear()}>Vaciar</button>
                <button type="button" aria-label="Girar tablero" className={`${btn.ghost} flex-1`} onClick={() => setOrientation(other)}>
                  <FlipVertical2 className="size-4" aria-hidden /> Girar
                </button>
              </div>
            </>
          }
        >
          <p className="border-b border-(--border) p-4 text-sm text-muted-foreground">
            {tool === "erase"
              ? "Toca una pieza para quitarla."
              : tool
                ? `Toca casillas para poner ${NAMES[tool.role]} ${tool.color === "white" ? "blanco" : "negro"}; donde ya está, se quita.`
                : "Arrastra desde las reservas, mueve entre casillas o suelta fuera para quitar. Toca una pieza de la reserva para ponerla casilla por casilla."}
          </p>
          <section className="flex items-center justify-between gap-4 border-b border-(--border) p-4">
            <p className="text-sm font-medium">Juegan</p>
            <Choice value={snap.turn} options={TURNS} label="Turno" onChange={(t) => editor.setTurn(t)} />
          </section>
          <section className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-(--border) p-4" aria-label="Enroques">
            {CASTLING.map((c) => {
              const possible = is(snap.pieces, c.king, c.color, "k") && is(snap.pieces, c.rook, c.color, "r");
              return (
                <label key={c.key} className="flex items-center justify-between gap-3 text-sm">
                  {c.label}
                  <Switch checked={possible && snap.castling[c.key]} disabled={!possible} label={c.label} onChange={(v) => editor.setCastling({ [c.key]: v })} />
                </label>
              );
            })}
          </section>
          <section className="flex items-center justify-between gap-4 border-b border-(--border) p-4">
            <p id="ep-label" className="text-sm font-medium">Al paso</p>
            <Select value={snap.enPassant ?? NO_EP} onValueChange={(v) => editor.setEnPassant(v === NO_EP ? null : String(v))} disabled={!snap.enPassantSquares.length}>
              <SelectTrigger aria-labelledby="ep-label" className="w-32">
                <SelectValue>{(v: string) => (v === NO_EP ? "Ninguna" : v)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_EP}>Ninguna</SelectItem>
                {snap.enPassantSquares.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
          <section className="flex flex-col gap-2 p-4" aria-label="FEN y enlace">
            <label htmlFor="editor-fen" className="text-sm font-medium">FEN</label>
            <div className="flex gap-2">
              <Input id="editor-fen" value={fen ?? snap.fen} onChange={(e) => { setFen(e.target.value); setFenError(false); }} onKeyDown={(e) => e.key === "Enter" && loadFen()} spellCheck={false} className="font-mono text-xs" />
              {fen === null ? (
                <button type="button" className={btn.ghost} onClick={() => copy("fen")}>{copied === "fen" ? "Copiado" : "Copiar"}</button>
              ) : (
                <button type="button" className={btn.ghost} onClick={loadFen}>Cargar</button>
              )}
            </div>
            {fenError ? <Note tone="error">Ese FEN no es válido.</Note> : !snap.valid.ok && <Note tone="error">Posición no válida: {snap.valid.error}</Note>}
            <label htmlFor="editor-link" className="mt-2 text-sm font-medium">Enlace</label>
            <div className="flex gap-2">
              <Input id="editor-link" value={`chess.cratercore.com${path}`} readOnly onFocus={(e) => e.target.select()} className="text-xs text-muted-foreground" />
              <button type="button" className={btn.ghost} onClick={() => copy("link")}>{copied === "link" ? "Copiado" : "Copiar"}</button>
            </div>
          </section>
        </Panel>
      }
    />
  );
}

/** Un FEN de la dirección que el editor pueda abrir; si no, la posición inicial */
function validStart(fen: string | null): string | undefined {
  if (!fen) return undefined;
  return createEditor().load(fen) ? fen : undefined;
}

const cell = "grid h-full min-w-0 flex-1 touch-none place-items-center rounded-lg transition hover:bg-foreground/10 aria-pressed:bg-primary/15 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-inset";

/** La mano, las seis piezas de un color y la goma. Arrastrar una pieza la lleva al tablero; tocarla la elige. */
function Reserve({ color, tool, onTool, src, onDrag }: { color: Color; tool: Tool; onTool: (t: Tool) => void; src: (p: Piece) => string; onDrag: (piece: Piece, e: ReactPointerEvent) => void }) {
  const side = color === "white" ? "blanco" : "negro";
  return (
    <div role="toolbar" aria-label={color === "white" ? "Reserva de piezas blancas" : "Reserva de piezas negras"} className="flex h-full gap-1 rounded-xl bg-(--card-muted) p-0.5">
      <button type="button" aria-pressed={tool === null} aria-label="Mover piezas" className={cell} onClick={() => onTool(null)}>
        <Hand className="size-[18px]" aria-hidden />
      </button>
      {ROLES.map((role) => {
        const piece = { color, role };
        const on = tool !== null && tool !== "erase" && tool.color === color && tool.role === role;
        return (
          <button
            key={role}
            type="button"
            aria-pressed={on}
            aria-label={`${NAMES[role]} ${side}`}
            className={cell}
            onPointerDown={(e) => e.button === 0 && onDrag(piece, e)}
            onClick={() => onTool(on ? null : piece)}
          >
            <img src={src(piece)} alt="" className="size-[34px] max-w-full object-contain" draggable={false} />
          </button>
        );
      })}
      <button type="button" aria-pressed={tool === "erase"} aria-label="Borrar" className={cell} onClick={() => onTool(tool === "erase" ? null : "erase")}>
        <Eraser className="size-[18px]" aria-hidden />
      </button>
    </div>
  );
}
