"use client";
// Chequeo en vivo de un handle contra la base (/api/handles), 300 ms después de la última tecla. Lo usan /signup y
// Ajustes → Perfil. `skip`: el handle que ya es tuyo (con otras mayúsculas también: es el mismo).
import { useEffect, useState } from "react";
import { handleProblem, sameHandle, type HandleProblem } from "./handles";

export type HandleStatus = "idle" | "checking" | "free" | "taken" | HandleProblem;

export function useHandleCheck(handle: string, skip?: string): HandleStatus {
  const [checked, setChecked] = useState<{ handle: string; status: HandleStatus } | null>(null);
  const local = handleProblem(handle);

  useEffect(() => {
    if (!handle || handleProblem(handle) || (skip && sameHandle(handle, skip))) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/handles/${handle}`, { signal: ctrl.signal });
        const body = (await res.json()) as { available?: boolean; problem?: HandleProblem };
        setChecked({ handle, status: body.problem ?? (body.available ? "free" : "taken") });
      } catch {
        // abortado o sin red: sigue en "checking" hasta la próxima tecla
      }
    }, 300);
    return () => (clearTimeout(t), ctrl.abort());
  }, [handle, skip]);

  if (!handle || (skip && sameHandle(handle, skip))) return "idle";
  return local ?? (checked?.handle === handle ? checked.status : "checking");
}
