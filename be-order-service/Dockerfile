FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:22-alpine
RUN apk update && apk upgrade --no-cache && (apk del openssl || true)
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist/ ./dist/
COPY telemetry.js ./
ENV NODE_ENV=production
USER node
EXPOSE 5003
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5003/health || exit 1
CMD ["node","-r","./telemetry.js","dist/main.js"]
