import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useConfirm } from "../../context/ConfirmContext";
import { api } from "../../lib/api";
import { PageHeader, Button, Card, Badge, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Tabs } from "../../components/ui/Tabs";
import { Drawer } from "../../components/ui/Drawer";
import { FinanceEntryForm } from "./FinanceEntryForm";
import { fmtMoney, fmtDateBR, todayISO } from "../../lib/money";
import type { FinancialEntry, Client, ProcessRow, Member } from "../../lib/types";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const CATEGORY_LABEL: Record<string, string> = {
  honorarios_contratuais: "Hon. contratuais",
  honorarios_exito: "Hon. de êxito",
  honorarios_sucumbencia: "Hon. sucumbência",
  consultivo: "Consultivo",
  custas: "Custas",
  reembolsavel: "Reembolsável",
  contas_fixas: "Contas fixas",
  outro: "Outro",
};
function statusTone(s: string): Tone {
  return s === "pago" ? "success" : s === "cancelado" ? "neutral" : "warning";
}

export default function FinanceiroPage() {
  const { activeOrgSlug } = useAuth();
  const confirm = useConfirm();
  const [tab, setTab] = useState("receber");
  const [rows, setRows] = useState<FinancialEntry[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [creating, setCreating] = useState(false);
  const [editRow, setEditRow] = useState<FinancialEntry | null>(null);

  function load() {
    if (!activeOrgSlug) return;
    api<FinancialEntry[]>("/finance", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }
  useEffect(() => {
    if (!activeOrgSlug) return;
    load();
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcesses).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
  }, [activeOrgSlug]);

  const cname = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c.name])), [clients]);
  const today = todayISO();
  const sum = (list: FinancialEntry[]) => list.reduce((a, r) => a + r.amountCents, 0);
  const receber = rows.filter((r) => r.type === "receita" && r.status === "pendente");
  const recebido = rows.filter((r) => r.type === "receita" && r.status === "pago");
  const pagar = rows.filter((r) => r.type === "despesa" && r.status === "pendente");
  const vencidos = rows.filter((r) => r.status === "pendente" && r.dueDate && r.dueDate < today);

  async function markPaid(r: FinancialEntry) {
    await api(`/finance/${r.id}`, { method: "PATCH", body: { status: "pago", paidDate: today }, orgSlug: activeOrgSlug });
    load();
  }
  async function del(r: FinancialEntry) {
    if (!(await confirm({ message: `Excluir o lançamento "${r.description}"? Esta ação não pode ser desfeita.` }))) return;
    await api(`/finance/${r.id}`, { method: "DELETE", orgSlug: activeOrgSlug });
    setEditRow(null);
    load();
  }

  const list = tab === "receber" ? rows.filter((r) => r.type === "receita") : tab === "pagar" ? rows.filter((r) => r.type === "despesa") : rows;

  const cols: Column<FinancialEntry>[] = [
    { header: "Descrição", cell: (r) => <span className="font-medium">{r.description}</span> },
    { header: "Cliente", cell: (r) => (r.clientId && cname[r.clientId]) || "—" },
    { header: "Categoria", cell: (r) => CATEGORY_LABEL[r.category] ?? r.category },
    {
      header: "Vencimento",
      cell: (r) => (
        <span style={r.status === "pendente" && r.dueDate && r.dueDate < today ? { color: "#b3261e", fontWeight: 600 } : undefined}>
          {fmtDateBR(r.dueDate)}
        </span>
      ),
    },
    {
      header: "Valor",
      cell: (r) => (
        <span style={{ color: r.type === "despesa" ? "#b3261e" : "var(--wl-fg)", fontWeight: 600 }}>
          {r.type === "despesa" ? "− " : ""}
          {fmtMoney(r.amountCents)}
        </span>
      ),
    },
    { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
    {
      header: "",
      cell: (r) => (
        <div className="flex gap-2">
          {r.status === "pendente" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                markPaid(r);
              }}
              className="text-xs"
              style={{ color: "var(--wl-primary)" }}
            >
              marcar pago
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              del(r);
            }}
            className="text-xs text-red-500"
          >
            excluir
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Financeiro"
        subtitle="Honorários, custas e fluxo de caixa do escritório"
        action={<Button onClick={() => setCreating(true)}>Novo lançamento</Button>}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="A receber" value={fmtMoney(sum(receber))} tone="info" />
        <Kpi label="Recebido" value={fmtMoney(sum(recebido))} tone="success" />
        <Kpi label="A pagar" value={fmtMoney(sum(pagar))} tone="warning" />
        <Kpi label={`Vencidos (${vencidos.length})`} value={fmtMoney(sum(vencidos))} tone="danger" />
      </div>
      <Tabs
        tabs={[
          { key: "receber", label: `A receber (${rows.filter((r) => r.type === "receita").length})` },
          { key: "pagar", label: `A pagar (${rows.filter((r) => r.type === "despesa").length})` },
          { key: "todos", label: "Todos" },
        ]}
        active={tab}
        onChange={setTab}
      />
      <div className="mt-4">
        <DataTable
          columns={cols}
          rows={list}
          onRowClick={(r) => setEditRow(r)}
          empty={<EmptyState title="Nenhum lançamento" hint="Adicione o primeiro lançamento financeiro." />}
        />
      </div>

      <Drawer open={creating} onClose={() => setCreating(false)} title="Novo lançamento">
        <FinanceEntryForm
          clients={clients}
          processes={processes}
          members={members}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      </Drawer>
      <Drawer open={editRow !== null} onClose={() => setEditRow(null)} title="Lançamento">
        {editRow && (
          <FinanceEntryForm
            clients={clients}
            processes={processes}
            members={members}
            initial={editRow}
            onSaved={() => {
              setEditRow(null);
              load();
            }}
            onDelete={() => del(editRow)}
          />
        )}
      </Drawer>
    </>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: "info" | "success" | "warning" | "danger" }) {
  const colors: Record<string, string> = { info: "#25507f", success: "#1c6b40", warning: "#8a5a12", danger: "#a3271f" };
  return (
    <Card>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-lg font-bold" style={{ color: colors[tone] }}>
        {value}
      </div>
    </Card>
  );
}
