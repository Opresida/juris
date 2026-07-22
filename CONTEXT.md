# CONTEXT — regras de código e convenções (JURIS)

## Princípios não-negociáveis

1. **Isolamento por tenant é sagrado.** Nenhuma query de domínio sem `orgId`. Ao criar uma
   tabela nova, ela **precisa** de `org_id` + índice, e o acesso passa pela `storage` com filtro.
2. **Papel é por organização** (via `membership`), nunca global no token.
3. **Whitelabel: nunca hardcodar cor.** Sempre `var(--wl-*)` no client; no e-mail, sempre via `branding`.
4. **Segredos só no servidor.** `JWT_SECRET`/`DATABASE_URL`/chaves de e-mail em `.env` (nunca commitado).
5. **LGPD/sigilo:** ações sensíveis gravam em `audit_log`. IA (Fase 4) é server-side, com disclaimer e
   human-in-the-loop na revisão de peça.
6. **OAB (Prov. 205/2021):** módulos de captação = relacionamento, nunca marketing agressivo.

## Convenções

- **Imports no server:** relativos (`../shared/schema`) — evita depender de resolução de paths no runtime.
- **Imports no client:** alias `@/` e `@shared/` (Vite). **Não** importar `shared/schema.ts` no client
  (puxa Drizzle pro browser) — usar os tipos locais em `client/src/lib/types.ts`.
- **Schema:** `shared/schema.ts` é a fonte única. Após alterar → `npm run db:push`.
- **Validação de input:** `zod` nas rotas de escrita.
- **kebab-case** para slugs; PT-BR nas mensagens ao usuário.

## Antes de declarar "concluído"

- `npm run typecheck` passa.
- Se mexeu no schema: `db:push` roda sem erro.
- Fluxo testado com **2 tenants** — Org A não vê dado de Org B.

## Voz

PT-BR direto, sem floreio. Honestidade sobre o que é simulado/pendente. Só informar a URL — nunca
abrir browser embutido.
