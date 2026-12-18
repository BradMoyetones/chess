// Emparejamiento rápido: una cola por ritmo (y con o sin rating). Cada oleada ordena por rating y empareja vecinos si
// los dos aceptan la diferencia: la ventana empieza en ±100 y se abre 50 cada 2 s de espera, hasta ±600; pasados 20 s,
// cualquiera. El rating lo pone el servidor (de la base), nunca el cliente. Nadie se empareja consigo mismo ni con
// alguien bloqueado.
import type { TimeControl } from "@chess/contracts";

export interface Seeker<C> {
  readonly conn: C;
  readonly userId: string;
  readonly timeControl: TimeControl;
  readonly rated: boolean;
  readonly rating: number;
  readonly since: number;
  /** A quién bloqueó esta persona (cargado al entrar a la cola) */
  readonly blocks?: ReadonlySet<string>;
}

export const windowFor = (waitedMs: number) => (waitedMs >= 20_000 ? Infinity : Math.min(600, 100 + 50 * Math.floor(waitedMs / 2000)));

export function createPool<C>(deps: { now: () => number }) {
  const seekers = new Map<C, Seeker<C>>();
  const key = (s: Seeker<C>) => `${s.timeControl.base}+${s.timeControl.increment}${s.rated ? "r" : "c"}`;
  return {
    /** Una búsqueda por persona: la nueva reemplaza a la de otra pestaña, que se devuelve para avisarle */
    join(seeker: Omit<Seeker<C>, "since">): C[] {
      const replaced = [...seekers.values()].filter((s) => s.userId === seeker.userId && s.conn !== seeker.conn).map((s) => s.conn);
      for (const c of replaced) seekers.delete(c);
      seekers.set(seeker.conn, { ...seeker, since: deps.now() });
      return replaced;
    },
    leave(conn: C) {
      return seekers.delete(conn);
    },
    has: (conn: C) => seekers.has(conn),
    size: () => seekers.size,
    /** Una oleada: devuelve las parejas formadas (y las saca de la cola) */
    wave(): [Seeker<C>, Seeker<C>][] {
      const now = deps.now(), pairs: [Seeker<C>, Seeker<C>][] = [];
      const groups = new Map<string, Seeker<C>[]>();
      for (const s of seekers.values()) groups.set(key(s), [...(groups.get(key(s)) ?? []), s]);
      for (const group of groups.values()) {
        const queue = group.sort((a, b) => a.rating - b.rating);
        const used = new Set<Seeker<C>>();
        for (let i = 0; i < queue.length; i++) {
          const a = queue[i]!;
          if (used.has(a)) continue;
          // El vecino más cercano libre que ambos acepten
          for (let j = i + 1; j < queue.length; j++) {
            const b = queue[j]!;
            if (used.has(b) || a.userId === b.userId || a.blocks?.has(b.userId) || b.blocks?.has(a.userId)) continue;
            const gap = Math.abs(a.rating - b.rating);
            if (gap > Math.min(windowFor(now - a.since), windowFor(now - b.since))) break; // ordenados: los siguientes están más lejos
            used.add(a).add(b);
            pairs.push([a, b]);
            break;
          }
        }
      }
      for (const [a, b] of pairs) seekers.delete(a.conn), seekers.delete(b.conn);
      return pairs;
    },
  };
}
