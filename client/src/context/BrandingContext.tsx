import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";
import type { CurrentOrg } from "../lib/types";

const Ctx = createContext<CurrentOrg | null>(null);

/** Injeta o branding do tenant como CSS custom properties (--wl-*). */
function applyBranding(org: CurrentOrg) {
  const b = org.branding;
  const s = document.documentElement.style;
  s.setProperty("--wl-primary", b.primary);
  s.setProperty("--wl-primary-soft", b.primarySoft);
  s.setProperty("--wl-secondary", b.secondary);
  s.setProperty("--wl-bg", b.background);
  s.setProperty("--wl-card", b.card);
  s.setProperty("--wl-fg", b.foreground);
  s.setProperty("--wl-accent", b.accent);
  s.setProperty("--wl-font-heading", b.fontHeading);
  s.setProperty("--wl-font-body", b.fontBody);
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { activeOrgSlug } = useAuth();
  const [org, setOrg] = useState<CurrentOrg | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrgSlug) return;
    let alive = true;
    setOrg(null);
    setErr(null);
    api<CurrentOrg>("/orgs/current", { orgSlug: activeOrgSlug })
      .then((o) => {
        if (!alive) return;
        setOrg(o);
        applyBranding(o);
      })
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [activeOrgSlug]);

  if (err) return <div style={{ padding: 24 }}>Erro ao carregar escritório: {err}</div>;
  if (!org) return <div style={{ padding: 24 }}>Carregando escritório…</div>;
  return <Ctx.Provider value={org}>{children}</Ctx.Provider>;
}

export function useBranding(): CurrentOrg {
  const c = useContext(Ctx);
  if (!c) throw new Error("useBranding fora do BrandingProvider");
  return c;
}
