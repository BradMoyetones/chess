import assert from "node:assert/strict";
import { test } from "node:test";
import { docJsonLd, pageMetadata, positionImage, profileJsonLd, toJsonLd } from "./metadata.ts";
import { PAGES } from "./pages.ts";

test("cada página fija tiene título y una descripción de 50 a 160 caracteres", () => {
  for (const [key, page] of Object.entries(PAGES)) {
    assert.ok(page.title, key);
    assert.ok(page.description.length >= 50 && page.description.length <= 160, `${key}: ${page.description.length}`);
    assert.ok(page.path.startsWith("/"), key);
  }
});

test("pageMetadata: canonical, openGraph completo, twitter y noindex", () => {
  const m = pageMetadata({ ...PAGES.play });
  assert.equal(m.alternates?.canonical, "/play");
  assert.deepEqual([m.openGraph?.url, m.openGraph?.title, m.openGraph?.siteName], ["/play", "Jugar", "Chess"]);
  assert.equal((m.twitter as { card?: string }).card, "summary_large_image");
  assert.equal(m.robots, undefined);
  assert.deepEqual(pageMetadata({ path: "/game/abcd1234", title: "a vs b · 1-0", description: "x", noindex: true }).robots, { index: false, follow: false });
  // Una imagen dada (posición suelta) va en openGraph y en twitter
  const withImage = pageMetadata({ ...PAGES.analysis, image: positionImage("analysis", "8/8/8/8/8/8/8/K6k w - - 0 1") });
  assert.match(String((withImage.openGraph?.images as { url: string }[])[0]!.url), /^\/og\/position\?page=analysis&fen=8%2F8/);
  assert.equal(positionImage("editor"), "/og/position?page=editor");
});

test("JSON-LD: el perfil con su Person, las migas de la documentación y '<' escapado", () => {
  const p = profileJsonLd({ handle: "camila_r", name: null, image: "/media/avatar/u1?v=1", bio: "", since: new Date("2026-12-01T00:00:00Z") });
  assert.equal(p.mainEntity.name, "camila_r");
  assert.match(String(p.mainEntity.image), /^https?:\/\/[^/]+\/media\/avatar\/u1/);
  assert.equal("description" in p.mainEntity, false);
  const crumbs = docJsonLd({ path: "/docs/board", title: "Tablero", description: "d", section: { path: "/docs", title: "Documentación" } })["@graph"][2] as { itemListElement: { name: string }[] };
  assert.deepEqual(crumbs.itemListElement.map((c) => c.name), ["Chess", "Documentación", "Tablero"]);
  assert.equal(toJsonLd({ bio: "</script><b>" }).includes("</script>"), false);
});
