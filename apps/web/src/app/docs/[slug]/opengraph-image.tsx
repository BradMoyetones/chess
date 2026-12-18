import { notFound } from "next/navigation";
import { getDoc } from "@/features/docs/source";
import { ogAlt, ogSize, ogType, pageImage } from "@/features/seo/og";
import { DOCS_FEN } from "@/features/seo/pages";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const doc = await getDoc((await params).slug);
  if (!doc) notFound();
  return pageImage({ title: doc.meta.title, description: doc.meta.description, fen: DOCS_FEN });
}
