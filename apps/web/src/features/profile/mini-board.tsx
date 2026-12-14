// La posición final de una partida en miniatura (historial del perfil), con el tablero y las piezas que eligió quien
// mira. Sin JavaScript: el tablero es un fondo (colores en un SVG o la imagen del tema) y encima van las piezas.
import { checkerboard } from "@chess-fw/board";
import { boardThemeOf, pieceSrc } from "@/features/themes/catalog";

const ROLE: Record<string, string> = { p: "p", n: "n", b: "b", r: "r", q: "q", k: "k" };

export function MiniBoard({ fen, flipped, pieceSet, boardTheme, className }: { fen: string; flipped: boolean; pieceSet: string; boardTheme: string; className?: string }) {
  const surface = boardThemeOf(boardTheme).surface;
  const background =
    surface.kind === "image"
      ? `center / cover url(${surface.src})`
      : checkerboard(surface.light, surface.dark);
  const pieces: { row: number; col: number; src: string }[] = [];
  fen.split(" ")[0]!.split("/").forEach((rank, r) => {
    let c = 0;
    for (const ch of rank) {
      if (/\d/.test(ch)) { c += Number(ch); continue; }
      const role = ROLE[ch.toLowerCase()];
      if (role) pieces.push({ row: flipped ? 7 - r : r, col: flipped ? 7 - c : c, src: pieceSrc(pieceSet, ch === ch.toUpperCase() ? "w" : "b", role) });
      c++;
    }
  });
  return (
    <div aria-hidden className={`grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-md ${className ?? ""}`} style={{ background }}>
      {pieces.map((p) => (
        <img key={`${p.row}${p.col}`} src={p.src} alt="" loading="lazy" decoding="async" className="size-full" style={{ gridRow: p.row + 1, gridColumn: p.col + 1 }} />
      ))}
    </div>
  );
}
