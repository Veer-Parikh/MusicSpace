# syntax=docker/dockerfile:1
# Two images from one file: `--target server` and `--target web`.
FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs OpenSSL.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app

FROM base AS manifests
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/jukebox/package.json packages/jukebox/

FROM manifests AS deps
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS source
COPY tsconfig.base.json ./
COPY packages packages
COPY apps apps

FROM source AS server-build
RUN npm run build -w apps/server

FROM manifests AS server-deps
# Better Auth names Next.js and test tools as optional companions, and npm installs those whenever
# another workspace has them. With the server on its own, only what it needs is left, still at the
# versions in the lockfile.
RUN npm pkg set --json 'workspaces=["apps/server","packages/contracts"]' && npm pkg delete devDependencies
RUN --mount=type=cache,target=/root/.npm npm install --no-audit --no-fund --omit=dev

FROM base AS server
ENV NODE_ENV=production PORT=4000
COPY --from=server-deps /app/node_modules node_modules
WORKDIR /app/apps/server
COPY apps/server/package.json apps/server/prisma.config.ts ./
COPY apps/server/prisma prisma
COPY --from=server-build /app/apps/server/dist dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# There is only ever one server, so it can safely update the database before it starts.
CMD ["sh", "-c", "../../node_modules/.bin/prisma migrate deploy && exec node --enable-source-maps dist/main.js"]

FROM source AS web-build
# Built into the pages, so a change needs a new image.
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_WEB_URL
ARG NEXT_PUBLIC_OPERATOR_NAME
ARG NEXT_PUBLIC_OPERATOR_CONTACT
ARG NEXT_PUBLIC_OPERATOR_COUNTRY
RUN BUILD_STANDALONE=1 npm run build -w apps/web

FROM node:24-bookworm-slim AS web
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=web-build /app/apps/web/.next/standalone ./
COPY --from=web-build /app/apps/web/.next/static apps/web/.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/terms`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
