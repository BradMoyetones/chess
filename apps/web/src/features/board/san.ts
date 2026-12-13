// Notación en español: R rey, D dama, T torre, A alfil, C caballo. En SAN las mayúsculas solo son piezas (O-O aparte).
const ES: Record<string, string> = { K: "R", Q: "D", R: "T", B: "A", N: "C" };

export const sanEs = (san: string) => san.replace(/[KQRBN]/g, (c) => ES[c]!);
