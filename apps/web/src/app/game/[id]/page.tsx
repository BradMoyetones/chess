import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { Challenge } from "@/features/live/challenge";
import { getGameView } from "@/features/live/games";
import { LiveGame } from "@/features/live/live-game";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { getProfile } from "@/features/profile/profiles";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Partida", robots: { index: false, follow: false } };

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
  const profile = user && (await getProfile(user.id));
  return (
    <PreferencesProvider initial={await getPreferences()}>
      {view.status === "open" ? <Challenge view={view} me={user && profile ? { id: user.id, handle: profile.handle } : null} /> : <LiveGame id={view.id} />}
    </PreferencesProvider>
  );
}
