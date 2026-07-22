# JURIS — imagem única (frontend + backend Express) para Render/Docker.
# Inclui o Chromium do sistema para o Puppeteer gerar os PDFs.
FROM node:22-slim

# Chromium + fontes. O pacote `chromium` já puxa as libs nativas necessárias.
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      fonts-liberation \
      fonts-noto-color-emoji \
      ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Puppeteer usa o Chromium do sistema (não baixa o próprio).
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /app

# Instala TODAS as deps (precisa de vite/tsx/tailwind para buildar e rodar).
# NÃO definir NODE_ENV=production aqui, senão o npm pula as devDependencies.
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 5000
# `npm start` = cross-env NODE_ENV=production tsx server/index.ts (serve dist/ + API)
CMD ["npm", "start"]
