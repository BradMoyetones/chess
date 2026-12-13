"use client";
// Los controles de una pestaña de ajustes, pintados desde SETTINGS: Ajustes y el engranaje del tablero los comparten.
// Una opción con «picker» usa su galería (piezas, tableros); las demás, botones juntos o un interruptor.
import Link from "next/link";
import { Choice, Group, Note, Row, Switch } from "@/features/settings/ui";
import { BOARD_THEMES, PIECE_SETS, pieceSrc } from "@/features/themes/catalog";
import { SETTINGS, type Preferences, type SettingKey, type Tab } from "./preferences";
import { usePreferences } from "./provider";

const tile = "flex flex-col items-center gap-2 rounded-xl p-2.5 ring-1 ring-(--border) transition hover:bg-foreground/5 aria-pressed:bg-foreground/[0.06] aria-pressed:ring-2 aria-pressed:ring-primary";

export function SettingsFields({ tab }: { tab: Tab }) {
  const { prefs, change, error } = usePreferences();
  // Una elección con una sola opción (un único pack de sonidos) no se muestra hasta que haya otra
  const keys = (Object.keys(SETTINGS) as SettingKey[]).filter((k) => SETTINGS[k].tab === tab && (SETTINGS[k].kind === "toggle" || Object.keys(SETTINGS[k].options).length > 1));
  const set = (key: SettingKey, value: string | boolean) => change({ [key]: value } as Partial<Preferences>);

  return (
    <>
      {error && <Note tone="error">No se pudo guardar. Inténtalo de nuevo.</Note>}
      <Group>
        {keys.map((key) => {
          const s: (typeof SETTINGS)[SettingKey] = SETTINGS[key];
          const value = prefs[key];
          if (s.kind === "toggle")
            return (
              <Row key={key} title={s.label} description={"description" in s ? s.description : undefined}>
                <Switch checked={value as boolean} label={s.label} onChange={(v) => set(key, v)} />
              </Row>
            );
          if ("picker" in s)
            return (
              <Row key={key} title={s.label} stack description={s.picker === "pieces" ? <>Autores y licencias en <Link href="/credits" className="underline underline-offset-2 hover:text-foreground">Créditos</Link>.</> : undefined}>
                {s.picker === "pieces" ? <PiecePicker value={value as string} onChange={(v) => set(key, v)} /> : <BoardPicker value={value as string} onChange={(v) => set(key, v)} />}
              </Row>
            );
          const many = Object.keys(s.options).length > 3;
          return (
            <Row key={key} title={s.label} description={"description" in s ? s.description : undefined} stack={many}>
              <Choice value={value as string} options={s.options} label={s.label} onChange={(v) => set(key, v)} />
            </Row>
          );
        })}
      </Group>
    </>
  );
}

function PiecePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div role="group" aria-label="Piezas" className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
      {PIECE_SETS.map((set) => (
        <button key={set.id} type="button" aria-pressed={value === set.id} onClick={() => onChange(set.id)} className={tile}>
          <span className="flex">
            {["wK", "bQ", "wN"].map((p) => (
              <img key={p} src={pieceSrc(set.id, p[0] as "w" | "b", p[1]!)} alt="" className="size-7" />
            ))}
          </span>
          <span className="w-full truncate text-center text-xs font-medium">{set.name}</span>
        </button>
      ))}
    </div>
  );
}

function BoardPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div role="group" aria-label="Tablero" className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
      {BOARD_THEMES.map((t) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={tile}>
          <span
            aria-hidden
            className="size-12 rounded-md bg-cover"
            style={
              t.surface.kind === "colors"
                ? { background: `repeating-conic-gradient(${t.surface.dark} 0 25%, ${t.surface.light} 0 50%) 0 0 / 50% 50%` }
                : { backgroundImage: `url(${t.surface.kind === "image" ? t.surface.src : t.surface.light})` }
            }
          />
          <span className="w-full truncate text-center text-xs font-medium">{t.name}</span>
        </button>
      ))}
    </div>
  );
}
