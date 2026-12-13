// Temas del tablero como datos (ROADMAP §2.8): los archivos viven en public/themes. Para sumar uno basta otra entrada.
import { DEFAULT_THEME, STANDARD, type BoardTheme, type PieceSet } from "@chess-fw/board";

const rhos = { author: "RhosGFX", license: "CC0-1.0" };

export const PIECE_SETS: readonly PieceSet[] = [
  { id: "rhosgfx-outline", name: "Rhos contorno", ...rhos, url: "/themes/pieces/rhosgfx-outline/{c}{Role}.svg" },
  { id: "rhosgfx-wood-outline", name: "Rhos madera contorno", ...rhos, url: "/themes/pieces/rhosgfx-wood-outline/{c}{Role}.svg" },
];

const image = (color: string, name: string): BoardTheme => ({
  id: `rhosgfx-${color}`,
  name,
  ...rhos,
  surface: { kind: "image", src: `/themes/boards/rhosgfx-${color}.svg`, geometry: STANDARD },
});

export const BOARD_THEMES: readonly BoardTheme[] = [
  { ...DEFAULT_THEME, name: "Arena" },
  { id: "slate", name: "Pizarra", surface: { kind: "colors", light: "#dee3e6", dark: "#8ca2ad" } },
  image("blue", "Rhos azul"),
  image("brown", "Rhos marrón"),
  image("green", "Rhos verde"),
];

export type Look = { readonly pieceSet: string; readonly boardTheme: string };
export const DEFAULT_LOOK: Look = { pieceSet: PIECE_SETS[0]!.id, boardTheme: "rhosgfx-brown" };

// Un id desconocido (un tema que se quitó) cae en el de por defecto
export const pieceSetOf = (id: string): PieceSet => PIECE_SETS.find((p) => p.id === id) ?? PIECE_SETS[0]!;
export const boardThemeOf = (id: string): BoardTheme => BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0]!;
