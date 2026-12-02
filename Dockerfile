FROM node:26-alpine

ENV NODE_ENV=production \
    PORT=10000

WORKDIR /app

# Install production dependencies first so Docker can cache this layer.
COPY backend/package.json backend/package-lock.json ./backend/
WORKDIR /app/backend
RUN npm ci --omit=dev

# The server needs both the API and the static frontend at runtime.
WORKDIR /app
COPY backend ./backend
COPY frontend ./frontend

WORKDIR /app/backend
EXPOSE 10000
CMD ["node", "server.js"]
