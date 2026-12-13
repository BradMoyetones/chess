"use client";
// Ajustes → Tablero: piezas y tablero, con vista previa. Se guarda al elegir; si falla, vuelve a lo de antes.
import { positionOf, START_FEN } from "@chess-fw/core";
import { useState, useTransition } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { saveLook } from "@/features/themes/actions";
import { BOARD_THEMES, PIECE_SETS, type Look } from "@/features/themes/catalog";
import { Choice, Group, Note, Row, SectionHeader } from "./ui";

const PIECES = Object.fromEntries(PIECE_SETS.map((p) => [p.id, p.name]));
const BOARDS = Object.fromEntries(BOARD_THEMES.map((t) => [t.id, t.name]));
const START = positionOf(START_FEN);

export function LookSection({ initial }: { initial: Look }) {
  const [look, setLook] = useState(initial);
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();

  const change = (next: Look) => {
    const before = look;
    setLook(next);
    setError(false);
    startTransition(async () => {
      if ((await saveLook(next)).ok) return;
      setLook(before);
      setError(true);
    });
  };

  return (
    <>
      <SectionHeader title="Tablero" description="Así se ven las partidas, los puzzles y el análisis." />
      <Group>
        <Row title="Piezas" stack>
          <Choice value={look.pieceSet} options={PIECES} label="Piezas" onChange={(pieceSet) => change({ ...look, pieceSet })} />
        </Row>
        <Row title="Tablero" stack>
          <Choice value={look.boardTheme} options={BOARDS} label="Tablero" onChange={(boardTheme) => change({ ...look, boardTheme })} />
          {error && <Note tone="error">No se pudo guardar. Inténtalo de nuevo.</Note>}
        </Row>
        <Row title="Vista previa" stack>
          <ChessBoard look={look} pieces={START.pieces} className="w-full max-w-[360px]" />
        </Row>
      </Group>
    </>
  );
}
