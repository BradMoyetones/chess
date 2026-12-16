import { pageMetadata } from "@/features/seo/metadata";
import { PAGES } from "@/features/seo/pages";
import { AppShell } from "@/features/shell/app-shell";
import { BOARD_THEMES, PIECE_SETS, pieceSrc, SOUND_SETS } from "@/features/themes/catalog";

export const metadata = pageMetadata(PAGES.credits);

// Las licencias de los sets (CC BY-NC-SA, GPL…) piden atribución: sale de catalog.json, sin tocar código al sumar uno.
export default function CreditsPage() {
  const boards = BOARD_THEMES.filter((t) => t.author);
  return (
    <AppShell path="/credits">
      <main className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-8">
        <h1 className="mb-2 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Créditos</h1>
        <p className="mb-10 text-muted-foreground">Piezas, tableros, sonidos y banderas hechos por otras personas, con su licencia.</p>
        <h2 className="mb-4 text-lg font-semibold">Piezas</h2>
        <ul className="mb-10 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PIECE_SETS.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
              <img src={pieceSrc(p.id, "w", "n")} alt="" className="size-10" />
              <div className="min-w-0 text-sm">
                <p className="font-medium">{p.name}</p>
                <p className="truncate text-muted-foreground">
                  {p.author} · {p.source ? <a href={p.source} className="underline underline-offset-2 hover:text-foreground">{p.license}</a> : p.license}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {boards.length > 0 && (
          <>
            <h2 className="mb-4 text-lg font-semibold">Tableros</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {boards.map((t) => (
                <li key={t.id} className="rounded-xl border border-border p-3 text-sm">
                  <p className="font-medium">{t.name}</p>
                  <p className="truncate text-muted-foreground">
                    {t.author} · {t.source ? <a href={t.source} className="underline underline-offset-2 hover:text-foreground">{t.license}</a> : t.license}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        <h2 className="mt-10 mb-4 text-lg font-semibold">Sonidos</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SOUND_SETS.map((t) => (
            <li key={t.id} className="rounded-xl border border-border p-3 text-sm">
              <p className="font-medium">{t.name}</p>
              <p className="text-muted-foreground">
                {t.author} · {t.source ? <a href={t.source} className="underline underline-offset-2 hover:text-foreground">{t.license}</a> : t.license}
              </p>
            </li>
          ))}
        </ul>
        <h2 className="mt-10 mb-4 text-lg font-semibold">Banderas</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <li className="rounded-xl border border-border p-3 text-sm">
            <p className="font-medium">World Flags Sprite</p>
            <p className="text-muted-foreground">
              Martijn Lafeber · <a href="https://github.com/lafeber/world-flags-sprite" className="underline underline-offset-2 hover:text-foreground">MIT</a>
            </p>
          </li>
        </ul>
        <h2 className="mt-10 mb-4 text-lg font-semibold">Emojis del chat</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <li className="rounded-xl border border-border p-3 text-sm">
            <p className="font-medium">Frimousse</p>
            <p className="text-muted-foreground">
              Liveblocks · <a href="https://github.com/liveblocks/frimousse" className="underline underline-offset-2 hover:text-foreground">MIT</a>
            </p>
          </li>
          <li className="rounded-xl border border-border p-3 text-sm">
            <p className="font-medium">Emojibase (datos en español, v18)</p>
            <p className="text-muted-foreground">
              Miles Johnson · <a href="https://github.com/milesj/emojibase" className="underline underline-offset-2 hover:text-foreground">MIT</a>
            </p>
          </li>
        </ul>
      </main>
    </AppShell>
  );
}
