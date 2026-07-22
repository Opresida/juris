import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useBranding } from "../context/BrandingContext";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

const NAV = [
  { to: "/portal", label: "Início", end: true, countKey: null as string | null },
  { to: "/portal/processos", label: "Meus processos", end: false, countKey: null },
  { to: "/portal/documentos", label: "Documentos", end: false, countKey: null },
  { to: "/portal/financeiro", label: "Financeiro", end: false, countKey: null },
  { to: "/portal/consultivo", label: "Consultivo", end: false, countKey: "consultivo" },
];

export function PortalLayout() {
  const org = useBranding();
  const { user, logout, activeOrgSlug } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!activeOrgSlug) return;
    let alive = true;
    const fetchCounts = () =>
      api<Record<string, number>>("/portal/unread", { orgSlug: activeOrgSlug })
        .then((c) => alive && setCounts(c))
        .catch(() => {});
    fetchCounts();
    const t = setInterval(fetchCounts, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [activeOrgSlug, loc.pathname]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--wl-bg)" }}>
      <header style={{ background: "var(--wl-secondary)" }}>
        <div className="mx-auto max-w-5xl px-4">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              {org.branding.logoUrl && <img src={org.branding.logoUrl} style={{ maxHeight: 34 }} alt="" />}
              <div>
                <div className="text-sm font-bold text-white" style={{ fontFamily: "var(--wl-font-heading)" }}>
                  {org.name}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-white/45">Portal do Cliente</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-white/70 sm:inline">{user?.name}</span>
              <button
                onClick={async () => {
                  await logout();
                  nav("/login");
                }}
                className="text-xs text-white/60 hover:text-white"
              >
                Sair
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto">
            {NAV.map((n) => {
              const badge = n.countKey ? counts[n.countKey] ?? 0 : 0;
              return (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className="flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm transition"
                  style={({ isActive }) => ({
                    color: isActive ? "#fff" : "rgba(255,255,255,.6)",
                    borderBottom: isActive ? "2px solid #fff" : "2px solid transparent",
                  })}
                >
                  <span>{n.label}</span>
                  {badge > 0 && (
                    <span
                      className="rounded-full px-1.5 text-[10px] font-bold leading-tight"
                      style={{ background: "#e0483b", color: "#fff", minWidth: 16, textAlign: "center" }}
                    >
                      {badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
