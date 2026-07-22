import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

const TYPES = ["parecer", "consulta", "contrato", "due_diligence", "compliance", "outro"] as const;
const STATUSES = ["em_analise", "em_elaboracao", "em_revisao", "entregue", "arquivado"] as const;
const PRIORITIES = ["normal", "alta", "urgente"] as const;

router.get("/", async (req: AppRequest, res) => {
  const { status, type, clientId, responsavel } = req.query;
  res.json(
    await storage.advisory.list(req.orgId!, {
      status: typeof status === "string" ? (status as (typeof STATUSES)[number]) : undefined,
      type: typeof type === "string" ? (type as (typeof TYPES)[number]) : undefined,
      clientId: typeof clientId === "string" ? clientId : undefined,
      responsavel: typeof responsavel === "string" ? responsavel : undefined,
    }),
  );
});

const createSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
  title: z.string().min(1),
  type: z.enum(TYPES).optional(),
  area: z.string().nullable().optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  valueCents: z.number().int().nullable().optional(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const b = parsed.data;
  const created = await storage.advisory.create(req.orgId!, {
    clientId: b.clientId ?? null,
    responsibleUserId: b.responsibleUserId ?? null,
    title: b.title,
    type: b.type ?? "consulta",
    area: b.area ?? null,
    priority: b.priority ?? "normal",
    dueDate: b.dueDate ?? null,
    description: b.description ?? null,
    valueCents: b.valueCents ?? null,
    createdByUserId: req.user!.userId,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "advisory_matter",
    entityId: created.id,
    ip: req.ip,
  });
  res.status(201).json(created);
});

const patchSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).optional(),
  type: z.enum(TYPES).optional(),
  area: z.string().nullable().optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: z.string().nullable().optional(),
  deliveredAt: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  valueCents: z.number().int().nullable().optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.advisory.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Matéria consultiva não encontrada" });
  res.json(updated);
});

router.delete("/:id", requireStaff, async (req: AppRequest, res) => {
  await storage.advisory.delete(req.orgId!, req.params.id as string);
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "delete",
    entity: "advisory_matter",
    entityId: req.params.id as string,
    ip: req.ip,
  });
  res.json({ ok: true });
});

// Matéria + thread de mensagens (o "universo" da consulta). Abrir marca como visto pelo escritório.
router.get("/:id", async (req: AppRequest, res) => {
  const m = await storage.advisory.get(req.orgId!, req.params.id as string);
  if (!m) return res.status(404).json({ error: "Matéria não encontrada" });
  const messages = await storage.advisoryMessages.list(req.orgId!, m.id);
  await storage.advisory.update(req.orgId!, m.id, { firmSeenAt: new Date() });
  res.json({ ...m, messages });
});

// O escritório responde na thread.
const msgSchema = z.object({ body: z.string().min(1) });
router.post("/:id/messages", requireStaff, async (req: AppRequest, res) => {
  const parsed = msgSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Escreva a resposta." });
  const m = await storage.advisory.get(req.orgId!, req.params.id as string);
  if (!m) return res.status(404).json({ error: "Matéria não encontrada" });
  const msg = await storage.advisoryMessages.create(req.orgId!, m.id, {
    authorUserId: req.user!.userId,
    side: "escritorio",
    body: parsed.data.body.trim(),
  });
  await storage.advisory.update(req.orgId!, m.id, { lastMessageSide: "escritorio", lastMessageAt: new Date() });
  res.status(201).json(msg);
});

export default router;
