ARG NODE_IMAGE=docker.arvancloud.ir/library/node:22-alpine

# -----------------------------------------------------------------------------
# 1. Install dependencies
# -----------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS deps
ARG APK_MIRROR=https://mirror.arvancloud.ir/alpine
ARG NPM_REGISTRY=https://mirror-npm.runflare.com
ARG PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma

RUN if [ -n "$APK_MIRROR" ]; then \
      sed -i "s|https\?://dl-cdn.alpinelinux.org/alpine|${APK_MIRROR%/}|g" /etc/apk/repositories; \
    fi \
  && apk add --no-cache libc6-compat

WORKDIR /app

COPY package.json package-lock.json ./
RUN if [ -n "$NPM_REGISTRY" ]; then \
      npm config set registry "${NPM_REGISTRY%/}"; \
      sed -i "s|https://registry.npmjs.org|${NPM_REGISTRY%/}|g" package-lock.json; \
    fi \
  && if [ -n "$PRISMA_ENGINES_MIRROR" ]; then export PRISMA_ENGINES_MIRROR="$PRISMA_ENGINES_MIRROR"; fi \
  && npm ci

# -----------------------------------------------------------------------------
# 2. Build Next.js standalone bundle, seed script, and isolated Prisma CLI
# -----------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS builder
ARG APK_MIRROR=https://mirror.arvancloud.ir/alpine
ARG NPM_REGISTRY=https://mirror-npm.runflare.com
ARG PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma

RUN if [ -n "$APK_MIRROR" ]; then \
      sed -i "s|https\?://dl-cdn.alpinelinux.org/alpine|${APK_MIRROR%/}|g" /etc/apk/repositories; \
    fi \
  && apk add --no-cache libc6-compat openssl

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

RUN if [ -n "$PRISMA_ENGINES_MIRROR" ]; then export PRISMA_ENGINES_MIRROR="$PRISMA_ENGINES_MIRROR"; fi \
  && npx prisma generate \
  && npm run build \
  && ./node_modules/.bin/esbuild prisma/seed.ts \
    --bundle \
    --platform=node \
    --format=cjs \
    --outfile=prisma/seed.cjs \
    --external:@prisma/client

RUN PRISMA_VER="$(node -p "require('./package-lock.json').packages['node_modules/prisma'].version")" \
  && mkdir -p /opt/prisma-cli \
  && cd /opt/prisma-cli \
  && if [ -n "$NPM_REGISTRY" ]; then npm config set registry "${NPM_REGISTRY%/}"; fi \
  && if [ -n "$PRISMA_ENGINES_MIRROR" ]; then export PRISMA_ENGINES_MIRROR="$PRISMA_ENGINES_MIRROR"; fi \
  && npm install --no-save --no-package-lock "prisma@${PRISMA_VER}"

# -----------------------------------------------------------------------------
# 3. Minimal production runner
# -----------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS runner
ARG APK_MIRROR=https://mirror.arvancloud.ir/alpine

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN if [ -n "$APK_MIRROR" ]; then \
      sed -i "s|https\?://dl-cdn.alpinelinux.org/alpine|${APK_MIRROR%/}|g" /etc/apk/repositories; \
    fi \
  && apk add --no-cache openssl libc6-compat wget \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

COPY --from=builder --chown=nextjs:nodejs /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma/migrations ./prisma/migrations
COPY --from=builder --chown=nextjs:nodejs /app/prisma/seed.cjs ./prisma/seed.cjs
COPY --from=builder /opt/prisma-cli /opt/prisma-cli

COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh \
  && mkdir -p /app/storage \
  && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
