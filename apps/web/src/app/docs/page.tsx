import type { Metadata } from "next";
import { DocPage, docMetadata } from "@/features/docs/doc-page";
import { listDocs } from "@/features/docs/source";

// /docs es el primer documento del menú
export async function generateMetadata(): Promise<Metadata> {
  return docMetadata((await listDocs())[0]!.slug);
}

export default async function DocsHome() {
  return <DocPage slug={(await listDocs())[0]!.slug} />;
}
