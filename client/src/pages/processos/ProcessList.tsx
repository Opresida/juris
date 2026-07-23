import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { PageHeader, Button, EmptyState, StatusBadge } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { SelectField, TextField } from "../../components/ui/Field";
import { Drawer } from "../../components/ui/Drawer";
import { ProcessForm } from "../../components/processos/ProcessForm";
import { TagChip } from "../../components/ProcessTags";
import type { Client, Member, ProcessRow } from "../../lib/types";

function brl(cents?: number | null) {
  return cents == null ? "—" : (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function ProcessList() {
  const { activeOrgSlug } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<ProcessRow[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  function load() {
    if (!activeOrgSlug) return;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const qs = params.toString();
    api<ProcessRow[]>(`/processes${qs ? `?${qs}` : ""}`, { orgSlug: activeOrgSlug })
      .then(setRows)
      .catch(() => {});
  }

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
  }, [activeOrgSlug]);
  useEffect(load, [activeOrgSlug, q, status]);

  const clientName = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c.name])), [clients]);
  const memberName = useMemo(() => Object.fromEntries(members.map((m) => [m.userId, m.name])), [members]);
  const total = rows.reduce((a, p) => a + (p.valueCents ?? 0), 0);

  const columns: Column<ProcessRow>[] = [
    { header: "Nº CNJ", cell: (p) => <span className="font-medium">{p.cnjNumber ?? "—"}</span> },
    { header: "Cliente", cell: (p) => (p.clientId && clientName[p.clientId]) || "—" },
    { header: "Área", cell: (p) => p.area ?? "—" },
    {
      header: "Tags",
      cell: (p) =>
        (p.tags ?? []).length ? (
          <div className="flex flex-wrap gap-1">
            {(p.tags ?? []).map((t) => (
              <TagChip key={t.id} tag={t} />
            ))}
          </div>
        ) : (
          <span className="text-gray-300">—</span>
        ),
    },
    { header: "Fase", cell: (p) => p.fase ?? "—" },
    { header: "Responsável", cell: (p) => (p.responsibleUserId && memberName[p.responsibleUserId]) || "—" },
    { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
    { header: "Valor", cell: (p) => brl(p.valueCents) },
  ];

  return (
    <>
      <PageHeader
        title="Processos"
        subtitle={`${rows.length} na carteira`}
        action={<Button onClick={() => setOpen(true)}>Novo processo</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <TextField placeholder="Buscar por nº CNJ…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="w-full sm:w-48">
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos os status</option>
            <option value="ativo">Ativo</option>
            <option value="suspenso">Suspenso</option>
            <option value="arquivado">Arquivado</option>
            <option value="encerrado">Encerrado</option>
          </SelectField>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        onRowClick={(p) => nav(`/processos/${p.id}`)}
        empty={<EmptyState title="Nenhum processo" hint="Cadastre o primeiro processo da carteira." />}
      />
      {rows.length > 0 && (
        <div className="mt-3 flex justify-end text-sm">
          <span className="text-gray-500">Valor total da carteira:&nbsp;</span>
          <span className="font-bold" style={{ color: "var(--wl-fg)" }}>
            {brl(total)}
          </span>
        </div>
      )}
      <Drawer open={open} onClose={() => setOpen(false)} title="Novo processo">
        <ProcessForm
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      </Drawer>
    </>
  );
}
