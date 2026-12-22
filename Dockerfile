# The Proxy serving the built app (ADR 0002, ADR 0008). Build dist/ first with `pnpm build`,
# then install the production dependencies alone: `rm -rf node_modules && pnpm install --prod`
# (the image workflow does both). .dockerignore sends only dist/, node_modules, the server, the
# domain it imports, and package.json.
#
# One stage is enough: Node runs src/server's TypeScript directly (type stripping), so there is
# no build step. Its one package, pg 8.23.1 (ADR 0010), and pg's dependencies are plain
# JavaScript: a production install holds no native addon and runs no install script (observed
# 2026-12-22), so node_modules is copied as installed, pnpm's relative symlinks included. With no
# RUN step, buildx also makes the amd64 image without emulation.
#
# Runs as the image's `node` user (uid 1000) on port 8080, so the Pod passes Kubernetes Pod
# Security `restricted`. Secrets (AEROAPI_KEY, ACCESS_CODE) come from the environment at
# run time, never at build time.
# node:26.13.1-alpine matches mise.toml and is published for arm64 and amd64 (Docker Hub
# tag API, checked 2026-12-22).
FROM docker.io/library/node:26.13.1-alpine

# Links the GHCR package to this repository.
LABEL org.opencontainers.image.source="https://github.com/LorisGitH/whereismyflight"
LABEL org.opencontainers.image.licenses="PolyForm-Noncommercial-1.0.0"

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    STATIC_DIR=/app/dist

# package.json declares "type": "module", which the server's .ts files need.
COPY package.json ./
COPY node_modules/ node_modules/
COPY src/domain/ src/domain/
COPY src/server/ src/server/
COPY dist/ dist/

USER node
EXPOSE 8080
CMD ["node", "src/server/main.ts"]
