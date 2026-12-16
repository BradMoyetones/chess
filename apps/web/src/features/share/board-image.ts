// La posición como PNG (pestaña Imagen de Compartir): las casillas y piezas del tema de quien comparte y la última
// jugada, dibujadas en un canvas. Sin coordenadas ni flechas.
import { DEFAULT_THEME, pieceUrl, type BoardTheme, type PieceSet } from "@chess-fw/board";
import type { Color, Piece, Square } from "@chess-fw/core";

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });

export type BoardPicture = {
  readonly pieces: ReadonlyMap<Square, Piece>;
  readonly lastMove: { readonly from: Square; readonly to: Square } | null;
  readonly orientation: Color;
};

export async function boardPng(p: BoardPicture, theme: BoardTheme, pieceSet: PieceSet, size = 800): Promise<Blob> {
  const sq = size / 8;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const at = (s: Square) => {
    const f = s.charCodeAt(0) - 97, r = Number(s[1]) - 1;
    return p.orientation === "white" ? [f * sq, (7 - r) * sq] : [(7 - f) * sq, r * sq];
  };
  let s = theme.surface;
  // Como en el tablero: una imagen hecha para otra cuadrícula pondría mal las casillas
  if (s.kind === "image" && (s.geometry.files !== 8 || s.geometry.ranks !== 8)) s = DEFAULT_THEME.surface as typeof s;
  if (s.kind === "image") ctx.drawImage(await load(s.src), 0, 0, size, size);
  else {
    const [light, dark] = s.kind === "tiles" ? await Promise.all([load(s.light), load(s.dark)]) : [s.light, s.dark];
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const tile = (x + y) % 2 ? dark : light;
        if (typeof tile === "string") {
          ctx.fillStyle = tile;
          ctx.fillRect(x * sq, y * sq, sq, sq);
        } else ctx.drawImage(tile, x * sq, y * sq, sq, sq);
      }
  }
  if (p.lastMove) {
    ctx.fillStyle = theme.overlays?.lastMove ?? "rgb(255 255 51 / 0.5)";
    for (const q of [p.lastMove.from, p.lastMove.to]) ctx.fillRect(at(q)[0]!, at(q)[1]!, sq, sq);
  }
  const placed = await Promise.all([...p.pieces].map(async ([q, piece]) => [at(q), await load(pieceUrl(pieceSet, piece))] as const));
  for (const [[x, y], img] of placed) ctx.drawImage(img, x!, y!, sq, sq);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("No se pudo crear la imagen"))), "image/png"));
}
