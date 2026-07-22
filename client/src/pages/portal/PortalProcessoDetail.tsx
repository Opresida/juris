import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, StatusBadge, Badge } from "../../components/ui/primitives";
import type { ProcessDetail, Hearing } from "../../lib/types";

const PARTY_ROLE: Record<string, string> = {
  autor: "Autor",
  reu: "Réu",
  terceiro: "Terceiro",
  adv_contrario: "Adv. contrário",
};
function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR");
}
function fmtDT(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function Row({ k, v }: { k: string; v?: string | null }) {
  if (!v) return null;
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-gray-500">{k}</span>
      <span style={{ color: "var(--wl-fg)" }} className="text-right">
        {v}
      </span>
    </div>
  );
}

export default function PortalProcessoDetail() {
  const { id } = useParams();
  const { activeOrgSlug } = useAuth();
  const [p, setP] = useState<ProcessDetail | null>(null);
  const [hearings, setHearings] = useState<Hearing[]>([]);

  useEffect(() => {
    if (!activeOrgSlug || !id) return;
    api<ProcessDetail>(`/portal/processes/${id}`, { orgSlug: activeOrgSlug }).then(setP).catch(() => {});
    api<Hearing[]>("/portal/hearings", { orgSlug: activeOrgSlug })
      .then((all) => setHearings(all.filter((h) => h.processId === id)))
      .catch(() => {});
  }, [activeOrgSlug, id]);

  if (!p) return <p className="text-sm text-gray-500">Carregando…</p>;

  return (
    <div>
      <Link to="/portal/processos" className="text-xs text-gray-500">
        ← voltar
      </Link>
      <div className="mt-2 mb-4 flex items-center justify-between gap-3">
        <h1 className="text-lg font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
          {p.cnjNumber ?? "Processo sem número"}
        </h1>
        <StatusBadge status={p.status} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="mb-2 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Dados do processo
          </h3>
          <Row k="Tribunal" v={p.court} />
          <Row k="Comarca" v={p.comarca} />
          <Row k="Vara" v={p.vara} />
          <Row k="Classe" v={p.classe} />
          <Row k="Assunto" v={p.assunto} />
          <Row k="Área" v={p.area} />
          <Row k="Fase" v={p.fase} />
          <Row k="Distribuição" v={fmtDate(p.dataDistribuicao)} />
        </Card>

        <Card>
          <h3 className="mb-2 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Partes
          </h3>
          {p.parties.length === 0 ? (
            <p className="text-xs text-gray-400">Nenhuma parte cadastrada.</p>
          ) : (
            <div className="space-y-1.5">
              {p.parties.map((pt) => (
                <div key={pt.id} className="text-sm">
                  <span className="text-gray-500">{PARTY_ROLE[pt.role] ?? pt.role}:</span> {pt.name}
                </div>
              ))}
            </div>
          )}
          {hearings.length > 0 && (
            <>
              <h3 className="mb-2 mt-4 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
                Audiências
              </h3>
              <div className="space-y-1.5">
                {hearings.map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-sm">
                    <span>{fmtDT(h.scheduledAt)}</span>
                    <Badge tone={h.status === "realizada" ? "success" : "info"}>{h.status}</Badge>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <h3 className="mb-3 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
          Andamentos
        </h3>
        {p.movements.length === 0 ? (
          <p className="text-xs text-gray-400">Sem movimentações registradas.</p>
        ) : (
          <ol className="space-y-3">
            {p.movements.map((m) => (
              <li key={m.id} className="border-l-2 pl-3" style={{ borderColor: "var(--wl-primary)" }}>
                <div className="text-xs text-gray-400">{fmtDate(m.date)}</div>
                <div className="text-sm font-medium" style={{ color: "var(--wl-fg)" }}>
                  {m.title}
                </div>
                {m.description && <div className="text-sm text-gray-500">{m.description}</div>}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
