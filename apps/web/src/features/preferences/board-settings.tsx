"use client";
// El engranaje junto al tablero (como chess.com): los ajustes por pestañas, aplicados al momento en el tablero de atrás.
// Con sesión se guardan en la cuenta; sin ella, en este navegador.
import { Settings } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SettingsFields } from "./fields";
import { TABS, type Tab } from "./preferences";

// after: 40 px para el dedo alrededor del icono de 24
export function BoardSettings({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Ajustes del tablero" className={`grid size-6 place-items-center rounded-md after:absolute after:-inset-2 text-muted-foreground transition-colors hover:text-foreground ${className ?? ""}`}>
        <Settings className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ajustes</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="board" className="min-h-0 flex-1">
          <TabsList className="w-full">
            {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
              <TabsTrigger key={t} value={t}>{TABS[t]}</TabsTrigger>
            ))}
          </TabsList>
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
            <TabsContent key={t} value={t} className="-mx-1 min-h-0 overflow-y-auto px-1 pt-2">
              <SettingsFields tab={t} />
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
