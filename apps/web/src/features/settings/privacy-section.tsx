"use client";
// Ajustes → Privacidad: si tu nombre de Crater ID se ve en tu perfil, quién te puede retar y a quién bloqueaste (con
// desbloquear). Quién te escribe en partida llega con el chat (Fase 7.5).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { SettingsFields } from "@/features/preferences/fields";
import { saveProfile } from "@/features/profile/actions";
import { Flag } from "@/features/profile/flag";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { setBlock } from "@/features/social/actions";
import { Group, Note, Row, SectionHeader, Switch } from "./ui";

export function PrivacySection({ name, showName, blocked }: { name: string; showName: boolean; blocked: readonly PersonCard[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [show, setShow] = useState(showName);
  const [error, setError] = useState<string | null>(null);

  const toggle = (v: boolean) => {
    setShow(v);
    start(async () => {
      const r = await saveProfile({ showName: v });
      if (!r.ok) (setShow(!v), setError(r.error));
      else (setError(null), router.refresh());
    });
  };

  return (
    <div className="flex max-w-2xl flex-col gap-12">
      <section>
        <SectionHeader title="Tu nombre" description="El de tu cuenta de Crater ID, debajo de tu nombre de usuario." />
        <Group>
          <Row title="Mostrar mi nombre en el perfil" description={show ? `Se ve «${name}».` : "Solo se ve tu nombre de usuario."}>
            <Switch checked={show} onChange={toggle} label="Mostrar mi nombre en el perfil" disabled={pending} />
          </Row>
        </Group>
        {error && <Note tone="error">{error}</Note>}
      </section>

      <section>
        <SectionHeader title="Retos y chat" description="Quién puede mandarte un reto directo y quién te escribe durante una partida." />
        <SettingsFields tab="privacy" />
      </section>

      <section>
        <SectionHeader title="Bloqueados" description="No te emparejan con ellos, no pueden retarte y dejan de seguirte." />
        {blocked.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bloqueaste a nadie.</p>
        ) : (
          <Group>
            {blocked.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-4">
                <UserAvatar person={p} className="size-9 text-sm" />
                <Link href={`/u/${encodeURIComponent(p.handle)}`} className="flex min-w-0 flex-1 items-center gap-2 font-medium hover:underline">
                  <span className="truncate">{p.handle}</span>
                  <Flag country={p.country} />
                </Link>
                <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => (await setBlock(p.id, false, p.handle), router.refresh()))}>
                  Desbloquear
                </Button>
              </div>
            ))}
          </Group>
        )}
      </section>
    </div>
  );
}
