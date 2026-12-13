"use client";
// Editor de posiciones: con una pieza de la paleta elegida, cada clic la pone (o borra, con la goma); sin nada elegido,
// las piezas se arrastran a cualquier casilla. Turno, enroques y FEN al lado; «Analizar» lleva la posición al análisis.
import { createEditor, type Castling, type Color, type Piece, type Role, type Square } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { Eraser, FlipVertical2, PencilRuler } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { ChessBoard } from "@/features/board/chess-board";
import type { Preferences } from "@/features/preferences/preferences";
import { Choice, Note, Switch } from "@/features/settings/ui";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { pieceSrc } from "@/features/themes/catalog";

const SQUARES = [..."abcdefgh"].flatMap((f) => [..."12345678"].map((r) => f + r));
const ROLES: readonly Role[] = ["k", "q", "r", "b", "n", "p"];
const TURNS = { white: "Blancas", black: "Negras" } as const;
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

type Tool = Piece | "erase" | null;

const slot = "grid aspect-square place-items-center rounded-xl ring-1 ring-(--border) transition hover:bg-foreground/5 aria-pressed:bg-primary/10 aria-pressed:ring-2 aria-pressed:ring-primary";

export function PositionEditor({ prefs }: { prefs: Preferences }) {
  const editor = useGame(() => createEditor());
  const snap = useStore(editor);
  const [tool, setTool] = useState<Tool>(null);
  const [orientation, setOrientation] = useState<Color>("white");
  const [fen, setFen] = useState<string | null>(null); // lo que se escribe en el campo, hasta que se cargue
  const [fenError, setFenError] = useState(false);
  const src = (p: Piece) => pieceSrc(prefs.pieceSet, p.color === "white" ? "w" : "b", p.role);

  // Sin herramienta, cualquier pieza va a cualquier casilla
  const dests = useMemo(
    () => (tool ? null : new Map([...snap.pieces.keys()].map((from) => [from, SQUARES.filter((to) => to !== from)]))),
    [tool, snap.pieces],
  );

  const place = (square: Square) => {
    if (tool) editor.put(square, tool === "erase" ? null : tool);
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

  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      board={<ChessBoard prefs={prefs} pieces={snap.pieces} dests={dests} showDests={false} onMove={move} onSquareClick={place} orientation={orientation} />}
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
                <button type="button" aria-label="Girar tablero" className={`${btn.ghost} flex-1`} onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}>
                  <FlipVertical2 className="size-4" aria-hidden /> Girar
                </button>
              </div>
            </>
          }
        >
          <section className="flex flex-col gap-2 border-b border-(--border) p-4" aria-label="Piezas">
            <p className="text-sm text-muted-foreground">{tool ? "Toca una casilla para poner o borrar." : "Elige una pieza, o arrastra las del tablero."}</p>
            <Palette color="white" tool={tool} onTool={setTool} src={src} />
            <Palette color="black" tool={tool} onTool={setTool} src={src} />
          </section>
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
          <section className="flex flex-col gap-2 p-4" aria-label="FEN">
            <p className="text-sm font-medium">FEN</p>
            <div className="flex gap-2">
              <Input value={fen ?? snap.fen} onChange={(e) => { setFen(e.target.value); setFenError(false); }} onKeyDown={(e) => e.key === "Enter" && loadFen()} spellCheck={false} aria-label="FEN" className="font-mono text-xs" />
              <button type="button" className={btn.ghost} disabled={fen === null} onClick={loadFen}>Cargar</button>
            </div>
            {fenError ? <Note tone="error">Ese FEN no es válido.</Note> : !snap.valid.ok && <Note tone="error">Posición no válida: {snap.valid.error}</Note>}
          </section>
        </Panel>
      }
    />
  );
}

function Palette({ color, tool, onTool, src }: { color: Color; tool: Tool; onTool: (t: Tool) => void; src: (p: Piece) => string }) {
  const names: Record<string, string> = { k: "rey", q: "dama", r: "torre", b: "alfil", n: "caballo", p: "peón" };
  return (
    <div role="toolbar" aria-label={color === "white" ? "Piezas blancas" : "Piezas negras"} className="grid grid-cols-7 gap-1.5">
      {ROLES.map((role) => {
        const on = tool !== null && tool !== "erase" && tool.color === color && tool.role === role;
        return (
          <button key={role} type="button" aria-pressed={on} aria-label={`${names[role]} ${color === "white" ? "blanco" : "negro"}`} className={slot} onClick={() => onTool(on ? null : { color, role })}>
            <img src={src({ color, role })} alt="" className="size-[80%]" draggable={false} />
          </button>
        );
      })}
      {color === "white" && (
        <button type="button" aria-pressed={tool === "erase"} aria-label="Borrar" className={slot} onClick={() => onTool(tool === "erase" ? null : "erase")}>
          <Eraser className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
