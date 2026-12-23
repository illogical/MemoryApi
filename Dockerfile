# syntax=docker/dockerfile:1
# Standalone MemoryApi on Bun. See
# docs/plans/2026-12-22-standalone-bun-docker-tailscale-service.md.

ARG BUN_VERSION=1.5

# ---- source: all dependencies plus the source tree ----
FROM oven/bun:${BUN_VERSION} AS source
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY tsconfig.json ./
COPY scripts/build-standalone.mjs ./scripts/
COPY src ./src
COPY public ./public

# ---- dev: run the source and restart on change (memory-dev, bun run docker:dev) ----
FROM source AS dev
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV PORT=17107
EXPOSE 17107
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:17107/api/health || exit 1
CMD ["bun", "--watch", "--no-clear-screen", "src/app/server.ts"]

# ---- build: typecheck, bundle dist/ ----
FROM source AS build
RUN bun run build

# ---- runtime: production dependencies and built output only ----
FROM oven/bun:${BUN_VERSION} AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production \
    PORT=17107
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY --from=build /app/dist ./dist
# Keep relative prompt and vocabulary overrides compatible with the source layout.
RUN ln -s dist/src src
EXPOSE 17107
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:17107/api/health || exit 1
CMD ["bun", "dist/index.js"]
