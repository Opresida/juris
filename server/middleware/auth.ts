import type { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import "dotenv/config";
import type { AppRequest } from "../types";
import { isTokenBlacklisted } from "../utils/tokenBlacklist";

// JWT_SECRET obrigatório — sem fallback inseguro.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET não definida no .env — servidor não pode iniciar sem ela");
}

export interface AuthPayload {
  userId: string;
  email: string;
}

export function generateToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET as string, { expiresIn: "8h" });
}

export function extractToken(req: AppRequest): string | undefined {
  return req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
}

/** Exige um usuário autenticado. Não resolve papel (isso é por organização). */
export function authMiddleware(req: AppRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: "Não autenticado" });
  if (isTokenBlacklisted(token)) {
    return res.status(401).json({ error: "Sessão encerrada. Faça login novamente." });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET as string) as AuthPayload;
    req.user = { userId: decoded.userId, email: decoded.email };
    next();
  } catch {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
}
