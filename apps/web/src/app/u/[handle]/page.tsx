// El perfil (propuesta de la Fase 7, como chess.com y lichess): cabecera con foto, bandera, nombre, bio y datos, las
// acciones (Seguir, ⋯) y cuatro pestañas: Resumen, Partidas (con filtros), Estadísticas (curva de rating) y Amigos.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DetailTabs } from "@/components/ui/detail-tabs";
import { getUser } from "@/features/auth/session";
import { getPreferences } from "@/features/preferences/get";
import { countryName, Flag } from "@/features/profile/flag";
import { FollowLists } from "@/features/profile/follow-lists";
import { GameFilters } from "@/features/profile/game-filters";
import { GameList, TRACK_ICON } from "@/features/profile/game-list";
import { followsYou, getCurrentRatings, getFollowGraph, getHistory, getPlaying, getRatingHistory, getRecords, type GameRecord } from "@/features/profile/history";
import { getPerson } from "@/features/profile/people";
import { ProfileActions } from "@/features/profile/profile-actions";
import { currentHandleOf, getProfile } from "@/features/profile/profiles";
import { RatingCards, type TrackCard } from "@/features/profile/rating-cards";
import { RatingChart } from "@/features/profile/rating-charts";
import { JsonLd } from "@/features/seo/json-ld";
import { pageMetadata, profileJsonLd } from "@/features/seo/metadata";
import { CATEGORIES, parseFilter, provisional, TRACKS, type Track } from "@/features/profile/tracks";
import { UserAvatar } from "@/features/profile/user-avatar";
import { AppShell } from "@/features/shell/app-shell";
import { btn } from "@/features/shell/panel";
import { getProfileByHandle, getRelation } from "@/features/social/queries";
import { challengeProblem } from "@/features/live/challenge-rules";
import { LastSeen, OnlineBadge } from "@/features/notifications/inbox";
import { card } from "@/features/profile/people";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  // Se busca aquí y no solo en la página: los metadatos se resuelven antes de enviar nada, así un perfil que no existe
  // responde 404 (y el nombre viejo, 307) en vez de 200 con la página de no encontrado
  const profile = await getProfileByHandle(decodeURIComponent(handle));
  if (!profile) {
    const now = await currentHandleOf(decodeURIComponent(handle));
    if (now) redirect(`/u/${encodeURIComponent(now)}`);
    notFound();
  }
  const bio = profile.bio.replace(/\s+/g, " ").trim();
  return pageMetadata({
    path: `/u/${profile.handle}`,
    title: profile.handle,
    description: bio.length >= 50 ? bio.slice(0, 160) : `Perfil de ${profile.handle} en Chess: sus partidas, sus ratings en bala, blitz, rápidas y clásicas, y sus puzzles.`,
    profile: profile.handle,
  });
}

const joined = new Intl.DateTimeFormat("es", { month: "short", year: "numeric" });

export default function ProfilePage({ params, searchParams }: PageProps<"/u/[handle]">) {
  return (
    <AppShell path="/u">
      <main className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-8 sm:py-10">
        <Suspense>
          <Profile params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </AppShell>
  );
}

async function Profile({ params, searchParams }: Pick<PageProps<"/u/[handle]">, "params" | "searchParams">) {
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  const profile = await getProfileByHandle(decodeURIComponent(handle));
  if (!profile) {
    // Un handle que alguien dejó al cambiarse lleva a su perfil de ahora
    const now = await currentHandleOf(decodeURIComponent(handle));
    if (now) redirect(`/u/${encodeURIComponent(now)}`);
    notFound();
  }
  const u = profile.userId;
  const filter = parseFilter(sp);
  const page = Math.max(0, Math.floor(Number(sp.page ?? 0)) || 0);
  const viewer = await getUser();
  const isMe = viewer?.id === u;
  const signedIn = !!viewer && !!(await getProfile(viewer.id));
  const [person, current, history, games, recent, records, graph, playing, relation, theyFollow, cantChallenge, prefs] = await Promise.all([
    getPerson(u),
    getCurrentRatings(u),
    getRatingHistory(u),
    getHistory(u, filter, page),
    getHistory(u, { show: "all", category: null, q: "" }, 0, 5),
    getRecords(u),
    getFollowGraph(u),
    getPlaying(u),
    signedIn && !isMe ? getRelation(viewer!.id, u) : null,
    signedIn && !isMe ? followsYou(u, viewer!.id) : false,
    signedIn && !isMe ? challengeProblem(viewer!.id, u) : "",
    getPreferences(),
  ]);
  if (!person) notFound();
  const friends = !!relation?.following && theyFollow;

  const cards: TrackCard[] = (Object.keys(TRACKS) as Track[]).map((t) => {
    if (t === "puzzles") return { track: t, rating: current.puzzles, provisional: false, points: history.puzzles };
    const r = current.rows.find((x) => x.category === t);
    return { track: t, rating: r ? Math.round(r.rating) : null, provisional: !!r && provisional(r.deviation), points: history[t] };
  });
  // Estadísticas abre en el ritmo que más juega
  const main = (Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).reduce((a, b) => ((records.by[b]?.total ?? 0) > (records.by[a]?.total ?? 0) ? b : a), "blitz");
  const board = { pieceSet: prefs.pieceSet, boardTheme: prefs.boardTheme };
  const pageHref = (n: number) => {
    const q = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
    q.set("tab", "games");
    if (n) q.set("page", String(n));
    else q.delete("page");
    return `?${q}`;
  };
  const count = (n: number) => <span className="ms-1.5 rounded-full bg-foreground/[0.07] px-1.5 text-xs tabular-nums">{n}</span>;
  const facts = [person.name, person.country && countryName(person.country)].filter(Boolean).join(" · ");

  return (
    <>
      <JsonLd data={profileJsonLd({ handle: person.handle, name: person.name, image: person.image, bio: person.bio, since: profile.createdAt })} />
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* El punto verde solo lo ven sus amigos: el canal personal no trae la presencia de nadie más */}
        <UserAvatar person={person} className="size-26 text-5xl">
          <OnlineBadge id={u} className="right-1.5 bottom-1.5 ring-4 group-data-[size=default]/avatar:size-6" />
        </UserAvatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-[32px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">{profile.handle}</h1>
            <Flag country={person.country} size={28} />
            {theyFollow && <span className="rounded-full bg-foreground/[0.07] px-2 py-0.5 text-xs font-semibold text-muted-foreground">Te sigue</span>}
          </div>
          {facts && <p className="mt-0.5 text-muted-foreground">{facts}</p>}
          {person.bio && <p className="mt-2 max-w-prose text-[15px]">{person.bio}</p>}
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span><b>{joined.format(profile.createdAt)}</b> <span className="text-muted-foreground">se unió</span></span>
            {friends && <LastSeen id={u} at={profile.lastSeenAt?.getTime() ?? null} />}
            <span><b className="tabular-nums">{graph.followers.length}</b> <span className="text-muted-foreground">{graph.followers.length === 1 ? "seguidor" : "seguidores"}</span></span>
            <span><b className="tabular-nums">{graph.following.length}</b> <span className="text-muted-foreground">siguiendo</span></span>
            <span><b className="tabular-nums">{graph.friends.length}</b> <span className="text-muted-foreground">{graph.friends.length === 1 ? "amigo" : "amigos"}</span></span>
            {playing && (
              <Link href={`/game/${playing}`} className="font-semibold text-emerald-600 hover:underline">
                <span aria-hidden>● </span>Jugando ahora · Ver
              </Link>
            )}
          </p>
        </div>
        {isMe ? (
          <Link href="/settings" className={`${btn.ghost} self-start sm:self-center`}>Editar perfil</Link>
        ) : (
          <div className="self-start sm:self-center">
            <ProfileActions target={u} handle={profile.handle} following={relation?.following ?? false} followsYou={theyFollow} blocked={relation?.blocked ?? false} signedIn={signedIn} challenge={cantChallenge === null ? card(person) : null} />
          </div>
        )}
      </header>

      <DetailTabs
        initialTab={typeof sp.tab === "string" ? sp.tab : undefined}
        tabs={[
          {
            value: "overview",
            label: "Resumen",
            content: (
              <>
                <RatingCards cards={cards} />
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-lg font-semibold">Últimas partidas</h2>
                  {records.total > 5 && <Link href="?tab=games" className="text-sm font-medium text-muted-foreground hover:text-foreground">Ver todas</Link>}
                </div>
                {recent.games.length ? <GameList games={recent.games} owner={u} {...board} /> : <Empty>Todavía no hay partidas terminadas.</Empty>}
              </>
            ),
          },
          {
            value: "games",
            label: <>Partidas{count(records.total)}</>,
            content: (
              <>
                <RatingCards cards={cards} />
                <GameFilters filter={filter} />
                {games.games.length ? (
                  <GameList games={games.games} owner={u} {...board} />
                ) : (
                  <Empty>{records.total ? "Ninguna partida con estos filtros." : "Todavía no hay partidas terminadas."}</Empty>
                )}
                {(page > 0 || games.more) && (
                  <nav aria-label="Páginas" className="mt-4 flex items-center justify-between text-sm font-medium">
                    {page > 0 ? <Link href={pageHref(page - 1)} scroll={false} className="hover:underline">← Más recientes</Link> : <span />}
                    <span className="text-muted-foreground tabular-nums">{games.total} partidas</span>
                    {games.more ? <Link href={pageHref(page + 1)} scroll={false} className="hover:underline">Anteriores →</Link> : <span />}
                  </nav>
                )}
              </>
            ),
          },
          {
            value: "stats",
            label: "Estadísticas",
            content: (
              <>
                <RatingChart history={history} labels={TRACKS} initial={main} />
                <h2 className="mt-8 mb-3 text-lg font-semibold">Récord por ritmo</h2>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).map((c) => (
                    <RecordCard key={c} category={c} record={records.by[c]} />
                  ))}
                </ul>
              </>
            ),
          },
          {
            value: "friends",
            label: <>Amigos{count(graph.friends.length)}</>,
            content: <FollowLists lists={graph} owner={profile.handle} />,
          },
        ]}
      />
    </>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl px-4 py-10 text-center text-sm text-muted-foreground ring-1 ring-(--border)">{children}</p>;
}

/** Partidas de un ritmo con la barra de ganadas, tablas y perdidas */
function RecordCard({ category, record }: { category: keyof typeof CATEGORIES; record: GameRecord | undefined }) {
  const Icon = TRACK_ICON[category];
  const r = record ?? { total: 0, wins: 0, draws: 0, losses: 0 };
  const pct = (n: number) => (r.total ? (n / r.total) * 100 : 0);
  return (
    <li className="rounded-2xl p-4 ring-1 ring-(--border)">
      <p className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-muted-foreground" aria-hidden />{CATEGORIES[category]}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{r.total} <span className="text-sm font-medium text-muted-foreground">{r.total === 1 ? "partida" : "partidas"}</span></p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-foreground/[0.07]" aria-hidden>
        <span className="bg-emerald-600" style={{ width: `${pct(r.wins)}%` }} />
        <span className="bg-muted-foreground/60" style={{ width: `${pct(r.draws)}%` }} />
        <span className="bg-destructive" style={{ width: `${pct(r.losses)}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground tabular-nums">
        <span className="font-semibold text-emerald-600">{r.wins} {r.wins === 1 ? "ganada" : "ganadas"}</span> · {r.draws} tablas · <span className="font-semibold text-destructive">{r.losses} {r.losses === 1 ? "perdida" : "perdidas"}</span>
      </p>
    </li>
  );
}
