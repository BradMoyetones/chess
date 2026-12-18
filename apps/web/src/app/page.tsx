import { site } from "@/config/site";
import { Landing } from "@/features/landing/landing";
import { JsonLd } from "@/features/seo/json-ld";
import { pageMetadata, siteJsonLd } from "@/features/seo/metadata";
import { PAGES } from "@/features/seo/pages";

export const metadata = pageMetadata({ ...PAGES.home, title: `${site.name} · ${PAGES.home.title}`, absoluteTitle: true });

export default function Home() {
  return (
    <>
      <JsonLd data={siteJsonLd()} />
      <Landing />
    </>
  );
}
