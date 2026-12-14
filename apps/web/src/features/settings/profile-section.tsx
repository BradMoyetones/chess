"use client";
// Ajustes → Perfil: lo que es de este sitio (foto propia, handle, país, bio) y, al lado, la tarjeta de Crater ID para lo
// que se cambia allá (nombre, correo, contraseña, 2FA). La foto se encuadra en AvatarCrop y el servidor la vuelve a validar.
import { Check, ExternalLink, LoaderCircle, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { HANDLE_MAX_CHANGES, HANDLE_TEXT, sameHandle, sanitizeHandle } from "@/features/handles/handles";
import { useHandleCheck } from "@/features/handles/use-handle-check";
import { changeHandle, removeAvatar, saveProfile, uploadAvatar } from "@/features/profile/actions";
import { BIO_MAX } from "@/features/profile/avatar-image";
import { countryName, Flag } from "@/features/profile/flag";
import { FLAG_ROW } from "@/features/profile/flags";
import { UserAvatar } from "@/features/profile/user-avatar";
import { Note, SectionHeader } from "./ui";

export type ProfileForm = {
  handle: string;
  handleChanges: number;
  country: string | null;
  bio: string;
  image: string | null;
  ownAvatar: boolean;
  name: string;
  email: string;
  accountUrl: string | null;
};

const NONE = "none";
/** El recorte carga react-easy-crop solo al elegir una foto */
const AvatarCrop = dynamic(() => import("./avatar-crop").then((m) => m.AvatarCrop), { ssr: false });

export function ProfileSection({ form }: { form: ProfileForm }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (task: () => Promise<{ ok: boolean; error?: string }>, done: (msg: { tone: "ok" | "error"; text: string }) => void, okText: string) =>
    start(async () => {
      const r = await task();
      done(r.ok ? { tone: "ok", text: okText } : { tone: "error", text: r.error ?? "No se pudo guardar." });
      if (r.ok) router.refresh();
    });

  // Foto
  const file = useRef<HTMLInputElement>(null);
  const [photoMsg, setPhotoMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [cropping, setCropping] = useState<File>();
  const upload = (blob: Blob) =>
    new Promise<void>((done) => {
      const data = new FormData();
      data.set("file", blob);
      run(async () => (await uploadAvatar(data)), (m) => (setPhotoMsg(m), done()), "Foto actualizada.");
    });

  // Handle
  const [handle, setHandle] = useState(form.handle);
  const status = useHandleCheck(handle, form.handle);
  const caseOnly = sameHandle(handle, form.handle) && handle !== form.handle;
  const left = HANDLE_MAX_CHANGES - form.handleChanges;
  const [handleMsg, setHandleMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const canRename = caseOnly || (status === "free" && left > 0);
  const handleHint =
    status === "taken" || status === "reserved" || status === "invalid" || status === "short"
      ? HANDLE_TEXT[status]
      : caseOnly
        ? "Solo cambian las mayúsculas: no cuenta como cambio."
        : status === "free"
          ? left > 0 ? left - 1 === 0 ? `${HANDLE_TEXT.free} Será tu último cambio.` : `${HANDLE_TEXT.free} Te ${left - 1 === 1 ? "quedará 1 cambio" : `quedarán ${left - 1} cambios`}.` : "Ya usaste tus 3 cambios de nombre."
          : left > 0 ? `Puedes cambiarlo ${left} ${left === 1 ? "vez" : "veces"} más; las mayúsculas, siempre. Tu enlace viejo seguirá llevando a tu perfil.` : "Ya usaste tus 3 cambios; las mayúsculas sí puedes cambiarlas.";

  // País y bio
  const [country, setCountry] = useState(form.country ?? NONE);
  const [bio, setBio] = useState(form.bio);
  const [infoMsg, setInfoMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const countries = useMemo(() => Object.keys(FLAG_ROW).map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name, "es")), []);
  const infoDirty = country !== (form.country ?? NONE) || bio.trim() !== form.bio;

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-10">
        <section>
          <SectionHeader title="Foto" description="La de Crater ID, mientras no subas una propia para este sitio." />
          <div className="flex flex-wrap items-center gap-5">
            <UserAvatar person={{ handle: form.handle, image: form.image }} className="size-20 rounded-2xl text-3xl" />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={pending} onClick={() => file.current?.click()}>Subir foto</Button>
                {form.ownAvatar && (
                  <Button variant="ghost" disabled={pending} onClick={() => run(removeAvatar, setPhotoMsg, "Volviste a la foto de Crater ID.")}>Usar la de Crater ID</Button>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{form.ownAvatar ? "Usas una foto propia." : form.image ? "Usas la de Crater ID." : "Aún no tienes foto."} JPG, PNG o WebP; la encuadras antes de subirla.</p>
            </div>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => (setCropping(e.target.files?.[0]), (e.target.value = ""))} />
            {cropping && <AvatarCrop file={cropping} onSave={upload} onClose={() => setCropping(undefined)} onError={() => setPhotoMsg({ tone: "error", text: "No pudimos abrir esa imagen. Prueba con un JPG o PNG." })} />}
          </div>
          {photoMsg && <Note tone={photoMsg.tone}>{photoMsg.text}</Note>}
        </section>

        <section>
          <SectionHeader title="Nombre de usuario" description="Es como te ven en las partidas, la clasificación y tu enlace." />
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => (e.preventDefault(), canRename && run(() => changeHandle(handle), setHandleMsg, "Nombre de usuario actualizado."))}
          >
            <label htmlFor="handle" className="sr-only">Nombre de usuario</label>
            <div className="relative flex-1">
              <Input id="handle" value={handle} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => (setHandle(sanitizeHandle(e.target.value)), setHandleMsg(null))} aria-describedby="handle-hint" className="pe-9 font-semibold" />
              <span className="absolute inset-y-0 end-3 grid place-items-center"><Status status={status} caseOnly={caseOnly} /></span>
            </div>
            <Button type="submit" disabled={!canRename || pending}>Guardar</Button>
          </form>
          <p id="handle-hint" className="mt-2 text-sm text-muted-foreground">{handleHint}</p>
          {handleMsg && <Note tone={handleMsg.tone}>{handleMsg.text}</Note>}
        </section>

        <section>
          <SectionHeader title="Sobre ti" description="Tu bandera sale junto a tu nombre; la bio, en tu perfil." />
          <form className="flex flex-col gap-5" onSubmit={(e) => (e.preventDefault(), run(() => saveProfile({ country: country === NONE ? null : country, bio }), setInfoMsg, "Guardado."))}>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium" id="country-label">País</label>
              <Select value={country} onValueChange={(v) => setCountry(String(v))}>
                <SelectTrigger aria-labelledby="country-label" className="w-full sm:w-80">
                  <SelectValue>{(v: string) => (v === NONE ? "No mostrar" : <span className="flex items-center gap-2"><Flag country={v} />{countryName(v)}</span>)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No mostrar</SelectItem>
                  {countries.map((c) => (
                    <SelectItem key={c.code} value={c.code}><Flag country={c.code} />{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="bio" className="text-sm font-medium">Bio</label>
              <Textarea id="bio" value={bio} maxLength={BIO_MAX} rows={3} placeholder="Blitz por las noches. Siempre 1. d4." onChange={(e) => setBio(e.target.value)} />
              <p className="text-end text-xs text-muted-foreground tabular-nums">{bio.length} / {BIO_MAX}</p>
            </div>
            <Button type="submit" disabled={!infoDirty || pending} className="w-fit">Guardar</Button>
          </form>
          {infoMsg && <Note tone={infoMsg.tone}>{infoMsg.text}</Note>}
        </section>
      </div>

      <aside className="xl:sticky xl:top-10 xl:self-start">
        <div className="rounded-2xl bg-muted p-5">
          <p className="font-semibold">Tu cuenta Crater ID</p>
          <p className="mt-2 text-sm text-muted-foreground">Tu nombre, correo, contraseña y verificación en dos pasos se cambian en Crater ID. Este sitio los toma de ahí cada vez que entras.</p>
          <dl className="mt-4 grid gap-0.5 text-sm">
            <dt className="sr-only">Nombre</dt>
            <dd className="font-medium">{form.name}</dd>
            <dt className="sr-only">Correo</dt>
            <dd className="truncate text-muted-foreground">{form.email}</dd>
          </dl>
          {form.accountUrl && (
            <a href={form.accountUrl} target="_blank" rel="noreferrer" className={buttonVariants({ className: "mt-5 w-full" })}>
              Abrir Crater ID <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}

function Status({ status, caseOnly }: { status: ReturnType<typeof useHandleCheck>; caseOnly: boolean }) {
  if (status === "checking") return <LoaderCircle aria-hidden className="size-4 animate-spin text-muted-foreground" />;
  if (status === "free" || caseOnly) return <Check aria-hidden className="size-4 text-emerald-500" strokeWidth={3} />;
  if (status === "taken" || status === "reserved" || status === "invalid") return <X aria-hidden className="size-4 text-destructive" />;
  return null;
}
