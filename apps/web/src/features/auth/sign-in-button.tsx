"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "./auth-client";

export function SignInButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signIn() {
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.social({ provider: "crater-id", callbackURL: "/" });
    if (error) {
      setBusy(false);
      setError("No se pudo abrir Crater ID. Inténtalo de nuevo.");
    }
  }
  return (
    <>
      <Button size="lg" className="w-full" disabled={busy} onClick={signIn}>
        {busy ? "Abriendo Crater ID…" : "Entrar con Crater ID"}
      </Button>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </>
  );
}
