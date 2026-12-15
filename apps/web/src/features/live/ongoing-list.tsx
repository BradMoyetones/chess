"use client";
// La pestaña «En curso» del panel de Jugar, con el mismo formato que Amigos: foto con su punto de en línea, qué es y
// el botón para volver a la partida o ver el reto.
import Link from "next/link";
import { tcLabel } from "@/features/notifications/format";
import { OnlineBadge } from "@/features/notifications/inbox";
import { Flag } from "@/features/profile/flag";
import { UserAvatar } from "@/features/profile/user-avatar";
import { btn } from "@/features/shell/panel";
import type { Ongoing } from "./ongoing";

export function OngoingList({ games }: { games: readonly Ongoing[] }) {
  if (!games.length) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">No tienes partidas ni retos abiertos.</p>;
  return (
    <ul className="flex flex-col py-1.5">
      {games.map((g) => {
        const o = g.opponent;
        const what = `${tcLabel(g)} · ${g.rated ? "con rating" : "sin rating"}`;
        const status = g.status === "playing" ? `Jugando ${what}` : g.mine ? `Tu reto ${what} · esperando` : `Te retó a ${what}`;
        return (
          <li key={g.id} className="flex items-center gap-3 px-4 py-2.5">
            {o ? (
              <UserAvatar person={o} className="size-9 text-sm">
                <OnlineBadge id={o.id} />
              </UserAvatar>
            ) : (
              <UserAvatar person={{ handle: "?", image: null }} className="size-9 text-sm" />
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <span className="truncate">{o?.handle ?? "Reto por enlace"}</span>
                {o && <Flag country={o.country} />}
              </p>
              <p className={`truncate text-xs ${g.status === "playing" ? "text-foreground" : "text-muted-foreground"}`}>{status}</p>
            </div>
            <Link href={`/game/${g.id}`} className={`${g.status === "playing" ? btn.primary : btn.ghost} h-8 rounded-lg px-3 text-[13px]`}>
              {g.status === "playing" ? "Volver" : "Ver"}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
