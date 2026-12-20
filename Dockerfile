# The game for a hosting service: one server for the API and the built client. docs/setup.md says how to
# run it and which settings it needs.
# trixie: the ready-made file of sqlite3 needs glibc 2.38 or newer.
FROM node:24-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci
COPY shared/ shared/
COPY client/ client/
RUN npm run build

FROM node:24-trixie-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server && npm cache clean --force
COPY shared/ shared/
COPY server/ server/
COPY --from=build /app/client/dist client/dist/
# The folder of the database. Put the volume here, or a new version of the game starts with no votes.
RUN mkdir -p server/data && chown node:node server/data
USER node
WORKDIR /app/server
EXPOSE 3000
# node, not npm: npm does not pass on the signal to stop.
CMD ["node", "src/server.js"]
