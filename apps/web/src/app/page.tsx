import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SignInButton } from "@/features/auth/sign-in-button";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { getProfile, getUser } from "@/features/auth/session";

export default async function Home() {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  if (user && !profile) redirect("/welcome");
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">{profile ? `Hola, ${profile.handle}` : "Chess"}</CardTitle>
          <CardDescription>{profile ? user?.email : "Juega, analiza y resuelve puzzles. Entra con tu cuenta de Crater Core."}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">{profile ? <SignOutButton /> : <SignInButton />}</CardContent>
      </Card>
    </main>
  );
}
