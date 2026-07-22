# Deploy — JURIS no Render (tudo junto)

App **single-server**: um único serviço Node serve o frontend (build Vite em `dist/`) **e** a API
Express. A imagem Docker inclui o **Chromium** para o Puppeteer gerar os PDFs. Mesma origem →
**sem CORS** entre front e API.

## Pré-requisitos
- Um banco **Neon de PRODUÇÃO** (não reutilize o de dev em produção real).
- Um repositório no **GitHub** (Render faz deploy a partir dele).

## 1) Banco de produção (Neon)
1. Crie um projeto/branch Neon de produção e copie a **connection string** (`DATABASE_URL`,
   com `?sslmode=require`).
2. Aplique o **schema** (todas as tabelas) nesse banco. Durante o dev aplicamos via MCP Neon;
   para produção rode o mesmo DDL no banco novo (posso gerar o script completo de CREATE TABLEs).

## 2) Subir para o GitHub
```bash
cd juridico-saas
git init
git add .
git commit -m "JURIS: deploy inicial"
git branch -M main
git remote add origin https://github.com/<voce>/juris.git
git push -u origin main
```
> `.gitignore` já exclui `node_modules/`, `dist/` e `.env` — segredos não vão para o repositório.

## 3) Render (Blueprint)
1. Render → **New → Blueprint** → conecte o repositório. O `render.yaml` já descreve o serviço Docker.
2. Em **Environment**, defina:
   - `DATABASE_URL` = connection string do Neon de produção.
   - `JWT_SECRET` já é **gerado automaticamente** pelo Render (`generateValue: true`).
3. **Create** → o Render builda o `Dockerfile` e publica. URL: `https://juris.onrender.com`
   (ou conforme o nome do serviço).

## 4) Primeiro escritório (tenant)
- Cadastre o escritório real via `POST /api/auth/register` (cria org + 1º sócio), ou rode o
  onboarding apontando `DATABASE_URL` para o banco de produção.

## Notas
- **Free plan** do Render hiberna após ~15 min sem uso → o 1º acesso depois disso demora ~30–60s
  (cold start). Plano pago remove a hibernação.
- O PDF usa o **Chromium do sistema** (`PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`), já
  configurado no `Dockerfile` e no `render.yaml`.
- Para rodar a imagem localmente igual à produção:
  `docker build -t juris . && docker run -p 5000:5000 -e DATABASE_URL=... -e JWT_SECRET=... juris`
