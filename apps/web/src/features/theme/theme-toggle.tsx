"use client";

// Claro â†” oscuro. El tema lo lleva next-themes (ThemeProvider en app/layout.tsx): este botÃ³n pasa al contrario del
// que se ve. Los iconos se cambian con CSS para no depender de leer el tema al hidratar.
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { cn } from "cn";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label="Cambiar entre modo claro y oscuro"
      title="Modo claro u oscuro"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground",
        className,
      )}
    >
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}
