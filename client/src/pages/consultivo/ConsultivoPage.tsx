import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useConfirm } from "../../context/ConfirmContext";
import { api } from "../../lib/api";
import { PageHeader, Button, Card, Badge, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Tabs } from "../../components/ui/Tabs";
import { Drawer } from "../../components/ui/Drawer";
import { AdvisoryForm } from "./AdvisoryForm";
import { AdvisoryThread } from "../../components/AdvisoryThread";
import { fmtDateBR, todayISO } from "../../lib/money";
import type { AdvisoryMatter, Client, Member } from "../../lib/types";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const TYPE_LABEL: Record<string, string> = {
  parecer: "Parecer",
  consulta: "Consulta",
  contrato: "Contrato",
  due_diligence: "Due diligence",
  compliance: "Compliance",
  outro: "Outro",
};
const STATUS_LABEL: Record<string, string> = {
  em_analise: "Em análise",
  em_elaboracao: "Em elaboração",
  em_revisao: "Em revisão",
  entregue: "Entregue",
  arquivado: "Arquivado",
};
function statusTone(s: string): Tone {
  return s === "entregue" ? "success" : s === "arquivado" ? "neutral" : s === "em_revisao" ? "info" : "warning";
}
function prioTone(p: string): Tone {
  return p === "urgente" ? "danger" : p === "alta" ? "warning" : "neutral";
}

export default function ConsultivoPage() {
  const { activeOrgSlug } = useAuth();
  const confirm = useConfirm();
  const [tab, setTab] = useState("andamento");
  const [rows, setRows] = useState<AdvisoryMatter[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [creating, setCreating] = useState(false);
  const [editRow, setEditRow] = useState<AdvisoryMatter | null>(null);

  function load() {
    if (!activeOrgSlug) return;
    api<AdvisoryMatter[]>("/advisory", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }
  useEffect(() => {
    if (!activeOrgSlug) return;
    load();
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
  }, [activeOrgSlug]);

  const cname = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c.name])), [clients]);
  const mname = useMemo(() => Object.fromEntries(members.map((m) => [m.userId, m.name])), [members]);
  const today = todayISO();

  const ativos = rows.filter((r) => r.status !== "entregue" && r.status !== "arquivado");
  const entregues = rows.filter((r) => r.status === "entregue");
  const vencidos = ativos.filter((r) => r.dueDate && r.dueDate < today);

  async function markEntregue(r: AdvisoryMatter) {
    await api(`/advisory/${r.id}`, { method: "PATCH", body: { status: "entregue", deliveredAt: today }, orgSlug: activeOrgSlug });
    load();
  }
  async function del(r: AdvisoryMatter) {
    if (!(await confirm({ message: `Excluir a matéria "${r.title}"? Esta ação não pode ser desfeita.` }))) return;
    await api(`/advisory/${r.id}`, { method: "DELETE", orgSlug: activeOrgSlug });
    setEditRow(null);
    load();
  }

  const list = tab === "andamento" ? ativos : rows;

  const cols: Column<AdvisoryMatter>[] = [
    {
      header: "Assunto",
      cell: (r) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium" style={{ color: "var(--wl-fg)" }}>
              {r.title}
            </span>
            {r.origin === "cliente" && <Badge tone="info">do cliente</Badge>}
            {r.lastMessageSide === "cliente" && <Badge tone="danger">responder</Badge>}
          </div>
          <div className="text-xs text-gray-400">{TYPE_LABEL[r.type] ?? r.type}</div>
        </div>
      ),
    },
    { header: "Cliente", cell: (r) => (r.clientId && cname[r.clientId]) || "—" },
    { header: "Área", cell: (r) => r.area || "—" },
    { header: "Responsável", cell: (r) => (r.responsibleUserId && mname[r.responsibleUserId]) || "—" },
    {
      header: "Prazo",
      cell: (r) => (
        <span style={r.status !== "entregue" && r.status !== "arquivado" && r.dueDate && r.dueDate < today ? { color: "#b3261e", fontWeight: 600 } : undefined}>
          {fmtDateBR(r.dueDate)}
        </span>
      ),
    },
    { header: "Prioridade", cell: (r) => <Badge tone={prioTone(r.priority)}>{r.priority}</Badge> },
    { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{STATUS_LABEL[r.status] ?? r.status}</Badge> },
    {
      header: "",
      cell: (r) => (
        <div className="flex gap-2">
          {r.status !== "entregue" && r.status !== "arquivado" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                markEntregue(r);
              }}
              className="text-xs"
              style={{ color: "var(--wl-primary)" }}
            >
              entregue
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
        title="Consultivo"
        subtitle="Matérias não-contenciosas: pareceres, contratos, due diligence, compliance"
        action={<Button onClick={() => setCreating(true)}>Nova matéria</Button>}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Kpi label="Em andamento" value={String(ativos.length)} tone="info" />
        <Kpi label="Entregues" value={String(entregues.length)} tone="success" />
        <Kpi label="Com prazo vencido" value={String(vencidos.length)} tone="danger" />
      </div>
      <Tabs
        tabs={[
          { key: "andamento", label: `Em andamento (${ativos.length})` },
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
          empty={<EmptyState title="Nenhuma matéria consultiva" hint="Abra a primeira matéria (parecer, contrato, consulta…)." />}
        />
      </div>

      <Drawer open={creating} onClose={() => setCreating(false)} title="Nova matéria consultiva">
        <AdvisoryForm
          clients={clients}
          members={members}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      </Drawer>
      <Drawer open={editRow !== null} onClose={() => setEditRow(null)} title="Matéria consultiva">
        {editRow && (
          <div className="space-y-5">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Conversa com o cliente</h4>
              <AdvisoryThread base="/advisory" matterId={editRow.id} mySide="escritorio" onPosted={load} />
            </div>
            <div className="border-t pt-4" style={{ borderColor: "rgba(0,0,0,.1)" }}>
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Dados da matéria</h4>
              <AdvisoryForm
                clients={clients}
                members={members}
                initial={editRow}
                onSaved={() => {
                  setEditRow(null);
                  load();
                }}
                onDelete={() => del(editRow)}
              />
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: "info" | "success" | "danger" }) {
  const colors: Record<string, string> = { info: "#25507f", success: "#1c6b40", danger: "#a3271f" };
  return (
    <Card>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-bold" style={{ color: colors[tone] }}>
        {value}
      </div>
    </Card>
  );
}
