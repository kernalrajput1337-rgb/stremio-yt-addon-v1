# Multi-stage Dockerfile for the YouTube → Stremio addon.
# Builds a production Next.js standalone server that runs on Render / any
# container host. Port is controlled by the PORT env var (Render sets this).

# --- Stage 1: build ---
FROM oven/bun:1 AS builder
WORKDIR /app

# Install dependencies first (better layer caching).
# No bun.lock committed — fresh lockfile is generated from package.json.
COPY package.json ./
RUN bun install

# Generate Prisma client
COPY prisma ./prisma
RUN bunx prisma generate

# Copy source and build
COPY . .
RUN bun run build

# --- Stage 2: runtime ---
FROM oven/bun:1 AS runner
WORKDIR /app

ENV NODE_ENV=production
# Render sets PORT; default to 3000 for local docker runs.
ENV PORT=3000
# Bind to all interfaces so Render's router can reach the server.
ENV HOSTNAME=0.0.0.0
# SQLite database location inside the container. Prisma reads this env var
# in prisma/schema.prisma. Must be in a writable directory (we mkdir /app/db).
ENV DATABASE_URL=file:/app/db/custom.db

# Copy only what we need from the builder
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma

# Create a writable directory for the SQLite DB
RUN mkdir -p /app/db

EXPOSE 3000

# Push the DB schema on boot (idempotent), then start the server.
# The standalone server.js respects PORT and HOSTNAME env vars.
CMD ["sh", "-c", "bunx prisma db push --accept-data-loss && node server.js"]
