# syntax=docker/dockerfile:1

# ── Tahap build: pasang dependensi, uji, lalu build web + server ──────────
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY scripts scripts
COPY paket paket
COPY shared shared
COPY server server
COPY web web
# Gagal build bila kode mesin tidak generik, tipe salah, atau tes gagal.
RUN npm run verify && npm run build

# ── Tahap runtime: hanya Node + satu file server + aset web ──────────────
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3790 \
    HOST=0.0.0.0 \
    DB_PATH=/data/preptrack.db \
    WEB_DIST=/app/web \
    PAKET_DIR=/app/paket \
    TZ_APP=Asia/Jakarta \
    NODE_OPTIONS=--disable-warning=ExperimentalWarning
WORKDIR /app
COPY --from=build /app/server/dist/server.cjs ./server.cjs
COPY --from=build /app/web/dist ./web
COPY paket ./paket
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3790
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3790/api/kesehatan >/dev/null || exit 1
CMD ["node", "server.cjs"]
