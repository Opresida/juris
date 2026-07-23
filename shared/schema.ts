/**
 * Schema único (fonte da verdade) — Drizzle ORM / Postgres.
 *
 * Princípio de multi-tenancy: TODA tabela de domínio carrega `orgId`.
 * Nenhuma query de domínio roda sem filtro de organização (ver server/storage.ts).
 */
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  integer,
  bigint,
  jsonb,
  timestamp,
  date,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ─── Enums ──────────────────────────────────────────────────
export const planTierEnum = pgEnum("plan_tier", ["essencial", "profissional", "enterprise"]);

/** Papéis DENTRO de um escritório (por organização, via membership). */
export const membershipRoleEnum = pgEnum("membership_role", [
  "socio",
  "advogado",
  "paralegal",
  "estagiario",
  "financeiro",
  "controladoria",
  "cliente",
]);

/** Operadores MAZARI (back-office cross-tenant) — NÃO pertencem a um escritório. */
export const staffRoleEnum = pgEnum("staff_role", ["admin_mazari", "suporte"]);

export const clientTypeEnum = pgEnum("client_type", ["PF", "PJ"]);

export const processStatusEnum = pgEnum("process_status", [
  "ativo",
  "suspenso",
  "arquivado",
  "encerrado",
]);

/** Polo do NOSSO cliente no processo. */
export const poloEnum = pgEnum("polo", ["ativo", "passivo", "outro"]);

export const partyRoleEnum = pgEnum("party_role", ["autor", "reu", "terceiro", "adv_contrario"]);

export const movementSourceEnum = pgEnum("movement_source", ["manual", "datajud", "publicacao"]);

export const deadlinePriorityEnum = pgEnum("deadline_priority", ["normal", "alta", "urgente"]);
export const deadlineStatusEnum = pgEnum("deadline_status", [
  "pendente",
  "cumprido",
  "perdido",
  "cancelado",
]);
export const publicationSourceEnum = pgEnum("publication_source", ["manual", "datajud", "api"]);
export const publicationStatusEnum = pgEnum("publication_status", [
  "nova",
  "vinculada",
  "descartada",
]);

export const hearingTypeEnum = pgEnum("hearing_type", [
  "conciliacao",
  "instrucao",
  "una",
  "julgamento",
  "custodia",
  "justificacao",
  "outra",
]);
export const hearingModeEnum = pgEnum("hearing_mode", ["presencial", "virtual", "hibrida"]);
export const hearingStatusEnum = pgEnum("hearing_status", [
  "agendada",
  "realizada",
  "adiada",
  "cancelada",
]);

export const documentCategoryEnum = pgEnum("document_category", [
  "peticao",
  "contrato",
  "procuracao",
  "doc_pessoal",
  "decisao",
  "comprovante",
  "parecer",
  "outro",
]);

export const signatureStatusEnum = pgEnum("signature_status", [
  "nao_solicitado",
  "pendente",
  "assinado",
]);

// Financeiro
export const financialTypeEnum = pgEnum("financial_type", ["receita", "despesa"]);
export const financialCategoryEnum = pgEnum("financial_category", [
  "honorarios_contratuais",
  "honorarios_exito",
  "honorarios_sucumbencia",
  "consultivo",
  "custas",
  "reembolsavel",
  "contas_fixas",
  "outro",
]);
export const financialStatusEnum = pgEnum("financial_status", ["pendente", "pago", "cancelado"]);

// Consultivo (não-contencioso)
export const advisoryTypeEnum = pgEnum("advisory_type", [
  "parecer",
  "consulta",
  "contrato",
  "due_diligence",
  "compliance",
  "outro",
]);
export const advisoryStatusEnum = pgEnum("advisory_status", [
  "em_analise",
  "em_elaboracao",
  "em_revisao",
  "entregue",
  "arquivado",
]);

export const emailFormatEnum = pgEnum("email_format", ["markdown", "html"]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "view",
  "login",
  "logout",
  "send_email",
]);

// ─── Tipos do branding whitelabel (coluna jsonb da organização) ──
export interface OrgBranding {
  logoUrl?: string;
  primary: string; // --wl-primary
  primarySoft: string; // --wl-primary-soft
  secondary: string; // --wl-secondary
  background: string; // --wl-bg
  card: string; // --wl-card
  foreground: string; // --wl-fg
  accent: string; // --wl-accent
  fontHeading: string;
  fontBody: string;
}

/** Dados do papel timbrado do escritório (rodapé/cabeçalho dos documentos gerados). */
export interface OrgLetterhead {
  fullName?: string;
  cnpj?: string;
  oab?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
}

/** Chaves de módulo ligáveis por plano/escritório (feature flags). */
export const FEATURE_KEYS = [
  "processos",
  "prazos",
  "audiencias",
  "clientes",
  "portal_cliente",
  "documentos",
  "financeiro",
  "timesheet",
  "consultivo",
  "correspondentes",
  "conflito_interesses",
  "comunicacao",
  "ia",
  "jurimetria",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type OrgFeatures = Record<FeatureKey, boolean>;

// ─── Organizações (tenants) ─────────────────────────────────
export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    plan: planTierEnum("plan").notNull().default("essencial"),
    subdomain: text("subdomain"),
    branding: jsonb("branding").$type<OrgBranding>().notNull(),
    features: jsonb("features").$type<OrgFeatures>().notNull(),
    letterhead: jsonb("letterhead").$type<OrgLetterhead>(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("org_slug_idx").on(t.slug),
    uniqueIndex("org_subdomain_idx").on(t.subdomain),
  ],
);

// ─── Operadores MAZARI (cross-tenant) ───────────────────────
export const staffUsers = pgTable(
  "staff_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    role: staffRoleEnum("role").notNull().default("suporte"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("staff_email_idx").on(t.email)],
);

// ─── Identidade (login) — advogados, staff do escritório e clientes ──
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("user_email_idx").on(t.email)],
);

// ─── Membership: liga um usuário a uma organização com um papel ──
export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: membershipRoleEnum("role").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("membership_org_user_idx").on(t.orgId, t.userId),
    index("membership_user_idx").on(t.userId),
  ],
);

// ─── Clientes do escritório (tenant-scoped) ─────────────────
export const clients = pgTable(
  "clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: clientTypeEnum("type").notNull().default("PF"),
    name: text("name").notNull(),
    document: text("document"), // CPF/CNPJ
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    // Elo com o login do PORTAL DO CLIENTE (quando o escritório dá acesso externo).
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("client_org_idx").on(t.orgId), index("client_user_idx").on(t.userId)],
);

// ─── Processos (tenant-scoped) ──────────────────────────────
export const processes = pgTable(
  "processes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    responsibleUserId: uuid("responsible_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    cnjNumber: text("cnj_number"),
    court: text("court"), // tribunal
    comarca: text("comarca"),
    vara: text("vara"),
    classe: text("classe"),
    assunto: text("assunto"),
    area: text("area"),
    instancia: text("instancia"),
    fase: text("fase"),
    polo: poloEnum("polo"),
    status: processStatusEnum("status").notNull().default("ativo"),
    valueCents: bigint("value_cents", { mode: "number" }),
    dataDistribuicao: date("data_distribuicao"),
    observacoes: text("observacoes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("process_org_idx").on(t.orgId),
    index("process_org_client_idx").on(t.orgId, t.clientId),
  ],
);

// ─── Partes do processo (tenant-scoped) ────────────────────
export const processParties = pgTable(
  "process_parties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id")
      .notNull()
      .references(() => processes.id, { onDelete: "cascade" }),
    role: partyRoleEnum("role").notNull(),
    name: text("name").notNull(),
    document: text("document"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("party_org_process_idx").on(t.orgId, t.processId)],
);

// ─── Movimentações / timeline do processo (tenant-scoped) ───
export const processMovements = pgTable(
  "process_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id")
      .notNull()
      .references(() => processes.id, { onDelete: "cascade" }),
    date: timestamp("date", { withTimezone: true }).defaultNow().notNull(),
    title: text("title").notNull(),
    description: text("description"),
    source: movementSourceEnum("source").notNull().default("manual"),
    meta: jsonb("meta").$type<{ codigo?: number; orgao?: string; complementos?: string[] }>(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("movement_org_process_idx").on(t.orgId, t.processId)],
);

// ─── Tags/etiquetas de classificação (tenant-scoped) ────────
// Etiquetas coloridas livres (ex.: "Trabalhista", "Polo passivo"). N:N com processos.
export const tags = pgTable(
  "tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("#64748b"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("tag_org_idx").on(t.orgId)],
);

export const processTags = pgTable(
  "process_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id")
      .notNull()
      .references(() => processes.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("process_tag_uq").on(t.processId, t.tagId),
    index("process_tag_org_idx").on(t.orgId),
  ],
);

// ─── Templates de e-mail institucional (tenant-scoped) ──────
export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    format: emailFormatEnum("format").notNull().default("markdown"),
    trigger: text("trigger").notNull().default("manual"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("email_tpl_org_idx").on(t.orgId)],
);

// ─── Publicações / intimações capturadas (tenant-scoped) ────
export const publications = pgTable(
  "publications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id").references(() => processes.id, { onDelete: "set null" }),
    date: date("date").notNull(),
    source: publicationSourceEnum("source").notNull().default("manual"),
    oabMonitored: text("oab_monitored"),
    content: text("content").notNull(),
    status: publicationStatusEnum("status").notNull().default("nova"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("publication_org_idx").on(t.orgId)],
);

// ─── Prazos (tenant-scoped) — o coração do "nunca perder prazo" ──
export const deadlines = pgTable(
  "deadlines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id").references(() => processes.id, { onDelete: "set null" }),
    publicationId: uuid("publication_id").references(() => publications.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    startDate: date("start_date"),
    dueDate: date("due_date").notNull(),
    businessDays: integer("business_days"),
    fatal: boolean("fatal").notNull().default(true),
    priority: deadlinePriorityEnum("priority").notNull().default("normal"),
    status: deadlineStatusEnum("status").notNull().default("pendente"),
    responsibleUserId: uuid("responsible_user_id").references(() => users.id, { onDelete: "set null" }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("deadline_org_idx").on(t.orgId),
    index("deadline_org_status_idx").on(t.orgId, t.status),
  ],
);

// ─── Audiências (tenant-scoped) ─────────────────────────────
export const hearings = pgTable(
  "hearings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id").references(() => processes.id, { onDelete: "set null" }),
    responsibleUserId: uuid("responsible_user_id").references(() => users.id, { onDelete: "set null" }),
    type: hearingTypeEnum("type").notNull().default("outra"),
    mode: hearingModeEnum("mode").notNull().default("presencial"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    location: text("location"),
    status: hearingStatusEnum("status").notNull().default("agendada"),
    attended: boolean("attended"),
    outcome: text("outcome"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("hearing_org_idx").on(t.orgId),
    index("hearing_org_status_idx").on(t.orgId, t.status),
  ],
);

// ─── Documentos / GED (tenant-scoped) ───────────────────────
// MVP: binário guardado como base64 na coluna `content` (igual IDASAM).
// Em escala → mover para object storage (R2/S3) atrás de um adapter.
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    processId: uuid("process_id").references(() => processes.id, { onDelete: "set null" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    category: documentCategoryEnum("category").notNull().default("outro"),
    tags: text("tags").array(),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    content: text("content").notNull(), // base64 (upload) OU HTML do corpo (documento gerado editável)
    editable: boolean("editable").notNull().default(false), // gerado por template → reabre no editor
    // Assinatura eletrônica (avançada — MP 2.200-2/2001 art.10§2º)
    signatureStatus: signatureStatusEnum("signature_status").notNull().default("nao_solicitado"),
    signatureToken: text("signature_token"),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    signerName: text("signer_name"),
    signerIp: text("signer_ip"),
    signerGeo: jsonb("signer_geo").$type<{ lat?: number; lng?: number; accuracy?: number }>(),
    contentHash: text("content_hash"),
    uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("document_org_idx").on(t.orgId),
    index("document_org_process_idx").on(t.orgId, t.processId),
  ],
);

// ─── Modelos de documento (templates com {{variáveis}}) ─────
export const docTemplates = pgTable(
  "doc_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: documentCategoryEnum("category").notNull().default("outro"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("doctpl_org_idx").on(t.orgId)],
);

// ─── Financeiro (tenant-scoped) ─────────────────────────────
// Lançamentos a receber (honorários/êxito/sucumbência/consultivo) e a pagar
// (custas/despesas reembolsáveis). Vínculo opcional a cliente e/ou processo.
export const financialEntries = pgTable(
  "financial_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    processId: uuid("process_id").references(() => processes.id, { onDelete: "set null" }),
    type: financialTypeEnum("type").notNull().default("receita"),
    category: financialCategoryEnum("category").notNull().default("honorarios_contratuais"),
    description: text("description").notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    dueDate: date("due_date"), // vencimento
    paidDate: date("paid_date"), // data de baixa/pagamento
    status: financialStatusEnum("status").notNull().default("pendente"),
    paymentMethod: text("payment_method"),
    responsibleUserId: uuid("responsible_user_id").references(() => users.id, { onDelete: "set null" }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("finance_org_idx").on(t.orgId),
    index("finance_org_status_idx").on(t.orgId, t.status),
  ],
);

// ─── Consultivo / não-contencioso (tenant-scoped) ───────────
// Matérias consultivas: pareceres, consultas, contratos, due diligence, compliance.
export const advisoryMatters = pgTable(
  "advisory_matters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    responsibleUserId: uuid("responsible_user_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    type: advisoryTypeEnum("type").notNull().default("consulta"),
    area: text("area"), // trabalhista, tributário, societário…
    origin: text("origin").notNull().default("escritorio"), // "cliente" quando aberto pelo portal
    lastMessageSide: text("last_message_side"), // 'cliente' | 'escritorio' — lado da última mensagem
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    clientSeenAt: timestamp("client_seen_at", { withTimezone: true }), // quando o cliente abriu por último
    firmSeenAt: timestamp("firm_seen_at", { withTimezone: true }), // quando o escritório abriu por último
    status: advisoryStatusEnum("status").notNull().default("em_analise"),
    priority: deadlinePriorityEnum("priority").notNull().default("normal"),
    dueDate: date("due_date"), // prazo de entrega
    deliveredAt: date("delivered_at"),
    description: text("description"), // escopo
    valueCents: bigint("value_cents", { mode: "number" }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("advisory_org_idx").on(t.orgId),
    index("advisory_org_status_idx").on(t.orgId, t.status),
  ],
);

// ─── Thread de mensagens da matéria consultiva (cliente ⇄ escritório) ──
export const advisoryMessages = pgTable(
  "advisory_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    matterId: uuid("matter_id")
      .notNull()
      .references(() => advisoryMatters.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id").references(() => users.id, { onDelete: "set null" }),
    side: text("side").notNull(), // 'cliente' | 'escritorio'
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("advmsg_org_matter_idx").on(t.orgId, t.matterId)],
);

// ─── Trilha de auditoria (LGPD / sigilo) ────────────────────
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorStaffId: uuid("actor_staff_id").references(() => staffUsers.id, { onDelete: "set null" }),
    action: auditActionEnum("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_org_idx").on(t.orgId), index("audit_created_idx").on(t.createdAt)],
);

// ─── Tipos inferidos ────────────────────────────────────────
export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type StaffUser = typeof staffUsers.$inferSelect;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Membership = typeof memberships.$inferSelect;
export type MembershipRole = Membership["role"];
export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;
export type Process = typeof processes.$inferSelect;
export type NewProcess = typeof processes.$inferInsert;
export type ProcessParty = typeof processParties.$inferSelect;
export type NewProcessParty = typeof processParties.$inferInsert;
export type ProcessMovement = typeof processMovements.$inferSelect;
export type NewProcessMovement = typeof processMovements.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
export type ProcessTag = typeof processTags.$inferSelect;
export type NewProcessTag = typeof processTags.$inferInsert;
export type EmailTemplate = typeof emailTemplates.$inferSelect;
export type NewEmailTemplate = typeof emailTemplates.$inferInsert;
export type Publication = typeof publications.$inferSelect;
export type NewPublication = typeof publications.$inferInsert;
export type Deadline = typeof deadlines.$inferSelect;
export type NewDeadline = typeof deadlines.$inferInsert;
export type Hearing = typeof hearings.$inferSelect;
export type NewHearing = typeof hearings.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocTemplate = typeof docTemplates.$inferSelect;
export type NewDocTemplate = typeof docTemplates.$inferInsert;
export type FinancialEntry = typeof financialEntries.$inferSelect;
export type NewFinancialEntry = typeof financialEntries.$inferInsert;
export type AdvisoryMatter = typeof advisoryMatters.$inferSelect;
export type NewAdvisoryMatter = typeof advisoryMatters.$inferInsert;
export type AdvisoryMessage = typeof advisoryMessages.$inferSelect;
export type NewAdvisoryMessage = typeof advisoryMessages.$inferInsert;
export type AuditEntry = typeof auditLog.$inferSelect;
export type NewAuditEntry = typeof auditLog.$inferInsert;
