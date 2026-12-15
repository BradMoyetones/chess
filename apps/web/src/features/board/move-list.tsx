"use client";
// Las jugadas de la línea principal en filas de a dos (número · blancas · negras), como en chess.com. La que se ve va
// resaltada y la lista la sigue al navegar.
import { lineTo, type TreeNode } from "@chess-fw/core";
import { useEffect, useRef } from "react";
import { usePreferences } from "@/features/preferences/provider";
import { formatSan } from "./san";

export function MoveList({ root, livePath, path, onSelect }: { root: TreeNode; livePath: string; path: string; onSelect: (path: string) => void }) {
  const { notation } = usePreferences().prefs;
  const current = useRef<HTMLButtonElement>(null);
  const line = lineTo(root, livePath).slice(1); // sin la raíz
  // Solo se desplaza la caja de la lista: scrollIntoView movía también la ventana, y en el teléfono la página bajaba
  // con cada jugada
  useEffect(() => {
    const el = current.current;
    let box = el?.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!el || !box) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop += r.top - b.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }, [path]);
  if (!line.length) return <p className="px-4 py-3 text-sm text-muted-foreground">Aún no hay jugadas.</p>;

  // El primer nodo puede ser de negras (partida desde una posición): su fila empieza vacía
  const first = line[0]!;
  const offset = first.ply % 2 === 0 ? 1 : 0;
  const rows: (TreeNode | null)[][] = [];
  const cells = [...Array<null>(offset).fill(null), ...line];
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2));
  const pathOf = (node: TreeNode) => livePath.slice(0, line.indexOf(node) * 2 + 2);
  const startMove = Math.ceil(first.ply / 2);

  return (
    // En el teléfono el panel crece con la página: la lista tiene alto máximo y scroll propio, como en chess.com
    <ol className="text-sm max-lg:max-h-52 max-lg:overflow-y-auto">
      {rows.map((row, r) => (
        <li key={r} className="grid grid-cols-[3rem_1fr_1fr] items-center px-2 odd:bg-foreground/[0.03]">
          <span className="ps-2 text-muted-foreground">{startMove + r}.</span>
          {row.map((node, c) =>
            node ? (
              <button key={c} type="button" ref={pathOf(node) === path ? current : undefined} aria-current={pathOf(node) === path || undefined} onClick={() => onSelect(pathOf(node))}
                className="my-0.5 w-fit rounded-md px-2 py-1 text-start font-semibold transition-colors hover:bg-foreground/5 aria-[current=true]:bg-foreground/10">
                {formatSan(node.san ?? "", notation)}
              </button>
            ) : (
              <span key={c} className="px-2 text-muted-foreground">…</span>
            ),
          )}
        </li>
      ))}
    </ol>
  );
}
