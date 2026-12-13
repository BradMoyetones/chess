import { initials } from "./bots";

/** Baldosa con las iniciales del bot, como las de redes de Koma */
export function BotAvatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="shrink-0 place-items-center bg-muted font-extrabold text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-black/6 dark:ring-white/10"
      style={{ display: "grid", width: size, height: size, borderRadius: size * 0.26, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  );
}
