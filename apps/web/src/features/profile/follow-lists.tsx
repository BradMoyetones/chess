"use client";
// La pestaña Amigos del perfil: sus amigos (se siguen los dos), seguidores y seguidos, cada persona con su enlace.
import Link from "next/link";
import { useState } from "react";
import { Flag } from "./flag";
import type { PersonCard } from "./people";
import { UserAvatar } from "./user-avatar";

const VIEWS = { friends: "Amigos", followers: "Seguidores", following: "Siguiendo" } as const;
type View = keyof typeof VIEWS;

export function FollowLists({ lists, owner }: { lists: Record<View, PersonCard[]>; owner: string }) {
  const [view, setView] = useState<View>("friends");
  const people = lists[view];
  const empty = { friends: `${owner} aún no tiene amigos: son las personas que se siguen con ${owner}.`, followers: `Nadie sigue a ${owner} todavía.`, following: `${owner} aún no sigue a nadie.` }[view];
  return (
    <div>
      <div role="radiogroup" aria-label="Lista" className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === view}
            onClick={() => setView(v)}
            className="h-8 rounded-full px-3.5 text-sm font-semibold ring-1 ring-(--border) transition-colors hover:bg-foreground/5 aria-checked:bg-primary aria-checked:text-primary-foreground aria-checked:ring-primary"
          >
            {VIEWS[v]} <span className="ms-1 tabular-nums opacity-70">{lists[v].length}</span>
          </button>
        ))}
      </div>
      <PeopleGrid people={people} empty={empty} />
    </div>
  );
}

/** Personas en tarjetas con su enlace (también en Comunidad → Amigos y Buscar personas) */
export function PeopleGrid({ people, empty }: { people: readonly PersonCard[]; empty: string }) {
  if (people.length === 0) return <p className="rounded-2xl px-4 py-10 text-center text-sm text-muted-foreground ring-1 ring-(--border)">{empty}</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((p) => (
        <li key={p.id}>
          <Link href={`/u/${encodeURIComponent(p.handle)}`} className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-(--border) transition-colors hover:bg-foreground/[0.03]">
            <UserAvatar person={p} className="size-10 rounded-[10px]" />
            <span className="min-w-0 truncate font-semibold">{p.handle}</span>
            <Flag country={p.country} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
