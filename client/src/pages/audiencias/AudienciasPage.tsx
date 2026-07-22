import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { PageHeader, Button, Card, Badge, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Tabs } from "../../components/ui/Tabs";
import { Drawer } from "../../components/ui/Drawer";
import { SelectField } from "../../components/ui/Field";
import { HearingForm } from "./HearingForm";
import type { Hearing, Member, ProcessRow } from "../../lib/types";

type Tone = "success" | "info" | "warning" | "neutral";
const TYPE_LABEL: Record<string, string> = {
  conciliacao: "Conciliação",
  instrucao: "Instrução",
  una: "Una",
  julgamento: "Julgamento",
  custodia: "Custódia",
  justificacao: "Justificação",
  outra: "Outra",
};
function fmtDT(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
function statusTone(s: string): Tone {
  return s === "realizada" ? "success" : s === "agendada" ? "info" : s === "adiada" ? "warning" : "neutral";
}

export default function AudienciasPage() {
  const { activeOrgSlug } = useAuth();
  const [tab, setTab] = useState("agenda");
  const [rows, setRows] = useState<Hearing[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [editH, setEditH] = useState<Hearing | null>(null);
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");

  function load() {
    if (!activeOrgSlug) return;
    api<Hearing[]>("/hearings", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }
  useEffect(() => {
    if (!activeOrgSlug) return;
    load();
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcesses).catch(() => {});
  }, [activeOrgSlug]);

  const cnj = useMemo(() => Object.fromEntries(processes.map((p) => [p.id, p.cnjNumber ?? "sem nº"])), [processes]);
  const mname = useMemo(() => Object.fromEntries(members.map((m) => [m.userId, m.name])), [members]);

  async function quickRealizada(h: Hearing) {
    await api(`/hearings/${h.id}`, {
      method: "PATCH",
      body: { status: "realizada", attended: true },
      orgSlug: activeOrgSlug,
    });
    load();
  }

  const now = Date.now();
  const agenda = rows
    .filter((h) => h.status === "agendada" && new Date(h.scheduledAt).getTime() >= now - 3_600_000)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const filtered = statusFilter ? rows.filter((h) => h.status === statusFilter) : rows;

  const cols: Column<Hearing>[] = [
    { header: "Data/hora", cell: (h) => fmtDT(h.scheduledAt) },
    { header: "Tipo", cell: (h) => TYPE_LABEL[h.type] ?? h.type },
    { header: "Processo", cell: (h) => (h.processId && cnj[h.processId]) || "—" },
    { header: "Responsável", cell: (h) => (h.responsibleUserId && mname[h.responsibleUserId]) || "—" },
    { header: "Modalidade", cell: (h) => h.mode },
    { header: "Status", cell: (h) => <Badge tone={statusTone(h.status)}>{h.status}</Badge> },
  ];

  return (
    <>
      <PageHeader
        title="Audiências"
        subtitle="Agenda e designação do escritório"
        action={<Button onClick={() => setCreating(true)}>Nova audiência</Button>}
      />
      <Tabs
        tabs={[
          { key: "agenda", label: `Agenda (${agenda.length})` },
          { key: "todas", label: "Todas" },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="mt-4">
        {tab === "agenda" && (
          <Card>
            <div className="space-y-2">
              {agenda.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-lg px-3 py-2"
                  style={{ background: "var(--wl-bg)" }}
                >
                  <div>
                    <div className="text-sm font-medium" style={{ color: "var(--wl-fg)" }}>
                      {TYPE_LABEL[h.type] ?? h.type} · {fmtDT(h.scheduledAt)}
                    </div>
                    <div className="text-xs text-gray-500">
                      {(h.processId && cnj[h.processId]) || "sem processo"} ·{" "}
                      {(h.responsibleUserId && mname[h.responsibleUserId]) || "sem responsável"} · {h.mode}
                      {h.location ? ` · ${h.location}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => quickRealizada(h)} className="text-xs" style={{ color: "var(--wl-primary)" }}>
                      realizada
                    </button>
                    <button onClick={() => setEditH(h)} className="text-xs text-gray-500">
                      editar
                    </button>
                  </div>
                </div>
              ))}
              {agenda.length === 0 && <EmptyState title="Nenhuma audiência agendada" hint="Agende a próxima audiência." />}
            </div>
          </Card>
        )}

        {tab === "todas" && (
          <>
            <div className="mb-4 w-full sm:w-56">
              <SelectField value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Todos os status</option>
                <option value="agendada">Agendada</option>
                <option value="realizada">Realizada</option>
                <option value="adiada">Adiada</option>
                <option value="cancelada">Cancelada</option>
              </SelectField>
            </div>
            <DataTable
              columns={cols}
              rows={filtered}
              onRowClick={(h) => setEditH(h)}
              empty={<EmptyState title="Nenhuma audiência" hint="Agende a primeira audiência." />}
            />
          </>
        )}
      </div>

      <Drawer open={creating} onClose={() => setCreating(false)} title="Nova audiência">
        <HearingForm
          members={members}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      </Drawer>
      <Drawer open={editH !== null} onClose={() => setEditH(null)} title="Audiência">
        {editH && (
          <HearingForm
            members={members}
            initial={editH}
            onSaved={() => {
              setEditH(null);
              load();
            }}
          />
        )}
      </Drawer>
    </>
  );
}
