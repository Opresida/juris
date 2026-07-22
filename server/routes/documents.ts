import { Router } from "express";
import crypto from "crypto";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import { htmlToPdf } from "../services/pdf";
import { sendTemplatedEmail } from "../email/send";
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
const MAX_BYTES = 10 * 1024 * 1024;

router.get("/", async (req: AppRequest, res) => {
  const { processId, clientId, category, q } = req.query;
  res.json(
    await storage.documents.list(req.orgId!, {
      processId: typeof processId === "string" ? processId : undefined,
      clientId: typeof clientId === "string" ? clientId : undefined,
      category: typeof category === "string" ? (category as (typeof CATEGORIES)[number]) : undefined,
      q: typeof q === "string" ? q : undefined,
    }),
  );
});

const createSchema = z.object({
  name: z.string().min(1),
  category: z.enum(CATEGORIES).optional(),
  tags: z.array(z.string()).optional(),
  processId: z.string().uuid().optional().nullable(),
  clientId: z.string().uuid().optional().nullable(),
  base64: z.string().min(1),
  mimeType: z.string().optional().nullable(),
  editable: z.boolean().optional(),
});

router.post("/", requireStaff, async (req: AppRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const b = parsed.data;
  const sizeBytes = Buffer.from(b.base64, "base64").length;
  if (sizeBytes > MAX_BYTES) return res.status(413).json({ error: "Arquivo excede 10MB" });

  const doc = await storage.documents.create(req.orgId!, {
    name: b.name,
    category: b.category ?? "outro",
    tags: b.tags ?? null,
    processId: b.processId ?? null,
    clientId: b.clientId ?? null,
    content: b.base64,
    mimeType: b.mimeType ?? null,
    sizeBytes,
    editable: b.editable ?? false,
    uploadedByUserId: req.user!.userId,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "create",
    entity: "document",
    entityId: doc.id,
    ip: req.ip,
  });
  res.status(201).json(doc);
});

// Renderiza HTML → PDF (Chromium headless). Usado para baixar/ver documentos gerados.
router.post("/render-pdf", async (req: AppRequest, res) => {
  const b = req.body as { body?: string; header?: string; footer?: string; html?: string };
  try {
    let pdf: Buffer;
    if (typeof b.body === "string") {
      pdf = await htmlToPdf(b.body, { headerTemplate: b.header, footerTemplate: b.footer });
    } else if (typeof b.html === "string") {
      pdf = await htmlToPdf(b.html);
    } else {
      return res.status(400).json({ error: "body ou html obrigatório" });
    }
    res.json({ base64: pdf.toString("base64") });
  } catch (e) {
    res.status(500).json({ error: `Falha ao gerar PDF: ${(e as Error).message}` });
  }
});

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.enum(CATEGORIES).optional(),
  base64: z.string().optional(),
});

router.patch("/:id", requireStaff, async (req: AppRequest, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dados inválidos" });
  const updated = await storage.documents.update(req.orgId!, req.params.id as string, {
    ...(parsed.data.name ? { name: parsed.data.name } : {}),
    ...(parsed.data.category ? { category: parsed.data.category } : {}),
    ...(parsed.data.base64
      ? { content: parsed.data.base64, sizeBytes: Buffer.from(parsed.data.base64, "base64").length }
      : {}),
  });
  if (!updated) return res.status(404).json({ error: "Documento não encontrado" });
  res.json(updated);
});

// Solicita assinatura: gera o token do link público e marca como pendente.
router.post("/:id/request-signature", requireStaff, async (req: AppRequest, res) => {
  const token = crypto.randomBytes(24).toString("hex");
  const r = await storage.documents.requestSignature(req.orgId!, req.params.id as string, token);
  if (!r) return res.status(404).json({ error: "Documento não encontrado" });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "update",
    entity: "document",
    entityId: req.params.id as string,
    meta: { signature: "requested" },
    ip: req.ip,
  });
  res.json({ token });
});

// Envia o link de assinatura ao cliente por e-mail (usa o módulo de e-mail com a marca do escritório).
router.post("/:id/send-signature-email", requireStaff, async (req: AppRequest, res) => {
  const { token, link } = (req.body ?? {}) as { token?: string; link?: string };
  if (!token || !link) return res.status(400).json({ error: "token e link obrigatórios" });
  const doc = await storage.documents.getByToken(token);
  if (!doc || doc.orgId !== req.orgId) return res.status(404).json({ error: "Documento não encontrado" });
  const client = doc.clientId ? await storage.clients.get(req.orgId!, doc.clientId) : undefined;
  if (!client?.email) return res.status(400).json({ error: "Cliente sem e-mail cadastrado" });

  const sent = await sendTemplatedEmail({
    to: client.email,
    subject: "Assinatura de documento — {{doc}}",
    body:
      "Olá {{name}},\n\nO documento **{{doc}}** está disponível para sua assinatura eletrônica.\n\n" +
      "Acesse o link para revisar e assinar: {{link}}\n\n" +
      "Ao assinar, você reconhece a validade da assinatura eletrônica, nos termos do art. 10, §2º, da MP 2.200-2/2001.",
    format: "markdown",
    vars: { doc: doc.name, name: client.name, link },
    branding: req.org!.branding,
    orgName: req.org!.name,
  });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "send_email",
    entity: "document",
    entityId: doc.id,
    ip: req.ip,
  });
  res.json({ sent, to: client.email });
});

// Conteúdo (base64) para preview/download — via api() por causa dos headers de auth.
router.get("/:id/content", async (req: AppRequest, res) => {
  const c = await storage.documents.getContent(req.orgId!, req.params.id as string);
  if (!c) return res.status(404).json({ error: "Documento não encontrado" });
  await storage.audit.log({
    orgId: req.orgId!,
    actorUserId: req.user!.userId,
    action: "view",
    entity: "document",
    entityId: req.params.id as string,
    ip: req.ip,
  });
  res.json({ name: c.name, mimeType: c.mimeType, base64: c.content });
});

router.delete("/:id", requireStaff, async (req: AppRequest, res) => {
  await storage.documents.delete(req.orgId!, req.params.id as string);
  res.json({ ok: true });
});

export default router;
