FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache openssl ca-certificates

# 1) Build frontend
COPY client/package.json client/package-lock.json ./client/
RUN cd client && npm ci
COPY client/ ./client/
RUN cd client && npm run build

# 2) Install server deps + copy source
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci
COPY server/ ./server/

# Prisma 7 expects prisma.config.ts
RUN cp server/prisma7.config.ts server/prisma.config.ts

# 3) Copy frontend dist into server/public
RUN mkdir -p server/public && cp -r client/dist/. server/public/

# 4) Generate Prisma client
WORKDIR /app/server
RUN npx prisma generate

EXPOSE 3000
CMD ["npm", "start"]
