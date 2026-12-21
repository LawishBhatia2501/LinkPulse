# BuildKit keeps temporary dependencies and source out of the runtime layer.
FROM node:24-bookworm-slim
RUN --mount=type=bind,target=/source \
    --mount=type=tmpfs,target=/build \
    --mount=type=tmpfs,target=/root/.npm \
    cd /build && cp -r /source/backend /source/frontend /source/package*.json . && \
    npm ci --no-audit && npm run build && npm ci --no-audit --omit=dev -w backend && \
    mkdir -p /app/backend/dist /app/frontend && \
    cp -a node_modules /app/ && cp -a backend/dist/src /app/backend/dist/ && \
    cp backend/package.json /app/backend/ && cp -a frontend/dist /app/frontend/ && chmod -R a+rX /app
ENV NODE_ENV=production PORT=3000
USER node
EXPOSE 3000
CMD ["node","/app/backend/dist/src/server.js"]
