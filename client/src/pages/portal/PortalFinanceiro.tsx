import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, Badge, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { fmtMoney, fmtDateBR, todayISO } from "../../lib/money";
import type { FinancialEntry } from "../../lib/types";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
function statusTone(s: string): Tone {
  return s === "pago" ? "success" : s === "cancelado" ? "neutral" : "warning";
}
const STATUS_LABEL: Record<string, string> = { pendente: "Em aberto", pago: "Pago", cancelado: "Cancelado" };

export default function PortalFinanceiro() {
  const { activeOrgSlug } = useAuth();
  const [rows, setRows] = useState<FinancialEntry[]>([]);

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<FinancialEntry[]>("/portal/finance", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }, [activeOrgSlug]);

  const today = todayISO();
  const emAberto = rows.filter((r) => r.status === "pendente").reduce((a, r) => a + r.amountCents, 0);

  const cols: Column<FinancialEntry>[] = [
    { header: "Descrição", cell: (r) => <span className="font-medium">{r.description}</span> },
    {
      header: "Vencimento",
      cell: (r) => (
        <span style={r.status === "pendente" && r.dueDate && r.dueDate < today ? { color: "#b3261e", fontWeight: 600 } : undefined}>
          {fmtDateBR(r.dueDate)}
        </span>
      ),
    },
    { header: "Valor", cell: (r) => <span className="font-semibold">{fmtMoney(r.amountCents)}</span> },
    { header: "Situação", cell: (r) => <Badge tone={statusTone(r.status)}>{STATUS_LABEL[r.status] ?? r.status}</Badge> },
  ];

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
        Financeiro
      </h1>
      <Card className="mb-4">
        <div className="text-xs text-gray-500">Total em aberto</div>
        <div className="mt-1 text-2xl font-bold" style={{ color: emAberto > 0 ? "#a3271f" : "#1c6b40" }}>
          {fmtMoney(emAberto)}
        </div>
      </Card>
      <DataTable
        columns={cols}
        rows={rows}
        empty={<EmptyState title="Nada por aqui" hint="Você não tem lançamentos financeiros." />}
      />
    </div>
  );
}
