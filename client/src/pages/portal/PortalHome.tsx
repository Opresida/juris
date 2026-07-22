import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, Badge } from "../../components/ui/primitives";
import { fmtMoney } from "../../lib/money";
import type { Client, ProcessRow, Hearing, DocumentMeta, FinancialEntry } from "../../lib/types";

function fmtDT(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export default function PortalHome() {
  const { activeOrgSlug } = useAuth();
  const [client, setClient] = useState<Client | null>(null);
  const [procs, setProcs] = useState<ProcessRow[]>([]);
  const [hearings, setHearings] = useState<Hearing[]>([]);
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [finance, setFinance] = useState<FinancialEntry[]>([]);

  useEffect(() => {
    if (!activeOrgSlug) return;
    const o = { orgSlug: activeOrgSlug };
    api<{ client: Client }>("/portal/me", o).then((r) => setClient(r.client)).catch(() => {});
    api<ProcessRow[]>("/portal/processes", o).then(setProcs).catch(() => {});
    api<Hearing[]>("/portal/hearings", o).then(setHearings).catch(() => {});
    api<DocumentMeta[]>("/portal/documents", o).then(setDocs).catch(() => {});
    api<FinancialEntry[]>("/portal/finance", o).then(setFinance).catch(() => {});
  }, [activeOrgSlug]);

  const now = Date.now();
  const ativos = procs.filter((p) => p.status === "ativo").length;
  const proxAud = hearings
    .filter((h) => h.status === "agendada" && new Date(h.scheduledAt).getTime() >= now - 3_600_000)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const pendSign = docs.filter((d) => d.signatureStatus === "pendente");
  const emAberto = finance.filter((f) => f.type === "receita" && f.status === "pendente").reduce((a, f) => a + f.amountCents, 0);

  return (
    <div>
      <h1 className="text-xl font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
        Olá, {client?.name ?? "cliente"}
      </h1>
      <p className="mt-0.5 text-sm text-gray-500">Acompanhe aqui seus processos, documentos e pendências.</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Processos ativos" value={String(ativos)} />
        <Tile label="Documentos p/ assinar" value={String(pendSign.length)} highlight={pendSign.length > 0} />
        <Tile label="Próxima audiência" value={proxAud[0] ? fmtDT(proxAud[0].scheduledAt) : "—"} small />
        <Tile label="Em aberto" value={fmtMoney(emAberto)} highlight={emAberto > 0} />
      </div>

      {pendSign.length > 0 && (
        <Card className="mt-5">
          <h3 className="mb-2 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Aguardando sua assinatura
          </h3>
          <div className="space-y-2">
            {pendSign.map((d) => (
              <div key={d.id} className="flex items-center justify-between text-sm">
                <span>{d.name}</span>
                <Link to="/portal/documentos" className="text-xs" style={{ color: "var(--wl-primary)" }}>
                  assinar →
                </Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {proxAud.length > 0 && (
        <Card className="mt-4">
          <h3 className="mb-2 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Próximas audiências
          </h3>
          <div className="space-y-2">
            {proxAud.slice(0, 4).map((h) => (
              <div key={h.id} className="flex items-center justify-between text-sm">
                <span>{fmtDT(h.scheduledAt)}</span>
                <Badge tone="info">{h.mode}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Tile({ label, value, highlight, small }: { label: string; value: string; highlight?: boolean; small?: boolean }) {
  return (
    <Card>
      <div className="text-xs text-gray-500">{label}</div>
      <div
        className={`mt-1 font-bold ${small ? "text-sm" : "text-2xl"}`}
        style={{ color: highlight ? "#a3271f" : "var(--wl-fg)" }}
      >
        {value}
      </div>
    </Card>
  );
}
