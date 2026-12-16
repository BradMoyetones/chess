import { notFound } from "next/navigation";
import { countGames, getCurrentRatings } from "@/features/profile/history";
import { getPerson } from "@/features/profile/people";
import { provisional, TRACKS } from "@/features/profile/tracks";
import { ogAlt, ogSize, ogType, profileImage } from "@/features/seo/og";
import { getProfileByHandle } from "@/features/social/queries";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

// Foto, nombre, bandera, partidas y ratings de Bala, Blitz, Rápida y Puzzles (los de la propuesta)
export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const profile = await getProfileByHandle(decodeURIComponent((await params).handle));
  const person = profile && (await getPerson(profile.userId));
  if (!profile || !person) notFound();
  const [games, current] = await Promise.all([countGames(profile.userId), getCurrentRatings(profile.userId)]);
  const rating = (t: "bullet" | "blitz" | "rapid") => {
    const r = current.rows.find((x) => x.category === t);
    return r ? `${Math.round(r.rating)}${provisional(r.deviation) ? "?" : ""}` : "—";
  };
  return profileImage({
    person,
    games,
    since: profile.createdAt,
    ratings: [[TRACKS.bullet, rating("bullet")], [TRACKS.blitz, rating("blitz")], [TRACKS.rapid, rating("rapid")], [TRACKS.puzzles, String(current.puzzles ?? "—")]],
  });
}
