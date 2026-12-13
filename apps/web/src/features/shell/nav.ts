// Los enlaces de la cabecera y del menú móvil: los mismos en todas las páginas
export const NAV = [
  { href: "/play", label: "Jugar" },
  { href: "/puzzles", label: "Puzzles" },
  { href: "/analysis", label: "Análisis" },
  { href: "/editor", label: "Editor" },
] as const;

/** Una fila del menú móvil */
export const menuItem = "rounded-xl px-3 py-3 text-[17px] font-semibold transition-colors hover:bg-foreground/5 aria-[current=page]:bg-foreground/5";
