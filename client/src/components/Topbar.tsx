import { useAuth } from "../context/AuthContext";
import { useBranding } from "../context/BrandingContext";
import { Button } from "./ui/primitives";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, orgs, activeOrgSlug, selectOrg, logout } = useAuth();
  const org = useBranding();

  return (
    <header
      className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6"
      style={{ background: "var(--wl-card)", borderBottom: "1px solid rgba(0,0,0,.08)" }}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          onClick={onMenu}
          className="lg:hidden"
          aria-label="Abrir menu"
          style={{ color: "var(--wl-fg)" }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        {org.branding.logoUrl && <img src={org.branding.logoUrl} alt="" className="h-7 shrink-0" />}
        <span className="truncate text-sm font-semibold" style={{ color: "var(--wl-fg)" }}>
          {org.name}
        </span>
        <span
          className="hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] sm:inline"
          style={{ background: "var(--wl-bg)", color: "#6b7280" }}
        >
          plano {org.plan}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {orgs.length > 1 && (
          <select
            value={activeOrgSlug ?? ""}
            onChange={(e) => selectOrg(e.target.value)}
            className="max-w-[9rem] rounded-md border px-2 py-1 text-xs"
            style={{ borderColor: "rgba(0,0,0,.15)", color: "var(--wl-fg)" }}
          >
            {orgs.map((o) => (
              <option key={o.orgId} value={o.slug}>
                {o.name}
              </option>
            ))}
          </select>
        )}
        <div className="hidden text-right sm:block">
          <div className="text-xs font-medium" style={{ color: "var(--wl-fg)" }}>
            {user?.name}
          </div>
          <div className="text-[11px] text-gray-400">{org.role}</div>
        </div>
        <Button variant="ghost" onClick={logout} className="!px-2.5 !py-1 !text-xs">
          Sair
        </Button>
      </div>
    </header>
  );
}
