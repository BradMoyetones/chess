// Los enlaces de la cabecera y del menú móvil: los mismos en todas las páginas
// `icon`: el ícono de la barra lateral (nav-icons.tsx)
export const NAV = [
  { href: "/play", label: "Jugar", icon: "play" },
  { href: "/puzzles", label: "Puzzles", icon: "puzzles" },
  { href: "/analysis", label: "Análisis", icon: "analysis" },
  { href: "/editor", label: "Editor", icon: "editor" },
  { href: "/leaderboard", label: "Clasificación", icon: "leaderboard" },
] as const;

/** Una fila del menú móvil */
export const menuItem = "rounded-xl px-3 py-3 text-[17px] font-semibold transition-colors hover:bg-foreground/5 aria-[current=page]:bg-foreground/5";
