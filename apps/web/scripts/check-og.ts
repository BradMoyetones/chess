// Recorre el sitemap y revisa cada página como la vería quien comparte el enlace: título, descripción (50–160),
// canonical y og:image, que debe responder 200, image/png y 1200×630. `pnpm check:og [url]` (por defecto, el local).
export {}; // módulo: permite el await de primer nivel
const base = process.argv[2] ?? "http://localhost:3100";
const problems: string[] = [];

const meta = (html: string, key: string) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)="${key}"[^>]+content="([^"]*)"`))?.[1] ?? html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${key}"`))?.[1];
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** Una URL del dominio público, contra `base` */
const local = (url: string) => {
  const u = new URL(decode(url));
  return new URL(u.pathname + u.search, base).href;
};

async function checkImage(url: string, page: string) {
  const res = await fetch(url);
  const bytes = new Uint8Array(await res.arrayBuffer());
  // Ancho y alto del PNG: bytes 16–23 del encabezado IHDR
  const view = new DataView(bytes.buffer);
  const [w, h] = bytes.length > 24 ? [view.getUint32(16), view.getUint32(20)] : [0, 0];
  if (res.status !== 200 || res.headers.get("content-type") !== "image/png" || w !== 1200 || h !== 630)
    problems.push(`${page}: og:image ${url} → ${res.status} ${res.headers.get("content-type")} ${w}×${h}`);
}

const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => local(m[1]!));
for (const url of pages) {
  const res = await fetch(url);
  if (res.status !== 200) {
    problems.push(`${url}: ${res.status}`);
    continue;
  }
  const html = await res.text();
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = meta(html, "description");
  const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/)?.[1];
  const image = meta(html, "og:image");
  if (!title) problems.push(`${url}: sin <title>`);
  if (!description || description.length < 50 || description.length > 160) problems.push(`${url}: descripción de ${description?.length ?? 0} caracteres`);
  if (!canonical) problems.push(`${url}: sin canonical`);
  if (!meta(html, "twitter:card")) problems.push(`${url}: sin twitter:card`);
  if (!image) problems.push(`${url}: sin og:image`);
  else await checkImage(local(image), url);
}
console.log(`${pages.length} páginas revisadas`);
for (const p of problems) console.log(`✗ ${p}`);
process.exit(problems.length ? 1 : 0);
