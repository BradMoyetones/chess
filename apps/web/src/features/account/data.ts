// «Tus datos» (Ajustes → Cuenta): todo lo que Chess guarda de una persona, salvo sus partidas (van en PGN) y lo que es
// de la sesión (tokens de Crater ID). Solo servidor.
import { avatar, block, db, follow, gameChat, handleHistory, notification, puzzleAttempt, rating, report, user, userProfile } from "@chess/db";
import { asc, eq } from "drizzle-orm";
import { imageInfo } from "@/features/profile/avatar-image";
import { peopleByIds } from "@/features/profile/people";

export async function accountData(u: string) {
  const [[account], [profile], names, [photo], ratings, puzzles, following, followers, blocked, notices, messages, reports] = await Promise.all([
    db.select({ name: user.name, email: user.email, createdAt: user.createdAt }).from(user).where(eq(user.id, u)),
    db.select().from(userProfile).where(eq(userProfile.userId, u)),
    db.select({ handle: handleHistory.handle, until: handleHistory.createdAt }).from(handleHistory).where(eq(handleHistory.userId, u)).orderBy(asc(handleHistory.createdAt)),
    db.select().from(avatar).where(eq(avatar.userId, u)),
    db.select({ category: rating.category, rating: rating.rating, deviation: rating.deviation, volatility: rating.volatility, games: rating.games, updatedAt: rating.updatedAt }).from(rating).where(eq(rating.userId, u)),
    db.select({ puzzle: puzzleAttempt.puzzleId, win: puzzleAttempt.win, ratingAfter: puzzleAttempt.ratingAfter, at: puzzleAttempt.createdAt }).from(puzzleAttempt).where(eq(puzzleAttempt.userId, u)).orderBy(asc(puzzleAttempt.createdAt)),
    db.select({ id: follow.targetId, since: follow.createdAt }).from(follow).where(eq(follow.userId, u)),
    db.select({ id: follow.userId, since: follow.createdAt }).from(follow).where(eq(follow.targetId, u)),
    db.select({ id: block.targetId, since: block.createdAt }).from(block).where(eq(block.userId, u)),
    db.select({ kind: notification.kind, actor: notification.actorId, game: notification.gameId, readAt: notification.readAt, at: notification.createdAt }).from(notification).where(eq(notification.userId, u)).orderBy(asc(notification.createdAt)),
    db.select({ game: gameChat.gameId, text: gameChat.text, at: gameChat.createdAt }).from(gameChat).where(eq(gameChat.userId, u)).orderBy(asc(gameChat.createdAt)),
    db.select({ target: report.targetId, game: report.gameId, reason: report.reason, at: report.createdAt }).from(report).where(eq(report.reporterId, u)).orderBy(asc(report.createdAt)),
  ]);
  const people = await peopleByIds([...new Set([...following, ...followers, ...blocked].map((f) => f.id).concat(notices.map((n) => n.actor), reports.map((r) => r.target)))]);
  const handle = (id: string) => people.get(id)?.handle ?? null;
  const person = ({ id, since }: { id: string; since: Date }) => ({ handle: handle(id), since });
  return {
    exportedAt: new Date(),
    account: account ?? null,
    profile: profile && {
      handle: profile.handle,
      country: profile.country,
      bio: profile.bio,
      showName: profile.showName,
      handleChanges: profile.handleChanges,
      puzzleRating: profile.puzzleRating,
      lastSeenAt: profile.lastSeenAt,
      createdAt: profile.createdAt,
    },
    previousHandles: names,
    photo: photo ? `data:${imageInfo(photo.image)?.type ?? "application/octet-stream"};base64,${photo.image.toString("base64")}` : null,
    settings: profile?.preferences ?? {},
    ratings,
    puzzles,
    following: following.map(person),
    followers: followers.map(person),
    blocked: blocked.map(person),
    notifications: notices.map(({ actor, ...n }) => ({ ...n, from: handle(actor) })),
    messages,
    reports: reports.map(({ target, ...r }) => ({ ...r, about: handle(target) })),
  };
}
