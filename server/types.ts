import type { Request } from "express";
import type { Organization, Membership } from "../shared/schema";

/** Contexto autenticado + tenant, montado pelos middlewares auth/requireOrg. */
export interface AppRequest extends Request {
  /** Usuário autenticado (payload do JWT). Papel NÃO vem aqui — é por organização. */
  user?: { userId: string; email: string };
  /** Organização (tenant) resolvida da requisição. */
  org?: Organization;
  orgId?: string;
  /** Vínculo do usuário com a organização — de onde sai o papel para RBAC. */
  membership?: Membership;
}
