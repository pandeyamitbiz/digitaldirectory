# The API, the worker and the database changes. Build from the repository's top folder:
#   docker build -f deploy/api.Dockerfile .
FROM node:22-alpine AS build
WORKDIR /srv/apps/api
RUN corepack enable
COPY apps/api/package.json apps/api/pnpm-lock.yaml apps/api/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps/api ./
RUN pnpm db:generate && pnpm build
# Prisma's command stays in, because it applies the database changes.
RUN CI=true pnpm prune --prod --ignore-scripts

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /srv/apps/api
COPY --from=build /srv/apps/api/node_modules ./node_modules
COPY --from=build /srv/apps/api/dist ./dist
COPY apps/api/package.json apps/api/prisma.config.ts ./
COPY apps/api/prisma/schema.prisma ./prisma/
COPY apps/api/prisma/migrations ./prisma/migrations
# The seed reads the official categories and places from here.
COPY data /srv/data
USER node
EXPOSE 3000
# Other commands of the same image:
#   node dist/worker/main.js                     the worker
#   node_modules/.bin/prisma migrate deploy      database changes, before each release
CMD ["node", "dist/main.js"]
