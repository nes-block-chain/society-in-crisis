# Dockerfile for Society in Crisis
# Multi-stage build for optimized image

# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY app/ ./app/
COPY board-crisis/ ./board-crisis/
COPY db/ ./db/
COPY migrations/ ./migrations/

# Build (if needed)
RUN npm run build 2>/dev/null || true

# Stage 2: Runtime
FROM node:18-alpine

WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Copy from builder
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/app ./app
COPY --from=builder /app/board-crisis ./board-crisis
COPY --from=builder /app/db ./db
COPY --from=builder /app/migrations ./migrations

# Create directories
RUN mkdir -p db logs && chown -R nodejs:nodejs .

# Switch to non-root user
USER nodejs

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Expose port
EXPOSE 3000

# Run with dumb-init
ENTRYPOINT ["dumb-init", "--"]
CMD ["npm", "start"]
