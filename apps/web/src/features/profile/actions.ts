"use server";

import { db, userProfile } from "@chess/db";
import { redirect } from "next/navigation";
import { getUser } from "@/features/auth/session";
import { checkHandle } from "./handle";

export type HandleState = { message: string } | null;

export async function chooseHandle(_: HandleState, form: FormData): Promise<HandleState> {
  const user = await getUser();
  if (!user) redirect("/");
  const checked = checkHandle(String(form.get("handle") ?? ""));
  if (!checked.ok) return { message: checked.message };
  try {
    await db.insert(userProfile).values({ userId: user.id, handle: checked.handle });
  } catch (error) {
    // 23505: el índice único (handle sin mayúsculas, o ya tenía perfil)
    if ((error as { cause?: { code?: string } }).cause?.code === "23505") return { message: "Ese handle ya está en uso." };
    throw error;
  }
  redirect("/");
}
