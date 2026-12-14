// Â¿Pantalla de celular? (menos de 768 px, el md de Tailwind): ahÃ­ la barra lateral va en un panel. Sigue al navegador con
// matchMedia, sin estado propio; en el servidor, escritorio.
import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 1023px)"; // Chess: la barra lateral sale desde lg; debajo, la cabecera de vidrio

function subscribe(onChange: () => void) {
  const query = matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
}
