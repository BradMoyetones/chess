// El logo de Chess: el tablero de cuatro, un 2×2 girado 45° con dos casillas encendidas (la versión 3, «C · El tablero
// de cuatro», elegida por Brad en la propuesta de la Fase 7). Un solo dibujo sobre 1024 × 1024 para los íconos
// (scripts/icons.ts) y las imágenes para compartir (og.tsx).
export const INK = "#0a0a0a";

export const LOGO_ROTATE = "rotate(45 512 512)";
/** Las dos casillas encendidas (arriba a la izquierda y abajo a la derecha, antes de girar) */
export const LOGO_ON = "M300 300h200v200H300zM524 524h200v200H524z";
/** Las otras dos, con LOGO_OFF_OPACITY */
export const LOGO_OFF = "M524 300h200v200H524zM300 524h200v200H300z";
export const LOGO_OFF_OPACITY = 0.38;

/** El dibujo en SVG, del color `fill` (sin el fondo) */
export const logoMark = (fill: string) =>
  `<g transform="${LOGO_ROTATE}" fill="${fill}"><path d="${LOGO_ON}"/><path opacity="${LOGO_OFF_OPACITY}" d="${LOGO_OFF}"/></g>`;
