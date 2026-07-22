import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import { publicacoesAdapter } from "../services/processual/publicacoes";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

type PubStatus = "nova" | "vinculada" | "descartada";

router.get("/", async (req: AppRequest, res) => {
  const { status } = req.query;
  res.json(
    await storage.publications.list(req.orgId!, {
      status: typeof status === "string" ? (status as PubStatus) : undefined,
    }),
  );
});

const createSchema = z.object({
  date: z.string(),
  content: z.string().min(1),
  oabMonitored: z.string().optional().nullable(),
  processId: z.string().uuid().optional().nullable(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const pub = await storage.publications.create(req.orgId!, {
    date: parsed.data.date,
    content: parsed.data.content,
    oabMonitored: parsed.data.oabMonitored ?? null,
    processId: parsed.data.processId ?? null,
    source: "manual",
    status: parsed.data.processId ? "vinculada" : "nova",
  });
  res.status(201).json(pub);
});

const patchSchema = z.object({
  status: z.enum(["nova", "vinculada", "descartada"]).optional(),
  processId: z.string().uuid().nullable().optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.publications.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Publicação não encontrada" });
  res.json(updated);
});

// Sincronizar via provider (adapter). Gracioso quando ainda não configurado.
router.post("/sync", requireStaff, async (_req: AppRequest, res) => {
  if (!publicacoesAdapter.configured()) {
    return res.json({
      configured: false,
      provider: publicacoesAdapter.name,
      message: "Provider de publicações ainda não configurado (Judit/Escavador/Codilo). Captura manual disponível.",
    });
  }
  try {
    const items = await publicacoesAdapter.fetchNew("");
    res.json({ configured: true, provider: publicacoesAdapter.name, captured: items.length });
  } catch (e) {
    res.json({ configured: true, provider: publicacoesAdapter.name, error: (e as Error).message });
  }
});

export default router;
