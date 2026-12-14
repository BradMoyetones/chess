// Frontera de confianza de la foto subida: el navegador la recorta a 256 px (WebP; PNG donde el navegador no codifica
// WebP, como Safari viejo), pero el servidor no le cree. Acepta solo esos dos formatos, reconocidos por sus bytes, de
// hasta MAX_BYTES y con el lado mayor hasta MAX_SIDE (así nadie sube algo pequeño en bytes y enorme al decodificarse
// en el navegador de los demás).
export const MAX_BYTES = 200 * 1024;
export const MAX_SIDE = 512;
/** Largo de la bio (vive aquí con los demás límites del perfil: actions.ts es "use server" y no exporta constantes) */
export const BIO_MAX = 160;

type Info = { type: "image/webp" | "image/png"; width: number; height: number };

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const u16 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);
const u24 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);
const be32 = (b: Uint8Array, i: number) => ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;

/** Formato y tamaño de un WebP (VP8, VP8L o VP8X) o un PNG; null si no es ninguno */
export function imageInfo(b: Uint8Array): Info | null {
  if (b.length < 30) return null;
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && ascii(b, 12, 16) === "IHDR") return { type: "image/png", width: be32(b, 16), height: be32(b, 20) };
  if (ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 12) !== "WEBP") return null;
  const chunk = ascii(b, 12, 16);
  const webp = (width: number, height: number): Info => ({ type: "image/webp", width, height });
  if (chunk === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) return webp(u16(b, 26) & 0x3fff, u16(b, 28) & 0x3fff);
  if (chunk === "VP8L" && b[20] === 0x2f) {
    const bits = (b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24)) >>> 0;
    return webp((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
  }
  if (chunk === "VP8X") return webp(u24(b, 24) + 1, u24(b, 27) + 1);
  return null;
}

/** El content-type con el que se guarda y se sirve, o null si no se acepta */
export function acceptableAvatar(b: Uint8Array): Info["type"] | null {
  if (b.length > MAX_BYTES) return null;
  const info = imageInfo(b);
  return info && info.width > 0 && info.height > 0 && info.width <= MAX_SIDE && info.height <= MAX_SIDE ? info.type : null;
}
