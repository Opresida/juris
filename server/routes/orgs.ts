import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireRole, requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();

// Equipe da org (para seletor de responsável, atribuições etc.)
router.get("/members", authMiddleware, requireOrg, requireStaff, async (req: AppRequest, res) => {
  res.json(await storage.memberships.listUsersForOrg(req.orgId!));
});

// Config do tenant atual: branding + features + papel do usuário. Alimenta o whitelabel no client.
router.get("/current", authMiddleware, requireOrg, (req: AppRequest, res) => {
  const org = req.org!;
  res.json({
    id: org.id,
    slug: org.slug,
    name: org.name,
    plan: org.plan,
    branding: org.branding,
    features: org.features,
    letterhead: org.letterhead ?? null,
    role: req.membership!.role,
  });
});

const letterheadSchema = z.object({
  fullName: z.string().optional(),
  cnpj: z.string().optional(),
  oab: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
});

router.patch(
  "/current/letterhead",
  authMiddleware,
  requireOrg,
  requireRole("socio"),
  async (req: AppRequest, res) => {
    const parsed = letterheadSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
    const updated = await storage.orgs.updateLetterhead(req.orgId!, parsed.data);
    res.json({ letterhead: updated.letterhead });
  },
);

export default router;
