# Bold IDP web client (React + Vite), served by nginx.
# The API is reached through the same origin: nginx forwards /api and /health to the server container,
# so the browser needs no CORS setup and no server URL is baked into the build.

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

# Bundle only; type-checking and linting run in CI (npm run local-test).
RUN npx vite build

# ---------- runtime ----------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html
# Address of the API container; override with -e BOLDIDP_API_UPSTREAM=http://host:port
ENV BOLDIDP_API_UPSTREAM=http://api:8080
# Syncfusion license key, set at container start: -e SYNCFUSION_LICENSE_KEY=... (written to /config.js, not baked into the image).
COPY docker/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
RUN chmod 755 /docker-entrypoint.d/40-runtime-config.sh
EXPOSE 80
