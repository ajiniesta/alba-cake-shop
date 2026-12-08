# syntax=docker/dockerfile:1

# Stage 1: Compilación del frontend en la arquitectura nativa del runner (evita emulación lenta en QEMU)
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm test && npm run build

# Stage 2: Imagen final multi-arquitectura (linux/amd64 y linux/arm64) con Nginx ligero
FROM nginx:1.27-alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
