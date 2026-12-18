// Cabecera de vidrio de Koma: logo, los grupos del menú al centro (navigation-menu) y tema, entrar/crear o el menú del
// avatar. En angosto, los grupos van en el desplegable, como acordeón.
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { site } from "@/config/site";
import { getUser } from "@/features/auth/session";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { Bell } from "@/features/notifications/bell";
import { getPerson } from "@/features/profile/people";
import { AccountMenu } from "./account-menu";
import { HeaderNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";
import { menuItem } from "./nav";
import { isGuest } from "@/features/auth/guest";
import { activeGameOf } from "@/features/live/ongoing";

/** Entrada escalonada (clase .reveal de globals.css): orden dentro del grupo y segundo en que empieza */
export const reveal = (i: number, at = 0.2) => ({ className: "reveal", style: { "--i": i, "--at": `${at}s` } as CSSProperties });

/** `className`: cómo se ubica (fija en la landing, en su sitio en las demás). `path`: la página, para marcarla en el menú */
export function SiteHeader({ className, path }: { className: string; path?: string }) {
  return (
    <header className={`site-header ${className} px-3 pt-3 sm:px-6 sm:pt-4`}>
      {/* Los extremos crecen por igual (flex-1) y el centro queda al centro exacto aunque logo y botones midan distinto */}
      <nav aria-label="Menú" {...reveal(0, 0.5)} className="reveal mx-auto flex h-14 max-w-6xl items-center gap-4 rounded-2xl bg-(--glass) px-2 shadow-(--glass-shadow) ring-1 ring-black/6 backdrop-blur-xl dark:ring-white/10">
        <div className="flex flex-1">
          <Link href="/" className="ms-2 text-xl font-extrabold tracking-[-0.04em] sm:ms-3">
            {site.name}
          </Link>
        </div>
        <HeaderNav path={path} />
        <div className="flex flex-1 items-center justify-end gap-1">
          <ThemeToggle />
          {/* La sesión llega en streaming; mientras, lo que ve casi todo visitante */}
          <Suspense fallback={<GuestActions />}>
            <HeaderActions />
          </Suspense>
          <MobileMenu path={path}>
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
  if (isGuest(user)) return <AccountMenu person={{ handle: user.name, image: null }} place="header" guest={{ playing: !!(await activeGameOf(user.id)) }} />;
  const person = await getPerson(user.id);
  return person ? (
    <>
      <Bell place="header" />
      <AccountMenu person={person} place="header" />
    </>
  ) : <Link href="/signup" className={`${primaryBtn} max-[380px]:hidden`}>Elige tu nombre</Link>;
}

function GuestMenu() {
  return (
    <>
      <Link href="/login" className={menuItem}>Entrar</Link>
      <Link href="/signup" className={menuBtn}>Crear cuenta</Link>
    </>
  );
}

/** Con sesión, la cuenta ya está en el menú del avatar de la cabecera */
async function MenuActions() {
  return (await getUser()) ? null : <GuestMenu />;
}
