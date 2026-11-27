FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
# Explicit runtime files only: never COPY the working directory or event data.
COPY server.mjs game.mjs content.mjs host-sessions.mjs reports.mjs LICENSE ./
COPY scripts/ ./scripts/
COPY examples/game.json ./examples/game.json
COPY public/ ./public/
RUN mkdir -p data && chown -R node:node data
LABEL org.opencontainers.image.source="https://github.com/OmiroAI/supernerds-trivia" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.title="SuperNerds Trivia"
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3100/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","scripts/start.mjs"]
