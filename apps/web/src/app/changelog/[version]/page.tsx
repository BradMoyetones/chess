import "@/features/docs/docs.css";
import "@/features/changelog/changelog.css";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChangeList, EntryIcon, Highlights, KINDS, Tags } from "@/features/changelog/parts";
import { getEntry, listEntries, listVersions } from "@/features/changelog/source";
import { longDate } from "@/features/docs/dates";
import { TocAside, TocPopover, TocProvider } from "@/features/docs/toc";
import { JsonLd } from "@/features/seo/json-ld";
import { docJsonLd, pageMetadata } from "@/features/seo/metadata";
import { SiteFooter } from "@/features/shell/site-footer";
import { SiteHeader } from "@/features/shell/site-header";

export async function generateStaticParams() {
  return (await listVersions()).map((version) => ({ version }));
}

export async function generateMetadata({ params }: PageProps<"/changelog/[version]">): Promise<Metadata> {
  const { version } = await params;
  if (!(await listVersions()).includes(version)) return {};
  const { meta } = await getEntry(version);
  return pageMetadata({ path: `/changelog/${version}`, title: `${version} · ${meta.title}`, description: meta.description, published: meta.date });
}

export default async function EntryPage({ params }: PageProps<"/changelog/[version]">) {
  const { version } = await params;
  if (!(await listVersions()).includes(version)) notFound(); // y nunca se lee del disco una ruta que no esté en la lista
  const { meta, toc, body } = await getEntry(version);
  const entries = await listEntries();
  const at = entries.findIndex((e) => e.version === version);
  const [newer, older] = [entries[at - 1], entries[at + 1]];
  const items = [...toc, { depth: 2, id: "changes", title: "Cambios" }, ...meta.changes.map(({ kind }) => ({ depth: 3, id: kind, title: KINDS[kind] }))];

  return (
    <TocProvider items={items}>
      <JsonLd data={docJsonLd({ path: `/changelog/${version}`, title: `${version} · ${meta.title}`, description: meta.description, section: { path: "/changelog", title: "Lanzamientos" } })} />
      <div className="doc">
        <SiteHeader className="relative z-20" path="/docs" />
        <TocPopover />
        <div className="doc-body cl-body">
          <nav className="cl-nav" aria-label="Versiones">
            <p className="cl-nav-title">Versiones</p>
            <ol>
              {entries.map((e) => (
                <li key={e.version}>
                  <Link href={`/changelog/${e.version}`} aria-current={e.version === version ? "page" : undefined}>
                    <time dateTime={e.date}>{e.version}</time>
                    <span>{e.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <main className="doc-article">
            <header className="doc-head cl-head">
              <Link href="/changelog" className="cl-back"><ArrowLeft className="size-4" aria-hidden /> Todos los lanzamientos</Link>
              <EntryIcon entry={meta} />
              <p className="doc-kicker">{meta.version} · <time dateTime={meta.date}>{longDate(meta.date, "es")}</time></p>
              <h1 className="doc-title">{meta.title}</h1>
              <p className="doc-desc">{meta.description}</p>
              <Tags tags={meta.tags} />
            </header>
            <Highlights entry={meta} />
            <div className="doc-prose">
              {body}
              <h2 id="changes">Cambios</h2>
            </div>
            <ChangeList changes={meta.changes} anchors />
            <nav className="cl-foot" aria-label="Otras versiones">
              {older && <Link href={`/changelog/${older.version}`} className="doc-next"><span>Anterior</span>← {older.version} · {older.title}</Link>}
              {newer && <Link href={`/changelog/${newer.version}`} className="doc-next" data-newer><span>Siguiente</span>{newer.version} · {newer.title} →</Link>}
            </nav>
          </main>
          <TocAside />
        </div>
      </div>
      <SiteFooter />
    </TocProvider>
  );
}
