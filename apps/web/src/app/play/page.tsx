import type { Metadata } from "next";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { PlayView } from "@/features/bots/play-view";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { getProfile } from "@/features/profile/profiles";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Jugar", description: "Juega contra diez bots, de 250 a 3200 de rating, con Stockfish." };

export default function PlayPage() {
  return (
    <AppShell path="/play">
      <Suspense>
        <Play />
      </Suspense>
    </AppShell>
  );
}

async function Play() {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <PlayView me={profile?.handle ?? "Tú"} signedIn={!!profile} />
    </PreferencesProvider>
  );
}
