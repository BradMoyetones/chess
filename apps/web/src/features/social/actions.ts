"use server";
// Seguir y bloquear. Bloquear también deja de seguir (en los dos sentidos).
import { block, db, follow } from "@chess/db";
import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getUser } from "@/features/auth/session";
import { notify } from "@/features/notifications/notices";
import { getProfile } from "@/features/profile/profiles";

async function me() {
  const user = await getUser();
  return user && (await getProfile(user.id)) ? user.id : null;
}

export async function setFollow(target: string, on: boolean, handle: string): Promise<void> {
  const id = await me();
  if (!id || id === target) return;
  if (on) {
    const [added] = await db.insert(follow).values({ userId: id, targetId: target }).onConflictDoNothing().returning({ at: follow.createdAt });
    // Si ya te seguía, ahora son amigos: ese es el aviso
    const [back] = added ? await db.select({ at: follow.createdAt }).from(follow).where(and(eq(follow.userId, target), eq(follow.targetId, id))) : [];
    if (added) await notify(target, back ? "friend" : "follow", id);
  } else await db.delete(follow).where(and(eq(follow.userId, id), eq(follow.targetId, target)));
  revalidatePath(`/u/${handle}`);
}

export async function setBlock(target: string, on: boolean, handle: string): Promise<void> {
  const id = await me();
  if (!id || id === target) return;
  if (on) {
    await db.insert(block).values({ userId: id, targetId: target }).onConflictDoNothing();
    await db.delete(follow).where(or(and(eq(follow.userId, id), eq(follow.targetId, target)), and(eq(follow.userId, target), eq(follow.targetId, id))));
  } else await db.delete(block).where(and(eq(block.userId, id), eq(block.targetId, target)));
  revalidatePath(`/u/${handle}`);
}
