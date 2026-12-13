// Los lanzamientos, ya compilados (caché de React por petición)
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { mdxComponents } from "@/features/docs/mdx-components";
import { byVersionDesc, compileEntry, VERSION, type EntryMeta } from "./entry.ts";

const DIR = () => path.join(process.cwd(), "src/content/changelog");

/** Las versiones publicadas, de la más nueva a la más vieja */
export const listVersions = cache(async (): Promise<string[]> =>
  (await readdir(DIR())).map((f) => f.replace(/\.mdx$/, "")).filter((v) => VERSION.test(v)).sort(byVersionDesc),
);

export const getEntry = cache(async (version: string) => {
  const { meta, toc, Content } = await compileEntry(await readFile(path.join(DIR(), `${version}.mdx`), "utf8"), version);
  return { meta, toc, body: <Content components={mdxComponents} /> };
});

export const listEntries = cache(async (): Promise<EntryMeta[]> => Promise.all((await listVersions()).map(async (v) => (await getEntry(v)).meta)));
