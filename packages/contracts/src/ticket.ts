// El ticket para entrar a `realtime`: lo firma Next (que conoce la sesión) y lo comprueba el socket al conectar. No se
// comparten cookies entre los dos dominios. Es payload.firma en base64url con HMAC-SHA256 y caduca en 60 s; solo servidor.
import { createHmac, timingSafeEqual } from "node:crypto";

export type TicketUser = { readonly sub: string; readonly name: string };

const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function signTicket(user: TicketUser, secret: string, now = Date.now(), ttlMs = 60_000): string {
  if (secret.length < 32) throw new Error("REALTIME_SECRET demasiado corto (mínimo 32 caracteres)");
  const data = Buffer.from(JSON.stringify({ sub: user.sub, name: user.name, exp: now + ttlMs })).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

/** El usuario del ticket si la firma es buena y no caducó; si no, null */
export function verifyTicket(ticket: string, secret: string, now = Date.now()): TicketUser | null {
  const [data, mac, extra] = ticket.split(".");
  if (!data || !mac || extra !== undefined) return null;
  const expected = Buffer.from(sign(data, secret)), given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { sub, name, exp } = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as { sub?: unknown; name?: unknown; exp?: unknown };
    if (typeof sub !== "string" || typeof name !== "string" || typeof exp !== "number" || exp < now) return null;
    return { sub, name };
  } catch {
    return null;
  }
}
