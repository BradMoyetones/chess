"use client";
// El menú del avatar (propuesta de la Fase 7): Perfil, Ajustes, Tema y Salir. Al pie de la barra lateral se abre a la
// derecha, como en el prototipo; en la cabecera de vidrio, hacia abajo. Amigos se suma en la 7.4.
import { ChevronsUpDown, LogOut, Palette, Settings, UserRound, Users } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { useTheme } from "@/components/ui/theme-provider";
import { authClient } from "@/features/auth/auth-client";
import { OnlineBadge } from "@/features/notifications/inbox";
import { UserAvatar } from "@/features/profile/user-avatar";

const THEMES = { light: "Claro", dark: "Oscuro", system: "Sistema" } as const;

export function AccountMenu({ person, place }: { person: { handle: string; image: string | null }; place: "sidebar" | "header" }) {
  const { theme, setTheme } = useTheme();
  const themeName = THEMES[(theme ?? "system") as keyof typeof THEMES] ?? THEMES.system;
  return (
    <DropdownMenu>
      {place === "sidebar" ? (
        <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="font-semibold" />}>
          <UserAvatar person={person} className="size-8 text-sm">
            <OnlineBadge self />
          </UserAvatar>
          <span className="min-w-0 flex-1 truncate text-start">{person.handle}</span>
          <ChevronsUpDown aria-hidden />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger
          aria-label="Tu cuenta"
          className="rounded-full p-0.5 transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-foreground/5"
        >
          {/* Solo la foto, como en la propuesta: el nombre está en el menú */}
          <UserAvatar person={person} className="size-8 text-sm">
            <OnlineBadge self />
          </UserAvatar>
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent side={place === "sidebar" ? "right" : "bottom"} align="end" sideOffset={place === "sidebar" ? 19 : 6} className="w-52">
        {place === "header" && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="truncate font-semibold text-foreground">{person.handle}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem render={<Link href={`/u/${encodeURIComponent(person.handle)}`} />}>
          <UserRound aria-hidden />
          Perfil
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/friends" />}>
          <Users aria-hidden />
          Amigos
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/settings" />}>
          <Settings aria-hidden />
          Ajustes
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Palette aria-hidden />
            Tema: {themeName.toLowerCase()}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={(v) => setTheme(v as string)}>
              {Object.entries(THEMES).map(([v, label]) => (
                <DropdownMenuRadioItem key={v} value={v}>{label}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={async () => {
            await authClient.signOut();
            // Recarga entera: así también se cierra el canal personal (presencia y avisos) de la sesión que se fue
            location.reload();
          }}
        >
          <LogOut aria-hidden />
          Salir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
