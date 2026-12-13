import type { Metadata } from "next";
import { Suspense } from "react";
import { SignedInRedirect } from "@/features/auth/signed-in-redirect";
import { SignupFlow, SignupFlowFromUrl } from "@/features/auth/signup-flow";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function Page() {
  // El HTML estático ya trae el formulario; ?taken= (volver tras perder la carrera) se lee en el navegador
  return (
    <>
      <Suspense><SignedInRedirect needsProfile /></Suspense>
      <Suspense fallback={<SignupFlow />}>
        <SignupFlowFromUrl />
      </Suspense>
    </>
  );
}
