// La bandera de un país desde el sprite (public/flags/flags32.png, celdas de 32 px), escalada a `size` px: a 16 o 20 se
// ve nítida en pantallas 2x. Sin país (o uno que no está en el sprite), nada.
import { FLAG_ROW, isCountry } from "./flags";

export const countryName = (code: string) => new Intl.DisplayNames("es", { type: "region" }).of(code.toUpperCase()) ?? code;

export function Flag({ country, size = 16, className }: { country: string | null | undefined; size?: number; className?: string }) {
  if (!isCountry(country)) return null;
  return (
    <span
      role="img"
      aria-label={countryName(country)}
      title={countryName(country)}
      className={`inline-block shrink-0 bg-no-repeat align-middle ${className ?? ""}`}
      style={{ width: size, height: size, backgroundImage: "url(/flags/flags32.png)", backgroundSize: `${size}px auto`, backgroundPosition: `0 -${FLAG_ROW[country]! * size}px` }}
    />
  );
}
