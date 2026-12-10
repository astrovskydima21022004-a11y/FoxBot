FROM node:20-alpine

WORKDIR /usr/src/app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .

ENV NODE_ENV=production
ENV DATA_DIR=/app/data
RUN mkdir -p /app/data

CMD ["node", "index.js"]
