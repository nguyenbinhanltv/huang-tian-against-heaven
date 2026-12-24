# syntax=docker/dockerfile:1
# check=skip=FromPlatformFlagConstDisallowed
# Static site image. The models are committed build outputs, so Blender is not needed here.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-lock.yaml .npmrc ./
RUN PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 pnpm install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY scripts/pack.ts ./scripts/
RUN pnpm build && find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.json' -o -name '*.bin' \) -exec gzip -9 -k {} +

FROM --platform=linux/amd64 nginxinc/nginx-unprivileged:1.29-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
ARG VERSION=dev
LABEL org.opencontainers.image.title="against-heaven" org.opencontainers.image.version=$VERSION
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
