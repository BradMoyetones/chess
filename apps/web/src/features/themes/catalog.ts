// Temas del tablero como datos (ROADMAP §2.8): public/themes/catalog.json y los archivos junto a él. Sumar o quitar un
// set o un tablero es editar ese JSON y su carpeta; este módulo solo lo lee.
import type { BoardTheme, PieceSet } from "@chess-fw/board";
import catalog from "../../../public/themes/catalog.json" with { type: "json" };

type Credited = { readonly author?: string; readonly license?: string; readonly source?: string };

export const PIECE_SETS: readonly (PieceSet & Credited)[] = catalog.pieceSets.map((p) => ({ ...p, url: `/themes/pieces/${p.id}/{c}{Role}.svg` }));
export const BOARD_THEMES: readonly (BoardTheme & Credited)[] = catalog.boardThemes as (BoardTheme & Credited)[];
export const DEFAULT_PIECE_SET: string = catalog.defaults.pieceSet;
export const DEFAULT_BOARD_THEME: string = catalog.defaults.boardTheme;

// Un id desconocido (un tema que se quitó) cae en el de por defecto
export const pieceSetOf = (id: string): PieceSet => PIECE_SETS.find((p) => p.id === id) ?? PIECE_SETS.find((p) => p.id === DEFAULT_PIECE_SET)!;
export const boardThemeOf = (id: string): BoardTheme => BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES.find((t) => t.id === DEFAULT_BOARD_THEME)!;

/** La imagen de una pieza de un set: pieceSrc("maestro", "w", "K") */
export const pieceSrc = (set: string, c: "w" | "b", role: string) => pieceSetOf(set).url.replace("{c}", c).replace("{Role}", role.toUpperCase());

export type SoundSet = { readonly id: string; readonly name: string } & Credited;
export const SOUND_SETS: readonly SoundSet[] = catalog.soundSets;
export const DEFAULT_SOUND_SET: string = catalog.defaults.soundSet;
/** Los eventos que suenan; cada pack trae un archivo por evento */
export type SoundName = "move" | "capture" | "check" | "castle" | "promote" | "premove" | "illegal" | "game-start" | "game-end" | "notify" | "low-time";
export const soundSrc = (set: string, name: SoundName) => `/themes/sounds/${(SOUND_SETS.find((s) => s.id === set) ?? SOUND_SETS.find((s) => s.id === DEFAULT_SOUND_SET)!).id}/${name}.wav`;
