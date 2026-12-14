"use client";
// Retar a alguien (desde su perfil o desde Amigos): ritmo, color y si cuenta para el rating, como «Jugar con un
// amigo» pero sin enlace: le llega como aviso y quien reta espera en /game/[id] hasta que acepte o rechace.
import { categoryOf, TIME_CONTROLS } from "@chess/contracts";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { Choice, Note, Switch } from "@/features/settings/ui";
import { createChallenge } from "./actions";
import { CATEGORY, TimeControlPicker } from "./time-control-picker";

const SIDES = { white: "Blancas", random: "Al azar", black: "Negras" } as const;

/** `trigger`: el botón que abre el diálogo (Retar del perfil, de una fila de amigos…) */
export function ChallengeDialog({ person, trigger }: { person: PersonCard; trigger: ReactElement }) {
  const router = useRouter();
  const [tc, setTc] = useState(4); // 10 min, el de por defecto de chess.com
  const [side, setSide] = useState<keyof typeof SIDES>("random");
  const [rated, setRated] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const r = await createChallenge({ ...TIME_CONTROLS[tc]!, color: side, rated, to: person.id });
      if ("error" in r) setProblem(r.error);
      else router.push(`/game/${r.id}`);
    });
  return (
    <Dialog onOpenChange={(o) => o && setProblem(null)}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader className="flex-row items-center gap-3">
          <UserAvatar person={person} className="size-10 text-base" />
          <div className="min-w-0">
            <DialogTitle className="truncate">Retar a {person.handle}</DialogTitle>
            <DialogDescription>Le llega como aviso; la partida empieza cuando acepte.</DialogDescription>
          </div>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Ritmo</p>
            <TimeControlPicker value={tc} onChange={setTc} />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Juegas con</p>
            <Choice value={side} options={SIDES} label="Juegas con" onChange={setSide} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Con rating</p>
              <p className="text-sm text-muted-foreground">Cuenta para el rating de {CATEGORY[categoryOf(TIME_CONTROLS[tc]!)].toLowerCase()}.</p>
            </div>
            <Switch checked={rated} onChange={setRated} label="Con rating" />
          </div>
          {problem && <Note tone="error">{problem}</Note>}
        </div>
        <DialogFooter>
          <Button size="lg" disabled={pending} onClick={send}>Enviar reto</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
