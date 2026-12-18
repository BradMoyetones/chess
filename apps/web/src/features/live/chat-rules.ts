// Lo que comparten el chat de partida y su acción de reportar: los motivos de un reporte y cómo se
// anota en el registro la respuesta a una oferta. Fuera del archivo "use server" (ahí solo van funciones).
import type { LogLine } from "./use-live-game";

/** Motivos de un reporte desde el chat de partida, con su texto */
export const REPORT_REASONS = { offensive: "Lenguaje ofensivo", spam: "Spam o publicidad", cheating: "Sospecha de trampas", other: "Otro motivo" } as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const isReportReason = (r: unknown): r is ReportReason => typeof r === "string" && Object.hasOwn(REPORT_REASONS, r);

/** Un rechazo se suma a la línea de su oferta («ana ofreció tablas · rechazadas»); sin ella (llegó antes de entrar), va aparte */
export function answerLog(log: readonly LogLine[], offer: string, suffix: string, alone: string, at: number): readonly LogLine[] {
  const i = log.map((l) => l.text).lastIndexOf(offer);
  return i < 0 ? [...log, { at, text: alone }] : log.map((l, j) => (j === i ? { ...l, text: offer + suffix } : l));
}
