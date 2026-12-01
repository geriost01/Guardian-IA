FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY messaging/server/package.json messaging/server/package.json
RUN pnpm install --frozen-lockfile --filter @guardian/messaging-server...
COPY messaging/server/tsconfig.json messaging/server/tsconfig.json
COPY messaging/server/src messaging/server/src
COPY messaging/server/migrations messaging/server/migrations
RUN pnpm --filter @guardian/messaging-server build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY messaging/server/package.json messaging/server/package.json
RUN pnpm install --prod --frozen-lockfile --filter @guardian/messaging-server
COPY --from=build /workspace/messaging/server/dist ./messaging/server/dist
COPY --from=build /workspace/messaging/server/migrations ./messaging/server/migrations
WORKDIR /workspace/messaging/server
USER node
EXPOSE 8788
CMD ["node", "dist/index.js"]
