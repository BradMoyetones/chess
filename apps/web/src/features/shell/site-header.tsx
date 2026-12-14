// Cabecera de vidrio de Koma: logo, menú al centro y entrar/crear o tu nombre y salir. En angosto, el menú
// y la sesión van en el desplegable.
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { site } from "@/config/site";
import { getUser } from "@/features/auth/session";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { getPerson } from "@/features/profile/people";
import { getProfile } from "@/features/profile/profiles";
import { UserAvatar } from "@/features/profile/user-avatar";
import { MobileMenu } from "./mobile-menu";
import { menuItem, NAV } from "./nav";

/** Entrada escalonada (clase .reveal de globals.css): orden dentro del grupo y segundo en que empieza */
export const reveal = (i: number, at = 0.2) => ({ className: "reveal", style: { "--i": i, "--at": `${at}s` } as CSSProperties });

/** `className`: cómo se ubica (fija en la landing, en su sitio en las demás). `path`: la página, para marcarla en el menú */
export function SiteHeader({ className, path }: { className: string; path?: string }) {
  const links = NAV.map(({ href, label }) => ({ href, label, current: path === href || !!path?.startsWith(`${href}/`) }));
  return (
    <header className={`${className} px-3 pt-3 sm:px-6 sm:pt-4`}>
      {/* Los extremos crecen por igual (flex-1) y el centro queda al centro exacto aunque logo y botones midan distinto */}
      <nav aria-label="Menú" {...reveal(0, 0.5)} className="reveal mx-auto flex h-14 max-w-6xl items-center gap-4 rounded-2xl bg-(--glass) px-2 shadow-(--glass-shadow) ring-1 ring-black/6 backdrop-blur-xl dark:ring-white/10">
        <div className="flex flex-1">
          <Link href="/" className="ms-2 text-xl font-extrabold tracking-[-0.04em] sm:ms-3">
            {site.name}
          </Link>
        </div>
        <div className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.current ? "page" : undefined} className="transition-colors hover:text-foreground aria-[current=page]:text-foreground">{l.label}</Link>
          ))}
        </div>
        <div className="flex flex-1 items-center justify-end gap-1">
          <ThemeToggle />
          {/* La sesión llega en streaming; mientras, lo que ve casi todo visitante */}
          <Suspense fallback={<GuestActions />}>
            <HeaderActions />
          </Suspense>
          <MobileMenu links={links}>
            <Suspense fallback={<GuestMenu />}>
              <MenuActions />
            </Suspense>
          </MobileMenu>
        </div>
      </nav>
    </header>
  );
}

const primaryBtn = "rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-primary-foreground transition hover:bg-primary/85";
const menuBtn = "mt-2 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition hover:bg-primary/85";

function GuestActions() {
  return (
    <>
      <Link href="/login" className="hidden rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-block">
        Entrar
      </Link>
      <Link href="/signup" className={`${primaryBtn} max-[380px]:hidden`}>
        Crear cuenta
      </Link>
    </>
  );
}

async function HeaderActions() {
  const user = await getUser();
  if (!user) return <GuestActions />;
  const profile = await getPerson(user.id);
  return (
    <>
      <SignOutButton className="hidden size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground sm:inline-flex" />
      {profile ? (
        <Link href={`/u/${encodeURIComponent(profile.handle)}`} title="Tu perfil" className="flex items-center gap-2 rounded-xl py-1 ps-1 pe-3 text-sm font-semibold transition-colors hover:bg-foreground/5 max-[380px]:pe-1">
          <UserAvatar person={profile} className="size-8 rounded-lg text-sm" />
          <span className="max-w-32 truncate max-[380px]:hidden">{profile.handle}</span>
        </Link>
      ) : (
        <Link href="/signup" className={`${primaryBtn} max-[380px]:hidden`}>Elige tu nombre</Link>
      )}
    </>
  );
}

function GuestMenu() {
  return (
    <>
      <Link href="/login" className={menuItem}>Entrar</Link>
      <Link href="/signup" className={menuBtn}>Crear cuenta</Link>
    </>
  );
}

async function MenuActions() {
  const user = await getUser();
  if (!user) return <GuestMenu />;
  const profile = await getProfile(user.id);
  return (
    <>
      <SignOutButton label className={`${menuItem} flex items-center justify-between`} />
      <Link href={profile ? "/settings" : "/signup"} className={menuBtn}>{profile?.handle ?? "Elige tu nombre"}</Link>
    </>
  );
}
