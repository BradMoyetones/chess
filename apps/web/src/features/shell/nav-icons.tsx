import { Crown, Microscope, PencilRuler, Puzzle, type LucideIcon } from "lucide-react";
import type { NAV } from "./nav";

const ICONS: Record<(typeof NAV)[number]["icon"], LucideIcon> = { play: Crown, puzzles: Puzzle, analysis: Microscope, editor: PencilRuler };

export function NavIcon({ name }: { name: keyof typeof ICONS }) {
  const Icon = ICONS[name];
  return <Icon className="size-5 shrink-0" aria-hidden />;
}
