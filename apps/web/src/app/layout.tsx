import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { site } from "@/config/site";
import { InboxProvider } from "@/features/notifications/inbox";
import "./globals.css";

// Mona Sans (OFL), la misma de Koma: básico latino aquí y el resto del latino en -Ext, que solo baja si se usa
const mona = localFont({
  src: [{ path: "../fonts/MonaSans.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-mona",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+20AC, U+2122, U+2190-2193, U+2212" }],
});
const monaExt = localFont({
  src: [{ path: "../fonts/MonaSans-Ext.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-mona-ext",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-024F, U+0300-0338, U+1E00-1EFF, U+20A0-20AB, U+20AD-20BF" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

// cover: la página llega bajo la muesca y la barra de inicio del iPhone; env(safe-area-inset-*) da el margen (el body a
// los lados y la barra fija de las vistas de juego abajo)
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: site.themeColor }, { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" }],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: next-themes agrega .dark antes de hidratar (como Koma)
    <html lang="es" className={`${mona.variable} ${monaExt.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col ps-[env(safe-area-inset-left)] pe-[env(safe-area-inset-right)]">
        <ThemeProvider>
          {/* El canal personal vive aquí y no en cada página: navegar no lo corta ni parpadea la presencia */}
          <InboxProvider>{children}</InboxProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
