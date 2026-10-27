# Angular frontend image: build + unit tests in Node, served by unprivileged nginx (non-root, port 8080).
# Versions pinned (each released at least 2 weeks before 27/10/2026).

# ---- Stage 1: install, test, build -------------------------------------------------------------
FROM node:24.21.0-alpine AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false

# Dependencies first: this layer is cached as long as package*.json do not change
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Unit tests (Vitest + jsdom) run here, so CI tests the frontend without Node installed in Jenkins
RUN npx ng test --watch=false
RUN npx ng build --configuration production

# ---- Stage 2: serve ---------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.5-alpine

LABEL org.opencontainers.image.title="achat-frontend" \
      org.opencontainers.image.description="Angular frontend of the achat app (DevOps project GL5-G1)" \
      org.opencontainers.image.source="https://github.com/DivineSpeed/GL5-G1-Achat"

# Defaults for Kubernetes (namespace achat); override with -e for a local docker run
ENV NGINX_RESOLVER=kube-dns.kube-system.svc.cluster.local \
    BACKEND_HOST=achat-service.achat.svc.cluster.local:8089

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 8080
# nginx-unprivileged runs as user nginx (uid 101); HEALTHCHECK for docker run / compose
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
