import type { Response, NextFunction } from "express";
import type { AppRequest } from "../types";
import { storage } from "../storage";

/**
 * Resolve o tenant da requisição e CONFIRMA que o usuário autenticado
 * tem vínculo (membership) ativo nele. Injeta req.org / req.orgId / req.membership.
 *
 * Identificação do escritório (ordem): header `x-org-slug` → subdomínio → query `?org=`.
 * Rodar SEMPRE depois de authMiddleware.
 */
function resolveOrgSlug(req: AppRequest): string | undefined {
  const header = req.header("x-org-slug");
  if (header) return header.trim();

  const host = req.hostname || "";
  const parts = host.split(".");
  if (parts.length > 2 && !["www", "localhost", "app"].includes(parts[0])) {
    return parts[0];
  }
  const q = req.query.org;
  return typeof q === "string" ? q : undefined;
}

export async function requireOrg(req: AppRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Não autenticado" });

  const slug = resolveOrgSlug(req);
  if (!slug) return res.status(400).json({ error: "Organização não informada (x-org-slug)" });

  const org = (await storage.orgs.getBySlug(slug)) ?? (await storage.orgs.getBySubdomain(slug));
  if (!org || !org.active) return res.status(404).json({ error: "Organização não encontrada" });

  const membership = await storage.memberships.forUserOrg(req.user.userId, org.id);
  if (!membership || !membership.active) {
    return res.status(403).json({ error: "Sem acesso a esta organização" });
  }

  req.org = org;
  req.orgId = org.id;
  req.membership = membership;
  next();
}
