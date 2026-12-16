import { notFound } from "next/navigation";
import { getEntry, listVersions } from "@/features/changelog/source";
import { ogAlt, ogSize, ogType, pageImage } from "@/features/seo/og";
import { DOCS_FEN } from "@/features/seo/pages";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

export default async function Image({ params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  if (!(await listVersions()).includes(version)) notFound();
  const { meta } = await getEntry(version);
  return pageImage({ title: meta.title, description: `@chess-fw ${version} · ${meta.description}`, fen: DOCS_FEN });
}
