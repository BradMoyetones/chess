// Una página de la documentación (como los legales de Koma): menú de documentos, el artículo y el índice a la derecha
import "./docs.css";
import "@/features/changelog/changelog.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/features/seo/json-ld";
import { docJsonLd, pageMetadata } from "@/features/seo/metadata";
import { SiteFooter } from "@/features/shell/site-footer";
import { SiteHeader } from "@/features/shell/site-header";
import { mdxComponents } from "./mdx-components";
import { docPath, getDoc, listDocs } from "./source";
import { TocAside, TocPopover, TocProvider } from "./toc";

export async function DocPage({ slug }: { slug: string }) {
  const doc = await getDoc(slug);
  if (!doc) notFound();
  const docs = await listDocs();
  const at = docs.findIndex((d) => d.slug === slug);
  const next = docs[at + 1];
  const href = (s: string) => (s === docs[0]!.slug ? "/docs" : `/docs/${s}`);
  const { meta, toc, Content } = doc;
  return (
    <TocProvider items={toc}>
      <JsonLd data={docJsonLd({ path: href(slug), title: meta.title, description: meta.description, section: { path: "/docs", title: "Documentación" } })} />
      <div className="doc">
        <SiteHeader className="relative z-20" path="/docs" />
        <TocPopover />
        <div className="doc-body cl-body">
          <nav className="cl-nav" aria-label="Documentación">
            <p className="cl-nav-title">Documentación</p>
            <ol>
              {docs.map((d) => (
                <li key={d.slug}>
                  <Link href={href(d.slug)} aria-current={d.slug === slug ? "page" : undefined}><span>{d.title}</span></Link>
                </li>
              ))}
              <li><Link href="/changelog"><span>Lanzamientos</span></Link></li>
            </ol>
          </nav>
          <main className="doc-article">
            <header className="doc-head">
              <p className="doc-kicker">@chess-fw</p>
              <h1 className="doc-title">{meta.title}</h1>
              <p className="doc-desc">{meta.description}</p>
            </header>
            <div className="doc-prose"><Content components={mdxComponents} /></div>
            {next && (
              <footer className="doc-foot">
                <span />
                <Link href={href(next.slug)} className="doc-next"><span>Sigue</span>{next.title} →</Link>
              </footer>
            )}
          </main>
          <TocAside />
        </div>
      </div>
      <SiteFooter />
    </TocProvider>
  );
}

export const docMetadata = async (slug: string) => {
  const doc = await getDoc(slug);
  return doc ? pageMetadata({ path: await docPath(slug), title: `${doc.meta.title} · Documentación`, description: doc.meta.description }) : {};
};
