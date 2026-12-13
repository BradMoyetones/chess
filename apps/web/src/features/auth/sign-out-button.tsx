"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "./auth-client";

/** `label`: con su texto. Cierra la sesión y vuelve a pintar la página actual (la cabecera vuelve a Entrar / Crear cuenta) */
export function SignOutButton({ className, label }: { className?: string; label?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Cerrar sesión"
      title="Cerrar sesión"
      onClick={async () => {
        await authClient.signOut();
        router.refresh();
      }}
      className={className}
    >
      {label && "Cerrar sesión"}
      <LogOut className="size-[18px]" aria-hidden />
    </button>
  );
}
