"use client";

// Avisos breves tras una acción («Cambios guardados»). El de shadcn sobre sonner, con el aviso de Koma: vidrio, radio de
// 12 px, letra de 14 px y abajo al centro. Los `!` ganan a los estilos de sonner ([data-sonner-toast][data-styled]).
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { useTheme } from "next-themes";
import type * as React from "react";
import { useEffect } from "react";
import { toast, Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();
  // El aviso que dejó una acción antes de recargar la página entera (toastAfterReload)
  useEffect(() => {
    const text = sessionStorage.getItem(AFTER_RELOAD);
    if (text) (sessionStorage.removeItem(AFTER_RELOAD), toast.success(text));
  }, []);

  return (
    <Sonner
      theme={theme as NonNullable<ToasterProps["theme"]>}
      position="bottom-center"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--glass)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "transparent",
          "--border-radius": "12px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "cn-toast gap-3! px-4! py-2.5! text-sm! [backdrop-filter:var(--glass-filter)]! [box-shadow:var(--glass-edge),var(--glass-shadow)]!",
        },
      }}
      {...props}
    />
  );
};

const AFTER_RELOAD = "toast-after-reload";
/** Un aviso de éxito que sobrevive a una recarga entera (salir, eliminar la cuenta) */
const toastAfterReload = (text: string) => sessionStorage.setItem(AFTER_RELOAD, text);

// toast sale de aquí: las apps no dependen de sonner
export { toast, toastAfterReload, Toaster };
