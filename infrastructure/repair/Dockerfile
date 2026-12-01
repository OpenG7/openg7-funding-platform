# Build separately from a reviewed, clean source revision. Never used by yarn 5.
FROM node:22-bookworm-slim
WORKDIR /opt/deps
RUN corepack enable && corepack prepare yarn@4.9.4 --activate
COPY package.json yarn.lock .yarnrc.yml tsconfig.json tsconfig.build.json angular.json ./
COPY apps ./apps
COPY packages ./packages
RUN yarn install --immutable && yarn build
COPY infrastructure/repair/entrypoint.mjs /opt/repair-entrypoint.mjs
ARG SOURCE_REVISION
LABEL org.openg7.repair.source-revision=${SOURCE_REVISION}
# Runtime is launched offline, with read-only source and bounded tmpfs by Preflight.
ENTRYPOINT ["node", "/opt/repair-entrypoint.mjs"]
