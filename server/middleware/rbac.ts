import type { Response, NextFunction } from "express";
import type { AppRequest } from "../types";
import type { MembershipRole } from "../../shared/schema";

/**
 * Gate por papel DENTRO da organização. Usa req.membership (montado por requireOrg).
 * Ex.: router.post("/", requireRole("socio", "advogado"), handler)
 */
export function requireRole(...roles: MembershipRole[]) {
  return (req: AppRequest, res: Response, next: NextFunction) => {
    if (!req.membership) {
      return res.status(403).json({ error: "Contexto de organização ausente" });
    }
    if (!roles.includes(req.membership.role)) {
      return res.status(403).json({ error: "Permissão insuficiente para esta ação" });
    }
    next();
  };
}

/** Atalho: qualquer papel interno do escritório (exclui 'cliente'). */
export const requireStaff = requireRole(
  "socio",
  "advogado",
  "paralegal",
  "estagiario",
  "financeiro",
  "controladoria",
);
