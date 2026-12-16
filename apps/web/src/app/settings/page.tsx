import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DetailTabs } from "@/components/ui/detail-tabs";
import { requireUser } from "@/features/auth/session";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { getPerson } from "@/features/profile/people";
import { countGames } from "@/features/profile/history";
import { getProfile } from "@/features/profile/profiles";
import { AccountSection } from "@/features/settings/account-section";
import { PreferencesSection } from "@/features/settings/preferences-section";
import { PrivacySection } from "@/features/settings/privacy-section";
import { ProfileSection } from "@/features/settings/profile-section";
import { AppShell } from "@/features/shell/app-shell";
import { getBlocked } from "@/features/social/queries";

export const metadata: Metadata = { title: "Ajustes", robots: { index: false, follow: false } };

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <AppShell path="/settings">
      <main className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-8">
        <h1 className="mb-6 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Ajustes</h1>
        <Suspense>
          <Settings searchParams={searchParams} />
        </Suspense>
      </main>
    </AppShell>
  );
}

/** Mi cuenta de Crater ID: el origen del issuer (id.cratercore.com), como en Koma */
const accountUrl = process.env.CRATER_ID_ISSUER ? new URL(process.env.CRATER_ID_ISSUER).origin : null;

async function Settings({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const user = await requireUser("/settings");
  const [profile, person, blocked, prefs, games, { tab }] = await Promise.all([getProfile(user.id), getPerson(user.id), getBlocked(user.id), getPreferences(), countGames(user.id), searchParams]);
  if (!profile || !person) redirect("/signup");
  return (
    <PreferencesProvider initial={prefs}>
      <DetailTabs
        initialTab={typeof tab === "string" ? tab : undefined}
        tabs={[
          {
            value: "profile",
            label: "Perfil",
            content: (
              <ProfileSection
                form={{
                  handle: profile.handle,
                  handleChanges: profile.handleChanges,
                  country: profile.country,
                  bio: profile.bio,
                  image: person.image,
                  ownAvatar: !!person.image?.startsWith("/media/"),
                  name: user.name,
                  email: user.email,
                  accountUrl,
                }}
              />
            ),
          },
          { value: "board", label: "Tablero", content: <PreferencesSection tab="board" /> },
          { value: "play", label: "Jugar", content: <PreferencesSection tab="play" /> },
          { value: "analysis", label: "Análisis", content: <PreferencesSection tab="analysis" /> },
          { value: "privacy", label: "Privacidad", content: <PrivacySection name={user.name} showName={profile.showName} blocked={blocked} /> },
          { value: "notifications", label: "Notificaciones", content: <PreferencesSection tab="notifications" /> },
          { value: "account", label: "Cuenta", content: <AccountSection handle={profile.handle} games={games} /> },
        ]}
      />
    </PreferencesProvider>
  );
}
