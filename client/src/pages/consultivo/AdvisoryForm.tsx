import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField, TextareaField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { centsToStr, toCents, todayISO } from "../../lib/money";
import type { Client, Member, AdvisoryMatter } from "../../lib/types";

const TYPE_OPTIONS: [string, string][] = [
  ["parecer", "Parecer"],
  ["consulta", "Consulta"],
  ["contrato", "Contrato"],
  ["due_diligence", "Due diligence"],
  ["compliance", "Compliance"],
  ["outro", "Outro"],
];

export function AdvisoryForm({
  clients,
  members,
  initial,
  onSaved,
  onDelete,
}: {
  clients: Client[];
  members: Member[];
  initial?: AdvisoryMatter;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const editing = !!initial;
  const [f, setF] = useState<Record<string, string>>({
    title: initial?.title ?? "",
    type: initial?.type ?? "consulta",
    area: initial?.area ?? "",
    clientId: initial?.clientId ?? "",
    responsibleUserId: initial?.responsibleUserId ?? "",
    priority: initial?.priority ?? "normal",
    dueDate: initial?.dueDate ?? "",
    status: initial?.status ?? "em_analise",
    deliveredAt: initial?.deliveredAt ?? "",
    description: initial?.description ?? "",
    value: centsToStr(initial?.valueCents),
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    if (!f.title.trim()) return setError("Informe o título/assunto.");
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        title: f.title.trim(),
        type: f.type,
        area: f.area || null,
        clientId: f.clientId || null,
        responsibleUserId: f.responsibleUserId || null,
        priority: f.priority,
        dueDate: f.dueDate || null,
        description: f.description || null,
        valueCents: toCents(f.value),
      };
      if (editing) {
        body.status = f.status;
        body.deliveredAt = f.status === "entregue" ? f.deliveredAt || todayISO() : f.deliveredAt || null;
        await api(`/advisory/${initial!.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      } else {
        await api("/advisory", { method: "POST", body, orgSlug: activeOrgSlug });
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <TextField
        label="Título / assunto"
        value={f.title}
        onChange={(e) => set("title", e.target.value)}
        placeholder="Ex.: Parecer sobre reforma tributária — Cliente X"
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Tipo" value={f.type} onChange={(e) => set("type", e.target.value)}>
          {TYPE_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <TextField label="Área" value={f.area} onChange={(e) => set("area", e.target.value)} placeholder="Tributário, societário…" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Cliente" value={f.clientId} onChange={(e) => set("clientId", e.target.value)}>
          <option value="">— opcional —</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Responsável" value={f.responsibleUserId} onChange={(e) => set("responsibleUserId", e.target.value)}>
          <option value="">— designar —</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Prioridade" value={f.priority} onChange={(e) => set("priority", e.target.value)}>
          <option value="normal">Normal</option>
          <option value="alta">Alta</option>
          <option value="urgente">Urgente</option>
        </SelectField>
        <TextField label="Prazo de entrega" type="date" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
      </div>
      <TextField label="Honorários (R$)" value={f.value} onChange={(e) => set("value", e.target.value)} placeholder="opcional — 3000,00" inputMode="decimal" />
      <TextareaField label="Escopo / descrição" value={f.description} onChange={(e) => set("description", e.target.value)} rows={4} />
      {editing && (
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Status" value={f.status} onChange={(e) => set("status", e.target.value)}>
            <option value="em_analise">Em análise</option>
            <option value="em_elaboracao">Em elaboração</option>
            <option value="em_revisao">Em revisão</option>
            <option value="entregue">Entregue</option>
            <option value="arquivado">Arquivado</option>
          </SelectField>
          <TextField label="Entregue em" type="date" value={f.deliveredAt} onChange={(e) => set("deliveredAt", e.target.value)} />
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving} className="w-full">
        {saving ? "Salvando…" : editing ? "Salvar" : "Abrir matéria"}
      </Button>
      {editing && onDelete && (
        <button onClick={onDelete} className="w-full text-center text-xs text-red-500">
          Excluir matéria
        </button>
      )}
    </div>
  );
}
