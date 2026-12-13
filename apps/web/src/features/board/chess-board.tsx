"use client";

import { Board, type BoardProps } from "@chess-fw/react";
import { boardThemeOf, pieceSetOf, type Look } from "@/features/themes/catalog";

/** El tablero de @chess-fw con las piezas y el tablero de quien visita (los objetos del catálogo son estables). */
export function ChessBoard({ look, className, ...props }: Omit<BoardProps, "pieceSet" | "theme"> & { look: Look }) {
  return <Board pieceSet={pieceSetOf(look.pieceSet)} theme={boardThemeOf(look.boardTheme)} className={className ?? "w-full"} {...props} />;
}
