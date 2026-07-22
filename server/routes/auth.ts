import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { storage } from "../storage";
import { generateToken, authMiddleware, extractToken } from "../middleware/auth";
import { blacklistToken } from "../utils/tokenBlacklist";
import { FEATURE_KEYS, type OrgBranding, type OrgFeatures } from "../../shared/schema";
import type { AppRequest } from "../types";

const router = Router();

/** Paleta neutra profissional de partida — o escritório troca no branding depois. */
export function defaultBranding(): OrgBranding {
  return {
    primary: "#1a2b4a",
    primarySoft: "#2f4a7a",
    secondary: "#0e1a30",
    background: "#ffffff",
    card: "#f7f8fa",
    foreground: "#1f2937",
    accent: "#c9a24b",
    fontHeading: '"Plus Jakarta Sans", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
  };
}

export function defaultFeatures(): OrgFeatures {
  return Object.fromEntries(FEATURE_KEYS.map((k) => [k, true])) as OrgFeatures;
}

const COOKIE_OPTS = { httpOnly: true, sameSite: "lax" as const, maxAge: 8 * 3600 * 1000 };

const registerSchema = z.object({
  orgName: z.string().min(2),
  orgSlug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "slug deve ser kebab-case (a-z, 0-9, -)"),
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

// Cadastra um escritório + o primeiro usuário (sócio).
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
  }
  const { orgName, orgSlug, name, email, password } = parsed.data;

  if (await storage.orgs.getBySlug(orgSlug)) {
    return res.status(409).json({ error: "Slug de escritório já em uso" });
  }
  if (await storage.users.getByEmail(email)) {
    return res.status(409).json({ error: "E-mail já cadastrado" });
  }

  const org = await storage.orgs.create({
    slug: orgSlug,
    name: orgName,
    branding: defaultBranding(),
    features: defaultFeatures(),
  });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await storage.users.create({ email, name, passwordHash });
  await storage.memberships.create(org.id, user.id, "socio");
  await storage.audit.log({
    orgId: org.id,
    actorUserId: user.id,
    action: "create",
    entity: "organization",
    entityId: org.id,
    ip: req.ip,
  });

  const token = generateToken({ userId: user.id, email: user.email });
  res.cookie("token", token, COOKIE_OPTS);
  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email },
    org: { orgId: org.id, slug: org.slug, name: org.name, role: "socio" },
  });
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const { email, password } = parsed.data;

  const user = await storage.users.getByEmail(email);
  if (!user || !user.active) return res.status(401).json({ error: "Credenciais inválidas" });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Credenciais inválidas" });

  const orgs = await storage.memberships.listForUser(user.id);
  const token = generateToken({ userId: user.id, email: user.email });
  res.cookie("token", token, COOKIE_OPTS);
  await storage.audit.log({
    actorUserId: user.id,
    action: "login",
    entity: "user",
    entityId: user.id,
    ip: req.ip,
  });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email }, orgs });
});

router.post("/logout", authMiddleware, (req: AppRequest, res) => {
  const token = extractToken(req);
  if (token) blacklistToken(token);
  res.clearCookie("token");
  res.json({ ok: true });
});

router.get("/me", authMiddleware, async (req: AppRequest, res) => {
  const user = await storage.users.getById(req.user!.userId);
  if (!user) return res.status(404).json({ error: "Usuário não encontrado" });
  const orgs = await storage.memberships.listForUser(user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email }, orgs });
});

export default router;
