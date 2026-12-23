# The website or the admin portal. Build from the repository's top folder:
#   docker build -f deploy/next.Dockerfile --build-arg APP=web .
#   docker build -f deploy/next.Dockerfile --build-arg APP=admin .
FROM node:22-alpine AS build
ARG APP
WORKDIR /srv
RUN corepack enable
COPY apps/${APP}/package.json apps/${APP}/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps/${APP} ./
# Not every app has public files, but the next stage copies the folder.
RUN mkdir -p public && NEXT_TELEMETRY_DISABLED=1 STANDALONE=1 pnpm build

FROM node:22-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
WORKDIR /srv
COPY --from=build --chown=node:node /srv/.next/standalone ./
COPY --from=build --chown=node:node /srv/.next/static ./.next/static
COPY --from=build --chown=node:node /srv/public ./public
USER node
EXPOSE 8080
CMD ["node", "server.js"]
