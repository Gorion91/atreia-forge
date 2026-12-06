# Stage 1: Build static SPA bundle natively on the host build platform (avoids slow QEMU emulation for ARM64)
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app

ARG VITE_GIT_SHA=docker
ARG VITE_GITHUB_REPO=""
ENV VITE_GIT_SHA=${VITE_GIT_SHA}
ENV VITE_GITHUB_REPO=${VITE_GITHUB_REPO}

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Lightweight static Nginx server (~25 MB RAM on mini-PC)
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
