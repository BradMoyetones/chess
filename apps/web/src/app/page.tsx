import type { Metadata } from "next";
import { site } from "@/config/site";
import { Landing } from "@/features/landing/landing";

export const metadata: Metadata = { title: { absolute: `${site.name} · Juega, entrena y analiza` }, description: site.description };

export default function Home() {
  return <Landing />;
}
