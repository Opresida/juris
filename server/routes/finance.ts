import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

const TYPES = ["receita", "despesa"] as const;
const CATEGORIES = [
  "honorarios_contratuais",
  "honorarios_exito",
  "honorarios_sucumbencia",
  "consultivo",
  "custas",
  "reembolsavel",
  "contas_fixas",
  "outro",
] as const;
const STATUSES = ["pendente", "pago", "cancelado"] as const;

router.get("/", async (req: AppRequest, res) => {
  const { status, type, clientId, processId } = req.query;
  res.json(
    await storage.finance.list(req.orgId!, {
      status: typeof status === "string" ? (status as (typeof STATUSES)[number]) : undefined,
      type: typeof type === "string" ? (type as (typeof TYPES)[number]) : undefined,
      clientId: typeof clientId === "string" ? clientId : undefined,
      processId: typeof processId === "string" ? processId : undefined,
    }),
  );
});

const createSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  processId: z.string().uuid().nullable().optional(),
  type: z.enum(TYPES).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().min(1),
  amountCents: z.number().int(),
  dueDate: z.string().nullable().optional(),
  paidDate: z.string().nullable().optional(),
  status: z.enum(STATUSES).optional(),
  paymentMethod: z.string().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const b = parsed.data;
  const created = await storage.finance.create(req.orgId!, {
    clientId: b.clientId ?? null,
    processId: b.processId ?? null,
    type: b.type ?? "receita",
    category: b.category ?? "honorarios_contratuais",
    description: b.description,
    amountCents: b.amountCents,
    dueDate: b.dueDate ?? null,
    paidDate: b.paidDate ?? null,
    status: b.status ?? "pendente",
    paymentMethod: b.paymentMethod ?? null,
    responsibleUserId: b.responsibleUserId ?? null,
    createdByUserId: req.user!.userId,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "financial_entry",
    entityId: created.id,
    ip: req.ip,
  });
  res.status(201).json(created);
});

const patchSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  processId: z.string().uuid().nullable().optional(),
  type: z.enum(TYPES).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().min(1).optional(),
  amountCents: z.number().int().optional(),
  dueDate: z.string().nullable().optional(),
  paidDate: z.string().nullable().optional(),
  status: z.enum(STATUSES).optional(),
  paymentMethod: z.string().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.finance.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Lançamento não encontrado" });
  res.json(updated);
});

router.delete("/:id", requireStaff, async (req: AppRequest, res) => {
  await storage.finance.delete(req.orgId!, req.params.id as string);
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "delete",
    entity: "financial_entry",
    entityId: req.params.id as string,
    ip: req.ip,
  });
  res.json({ ok: true });
});

export default router;
