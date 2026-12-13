"use client";
// Entrar y crear cuenta, como Koma: las dos pasan por Crater ID (contraseña, Google, verificación en dos pasos y
// recuperación viven allá). Si la vuelta falla, Better Auth regresa a /login?error=…
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "./auth-client";
import { safeNext } from "./safe-next";

type Mode = "login" | "signup";
const noop = () => () => {};

const TEXT = {
  title: { login: "Entra a Chess", signup: "Crea tu cuenta" },
  subtitle: { login: "Con tu cuenta de Crater Core.", signup: "Con tu cuenta de Crater Core." },
} as const;

/** next: a dónde volver al terminar (por defecto ?next= o /play); title: reemplaza el título del modo */
export function AuthForm({ mode, next: nextProp, title: titleProp }: { mode: Mode; next?: string; title?: string }) {
  const [busy, setBusy] = useState(false);
  const title = titleProp ?? TEXT.title[mode];
  const subtitle = titleProp ? null : TEXT.subtitle[mode];
  const failed = useSyncExternalStore(noop, () => new URLSearchParams(location.search).has("error"), () => false);

  async function signIn() {
    setBusy(true); // un segundo clic crearía otro state y la vuelta del primero fallaría
    const params = new URLSearchParams(location.search);
    const { error } = await authClient.signIn.social({
      provider: "crater-id",
      callbackURL: safeNext(nextProp ?? params.get("next")),
      errorCallbackURL: "/login",
    });
    if (error) setBusy(false);
  }

  return (
    <div className="w-full max-w-[360px]">
      <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}

      <Button type="button" disabled={busy} className="mt-8 h-11 w-full rounded-xl text-[15px]" onClick={signIn}>
        {busy ? "Abriendo Crater ID…" : "Continuar con Crater ID"}
      </Button>
      {failed && !busy && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          No se pudo entrar. Inténtalo de nuevo.
        </p>
      )}

      <p className="mt-8 text-sm text-muted-foreground">
        {mode === "login" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
        <Link href={mode === "login" ? "/signup" : "/login"} className="font-medium text-foreground hover:underline">
          {mode === "login" ? "Crea una" : "Entra"}
        </Link>
      </p>
    </div>
  );
}
