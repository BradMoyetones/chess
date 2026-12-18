"use client";
// «Tienes una partida en juego»: en cualquier página menos la de esa partida, para volver tras salir sin querer. Nadie
// juega dos a la vez; mientras dure, el asiento te espera hasta el tiempo de abandono. En escritorio va en la barra
// lateral (no le quita alto al tablero); en teléfono y tableta, como franja bajo la cabecera.
import { Swords } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

export function ActiveGameBar({ id, place }: { id: string; place: "sidebar" | "strip" }) {
  if (usePathname() === `/game/${id}`) return null;
  if (place === "sidebar")
    return (
      <SidebarMenuItem>
        <SidebarMenuButton render={<Link href={`/game/${id}`} />} tooltip="Volver a la partida" className="bg-primary font-semibold text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground">
          <Swords aria-hidden />
          <span aria-label="Volver a la partida en juego">Partida en juego</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  return (
    <div role="status" className="flex h-11 shrink-0 items-center gap-2.5 bg-primary px-4 text-sm font-semibold text-primary-foreground lg:hidden">
      <Swords className="size-4" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        <span className="sm:hidden">Partida en juego</span>
        <span className="max-sm:hidden">Tienes una partida en juego</span>
      </span>
      <Link href={`/game/${id}`} className="rounded-lg bg-primary-foreground px-3 py-1.5 text-primary transition hover:bg-primary-foreground/90">
        Volver a la partida
      </Link>
    </div>
  );
}
