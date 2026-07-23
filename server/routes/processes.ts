import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import { dataJudAdapter } from "../services/processual/datajud";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

type ProcessStatus = "ativo" | "suspenso" | "arquivado" | "encerrado";

// LISTA (com filtros: q por nº CNJ, área, status, responsável)
router.get("/", async (req: AppRequest, res) => {
  const { q, area, status, responsavel, clientId, vara, tagId } = req.query;
  res.json(
    await storage.processes.list(req.orgId!, {
      q: typeof q === "string" ? q : undefined,
      area: typeof area === "string" ? area : undefined,
      status: typeof status === "string" ? (status as ProcessStatus) : undefined,
      responsavel: typeof responsavel === "string" ? responsavel : undefined,
      clientId: typeof clientId === "string" ? clientId : undefined,
      vara: typeof vara === "string" ? vara : undefined,
      tagId: typeof tagId === "string" ? tagId : undefined,
    }),
  );
});

const processSchema = z.object({
  clientId: z.string().uuid().optional().nullable(),
  responsibleUserId: z.string().uuid().optional().nullable(),
  cnjNumber: z.string().optional().nullable(),
  court: z.string().optional().nullable(),
  comarca: z.string().optional().nullable(),
  vara: z.string().optional().nullable(),
  classe: z.string().optional().nullable(),
  assunto: z.string().optional().nullable(),
  area: z.string().optional().nullable(),
  instancia: z.string().optional().nullable(),
  fase: z.string().optional().nullable(),
  polo: z.enum(["ativo", "passivo", "outro"]).optional().nullable(),
  status: z.enum(["ativo", "suspenso", "arquivado", "encerrado"]).optional(),
  valueCents: z.number().int().nonnegative().optional().nullable(),
  dataDistribuicao: z.string().optional().nullable(),
  observacoes: z.string().optional().nullable(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = processSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const proc = await storage.processes.create(req.orgId!, parsed.data);
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "process",
    entityId: proc.id,
    ip: req.ip,
  });
  res.status(201).json(proc);
});

// DETALHE: processo + cliente + partes + movimentações
router.get("/:id", async (req: AppRequest, res) => {
  const id = req.params.id as string;
  const proc = await storage.processes.get(req.orgId!, id);
  if (!proc) return res.status(404).json({ error: "Processo não encontrado" });
  const [client, parties, movements, tagsList] = await Promise.all([
    proc.clientId ? storage.clients.get(req.orgId!, proc.clientId) : Promise.resolve(undefined),
    storage.parties.list(req.orgId!, id),
    storage.movements.list(req.orgId!, id),
    storage.processTags.listForProcess(req.orgId!, id),
  ]);
  res.json({ ...proc, client: client ?? null, parties, movements, tags: tagsList });
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = processSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.processes.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Processo não encontrado" });
  res.json(updated);
});

// PARTES
const partySchema = z.object({
  role: z.enum(["autor", "reu", "terceiro", "adv_contrario"]),
  name: z.string().min(1),
  document: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.post("/:id/parties", requireStaff, async (req: AppRequest, res) => {
  const id = req.params.id as string;
  const proc = await storage.processes.get(req.orgId!, id);
  if (!proc) return res.status(404).json({ error: "Processo não encontrado" });
  const parsed = partySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  res.status(201).json(await storage.parties.create(req.orgId!, id, parsed.data));
});

router.delete("/:id/parties/:pid", requireStaff, async (req: AppRequest, res) => {
  await storage.parties.delete(req.orgId!, req.params.id as string, req.params.pid as string);
  res.json({ ok: true });
});

// TAGS do processo (N:N — várias tags por processo)
router.post("/:id/tags", requireStaff, async (req: AppRequest, res) => {
  const id = req.params.id as string;
  const proc = await storage.processes.get(req.orgId!, id);
  if (!proc) return res.status(404).json({ error: "Processo não encontrado" });
  const tagId = typeof req.body?.tagId === "string" ? req.body.tagId : "";
  if (!tagId) return res.status(400).json({ error: "tagId obrigatório" });
  await storage.processTags.add(req.orgId!, id, tagId);
  res.status(201).json({ ok: true });
});

router.delete("/:id/tags/:tagId", requireStaff, async (req: AppRequest, res) => {
  await storage.processTags.remove(req.orgId!, req.params.id as string, req.params.tagId as string);
  res.json({ ok: true });
});

// MOVIMENTAÇÕES (timeline — manual agora; DataJud/publicações no módulo Prazos)
const movementSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  date: z.string().optional(),
  source: z.enum(["manual", "datajud", "publicacao"]).optional(),
});

router.post("/:id/movements", requireStaff, async (req: AppRequest, res) => {
  const id = req.params.id as string;
  const proc = await storage.processes.get(req.orgId!, id);
  if (!proc) return res.status(404).json({ error: "Processo não encontrado" });
  const parsed = movementSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const mov = await storage.movements.create(req.orgId!, id, {
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    source: parsed.data.source ?? "manual",
    createdByUserId: req.user!.userId,
    ...(parsed.data.date ? { date: new Date(parsed.data.date) } : {}),
  });
  res.status(201).json(mov);
});

// Sincronizar andamentos do DataJud (CNJ) → timeline do processo (com dedupe).
router.post("/:id/sync-datajud", requireStaff, async (req: AppRequest, res) => {
  const id = req.params.id as string;
  const proc = await storage.processes.get(req.orgId!, id);
  if (!proc) return res.status(404).json({ error: "Processo não encontrado" });
  if (!proc.cnjNumber) return res.status(400).json({ error: "Processo sem número CNJ" });

  let andamentos;
  try {
    andamentos = await dataJudAdapter.fetchByCnj(proc.cnjNumber);
  } catch (e) {
    return res.status(502).json({ error: `DataJud: ${(e as Error).message}` });
  }

  const existing = await storage.movements.list(req.orgId!, id);
  const byKey = new Map(existing.map((m) => [`${new Date(m.date).getTime()}|${m.title}`, m]));
  let inserted = 0;
  let backfilled = 0;
  for (const a of andamentos) {
    const dt = new Date(a.date);
    const k = `${dt.getTime()}|${a.title}`;
    const ex = byKey.get(k);
    if (ex) {
      if (!ex.meta) {
        await storage.movements.update(req.orgId!, id, ex.id, {
          meta: a.meta ?? null,
          description: a.description ?? null,
        });
        backfilled++;
      }
      continue;
    }
    await storage.movements.create(req.orgId!, id, {
      title: a.title,
      description: a.description ?? null,
      source: "datajud",
      date: dt,
      meta: a.meta ?? null,
      createdByUserId: req.user!.userId,
    });
    inserted++;
  }
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "update",
    entity: "process",
    entityId: id,
    meta: { datajud: { fetched: andamentos.length, inserted, backfilled } },
    ip: req.ip,
  });
  res.json({ fetched: andamentos.length, inserted, backfilled });
});

export default router;
