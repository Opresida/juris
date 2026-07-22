# CLAUDE.md — JURIS (contexto portátil)

Pacote de contexto para retomar o projeto em qualquer máquina. Ler junto com README/ARCHITECTURE/PROJECT_CONTEXT/TODO.

## Usuário
**Humberto** (humbertodeassuncao@gmail.com) — fundador MAZARI. PT-BR direto, vocativo "meu amigo" OK.
**Nunca abrir browser embutido** — só informar a URL. Respostas curtas, honestidade > otimismo.

## O que é
SaaS multi-tenant **whitelabel** para **grandes escritórios de advocacia**. Produto interno MAZARI.
Foco: funcionalidades/comportamentos de banca grande (conflito de interesses, provisionamento,
intake governado, timesheet, contencioso de massa, relatórios corporativos). **Não** é clone de nenhum
outro projeto MAZARI — herda só o stack da casa.

## Stack & como rodar
Express 5 + React 19 + Vite (servidor único, middleware) + **Drizzle + Neon** + JWT/RBAC. **npm**.
```bash
npm install && cp .env.example .env   # DATABASE_URL (Neon) + JWT_SECRET
npm run db:push && npm run db:seed
npm run dev                            # http://localhost:5000
```

## Regras invioláveis
- ❌ Nenhuma query de domínio sem `orgId` (passar pela `storage`; `assertOrg` protege).
- ❌ Papel global no token — papel é **por organização** (`membership`).
- ❌ Cor hardcoded — client usa `var(--wl-*)`; e-mail usa `branding` do tenant.
- ❌ Commitar `.env`/segredos.
- ❌ Abrir browser embutido — só informar URL.
- ✅ `npm run typecheck` passa antes de "concluído".
- ✅ Testar com **2 tenants** (Org A não vê Org B).

## Arquitetura em 1 parágrafo
`shared/schema.ts` é a fonte única (todo domínio tem `org_id`). Request: `authMiddleware` (JWT) →
`requireOrg` (resolve tenant por `x-org-slug`/subdomínio + valida `membership`) → `requireRole` →
handler → `storage.<ent>.<op>(orgId, …)`. Branding vem de `organizations.branding` (jsonb) → CSS `--wl-*`.
Feature flags em `organizations.features`. E-mail em `server/email/` (portado do IDASAM, shell por tenant).

## Credenciais demo (pós-seed)
- `silva-advogados` → socio@silva.adv.br / senha1234
- `costa-lima` → socio@costalima.adv.br / senha1234

## Estado
Fase 0 (chassi multi-tenant + branding + auth + e-mail + docs) ✅. Próximo: Fase 1 (MVP: processos,
prazos/publicações, audiências, portal do cliente). Backlog em [TODO.md](./TODO.md).

## Decisões (não revisitar sem motivo)
Repo standalone; SaaS multi-tenant com marca do escritório; wedge = Processos+Prazos+Portal;
dados processuais = DataJud (grátis) + API comercial (publicações). Detalhes em [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md).
