/**
 * Rotas PÚBLICAS de assinatura (sem autenticação) — o cliente acessa pelo link.
 * Modelo: assinatura eletrônica avançada (MP 2.200-2/2001 art.10§2º + Lei 14.063/2020):
 * hash SHA-256 do conteúdo (integridade) + nome + IP + geolocalização + timestamp (autoria).
 */
import { Router } from "express";
import crypto from "crypto";
import { z } from "zod";
import { storage } from "../storage";

const router = Router();

router.get("/:token", async (req, res) => {
  const doc = await storage.documents.getByToken(req.params.token);
  if (!doc) return res.status(404).json({ error: "Documento não encontrado ou link inválido." });
  const org = await storage.orgs.getById(doc.orgId);
  res.json({
    name: doc.name,
    status: doc.signatureStatus,
    signedAt: doc.signedAt,
    signerName: doc.signerName,
    contentBase64: doc.content,
    org: org ? { name: org.name, branding: org.branding, letterhead: org.letterhead ?? null } : null,
  });
});

const signSchema = z.object({
  signerName: z.string().min(2),
  geo: z
    .object({ lat: z.number().optional(), lng: z.number().optional(), accuracy: z.number().optional() })
    .optional()
    .nullable(),
});

router.post("/:token/sign", async (req, res) => {
  const doc = await storage.documents.getByToken(req.params.token);
  if (!doc) return res.status(404).json({ error: "Link inválido." });
  if (doc.signatureStatus === "assinado") {
    return res.status(409).json({ error: "Este documento já foi assinado." });
  }
  const parsed = signSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Informe seu nome completo." });

  const ip = req.ip ?? null;
  const contentHash = crypto.createHash("sha256").update(doc.content).digest("hex");
  await storage.documents.recordSignature(req.params.token, {
    signerName: parsed.data.signerName,
    signerIp: ip,
    signerGeo: parsed.data.geo ?? null,
    contentHash,
  });
  await storage.audit.log({
    orgId: doc.orgId,
    action: "update",
    entity: "document",
    entityId: doc.id,
    meta: { signature: "signed", hash: contentHash, ip, signer: parsed.data.signerName, geo: parsed.data.geo ?? null },
    ip,
  });
  res.json({ ok: true, contentHash });
});

export default router;
