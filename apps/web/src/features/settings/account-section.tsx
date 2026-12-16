"use client";
// Ajustes → Cuenta (Fase 7.9): descargar tus datos (partidas en PGN, lo demás en JSON) y eliminar tu cuenta de Chess,
// que pide escribir tu nombre de usuario. La de Crater ID no se toca.
import { useState, useTransition } from "react";
import { buttonVariants, Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toastAfterReload } from "@/components/ui/sonner";
import { deleteAccount } from "@/features/account/actions";
import { Group, Note, Row, SectionHeader } from "./ui";

export function AccountSection({ handle, games }: { handle: string; games: number }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const gamesText = games === 0 ? "Aún no terminas ninguna partida" : games === 1 ? "La única, en un PGN con relojes, rating y apertura" : `Las ${games}, en un solo PGN con relojes, ratings y aperturas`;

  const remove = () =>
    start(async () => {
      const r = await deleteAccount(confirm);
      if ("error" in r) return setError(r.error);
      toastAfterReload("Eliminaste tu cuenta de Chess");
      window.location.assign("/"); // recarga entera: sin sesión, sin socket
    });

  return (
    <div className="flex max-w-2xl flex-col gap-12">
      <section>
        <SectionHeader title="Tus datos" description="Una copia de todo lo que Chess guarda de ti." />
        <Group>
          <Row title="Tus partidas" description={gamesText}>
            <a href="/me/export/games.pgn" download className={buttonVariants({ variant: "outline" })}>Descargar PGN</a>
          </Row>
          <Row title="Todo lo demás" description="Perfil, ajustes, ratings, puzzles, amigos, avisos y tus mensajes, en un JSON">
            <a href="/me/export/data.json" download className={buttonVariants({ variant: "outline" })}>Descargar JSON</a>
          </Row>
        </Group>
      </section>

      <section>
        <SectionHeader tone="danger" title="Zona de peligro" description="Tu cuenta de Crater ID no se toca: sigues entrando a los demás productos." />
        <Group tone="danger">
          <Row title="Eliminar tu cuenta de Chess" description="Borra tu perfil y todo lo de arriba. Las partidas quedan para tus rivales, como «Cuenta eliminada».">
            <Button variant="destructive" onClick={() => (setConfirm(""), setError(null), setOpen(true))}>Eliminar cuenta…</Button>
          </Row>
        </Group>
      </section>

      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="gap-4 sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>¿Eliminar tu cuenta de Chess?</DialogTitle>
            <DialogDescription>
              No se puede deshacer. ¿Aún no descargas tus datos?{" "}
              <button type="button" className="text-foreground underline underline-offset-4" onClick={() => setOpen(false)}>Descárgalos antes</button>.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="mb-1 font-semibold">Se borra</p>
              <p className="text-muted-foreground">Perfil, foto, ratings, puzzles, amigos, bloqueos, avisos y tus mensajes</p>
            </div>
            <div>
              <p className="mb-1 font-semibold">Se queda</p>
              <p className="text-muted-foreground">{games === 1 ? "Tu partida" : `Tus ${games} partidas`}, sin tu nombre, y tu cuenta de Crater ID</p>
            </div>
          </div>
          <form onSubmit={(e) => (e.preventDefault(), confirm === handle && remove())}>
            <label htmlFor="delete-confirm" className="mb-1.5 block text-sm font-semibold">Escribe {handle} para confirmar</label>
            <Input id="delete-confirm" value={confirm} autoComplete="off" spellCheck={false} onChange={(e) => (setConfirm(e.target.value), setError(null))} />
            {error && <Note tone="error">{error}</Note>}
            <DialogFooter className="mt-4">
              <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" variant="destructive" disabled={confirm !== handle || pending}>Eliminar para siempre</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
