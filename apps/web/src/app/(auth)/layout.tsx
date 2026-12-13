import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/config/site";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col px-4 py-6 sm:px-8">
      <Link href="/" className="self-start text-lg font-extrabold tracking-tight">
        {site.name}
      </Link>
      <div className="flex flex-1 items-center justify-center py-10">{children}</div>
    </main>
  );
}
