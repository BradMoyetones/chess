// Límite de peticiones por IP (copiado de Koma, features/links/rate-limit.ts).
// shortcut: en memoria del proceso; con varias instancias hace falta un contador compartido (Redis/KV) al desplegar varias instancias.

const hits = new Map<string, number[]>();

/** true si la IP todavía puede hacer otra petición en la ventana */
export function allow(ip: string, limit: number, windowMs = 60_000, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 10_000) hits.delete(hits.keys().next().value!); // no crecer sin límite
  return true;
}

export const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
