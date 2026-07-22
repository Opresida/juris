import type { Express } from "express";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const clientRoot = path.resolve(rootDir, "client");
const distPath = path.resolve(rootDir, "dist");

/** DEV: monta o Vite em middleware mode e serve o index.html transformado. */
export async function setupVite(app: Express) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: path.resolve(rootDir, "vite.config.ts"),
    root: clientRoot,
    server: { middlewareMode: true },
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use(async (req, res, next) => {
    try {
      const template = await vite.transformIndexHtml(
        req.originalUrl,
        fs.readFileSync(path.resolve(clientRoot, "index.html"), "utf-8"),
      );
      res.status(200).set({ "Content-Type": "text/html" }).end(template);
    } catch (err) {
      vite.ssrFixStacktrace(err as Error);
      next(err);
    }
  });
}

/** PROD: serve o build estático + fallback SPA. */
export function serveStatic(app: Express) {
  app.use(express.static(distPath));
  app.use((_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
