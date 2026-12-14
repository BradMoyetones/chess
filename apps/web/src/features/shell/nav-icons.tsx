import { BookOpen, Crown, Puzzle, Users, type LucideIcon } from "lucide-react";
import type { NavEntry } from "./nav";

const ICONS: Record<NavEntry["icon"], LucideIcon> = { play: Crown, train: Puzzle, community: Users, framework: BookOpen };

export function NavIcon({ name }: { name: NavEntry["icon"] }) {
  const Icon = ICONS[name];
  return <Icon className="size-5 shrink-0" aria-hidden />;
}
