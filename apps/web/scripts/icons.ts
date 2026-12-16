// Todos los iconos de Chess desde un solo dibujo (src/features/seo/logo.ts), como en Koma: `pnpm icons`.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { INK, logoMark } from "../src/features/seo/logo.ts";

/** `round`: radio de la esquina; `scale`: cuánto ocupa el tablero (el 100 % es el logo; las recortables piden menos) */
function svg({ round = 0, scale = 1, bg = INK, fg = "#fff", css = "" } = {}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${css}<rect class="b" width="1024" height="1024" rx="${round}" fill="${bg}"/><g class="c" transform="translate(512 512) scale(${scale}) translate(-512 -512)" fill="${fg}">${logoMark("inherit")}</g></svg>`;
}
const png = (source: string, size: number) => sharp(Buffer.from(source), { density: 72 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

const rounded = svg({ round: 220 });
mkdirSync("public/icons", { recursive: true });
// En una barra de pestañas oscura, al revés: si no, el cuadro negro se pierde
writeFileSync("src/app/icon.svg", svg({ round: 220, css: `<style>@media (prefers-color-scheme:dark){.b{fill:#fff}.c{fill:${INK}}}</style>` }));
writeFileSync("src/app/apple-icon.png", await png(svg({ scale: 0.92 }), 180)); // iOS redondea y no admite transparencia
for (const size of [192, 512]) {
  writeFileSync(`public/icons/icon-${size}.png`, await png(rounded, size));
  // Android recorta: lo importante, dentro del círculo del 80 %
  writeFileSync(`public/icons/maskable-${size}.png`, await png(svg({ scale: 0.8 }), size));
}
writeFileSync("public/icons/monochrome-512.png", await png(svg({ scale: 0.8, bg: "none" }), 512)); // iconos con el color del tema

// favicon.ico: PNG de 16, 32 y 48 dentro del contenedor ICO
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(rounded, s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
images.forEach((image, i) => {
  const entry = 6 + 16 * i;
  head[entry] = head[entry + 1] = sizes[i]!;
  head.writeUInt16LE(1, entry + 4);
  head.writeUInt16LE(32, entry + 6);
  head.writeUInt32LE(image.length, entry + 8);
  head.writeUInt32LE(offset, entry + 12);
  offset += image.length;
});
writeFileSync("src/app/favicon.ico", Buffer.concat([head, ...images]));
