import { NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useBranding } from "../context/BrandingContext";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { MODULES } from "../lib/modules";
import { Icon } from "./ui/icons";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const org = useBranding();
  const { activeOrgSlug } = useAuth();
  const loc = useLocation();
  const items = MODULES.filter((m) => m.key.startsWith("__") || org.features[m.key]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!activeOrgSlug) return;
    let alive = true;
    const fetchCounts = () =>
      api<Record<string, number>>("/notifications/summary", { orgSlug: activeOrgSlug })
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
    <>
      {/* backdrop só no mobile quando a gaveta está aberta */}
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-60 shrink-0 flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: "var(--wl-secondary)" }}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <div>
            <div className="text-sm font-bold text-white" style={{ fontFamily: "var(--wl-font-heading)" }}>
              {org.name}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-white/45">JURIS · MAZARI</div>
          </div>
          <button onClick={onClose} className="text-lg text-white/60 hover:text-white lg:hidden" aria-label="Fechar menu">
            ✕
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 pb-4">
          {items.map((m) => (
            <NavLink
              key={m.key}
              to={m.path}
              end={m.path === "/"}
              className="mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition"
              style={({ isActive }) => ({
                color: isActive ? "#fff" : "rgba(255,255,255,.72)",
                background: isActive
                  ? "color-mix(in srgb, var(--wl-primary) 55%, transparent)"
                  : "transparent",
              })}
            >
              <Icon name={m.icon} />
              <span className="flex-1">{m.label}</span>
              {counts[m.key] > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                  style={{ background: "#e0483b", color: "#fff", minWidth: 18, textAlign: "center" }}
                >
                  {counts[m.key]}
                </span>
              )}
              {m.status === "soon" && (
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wide"
                  style={{ background: "rgba(255,255,255,.12)", color: "rgba(255,255,255,.55)" }}
                >
                  em breve
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
