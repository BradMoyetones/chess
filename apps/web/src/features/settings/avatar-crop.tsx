"use client";
// Recorte de la foto antes de subirla, como en Koma (react-easy-crop, ~7 KB): se arrastra, se acerca y se ve el cuadro
// tal como queda. Sale de 256 px en WebP (PNG si el navegador no codifica WebP); el servidor la vuelve a validar.
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** Lado del resultado: de sobra para los 96 px del perfil en pantallas densas, y liviano en la base */
const SIDE = 256;
const MAX_ZOOM = 4;

async function cropped(file: Blob, a: Area): Promise<Blob> {
  const bmp = await createImageBitmap(file); // ya girada según su EXIF, como la muestra el recorte
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  canvas.getContext("2d")!.drawImage(bmp, a.x, a.y, a.width, a.height, 0, 0, SIDE, SIDE);
  bmp.close();
  const blob = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.86));
  const webp = await blob("image/webp");
  if (webp?.type === "image/webp") return webp;
  const png = await blob("image/png");
  if (!png) throw new Error("sin imagen");
  return png;
}

export function AvatarCrop({ file, onSave, onClose, onError }: { file: File; onSave: (image: Blob) => Promise<void>; onClose: () => void; onError: () => void }) {
  const [src, setSrc] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    let alive = true;
    // Un formato que el navegador no abre (HEIC) se sabe aquí, no con el recorte en blanco
    createImageBitmap(file).then((bmp) => (bmp.close(), alive && setSrc(url)), () => alive && (onError(), onClose()));
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar de foto
  }, [file]);

  async function save() {
    if (!area) return;
    setBusy(true);
    try {
      await onSave(await cropped(file, area));
    } catch {
      onError();
    }
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <div>
          <DialogTitle className="text-lg font-semibold">Ajusta tu foto</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">Arrástrala y acércala hasta que quede como quieres.</DialogDescription>
        </div>
        <div className="relative h-72 overflow-hidden rounded-2xl bg-muted sm:h-80">
          {src && (
            <Cropper image={src} crop={crop} zoom={zoom} maxZoom={MAX_ZOOM} aspect={1} showGrid={false} style={{ cropAreaStyle: { borderRadius: 24 } }}
              onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setArea(pixels)} />
          )}
        </div>
        <div className="flex items-center gap-3 text-muted-foreground">
          <ZoomOut className="size-4 flex-none" aria-hidden />
          <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Acercar"
            className="h-6 w-full cursor-pointer rounded-full accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />
          <ZoomIn className="size-4 flex-none" aria-hidden />
          <Button variant="ghost" size="icon" aria-label="Volver a empezar" title="Volver a empezar" onClick={() => (setCrop({ x: 0, y: 0 }), setZoom(1))}><RotateCcw /></Button>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
          <Button disabled={!area || busy} onClick={save}>{busy ? "Guardando…" : "Usar esta foto"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
