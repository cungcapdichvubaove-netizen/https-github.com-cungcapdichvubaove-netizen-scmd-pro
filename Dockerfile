# ============================================================
# SCMD Pro - Backend Dockerfile (API + Worker)
# FIX: PUPPETEER_CACHE_DIR set trước npm install để biết đúng path
# ============================================================

# ── STAGE 1: Download Puppeteer bundled Chromium ──
FROM node:22-alpine AS puppeteer-browser
WORKDIR /app

# Đặt cache dir rõ ràng TRƯỚC KHI npm install chạy post-install script
ENV PUPPETEER_CACHE_DIR=/app/.cache/puppeteer

RUN apk add --no-cache curl ca-certificates

COPY package*.json ./

# Cài puppeteer riêng để download Chromium headless-shell vào đúng PUPPETEER_CACHE_DIR
RUN npm install puppeteer --legacy-peer-deps

# Verify browser đã download thành công
RUN ls /app/.cache/puppeteer/

# ── STAGE 2: Build deps + prisma ──
FROM node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat python3 make g++

COPY package*.json ./
COPY prisma ./prisma/

# PUPPETEER_SKIP_DOWNLOAD để tránh download lại browser
ENV PUPPETEER_SKIP_DOWNLOAD=true

RUN npm ci --legacy-peer-deps

RUN node_modules/.bin/prisma generate

# ── STAGE 3: Runtime ──
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Ho_Chi_Minh
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_CACHE_DIR=/app/.cache/puppeteer

# Libs tối thiểu cho Chromium headless-shell (không cài chromium từ apk)
RUN apk add --no-cache \
    openssl \
    libc6-compat \
    nss \
    freetype \
    harfbuzz \
    ttf-freefont

# Copy Chromium browser từ stage puppeteer-browser
COPY --from=puppeteer-browser --chown=node:node /app/.cache /app/.cache

# Copy node_modules và prisma từ builder
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package*.json ./
COPY --from=builder --chown=node:node /app/prisma ./prisma

# Copy source
COPY --chown=node:node src ./src
COPY --chown=node:node .env.docker .env.docker

# Đảm bảo quyền hạn cho user node
RUN chmod -R 755 /app

USER node

EXPOSE 3000

CMD ["node", "--env-file=.env.docker", "--import", "tsx/esm", "src/server/index.ts"]