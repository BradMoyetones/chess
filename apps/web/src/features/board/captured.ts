import type { Color, Material } from "@chess-fw/core";

const ORDER = ["q", "r", "b", "n", "p"];

/** Las piezas que `color` le lleva de ventaja al rival (las que «capturó» de más), de mayor a menor, y su ventaja en puntos */
export function captured(material: Material, color: Color): { roles: string[]; points: number } {
  const roles = ORDER.flatMap((role) => Array<string>(material[color][role] ?? 0).fill(role));
  const points = color === "white" ? material.score : -material.score;
  return { roles, points: Math.max(0, points) };
}
