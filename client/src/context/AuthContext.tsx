import { createContext, useContext, useState, type ReactNode } from "react";
import { api, setToken, clearToken, getToken } from "../lib/api";
import type { OrgRef, AuthUser } from "../lib/types";

interface AuthCtx {
  token: string | null;
  user: AuthUser | null;
  orgs: OrgRef[];
  activeOrgSlug: string | null;
  login(email: string, password: string): Promise<OrgRef[]>;
  selectOrg(slug: string): void;
  logout(): Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);
const LS = { user: "juris_user", orgs: "juris_orgs", active: "juris_active_org" };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTok] = useState<string | null>(getToken());
  const [user, setUser] = useState<AuthUser | null>(() => read<AuthUser | null>(LS.user, null));
  const [orgs, setOrgs] = useState<OrgRef[]>(() => read<OrgRef[]>(LS.orgs, []));
  const [activeOrgSlug, setActive] = useState<string | null>(localStorage.getItem(LS.active));

  function selectOrg(slug: string) {
    setActive(slug);
    localStorage.setItem(LS.active, slug);
  }

  async function login(email: string, password: string): Promise<OrgRef[]> {
    const data = await api<{ token: string; user: AuthUser; orgs: OrgRef[] }>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setToken(data.token);
    setTok(data.token);
    setUser(data.user);
    localStorage.setItem(LS.user, JSON.stringify(data.user));
    setOrgs(data.orgs);
    localStorage.setItem(LS.orgs, JSON.stringify(data.orgs));
    if (data.orgs.length === 1) selectOrg(data.orgs[0].slug);
    return data.orgs;
  }

  async function logout(): Promise<void> {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* best-effort */
    }
    clearToken();
    setTok(null);
    setUser(null);
    setOrgs([]);
    setActive(null);
    localStorage.removeItem(LS.user);
    localStorage.removeItem(LS.orgs);
    localStorage.removeItem(LS.active);
  }

  return (
    <Ctx.Provider value={{ token, user, orgs, activeOrgSlug, login, selectOrg, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
