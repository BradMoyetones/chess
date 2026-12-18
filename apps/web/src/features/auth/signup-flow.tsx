"use client";
// Registro en dos pasos, como Koma: 1) elige tu nombre público, con chequeo en vivo; 2) crea tu cuenta en Crater ID.
// El handle viaja a /welcome, que lo reclama al volver.
import { Check, LoaderCircle, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HANDLE_TEXT, sanitizeHandle } from "@/features/handles/handles";
import { useHandleCheck, type HandleStatus } from "@/features/handles/use-handle-check";
import Link from "next/link";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";

type Status = HandleStatus;

export function SignupFlowFromUrl() {
  const params = useSearchParams();
  const taken = params.get("taken") ?? undefined;
  return <SignupFlow key={taken} taken={taken} />;
}

export function SignupFlow({ taken }: { taken?: string }) {
  const [handle, setHandle] = useState(sanitizeHandle(taken ?? ""));
  const [step, setStep] = useState<1 | 2>(1);
  const session = authClient.useSession();
  const router = useRouter();
  const status: Status = useHandleCheck(handle); // en vivo contra la base, 300 ms después de la última tecla

  const welcome = `/welcome?handle=${handle}`;

  function claim(e: React.FormEvent) {
    e.preventDefault();
    if (status !== "free") return;
    // Con sesión (entró por /login sin página) no hace falta crear cuenta; el invitado sí la crea
    if (session.data && !session.data.user.isAnonymous) router.push(welcome);
    else setStep(2);
  }

  if (step === 2)
    return (
      <div className="w-full max-w-[360px]">
        <p className="mb-6 flex items-center justify-between gap-3 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
          <span className="truncate font-semibold">{handle}</span>
          <button type="button" onClick={() => setStep(1)} className="shrink-0 text-muted-foreground hover:text-foreground">
            Cambiar
          </button>
        </p>
        <AuthForm mode="signup" next={welcome} title="Crea tu cuenta" />
      </div>
    );

  const message =
    taken && handle === sanitizeHandle(taken) && status === "taken"
      ? HANDLE_TEXT.takenMeanwhile
      : status === "taken" || status === "reserved" || status === "invalid" ? HANDLE_TEXT[status] : undefined;

  return (
    <div className="w-full max-w-[420px]">
      <h1 className="text-[32px] leading-tight font-extrabold tracking-tight sm:text-[40px]">Elige tu nombre</h1>
      <p className="mt-2 text-muted-foreground">Es como te verán en las partidas, los puzzles y la clasificación.</p>

      <form onSubmit={claim} className="mt-10 flex flex-col gap-3">
        <label
          htmlFor="handle"
          className="flex h-13 items-center rounded-xl border border-input bg-background px-3.5 text-[15px] transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-invalid:border-destructive"
          aria-invalid={!!message}
        >
          <input
            id="handle"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="tu-nombre"
            value={handle}
            onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
            aria-describedby="handle-status"
            className="min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground/60"
          />
          <StatusIcon status={status} />
        </label>
        <p id="handle-status" role="status" className={`min-h-5 text-sm ${message ? "text-destructive" : "text-muted-foreground"}`}>
          {message ?? (status === "free" ? HANDLE_TEXT.free : status === "short" ? HANDLE_TEXT.short : "")}
        </p>
        <Button type="submit" disabled={status !== "free"} className="h-12 w-full rounded-xl text-[15px]">
          Continuar
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Entra
        </Link>
      </p>
    </div>
  );
}

function StatusIcon({ status }: { status: Status }) {
  if (status === "checking") return <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-muted-foreground" />;
  if (status === "free")
    return (
      <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  if (status === "taken" || status === "reserved" || status === "invalid")
    return <X aria-hidden className="size-5 shrink-0 text-destructive" />;
  return null;
}
