// Los metadatos de cada página (Fase 7.10), con la arquitectura de Koma: un helper arma título, descripción,
// canonical, openGraph completo (Next lo reemplaza entero al heredar) y twitter; la imagen la pone el
// opengraph-image.tsx de cada ruta. Y el JSON-LD de la portada, los perfiles y la documentación.
// Puro, con imports relativos: lo usan las páginas y lo prueban los tests de node.
import type { Metadata } from "next";
import { site } from "../../config/site.ts";

export const REPO = "https://github.com/BradMoyetones/chess";
const LOCALE = "es_LA";

export const abs = (path: string) => new URL(path, site.url).href;

type PageMeta = {
  path: string;
  title: string;
  description: string;
  /** Sin « · Chess» detrás (la portada) */
  absoluteTitle?: boolean;
  /** Fuera de los buscadores (partidas); el enlace compartido sigue trayendo su imagen */
  noindex?: boolean;
  /** Un artículo de ese día (cada versión de Lanzamientos) */
  published?: string;
  /** openGraph de perfil, con su nombre de usuario */
  profile?: string;
  /** La imagen, cuando no la da un opengraph-image.tsx (una posición suelta: /og/position) */
  image?: string;
};

export function pageMetadata({ path, title, description, absoluteTitle, noindex, published, profile, image }: PageMeta): Metadata {
  const images = image ? [{ url: image, width: 1200, height: 630 }] : undefined;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...(profile ? { type: "profile", username: profile } : published ? { type: "article", publishedTime: published } : { type: "website" }),
      url: path,
      title,
      description,
      siteName: site.name,
      locale: LOCALE,
      ...(images && { images }),
    },
    twitter: { card: "summary_large_image", title, description, ...(images && { images }) },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}

/** La imagen de Análisis o del Editor con la posición del enlace (app/og/position) */
export const positionImage = (page: "analysis" | "editor", fen?: string) => `/og/position?page=${page}${fen ? `&fen=${encodeURIComponent(fen)}` : ""}`;

const ORG = { "@id": abs("/#organization") };

/** La portada: el sitio, quién lo hace con su logo, y la app */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": abs("/#website"), url: abs("/"), name: site.name, description: site.description, inLanguage: "es", publisher: ORG },
      {
        "@type": "Organization", ...ORG, name: site.name, url: abs("/"), description: site.description,
        logo: { "@type": "ImageObject", url: abs("/icons/icon-512.png"), width: 512, height: 512 },
        founder: { "@type": "Person", name: "Brad Moyetones" },
        sameAs: [REPO],
      },
      {
        "@type": "WebApplication", name: site.name, url: abs("/"), description: site.description, inLanguage: "es", applicationCategory: "GameApplication", operatingSystem: "Web",
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, publisher: ORG,
      },
    ],
  };
}

/** Un perfil: ProfilePage con su Person (guía de Google para perfiles) */
export function profileJsonLd({ handle, name, image, bio, since }: { handle: string; name: string | null; image: string | null; bio: string; since: Date }) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: abs(`/u/${handle}`),
    dateCreated: since.toISOString(),
    mainEntity: {
      "@type": "Person",
      name: name ?? handle,
      alternateName: handle,
      ...(bio && { description: bio }),
      ...(image && { image: abs(image) }),
    },
  };
}

/** Una página de la documentación o de Lanzamientos: la página, sus migas y el framework que documenta */
export function docJsonLd({ path, title, description, section }: { path: string; title: string; description: string; section: { path: string; title: string } }) {
  const crumbs = [{ path: "/", title: site.name }, section, ...(path === section.path ? [] : [{ path, title }])];
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "TechArticle", "@id": `${abs(path)}#article`, url: abs(path), headline: title, description, inLanguage: "es", isPartOf: { "@id": abs("/#website") }, publisher: ORG, about: { "@id": `${REPO}#code` } },
      { "@type": "SoftwareSourceCode", "@id": `${REPO}#code`, name: "@chess-fw", codeRepository: REPO, programmingLanguage: "TypeScript", license: "https://opensource.org/licenses/MIT", author: { "@type": "Person", name: "Brad Moyetones" } },
      { "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, item: abs(c.path) })) },
    ],
  };
}

/** JSON para <script type="application/ld+json">: escapa "<" para que nadie cierre el script desde su bio */
export const toJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
