import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { PageHeader, Button, Card, Badge, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Tabs } from "../../components/ui/Tabs";
import { Drawer } from "../../components/ui/Drawer";
import { SelectField } from "../../components/ui/Field";
import { DeadlineForm } from "./DeadlineForm";
import { PublicationForm } from "./PublicationForm";
import type { Deadline, Publication, ProcessRow, Member } from "../../lib/types";

type Tone = "danger" | "warning" | "info" | "neutral" | "success";
function fmt(d?: string | null) {
  return d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "—";
}
function urgency(remaining?: number | null): { tone: Tone; label: string } {
  if (remaining == null) return { tone: "neutral", label: "—" };
  if (remaining < 0) return { tone: "danger", label: `vencido há ${Math.abs(remaining)}d úteis` };
  if (remaining <= 1) return { tone: "danger", label: `${remaining}d útil` };
  if (remaining <= 3) return { tone: "warning", label: `${remaining}d úteis` };
  if (remaining <= 7) return { tone: "info", label: `${remaining}d úteis` };
  return { tone: "success", label: `${remaining}d úteis` };
}

export default function PrazosPage() {
  const { activeOrgSlug } = useAuth();
  const [tab, setTab] = useState("agenda");
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [pubs, setPubs] = useState<Publication[]>([]);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [newDeadline, setNewDeadline] = useState<null | {
    processId?: string | null;
    publicationId?: string;
    startDate?: string;
  }>(null);
  const [newPub, setNewPub] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function loadDeadlines() {
    if (!activeOrgSlug) return;
    api<Deadline[]>("/deadlines", { orgSlug: activeOrgSlug }).then(setDeadlines).catch(() => {});
  }
  function loadPubs() {
    if (!activeOrgSlug) return;
    api<Publication[]>("/publications", { orgSlug: activeOrgSlug }).then(setPubs).catch(() => {});
  }
  useEffect(() => {
    if (!activeOrgSlug) return;
    loadDeadlines();
    loadPubs();
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcesses).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
  }, [activeOrgSlug]);

  const cnj = useMemo(
    () => Object.fromEntries(processes.map((p) => [p.id, p.cnjNumber ?? "sem nº"])),
    [processes],
  );
  const mname = useMemo(
    () => Object.fromEntries(members.map((m) => [m.userId, m.name])),
    [members],
  );

  async function setStatus(d: Deadline, status: string) {
    await api(`/deadlines/${d.id}`, { method: "PATCH", body: { status }, orgSlug: activeOrgSlug });
    loadDeadlines();
  }
  async function notify(d: Deadline) {
    const r = await api<{ sent: boolean; to?: string }>(`/deadlines/${d.id}/notify`, {
      method: "POST",
      orgSlug: activeOrgSlug,
    }).catch((e) => ({ sent: false, to: (e as Error).message }));
    setMsg(r.sent ? `E-mail enviado a ${r.to}` : "E-mail não enviado (provider de e-mail desativado no dev).");
  }
  async function sync() {
    const r = await api<{ configured: boolean; message?: string; captured?: number }>(
      "/publications/sync",
      { method: "POST", orgSlug: activeOrgSlug },
    );
    setMsg(r.configured ? `${r.captured ?? 0} publicações capturadas.` : r.message ?? "Provider não configurado.");
    loadPubs();
  }

  const pendentes = deadlines
    .filter((d) => d.status === "pendente")
    .sort((a, b) => (a.remaining ?? 999) - (b.remaining ?? 999));
  const filtered = statusFilter ? deadlines.filter((d) => d.status === statusFilter) : deadlines;

  const deadlineCols: Column<Deadline>[] = [
    { header: "Prazo", cell: (d) => <span className="font-medium">{d.title}</span> },
    { header: "Processo", cell: (d) => (d.processId && cnj[d.processId]) || "—" },
    { header: "Responsável", cell: (d) => (d.responsibleUserId && mname[d.responsibleUserId]) || "—" },
    { header: "Data fatal", cell: (d) => fmt(d.dueDate) },
    {
      header: "Restante",
      cell: (d) => {
        const u = urgency(d.remaining);
        return <Badge tone={u.tone}>{u.label}</Badge>;
      },
    },
    { header: "Status", cell: (d) => <Badge tone={d.status === "pendente" ? "neutral" : d.status === "cumprido" ? "success" : "danger"}>{d.status}</Badge> },
    {
      header: "",
      cell: (d) =>
        d.status === "pendente" ? (
          <div className="flex gap-2">
            <button onClick={() => setStatus(d, "cumprido")} className="text-xs" style={{ color: "var(--wl-primary)" }}>
              cumprir
            </button>
            <button onClick={() => notify(d)} className="text-xs text-gray-500">
              notificar
            </button>
          </div>
        ) : null,
    },
  ];

  const pubCols: Column<Publication>[] = [
    { header: "Data", cell: (p) => fmt(p.date) },
    { header: "OAB", cell: (p) => p.oabMonitored ?? "—" },
    { header: "Conteúdo", cell: (p) => <span className="line-clamp-1 text-gray-600">{p.content.slice(0, 80)}</span> },
    { header: "Processo", cell: (p) => (p.processId && cnj[p.processId]) || "—" },
    { header: "Status", cell: (p) => <Badge tone={p.status === "vinculada" ? "success" : p.status === "descartada" ? "neutral" : "info"}>{p.status}</Badge> },
    {
      header: "",
      cell: (p) => (
        <button
          onClick={() => setNewDeadline({ processId: p.processId ?? undefined, publicationId: p.id, startDate: p.date })}
          className="text-xs"
          style={{ color: "var(--wl-primary)" }}
        >
          criar prazo
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Prazos & Publicações"
        subtitle="Controladoria de prazos — nunca perca uma data fatal"
        action={
          tab === "publicacoes" ? (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={sync}>
                Sincronizar
              </Button>
              <Button onClick={() => setNewPub(true)}>Nova publicação</Button>
            </div>
          ) : (
            <Button onClick={() => setNewDeadline({})}>Novo prazo</Button>
          )
        }
      />

      {msg && (
        <div
          className="mb-4 rounded-lg px-3 py-2 text-sm"
          style={{ background: "color-mix(in srgb, var(--wl-primary) 10%, transparent)", color: "var(--wl-primary)" }}
        >
          {msg}
        </div>
      )}

      <Tabs
        tabs={[
          { key: "agenda", label: `Agenda (${pendentes.length})` },
          { key: "prazos", label: "Prazos" },
          { key: "publicacoes", label: `Publicações (${pubs.length})` },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="mt-4">
        {tab === "agenda" && (
          <Card>
            <div className="space-y-2">
              {pendentes.map((d) => {
                const u = urgency(d.remaining);
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-lg px-3 py-2"
                    style={{ background: "var(--wl-bg)" }}
                  >
                    <div>
                      <div className="text-sm font-medium" style={{ color: "var(--wl-fg)" }}>
                        {d.title} {d.fatal && <span className="text-red-500">•fatal</span>}
                      </div>
                      <div className="text-xs text-gray-500">
                        {(d.processId && cnj[d.processId]) || "sem processo"} · vence {fmt(d.dueDate)} ·{" "}
                        {(d.responsibleUserId && mname[d.responsibleUserId]) || "sem responsável"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={u.tone}>{u.label}</Badge>
                      <button onClick={() => notify(d)} className="text-xs text-gray-500">
                        notificar
                      </button>
                      <button onClick={() => setStatus(d, "cumprido")} className="text-xs" style={{ color: "var(--wl-primary)" }}>
                        cumprir
                      </button>
                    </div>
                  </div>
                );
              })}
              {pendentes.length === 0 && <EmptyState title="Nenhum prazo pendente" hint="Tudo em dia por aqui." />}
            </div>
          </Card>
        )}

        {tab === "prazos" && (
          <>
            <div className="mb-4 w-full sm:w-56">
              <SelectField value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Todos os status</option>
                <option value="pendente">Pendente</option>
                <option value="cumprido">Cumprido</option>
                <option value="perdido">Perdido</option>
                <option value="cancelado">Cancelado</option>
              </SelectField>
            </div>
            <DataTable
              columns={deadlineCols}
              rows={filtered}
              empty={<EmptyState title="Nenhum prazo" hint="Cadastre o primeiro prazo." />}
            />
          </>
        )}

        {tab === "publicacoes" && (
          <DataTable
            columns={pubCols}
            rows={pubs}
            empty={<EmptyState title="Nenhuma publicação" hint="Cadastre manualmente ou configure um provider de captura." />}
          />
        )}
      </div>

      <Drawer open={newDeadline !== null} onClose={() => setNewDeadline(null)} title="Novo prazo">
        {newDeadline && (
          <DeadlineForm
            members={members}
            initial={newDeadline}
            onSaved={() => {
              setNewDeadline(null);
              loadDeadlines();
            }}
          />
        )}
      </Drawer>

      <Drawer open={newPub} onClose={() => setNewPub(false)} title="Nova publicação">
        <PublicationForm
          onSaved={() => {
            setNewPub(false);
            loadPubs();
          }}
        />
      </Drawer>
    </>
  );
}
