# ARCHITECTURE — JURIS

## Modelo multi-tenant (o alicerce)

Uma única base de código serve N escritórios. **Isolamento em três camadas:**

1. **Schema** — toda tabela de domínio (`clients`, `processes`, `email_templates`, `audit_log`)
   tem `org_id` (FK → `organizations`, `onDelete: cascade`) + índice por `org_id`.
2. **Middleware `requireOrg`** ([server/middleware/requireOrg.ts](./server/middleware/requireOrg.ts)) —
   resolve o tenant (header `x-org-slug` → subdomínio → `?org=`), carrega a org e **confirma
   que o usuário autenticado tem `membership` ativo nela**. Injeta `req.orgId`/`req.org`/`req.membership`.
3. **Camada `storage`** ([server/storage.ts](./server/storage.ts)) — todo método de domínio recebe
   `orgId` e filtra por ele; `assertOrg()` lança se vier vazio. **Nenhuma query de domínio roda sem tenant.**

### Identidade & papéis
- `users` = identidade global de login (advogados, staff do escritório, clientes).
- `memberships` liga `user` ↔ `organization` com um **papel** (`socio`, `advogado`, `paralegal`,
  `estagiario`, `financeiro`, `controladoria`, `cliente`). **O papel é por organização** — o JWT
  carrega só `{userId, email}`; o RBAC ([rbac.ts](./server/middleware/rbac.ts)) lê `req.membership.role`.
- `staff_users` = operadores MAZARI (cross-tenant), fora de qualquer org.

## Fluxo de request autenticado

```
Request → authMiddleware (valida JWT, seta req.user)
        → requireOrg (resolve tenant + valida membership, seta req.orgId/membership)
        → requireRole(...) [opcional]
        → handler → storage.<entidade>.<op>(orgId, ...) → Drizzle/Neon
```

## Branding whitelabel

- `organizations.branding` (jsonb, tipo `OrgBranding`) guarda paleta + fontes do escritório.
- `GET /api/orgs/current` devolve `branding` + `features` + papel.
- No client, o `BrandingProvider` ([client/src/context/BrandingContext.tsx](./client/src/context/BrandingContext.tsx))
  injeta tudo como CSS vars `--wl-*` no `:root`. **Componentes nunca hardcodam cor — usam `var(--wl-*)`.**
- `organizations.features` (jsonb, `Record<FeatureKey, boolean>`) liga/desliga módulos por plano.

## E-mail institucional

[server/email/](./server/email/) — portado do IDASAM:
- `send.ts` — `sendEmail` provider-agnóstico (SMTP/Nodemailer → fallback Resend) + `sendTemplatedEmail`.
- `templates.ts` — `renderTemplate({{var}})` + `markdownToHtml`.
- `shell.ts` — casca de marca **parametrizada pelo branding do tenant** (não hardcoded).
- Anexo base64 (PDF timbrado) suportado. **Pendente:** fila/retry para volume SaaS.

## Servidor único

`server/index.ts` registra as rotas `/api/*`, um 404 de API, e então:
- **dev:** `setupVite()` monta o Vite em middleware (uma URL, `http://localhost:5000`).
- **prod:** `serveStatic()` serve `dist/` + fallback SPA.

## Dados processuais (Fase 1, ainda não construído)

Atrás de *adapters* em `server/services/processual/`: **DataJud/CNJ** (andamentos) +
**API comercial** (Judit/Escavador/Codilo) para publicações/intimações. Trocável sem tocar no domínio.
