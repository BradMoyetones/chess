import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { Flag } from "@/features/profile/flag";
import { getPerson } from "@/features/profile/people";
import { currentHandleOf, getProfile } from "@/features/profile/profiles";
import { UserAvatar } from "@/features/profile/user-avatar";
import { AppShell } from "@/features/shell/app-shell";
import { CATEGORIES, getFollowers, getGames, getProfileByHandle, getRatings, getRecord, getRelation, PAGE_SIZE, provisional } from "@/features/social/queries";
import { RelationButtons } from "@/features/social/relation-buttons";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  return { title: decodeURIComponent(handle) };
}

const tcLabel = (base: number, increment: number) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);
const OUTCOME = { win: { text: "Ganó", tone: "text-emerald-500" }, loss: { text: "Perdió", tone: "text-destructive" }, draw: { text: "Tablas", tone: "text-muted-foreground" } } as const;
const WHY: Record<string, string> = { checkmate: "mate", resign: "abandono", timeout: "tiempo", abandon: "abandono", stalemate: "ahogado", agreement: "acuerdo", threefold: "repetición", insufficient: "material", "fifty-moves": "50 jugadas" };
const dateFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

export default function ProfilePage({ params, searchParams }: PageProps<"/u/[handle]">) {
  return (
    <AppShell path="/u">
      <main className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-8">
        <Suspense>
          <Profile params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </AppShell>
  );
}

async function Profile({ params, searchParams }: Pick<PageProps<"/u/[handle]">, "params" | "searchParams">) {
  const { handle } = await params;
  const page = Math.max(0, Number((await searchParams).page ?? 0) || 0);
  const profile = await getProfileByHandle(decodeURIComponent(handle));
  if (!profile) {
    // Un handle que alguien dejó al cambiarse lleva a su perfil de ahora
    const now = await currentHandleOf(decodeURIComponent(handle));
    if (now) redirect(`/u/${encodeURIComponent(now)}`);
    notFound();
  }
  const person = (await getPerson(profile.userId))!;
  const viewer = await getUser();
  const isMe = viewer?.id === profile.userId;
  const viewerHasProfile = !!viewer && !!(await getProfile(viewer.id));
  const [ratings, record, history, relation, followers] = await Promise.all([
    getRatings(profile.userId),
    getRecord(profile.userId),
    getGames(profile.userId, page),
    viewer && viewerHasProfile && !isMe ? getRelation(viewer.id, profile.userId) : null,
    getFollowers(profile.userId),
  ]);

  return (
    <>
      <header className="mb-10 flex flex-wrap items-center gap-5">
        <UserAvatar person={person} className="size-24 rounded-2xl text-4xl" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-3 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">
            <span className="truncate">{profile.handle}</span>
            <Flag country={person.country} size={24} />
          </h1>
          {person.name && <p className="mt-1 font-medium text-muted-foreground">{person.name}</p>}
          {person.bio && <p className="mt-2 max-w-prose text-[15px]">{person.bio}</p>}
          <p className="mt-2 text-sm text-muted-foreground">
            Desde {dateFmt.format(profile.createdAt)} · {followers} {followers === 1 ? "seguidor" : "seguidores"} · {record.total} partidas ({record.wins} ganadas, {record.draws} tablas, {record.losses} perdidas)
          </p>
        </div>
        {relation && <RelationButtons target={profile.userId} handle={profile.handle} following={relation.following} blocked={relation.blocked} />}
        {isMe && <Link href="/settings" className="text-sm font-medium underline underline-offset-4">Ajustes</Link>}
      </header>

      <h2 className="mb-4 text-lg font-semibold">Ratings</h2>
      <ul className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).map((c) => {
          const r = ratings.find((x) => x.category === c);
          return (
            <li key={c} className="rounded-2xl p-4 ring-1 ring-(--border)">
              <p className="text-sm text-muted-foreground">{CATEGORIES[c]}</p>
              <p className="mt-1 text-2xl font-extrabold tracking-[-0.02em] tabular-nums">{r ? `${Math.round(r.rating)}${provisional(r.deviation) ? "?" : ""}` : "—"}</p>
              <p className="text-xs text-muted-foreground">{r ? `${r.games} ${r.games === 1 ? "partida" : "partidas"}` : "Sin partidas"}</p>
            </li>
          );
        })}
      </ul>

      <h2 className="mb-4 text-lg font-semibold">Partidas</h2>
      {history.games.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay partidas terminadas.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-(--border)">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-(--border)">
                <th className="px-4 py-3 font-medium">Rival</th>
                <th className="px-4 py-3 font-medium">Resultado</th>
                <th className="px-4 py-3 font-medium">Ritmo</th>
                <th className="px-4 py-3 font-medium">Jugadas</th>
                <th className="px-4 py-3 font-medium">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {history.games.map((g) => (
                <tr key={g.id} className="border-b border-(--border) last:border-0 hover:bg-foreground/[0.03]">
                  <td className="px-4 py-3">
                    <span aria-label={g.color === "white" ? "con blancas" : "con negras"} className={`me-2 inline-block size-3 rounded-sm ring-1 ring-foreground/30 ${g.color === "white" ? "bg-white" : "bg-neutral-900"}`} />
                    <Link href={`/u/${encodeURIComponent(g.opponent)}`} className="font-medium hover:underline">{g.opponent}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/game/${g.id}`} className={`font-semibold ${OUTCOME[g.outcome].tone} hover:underline`}>{OUTCOME[g.outcome].text}</Link>
                    <span className="text-muted-foreground"> · {WHY[g.termination ?? ""] ?? ""}</span>
                    {g.change !== null && <span className={`ms-2 tabular-nums ${g.change >= 0 ? "text-emerald-500" : "text-destructive"}`}>{g.change >= 0 ? `+${g.change}` : g.change}</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{tcLabel(g.base, g.increment)}{g.rated ? "" : " · amistosa"}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">{Math.ceil(g.plies / 2)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{g.endedAt ? dateFmt.format(g.endedAt) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(page > 0 || history.more) && (
        <nav aria-label="Páginas" className="mt-4 flex justify-between text-sm font-medium">
          {page > 0 ? <Link href={`?page=${page - 1}`} className="hover:underline">← Más recientes</Link> : <span />}
          {history.more && <Link href={`?page=${page + 1}`} className="hover:underline">Anteriores →</Link>}
        </nav>
      )}
      <p className="sr-only">Hasta {PAGE_SIZE} partidas por página.</p>
    </>
  );
}
