FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
RUN npm run db:generate

COPY src ./src
COPY server.js ./

ENV NODE_ENV=production
USER node
EXPOSE 4000

CMD ["sh", "-c", "npm run db:deploy && npm start"]
