/**
 * Notificações no sistema (contadores para badges no menu). Sem e-mail.
 * Por ora: quantas consultas do Consultivo estão aguardando resposta do escritório
 * E ainda não foram abertas/lidas (firm_seen_at < last_message_at).
 */
import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { requireOrg } from "../middleware/requireOrg";
import { requireStaff } from "../middleware/rbac";
import { storage } from "../storage";
import type { AppRequest } from "../types";

const router = Router();
router.use(authMiddleware, requireOrg, requireStaff);

router.get("/summary", async (req: AppRequest, res) => {
  const matters = await storage.advisory.list(req.orgId!);
  const consultivo = matters.filter(
    (m) =>
      m.lastMessageSide === "cliente" &&
      m.lastMessageAt &&
      (!m.firmSeenAt || new Date(m.firmSeenAt).getTime() < new Date(m.lastMessageAt).getTime()),
  ).length;
  res.json({ consultivo });
});

export default router;
