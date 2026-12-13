# Imagen de producción de `realtime` (Node 24 ejecuta el TypeScript del monorepo tal cual). Al arrancar aplica las
# migraciones y abre el WebSocket. La construye Coolify desde compose.prod.yaml.
FROM node:24-alpine AS base
RUN npm install -g pnpm@12.29.0
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter @chess/realtime...
RUN pnpm --filter @chess-fw/core build
# Solo lo de producción de realtime y lo que usa (core, contracts, db)
RUN rm -rf node_modules apps/*/node_modules packages/*/node_modules \
  && pnpm install --frozen-lockfile --prod --filter @chess/realtime...

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3101
RUN addgroup -S chess && adduser -S chess -G chess
COPY --from=build --chown=chess:chess /app/package.json ./
COPY --from=build --chown=chess:chess /app/node_modules ./node_modules
COPY --from=build --chown=chess:chess /app/packages/core ./packages/core
COPY --from=build --chown=chess:chess /app/packages/contracts ./packages/contracts
COPY --from=build --chown=chess:chess /app/packages/db ./packages/db
COPY --from=build --chown=chess:chess /app/apps/realtime ./apps/realtime
USER chess
EXPOSE 3101
CMD ["sh", "-c", "node packages/db/scripts/migrate.ts && node apps/realtime/src/main.ts"]
