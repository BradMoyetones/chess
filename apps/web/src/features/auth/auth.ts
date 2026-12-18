// Better Auth: se entra solo por Crater ID (OIDC), como Koma. Contraseña, 2FA y recuperación viven en Crater ID; el sitio
// guarda su copia del usuario y sus sesiones.
import { db } from "@chess/db";
import * as schema from "@chess/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous, genericOAuth } from "better-auth/plugins";
import { site } from "@/config/site";
import { guestName, moveGuest } from "./guest";

/** Cliente confidencial con PKCE. overrideUserInfo: nombre, correo y foto se copian de Crater ID en cada entrada. */
const craterId =
  process.env.CRATER_ID_ISSUER && process.env.CRATER_ID_CLIENT_ID && process.env.CRATER_ID_CLIENT_SECRET
    ? [
        {
          providerId: "crater-id",
          discoveryUrl: `${process.env.CRATER_ID_ISSUER}/.well-known/openid-configuration`,
          clientId: process.env.CRATER_ID_CLIENT_ID,
          clientSecret: process.env.CRATER_ID_CLIENT_SECRET,
          scopes: ["openid", "email", "profile"],
          pkce: true,
          authentication: "basic" as const,
          overrideUserInfo: true,
        },
      ]
    : [];

export const auth = betterAuth({
  appName: site.name,
  baseURL: site.url,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  account: { accountLinking: { enabled: true, trustedProviders: ["crater-id"] } },
  // Solo en local: AUTH_TRUSTED_ORIGINS=http://inv.localhost:3100 deja probar a un invitado con cookies aparte
  trustedOrigins: process.env.AUTH_TRUSTED_ORIGINS?.split(",") ?? [],
  // AUTH_COOKIE_PREFIX: en local el sitio y crater-id comparten las cookies de localhost; con el prefijo por defecto el
  // state de uno pisa el del otro (state_mismatch)
  advanced: { cookiePrefix: process.env.AUTH_COOKIE_PREFIX, ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] } },
  plugins: [
    genericOAuth({ config: craterId }),
    // Invitados: al volver de Crater ID sus partidas pasan a la cuenta; después el plugin borra al invitado
    anonymous({ generateName: guestName, onLinkAccount: ({ anonymousUser, newUser }) => moveGuest(anonymousUser.user.id, newUser.user.id) }),
    nextCookies(),
  ], // nextCookies al final: deja a las Server Actions poner la cookie
});
