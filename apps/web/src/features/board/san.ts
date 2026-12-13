// Jugadas para leer: «Texto» con letras en español (R rey, D dama, T torre, A alfil, C caballo) o «Figura» con el
// símbolo de la pieza (♘f3), como el ajuste de chess.com. En SAN las mayúsculas solo son piezas (O-O aparte).
const ES: Record<string, string> = { K: "R", Q: "D", R: "T", B: "A", N: "C" };
const FIGURINE: Record<string, string> = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘" };

export const sanEs = (san: string) => san.replace(/[KQRBN]/g, (c) => ES[c]!);

export const formatSan = (san: string, notation: "figurine" | "text") =>
  notation === "text" ? sanEs(san) : san.replace(/[KQRBN]/g, (c) => FIGURINE[c]!);
