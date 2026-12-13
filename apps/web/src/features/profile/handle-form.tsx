"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chooseHandle } from "./actions";

export function HandleForm() {
  const [state, action, pending] = useActionState(chooseHandle, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="handle" className="text-sm font-medium">Tu handle</label>
      <Input id="handle" name="handle" required minLength={3} maxLength={20} autoComplete="username" autoFocus aria-describedby="handle-help" aria-invalid={state ? true : undefined} />
      <p id="handle-help" className="text-sm text-muted-foreground" role={state ? "alert" : undefined}>
        {state?.message ?? "Es tu nombre público en las partidas. De 3 a 20 caracteres: letras, números, guion y guion bajo."}
      </p>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Guardando…" : "Continuar"}</Button>
    </form>
  );
}
