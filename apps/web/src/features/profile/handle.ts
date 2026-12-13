/** Letras sin acentos, números, guion y guion bajo; empieza por letra o número; de 3 a 20. Único sin mirar mayúsculas. */
export const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,19}$/;

export function checkHandle(raw: string): { ok: true; handle: string } | { ok: false; message: string } {
  const handle = raw.trim();
  if (handle.length < 3 || handle.length > 20) return { ok: false, message: "Usa de 3 a 20 caracteres." };
  if (!HANDLE.test(handle)) return { ok: false, message: "Solo letras sin acentos, números, guion y guion bajo; empieza por letra o número." }
  return { ok: true, handle };
}
