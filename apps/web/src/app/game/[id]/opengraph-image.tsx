import { notFound } from "next/navigation";
import { getGameCard } from "@/features/live/game-card";
import { gameImage, ogAlt, ogSize, ogType } from "@/features/seo/og";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

// La posición final (o la de ahora), los dos jugadores con su Elo, el resultado y el ritmo
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const card = await getGameCard((await params).id);
  if (!card) notFound();
  return gameImage(card);
}
