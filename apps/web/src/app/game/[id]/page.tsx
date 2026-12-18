import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { Challenge } from "@/features/live/challenge";
import { getGameCard } from "@/features/live/game-card";
import { getGameView } from "@/features/live/games";
import { LiveGame } from "@/features/live/live-game";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { card, getPerson } from "@/features/profile/people";
import { pageMetadata } from "@/features/seo/metadata";
import { AppShell } from "@/features/shell/app-shell";
import { isGuest } from "@/features/auth/guest";

// La partida se busca también aquí (getGameCard está en cache): una que no existe responde 404 antes de enviar nada
export async function generateMetadata({ params }: PageProps<"/game/[id]">): Promise<Metadata> {
  const card = await getGameCard((await params).id);
  if (!card) notFound();
  // Fuera de Google (noindex), pero el enlace compartido trae su título, su frase y su imagen
  return pageMetadata({ path: `/game/${card.id}`, title: card.title, description: card.line, noindex: true });
}

export default function GamePage({ params }: PageProps<"/game/[id]">) {
  return (
    <AppShell path="/play">
      <Suspense>
        <Game params={params} />
      </Suspense>
    </AppShell>
  );
}

async function Game({ params }: { params: PageProps<"/game/[id]">["params"] }) {
  const { id } = await params;
  const view = await getGameView(id);
  if (!view) notFound();
  const user = await getUser();
  // Un invitado no tiene perfil: su tarjeta sale de la sesión
  const me = isGuest(user) ? { id: user!.id, handle: user!.name, image: null, country: null, guest: true } : user && (await getPerson(user.id));
  const people = Object.fromEntries([view.white, view.black].flatMap((s) => (s ? [[s.id, s] as const] : [])));
  return (
    <PreferencesProvider initial={await getPreferences()}>
      {view.status === "open" || view.status === "declined" ? <Challenge view={view} me={me ? card(me) : null} /> : <LiveGame id={view.id} people={people} startedAt={view.startedAt} />}
    </PreferencesProvider>
  );
}
