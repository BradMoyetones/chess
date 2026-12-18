"use client";

import type { TreeNode } from "@chess-fw/core";
import type { ReactNode } from "react";
import { usePreferences } from "@/features/preferences/provider";
import { formatSan } from "./san";

/**
 * Las jugadas en línea, con las variantes entre paréntesis después de la jugada a la que reemplazan: 2. Cf3 (2. Ac4 Cf6) Cc6.
 * `path` marca la posición que se ve; `onSelect` lleva a otra. `badge`: algo antes de una jugada (la categoría de la revisión).
 */
export function MoveTree({ root, path, onSelect, badge }: { root: TreeNode; path: string; onSelect: (path: string) => void; badge?: (path: string) => ReactNode }) {
  const { notation } = usePreferences().prefs;
  const move = (node: TreeNode, at: string, numbered: boolean) => (
    <span key={at}>
      {node.ply % 2 === 1 ? <span className="me-1 text-muted-foreground">{(node.ply + 1) / 2}.</span> : numbered && <span className="me-1 text-muted-foreground">{node.ply / 2}…</span>}
      <button type="button" onClick={() => onSelect(at)} aria-current={at === path || undefined}
        className="me-1.5 inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium transition-colors hover:bg-foreground/5 aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground">
        {badge?.(at)}
        {formatSan(node.san ?? "", notation)}
      </button>
    </span>
  );
  const line = (from: TreeNode, at: string, numbered: boolean): ReactNode[] => {
    const out: ReactNode[] = [];
    let node = from;
    let path = at;
    let force = numbered;
    while (node.children[0]) {
      const [main, ...variations] = node.children as [TreeNode, ...TreeNode[]];
      out.push(move(main, path + main.id, force));
      force = false;
      for (const v of variations) {
        out.push(
          <span key={`v${path + v.id}`} className="text-muted-foreground">
            ({move(v, path + v.id, true)}
            {line(v, path + v.id, false)})
          </span>,
        );
        force = true;
      }
      node = main;
      path += main.id;
    }
    return out;
  };
  const moves = line(root, "", true);
  return moves.length ? <p className="text-sm leading-8">{moves}</p> : <p className="text-sm text-muted-foreground">Aún no hay jugadas.</p>;
}
