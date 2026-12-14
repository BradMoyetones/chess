// Las vistas de juego (jugar, puzzles, análisis, editor, ajustes) con el reparto de chess.com: barra lateral fija a la
// izquierda (170 px; solo íconos en pantallas medianas) y el contenido a todo el alto. En móvil, el header de Koma.
import { LogIn, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { site } from "@/config/site";
import { getUser } from "@/features/auth/session";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { getPerson } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { NAV } from "./nav";
import { NavIcon } from "./nav-icons";
import { SiteHeader } from "./site-header";

const item = "flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-[current=page]:bg-foreground/[0.07] aria-[current=page]:text-foreground lg:max-xl:justify-center lg:max-xl:px-0";
const label = "lg:max-xl:sr-only";

export function AppShell({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <aside aria-label="Menú" className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col gap-1 border-e border-(--border) p-2 lg:flex xl:w-[170px]">
        <Link href="/" className="mb-3 flex h-12 items-center px-3 text-[22px] font-extrabold tracking-[-0.04em] lg:max-xl:justify-center lg:max-xl:px-0">
          <span className="xl:hidden" aria-hidden>{site.name[0]}</span>
          <span className="max-xl:sr-only">{site.name}</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => {
            const current = path === n.href || path.startsWith(`${n.href}/`);
            return (
              <Link key={n.href} href={n.href} aria-current={current ? "page" : undefined} title={n.label} className={item}>
                <NavIcon name={n.icon} />
                <span className={label}>{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <ThemeToggle className="lg:max-xl:mx-auto" />
          <Suspense>
            <Account path={path} />
          </Suspense>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader className="relative z-20 lg:hidden" path={path} />
        {children}
      </div>
    </div>
  );
}

async function Account({ path }: { path: string }) {
  const user = await getUser();
  if (!user)
    return (
      <Link href={`/login?next=${encodeURIComponent(path)}`} title="Entrar" className={item}>
        <LogIn className="size-5 shrink-0" aria-hidden />
        <span className={label}>Entrar</span>
      </Link>
    );
  const profile = await getPerson(user.id);
  return (
    <>
      {profile ? (
        <>
          <Link href={`/u/${encodeURIComponent(profile.handle)}`} aria-current={path === "/u" ? "page" : undefined} title="Tu perfil" className={item}>
            <UserAvatar person={profile} className="size-6 rounded-md text-xs" />
            <span className={`${label} truncate`}>{profile.handle}</span>
          </Link>
          <Link href="/settings" aria-current={path === "/settings" ? "page" : undefined} title="Ajustes" className={item}>
            <Settings className="size-5 shrink-0" aria-hidden />
            <span className={label}>Ajustes</span>
          </Link>
        </>
      ) : (
        <Link href="/signup" title="Elige tu nombre" className={item}>
          <Settings className="size-5 shrink-0" aria-hidden />
          <span className={`${label} truncate`}>Elige tu nombre</span>
        </Link>
      )}
      <SignOutButton label labelClassName={label} className={`${item} flex-row-reverse justify-end [&_svg]:size-5`} />
    </>
  );
}
