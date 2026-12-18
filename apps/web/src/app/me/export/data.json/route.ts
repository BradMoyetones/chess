import { accountData } from "@/features/account/data";
import { getUser } from "@/features/auth/session";

// GET /me/export/data.json → todo lo demás que Chess guarda de ti (Ajustes → Cuenta)
export async function GET() {
  const user = await getUser();
  if (!user) return new Response("Entra para descargar tus datos", { status: 401 });
  const data = await accountData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="chess_${data.profile?.handle ?? "datos"}.json"`, "cache-control": "private, no-store" },
  });
}
