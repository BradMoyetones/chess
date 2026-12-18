// Cómo se lee un aviso: el texto según su tipo y hace cuánto llegó («hace 20 minutos»). Puro, para servidor y cliente.
import type { Notice } from "@chess/contracts";

export const tcLabel = ({ base, increment }: { base: number; increment: number }) => (increment ? `${base / 60}+${increment}` : `${base / 60}+0`);

/** Lo que va después del handle de quien lo causó */
export function noticeText(n: Pick<Notice, "kind" | "game">): string {
  switch (n.kind) {
    case "follow":
      return "empezó a seguirte";
    case "friend":
      return "y tú ahora son amigos";
    case "challenge":
      return n.game ? `te retó a ${tcLabel(n.game)} ${n.game.rated ? "con rating" : "sin rating"}` : "te retó";
    case "accepted":
      return "aceptó tu reto";
  }
}

/** Adónde lleva el aviso: la partida si hay una, si no el perfil de quien lo causó */
export const noticeHref = (n: Pick<Notice, "actor" | "game">) => (n.game ? `/game/${n.game.id}` : `/u/${encodeURIComponent(n.actor.handle)}`);

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
const UNITS = [["year", 31_536_000], ["month", 2_592_000], ["week", 604_800], ["day", 86_400], ["hour", 3_600], ["minute", 60]] as const;

export function ago(at: number, now = Date.now()): string {
  const s = Math.round((at - now) / 1000);
  for (const [unit, size] of UNITS) if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), unit);
  return "ahora";
}
