# LP Cruzeiro do Sul Virtual: Express (server.ts) servindo o build do Vite em /dist.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.ts ./
COPY server ./server
COPY src ./src
EXPOSE 3000
USER node
CMD ["npx", "tsx", "server.ts"]
