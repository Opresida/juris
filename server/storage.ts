/**
 * Camada de acesso a dados. GARANTIA DE ISOLAMENTO:
 * todo método de domínio recebe `orgId` e filtra por ele — `assertOrg` bloqueia
 * qualquer chamada sem tenant. Nenhuma query de domínio vaza entre escritórios.
 */
import { and, eq, desc, ilike, inArray, count } from "drizzle-orm";
import { db } from "./db";
import {
  organizations,
  users,
  memberships,
  clients,
  processes,
  processParties,
  processMovements,
  tags,
  processTags,
  publications,
  deadlines,
  hearings,
  documents,
  docTemplates,
  emailTemplates,
  financialEntries,
  advisoryMatters,
  advisoryMessages,
  auditLog,
  type NewOrganization,
  type NewUser,
  type NewClient,
  type NewProcess,
  type Process,
  type NewProcessParty,
  type NewProcessMovement,
  type NewTag,
  type NewPublication,
  type Publication,
  type NewDeadline,
  type Deadline,
  type NewHearing,
  type Hearing,
  type NewDocument,
  type Document,
  type NewDocTemplate,
  type DocTemplate,
  type OrgLetterhead,
  type NewEmailTemplate,
  type NewFinancialEntry,
  type FinancialEntry,
  type NewAdvisoryMatter,
  type AdvisoryMatter,
  type NewAdvisoryMessage,
  type NewAuditEntry,
  type MembershipRole,
} from "../shared/schema";

function assertOrg(orgId: string | undefined): asserts orgId is string {
  if (!orgId) throw new Error("orgId obrigatório — query de domínio sem tenant bloqueada");
}

export const storage = {
  orgs: {
    async getById(id: string) {
      return (await db.select().from(organizations).where(eq(organizations.id, id)))[0];
    },
    async getBySlug(slug: string) {
      return (await db.select().from(organizations).where(eq(organizations.slug, slug)))[0];
    },
    async getBySubdomain(sub: string) {
      return (await db.select().from(organizations).where(eq(organizations.subdomain, sub)))[0];
    },
    async create(data: NewOrganization) {
      return (await db.insert(organizations).values(data).returning())[0];
    },
    async updateLetterhead(id: string, letterhead: OrgLetterhead) {
      return (
        await db.update(organizations).set({ letterhead }).where(eq(organizations.id, id)).returning()
      )[0];
    },
  },

  users: {
    async getByEmail(email: string) {
      return (await db.select().from(users).where(eq(users.email, email)))[0];
    },
    async getById(id: string) {
      return (await db.select().from(users).where(eq(users.id, id)))[0];
    },
    async create(data: NewUser) {
      return (await db.insert(users).values(data).returning())[0];
    },
  },

  memberships: {
    async forUserOrg(userId: string, orgId: string) {
      return (
        await db
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, userId), eq(memberships.orgId, orgId)))
      )[0];
    },
    /** Organizações que o usuário acessa (para a tela de escolha pós-login). */
    async listForUser(userId: string) {
      return db
        .select({
          orgId: organizations.id,
          slug: organizations.slug,
          name: organizations.name,
          role: memberships.role,
        })
        .from(memberships)
        .innerJoin(organizations, eq(memberships.orgId, organizations.id))
        .where(and(eq(memberships.userId, userId), eq(memberships.active, true)));
    },
    async create(orgId: string, userId: string, role: MembershipRole) {
      return (await db.insert(memberships).values({ orgId, userId, role }).returning())[0];
    },
    /** Usuários (equipe) da org — para seletor de responsável. */
    async listUsersForOrg(orgId: string) {
      return db
        .select({
          userId: users.id,
          name: users.name,
          email: users.email,
          role: memberships.role,
        })
        .from(memberships)
        .innerJoin(users, eq(memberships.userId, users.id))
        .where(and(eq(memberships.orgId, orgId), eq(memberships.active, true)));
    },
  },

  clients: {
    async list(orgId: string) {
      assertOrg(orgId);
      return db.select().from(clients).where(eq(clients.orgId, orgId)).orderBy(desc(clients.createdAt));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(clients).where(and(eq(clients.orgId, orgId), eq(clients.id, id)))
      )[0];
    },
    /** Ficha do cliente vinculada a um login do portal (org + userId). */
    async getByUserId(orgId: string, userId: string) {
      assertOrg(orgId);
      return (
        await db.select().from(clients).where(and(eq(clients.orgId, orgId), eq(clients.userId, userId)))
      )[0];
    },
    async setPortalUser(orgId: string, id: string, userId: string) {
      assertOrg(orgId);
      return (
        await db
          .update(clients)
          .set({ userId })
          .where(and(eq(clients.orgId, orgId), eq(clients.id, id)))
          .returning()
      )[0];
    },
    async create(orgId: string, data: Omit<NewClient, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(clients).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewClient, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(clients)
          .set(data)
          .where(and(eq(clients.orgId, orgId), eq(clients.id, id)))
          .returning()
      )[0];
    },
  },

  processes: {
    async list(
      orgId: string,
      filters?: {
        q?: string;
        area?: string;
        status?: Process["status"];
        responsavel?: string;
        clientId?: string;
        vara?: string;
        tagId?: string;
      },
    ) {
      assertOrg(orgId);
      const conds = [eq(processes.orgId, orgId)];
      if (filters?.area) conds.push(ilike(processes.area, `%${filters.area}%`));
      if (filters?.status) conds.push(eq(processes.status, filters.status));
      if (filters?.responsavel) conds.push(eq(processes.responsibleUserId, filters.responsavel));
      if (filters?.clientId) conds.push(eq(processes.clientId, filters.clientId));
      if (filters?.vara) conds.push(ilike(processes.vara, `%${filters.vara}%`));
      if (filters?.q) conds.push(ilike(processes.cnjNumber, `%${filters.q}%`));
      // filtro por tag: só processos que têm o vínculo com aquela tag
      if (filters?.tagId) {
        conds.push(
          inArray(
            processes.id,
            db
              .select({ id: processTags.processId })
              .from(processTags)
              .where(and(eq(processTags.orgId, orgId), eq(processTags.tagId, filters.tagId))),
          ),
        );
      }
      const rows = await db
        .select()
        .from(processes)
        .where(and(...conds))
        .orderBy(desc(processes.createdAt));
      // anexa as tags de cada processo (N:N)
      const assigns = await db
        .select({ processId: processTags.processId, id: tags.id, name: tags.name, color: tags.color })
        .from(processTags)
        .innerJoin(tags, eq(processTags.tagId, tags.id))
        .where(eq(processTags.orgId, orgId));
      const byProc = new Map<string, { id: string; name: string; color: string }[]>();
      for (const a of assigns) {
        const arr = byProc.get(a.processId) ?? [];
        arr.push({ id: a.id, name: a.name, color: a.color });
        byProc.set(a.processId, arr);
      }
      return rows.map((r) => ({ ...r, tags: byProc.get(r.id) ?? [] }));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(processes).where(and(eq(processes.orgId, orgId), eq(processes.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewProcess, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(processes).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewProcess, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(processes)
          .set(data)
          .where(and(eq(processes.orgId, orgId), eq(processes.id, id)))
          .returning()
      )[0];
    },
  },

  parties: {
    async list(orgId: string, processId: string) {
      assertOrg(orgId);
      return db
        .select()
        .from(processParties)
        .where(and(eq(processParties.orgId, orgId), eq(processParties.processId, processId)));
    },
    async create(orgId: string, processId: string, data: Omit<NewProcessParty, "orgId" | "processId">) {
      assertOrg(orgId);
      return (
        await db.insert(processParties).values({ ...data, orgId, processId }).returning()
      )[0];
    },
    async delete(orgId: string, processId: string, id: string) {
      assertOrg(orgId);
      await db
        .delete(processParties)
        .where(
          and(
            eq(processParties.orgId, orgId),
            eq(processParties.processId, processId),
            eq(processParties.id, id),
          ),
        );
    },
  },

  movements: {
    async list(orgId: string, processId: string) {
      assertOrg(orgId);
      return db
        .select()
        .from(processMovements)
        .where(and(eq(processMovements.orgId, orgId), eq(processMovements.processId, processId)))
        .orderBy(desc(processMovements.date));
    },
    async create(
      orgId: string,
      processId: string,
      data: Omit<NewProcessMovement, "orgId" | "processId">,
    ) {
      assertOrg(orgId);
      return (
        await db.insert(processMovements).values({ ...data, orgId, processId }).returning()
      )[0];
    },
    async update(
      orgId: string,
      processId: string,
      id: string,
      data: Partial<Omit<NewProcessMovement, "orgId" | "processId" | "id">>,
    ) {
      assertOrg(orgId);
      return (
        await db
          .update(processMovements)
          .set(data)
          .where(
            and(
              eq(processMovements.orgId, orgId),
              eq(processMovements.processId, processId),
              eq(processMovements.id, id),
            ),
          )
          .returning()
      )[0];
    },
  },

  tags: {
    // Cada tag com a contagem de processos que a usam (para a tela de gerência).
    async list(orgId: string) {
      assertOrg(orgId);
      return db
        .select({ id: tags.id, name: tags.name, color: tags.color, usageCount: count(processTags.id) })
        .from(tags)
        .leftJoin(processTags, eq(processTags.tagId, tags.id))
        .where(eq(tags.orgId, orgId))
        .groupBy(tags.id)
        .orderBy(tags.name);
    },
    async create(orgId: string, data: Omit<NewTag, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(tags).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Pick<NewTag, "name" | "color">>) {
      assertOrg(orgId);
      return (
        await db
          .update(tags)
          .set(data)
          .where(and(eq(tags.orgId, orgId), eq(tags.id, id)))
          .returning()
      )[0];
    },
    async delete(orgId: string, id: string) {
      assertOrg(orgId);
      await db.delete(tags).where(and(eq(tags.orgId, orgId), eq(tags.id, id)));
    },
  },

  processTags: {
    async listForProcess(orgId: string, processId: string) {
      assertOrg(orgId);
      return db
        .select({ id: tags.id, name: tags.name, color: tags.color })
        .from(processTags)
        .innerJoin(tags, eq(processTags.tagId, tags.id))
        .where(and(eq(processTags.orgId, orgId), eq(processTags.processId, processId)));
    },
    async add(orgId: string, processId: string, tagId: string) {
      assertOrg(orgId);
      await db.insert(processTags).values({ orgId, processId, tagId }).onConflictDoNothing();
    },
    async remove(orgId: string, processId: string, tagId: string) {
      assertOrg(orgId);
      await db
        .delete(processTags)
        .where(
          and(
            eq(processTags.orgId, orgId),
            eq(processTags.processId, processId),
            eq(processTags.tagId, tagId),
          ),
        );
    },
  },

  publications: {
    async list(orgId: string, filters?: { status?: Publication["status"] }) {
      assertOrg(orgId);
      const conds = [eq(publications.orgId, orgId)];
      if (filters?.status) conds.push(eq(publications.status, filters.status));
      return db.select().from(publications).where(and(...conds)).orderBy(desc(publications.date));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(publications).where(and(eq(publications.orgId, orgId), eq(publications.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewPublication, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(publications).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewPublication, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(publications)
          .set(data)
          .where(and(eq(publications.orgId, orgId), eq(publications.id, id)))
          .returning()
      )[0];
    },
  },

  deadlines: {
    async list(
      orgId: string,
      filters?: { status?: Deadline["status"]; responsavel?: string; processId?: string },
    ) {
      assertOrg(orgId);
      const conds = [eq(deadlines.orgId, orgId)];
      if (filters?.status) conds.push(eq(deadlines.status, filters.status));
      if (filters?.responsavel) conds.push(eq(deadlines.responsibleUserId, filters.responsavel));
      if (filters?.processId) conds.push(eq(deadlines.processId, filters.processId));
      return db.select().from(deadlines).where(and(...conds)).orderBy(deadlines.dueDate);
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(deadlines).where(and(eq(deadlines.orgId, orgId), eq(deadlines.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewDeadline, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(deadlines).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewDeadline, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(deadlines)
          .set(data)
          .where(and(eq(deadlines.orgId, orgId), eq(deadlines.id, id)))
          .returning()
      )[0];
    },
  },

  hearings: {
    async list(
      orgId: string,
      filters?: { status?: Hearing["status"]; responsavel?: string; processId?: string },
    ) {
      assertOrg(orgId);
      const conds = [eq(hearings.orgId, orgId)];
      if (filters?.status) conds.push(eq(hearings.status, filters.status));
      if (filters?.responsavel) conds.push(eq(hearings.responsibleUserId, filters.responsavel));
      if (filters?.processId) conds.push(eq(hearings.processId, filters.processId));
      return db.select().from(hearings).where(and(...conds)).orderBy(hearings.scheduledAt);
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(hearings).where(and(eq(hearings.orgId, orgId), eq(hearings.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewHearing, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(hearings).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewHearing, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(hearings)
          .set(data)
          .where(and(eq(hearings.orgId, orgId), eq(hearings.id, id)))
          .returning()
      )[0];
    },
  },

  documents: {
    // Lista SEM o binário (content) — leve.
    async list(
      orgId: string,
      filters?: { processId?: string; clientId?: string; category?: Document["category"]; q?: string },
    ) {
      assertOrg(orgId);
      const conds = [eq(documents.orgId, orgId)];
      if (filters?.processId) conds.push(eq(documents.processId, filters.processId));
      if (filters?.clientId) conds.push(eq(documents.clientId, filters.clientId));
      if (filters?.category) conds.push(eq(documents.category, filters.category));
      if (filters?.q) conds.push(ilike(documents.name, `%${filters.q}%`));
      return db
        .select({
          id: documents.id,
          processId: documents.processId,
          clientId: documents.clientId,
          name: documents.name,
          category: documents.category,
          tags: documents.tags,
          mimeType: documents.mimeType,
          sizeBytes: documents.sizeBytes,
          editable: documents.editable,
          signatureStatus: documents.signatureStatus,
          signedAt: documents.signedAt,
          signerName: documents.signerName,
          uploadedByUserId: documents.uploadedByUserId,
          createdAt: documents.createdAt,
        })
        .from(documents)
        .where(and(...conds))
        .orderBy(desc(documents.createdAt));
    },
    async getContent(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db
          .select({ name: documents.name, mimeType: documents.mimeType, content: documents.content })
          .from(documents)
          .where(and(eq(documents.orgId, orgId), eq(documents.id, id)))
      )[0];
    },
    /** Info de assinatura + dono (para o portal montar o link /assinar/:token com segurança). */
    async getSignInfo(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db
          .select({
            clientId: documents.clientId,
            editable: documents.editable,
            signatureStatus: documents.signatureStatus,
            signatureToken: documents.signatureToken,
          })
          .from(documents)
          .where(and(eq(documents.orgId, orgId), eq(documents.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewDocument, "orgId">) {
      assertOrg(orgId);
      return (
        await db
          .insert(documents)
          .values({ ...data, orgId })
          .returning({
            id: documents.id,
            processId: documents.processId,
            clientId: documents.clientId,
            name: documents.name,
            category: documents.category,
            tags: documents.tags,
            mimeType: documents.mimeType,
            sizeBytes: documents.sizeBytes,
            editable: documents.editable,
            uploadedByUserId: documents.uploadedByUserId,
            createdAt: documents.createdAt,
          })
      )[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewDocument, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(documents)
          .set(data)
          .where(and(eq(documents.orgId, orgId), eq(documents.id, id)))
          .returning({
            id: documents.id,
            name: documents.name,
            category: documents.category,
            editable: documents.editable,
          })
      )[0];
    },
    // Busca global por token (acesso público na página de assinatura).
    async getByToken(token: string) {
      return (await db.select().from(documents).where(eq(documents.signatureToken, token)))[0];
    },
    async requestSignature(orgId: string, id: string, token: string) {
      assertOrg(orgId);
      return (
        await db
          .update(documents)
          .set({ signatureStatus: "pendente", signatureToken: token })
          .where(and(eq(documents.orgId, orgId), eq(documents.id, id)))
          .returning({ id: documents.id, signatureStatus: documents.signatureStatus })
      )[0];
    },
    async recordSignature(
      token: string,
      data: {
        signerName: string;
        signerIp?: string | null;
        signerGeo?: { lat?: number; lng?: number; accuracy?: number } | null;
        contentHash: string;
      },
    ) {
      return (
        await db
          .update(documents)
          .set({
            signatureStatus: "assinado",
            signedAt: new Date(),
            signerName: data.signerName,
            signerIp: data.signerIp ?? null,
            signerGeo: data.signerGeo ?? null,
            contentHash: data.contentHash,
          })
          .where(eq(documents.signatureToken, token))
          .returning({ id: documents.id, signatureStatus: documents.signatureStatus })
      )[0];
    },
    async delete(orgId: string, id: string) {
      assertOrg(orgId);
      await db.delete(documents).where(and(eq(documents.orgId, orgId), eq(documents.id, id)));
    },
  },

  finance: {
    async list(
      orgId: string,
      filters?: {
        status?: FinancialEntry["status"];
        type?: FinancialEntry["type"];
        clientId?: string;
        processId?: string;
      },
    ) {
      assertOrg(orgId);
      const conds = [eq(financialEntries.orgId, orgId)];
      if (filters?.status) conds.push(eq(financialEntries.status, filters.status));
      if (filters?.type) conds.push(eq(financialEntries.type, filters.type));
      if (filters?.clientId) conds.push(eq(financialEntries.clientId, filters.clientId));
      if (filters?.processId) conds.push(eq(financialEntries.processId, filters.processId));
      return db.select().from(financialEntries).where(and(...conds)).orderBy(desc(financialEntries.createdAt));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db
          .select()
          .from(financialEntries)
          .where(and(eq(financialEntries.orgId, orgId), eq(financialEntries.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewFinancialEntry, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(financialEntries).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewFinancialEntry, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(financialEntries)
          .set(data)
          .where(and(eq(financialEntries.orgId, orgId), eq(financialEntries.id, id)))
          .returning()
      )[0];
    },
    async delete(orgId: string, id: string) {
      assertOrg(orgId);
      await db.delete(financialEntries).where(and(eq(financialEntries.orgId, orgId), eq(financialEntries.id, id)));
    },
  },

  advisory: {
    async list(
      orgId: string,
      filters?: {
        status?: AdvisoryMatter["status"];
        type?: AdvisoryMatter["type"];
        clientId?: string;
        responsavel?: string;
      },
    ) {
      assertOrg(orgId);
      const conds = [eq(advisoryMatters.orgId, orgId)];
      if (filters?.status) conds.push(eq(advisoryMatters.status, filters.status));
      if (filters?.type) conds.push(eq(advisoryMatters.type, filters.type));
      if (filters?.clientId) conds.push(eq(advisoryMatters.clientId, filters.clientId));
      if (filters?.responsavel) conds.push(eq(advisoryMatters.responsibleUserId, filters.responsavel));
      return db.select().from(advisoryMatters).where(and(...conds)).orderBy(desc(advisoryMatters.createdAt));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db
          .select()
          .from(advisoryMatters)
          .where(and(eq(advisoryMatters.orgId, orgId), eq(advisoryMatters.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewAdvisoryMatter, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(advisoryMatters).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewAdvisoryMatter, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(advisoryMatters)
          .set(data)
          .where(and(eq(advisoryMatters.orgId, orgId), eq(advisoryMatters.id, id)))
          .returning()
      )[0];
    },
    async delete(orgId: string, id: string) {
      assertOrg(orgId);
      await db.delete(advisoryMatters).where(and(eq(advisoryMatters.orgId, orgId), eq(advisoryMatters.id, id)));
    },
  },

  advisoryMessages: {
    async list(orgId: string, matterId: string) {
      assertOrg(orgId);
      return db
        .select()
        .from(advisoryMessages)
        .where(and(eq(advisoryMessages.orgId, orgId), eq(advisoryMessages.matterId, matterId)))
        .orderBy(advisoryMessages.createdAt);
    },
    async create(orgId: string, matterId: string, data: Omit<NewAdvisoryMessage, "orgId" | "matterId">) {
      assertOrg(orgId);
      return (await db.insert(advisoryMessages).values({ ...data, orgId, matterId }).returning())[0];
    },
  },

  docTemplates: {
    async list(orgId: string) {
      assertOrg(orgId);
      return db.select().from(docTemplates).where(eq(docTemplates.orgId, orgId)).orderBy(desc(docTemplates.createdAt));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db.select().from(docTemplates).where(and(eq(docTemplates.orgId, orgId), eq(docTemplates.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewDocTemplate, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(docTemplates).values({ ...data, orgId }).returning())[0];
    },
    async update(orgId: string, id: string, data: Partial<Omit<NewDocTemplate, "orgId" | "id">>) {
      assertOrg(orgId);
      return (
        await db
          .update(docTemplates)
          .set(data)
          .where(and(eq(docTemplates.orgId, orgId), eq(docTemplates.id, id)))
          .returning()
      )[0];
    },
    async delete(orgId: string, id: string) {
      assertOrg(orgId);
      await db.delete(docTemplates).where(and(eq(docTemplates.orgId, orgId), eq(docTemplates.id, id)));
    },
  },

  emailTemplates: {
    async list(orgId: string) {
      assertOrg(orgId);
      return db.select().from(emailTemplates).where(eq(emailTemplates.orgId, orgId));
    },
    async get(orgId: string, id: string) {
      assertOrg(orgId);
      return (
        await db
          .select()
          .from(emailTemplates)
          .where(and(eq(emailTemplates.orgId, orgId), eq(emailTemplates.id, id)))
      )[0];
    },
    async create(orgId: string, data: Omit<NewEmailTemplate, "orgId">) {
      assertOrg(orgId);
      return (await db.insert(emailTemplates).values({ ...data, orgId }).returning())[0];
    },
  },

  audit: {
    async log(entry: NewAuditEntry) {
      await db.insert(auditLog).values(entry);
    },
  },
};
