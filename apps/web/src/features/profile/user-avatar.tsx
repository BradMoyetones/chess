// La foto de alguien con el Avatar de shadcn: la que subió al sitio, si no la de Crater ID, si no su inicial. Redonda,
// como en la propuesta (40 px por defecto); `className` cambia el tamaño y el de la inicial (text-*). `children` va
// dentro del Avatar: ahí se pone el punto de en línea (`OnlineBadge`).
import { cn } from "cn";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function UserAvatar({ person, className, children }: { person: { readonly handle: string; readonly image: string | null }; className?: string; children?: ReactNode }) {
  return (
    <Avatar className={cn("size-10 text-base", className)}>
      {/* Fotos de Google (vía Crater ID) y /media: sin optimizador */}
      {person.image && <AvatarImage src={person.image} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback aria-hidden className="bg-primary text-[1em] font-extrabold text-primary-foreground">
        {person.handle.slice(0, 1).toUpperCase()}
      </AvatarFallback>
      {children}
    </Avatar>
  );
}
