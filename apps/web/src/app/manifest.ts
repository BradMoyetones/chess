import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// Instalar Chess (PWA), como Koma. Los iconos salen de scripts/icons.ts.
// shortcut: sin service worker (los navegadores ya no lo piden para instalar); agregarlo si Chess juega sin conexión.
export default function manifest(): MetadataRoute.Manifest {
  const icon = (name: string, size: number, purpose?: "maskable" | "monochrome") =>
    ({ src: `/icons/${name}-${size}.png`, sizes: `${size}x${size}`, type: "image/png", ...(purpose && { purpose }) }) as const;
  return {
    id: "/",
    name: site.name,
    short_name: site.name,
    description: site.description,
    lang: "es",
    dir: "ltr",
    start_url: "/play",
    scope: "/",
    display: "standalone",
    background_color: site.themeColor,
    theme_color: site.themeColor,
    categories: ["games", "entertainment", "education"],
    icons: [
      icon("icon", 192), icon("icon", 512),
      icon("maskable", 192, "maskable"), icon("maskable", 512, "maskable"),
      icon("monochrome", 512, "monochrome"),
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "Jugar", url: "/play", icons: [icon("icon", 192)] },
      { name: "Puzzles", url: "/puzzles", icons: [icon("icon", 192)] },
      { name: "Análisis", url: "/analysis", icons: [icon("icon", 192)] },
    ],
  };
}
