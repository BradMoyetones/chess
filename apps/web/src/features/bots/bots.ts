// Catálogo de bots de la v3 (apps/chess-test/src/data/bots.ts): fuerza por Skill Level y profundidad de Stockfish,
// y una pausa para que no respondan al instante.
export type Bot = {
  readonly id: string;
  readonly name: string;
  readonly rating: number;
  readonly skill: number;
  readonly depth: number;
  readonly thinkMs: number;
  readonly description: string;
};

const bot = (name: string, rating: number, skill: number, depth: number, thinkMs: number, description: string): Bot => ({
  id: `bot-${rating}`, name, rating, skill, depth, thinkMs, description,
});

export const BOTS: readonly Bot[] = [
  bot("Martin", 250, 0, 1, 1500, "Martin acaba de descubrir cómo se mueven las piezas. Ideal para empezar."),
  bot("Elani", 400, 1, 1, 1400, "Elani sabe cómo hacer jaque mate con dos torres. Es entusiasta pero descuidada."),
  bot("Jimmy", 600, 2, 2, 1200, "Jimmy conoce algunas aperturas básicas, pero suele regalar piezas sin darse cuenta."),
  bot("Aaron", 850, 4, 3, 1100, "A Aaron le encanta sacar la dama muy rápido al tablero. Juega rápido y al ataque."),
  bot("Laura", 1100, 5, 5, 1000, "Laura está practicando tácticas y sabe aprovechar clavadas y descubiertas simples."),
  bot("Antonio", 1400, 7, 8, 800, "Antonio juega un ajedrez posicional sólido, rara vez comete errores graves."),
  bot("Isabel", 1800, 11, 10, 600, "Isabel es una jugadora sumamente agresiva. ¡Cuidado con sus sacrificios tácticos!"),
  bot("Noam", 2200, 15, 14, 400, "Noam es un Maestro. Penalizará de inmediato cualquier imprecisión posicional que cometas."),
  bot("Danya", 2600, 18, 18, 200, "Gran Maestro Internacional. Te calculará 15 movimientos por adelantado en 2 segundos."),
  bot("Stockfish Pro", 3200, 20, 20, 100, "Juega a la perfección matemática. Máquina pura. Prácticamente invencible."),
];

export const botOf = (id: string | undefined): Bot | undefined => BOTS.find((b) => b.id === id);

/** Iniciales para el avatar: «Stockfish Pro» → «SP» */
export const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
