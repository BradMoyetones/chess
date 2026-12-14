// Comunidad → Amigos (propuesta de la Fase 7): tus amigos con su estado (en línea, jugando, Retar o Ver), tus
// seguidores, a quién sigues y Buscar personas por nombre de usuario.
import { Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailTabs } from "@/components/ui/detail-tabs";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/features/auth/session";
import { PeopleGrid } from "@/features/profile/follow-lists";
import { getFollowGraph } from "@/features/profile/history";
import { AppShell } from "@/features/shell/app-shell";
import { FriendList } from "@/features/social/friend-list";
import { getFriends, searchPeople } from "@/features/social/friends";

export const metadata: Metadata = { title: "Amigos", robots: { index: false, follow: false } };

export default function FriendsPage({ searchParams }: PageProps<"/friends">) {
  return (
    <AppShell path="/friends">
      <main className="mx-auto w-full max-w-[880px] px-4 py-10 sm:px-8">
        <h1 className="mb-2 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Amigos</h1>
        <p className="mb-6 text-muted-foreground">Son amigos quienes se siguen los dos: ven si están en línea y se pueden retar.</p>
        <Suspense>
          <Friends searchParams={searchParams} />
        </Suspense>
      </main>
    </AppShell>
  );
}

const count = (n: number) => <span className="ms-1.5 rounded-full bg-foreground/[0.07] px-1.5 text-xs tabular-nums">{n}</span>;

async function Friends({ searchParams }: Pick<PageProps<"/friends">, "searchParams">) {
  const user = await requireUser("/friends");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const [friends, graph, found] = await Promise.all([getFriends(user.id), getFollowGraph(user.id), searchPeople(q)]);
  return (
    <DetailTabs
      initialTab={q ? "search" : typeof sp.tab === "string" ? sp.tab : undefined}
      tabs={[
        {
          value: "friends",
          label: <>Amigos{count(friends.length)}</>,
          content: (
            <div className="rounded-2xl py-1.5 ring-1 ring-(--border)">
              <FriendList friends={friends} empty="Aún no tienes amigos. Sigue a alguien: cuando te siga de vuelta, aparece aquí." />
            </div>
          ),
        },
        { value: "followers", label: <>Seguidores{count(graph.followers.length)}</>, content: <PeopleGrid people={graph.followers} empty="Nadie te sigue todavía." /> },
        { value: "following", label: <>Siguiendo{count(graph.following.length)}</>, content: <PeopleGrid people={graph.following} empty="Aún no sigues a nadie." /> },
        {
          value: "search",
          label: "Buscar",
          content: (
            <>
              <form action="/friends" role="search" className="relative mb-4 max-w-md">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input name="q" defaultValue={q} placeholder="Nombre de usuario" aria-label="Buscar personas" maxLength={40} className="ps-9" />
              </form>
              {q && <PeopleGrid people={found} empty={`Nadie con «${q}» en su nombre de usuario.`} />}
            </>
          ),
        },
      ]}
    />
  );
}
