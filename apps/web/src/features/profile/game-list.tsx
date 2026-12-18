// El historial de un perfil, fila por fila como en la propuesta: tablero final en miniatura, ritmo, los dos jugadores
// (foto, bandera y rating), el resultado, las jugadas y la fecha. La fila abre la revisión de la partida.
import type { Category } from "@chess/contracts";
import { Hourglass, Rocket, Timer, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Flag } from "./flag";
import type { GameRow, Seat } from "./history";
import { MiniBoard } from "./mini-board";
import { UserAvatar } from "./user-avatar";
import { Badge } from "@/components/ui/badge";

export const TRACK_ICON: Record<Category, LucideIcon> = { bullet: Rocket, blitz: Zap, rapid: Timer, classical: Hourglass };
const OUTCOME = {
  win: { sign: "+", label: "Victoria", tone: "bg-emerald-600" },
  loss: { sign: "−", label: "Derrota", tone: "bg-destructive" },
  draw: { sign: "=", label: "Tablas", tone: "bg-muted-foreground" },
} as const;
const WHY: Record<string, string> = { checkmate: "por mate", resign: "por abandono", timeout: "por tiempo", abandon: "por abandono", stalemate: "por ahogado", agreement: "de mutuo acuerdo", threefold: "por repetición", insufficient: "por material insuficiente", "fifty-moves": "por la regla de 50 jugadas" };
const tc = (base: number, increment: number) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);

/** Hoy, Ayer, «11 dic» o «11 dic 2025» */
function when(d: Date | null) {
  if (!d) return "";
  const now = new Date(), days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  if (days === 0) return "Hoy";
  if (days === 1) return "Ayer";
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }).format(d);
}

function Player({ seat, color, bold }: { seat: Seat; color: "white" | "black"; bold: boolean }) {
  const name = seat.person?.handle ?? "Cuenta eliminada";
  return (
    <div className={`flex min-w-0 items-center gap-1.5 text-sm ${bold ? "font-bold" : "font-medium"}`}>
      <span aria-label={color === "white" ? "Blancas" : "Negras"} className={`size-2.5 shrink-0 rounded-[3px] ring-1 ring-foreground/30 ${color === "white" ? "bg-white" : "bg-neutral-900"}`} />
      {seat.person?.guest ? (
        <>
          <UserAvatar person={seat.person} className="size-5 text-[10px]" />
          <span className="truncate">{name}</span>
          <Badge variant="secondary">Invitado</Badge>
        </>
      ) : seat.person ? (
        <>
          <UserAvatar person={seat.person} className="size-5 text-[10px]" />
          <Link href={`/u/${encodeURIComponent(name)}`} className="relative z-10 truncate hover:underline">{name}</Link>
          <Flag country={seat.person.country} size={14} />
        </>
      ) : (
        <span className="truncate text-muted-foreground">{name}</span>
      )}
      {seat.rating !== null && <span className="shrink-0 font-medium text-muted-foreground tabular-nums">({seat.rating})</span>}
    </div>
  );
}

export function GameList({ games, owner, pieceSet, boardTheme }: { games: GameRow[]; owner: string; pieceSet: string; boardTheme: string }) {
  return (
    <ul className="overflow-hidden rounded-2xl ring-1 ring-(--border)">
      {games.map((g) => {
        const Icon = TRACK_ICON[g.category];
        const o = OUTCOME[g.outcome];
        return (
          <li key={g.id} className="relative grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-b border-(--border) px-3 py-3 transition-colors last:border-0 hover:bg-foreground/[0.03] sm:grid-cols-[84px_64px_minmax(0,1fr)_96px_64px_72px] sm:gap-4 sm:px-4">
            <Link href={`/game/${g.id}`} className="absolute inset-0" aria-label={`Ver la partida: ${o.label.toLowerCase()} ${WHY[g.termination ?? ""] ?? ""}`} />
            <MiniBoard fen={g.fen} flipped={g.color === "black"} pieceSet={pieceSet} boardTheme={boardTheme} />
            <div className="hidden flex-col items-center gap-0.5 text-xs font-semibold text-muted-foreground sm:flex">
              <Icon className="size-4" aria-hidden />
              {tc(g.base, g.increment)}
              {!g.rated && <span className="font-normal">sin rating</span>}
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Player seat={g.white} color="white" bold={g.white.person?.id === owner} />
              <Player seat={g.black} color="black" bold={g.black.person?.id === owner} />
              <span className="text-xs text-muted-foreground sm:hidden">{tc(g.base, g.increment)} · {g.moves} jugadas · {when(g.endedAt)}</span>
            </div>
            <div className="flex items-center gap-2" title={`${o.label} ${WHY[g.termination ?? ""] ?? ""}`}>
              <span className={`grid size-6 place-items-center rounded-[7px] font-extrabold text-white ${o.tone}`} aria-label={o.label}>{o.sign}</span>
              {g.change !== null && <span className={`text-sm font-semibold tabular-nums ${g.change >= 0 ? "text-emerald-600" : "text-destructive"}`}>{g.change >= 0 ? `+${g.change}` : g.change}</span>}
            </div>
            <div className="hidden sm:block">
              <p className="font-bold tabular-nums">{g.moves}</p>
              <p className="text-xs text-muted-foreground">jugadas</p>
            </div>
            <p className="hidden text-end text-sm text-muted-foreground sm:block">{when(g.endedAt)}</p>
          </li>
        );
      })}
    </ul>
  );
}
