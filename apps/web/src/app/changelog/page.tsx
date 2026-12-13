import "@/features/docs/docs.css";
import "@/features/changelog/changelog.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ChangeList, EntryIcon, Highlights, Tags } from "@/features/changelog/parts";
import type { EntryMeta } from "@/features/changelog/entry";
import { listEntries } from "@/features/changelog/source";
import { longDate } from "@/features/docs/dates";
import { TocAside, TocPopover, TocProvider } from "@/features/docs/toc";
import { SiteFooter } from "@/features/shell/site-footer";
import { SiteHeader } from "@/features/shell/site-header";

export const metadata: Metadata = { title: "Lanzamientos", description: "Cada versión de @chess-fw: qué trae, qué cambió y qué se arregló." };

const monthName = new Intl.DateTimeFormat("es", { month: "long", year: "numeric", timeZone: "UTC" });
const month = (ym: string) => {
  const s = monthName.format(new Date(`${ym}-01`));
  return s.charAt(0).toLocaleUpperCase("es") + s.slice(1); // en español el mes va en minúscula, y aquí es un título
};

export default async function ChangelogPage() {
  const entries = await listEntries();
  const months = new Map<string, EntryMeta[]>();
  for (const e of entries) months.set(e.date.slice(0, 7), [...(months.get(e.date.slice(0, 7)) ?? []), e]);
  // El índice de la derecha es el de las versiones: mes › versión
  const toc = [...months].flatMap(([ym, list]) => [{ depth: 2, id: ym, title: month(ym) }, ...list.map((e) => ({ depth: 3, id: e.version, title: `${e.version} · ${e.title}` }))]);
  return (
    <TocProvider items={toc}>
      <div className="doc">
        <SiteHeader className="relative z-20" path="/docs" />
        <TocPopover title="Versiones" />
        <div className="doc-body">
          <main className="doc-article cl-list">
            <header className="doc-head">
              <p className="doc-kicker"><Link href="/docs">@chess-fw</Link></p>
              <h1 className="doc-title">Lanzamientos</h1>
              <p className="doc-desc">Cada versión del framework: qué trae, qué cambió y qué se arregló.</p>
            </header>
            {[...months].map(([ym, list]) => (
              <section key={ym} aria-labelledby={ym}>
                <h2 id={ym} className="cl-month">{month(ym)}</h2>
                <ol>
                  {list.map((e) => (
                    <li key={e.version} className="cl-row" data-latest={e === entries[0] || undefined}>
                      <div className="cl-when">
                        <time dateTime={e.date} title={longDate(e.date, "es")}>{e.version}</time>
                        {e === entries[0] && <span className="cl-latest">La última</span>}
                      </div>
                      <article className="cl-entry">
                        <EntryIcon entry={e} />
                        <h3 id={e.version} className="cl-entry-title"><Link href={`/changelog/${e.version}`}>{e.title}</Link></h3>
                        <p className="cl-entry-desc">{e.description}</p>
                        <Tags tags={e.tags} />
                        <Highlights entry={e} base={`/changelog/${e.version}`} />
                        <ChangeList changes={e.changes} />
                      </article>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </main>
          <TocAside title="Versiones" />
        </div>
      </div>
      <SiteFooter />
    </TocProvider>
  );
}
