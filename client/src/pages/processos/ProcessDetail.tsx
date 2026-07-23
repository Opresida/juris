import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfirm } from "../../context/ConfirmContext";
import { api } from "../../lib/api";
import { PageHeader, Card, Button, Badge, StatusBadge, EmptyState } from "../../components/ui/primitives";
import { Tabs } from "../../components/ui/Tabs";
import { Drawer } from "../../components/ui/Drawer";
import { TextField, SelectField, TextareaField } from "../../components/ui/Field";
import { ProcessForm } from "../../components/processos/ProcessForm";
import { ProcessTags } from "../../components/ProcessTags";
import { DocumentList } from "../documentos/DocumentList";
import type { ProcessDetail as PD } from "../../lib/types";

const ROLE_LABEL: Record<string, string> = {
  autor: "Autor",
  reu: "Réu",
  terceiro: "Terceiro",
  adv_contrario: "Adv. contrário",
};

const POLO_LABEL: Record<string, string> = {
  ativo: "Autor (polo ativo)",
  passivo: "Réu (polo passivo)",
  outro: "Terceiro / outro",
};

function brl(cents?: number | null) {
  return cents == null ? null : (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function ProcessDetail() {
  const { id } = useParams();
  const { activeOrgSlug } = useAuth();
  const [p, setP] = useState<PD | null>(null);
  const [tab, setTab] = useState("resumo");
  const [edit, setEdit] = useState(false);

  function load() {
    if (!activeOrgSlug || !id) return;
    api<PD>(`/processes/${id}`, { orgSlug: activeOrgSlug }).then(setP).catch(() => {});
  }
  useEffect(load, [activeOrgSlug, id]);

  if (!p) return <p className="text-sm text-gray-500">Carregando…</p>;

  return (
    <>
      <PageHeader
        title={p.cnjNumber ?? "Processo"}
        subtitle={p.client?.name ?? "sem cliente"}
        action={
          <Button variant="ghost" onClick={() => setEdit(true)}>
            Editar
          </Button>
        }
      />
      <div className="mb-3 flex items-center gap-2">
        <StatusBadge status={p.status} />
        {p.area && <Badge tone="info">{p.area}</Badge>}
        {p.fase && <Badge>{p.fase}</Badge>}
      </div>
      <div className="mb-5">
        <ProcessTags processId={p.id} tags={p.tags ?? []} onChange={load} />
      </div>

      <Tabs
        tabs={[
          { key: "resumo", label: "Resumo" },
          { key: "partes", label: `Partes (${p.parties.length})` },
          { key: "movimentacoes", label: `Movimentações (${p.movements.length})` },
          { key: "documentos", label: "Documentos" },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="mt-4">
        {tab === "resumo" && <ResumoTab p={p} />}
        {tab === "partes" && <PartesTab p={p} onChange={load} />}
        {tab === "movimentacoes" && <MovsTab p={p} onChange={load} />}
        {tab === "documentos" && <DocumentList processId={p.id} />}
      </div>

      <Drawer open={edit} onClose={() => setEdit(false)} title="Editar processo">
        <ProcessForm
          initial={p}
          onSaved={() => {
            setEdit(false);
            load();
          }}
        />
      </Drawer>
    </>
  );
}

function ResumoTab({ p }: { p: PD }) {
  const rows: [string, string | null | undefined][] = [
    ["Tribunal", p.court],
    ["Comarca", p.comarca],
    ["Vara", p.vara],
    ["Instância", p.instancia],
    ["Classe", p.classe],
    ["Assunto", p.assunto],
    ["Nosso cliente é", p.polo ? (POLO_LABEL[p.polo] ?? p.polo) : null],
    ["Distribuição", p.dataDistribuicao],
    ["Valor da causa", brl(p.valueCents)],
  ];
  return (
    <Card>
      <dl className="grid grid-cols-2 gap-y-3 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-gray-500">{k}</dt>
            <dd style={{ color: "var(--wl-fg)" }}>{v || "—"}</dd>
          </div>
        ))}
        {p.observacoes && (
          <div className="col-span-2">
            <dt className="text-xs text-gray-500">Observações</dt>
            <dd style={{ color: "var(--wl-fg)" }}>{p.observacoes}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

function PartesTab({ p, onChange }: { p: PD; onChange: () => void }) {
  const { activeOrgSlug } = useAuth();
  const confirm = useConfirm();
  const [role, setRole] = useState("autor");
  const [name, setName] = useState("");
  const [doc, setDoc] = useState("");

  async function add() {
    if (!name) return;
    await api(`/processes/${p.id}/parties`, {
      method: "POST",
      body: { role, name, document: doc || null },
      orgSlug: activeOrgSlug,
    });
    setName("");
    setDoc("");
    onChange();
  }
  async function del(pid: string) {
    if (!(await confirm({ message: "Remover esta parte do processo?" }))) return;
    await api(`/processes/${p.id}/parties/${pid}`, { method: "DELETE", orgSlug: activeOrgSlug });
    onChange();
  }

  return (
    <Card>
      <div className="mb-4 space-y-2">
        {p.parties.map((pt) => (
          <div
            key={pt.id}
            className="flex items-center justify-between rounded-lg px-3 py-2"
            style={{ background: "var(--wl-bg)" }}
          >
            <div className="flex items-center gap-2">
              <Badge>{ROLE_LABEL[pt.role] ?? pt.role}</Badge>
              <span className="text-sm font-medium">{pt.name}</span>
              {pt.document && <span className="text-xs text-gray-400">{pt.document}</span>}
            </div>
            <button onClick={() => del(pt.id)} className="text-xs text-red-500">
              remover
            </button>
          </div>
        ))}
        {p.parties.length === 0 && <EmptyState title="Sem partes cadastradas" />}
      </div>
      <div className="grid grid-cols-[8rem_1fr_1fr_auto] items-end gap-2">
        <SelectField label="Papel" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="autor">Autor</option>
          <option value="reu">Réu</option>
          <option value="terceiro">Terceiro</option>
          <option value="adv_contrario">Adv. contrário</option>
        </SelectField>
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Documento" value={doc} onChange={(e) => setDoc(e.target.value)} />
        <Button onClick={add}>Adicionar</Button>
      </div>
    </Card>
  );
}

function MovsTab({ p, onChange }: { p: PD; onChange: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  async function syncDatajud() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const r = await api<{ fetched: number; inserted: number }>(
        `/processes/${p.id}/sync-datajud`,
        { method: "POST", orgSlug: activeOrgSlug },
      );
      setSyncMsg(`DataJud: ${r.inserted} novo(s) de ${r.fetched} andamento(s).`);
      onChange();
    } catch (e) {
      setSyncMsg((e as Error).message);
    } finally {
      setSyncing(false);
    }
  }

  async function add() {
    if (!title) return;
    await api(`/processes/${p.id}/movements`, {
      method: "POST",
      body: { title, description: description || null, date: date || undefined },
      orgSlug: activeOrgSlug,
    });
    setTitle("");
    setDescription("");
    setDate("");
    onChange();
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs text-gray-500">{syncMsg ?? "Movimentações do processo"}</span>
        <Button variant="ghost" onClick={syncDatajud} disabled={syncing} className="!px-2.5 !py-1 !text-xs">
          {syncing ? "Sincronizando…" : "Sincronizar DataJud"}
        </Button>
      </div>
      <ol className="mb-5 space-y-3">
        {p.movements.map((m) => {
          const open = openId === m.id;
          const hasDetail = !!(
            m.meta?.orgao ||
            (m.meta?.complementos && m.meta.complementos.length) ||
            m.meta?.codigo != null ||
            m.description
          );
          return (
            <li key={m.id} className="border-l-2 pl-3" style={{ borderColor: "var(--wl-primary)" }}>
              <button onClick={() => setOpenId(open ? null : m.id)} className="block w-full text-left">
                <div className="text-xs text-gray-400">
                  {new Date(m.date).toLocaleString("pt-BR")} · {m.source}
                </div>
                <div className="text-sm font-medium" style={{ color: "var(--wl-fg)" }}>
                  {m.title}{" "}
                  <span className="text-xs text-gray-400">{hasDetail ? (open ? "▾" : "▸") : ""}</span>
                </div>
                {m.description && !open && (
                  <div className="line-clamp-1 text-sm text-gray-600">{m.description}</div>
                )}
              </button>
              {open && (
                <div className="mt-1 rounded-lg p-2 text-xs" style={{ background: "var(--wl-bg)" }}>
                  {m.meta?.codigo != null && (
                    <div>
                      Código CNJ (TPU): <strong>{m.meta.codigo}</strong>
                    </div>
                  )}
                  {m.meta?.orgao && <div>Órgão julgador: {m.meta.orgao}</div>}
                  {m.meta?.complementos && m.meta.complementos.length > 0 && (
                    <div>Complementos: {m.meta.complementos.join("; ")}</div>
                  )}
                  {m.description && <div className="mt-1 text-gray-600">{m.description}</div>}
                  <div className="mt-1 text-gray-400">
                    Teor completo (texto da decisão) não vem do DataJud — virá da publicação/DJe.
                  </div>
                </div>
              )}
            </li>
          );
        })}
        {p.movements.length === 0 && (
          <EmptyState
            title="Sem movimentações"
            hint="Registre andamentos manualmente — a captura automática (DataJud/publicações) vem no módulo Prazos."
          />
        )}
      </ol>
      <div className="space-y-2">
        <div className="grid grid-cols-[1fr_13rem] gap-2">
          <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          <TextField label="Data" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <TextareaField label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} />
        <Button onClick={add}>Adicionar movimentação</Button>
      </div>
    </Card>
  );
}
