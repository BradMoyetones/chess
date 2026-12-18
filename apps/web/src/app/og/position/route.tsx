import { validateFen } from "@chess-fw/core";
import { pageImage } from "@/features/seo/og";
import { PAGES } from "@/features/seo/pages";

// GET /og/position?page=analysis|editor&fen=… → la imagen para compartir de esa página con la posición del enlace.
// opengraph-image.tsx no recibe la query, por eso es una ruta propia. Un FEN que no vale dibuja la posición de la página.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const page = sp.get("page") === "editor" ? PAGES.editor : PAGES.analysis;
  const fen = sp.get("fen")?.trim() ?? "";
  const ok = fen.length > 0 && fen.length <= 100 && validateFen(fen).ok;
  return pageImage(ok ? { ...page, fen, last: [] } : page);
}
