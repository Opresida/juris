/**
 * PORTAL DO CLIENTE — face externa (whitelabel) para o cliente do escritório.
 *
 * Auth: authMiddleware + requireOrg (papel "cliente"). NÃO usa requireStaff.
 * Isolamento reforçado: além do filtro por orgId, TUDO é filtrado pela ficha do
 * cliente derivada do PRÓPRIO login (clients.userId = req.user.userId). O clientId
 * nunca vem do request — é sempre resolvido do token. Um cliente só vê o que é dele.
 */
import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { storage } from "../storage";
import type { AppRequest } from "../types";
import type { Client } from "../../shared/schema";

const router = Router();
router.use(authMiddleware, requireOrg);

// Resolve a ficha do cliente do login atual; barra quem não for cliente do portal.
router.use(async (req: AppRequest, res, next) => {
  const client = await storage.clients.getByUserId(req.orgId!, req.user!.userId);
  if (!client) {
    return res.status(403).json({ error: "Este login não está vinculado a uma ficha de cliente." });
  }
  res.locals.client = client;
  next();
});

const me = (res: { locals: Record<string, unknown> }) => res.locals.client as Client;

router.get("/me", (_req: AppRequest, res) => {
  const c = me(res);
  res.json({
    client: { id: c.id, name: c.name, type: c.type, document: c.document, email: c.email, phone: c.phone, address: c.address },
  });
});

router.get("/processes", async (req: AppRequest, res) => {
  const c = me(res);
  const all = await storage.processes.list(req.orgId!);
  res.json(all.filter((p) => p.clientId === c.id));
});

router.get("/processes/:id", async (req: AppRequest, res) => {
  const c = me(res);
  const p = await storage.processes.get(req.orgId!, req.params.id as string);
  if (!p || p.clientId !== c.id) return res.status(404).json({ error: "Processo não encontrado" });
  const [parties, movements] = await Promise.all([
    storage.parties.list(req.orgId!, p.id),
    storage.movements.list(req.orgId!, p.id),
  ]);
  res.json({ ...p, parties, movements });
});

router.get("/hearings", async (req: AppRequest, res) => {
  const c = me(res);
  const myProcs = (await storage.processes.list(req.orgId!)).filter((p) => p.clientId === c.id);
  const ids = new Set(myProcs.map((p) => p.id));
  const all = await storage.hearings.list(req.orgId!);
  res.json(all.filter((h) => h.processId && ids.has(h.processId)));
});

router.get("/documents", async (req: AppRequest, res) => {
  const c = me(res);
  res.json(await storage.documents.list(req.orgId!, { clientId: c.id }));
});

router.get("/documents/:id/content", async (req: AppRequest, res) => {
  const c = me(res);
  const docs = await storage.documents.list(req.orgId!, { clientId: c.id });
  if (!docs.find((d) => d.id === req.params.id)) return res.status(404).json({ error: "Documento não encontrado" });
  const content = await storage.documents.getContent(req.orgId!, req.params.id as string);
  if (!content) return res.status(404).json({ error: "Documento não encontrado" });
  res.json(content);
});

// Link seguro de assinatura para um documento do próprio cliente (reusa /assinar/:token).
router.get("/documents/:id/sign-link", async (req: AppRequest, res) => {
  const c = me(res);
  const info = await storage.documents.getSignInfo(req.orgId!, req.params.id as string);
  if (!info || info.clientId !== c.id) return res.status(404).json({ error: "Documento não encontrado" });
  if (!info.signatureToken) return res.status(404).json({ error: "Documento ainda não disponibilizado para assinatura." });
  res.json({ token: info.signatureToken, status: info.signatureStatus });
});

router.get("/finance", async (req: AppRequest, res) => {
  const c = me(res);
  res.json(await storage.finance.list(req.orgId!, { clientId: c.id }));
});

router.get("/advisory", async (req: AppRequest, res) => {
  const c = me(res);
  res.json(await storage.advisory.list(req.orgId!, { clientId: c.id }));
});

// O CLIENTE abre uma consulta pelo portal. Só pode criar para si mesmo, sempre como
// "consulta" / "em análise" / origem "cliente" — o escritório trata e responde depois.
const askSchema = z.object({ title: z.string().min(3), description: z.string().optional() });
router.post("/advisory", async (req: AppRequest, res) => {
  const c = me(res);
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Descreva o assunto da sua dúvida (mínimo 3 caracteres)." });
  }
  const openingBody = (parsed.data.description?.trim() || parsed.data.title.trim());
  const created = await storage.advisory.create(req.orgId!, {
    clientId: c.id,
    title: parsed.data.title.trim(),
    description: parsed.data.description?.trim() || null,
    type: "consulta",
    status: "em_analise",
    priority: "normal",
    origin: "cliente",
    lastMessageSide: "cliente",
    lastMessageAt: new Date(),
    createdByUserId: req.user!.userId,
  });
  // 1ª mensagem da thread = a dúvida que o cliente escreveu.
  await storage.advisoryMessages.create(req.orgId!, created.id, {
    authorUserId: req.user!.userId,
    side: "cliente",
    body: openingBody,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "advisory_matter",
    entityId: created.id,
    meta: { origin: "cliente" },
    ip: req.ip,
  });
  res.status(201).json(created);
});

// O "universo" da consulta: a matéria + toda a conversa. Só a do próprio cliente.
router.get("/advisory/:id", async (req: AppRequest, res) => {
  const c = me(res);
  const m = await storage.advisory.get(req.orgId!, req.params.id as string);
  if (!m || m.clientId !== c.id) return res.status(404).json({ error: "Consulta não encontrada" });
  const messages = await storage.advisoryMessages.list(req.orgId!, m.id);
  await storage.advisory.update(req.orgId!, m.id, { clientSeenAt: new Date() });
  res.json({ ...m, messages });
});

// O cliente responde na sua própria consulta.
const replySchema = z.object({ body: z.string().min(1) });
router.post("/advisory/:id/messages", async (req: AppRequest, res) => {
  const c = me(res);
  const parsed = replySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Escreva sua mensagem." });
  const m = await storage.advisory.get(req.orgId!, req.params.id as string);
  if (!m || m.clientId !== c.id) return res.status(404).json({ error: "Consulta não encontrada" });
  const msg = await storage.advisoryMessages.create(req.orgId!, m.id, {
    authorUserId: req.user!.userId,
    side: "cliente",
    body: parsed.data.body.trim(),
  });
  await storage.advisory.update(req.orgId!, m.id, { lastMessageSide: "cliente", lastMessageAt: new Date() });
  res.status(201).json(msg);
});

// Contadores de novidades para o cliente (badge no menu do portal).
router.get("/unread", async (req: AppRequest, res) => {
  const c = me(res);
  const matters = await storage.advisory.list(req.orgId!, { clientId: c.id });
  const consultivo = matters.filter(
    (m) =>
      m.lastMessageSide === "escritorio" &&
      m.lastMessageAt &&
      (!m.clientSeenAt || new Date(m.clientSeenAt).getTime() < new Date(m.lastMessageAt).getTime()),
  ).length;
  res.json({ consultivo });
});

export default router;
