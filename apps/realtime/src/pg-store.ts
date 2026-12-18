// Las partidas en Postgres (tablas game y rating de @chess/db). Cada jugada se guarda al momento; al terminar, resultado
// y ratings van en una sola transacción, con la fila de la partida bloqueada para que un final no se cuente dos veces.
import { categoryOf, currentDeviation, INBOX_CHANNEL, inboxPayload, isProvisional, newGameId } from "@chess/contracts";
import { block, db, follow, game, gameChat, listen, rating, user, userProfile } from "@chess/db";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { NEW_PLAYER, update, type Glicko } from "./glicko.ts";
import type { GameRecord, GameStore, Player, Ratings, Termination } from "./store.ts";

export function pgStore(): GameStore {
  return {
    async load(id) {
      const [g] = await db.select().from(game).where(eq(game.id, id));
      const ended = g?.status === "ended";
      // Un asiento vacío solo puede quedar en una terminada: era de una cuenta que se eliminó (7.9)
      if (!g || g.status === "open" || (!ended && (!g.whiteId || !g.blackId))) return null;
      const ids = [g.whiteId, g.blackId].filter((x): x is string => !!x);
      const category = categoryOf({ base: g.base, increment: g.increment });
      const [profiles, ratings] = await Promise.all([
        // Un invitado no tiene perfil: su nombre es el de Better Auth («Invitado-XXXX»)
        db.select({ userId: user.id, handle: userProfile.handle, name: user.name, guest: user.isAnonymous }).from(user).leftJoin(userProfile, eq(userProfile.userId, user.id)).where(inArray(user.id, ids)),
        db.select().from(rating).where(and(inArray(rating.userId, ids), eq(rating.category, category))),
      ]);
      const player = (userId: string | null, before: number | null): Player => {
        // id vacío: no coincide con nadie, así nadie juega por ese asiento ni recibe su revancha
        if (!userId) return { id: "", name: "Cuenta eliminada", rating: before, provisional: false };
        const row = ratings.find((x) => x.userId === userId), r: Glicko = row ?? NEW_PLAYER;
        // Una partida terminada muestra el rating con el que se jugó
        const p = profiles.find((x) => x.userId === userId);
        if (p?.guest) return { id: userId, name: p.name, rating: null, provisional: false, guest: true };
        return { id: userId, name: p?.handle ?? "—", rating: before ?? Math.round(r.rating), provisional: row ? isProvisional(row) : true };
      };
      return {
        id,
        white: player(g.whiteId, ended ? g.whiteRating : null),
        black: player(g.blackId, ended ? g.blackRating : null),
        timeControl: { base: g.base, increment: g.increment },
        rated: g.rated,
        moves: g.moves ? g.moves.split(" ") : [],
        ...(g.lastMoveAt && g.whiteMs !== null && g.blackMs !== null ? { clock: { white: g.whiteMs, black: g.blackMs, at: g.lastMoveAt.getTime() } } : {}),
        ...(ended
          ? {
              outcome: {
                result: g.result as NonNullable<GameRecord["outcome"]>["result"],
                termination: (g.termination ?? "abort") as Termination,
                ratings:
                  g.whiteRating !== null && g.whiteRatingAfter !== null && g.blackRating !== null && g.blackRatingAfter !== null
                    ? { white: { before: g.whiteRating, after: g.whiteRatingAfter }, black: { before: g.blackRating, after: g.blackRatingAfter } }
                    : null,
              },
            }
          : {}),
      };
    },

    async saveMove(id, uci, clock, mover) {
      await db
        .update(game)
        .set({
          moves: sql`case when ${game.moves} = '' then ${uci} else ${game.moves} || ' ' || ${uci} end`,
          whiteMs: Math.round(clock.white),
          blackMs: Math.round(clock.black),
          clocks: sql`array_append(${game.clocks}, ${Math.round(clock[mover])}::integer)`,
          lastMoveAt: new Date(),
        })
        .where(and(eq(game.id, id), eq(game.status, "playing")));
    },

    async finish(id, result, termination) {
      return db.transaction(async (tx) => {
        const [g] = await tx.select().from(game).where(eq(game.id, id)).for("update");
        if (!g || g.status !== "playing" || !g.whiteId || !g.blackId) return null; // ya contado o no es una partida en juego
        let ratings: Ratings | null = null;
        if (g.rated && termination !== "abort" && result !== "*") {
          const category = categoryOf({ base: g.base, increment: g.increment });
          const rows = await tx.select().from(rating).where(and(inArray(rating.userId, [g.whiteId, g.blackId]), eq(rating.category, category))).for("update");
          // La desviación de hoy, no la guardada: quien estuvo meses sin jugar mueve más su rating (Glicko-2, como lichess)
          const today = (r: (typeof rows)[number] | undefined): Glicko => (r ? { ...r, deviation: currentDeviation(r) } : NEW_PLAYER);
          const w = today(rows.find((r) => r.userId === g.whiteId)), b = today(rows.find((r) => r.userId === g.blackId));
          const score = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
          const w2 = update(w, [{ opponent: b, score }]), b2 = update(b, [{ opponent: w, score: 1 - score }]);
          for (const [userId, next] of [[g.whiteId, w2], [g.blackId, b2]] as const)
            await tx
              .insert(rating)
              .values({ userId, category, ...next, games: 1 })
              .onConflictDoUpdate({ target: [rating.userId, rating.category], set: { ...next, games: sql`${rating.games} + 1`, updatedAt: new Date() } });
          ratings = { white: { before: Math.round(w.rating), after: Math.round(w2.rating) }, black: { before: Math.round(b.rating), after: Math.round(b2.rating) } };
        }
        await tx
          .update(game)
          .set({
            status: "ended",
            result,
            termination,
            endedAt: new Date(),
            ...(ratings ? { whiteRating: ratings.white.before, whiteRatingAfter: ratings.white.after, blackRating: ratings.black.before, blackRatingAfter: ratings.black.after } : {}),
          })
          .where(eq(game.id, id));
        return ratings;
      });
    },

    async ratingOf(userId, category) {
      const [r] = await db.select({ rating: rating.rating }).from(rating).where(and(eq(rating.userId, userId), eq(rating.category, category)));
      return r?.rating ?? NEW_PLAYER.rating;
    },

    async blocksOf(userId) {
      return new Set((await db.select({ targetId: block.targetId }).from(block).where(eq(block.userId, userId))).map((b) => b.targetId));
    },

    async friendsOf(userId) {
      const back = db.select({ id: follow.userId }).from(follow).where(eq(follow.targetId, userId));
      const rows = await db.select({ id: follow.targetId }).from(follow).where(and(eq(follow.userId, userId), inArray(follow.targetId, back)));
      return rows.map((r) => r.id);
    },

    async seen(userIds) {
      if (userIds.length) await db.update(userProfile).set({ lastSeenAt: new Date() }).where(inArray(userProfile.userId, [...userIds]));
    },

    onNotice(fn) {
      return listen(INBOX_CHANNEL, (raw) => {
        try {
          const parsed = inboxPayload.safeParse(JSON.parse(raw));
          if (parsed.success) fn(parsed.data.to, parsed.data.notice);
        } catch {
          // un payload roto no tumba el servidor
        }
      });
    },

    async chatOf(gameId) {
      const rows = await db.select().from(gameChat).where(eq(gameChat.gameId, gameId)).orderBy(asc(gameChat.id));
      return rows.map((r) => ({ id: r.id, userId: r.userId, text: r.text, at: r.createdAt.getTime() }));
    },

    async saveChat(gameId, userId, text) {
      const [r] = await db.insert(gameChat).values({ gameId, userId, text }).returning();
      return { id: r!.id, userId, text, at: r!.createdAt.getTime() };
    },

    async chatOpen(a, b) {
      const pair = (t: typeof block | typeof follow) => or(and(eq(t.userId, a), eq(t.targetId, b)), and(eq(t.userId, b), eq(t.targetId, a)));
      const [prefs, [blocks], [follows]] = await Promise.all([
        db.select({ id: userProfile.userId, chat: sql<string | null>`${userProfile.preferences}->>'chat'` }).from(userProfile).where(inArray(userProfile.userId, [a, b])),
        db.select({ n: sql<number>`count(*)::int` }).from(block).where(pair(block)),
        db.select({ n: sql<number>`count(*)::int` }).from(follow).where(pair(follow)),
      ]);
      if (blocks!.n > 0) return false;
      // Sin elegir = «Todos», como el valor por defecto del ajuste en el sitio (apps/web, preferences.ts)
      const lets = (id: string) => {
        const chat = prefs.find((p) => p.id === id)?.chat ?? "everyone";
        return chat === "everyone" || (chat === "friends" && follows!.n === 2);
      };
      return lets(a) && lets(b);
    },

    async activeGame(userId) {
      const [g] = await db.select({ id: game.id }).from(game).where(and(eq(game.status, "playing"), or(eq(game.whiteId, userId), eq(game.blackId, userId)))).limit(1);
      return g?.id ?? null;
    },

    async createGame({ white, black, timeControl, rated }) {
      const id = newGameId();
      await db.insert(game).values({ id, whiteId: white.id, blackId: black.id, base: timeControl.base, increment: timeControl.increment, rated, status: "playing" });
      return id;
    },

    async rematch(from) {
      const id = newGameId();
      await db.transaction(async (tx) => {
        await tx.insert(game).values({ id, whiteId: from.black.id, blackId: from.white.id, base: from.timeControl.base, increment: from.timeControl.increment, rated: from.rated, status: "playing" });
        await tx.update(game).set({ rematchId: id }).where(eq(game.id, from.id));
      });
      return id;
    },
  };
}
