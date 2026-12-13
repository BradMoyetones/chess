/** Solo rutas internas: evita redirecciones abiertas con ?next=https://… (y //x o /\x, que el navegador lee como otro host) */
export const safeNext = (next: string | null | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : "/play");
