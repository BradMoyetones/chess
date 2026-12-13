import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProfile, getUser } from "@/features/auth/session";
import { HandleForm } from "@/features/profile/handle-form";

export default async function Welcome() {
  const user = await getUser();
  if (!user) redirect("/");
  if (await getProfile(user.id)) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Elige tu handle</CardTitle>
          <CardDescription>Hola, {user.name}. Un último paso antes de jugar.</CardDescription>
        </CardHeader>
        <CardContent>
          <HandleForm />
        </CardContent>
      </Card>
    </main>
  );
}
