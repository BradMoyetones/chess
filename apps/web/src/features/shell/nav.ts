// El menú del sitio: los mismos grupos en la cabecera de vidrio, la barra lateral y el menú del celular (como lichess
// arriba y chess.com al costado). El grupo enlaza a su página principal; `items` es su submenú.
// `icon`: el ícono de la barra lateral (nav-icons.tsx)
// `separated`: una línea antes del enlace, que abre otro bloque del submenú
export type NavLink = { href: string; label: string; description?: string; external?: boolean; separated?: boolean };
export type NavEntry = { href: string; label: string; icon: "play" | "train" | "community" | "framework"; items: NavLink[] };

export const NAV: NavEntry[] = [
  {
    href: "/play",
    label: "Jugar",
    icon: "play",
    items: [
      { href: "/play?mode=quick", label: "En línea", description: "Un rival de tu nivel en segundos" },
      { href: "/play?mode=bots", label: "Contra bots", description: "Diez bots, de 250 a 3200 de rating" },
      { href: "/play?mode=friend", label: "Con un amigo", description: "Crea un reto y comparte el enlace" },
      { href: "/me/games", label: "Mis partidas", description: "Historial y revisiones", separated: true },
    ],
  },
  {
    href: "/puzzles",
    label: "Entrenar",
    icon: "train",
    items: [
      { href: "/puzzles", label: "Puzzles", description: "Tácticas a tu nivel, con rating propio" },
      { href: "/analysis", label: "Análisis", description: "Revisa una partida con Stockfish" },
      { href: "/editor", label: "Editor de posiciones", description: "Arma una posición y analízala o juégala" },
    ],
  },
  {
    href: "/leaderboard",
    label: "Comunidad",
    icon: "community",
    items: [
      { href: "/friends", label: "Amigos", description: "Quién está en línea, retar y ver partidas" },
      { href: "/leaderboard", label: "Clasificación", description: "Los mejores de cada ritmo" },
      { href: "/friends?tab=search", label: "Buscar personas", description: "Por nombre de usuario" },
    ],
  },
  {
    href: "/docs",
    label: "Framework",
    icon: "framework",
    items: [
      { href: "/docs", label: "Documentación", description: "Primeros pasos, guías y ejemplos" },
      { href: "/docs/core", label: "@chess-fw/core", description: "Reglas, PGN, relojes y variantes" },
      { href: "/docs/board", label: "@chess-fw/board", description: "Tablero sin framework, con temas" },
      { href: "/docs/react", label: "@chess-fw/react", description: "Componentes y hooks sobre board" },
      { href: "/docs/engine", label: "@chess-fw/engine", description: "Stockfish en un worker" },
      { href: "/changelog", label: "Novedades" },
      { href: "https://github.com/BradMoyetones/chess", label: "GitHub", external: true },
      { href: "https://www.npmjs.com/org/chess-fw", label: "npm", external: true },
    ],
  },
];

/** Si la página `path` cae en el grupo: su página principal o la de alguno de sus enlaces */
export function inEntry(e: NavEntry, path: string | undefined) {
  if (!path) return false;
  const hit = (href: string) => !href.startsWith("http") && (path === href.split("?")[0] || path.startsWith(`${href.split("?")[0]}/`));
  return hit(e.href) || e.items.some((i) => hit(i.href));
}

/** Una fila del menú móvil */
export const menuItem = "rounded-xl px-3 py-3 text-[17px] font-semibold transition-colors hover:bg-foreground/5 aria-[current=page]:bg-foreground/5";
