// Una barra de jugador sobre o bajo el tablero (40 px, como en chess.com): avatar, nombre, rating y las piezas que
// lleva de ventaja con sus puntos. `active`: le toca mover.
import type { Color, Material } from "@chess-fw/core";
import type { ReactNode } from "react";
import { Flag } from "@/features/profile/flag";
import { UserAvatar } from "@/features/profile/user-avatar";
import { pieceSrc } from "@/features/themes/catalog";
import { captured } from "./captured";
import { Badge } from "@/components/ui/badge";

export function PlayerBar({ name, guest, country, rating, avatar, color, material, pieceSet, active, detail, clock }: {
  name: string;
  /** Un invitado (7.11): la etiqueta «Invitado» junto al nombre */
  guest?: boolean;
  /** La bandera junto al nombre (las personas; los bots no tienen) */
  country?: string | null;
  rating?: number | string;
  avatar: ReactNode;
  color: Color;
  material?: Material;
  pieceSet: string;
  active?: boolean;
  /** Texto a la derecha (p. ej. «Pensando…») */
  detail?: string;
  /** El reloj de una partida con tiempo, a la derecha como en chess.com (va en lugar de `detail`) */
  clock?: ReactNode;
}) {
  const up = material ? captured(material, color) : null;
  const theirs = color === "white" ? "b" : "w";
  return (
    <div className="flex h-10 items-center gap-2.5">
      {avatar}
      <div className="flex min-w-0 flex-col justify-center">
        <p className="flex items-baseline gap-1.5 truncate text-sm leading-tight font-semibold">
          {/* A 360 con el reloj al lado: se acorta el nombre, nunca la etiqueta ni el rating */}
          <span className="min-w-0 truncate">{name}</span>
          {guest && <Badge variant="secondary" className="shrink-0 self-center">Invitado</Badge>}
          <Flag country={country} className="shrink-0 self-center" />
          {rating !== undefined && <span className="shrink-0 font-normal text-muted-foreground">({rating})</span>}
        </p>
        {up && (up.roles.length > 0 || up.points > 0) && (
          <p className="flex h-4 items-center">
            {up.roles.map((role, i) => (
              <img key={i} src={pieceSrc(pieceSet, theirs, role)} alt="" className="-me-1.5 size-4 first:ms-0" />
            ))}
            {up.points > 0 && <span className="ms-2.5 text-xs font-medium text-muted-foreground">+{up.points}</span>}
          </p>
        )}
      </div>
      {clock ? (
        <div className="ms-auto flex items-center gap-2">
          {detail && <span className="text-xs font-semibold text-muted-foreground">{detail}</span>}
          {clock}
        </div>
      ) : (detail || active) && (
        <span className={`ms-auto rounded-lg px-2.5 py-1 text-xs font-semibold ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
          {detail ?? "Juega"}
        </span>
      )}
    </div>
  );
}

/** El avatar de 40 px con la inicial, para quien no es una persona con perfil (el rival por elegir, el análisis) */
export function InitialAvatar({ name }: { name: string }) {
  return <UserAvatar person={{ handle: name, image: null }} />;
}
