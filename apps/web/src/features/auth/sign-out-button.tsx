"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "./auth-client";

/** `label`: con su texto (`labelClassName` lo oculta donde haga falta). Cierra la sesión y vuelve a pintar la página actual (la cabecera vuelve a Entrar / Crear cuenta) */
export function SignOutButton({ className, label, labelClassName }: { className?: string; label?: boolean; labelClassName?: string }) {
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
      {label && <span className={labelClassName}>Cerrar sesión</span>}
      <LogOut className="size-[18px]" aria-hidden />
    </button>
  );
}
