FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=5190 HOST=0.0.0.0
COPY --from=build /app/dist ./dist
COPY server ./server
EXPOSE 5190
USER node
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO- "http://127.0.0.1:${PORT}/__health" >/dev/null || exit 1
CMD ["node", "server/index.mjs"]
