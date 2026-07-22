import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

type HearingStatus = "agendada" | "realizada" | "adiada" | "cancelada";
const TYPES = ["conciliacao", "instrucao", "una", "julgamento", "custodia", "justificacao", "outra"] as const;
const MODES = ["presencial", "virtual", "hibrida"] as const;

router.get("/", async (req: AppRequest, res) => {
  const { status, responsavel, processId } = req.query;
  res.json(
    await storage.hearings.list(req.orgId!, {
      status: typeof status === "string" ? (status as HearingStatus) : undefined,
      responsavel: typeof responsavel === "string" ? responsavel : undefined,
      processId: typeof processId === "string" ? processId : undefined,
    }),
  );
});

const createSchema = z.object({
  processId: z.string().uuid().optional().nullable(),
  responsibleUserId: z.string().uuid().optional().nullable(),
  type: z.enum(TYPES).optional(),
  mode: z.enum(MODES).optional(),
  scheduledAt: z.string(),
  location: z.string().optional().nullable(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const b = parsed.data;
  const created = await storage.hearings.create(req.orgId!, {
    processId: b.processId ?? null,
    responsibleUserId: b.responsibleUserId ?? null,
    type: b.type ?? "outra",
    mode: b.mode ?? "presencial",
    scheduledAt: new Date(b.scheduledAt),
    location: b.location ?? null,
    createdByUserId: req.user!.userId,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "hearing",
    entityId: created.id,
    ip: req.ip,
  });
  res.status(201).json(created);
});

router.get("/:id", async (req: AppRequest, res) => {
  const h = await storage.hearings.get(req.orgId!, req.params.id as string);
  if (!h) return res.status(404).json({ error: "Audiência não encontrada" });
  res.json(h);
});

const patchSchema = z.object({
  processId: z.string().uuid().nullable().optional(),
  responsibleUserId: z.string().uuid().nullable().optional(),
  type: z.enum(TYPES).optional(),
  mode: z.enum(MODES).optional(),
  scheduledAt: z.string().optional(),
  location: z.string().nullable().optional(),
  status: z.enum(["agendada", "realizada", "adiada", "cancelada"]).optional(),
  attended: z.boolean().nullable().optional(),
  outcome: z.string().nullable().optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const { scheduledAt, ...rest } = parsed.data;
  const data = { ...rest, ...(scheduledAt ? { scheduledAt: new Date(scheduledAt) } : {}) };
  const updated = await storage.hearings.update(req.orgId!, req.params.id as string, data);
  if (!updated) return res.status(404).json({ error: "Audiência não encontrada" });
  res.json(updated);
});

export default router;
