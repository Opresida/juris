import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

const CATEGORIES = [
  "peticao",
  "contrato",
  "procuracao",
  "doc_pessoal",
  "decisao",
  "comprovante",
  "parecer",
  "outro",
] as const;

router.get("/", async (req: AppRequest, res) => {
  res.json(await storage.docTemplates.list(req.orgId!));
});

const baseSchema = z.object({
  name: z.string().min(1),
  category: z.enum(CATEGORIES).optional(),
  body: z.string().min(1),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = baseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const t = await storage.docTemplates.create(req.orgId!, {
    name: parsed.data.name,
    category: parsed.data.category ?? "outro",
    body: parsed.data.body,
  });
  res.status(201).json(t);
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = baseSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const t = await storage.docTemplates.update(req.orgId!, req.params.id as string, parsed.data);
  if (!t) return res.status(404).json({ error: "Modelo não encontrado" });
  res.json(t);
});

router.delete("/:id", requireStaff, async (req: AppRequest, res) => {
  await storage.docTemplates.delete(req.orgId!, req.params.id as string);
  res.json({ ok: true });
});

export default router;
