"use client";
// Scroll con inercia en la landing (Lenis, con la misma configuración que getartcraft.com): el remolino lee scrollY,
// así que también hereda el impulso. Con movimiento reducido no se activa.
// naiveDimensions: Lenis guarda scrollHeight en caché y solo lo renueva si un ResizeObserver ve cambiar <html> (con
// 250 ms de debounce); si el contenido crece por otra vía, el límite queda viejo y el scroll se detiene antes del final.
// Así lee el límite en vivo (scrollHeight − clientHeight) en cada cálculo.
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

export function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: true, autoRaf: true, naiveDimensions: true });
    return () => lenis.destroy();
  }, []);
  return null;
}
