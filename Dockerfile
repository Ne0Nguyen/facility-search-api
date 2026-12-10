# Build stage: install every dependency and compile TypeScript to dist/.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
# Compile, then drop the dev dependencies so only runtime packages are copied on.
RUN npm run build && npm prune --omit=dev

# Runtime stage: compiled code and runtime dependencies only, no compiler.
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
# package.json is needed at runtime: its "type": "module" makes dist/ ESM.
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Run as the image's unprivileged user, not root.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/health').then((r) => { process.exitCode = r.ok ? 0 : 1 }, () => { process.exitCode = 1 })"
# node itself is PID 1 and receives SIGTERM; main.ts enables the shutdown hooks.
CMD ["node", "dist/main.js"]
