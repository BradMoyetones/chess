"use client";
// Un reto abierto (/game/[id] antes de empezar). Quien lo creó espera con el enlace para compartir (la página se
// refresca sola cuando alguien lo acepta); quien lo abre puede aceptarlo; sin sesión, entrar primero.
import { positionOf, START_FEN } from "@chess-fw/core";
import { Copy, Swords } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { InitialAvatar, PlayerBar } from "@/features/board/player-bar";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { usePreferences } from "@/features/preferences/provider";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { acceptChallenge, cancelChallenge } from "./actions";
import type { GameView } from "./games";

const START = positionOf(START_FEN);
const tcLabel = ({ base, increment }: { base: number; increment: number }) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);

export function Challenge({ view, me }: { view: GameView; me: PersonCard | null }) {
  const { prefs } = usePreferences();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const mine = !!me && view.createdBy === me.id;
  const host = view.white ?? view.black!;
  const hostColor = view.white ? "white" : "black";
  const myColor = mine ? hostColor : hostColor === "white" ? "black" : "white";

  // Quien espera: la página se rehace sola cuando el reto se acepta
  useEffect(() => {
    if (!mine) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [mine, router]);

  const link = typeof window === "undefined" ? "" : `${location.origin}/game/${view.id}`;
  const label = `${tcLabel(view)} · ${view.rated ? "con rating" : "amistosa"}`;
  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={<PlayerBar name={mine ? "Esperando rival…" : host.handle} {...(mine ? {} : { country: host.country })} avatar={mine ? <InitialAvatar name="?" /> : <UserAvatar person={host} />} color={myColor === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />}
      board={<ChessBoard pieces={START.pieces} orientation={myColor} />}
      bottom={<PlayerBar name={me?.handle ?? "Tú"} country={me?.country} avatar={me ? <UserAvatar person={me} /> : <InitialAvatar name="T" />} color={myColor} pieceSet={prefs.pieceSet} />}
      panel={
        <Panel
          icon={Swords}
          title="Jugar con un amigo"
          footer={
            mine ? (
              <button type="button" className={btn.ghost} disabled={pending} onClick={() => start(async () => { await cancelChallenge(view.id); router.push("/play"); })}>Cancelar reto</button>
            ) : me ? (
              <button type="button" className={btn.big} disabled={pending} onClick={() => start(async () => {
                const r = await acceptChallenge(view.id);
                if ("error" in r) setError(r.error);
                else router.refresh();
              })}>Aceptar reto</button>
            ) : (
              <Link href={`/login?next=/game/${view.id}`} className={btn.big}>Entrar para jugar</Link>
            )
          }
        >
          <div className="flex flex-col gap-3 p-4">
            {mine ? (
              <>
                <p className="text-lg font-extrabold tracking-[-0.02em]">Reto creado</p>
                <p className="text-sm text-muted-foreground">Comparte este enlace. La partida ({label}) empieza en cuanto lo acepten; juegas con {myColor === "white" ? "blancas" : "negras"}.</p>
                <div className="flex gap-2">
                  <input readOnly value={link} aria-label="Enlace del reto" className="h-10 min-w-0 flex-1 rounded-xl bg-(--card-muted) px-3 font-mono text-sm" onFocus={(e) => e.target.select()} />
                  <button type="button" className={btn.primary} onClick={() => { void navigator.clipboard.writeText(link); setCopied(true); }}>
                    <Copy className="size-4" aria-hidden /> {copied ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg font-extrabold tracking-[-0.02em]">{host.handle} te reta</p>
                <p className="text-sm text-muted-foreground">Partida {label}; juegas con {myColor === "white" ? "blancas" : "negras"}.</p>
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        </Panel>
      }
    />
  );
}
