FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production
ENV PORT=8082
RUN chown -R node:node /app
USER node
EXPOSE 8082
CMD ["node","server.js"]
