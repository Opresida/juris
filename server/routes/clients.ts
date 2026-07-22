import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

router.get("/", async (req: AppRequest, res) => {
  res.json(await storage.clients.list(req.orgId!));
});

const createSchema = z.object({
  type: z.enum(["PF", "PJ"]).optional(),
  name: z.string().min(2),
  document: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const client = await storage.clients.create(req.orgId!, parsed.data);
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "client",
    entityId: client.id,
    ip: req.ip,
  });
  res.status(201).json(client);
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.clients.update(req.orgId!, req.params.id as string, parsed.data);
  if (!updated) return res.status(404).json({ error: "Cliente não encontrado" });
  res.json(updated);
});

router.get("/:id", async (req: AppRequest, res) => {
  const client = await storage.clients.get(req.orgId!, req.params.id as string);
  if (!client) return res.status(404).json({ error: "Cliente não encontrado" });
  res.json(client);
});

// Concede acesso ao PORTAL DO CLIENTE: cria (ou reaproveita) um login, vincula a
// ficha do cliente a esse usuário e garante o vínculo (membership) com papel "cliente".
const portalAccessSchema = z.object({ email: z.string().email().optional() });
router.post("/:id/portal-access", requireStaff, async (req: AppRequest, res) => {
  const parsed = portalAccessSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });

  const client = await storage.clients.get(req.orgId!, req.params.id as string);
  if (!client) return res.status(404).json({ error: "Cliente não encontrado" });

  const email = (parsed.data.email ?? client.email ?? "").trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ error: "Informe um e-mail para o acesso do cliente." });
  }

  let user = await storage.users.getByEmail(email);
  let tempPassword: string | null = null;
  if (!user) {
    tempPassword = crypto.randomBytes(6).toString("base64url"); // ~8 chars
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    user = await storage.users.create({ email, name: client.name, passwordHash });
  }

  const existing = await storage.memberships.forUserOrg(user.id, req.orgId!);
  if (!existing) await storage.memberships.create(req.orgId!, user.id, "cliente");

  await storage.clients.setPortalUser(req.orgId!, client.id, user.id);
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "update",
    entity: "client",
    entityId: client.id,
    meta: { portalAccess: true, portalUserId: user.id },
    ip: req.ip,
  });

  // tempPassword só existe quando criamos um login novo; se o e-mail já tinha login,
  // o cliente usa a senha que já possui.
  res.json({ email, tempPassword, alreadyHadLogin: tempPassword === null });
});

export default router;
