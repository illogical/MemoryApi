FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.host.json ./
COPY scripts/build-standalone.mjs ./scripts/
COPY src ./src
COPY public ./public
RUN npm run build

FROM build AS production-dependencies
RUN npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
COPY package.json ./
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Keep relative prompt and vocabulary overrides compatible with the source layout.
RUN ln -s dist/src src
ENV PORT=17107
EXPOSE 17107
CMD ["node", "dist/index.js"]
