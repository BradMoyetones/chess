// Los sonidos del tablero: un archivo por evento en el pack elegido (catalog.json → soundSets). Se decodifican una vez
// con WebAudio y suenan sin demora; el navegador solo deja sonar tras un gesto, que siempre hay (una jugada, «Jugar»).
import { soundSrc, type SoundName } from "../themes/catalog.ts";

/** El sonido de una jugada por su SAN, con la prioridad de chess.com: jaque, coronación, enroque, captura, jugada */
export function soundForMove(san: string): SoundName {
  if (/[+#]/.test(san)) return "check";
  if (san.includes("=")) return "promote";
  if (san.startsWith("O-O")) return "castle";
  return san.includes("x") ? "capture" : "move";
}

let context: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

const load = (url: string) => {
  let buffer = buffers.get(url);
  if (!buffer) {
    buffer = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => context!.decodeAudioData(data))
      .catch(() => null); // sin sonido antes que un error en pantalla
    buffers.set(url, buffer);
  }
  return buffer;
};

export function playSound(set: string, name: SoundName): void {
  if (typeof window === "undefined") return;
  context ??= new AudioContext();
  void context.resume();
  void load(soundSrc(set, name)).then((buffer) => {
    if (!buffer || !context) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  });
}
