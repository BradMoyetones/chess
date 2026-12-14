// La foto de alguien: la que subió al sitio, si no la de Crater ID, si no su inicial. Cuadrada con esquinas suaves, como
// las barras de jugador (40 px por defecto); `className` cambia el tamaño, el radio y el de la inicial (text-*).
import { cn } from "cn";

export function UserAvatar({ person, className }: { person: { readonly handle: string; readonly image: string | null }; className?: string }) {
  const base = cn("size-10 shrink-0 rounded-[10px]", className);
  if (person.image)
    // eslint-disable-next-line @next/next/no-img-element -- fotos de Google (vía Crater ID) y /media: sin optimizador
    return <img src={person.image} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" className={cn(base, "bg-muted object-cover")} />;
  return (
    <span aria-hidden className={cn("text-base", base, "grid place-items-center bg-primary font-extrabold text-primary-foreground")}>
      {person.handle.slice(0, 1).toUpperCase()}
    </span>
  );
}
