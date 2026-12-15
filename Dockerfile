# Multi-stage production Dockerfile for Remarket Backend (Express + Socket.IO)
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build-babel

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV BUILD_MODE=production
ENV PORT=8017

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/build ./build

USER node
EXPOSE 8017

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/v1/status || exit 1

CMD ["node", "./build/src/server.js"]
