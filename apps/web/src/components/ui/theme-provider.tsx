"use client";

// Claro, oscuro o el del sistema con next-themes, como indica shadcn: pone la clase .dark (y color-scheme) antes del
// primer pintado y recuerda la elección en localStorage («theme», la misma clave de antes).
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import type { ComponentProps } from "react";

function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange {...props} />
  );
}

// useTheme sale de aquí para que las apps lean y cambien el tema sin depender de next-themes
export { ThemeProvider, useTheme };
