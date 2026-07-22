import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, StatusBadge, EmptyState } from "../../components/ui/primitives";
import type { ProcessRow } from "../../lib/types";

export default function PortalProcessos() {
  const { activeOrgSlug } = useAuth();
  const nav = useNavigate();
  const [procs, setProcs] = useState<ProcessRow[]>([]);

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<ProcessRow[]>("/portal/processes", { orgSlug: activeOrgSlug }).then(setProcs).catch(() => {});
  }, [activeOrgSlug]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
        Meus processos
      </h1>
      {procs.length === 0 ? (
        <EmptyState title="Nenhum processo" hint="Você ainda não tem processos vinculados." />
      ) : (
        <div className="space-y-3">
          {procs.map((p) => (
            <Card key={p.id} className="cursor-pointer" >
              <button onClick={() => nav(`/portal/processos/${p.id}`)} className="w-full text-left">
                <div className="flex items-center justify-between">
                  <span className="font-semibold" style={{ color: "var(--wl-fg)" }}>
                    {p.cnjNumber ?? "Processo sem número"}
                  </span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-1 text-sm text-gray-500">
                  {[p.court, p.comarca, p.area, p.fase].filter(Boolean).join(" · ") || "—"}
                </div>
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
