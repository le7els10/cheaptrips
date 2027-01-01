# Node ejecuta TypeScript directamente y no hay dependencias de producción que instalar.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=:: BASE_DE_DATOS=/datos/cheaptrips.db
COPY package.json ./
COPY src ./src
COPY public ./public
CMD ["node", "src/index.ts"]
