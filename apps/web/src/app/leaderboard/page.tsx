import type { Category } from "@chess/contracts";
import { pageMetadata } from "@/features/seo/metadata";
import { PAGES } from "@/features/seo/pages";
import Link from "next/link";
import { Suspense } from "react";
import { Flag } from "@/features/profile/flag";
import { peopleByIds } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { AppShell } from "@/features/shell/app-shell";
import { CATEGORIES, provisional } from "@/features/profile/tracks";
import { getLeaderboard } from "@/features/social/queries";

export const metadata = pageMetadata(PAGES.leaderboard);

export default function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <AppShell path="/leaderboard">
      <main className="mx-auto w-full max-w-[880px] px-4 py-10 sm:px-8">
        <h1 className="mb-6 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Clasificación</h1>
        <Suspense>
          <Board searchParams={searchParams} />
        </Suspense>
      </main>
    </AppShell>
  );
}

async function Board({ searchParams }: Pick<PageProps<"/leaderboard">, "searchParams">) {
  const asked = (await searchParams).c;
  const category: Category = typeof asked === "string" && Object.hasOwn(CATEGORIES, asked) ? (asked as Category) : "blitz";
  const rows = await getLeaderboard(category);
  const people = await peopleByIds(rows.map((r) => r.userId));
  return (
    <>
      <nav aria-label="Categoría" className="mb-6 flex w-fit rounded-[12px] bg-(--card-muted) p-1">
        {(Object.keys(CATEGORIES) as Category[]).map((c) => (
          <Link key={c} href={`?c=${c}`} aria-current={c === category ? "page" : undefined}
            className="rounded-[9px] px-3 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-background aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-[var(--glass-edge)]">
            {CATEGORIES[c]}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie ha jugado todavía en esta categoría.</p>
      ) : (
        <ol className="overflow-hidden rounded-2xl ring-1 ring-(--border)">
          {rows.map((r, i) => (
            <li key={r.userId} className="flex items-center gap-4 border-b border-(--border) px-4 py-3 last:border-0">
              <span className="w-6 text-end text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <Link href={`/u/${encodeURIComponent(r.handle)}`} className="flex min-w-0 flex-1 items-center gap-3 font-medium hover:underline">
                <UserAvatar person={people.get(r.userId) ?? { handle: r.handle, image: null }} className="size-8 text-sm" />
                <span className="truncate">{r.handle}</span>
                <Flag country={people.get(r.userId)?.country} />
              </Link>
              <span className="text-xs text-muted-foreground">{r.games} {r.games === 1 ? "partida" : "partidas"}</span>
              <span className="w-16 text-end text-lg font-extrabold tabular-nums">{Math.round(r.rating)}{provisional(r) ? "?" : ""}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-xs text-muted-foreground">«?» = rating provisional: pocas partidas todavía o meses sin jugar.</p>
    </>
  );
}
