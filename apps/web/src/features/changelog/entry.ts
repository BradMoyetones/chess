// Un lanzamiento del framework: src/content/changelog/<versión>.mdx (semver, como en npm). Mismo esquema que las
// novedades de Koma, más la fecha (aquí la versión no es el día).
// YAML: lo que pinta el listado (título, resumen, fecha, icono, etiquetas, destacados y cambios por tipo). MDX: la historia.
// Puro, para probarlo con node --test; un campo que falte o sobre rompe el build, no la página.
import { compileDoc } from "../docs/compile.ts";

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});

export const VERSION = /^\d+\.\d+\.\d+$/;
export const CHANGE_KINDS = ["new", "improved", "fixed", "security"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export const TAGS = ["core", "board", "react", "engine", "site"] as const;
export type Tag = (typeof TAGS)[number];
export const ICONS = [
  "chart", "cards", "check", "command", "cursor", "door", "feather", "globe", "heart", "image", "import", "languages", "link", "lock", "map",
  "moon", "music", "settings", "share", "sparkles", "type", "user", "video", "zap",
] as const;
export type IconName = (typeof ICONS)[number];

export interface Highlight {
  icon: IconName;
  title: string;
  text: string;
  /** ancla de su apartado en la entrada */
  to?: string;
}

export interface EntryMeta {
  version: string;
  date: string;
  title: string;
  description: string;
  icon: IconName;
  /** color del icono y del fondo de la portada */
  tint: string;
  tags: Tag[];
  highlights: Highlight[];
  changes: { kind: ChangeKind; items: string[] }[];
}

const KEYS = ["title", "description", "date", "icon", "tint", "tags", "highlights", "changes"];

export function parseEntry(fm: unknown, version: string): EntryMeta {
  const fail = (why: string): never => {
    throw new Error(`changelog/${version}.mdx: ${why}`);
  };
  const text = (o: Json, k: string): string => (typeof o[k] === "string" && o[k] ? (o[k] as string) : fail(`falta "${k}"`));
  const oneOf = <T extends string>(all: readonly T[], v: unknown, k: string): T =>
    (all as readonly unknown[]).includes(v) ? (v as T) : fail(`"${k}" no puede ser ${JSON.stringify(v)}`);
  const list = (v: unknown, k: string): unknown[] => (Array.isArray(v) && v.length ? v : fail(`"${k}" va como lista con algo`));
  if (!VERSION.test(version)) fail("el nombre del archivo va como versión semver (4.0.0)");
  const m = obj(fm);
  const extra = Object.keys(m).find((k) => !KEYS.includes(k));
  if (extra) fail(`"${extra}" no existe`);
  // YAML lee 2026-12-13 como fecha; se guarda como texto AAAA-MM-DD
  const date = m.date instanceof Date ? m.date.toISOString().slice(0, 10) : text(m, "date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('"date" va como AAAA-MM-DD');
  const tint = text(m, "tint");
  if (!/^#[0-9a-f]{6}$/.test(tint)) fail('"tint" va como #rrggbb');
  const changes = obj(m.changes);
  return {
    version,
    date,
    title: text(m, "title"),
    description: text(m, "description"),
    icon: oneOf(ICONS, m.icon, "icon"),
    tint,
    tags: list(m.tags, "tags").map((t) => oneOf(TAGS, t, "tags")),
    highlights: list(m.highlights, "highlights").map((raw) => {
      const h = obj(raw);
      return { icon: oneOf(ICONS, h.icon, "highlights.icon"), title: text(h, "title"), text: text(h, "text"), ...(h.to !== undefined && { to: text(h, "to") }) };
    }),
    // Siempre en el mismo orden, sea cual sea el del archivo
    changes: CHANGE_KINDS.filter((k) => Object.keys(changes).map((x) => oneOf(CHANGE_KINDS, x, "changes")).includes(k)).map((kind) => ({
      kind,
      items: list(changes[kind], `changes.${kind}`).map((s) => (typeof s === "string" ? s : fail(`"changes.${kind}" solo lleva textos`))),
    })),
  };
}

export async function compileEntry(source: string, version: string) {
  const { frontmatter, ...doc } = await compileDoc(source);
  const meta = parseEntry(frontmatter, version);
  for (const { to } of meta.highlights)
    if (to && !doc.toc.some((t) => t.id === to)) throw new Error(`changelog/${version}.mdx: no hay un título #${to}`);
  return { ...doc, meta };
}

/** Orden de versiones: la más nueva primero */
export const byVersionDesc = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return y![0]! - x![0]! || y![1]! - x![1]! || y![2]! - x![2]!;
};
