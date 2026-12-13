import type { Metadata } from "next";
import { Suspense } from "react";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { PuzzleBoard } from "@/features/puzzles/puzzle-board";
import { nextPuzzle } from "@/features/puzzles/puzzles";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Puzzles", description: "Puzzles de la base abierta de Lichess, elegidos según tu rating." };

const GUEST_RATING = 1500;

export default function PuzzlesPage() {
  return (
    <AppShell path="/puzzles">
      <Suspense>
        <Puzzle />
      </Suspense>
    </AppShell>
  );
}

async function Puzzle() {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  const rating = profile?.puzzleRating ?? GUEST_RATING;
  const p = await nextPuzzle(profile ? profile.userId : null, rating);
  if (!p) return <p className="p-8 text-muted-foreground">Todavía no hay puzzles cargados.</p>;
  // key: «Siguiente» refresca la página y llega otro puzzle, que monta un tablero nuevo
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <PuzzleBoard key={p.id} data={{ id: p.id, fen: p.fen, moves: p.moves, rating: p.rating }} rating={rating} signedIn={!!profile} />
    </PreferencesProvider>
  );
}
