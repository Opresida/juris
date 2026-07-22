import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import { addBusinessDays, businessDaysBetween, toISODate } from "../services/prazos/businessDays";
import { sendTemplatedEmail } from "../email/send";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

type DeadlineStatus = "pendente" | "cumprido" | "perdido" | "cancelado";
const asDate = (iso: string) => new Date(`${iso}T00:00:00`);

// LISTA com `remaining` (dias úteis restantes até a data fatal), computado no servidor.
router.get("/", async (req: AppRequest, res) => {
  const { status, responsavel, processId } = req.query;
  const rows = await storage.deadlines.list(req.orgId!, {
    status: typeof status === "string" ? (status as DeadlineStatus) : undefined,
    responsavel: typeof responsavel === "string" ? responsavel : undefined,
    processId: typeof processId === "string" ? processId : undefined,
  });
  const today = new Date();
  res.json(
    rows.map((d) => ({
      ...d,
      remaining: d.dueDate ? businessDaysBetween(today, asDate(d.dueDate)) : null,
    })),
  );
});

// Prévia da data fatal (o form usa para mostrar o resultado do cálculo).
router.get("/preview", async (req: AppRequest, res) => {
  const { start, days } = req.query;
  if (typeof start !== "string" || typeof days !== "string") {
    return res.status(400).json({ error: "start e days obrigatórios" });
  }
  res.json({ dueDate: toISODate(addBusinessDays(asDate(start), parseInt(days, 10))) });
});

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  processId: z.string().uuid().optional().nullable(),
  publicationId: z.string().uuid().optional().nullable(),
  responsibleUserId: z.string().uuid().optional().nullable(),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  businessDays: z.number().int().positive().optional().nullable(),
  fatal: z.boolean().optional(),
  priority: z.enum(["normal", "alta", "urgente"]).optional(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const b = parsed.data;
  let dueDate = b.dueDate ?? null;
  if (!dueDate && b.startDate && b.businessDays) {
    dueDate = toISODate(addBusinessDays(asDate(b.startDate), b.businessDays));
  }
  if (!dueDate) return res.status(400).json({ error: "Informe a data fatal, ou início + dias úteis." });

  const created = await storage.deadlines.create(req.orgId!, {
    title: b.title,
    description: b.description ?? null,
    processId: b.processId ?? null,
    publicationId: b.publicationId ?? null,
    responsibleUserId: b.responsibleUserId ?? null,
    startDate: b.startDate ?? null,
    dueDate,
    businessDays: b.businessDays ?? null,
    fatal: b.fatal ?? true,
    priority: b.priority ?? "normal",
    createdByUserId: req.user!.userId,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "deadline",
    entityId: created.id,
    ip: req.ip,
  });
  res.status(201).json(created);
});

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
  dueDate: z.string().optional(),
  priority: z.enum(["normal", "alta", "urgente"]).optional(),
  fatal: z.boolean().optional(),
  status: z.enum(["pendente", "cumprido", "perdido", "cancelado"]).optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.deadlines.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Prazo não encontrado" });
  res.json(updated);
});

// Notificar o responsável por e-mail (usa o módulo de e-mail com a marca do tenant).
router.post("/:id/notify", requireStaff, async (req: AppRequest, res) => {
  const d = await storage.deadlines.get(req.orgId!, req.params.id as string);
  if (!d) return res.status(404).json({ error: "Prazo não encontrado" });
  const responsible = d.responsibleUserId ? await storage.users.getById(d.responsibleUserId) : undefined;
  if (!responsible?.email) return res.status(400).json({ error: "Prazo sem responsável com e-mail" });

  const remaining = businessDaysBetween(new Date(), asDate(d.dueDate));
  const sent = await sendTemplatedEmail({
    to: responsible.email,
    subject: "[Prazo] {{title}} — vence em {{due}}",
    body:
      "Olá {{name}},\n\nO prazo **{{title}}** vence em **{{due}}** " +
      "({{remaining}} dias úteis restantes).\n\nAcesse o JURIS para providenciar.",
    format: "markdown",
    vars: { title: d.title, due: d.dueDate, remaining: String(remaining), name: responsible.name },
    branding: req.org!.branding,
    orgName: req.org!.name,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "send_email",
    entity: "deadline",
    entityId: d.id,
    ip: req.ip,
  });
  res.json({ sent, to: responsible.email });
});

export default router;
