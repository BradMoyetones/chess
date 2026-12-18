// La documentación del framework: src/content/docs/<slug>.mdx. YAML: título, resumen y orden en el menú; MDX: el texto.
// Un campo que falte o sobre rompe el build, no la página.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { compileDoc } from "./compile.ts";

export interface DocMeta {
  slug: string;
  title: string;
  description: string;
  order: number;
}

const DIR = () => path.join(process.cwd(), "src/content/docs");
const KEYS = ["title", "description", "order"];

export function parseDocMeta(fm: unknown, slug: string): DocMeta {
  const m = (fm && typeof fm === "object" ? fm : {}) as Record<string, unknown>;
  const fail = (why: string): never => {
    throw new Error(`docs/${slug}.mdx: ${why}`);
  };
  const extra = Object.keys(m).find((k) => !KEYS.includes(k));
  if (extra) fail(`"${extra}" no existe`);
  const text = (k: string) => (typeof m[k] === "string" && m[k] ? (m[k] as string) : fail(`falta "${k}"`));
  if (typeof m.order !== "number") fail('falta "order" (número)');
  return { slug, title: text("title"), description: text("description"), order: m.order as number };
}

const slugs = cache(async () => (await readdir(DIR())).filter((f) => f.endsWith(".mdx")).map((f) => f.replace(/\.mdx$/, "")));

export const getDoc = cache(async (slug: string) => {
  if (!(await slugs()).includes(slug)) return null; // nunca se lee del disco una ruta que no esté en la lista
  const { frontmatter, toc, Content } = await compileDoc(await readFile(path.join(DIR(), `${slug}.mdx`), "utf8"));
  return { meta: parseDocMeta(frontmatter, slug), toc, Content };
});

/** Los documentos en el orden del menú */
export const listDocs = cache(async (): Promise<DocMeta[]> => {
  const docs = await Promise.all((await slugs()).map(async (s) => (await getDoc(s))!.meta));
  return docs.sort((a, b) => a.order - b.order);
});

/** La ruta de un documento: el primero vive en /docs */
export const docPath = async (slug: string) => ((await listDocs())[0]!.slug === slug ? "/docs" : `/docs/${slug}`);
