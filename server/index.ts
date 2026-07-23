import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import "dotenv/config";

import authRoutes from "./routes/auth";
import orgRoutes from "./routes/orgs";
import clientRoutes from "./routes/clients";
import processRoutes from "./routes/processes";
import deadlineRoutes from "./routes/deadlines";
import publicationRoutes from "./routes/publications";
import hearingRoutes from "./routes/hearings";
import documentRoutes from "./routes/documents";
import templateRoutes from "./routes/templates";
import tagRoutes from "./routes/tags";
import financeRoutes from "./routes/finance";
import advisoryRoutes from "./routes/advisory";
import notificationRoutes from "./routes/notifications";
import portalRoutes from "./routes/portal";
import publicSignRoutes from "./routes/publicSign";
import { setupVite, serveStatic } from "./vite";

const PORT = Number(process.env.PORT) || 5000;
const isProd = process.env.NODE_ENV === "production";

async function main() {
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: "20mb" })); // uploads de documentos em base64
  app.use(cookieParser());

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Muitas requisições, tente novamente em 15 minutos" },
  });
  app.use("/api", apiLimiter);

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "juridico-saas", timestamp: new Date().toISOString() });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/orgs", orgRoutes);
  app.use("/api/clients", clientRoutes);
  app.use("/api/processes", processRoutes);
  app.use("/api/deadlines", deadlineRoutes);
  app.use("/api/publications", publicationRoutes);
  app.use("/api/hearings", hearingRoutes);
  app.use("/api/documents", documentRoutes);
  app.use("/api/templates", templateRoutes);
  app.use("/api/tags", tagRoutes);
  app.use("/api/finance", financeRoutes);
  app.use("/api/advisory", advisoryRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/portal", portalRoutes); // face externa do cliente (papel "cliente")
  app.use("/api/public/sign", publicSignRoutes); // sem auth — acesso do cliente pelo link

  // 404 de API antes do fallback de frontend (senão o SPA "engole" rota errada)
  app.use("/api", (_req, res) => res.status(404).json({ error: "Rota de API não encontrada" }));

  if (isProd) {
    serveStatic(app);
  } else {
    await setupVite(app);
  }

  app.listen(PORT, () => {
    console.log(`🟢 JURIS rodando — http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error("❌ Falha ao iniciar o servidor:", err);
  process.exit(1);
});
