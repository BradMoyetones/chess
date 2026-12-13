"use client";
// Editor de posiciones: con una pieza de la paleta elegida, cada clic la pone (o borra, con la goma); sin nada elegido,
// las piezas se arrastran a cualquier casilla. Turno, enroques y FEN al lado; «Analizar» lleva la posición al análisis.
import { createEditor, type Castling, type Color, type Piece, type Role, type Square } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { Eraser } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { ChessBoard } from "@/features/board/chess-board";
import { Choice, Group, Note, Row, Switch } from "@/features/settings/ui";
import { pieceSetOf, type Look } from "@/features/themes/catalog";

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

const btn = "inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40";
const ghost = `${btn} bg-(--card-muted) text-foreground hover:bg-foreground/10`;
const primary = `${btn} bg-primary text-primary-foreground hover:bg-primary/85`;
const slot = "grid size-11 place-items-center rounded-xl ring-1 ring-(--border) transition hover:bg-foreground/5 aria-pressed:bg-primary/10 aria-pressed:ring-2 aria-pressed:ring-primary";

export function PositionEditor({ look }: { look: Look }) {
  const editor = useGame(() => createEditor());
  const snap = useStore(editor);
  const [tool, setTool] = useState<Tool>(null);
  const [orientation, setOrientation] = useState<Color>("white");
  const [fen, setFen] = useState<string | null>(null); // lo que se escribe en el campo, hasta que se cargue
  const [fenError, setFenError] = useState(false);
  const set = pieceSetOf(look.pieceSet);
  const src = (p: Piece) => set.url.replace("{c}", p.color[0]!).replace("{Role}", p.role.toUpperCase());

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
    <div className="gap-6 grid lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100dvh-290px))] min-w-[280px] flex-col gap-3">
        <Palette color="black" tool={tool} onTool={setTool} src={src} />
        <ChessBoard look={look} pieces={snap.pieces} dests={dests} onMove={move} onSquareClick={place} orientation={orientation} />
        <Palette color="white" tool={tool} onTool={setTool} src={src} />
      </div>

      <aside className="flex min-w-0 flex-col gap-4">
        <Group>
          <Row title="Juegan">
            <Choice value={snap.turn} options={TURNS} label="Turno" onChange={(t) => editor.setTurn(t)} />
          </Row>
          {CASTLING.map((c) => {
            const possible = is(snap.pieces, c.king, c.color, "k") && is(snap.pieces, c.rook, c.color, "r");
            return (
              <Row key={c.key} title={c.label}>
                <Switch checked={possible && snap.castling[c.key]} disabled={!possible} label={c.label} onChange={(v) => editor.setCastling({ [c.key]: v })} />
              </Row>
            );
          })}
          <Row title="FEN" stack>
            <div className="flex gap-2">
              <Input value={fen ?? snap.fen} onChange={(e) => { setFen(e.target.value); setFenError(false); }} onKeyDown={(e) => e.key === "Enter" && loadFen()} spellCheck={false} aria-label="FEN" className="font-mono text-xs" />
              <button type="button" className={ghost} disabled={fen === null} onClick={loadFen}>Cargar</button>
            </div>
            {fenError ? <Note tone="error">Ese FEN no es válido.</Note> : !snap.valid.ok && <Note tone="error">Posición no válida: {snap.valid.error}</Note>}
          </Row>
        </Group>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ghost} onClick={() => editor.reset()}>Inicial</button>
          <button type="button" className={ghost} onClick={() => editor.clear()}>Vaciar</button>
          <button type="button" className={ghost} onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}>Girar</button>
          {snap.valid.ok ? (
            <Link href={`/analysis?fen=${encodeURIComponent(snap.fen)}`} className={primary}>Analizar</Link>
          ) : (
            <span aria-disabled className={`${primary} pointer-events-none opacity-40`}>Analizar</span>
          )}
        </div>
      </aside>
    </div>
  );
}

function Palette({ color, tool, onTool, src }: { color: Color; tool: Tool; onTool: (t: Tool) => void; src: (p: Piece) => string }) {
  const names: Record<string, string> = { k: "rey", q: "dama", r: "torre", b: "alfil", n: "caballo", p: "peón" };
  return (
    <div role="toolbar" aria-label={color === "white" ? "Piezas blancas" : "Piezas negras"} className="flex flex-wrap gap-1.5">
      {ROLES.map((role) => {
        const on = tool !== null && tool !== "erase" && tool.color === color && tool.role === role;
        return (
          <button key={role} type="button" aria-pressed={on} aria-label={`${names[role]} ${color === "white" ? "blanco" : "negro"}`} className={slot} onClick={() => onTool(on ? null : { color, role })}>
            <img src={src({ color, role })} alt="" className="size-8" draggable={false} />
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
