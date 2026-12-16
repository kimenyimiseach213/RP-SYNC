FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Prisma and Next.js need a syntactically valid URL while generating/building.
# The hosting platform must replace it with the real production MySQL URL at runtime.
RUN DATABASE_URL="mysql://build:build-only@127.0.0.1:3306/rp_sync" npm run db:generate
RUN DATABASE_URL="mysql://build:build-only@127.0.0.1:3306/rp_sync" npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "npm run db:migrate && npm run start"]
