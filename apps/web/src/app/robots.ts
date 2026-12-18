import type { MetadataRoute } from "next";
import { NOINDEX_PATHS, site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...NOINDEX_PATHS] },
    sitemap: new URL("/sitemap.xml", site.url).href,
    host: site.url,
  };
}
