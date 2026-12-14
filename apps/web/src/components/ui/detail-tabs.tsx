"use client";

// Las pestañas de una ficha (copiado de crater-id: packages/ui/src/components/detail-tabs.tsx; en Chess, Ajustes), como los ajustes de un
// proyecto en Vercel. La pestaña va en la URL (?tab=)
// para compartirla y para volver a ella después de entrar otra vez; cambiarla no recarga nada (replaceState: «atrás»
// vuelve a la lista). La primera es la de entrada y no se escribe en la URL.
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type ReactNode, useEffect, useRef, useState } from "react";

export interface DetailTab {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

/** initialTab: la de ?tab=; cualquier otra cosa es la primera */
export function DetailTabs({ tabs, initialTab }: { tabs: DetailTab[]; initialTab: string | undefined }) {
  const first = tabs[0]?.value ?? "";
  const [tab, setTab] = useState(() => tabs.find(({ value }) => value === initialTab)?.value ?? first);

  const list = useRef<HTMLDivElement>(null);
  // Al llegar con ?tab=danger en el celular, la pestaña activa se desliza a la vista
  useEffect(() => {
    list.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, []);

  function select(next: string) {
    setTab(next);
    window.history.replaceState(null, "", next === first ? window.location.pathname : `?tab=${next}`);
  }

  return (
    <Tabs
      value={tab}
      onValueChange={(value: string) => {
        select(value);
      }}
      className="gap-6"
    >
      {/* En el celular no caben todas: la fila se desliza a lo ancho de la pantalla, sin barra y con el borde que se
          desvanece (scroll-fade de shadcn) para que se note que hay más. contain: su ancho no empuja el de la página */}
      <div
        ref={list}
        className="-mx-4 overflow-x-auto px-4 no-scrollbar scroll-fade-x [contain:inline-size] sm:mx-0 sm:px-0"
      >
        <TabsList variant="line" className="min-w-full justify-start border-b">
          {tabs.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="flex-none px-2.5 sm:px-3"
              onClick={(event) => {
                event.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
              }}
            >
              {label}
            </TabsTrigger>
          ))}
          {/* El margen del final al deslizar: el padding del contenedor no cuenta en lo que se desborda */}
          <span aria-hidden className="w-4 flex-none sm:hidden" />
        </TabsList>
      </div>
      {tabs.map(({ value, content }) => (
        <TabsContent key={value} value={value}>
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
