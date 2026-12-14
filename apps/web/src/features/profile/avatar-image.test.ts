import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptableAvatar, imageInfo } from "./avatar-image.ts";

const bytes = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Cabecera mínima de un WebP VP8X (lo que escribe canvas.toBlob en Chrome con alfa) de w×h */
function vp8x(w: number, h: number) {
  const b = new Uint8Array(40);
  b.set(bytes("RIFF"), 0);
  b.set(bytes("WEBPVP8X"), 8);
  const put24 = (i: number, v: number) => b.set([v & 255, (v >> 8) & 255, (v >> 16) & 255], i);
  put24(24, w - 1);
  put24(27, h - 1);
  return b;
}

/** Firma e IHDR de un PNG de w×h */
function png(w: number, h: number) {
  const b = new Uint8Array(40);
  b.set([0x89, ...bytes("PNG\r\n\x1a\n"), 0, 0, 0, 13, ...bytes("IHDR")], 0);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
}

test("imageInfo reconoce WebP y PNG por sus bytes y rechaza lo demás", () => {
  assert.deepEqual(imageInfo(vp8x(256, 256)), { type: "image/webp", width: 256, height: 256 });
  assert.deepEqual(imageInfo(png(256, 200)), { type: "image/png", width: 256, height: 200 });
  assert.equal(imageInfo(new TextEncoder().encode("<svg onload=alert(1)></svg>".padEnd(40))), null);
});

test("acceptableAvatar: pequeño en bytes y en lado", () => {
  assert.equal(acceptableAvatar(vp8x(256, 256)), "image/webp");
  assert.equal(acceptableAvatar(png(256, 256)), "image/png");
  assert.equal(acceptableAvatar(vp8x(10000, 10000)), null);
  assert.equal(acceptableAvatar(png(4000, 10)), null);
  const big = new Uint8Array(300 * 1024);
  big.set(vp8x(256, 256));
  assert.equal(acceptableAvatar(big), null);
});
