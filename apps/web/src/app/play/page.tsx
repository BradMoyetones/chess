import type { Metadata } from "next";
import Link from "next/link";
import { BotAvatar } from "@/features/bots/bot-avatar";
import { BOTS } from "@/features/bots/bots";
import { PageShell } from "@/features/shell/page-shell";

export const metadata: Metadata = { title: "Jugar", description: "Elige un bot, de 250 a 3200 de rating, y juega contra Stockfish." };

const card = "rounded-[24px] bg-card p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10";

export default function PlayPage() {
  return (
    <PageShell path="/play" title="Jugar" description="Elige rival. Cada bot tiene su fuerza y su estilo." wide>
      <ul className="gap-4 grid sm:grid-cols-2 lg:grid-cols-3">
        {BOTS.map((b) => (
          <li key={b.id}>
            <Link href={`/play/${b.id}`} className={`${card} flex h-full flex-col transition hover:ring-black/15 dark:hover:ring-white/25`}>
              <div className="flex items-center gap-3">
                <BotAvatar name={b.name} size={48} />
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold tracking-[-0.02em]">{b.name}</p>
                  <p className="text-sm text-muted-foreground">{b.rating}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">{b.description}</p>
              <span className="mt-6 w-fit rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground">Jugar</span>
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
