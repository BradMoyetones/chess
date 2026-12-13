import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";
import { SignedInRedirect } from "@/features/auth/signed-in-redirect";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <>
      <Suspense><SignedInRedirect needsProfile={false} /></Suspense>
      <AuthForm mode="login" />
    </>
  );
}
