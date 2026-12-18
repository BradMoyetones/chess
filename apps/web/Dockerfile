# Imagen de producción del sitio (Next standalone en el monorepo). La construye Coolify desde compose.prod.yaml.
FROM node:24-alpine AS base
RUN npm install -g pnpm@12.29.0 && apk add --no-cache libc6-compat
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
# Se hornea al construir: la URL en el HTML y el JS
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_TELEMETRY_DISABLED=1
# turbo compila antes los paquetes @chess-fw que usa el sitio
RUN pnpm turbo run build --filter web

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S chess && adduser -S chess -G chess
COPY --from=build --chown=chess:chess /app/apps/web/.next/standalone ./
COPY --from=build --chown=chess:chess /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=chess:chess /app/apps/web/public ./apps/web/public
# Lo que se lee del disco en tiempo de ejecución: la documentación y los lanzamientos (MDX), y las fuentes de las imágenes
COPY --from=build --chown=chess:chess /app/apps/web/src/content ./apps/web/src/content
# Mona Sans estática para las imágenes para compartir (Satori no lee la variable)
COPY --from=build --chown=chess:chess /app/apps/web/src/fonts/og ./apps/web/src/fonts/og
USER chess
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
