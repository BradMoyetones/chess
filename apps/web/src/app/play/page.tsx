import type { Metadata } from "next";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { PlayView } from "@/features/bots/play-view";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { getProfile } from "@/features/profile/profiles";
import { AppShell } from "@/features/shell/app-shell";
import { getFriends } from "@/features/social/friends";
import { getOngoing } from "@/features/live/ongoing";

export const metadata: Metadata = { title: "Jugar", description: "Juega contra diez bots, de 250 a 3200 de rating, con Stockfish." };

export default function PlayPage({ searchParams }: PageProps<"/play">) {
  return (
    <AppShell path="/play">
      <Suspense>
        <Play searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

// ?mode=quick|bots|friend: el modo con que abre (los enlaces del menú Jugar)
async function Play({ searchParams }: Pick<PageProps<"/play">, "searchParams">) {
  const [user, { mode }] = await Promise.all([getUser(), searchParams]);
  const profile = user && (await getProfile(user.id));
  const initial = typeof mode === "string" ? mode : undefined;
  const [friends, ongoing] = profile ? await Promise.all([getFriends(user.id), getOngoing(user.id)]) : [null, null];
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <PlayView key={initial} me={profile?.handle ?? "Tú"} signedIn={!!profile} initialMode={initial} friends={friends} ongoing={ongoing} />
    </PreferencesProvider>
  );
}
