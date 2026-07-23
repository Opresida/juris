import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

router.get("/", async (req: AppRequest, res) => {
  res.json(await storage.tags.list(req.orgId!));
});

const tagSchema = z.object({
  name: z.string().min(1).max(40),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

router.post("/", async (req: AppRequest, res) => {
  const parsed = tagSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const tag = await storage.tags.create(req.orgId!, {
    name: parsed.data.name.trim(),
    color: parsed.data.color ?? "#64748b",
  });
  res.status(201).json(tag);
});

router.patch("/:id", async (req: AppRequest, res) => {
  const parsed = tagSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const data: { name?: string; color?: string } = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
  if (parsed.data.color !== undefined) data.color = parsed.data.color;
  const updated = await storage.tags.update(req.orgId!, req.params.id as string, data);
  if (!updated) return res.status(404).json({ error: "Tag não encontrada" });
  res.json(updated);
});

router.delete("/:id", async (req: AppRequest, res) => {
  await storage.tags.delete(req.orgId!, req.params.id as string);
  res.json({ ok: true });
});

export default router;
