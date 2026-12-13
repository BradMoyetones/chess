import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotGame } from "@/features/bots/bot-game";
import { botOf } from "@/features/bots/bots";
import { PageShell } from "@/features/shell/page-shell";
import { getLook } from "@/features/themes/look";

export async function generateMetadata({ params }: PageProps<"/play/[bot]">): Promise<Metadata> {
  const bot = botOf((await params).bot);
  return { title: bot ? `Contra ${bot.name}` : "Jugar" };
}

export default async function BotPage({ params }: PageProps<"/play/[bot]">) {
  const bot = botOf((await params).bot);
  if (!bot) notFound();
  return (
    <PageShell path="/play" title={`Contra ${bot.name}`} board>
      <Suspense>
        <Game botId={bot.id} />
      </Suspense>
    </PageShell>
  );
}

async function Game({ botId }: { botId: string }) {
  return <BotGame botId={botId} look={await getLook()} />;
}
