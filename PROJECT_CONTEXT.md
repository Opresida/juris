# PROJECT_CONTEXT — JURIS

## O que é
SaaS multi-tenant whitelabel para **grandes escritórios de advocacia** (contencioso de massa +
consultivo/societário). Produto interno MAZARI, vendido por assinatura. Diferencial: IA nativa,
UX moderna, whitelabel real, provisionamento/relatórios corporativos.

## Decisões batidas (não revisitar sem motivo)
- Repo **standalone** `C:\Users\user\juridico-saas` (molde rest-express).
- Stack: Express 5 + React 19 + Vite + **Drizzle + Neon** + JWT/RBAC. Package manager **npm**.
- **SaaS multi-tenant** com marca do escritório (assinatura). Não é revenda nem on-premise.
- Wedge do MVP: **Processos + Prazos + Portal do cliente**.
- Dados processuais: **DataJud (grátis)** + **API comercial** (publicações/intimações).
- E-mail institucional: portado do IDASAM, shell parametrizado por tenant.

## Estado atual — Fase 0 (Chassi) ✅ construída
- Multi-tenant real: `organizations` + `memberships` + `orgId` em toda tabela + `requireOrg` + `storage` com filtro obrigatório.
- Auth JWT + RBAC por organização.
- Branding whitelabel (CSS `--wl-*`) + feature flags por plano.
- Módulo de e-mail (`server/email/`) portado, com shell por tenant.
- Trilha de auditoria (`audit_log`).
- Client: Login + Dashboard whitelabel provando isolamento (2 escritórios demo).
- Docs canônicos.

## Pendências para bater o martelo (não bloqueiam Fase 0)
- Nome/marca final (brand-squad) + paleta (design único).
- Provider de API de publicações (Judit vs Escavador vs Codilo) — cobertura/custo por OAB.
- Provider de assinatura eletrônica (Clicksign/ZapSign/Autentique/gov.br).
- Provider de IA (Gemini vs Claude) e de billing (Stripe vs gateway BR).
- Hospedagem/deploy + estratégia de subdomínio por tenant.

## Próximo passo
Fase 1 (MVP): módulos 1–4 + 11 + integração DataJud/publicações + alertas de prazo. Ver [TODO.md](./TODO.md).
