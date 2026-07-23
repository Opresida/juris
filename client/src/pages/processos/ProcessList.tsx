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
import { TagManager } from "../../components/TagManager";
import type { Client, Member, ProcessRow, Tag } from "../../lib/types";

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
  const [cliente, setCliente] = useState("");
  const [vara, setVara] = useState("");
  const [area, setArea] = useState("");
  const [tag, setTag] = useState("");
  const [tagList, setTagList] = useState<Tag[]>([]);
  const [tagMgr, setTagMgr] = useState(false);

  function load() {
    if (!activeOrgSlug) return;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (cliente) params.set("clientId", cliente);
    if (vara) params.set("vara", vara);
    if (area) params.set("area", area);
    if (tag) params.set("tagId", tag);
    const qs = params.toString();
    api<ProcessRow[]>(`/processes${qs ? `?${qs}` : ""}`, { orgSlug: activeOrgSlug })
      .then(setRows)
      .catch(() => {});
  }

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
    api<Tag[]>("/tags", { orgSlug: activeOrgSlug }).then(setTagList).catch(() => {});
  }, [activeOrgSlug]);
  useEffect(load, [activeOrgSlug, q, status, cliente, vara, area, tag]);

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
        action={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setTagMgr(true)}>
              Gerenciar tags
            </Button>
            <Button onClick={() => setOpen(true)}>Novo processo</Button>
          </div>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TextField placeholder="Buscar por nº CNJ…" value={q} onChange={(e) => setQ(e.target.value)} />
        <SelectField value={cliente} onChange={(e) => setCliente(e.target.value)}>
          <option value="">Todos os clientes</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <TextField placeholder="Filtrar por vara…" value={vara} onChange={(e) => setVara(e.target.value)} />
        <TextField placeholder="Filtrar por área…" value={area} onChange={(e) => setArea(e.target.value)} />
        <SelectField value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="ativo">Ativo</option>
          <option value="suspenso">Suspenso</option>
          <option value="arquivado">Arquivado</option>
          <option value="encerrado">Encerrado</option>
        </SelectField>
        <SelectField value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">Todas as tags</option>
          {tagList.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </SelectField>
        {(q || cliente || vara || area || status || tag) && (
          <button
            onClick={() => {
              setQ("");
              setCliente("");
              setVara("");
              setArea("");
              setStatus("");
              setTag("");
            }}
            className="justify-self-start self-center text-xs text-gray-500 hover:text-gray-700"
          >
            limpar filtros
          </button>
        )}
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

      <Drawer
        open={tagMgr}
        onClose={() => {
          setTagMgr(false);
          api<Tag[]>("/tags", { orgSlug: activeOrgSlug }).then(setTagList).catch(() => {});
          load();
        }}
        title="Gerenciar tags"
      >
        <TagManager
          onChanged={() => {
            api<Tag[]>("/tags", { orgSlug: activeOrgSlug }).then(setTagList).catch(() => {});
            load();
          }}
        />
      </Drawer>
    </>
  );
}
