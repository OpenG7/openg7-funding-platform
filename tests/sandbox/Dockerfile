# syntax=docker/dockerfile:1
# Local sandbox only. Runtime settings and credentials are injected by Compose.
FROM node:22-bookworm-slim AS toolchain
WORKDIR /app
RUN corepack enable && corepack prepare yarn@4.9.4 --activate
ENV YARN_ENABLE_GLOBAL_CACHE=false YARN_CACHE_FOLDER=/var/cache/openg7-yarn

FROM toolchain AS dependencies
COPY package.json yarn.lock .yarnrc.yml ./
COPY apps/funding-api/package.json ./apps/funding-api/package.json
COPY apps/funding-web/package.json ./apps/funding-web/package.json
COPY apps/production-launch-agent/package.json ./apps/production-launch-agent/package.json
COPY packages/funding-core/package.json ./packages/funding-core/package.json
COPY packages/funding-models/package.json ./packages/funding-models/package.json
COPY packages/funding-i18n/package.json ./packages/funding-i18n/package.json
COPY packages/funding-ui/package.json ./packages/funding-ui/package.json
RUN --mount=type=cache,id=openg7-sandbox-yarn4,target=/var/cache/openg7-yarn,sharing=locked \
    yarn install --immutable

FROM dependencies AS api-build
COPY tsconfig.json tsconfig.build.json ./
COPY apps/funding-api/src ./apps/funding-api/src
COPY packages/funding-core/src ./packages/funding-core/src
COPY packages/funding-models/src ./packages/funding-models/src
RUN yarn build

FROM toolchain AS api-dependencies
COPY package.json yarn.lock .yarnrc.yml ./
COPY apps/funding-api/package.json ./apps/funding-api/package.json
COPY packages/funding-core/package.json ./packages/funding-core/package.json
COPY packages/funding-models/package.json ./packages/funding-models/package.json
RUN --mount=type=cache,id=openg7-sandbox-yarn4,target=/var/cache/openg7-yarn,sharing=locked \
    yarn workspaces focus @openg7/funding-api --production

FROM api-dependencies AS api
ENV NODE_ENV=production FUNDING_PLATFORM_ENV=development FUNDING_API_PORT=3333
COPY --from=api-build /app/dist/apps/funding-api ./dist/apps/funding-api
COPY --from=api-build /app/dist/packages/funding-core ./dist/packages/funding-core
COPY --from=api-build /app/dist/packages/funding-models ./dist/packages/funding-models
COPY scripts/operations-watch.mjs scripts/operations-health.mjs ./scripts/
RUN mkdir -p /app/var/sponsor-logos /app/var/preflight-rehearsals \
    && chown -R node:node /app/var/sponsor-logos /app/var/preflight-rehearsals \
    && chmod 0700 /app/var/preflight-rehearsals
USER node
EXPOSE 3333
CMD ["node", "dist/apps/funding-api/src/main.js"]

FROM dependencies AS web-build
COPY tsconfig.json tsconfig.build.json angular.json ./
COPY apps/funding-web ./apps/funding-web
COPY packages ./packages
RUN --mount=type=cache,id=openg7-sandbox-angular21,target=/app/.angular/cache,sharing=locked \
    yarn workspace @openg7/funding-web build --configuration production
RUN find dist/apps/funding-web/browser -type f \( -name "*.js" -o -name "*.css" -o -name "*.html" -o -name "*.svg" -o -name "*.json" \) -exec gzip -9 -k {} \;

FROM nginxinc/nginx-unprivileged:1.27-alpine AS web
COPY apps/funding-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/dist/apps/funding-web/browser /usr/share/nginx/html
EXPOSE 8080
