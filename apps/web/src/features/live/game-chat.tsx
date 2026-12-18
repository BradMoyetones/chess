"use client";
// El chat de una partida en vivo (propuesta de la Fase 7, como lichess): mensajes de los dos jugadores mezclados con el
// registro de lo que pasa (se unió, se desconectó, tablas, revancha, resultado) en líneas grises centradas; mensajes
// seguidos de la misma persona agrupados; frases rápidas y emojis (Frimousse, con los datos en /emojibase); y el menú ⋯
// para silenciar, bloquear, reportar y abrir los ajustes. Quien mira no ve el chat de los jugadores.
import { CHAT_MAX, QUICK_PHRASES, type ChatLine } from "@chess/contracts";
import type { Color } from "@chess-fw/core";
import { Ellipsis, SendHorizontal, Smile } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmojiPicker, EmojiPickerContent, EmojiPickerFooter, EmojiPickerSearch } from "@/components/ui/emoji-picker";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/sonner";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { setBlock } from "@/features/social/actions";
import { reportPlayer } from "./actions";
import { REPORT_REASONS, type ReportReason } from "./chat-rules";
import type { LiveInfo, useLiveGame } from "./use-live-game";

type Send = ReturnType<typeof useLiveGame>["send"];
const other = (c: Color): Color => (c === "white" ? "black" : "white");

type Item = { readonly kind: "line"; readonly line: ChatLine } | { readonly kind: "log"; readonly at: number; readonly text: string };

/** La hora, al segundo, solo mientras haga falta (una cuenta atrás en pantalla) */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}
export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Mensajes y registro en orden de llegada; los del rival silenciado no se muestran */
function feed(info: LiveInfo, muted: boolean): Item[] {
  const them = info.you ? other(info.you) : null;
  const lines = (info.chat?.lines ?? []).filter((l) => !(muted && l.by === them)).map((line) => ({ kind: "line" as const, line }));
  const log = info.log.map((l) => ({ kind: "log" as const, ...l }));
  return [...lines, ...log].sort((a, b) => (a.kind === "line" ? a.line.at : a.at) - (b.kind === "line" ? b.line.at : b.at));
}

/** El chat: la conversación, las frases rápidas y el campo. `muted`: el rival silenciado en esta partida */
export function ChatFeed({ info, people, send, muted }: { info: LiveInfo; people: Readonly<Record<string, PersonCard>>; send: Send; muted: boolean }) {
  const [text, setText] = useState("");
  const [emojis, setEmojis] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const items = feed(info, muted);
  // El rival se fue en juego: su última línea «se desconectó» lleva lo que le queda para volver
  const them = info.you ? other(info.you) : null;
  const away = them && info.status === "playing" && !info.online[them] ? info.log.filter((l) => l.until).at(-1) : undefined;
  const now = useNow(!!away);

  // Siempre al último mensaje
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [items.length]);

  if (!info.you) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">El chat es solo entre los dos jugadores.</p>;
  const you = info.you;
  const open = info.chat?.open ?? false;
  const submit = (value: string, e?: FormEvent) => {
    e?.preventDefault();
    const t = value.trim();
    if (!t || !open) return;
    send({ type: "chat", text: t.slice(0, CHAT_MAX) });
    setText("");
  };
  const person = (c: Color) => people[info[c].id] ?? { handle: info[c].name, image: null };
  // Con un invitado, los dos solo mandan frases rápidas (7.11; el servidor lo comprueba)
  const quickOnly = !!(info.white.guest || info.black.guest);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={list} role="log" aria-label="Chat de la partida" aria-live="polite" className="min-h-48 flex-1 overflow-y-auto px-3 py-2">
        {quickOnly && open && <p className="mt-2 mb-1 text-center text-xs text-muted-foreground">Partida con un invitado: el chat es solo de frases rápidas</p>}
        {items.map((item, i) => {
          if (item.kind === "log")
            return (
              <p key={`log-${item.at}-${i}`} className="mt-2.5 mb-1 text-center text-xs text-muted-foreground">
                {item.text}
                {away && item.at === away.at && <span className="tabular-nums"> · tiene {mmss(away.until! - now)} para volver</span>}
              </p>
            );
          const { line } = item;
          const prev = items[i - 1];
          const first = !(prev?.kind === "line" && prev.line.by === line.by);
          const mine = line.by === you;
          return (
            <div key={line.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${first ? "mt-2" : "mt-0.5"}`}>
              {first ? <UserAvatar person={person(line.by)} className="size-[26px] text-[11px]" /> : <span aria-hidden className="w-[26px] shrink-0" />}
              <div className={`flex max-w-[78%] min-w-0 flex-col ${mine ? "items-end" : "items-start"}`}>
                {first && !mine && <span className="mb-0.5 ms-1 text-xs text-muted-foreground">{info[line.by].name}</span>}
                <p className={`rounded-[14px] px-[11px] py-[7px] text-sm leading-snug break-words ${mine ? "bg-primary text-primary-foreground" : "bg-(--card-muted)"}`}>{line.text}</p>
              </div>
            </div>
          );
        })}
        {muted && <p className="mt-2.5 mb-1 text-center text-xs text-muted-foreground">Silenciaste a {info[other(you)].name} en esta partida</p>}
      </div>

      {/* Con el chat cerrado lo explica el pie; la nota queda para el ritmo */}
      {info.chatNote && open && <p role="status" className="px-3 pb-1 text-xs text-muted-foreground">{info.chatNote}</p>}
      {open ? (
        <>
          <div className={`flex flex-wrap gap-1.5 ${quickOnly ? "border-t border-(--border) p-2.5" : "px-2.5 pb-2"}`}>
            {QUICK_PHRASES[info.status === "ended" ? "ended" : "playing"].map((p) => (
              <Button key={p} type="button" variant="outline" size="xs" className="h-[26px] rounded-full px-2.5 font-semibold" disabled={!info.connected} onClick={() => submit(p)}>
                {p}
              </Button>
            ))}
          </div>
          {!quickOnly && <form onSubmit={(e) => submit(text, e)} className="flex items-center gap-1.5 border-t border-(--border) p-2.5">
            <Popover open={emojis} onOpenChange={setEmojis}>
              <PopoverTrigger render={<Button type="button" variant="secondary" size="icon-sm" aria-label="Emojis" />}>
                <Smile aria-hidden />
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-fit p-0">
                <EmojiPicker
                  locale="es"
                  emojibaseUrl="/emojibase"
                  columns={8}
                  className="h-[340px]"
                  onEmojiSelect={({ emoji }) => {
                    setText((t) => (t + emoji).slice(0, CHAT_MAX));
                    setEmojis(false);
                    input.current?.focus();
                  }}
                >
                  <EmojiPickerSearch placeholder="Buscar emoji…" />
                  <EmojiPickerContent className="[scrollbar-width:thin]" />
                  <EmojiPickerFooter />
                </EmojiPicker>
              </PopoverContent>
            </Popover>
            <Input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={CHAT_MAX} placeholder="Escribe un mensaje" aria-label="Mensaje" autoComplete="off" className="h-9 flex-1" />
            {text.length > CHAT_MAX - 20 && <span className="text-xs text-muted-foreground tabular-nums">{CHAT_MAX - text.length}</span>}
            <Button type="submit" size="icon-sm" aria-label="Enviar" disabled={!text.trim() || !info.connected}>
              <SendHorizontal aria-hidden />
            </Button>
          </form>}
        </>
      ) : info.chat ? (
        <p className="border-t border-(--border) px-3 py-3 text-center text-xs text-muted-foreground">
          El chat de esta partida está cerrado: alguno de los dos lo limitó o bloqueó al otro.{" "}
          <Link href="/settings?tab=privacy" className="underline underline-offset-2 hover:text-foreground">Ajustes de chat</Link>
        </p>
      ) : null}
    </div>
  );
}

/** El menú ⋯ del chat (como chess.com): silenciar al rival en esta partida, bloquearlo, reportarlo y los ajustes */
export function ChatMenu({ info, muted, onMute, onBlocked }: { info: LiveInfo; muted: boolean; onMute: (on: boolean) => void; onBlocked: () => void }) {
  if (!info.you) return null;
  const rival = info[other(info.you)];
  const report = async (reason: ReportReason) => {
    const r = await reportPlayer(info.id, reason);
    if ("error" in r) toast.error(r.error);
    else toast.success("Reporte enviado. Gracias por avisar.");
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Opciones del chat" className="text-muted-foreground" />}>
        <Ellipsis aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuCheckboxItem checked={muted} onCheckedChange={onMute}>
          Silenciar a {rival.name}
        </DropdownMenuCheckboxItem>
        <DropdownMenuItem
          onClick={async () => {
            await setBlock(rival.id, true, rival.name);
            onBlocked();
            toast.success(`Bloqueaste a ${rival.name}. El chat se cerró y no volverán a emparejarlos.`);
          }}
        >
          Bloquear a {rival.name}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Reportar</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {Object.entries(REPORT_REASONS).map(([key, label]) => (
              <DropdownMenuItem key={key} onClick={() => void report(key as ReportReason)}>{label}</DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/settings?tab=privacy" />}>Ajustes de chat</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Quiénes miran la partida */
export function WatcherList({ names }: { names: readonly string[] }) {
  if (!names.length) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nadie más está mirando.</p>;
  return (
    <ul className="flex flex-col py-1.5">
      {names.map((n) => (
        <li key={n} className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium">
          <UserAvatar person={{ handle: n, image: null }} className="size-7 text-xs" />
          {/* Un invitado (Invitado-XXXX, nombre que ningún handle puede tener) no tiene perfil */}
          {n.startsWith("Invitado-") ? <span className="truncate">{n}</span> : <Link href={`/u/${encodeURIComponent(n)}`} className="truncate hover:underline">{n}</Link>}
        </li>
      ))}
    </ul>
  );
}
