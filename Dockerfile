# syntax=docker/dockerfile:1

# ---- Build stage -------------------------------------------------------
FROM oven/bun:1 AS build
WORKDIR /app

# Install dependencies first (layer-cached unless the lockfile changes).
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Build the Astro server bundle (dist/server/entry.mjs).
# No DATABASE_URL is passed at build time on purpose: EmDash serializes the
# database config into the bundle, and the `pg` driver falls back to the
# standard PG* environment variables (PGHOST, PGPORT, PGUSER, PGPASSWORD,
# PGDATABASE) at runtime. Compose sets both DATABASE_URL (used for
# migrations) and the PG* variables, so no credentials are baked into the
# image and the same image works against any PostgreSQL instance.
COPY . .
RUN bun run build

# ---- Runtime stage -----------------------------------------------------
FROM node:24-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8000
WORKDIR /app

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json

# Media uploads (local storage adapter). Mount a volume here in Compose so
# uploads survive container recreation.
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "./dist/server/entry.mjs"]
