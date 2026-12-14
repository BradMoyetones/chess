// Las vistas de juego (jugar, puzzles, análisis, editor, ajustes) con el reparto de chess.com: barra lateral a la
// izquierda (Sidebar de shadcn, 170 px) y el contenido a todo el alto. La barra se contrae a solo íconos y la cookie
// sidebar_state recuerda cómo la dejó cada persona (también con ⌘/Ctrl+B). En móvil y tableta, la cabecera de vidrio.
import { LogIn, Settings } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
} from "@/components/ui/sidebar";
import { site } from "@/config/site";
import { getUser } from "@/features/auth/session";
import { Bell } from "@/features/notifications/bell";
import { getPerson } from "@/features/profile/people";
import { AccountMenu } from "./account-menu";
import { CollapseButton, SideNav, ThemeButton } from "./main-nav";
import { SiteHeader } from "./site-header";

export async function AppShell({ path, children }: { path: string; children: ReactNode }) {
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <SidebarProvider defaultOpen={open} className="bg-background text-foreground">
      <Sidebar collapsible="icon" aria-label="Menú" className="[&_[data-slot=sidebar-inner]]:bg-background">
        <SidebarHeader>
          <Link href="/" className="flex h-12 items-center px-2.5 text-[22px] font-extrabold tracking-[-0.04em] group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <span className="hidden group-data-[collapsible=icon]:inline" aria-hidden>{site.name[0]}</span>
            <span className="group-data-[collapsible=icon]:sr-only">{site.name}</span>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-2">
          <SideNav path={path} />
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <Suspense>
              <Account path={path} />
            </Suspense>
            <SidebarMenuItem>
              <CollapseButton />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader className="relative z-20 lg:hidden" path={path} />
        {children}
      </div>
    </SidebarProvider>
  );
}

async function Account({ path }: { path: string }) {
  const user = await getUser();
  if (!user)
    return (
      <>
        <SidebarMenuItem>
          <ThemeButton />
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton render={<Link href={`/login?next=${encodeURIComponent(path)}`} />} tooltip="Entrar" className="font-semibold">
            <LogIn aria-hidden />
            <span>Entrar</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </>
    );
  const person = await getPerson(user.id);
  return (
    <>
      {person && (
        <SidebarMenuItem>
          <Bell place="sidebar" />
        </SidebarMenuItem>
      )}
      <SidebarMenuItem>
        {person ? (
          <AccountMenu person={person} place="sidebar" />
        ) : (
          <SidebarMenuButton render={<Link href="/signup" />} tooltip="Elige tu nombre" className="font-semibold">
            <Settings aria-hidden />
            <span>Elige tu nombre</span>
          </SidebarMenuButton>
        )}
      </SidebarMenuItem>
    </>
  );
}
