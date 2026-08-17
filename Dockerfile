# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Puppeteer is used only when explicitly requested at runtime. Do not download
# Chromium/Chrome during the Docker dependency install; this keeps builds
# deterministic and avoids network/archive failures.
ENV PUPPETEER_SKIP_DOWNLOAD=true

COPY package*.json ./
RUN npm ci --include=optional --no-audit --no-fund
# Ensure Rollup's Linux native binary is present in Docker even when npm optional-deps
# resolution is affected by the host lockfile/platform.
RUN npm install --no-save --ignore-scripts @rollup/rollup-linux-x64-gnu@4.60.4

COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV PUPPETEER_SKIP_DOWNLOAD=true

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.ts ./server.ts
COPY --from=build /app/src ./src

EXPOSE 3000
CMD ["node", "dist/server.cjs"]
