"use client";

import { Board, type BoardProps } from "@chess-fw/react";
import type { Preferences } from "@/features/preferences/preferences";
import { boardThemeOf, pieceSetOf } from "@/features/themes/catalog";

/** El tablero de @chess-fw con las piezas, el tablero y las coordenadas de quien visita (objetos del catálogo, estables). */
export function ChessBoard({ prefs, className, ...props }: Omit<BoardProps, "pieceSet" | "theme" | "coordinates"> & { prefs: Preferences }) {
  return (
    <Board
      pieceSet={pieceSetOf(prefs.pieceSet)}
      theme={boardThemeOf(prefs.boardTheme)}
      coordinates={prefs.coordinates === "none" ? false : prefs.coordinates}
      className={className ?? "w-full"}
      {...props}
    />
  );
}
