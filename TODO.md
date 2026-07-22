# TODO — JURIS

## Fase 0 — Chassi ✅
- [x] Scaffold repo (Express 5 + React 19 + Vite + Drizzle/Neon).
- [x] Schema multi-tenant (`organizations`, `memberships`, `users`, `staff_users`, `audit_log`).
- [x] `requireOrg` + `storage` com filtro obrigatório de `orgId` (isolamento row-level).
- [x] Auth JWT + RBAC por organização.
- [x] Branding whitelabel (CSS `--wl-*`) + feature flags.
- [x] Módulo de e-mail (SMTP→Resend, template, shell por tenant).
- [x] Client Login + Dashboard + seed 2 escritórios.
- [x] Docs canônicos.

## Fase 1 — MVP (wedge: Processos + Prazos + Portal)
- [x] **Shell do dashboard**: sidebar por feature flag + UI kit compartilhado + rotas aninhadas.
- [x] **Clientes**: lista, CRUD, detalhe (com processos vinculados).
- [x] **Processos & Carteira**: CRUD completo, partes, timeline (manual), filtros por status/nº.
- [x] 1º tenant real onboardado: **Oliva, Veloso & Alecrim** (paleta verde).
- [x] **Prazos & Publicações**: cálculo em dias úteis (feriados forenses fixos+móveis + recesso art. 220 CPC), agenda da semana com urgência, notificação por e-mail, publicações manuais + sync via adapter.
- [x] **DataJud (CNJ) operacional**: `server/services/processual/datajud.ts` deriva o tribunal do nº CNJ, consulta a API pública (chave embutida) e sincroniza andamentos → timeline (dedupe). Botão no detalhe do processo.
- [x] **Seletor cliente→processo** em cascata (`ClientProcessPicker`) na Nova Publicação e no Novo Prazo.
- [~] **Publicações**: adapter pronto (`publicacoes.ts`) — pendente escolher provider comercial (Judit/Escavador/Codilo) + chave.
- [x] **Audiências**: agenda + designação + registrar resultado/comparecimento (reusa seletor cliente→processo).
- [ ] **Portal do cliente**: login separado + acompanhamento + branding do escritório.
- [ ] **Notificações**: disparo automático de e-mail (usa o módulo já pronto) por evento.
- [ ] Painel "prazos da semana".

## Fase 2 — Governança & Financeiro
- [ ] Intake governado + aprovação de abertura de caso.
- [ ] Conflito de interesses (conflict check).
- [ ] Revisão de peça (workflow de aprovação).
- [x] **GED core**: upload/download/preview, categorias, tags, vínculo cliente→processo, aba Documentos do processo funcionando (storage base64 no Postgres; R2 na escala, via adapter).
- [x] **Documentos — templates + timbrado**: motor de `{{merge}}`, modelos prontos (procuração ad judicia, contrato de honorários) + modelos custom (CRUD), geração no **papel timbrado** editável por org (A4 → "Salvar como PDF" do navegador) + salvar no GED; cliente ganhou campo endereço p/ merge.
- [ ] Documentos — **assinatura eletrônica**: modelo próprio SHA-256 + link p/ o cliente + GPS (consentimento LGPD) + cláusula de aceite + log de auditoria; ICP-Brasil como upgrade. (validade: MP 2.200-2 art.10§2º + Lei 14.063/2020)
- [ ] Timesheet/horas + honorários + cobrança PIX/boleto.
- [ ] Provisionamento/contingência + relatórios corporativos.

## Fase 3 — Consultivo, Correspondentes & Automações
- [ ] Consultivo/contratos/societário.
- [ ] Correspondentes & diligências.
- [ ] Régua de comunicação + NPS + relatórios automáticos.

## Fase 4 — IA & BI
- [ ] IA: resumo, minuta, triagem, extração de intimação, jurisprudência.
- [ ] Jurimetria + dashboards executivos.

## Dívida técnica / hardening
- [ ] E-mail: fila + retry (hoje envio sequencial, engole erro).
- [ ] Blacklist de token em Redis (hoje memória — não sobrevive multi-instância).
- [ ] Configurador de branding (PATCH `/orgs/current/branding`, sócio).
- [ ] Painel admin MAZARI (cross-tenant) sobre `staff_users`.
