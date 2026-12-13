# Innkeep as one container: the app, its background sync and its database (PGlite, in /data/postgres).
# Keep /data on a volume, or the data is lost on every update. Set DATABASE_URL to use a Postgres server instead.
FROM node:22-slim AS build
WORKDIR /app
RUN npm install --global bun@1.4.4
COPY package.json bun.lock ./
COPY web/package.json web/bun.lock ./web/
# No install scripts: the database drivers ship ready to run, so nothing has to be built here.
RUN bun install --frozen-lockfile --ignore-scripts && cd web && bun install --frozen-lockfile --ignore-scripts
COPY . .
# The server is built into one file; of everything installed, only the database drivers are needed to run it
# (libsql only to move an old SQLite file into Postgres on the first start).
RUN cd web && bun run build \
  && cd .. && rm -rf node_modules web/node_modules \
  && drivers=$(node -p "const d=require('./package.json').dependencies;['@electric-sql/pglite','postgres','@libsql/client'].map(n=>n+'@'+d[n]).join(' ')") \
  && mkdir run && cd run && npm init -y >/dev/null \
  && npm install --omit=dev --no-audit --no-fund $drivers

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data \
    PORT=3000
COPY --from=build /app/run/node_modules ./node_modules
COPY --from=build /app/web/dist ./web/dist
COPY --from=build /app/web/dist-server ./web/dist-server
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "web/dist-server/serve.js"]
