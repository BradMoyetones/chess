"use client";
// Los grupos de nav.ts con el navigation-menu de shadcn (Base UI), como en la propuesta de la Fase 7. El nombre del grupo
// es un enlace a su página (clic) y abre el submenú al pasar el mouse o con la flecha, como Play en chess.com. Arriba, en
// la cabecera de vidrio; en la barra lateral el submenú sale a la derecha y, con la barra estrecha, es lo que muestra los
// textos (por eso ahí no hay tooltips).
import { ArrowUpRight, Moon, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";
import Link from "next/link";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { SidebarMenuButton, sidebarMenuButtonVariants, useSidebar } from "@/components/ui/sidebar";
import { useTheme } from "@/components/ui/theme-provider";
import { cn } from "cn";
import { inEntry, NAV, type NavLink } from "./nav";
import { NavIcon } from "./nav-icons";

const current = (on: boolean) => (on ? ("page" as const) : undefined);
const target = (l: NavLink) => (l.external ? <a href={l.href} target="_blank" rel="noreferrer" /> : <Link href={l.href} />);

function Item({ link }: { link: NavLink }) {
  return (
    <>
      {link.separated && <hr className="mx-3 my-1 border-(--border)" />}
      <NavigationMenuLink className="flex-col items-start gap-0.5 rounded-lg px-3 py-2" render={target(link)}>
        <span className="flex items-center gap-1 text-sm font-semibold">
          {link.label}
          {link.external && <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden />}
        </span>
        {link.description && <span className="text-[13px] leading-snug text-muted-foreground">{link.description}</span>}
      </NavigationMenuLink>
    </>
  );
}

/** El panel de Framework: tarjeta destacada a la izquierda, paquetes a la derecha y los enlaces cortos abajo */
function FrameworkPanel({ items }: { items: NavLink[] }) {
  return (
    <div className="grid w-[540px] grid-cols-[180px_1fr] gap-2 p-1">
      <NavigationMenuLink
        render={<Link href="/docs" />}
        className="flex-col items-start justify-end gap-1 rounded-xl bg-linear-160 from-[#779556] to-[#4b6b35] p-4 text-white hover:bg-transparent hover:brightness-110 focus:bg-transparent focus:brightness-110"
      >
        <span className="text-[32px] leading-none" aria-hidden>{"\u265E\uFE0E"}</span>
        <span className="mt-2 font-semibold">Chess Framework</span>
        <span className="text-[13px] leading-snug opacity-85">Motor, tablero y React para tu propia app de ajedrez.</span>
      </NavigationMenuLink>
      <div className="flex flex-col">
        {items.filter((l) => l.description).map((l) => <Item key={l.href} link={l} />)}
        <div className="mt-1 flex gap-1 border-t border-(--border) pt-1">
          {items.filter((l) => !l.description).map((l) => (
            <NavigationMenuLink key={l.href} className="gap-1 px-3 py-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground" render={target(l)}>
              {l.label}
              {l.external && <ArrowUpRight className="size-3.5" aria-hidden />}
            </NavigationMenuLink>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HeaderNav({ path }: { path?: string }) {
  return (
    <NavigationMenu aria-label="Secciones" align="center" className="hidden lg:flex">
      <NavigationMenuList className="gap-1">
        {NAV.map((e) => (
          <NavigationMenuItem key={e.href}>
            <NavigationMenuTrigger
              nativeButton={false}
              render={<Link href={e.href} aria-current={current(inEntry(e, path))} />}
              className="h-9 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-foreground/5 hover:text-foreground focus:bg-foreground/5 data-popup-open:bg-foreground/5 data-popup-open:text-foreground aria-[current=page]:text-foreground"
            >
              {e.label}
            </NavigationMenuTrigger>
            <NavigationMenuContent>
              {e.icon === "framework" ? (
                <FrameworkPanel items={e.items} />
              ) : (
                <div className="flex w-[300px] flex-col">{e.items.map((l) => <Item key={l.href} link={l} />)}</div>
              )}
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

/** Al pie de la barra, como «Collapse» en chess.com; la cookie de shadcn (sidebar_state) recuerda cómo quedó */
export function CollapseButton() {
  const { state, toggleSidebar } = useSidebar();
  const open = state === "expanded";
  return (
    <SidebarMenuButton onClick={toggleSidebar} tooltip="Expandir" aria-label={open ? "Contraer menú" : "Expandir menú"} className="font-semibold text-muted-foreground">
      {open ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
      <span>Contraer</span>
    </SidebarMenuButton>
  );
}

/** Claro u oscuro para quien no ha entrado (con sesión, va en el menú del avatar) */
export function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <SidebarMenuButton onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} tooltip="Modo claro u oscuro" className="font-semibold text-muted-foreground">
      <Moon className="dark:hidden" aria-hidden />
      <Sun className="hidden dark:block" aria-hidden />
      <span>Tema</span>
    </SidebarMenuButton>
  );
}

export function SideNav({ path }: { path: string }) {
  const { state } = useSidebar();
  return (
    <NavigationMenu orientation="vertical" side="right" sideOffset={19} aria-label="Secciones" className="w-full max-w-none flex-none items-stretch">
      <NavigationMenuList className="flex-col items-stretch gap-1">
        {NAV.map((e) => (
          <NavigationMenuItem key={e.href}>
            <NavigationMenuTrigger
              nativeButton={false}
              render={<Link href={e.href} aria-current={current(inEntry(e, path))} />}
              className={cn(
                sidebarMenuButtonVariants(),
                "justify-start font-semibold text-muted-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground [&_[data-slot=navigation-menu-chevron]]:hidden",
              )}
            >
              <NavIcon name={e.icon} />
              <span>{e.label}</span>
            </NavigationMenuTrigger>
            <NavigationMenuContent>
              <div className={e.icon === "framework" ? "flex w-[280px] flex-col" : "flex w-[260px] flex-col"}>
                {state === "collapsed" && <p className="px-3 pt-2 pb-1 text-sm font-semibold">{e.label}</p>}
                {e.items.map((l) => <Item key={l.href} link={l} />)}
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
