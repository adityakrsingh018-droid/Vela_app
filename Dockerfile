FROM node:24-slim AS base
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/

# Install fresh inside Linux container so optional native deps
# (e.g. @rollup/rollup-linux-x64-gnu, Linux esbuild) resolve cleanly
RUN npm install --no-audit --no-fund

# Copy source code
COPY packages/shared ./packages/shared
COPY apps/server ./apps/server
COPY apps/web ./apps/web

# Build shared types, server, and web client
RUN npm run build

ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV DATABASE_MODE=sqlite
ENV SQLITE_PATH=/data/vela.sqlite

EXPOSE 4000

CMD ["node", "apps/server/dist/index.js"]
