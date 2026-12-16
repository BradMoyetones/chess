"use client";
// Compartir (7.7): el enlace, el PGN, una imagen de la posición y su FEN. Quien la usa pone su propio botón (el del panel
// o el icono de la barra del teléfono) y llama a share(): en el teléfono abre la hoja de compartir del sistema; si no
// la hay, o en escritorio, este diálogo.
import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePreferences } from "@/features/preferences/provider";
import { Switch } from "@/features/settings/ui";
import { btn } from "@/features/shell/panel";
import { boardThemeOf, pieceSetOf } from "@/features/themes/catalog";
import { boardPng, type BoardPicture } from "./board-image";

export type ShareSource = BoardPicture & {
  /** «Compartir partida», «Compartir análisis» */
  readonly title: string;
  /** URL absoluta; sin ella (contra un bot) no hay pestaña Enlace */
  readonly link: string | null;
  readonly pgn: (clocks: boolean) => Promise<string>;
  /** Si el PGN trae relojes que se puedan quitar */
  readonly clocks: boolean;
  readonly fen: string;
  /** Nombre de los archivos, sin extensión: chess_Ab12Cd34 */
  readonly name: string;
};

const download = (blob: Blob, filename: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

export function useShare(source: ShareSource): { share: () => void; dialog: ReactNode } {
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const share = async () => {
    if (mobile && typeof navigator.share === "function") {
      try {
        if (source.link) return await navigator.share({ title: source.title, url: source.link });
        const file = new File([await source.pgn(true)], `${source.name}.pgn`, { type: "application/x-chess-pgn" });
        if (navigator.canShare?.({ files: [file] })) return await navigator.share({ title: source.title, files: [file] });
      } catch (error) {
        if ((error as Error).name === "AbortError") return; // la persona cerró la hoja
      }
    }
    setOpen(true);
  };
  return { share: () => void share(), dialog: <ShareDialog open={open} onOpenChange={setOpen} source={source} /> };
}

function ShareDialog({ open, onOpenChange, source }: { open: boolean; onOpenChange: (open: boolean) => void; source: ShareSource }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (what: string, data: string | Blob) => {
    await (typeof data === "string" ? navigator.clipboard.writeText(data) : navigator.clipboard.write([new ClipboardItem({ [data.type]: data })]));
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 1500);
  };
  const label = (what: string, text = "Copiar") => (copied === what ? "Copiado" : text);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>{source.title}</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue={source.link ? "link" : "pgn"} className="min-h-0 flex-1">
          <TabsList className="w-full">
            {source.link && <TabsTrigger value="link">Enlace</TabsTrigger>}
            <TabsTrigger value="pgn">PGN</TabsTrigger>
            <TabsTrigger value="image">Imagen</TabsTrigger>
            <TabsTrigger value="fen">FEN</TabsTrigger>
          </TabsList>
          {source.link && (
            <TabsContent value="link" className="pt-2">
              <div className="flex gap-2">
                <Input aria-label="Enlace" value={source.link} readOnly onFocus={(e) => e.target.select()} />
                <button type="button" className={btn.ghost} onClick={() => copy("link", source.link!)}>{label("link")}</button>
              </div>
            </TabsContent>
          )}
          <TabsContent value="pgn" className="min-h-0 pt-2">
            <PgnTab source={source} copy={copy} label={label} />
          </TabsContent>
          <TabsContent value="image" className="pt-2">
            <ImageTab source={source} copy={copy} label={label} />
          </TabsContent>
          <TabsContent value="fen" className="pt-2">
            <div className="flex gap-2">
              <Input aria-label="FEN" value={source.fen} readOnly onFocus={(e) => e.target.select()} className="font-mono text-xs" />
              <button type="button" className={btn.ghost} onClick={() => copy("fen", source.fen)}>{label("fen")}</button>
            </div>
            <a href={`/editor?fen=${encodeURIComponent(source.fen)}`} className="mt-3 inline-block text-sm font-medium text-muted-foreground hover:text-foreground">Abrir en el editor</a>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

type TabProps = { source: ShareSource; copy: (what: string, data: string | Blob) => Promise<void>; label: (what: string, text?: string) => string };

function PgnTab({ source, copy, label }: TabProps) {
  const [clocks, setClocks] = useState(true);
  const [pgn, setPgn] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    source.pgn(clocks).then((text) => live && setPgn(text), () => live && setPgn(""));
    return () => void (live = false);
  }, [source, clocks]);
  return (
    <div className="grid gap-3">
      <pre aria-label="PGN" className="max-h-[min(50dvh,360px)] overflow-auto rounded-xl bg-(--card-muted) p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {pgn === null ? "Preparando…" : pgn || "No se pudo preparar el PGN."}
      </pre>
      <div className="flex flex-wrap items-center gap-2">
        {source.clocks && (
          <label className="flex items-center gap-2.5 text-sm">
            <Switch checked={clocks} onChange={setClocks} label="Relojes de cada jugada" /> Relojes de cada jugada
          </label>
        )}
        <span className="ms-auto flex gap-2">
          <button type="button" className={btn.ghost} disabled={!pgn} onClick={() => pgn && copy("pgn", pgn)}>{label("pgn")}</button>
          <button type="button" className={btn.primary} disabled={!pgn} onClick={() => pgn && download(new Blob([pgn], { type: "application/x-chess-pgn" }), `${source.name}.pgn`)}>Descargar .pgn</button>
        </span>
      </div>
    </div>
  );
}

function ImageTab({ source, copy, label }: TabProps) {
  const { prefs } = usePreferences();
  const [png, setPng] = useState<{ blob: Blob; url: string } | null | "error">(null);
  useEffect(() => {
    let live = true, url = "";
    boardPng(source, boardThemeOf(prefs.boardTheme), pieceSetOf(prefs.pieceSet)).then(
      (blob) => live && setPng({ blob, url: (url = URL.createObjectURL(blob)) }),
      () => live && setPng("error"),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source, prefs.boardTheme, prefs.pieceSet]);
  const ready = png && png !== "error" ? png : null;
  return (
    <div className="grid gap-3">
      <div className="mx-auto grid aspect-square w-full max-w-[320px] place-items-center overflow-hidden rounded-xl bg-(--card-muted) text-sm text-muted-foreground">
        {ready ? <img src={ready.url} alt="La posición" className="size-full" /> : png === "error" ? "No se pudo crear la imagen." : "Preparando…"}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={btn.ghost} disabled={!ready} onClick={() => ready && copy("image", ready.blob)}>{label("image")}</button>
        <button type="button" className={btn.primary} disabled={!ready} onClick={() => ready && download(ready.blob, `${source.name}.png`)}>Descargar .png</button>
      </div>
    </div>
  );
}
