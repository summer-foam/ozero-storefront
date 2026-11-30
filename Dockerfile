# 构建和运行使用同一 Linux 发行版，避免原生依赖不兼容。
ARG NODE_VERSION=24.22.1
FROM node:${NODE_VERSION}-bookworm-slim AS builder
WORKDIR /app
ARG PNPM_VERSION=11.13.1
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global "pnpm@${PNPM_VERSION}"
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile
COPY . .
ARG SITE_URL
ARG NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true
ENV NUXT_PUBLIC_SITE_URL=${SITE_URL} \
    NUXT_PUBLIC_USE_MOCK=false \
    NUXT_DISABLE_REMOTE_FONT_PROVIDERS=${NUXT_DISABLE_REMOTE_FONT_PROVIDERS} \
    NITRO_PRESET=node-server \
    NODE_OPTIONS=--max-old-space-size=4096
RUN SITE_URL="${SITE_URL}" node --input-type=module -e \
    'import {validateSiteUrl} from "./scripts/deploy/release.mjs"; validateSiteUrl(process.env.SITE_URL);' \
    && pnpm install --frozen-lockfile --offline \
    && cp .env.production.example .env.production \
    && pnpm build
ARG RELEASE_ID
RUN RELEASE_ID=${RELEASE_ID} SITE_URL=${SITE_URL} node --input-type=module -e \
    'import {writeFileSync} from "node:fs"; import {validateSiteUrl} from "./scripts/deploy/release.mjs"; if(!/^[a-f0-9]{40}-\d+-\d+$/.test(process.env.RELEASE_ID || "")) throw Error("Invalid release id"); const siteUrl=validateSiteUrl(process.env.SITE_URL); writeFileSync("release.json", JSON.stringify({id:process.env.RELEASE_ID,siteUrl,nodeMajor:Number(process.versions.node.split(".")[0]),platform:process.platform,arch:process.arch}));'

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app
RUN groupadd --gid 10001 ozero && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin ozero \
    && mkdir /app/.data && chown 10001:10001 /app/.data
COPY --from=builder /app/.output ./.output
COPY --from=builder /app/release.json ./release.json
COPY scripts/deploy/release.mjs scripts/deploy/captcha-providers.mjs scripts/deploy/start.mjs scripts/deploy/prepare.mjs scripts/deploy/healthcheck.mjs ./deploy/
ARG RELEASE_ID
ARG SITE_URL
LABEL com.ozero.release=${RELEASE_ID} com.ozero.site-url=${SITE_URL} \
    org.opencontainers.image.source=https://github.com/summer-foam/ozero-storefront
ENV NODE_ENV=production
USER 10001:10001
EXPOSE 3000
CMD ["node", "/app/deploy/start.mjs"]
