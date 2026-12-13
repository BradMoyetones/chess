"use client";

import { Board, type BoardProps } from "@chess-fw/react";
import { usePreferences } from "@/features/preferences/provider";
import { animationFor, type TimeControl } from "@/features/preferences/preferences";
import { boardThemeOf, pieceSetOf } from "@/features/themes/catalog";

/** El tablero de @chess-fw con los ajustes de quien visita (piezas, tablero, coordenadas, animación, cómo mover…).
 *  Lo que llegue en props manda: el editor, por ejemplo, apaga los puntos de destino. Con `clock` (el ritmo de una
 *  partida en vivo) la animación se acorta y en bala desaparece. */
export function ChessBoard({ className, clock, ...props }: Omit<BoardProps, "pieceSet"> & { clock?: TimeControl | null }) {
  const { prefs } = usePreferences();
  return (
    <Board
      pieceSet={pieceSetOf(prefs.pieceSet)}
      theme={boardThemeOf(prefs.boardTheme)}
      coordinates={prefs.coordinates === "none" ? false : prefs.coordinates}
      animation={animationFor(prefs.animation, clock)}
      moveMethod={prefs.moveMethod}
      showDests={prefs.showDests}
      showLastMove={prefs.highlightLastMove}
      autoQueen={prefs.autoQueen}
      className={className ?? "w-full"}
      {...props}
    />
  );
}
