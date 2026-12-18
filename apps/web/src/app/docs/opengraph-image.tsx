import { getDoc, listDocs } from "@/features/docs/source";
import { ogAlt, ogSize, ogType, pageImage } from "@/features/seo/og";
import { DOCS_FEN } from "@/features/seo/pages";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

// /docs es el primer documento del menú
export default async function Image() {
  const { meta } = (await getDoc((await listDocs())[0]!.slug))!;
  return pageImage({ title: meta.title, description: meta.description, fen: DOCS_FEN });
}
