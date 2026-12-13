// Piezas que comparten el listado y cada lanzamiento (como las novedades de Koma)
import type { CSSProperties } from "react";
import type { ChangeKind, EntryMeta, Highlight, Tag } from "./entry.ts";
import { ICON } from "./icons";

export const KINDS: Record<ChangeKind, string> = { new: "Nuevo", improved: "Mejoras", fixed: "Arreglos", security: "Seguridad" };
const TAG_NAMES: Record<Tag, string> = { core: "@chess-fw/core", board: "@chess-fw/board", react: "@chess-fw/react", engine: "@chess-fw/engine", site: "Sitio" };

export function EntryIcon({ entry }: { entry: EntryMeta }) {
  const Icon = ICON[entry.icon];
  return <span className="cl-icon" style={{ "--tint": entry.tint } as CSSProperties} aria-hidden><Icon /></span>;
}

export function Tags({ tags }: { tags: Tag[] }) {
  return <ul className="cl-tags" aria-label="Paquetes">{tags.map((tag) => <li key={tag}>{TAG_NAMES[tag]}</li>)}</ul>;
}

function HighlightBody({ h }: { h: Highlight }) {
  const Icon = ICON[h.icon];
  return (
    <>
      <Icon className="cl-highlight-icon" aria-hidden />
      <span className="cl-highlight-title">{h.title}</span>
      <span className="cl-highlight-text">{h.text}</span>
    </>
  );
}

/** Lo más importante, en tarjetas; las que tienen apartado llevan a él */
export function Highlights({ entry, base = "" }: { entry: EntryMeta; base?: string }) {
  return (
    <ul className="cl-highlights">
      {entry.highlights.map((h) => (
        <li key={h.title}>
          {h.to ? <a href={`${base}#${h.to}`} className="cl-highlight"><HighlightBody h={h} /></a> : <div className="cl-highlight"><HighlightBody h={h} /></div>}
        </li>
      ))}
    </ul>
  );
}

/** Los cambios por tipo. Con `anchors`, cada tipo es un apartado de la página (y del índice) */
export function ChangeList({ changes, anchors }: { changes: EntryMeta["changes"]; anchors?: boolean }) {
  return changes.map(({ kind, items }) => (
    <section key={kind} className="cl-changes" data-kind={kind}>
      {anchors ? <h3 id={kind} className="cl-kind">{KINDS[kind]}</h3> : <p className="cl-kind">{KINDS[kind]}</p>}
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  ));
}
