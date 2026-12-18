export const site = {
  name: "Chess",
  description: "Juega en línea o contra bots, resuelve puzzles y analiza tus partidas con Stockfish.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100",
  themeColor: "#ffffff",
};

/** Rutas privadas que nunca se rastrean (robots.txt). Las partidas no van aquí: llevan noindex y el rastreador debe verlo */
export const NOINDEX_PATHS = ["/settings", "/friends", "/notifications", "/login", "/signup", "/welcome", "/api/", "/me/"] as const;
