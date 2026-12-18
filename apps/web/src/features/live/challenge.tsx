"use client";
// Un reto abierto (/game/[id] antes de empezar). Quien lo creó espera con el enlace para compartir (la página se
// refresca sola cuando alguien lo acepta); quien lo abre puede aceptarlo; sin sesión, como invitado si no es con rating
// (7.11) o entrando con Crater ID. Un reto directo
// (`view.invited`) no lleva enlace: solo esa persona lo acepta o lo rechaza.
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
import { inBar } from "@/features/shell/game-bar";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { authClient } from "@/features/auth/auth-client";
import { acceptChallenge, cancelChallenge, declineChallenge } from "./actions";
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
  const invited = view.invited;
  const forMe = !!invited && invited.id === me?.id;
  const declined = view.status === "declined";
  const login = `/login?next=/game/${view.id}`;
  // Un invitado no acepta un reto con rating; sin sesión, «Aceptar como invitado» crea primero su sesión
  const guestBlocked = view.rated && (!me || me.guest);
  const accept = (asGuest: boolean) =>
    start(async () => {
      setError(null);
      if (asGuest && (await authClient.signIn.anonymous()).error) return setError("No pudimos entrar como invitado. Prueba de nuevo en unos segundos.");
      const r = await acceptChallenge(view.id);
      if ("error" in r) setError(r.error);
      router.refresh();
    });

  // Quien espera: la página se rehace sola cuando el reto se acepta o se rechaza
  useEffect(() => {
    if (!mine || declined) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [mine, declined, router]);

  const link = typeof window === "undefined" ? "" : `${location.origin}/game/${view.id}`;
  const label = `${tcLabel(view)} · ${view.rated ? "con rating" : "sin rating"}`;
  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={
        mine && invited ? (
          <PlayerBar name={invited.handle} country={invited.country} avatar={<UserAvatar person={invited} />} color={myColor === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />
        ) : (
          <PlayerBar name={mine ? "Esperando rival…" : host.handle} {...(mine ? {} : { country: host.country })} avatar={mine ? <InitialAvatar name="?" /> : <UserAvatar person={host} />} color={myColor === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />
        )
      }
      board={<ChessBoard pieces={START.pieces} orientation={myColor} />}
      bottom={<PlayerBar name={me?.handle ?? "Tú"} country={me?.country} avatar={me ? <UserAvatar person={me} /> : <InitialAvatar name="T" />} color={myColor} pieceSet={prefs.pieceSet} />}
      panel={
        <Panel
          icon={Swords}
          title={invited ? "Reto directo" : "Jugar con un amigo"}
          {...inBar(
            declined || (invited && !mine && !forMe) ? (
              <Link href="/play" className={btn.ghost}>Ir a Jugar</Link>
            ) : mine ? (
              <button type="button" className={btn.ghost} disabled={pending} onClick={() => start(async () => { await cancelChallenge(view.id); router.push("/play"); })}>Cancelar reto</button>
            ) : guestBlocked ? (
              <Link href={login} className={btn.big}>Entrar con Crater ID</Link>
            ) : me ? (
              <button type="button" className={btn.big} disabled={pending} onClick={() => accept(false)}>Aceptar reto</button>
            ) : forMe ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={btn.ghost} disabled={pending} onClick={() => start(async () => { await declineChallenge(view.id); router.refresh(); })}>Rechazar</button>
                <button type="button" className={btn.primary} disabled={pending} onClick={() => start(async () => {
                  const r = await acceptChallenge(view.id);
                  if ("error" in r) setError(r.error);
                  else router.refresh();
                })}>Aceptar</button>
              </div>
            ) : invited ? (
              <Link href={login} className={btn.big}>Entrar para jugar</Link>
            ) : (
              <div className="flex flex-col gap-2">
                <button type="button" className={btn.big} disabled={pending} onClick={() => accept(true)}>Aceptar como invitado</button>
                <Link href={login} className={btn.outline}>Entrar con Crater ID</Link>
              </div>
            )
          )}
        >
          <div className="flex flex-col gap-3 p-4">
            {declined ? (
              <>
                <p className="text-lg font-extrabold tracking-[-0.02em]">{mine ? `${invited?.handle ?? "Tu rival"} rechazó el reto` : "Rechazaste el reto"}</p>
                <p className="text-sm text-muted-foreground">Partida {label} que no se jugó.</p>
              </>
            ) : invited && mine ? (
              <>
                <p className="text-lg font-extrabold tracking-[-0.02em]">Esperando a {invited.handle}</p>
                <p className="text-sm text-muted-foreground">Le llegó tu reto. La partida ({label}) empieza en cuanto lo acepte; juegas con {myColor === "white" ? "blancas" : "negras"}.</p>
              </>
            ) : invited && !forMe ? (
              <>
                <p className="text-lg font-extrabold tracking-[-0.02em]">Este reto es para {invited.handle}</p>
                <p className="text-sm text-muted-foreground">Solo esa persona puede aceptarlo.</p>
              </>
            ) : mine ? (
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
                {guestBlocked && <p className="text-sm text-muted-foreground">Este reto cuenta para el rating. Entra con Crater ID para aceptarlo.</p>}
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        </Panel>
      }
    />
  );
}
