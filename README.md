# JURIS — Plataforma Jurídica Whitelabel MAZARI

> Nome provisório. SaaS **multi-tenant whitelabel** para **grandes escritórios de advocacia**.
> Produto interno MAZARI, vendido por assinatura — cada escritório com a própria marca.

## Stack

- **Backend:** Express 5 + TypeScript (tsx), servidor único com Vite em middleware no dev.
- **Frontend:** React 19 + Vite 8 + Tailwind 4 + react-router-dom 7.
- **DB:** Neon Postgres + Drizzle ORM (schema único em `shared/schema.ts`).
- **Auth:** JWT + RBAC **por organização** (papel vem da `membership`, não do token).

## Rodar localmente

```bash
npm install
cp .env.example .env      # preencher DATABASE_URL (Neon) e JWT_SECRET
npm run db:push           # cria as tabelas no Neon
npm run db:seed           # 2 escritórios demo (ver credenciais abaixo)
npm run dev               # → http://localhost:5000
```

> **Não abrir browser embutido** — apenas acessar a URL informada.

### Credenciais demo (após `db:seed`)

| Escritório | slug | Login | Senha |
|---|---|---|---|
| Silva & Associados | `silva-advogados` | socio@silva.adv.br | senha1234 |
| Costa Lima Advogados | `costa-lima` | socio@costalima.adv.br | senha1234 |

Cada um enxerga **só os próprios** clientes/processos e renderiza com a **própria marca**.

## Scripts

| Script | O quê |
|---|---|
| `npm run dev` | Servidor + Vite middleware (uma URL) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:push` | Aplica o schema no Neon |
| `npm run db:seed` | Popula os 2 escritórios demo |
| `npm run db:studio` | Drizzle Studio |
| `npm run build` | Build do client (`dist/`) |
| `npm start` | Produção (serve `dist/` estático) |

## Estrutura

```
client/src/     React (BrandingProvider injeta --wl-*), Login, Dashboard
server/         Express: db, middleware (auth/requireOrg/rbac), storage, routes, email
shared/         schema.ts — fonte única Drizzle (orgId em toda tabela de domínio)
```

Mais detalhes: [ARCHITECTURE.md](./ARCHITECTURE.md) · estado atual: [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) · backlog: [TODO.md](./TODO.md).
