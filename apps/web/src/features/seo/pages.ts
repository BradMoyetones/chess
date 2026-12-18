// Las páginas fijas del sitio para SEO: su ruta, título, frase y el tablero de su imagen para compartir. Lo leen su
// page.tsx (metadatos) y su opengraph-image.tsx; así el texto de la tarjeta y el de Google no se separan.
import { START_FEN } from "@chess-fw/core";
import { site } from "../../config/site.ts";

export type SitePage = { path: string; title: string; description: string; fen: string; last?: readonly string[] };

export const PAGES = {
  home: { path: "/", title: "Juega, entrena y analiza", description: site.description, fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3", last: ["f1", "c4"] },
  play: { path: "/play", title: "Jugar", description: "Juega en línea con rating Glicko-2, reta a un amigo o enfréntate a diez bots, de 250 a 3200.", fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", last: ["e2", "e4"] },
  puzzles: { path: "/puzzles", title: "Puzzles", description: "Puzzles de la base abierta de Lichess, elegidos según tu rating.", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", last: ["g8", "f6"] },
  analysis: { path: "/analysis", title: "Análisis", description: "Analiza cualquier partida o posición con Stockfish 19, con la revisión de cada jugada.", fen: "rnbq1rk1/pppn1ppB/4p3/3pP3/1b1P4/2N2N2/PPP2PPP/R1BQK2R b KQ - 0 7", last: ["d3", "h7"] },
  editor: { path: "/editor", title: "Editor", description: "Arma cualquier posición pieza por pieza y analízala con Stockfish.", fen: "8/5k2/8/3K4/8/8/1R6/8 w - - 0 1" },
  leaderboard: { path: "/leaderboard", title: "Clasificación", description: "Los mejores jugadores de Chess en bala, blitz, rápidas y clásicas, con su rating Glicko-2.", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1" },
  changelog: { path: "/changelog", title: "Lanzamientos", description: "Cada versión de @chess-fw: qué trae, qué cambió y qué se arregló, con sus notas.", fen: START_FEN },
  credits: { path: "/credits", title: "Créditos", description: "Las piezas, los tableros, los sonidos, las banderas y los emojis que usa Chess, con sus autores y licencias.", fen: START_FEN },
} as const satisfies Record<string, SitePage>;

/** El tablero de la documentación y de Lanzamientos: la posición inicial */
export const DOCS_FEN = START_FEN;
