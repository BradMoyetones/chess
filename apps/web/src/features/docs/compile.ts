// Compilación de un documento MDX: legales y novedades (sin Next ni JSX, para probarla con node --test). Frontmatter YAML,
// cuerpo con tablas GFM, ids en los títulos (rehype-slug) e índice de los h2–h4.
import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import rehypeSlug from "rehype-slug";
import rehypeShiki from "@shikijs/rehype";

export interface TocItem {
  depth: number;
  id: string;
  title: string;
}

// Lo justo de hast para recorrer el árbol sin depender de sus tipos
interface HNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { id?: unknown };
  children?: HNode[];
}
const text = (n: HNode): string => n.value ?? n.children?.map(text).join("") ?? "";

/** Junta los h2–h4 (ya con id) en `out`; con `ids`, les pone esos, en orden */
const rehypeToc = (out: TocItem[], ids?: string[]) => () => (tree: HNode) => {
  const walk = (n: HNode) => {
    const depth = /^h([2-4])$/.exec(n.tagName ?? "")?.[1];
    if (depth && typeof n.properties?.id === "string") {
      n.properties.id = ids?.[out.length] ?? n.properties.id;
      out.push({ depth: Number(depth), id: n.properties.id as string, title: text(n) });
    } else n.children?.forEach(walk);
  };
  walk(tree);
};

/** MDX con frontmatter → frontmatter (sin validar), índice y el componente del cuerpo. `ids`: las anclas (las del documento en inglés,
 *  para que el mismo enlace sirva en todos los idiomas) */
export async function compileDoc(source: string, ids?: string[]) {
  const toc: TocItem[] = [];
  const mod = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: "frontmatter" }], remarkGfm],
    // Código con color: tema claro en línea y el oscuro en --shiki-dark (docs.css lo cambia con .dark)
    rehypePlugins: [rehypeSlug, rehypeToc(toc, ids), [rehypeShiki, { themes: { light: "github-light", dark: "github-dark" } }]],
  });
  return { frontmatter: mod.frontmatter as unknown, toc, Content: mod.default };
}
