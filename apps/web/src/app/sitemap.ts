import { db, userProfile } from "@chess/db";
import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { site } from "@/config/site";
import { listEntries } from "@/features/changelog/source";
import { docPath, listDocs } from "@/features/docs/source";
import { PAGES } from "@/features/seo/pages";

const abs = (path: string) => new URL(path, site.url).href;

// Portada, secciones, guías, versiones y perfiles públicos. Las partidas no: llevan noindex
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // se arma al pedirlo, no en el build (que no tiene base de datos)
  const [docs, entries, profiles] = await Promise.all([listDocs(), listEntries(), db.select({ handle: userProfile.handle, at: userProfile.createdAt }).from(userProfile)]);
  return [
    { url: abs("/"), changeFrequency: "weekly", priority: 1 },
    ...[PAGES.play, PAGES.puzzles, PAGES.analysis, PAGES.editor, PAGES.leaderboard].map((p) => ({ url: abs(p.path), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...(await Promise.all(docs.map(async (d) => ({ url: abs(await docPath(d.slug)), changeFrequency: "monthly" as const, priority: 0.6 })))),
    { url: abs(PAGES.changelog.path), lastModified: entries[0]?.date, changeFrequency: "weekly", priority: 0.5 },
    ...entries.map((e) => ({ url: abs(`/changelog/${e.version}`), lastModified: e.date, changeFrequency: "yearly" as const, priority: 0.4 })),
    { url: abs(PAGES.credits.path), changeFrequency: "yearly", priority: 0.3 },
    ...profiles.map((p) => ({ url: abs(`/u/${encodeURIComponent(p.handle)}`), lastModified: p.at, changeFrequency: "daily" as const, priority: 0.5 })),
  ];
}
