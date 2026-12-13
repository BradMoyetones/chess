import type { Metadata } from "next";
import { DocPage, docMetadata } from "@/features/docs/doc-page";
import { listDocs } from "@/features/docs/source";

export async function generateStaticParams() {
  return (await listDocs()).slice(1).map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/docs/[slug]">): Promise<Metadata> {
  return docMetadata((await params).slug);
}

export default async function Doc({ params }: PageProps<"/docs/[slug]">) {
  return <DocPage slug={(await params).slug} />;
}
