# Alioth server: a small Node service. Works on Railway, Render, Fly or any container host.
# Secrets (COINGECKO_API_KEY, DEVNET_SPONSOR_SECRET_KEY, RPC URLs) come from the host's environment
# settings at runtime. They are never copied into the image.

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8790
CMD ["node", "dist/index.js"]
