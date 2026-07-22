import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField, TextareaField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { ClientProcessPicker } from "../../components/ClientProcessPicker";
import type { Member } from "../../lib/types";

export function DeadlineForm({
  members,
  initial,
  onSaved,
}: {
  members: Member[];
  initial?: { processId?: string | null; publicationId?: string; startDate?: string };
  onSaved: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const [f, setF] = useState<Record<string, string>>({
    title: "",
    description: "",
    processId: initial?.processId ?? "",
    responsibleUserId: "",
    startDate: initial?.startDate ?? "",
    businessDays: "15",
    dueDate: "",
    priority: "normal",
  });
  const [fatal, setFatal] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (f.startDate && f.businessDays) {
      api<{ dueDate: string }>(`/deadlines/preview?start=${f.startDate}&days=${f.businessDays}`, {
        orgSlug: activeOrgSlug,
      })
        .then((r) => setPreview(r.dueDate))
        .catch(() => setPreview(null));
    } else {
      setPreview(null);
    }
  }, [f.startDate, f.businessDays, activeOrgSlug]);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = {
        title: f.title,
        description: f.description || null,
        processId: f.processId || null,
        publicationId: initial?.publicationId ?? null,
        responsibleUserId: f.responsibleUserId || null,
        startDate: f.startDate || null,
        businessDays: f.businessDays ? parseInt(f.businessDays, 10) : null,
        dueDate: f.dueDate || null,
        fatal,
        priority: f.priority,
      };
      await api("/deadlines", { method: "POST", body, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <TextField label="Título do prazo" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex.: Contestação" />
      <ClientProcessPicker value={f.processId} onChange={(pid) => set("processId", pid)} label="Processo" optional />
      <SelectField label="Responsável" value={f.responsibleUserId} onChange={(e) => set("responsibleUserId", e.target.value)}>
        <option value="">— selecionar —</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
      </SelectField>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início (intimação)" type="date" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} />
        <TextField label="Prazo (dias úteis)" type="number" value={f.businessDays} onChange={(e) => set("businessDays", e.target.value)} />
      </div>
      {preview && (
        <p className="text-xs" style={{ color: "var(--wl-primary)" }}>
          Data fatal calculada: <strong>{new Date(preview + "T00:00:00").toLocaleDateString("pt-BR")}</strong> — em
          dias úteis, com feriados forenses e recesso (art. 220 CPC).
        </p>
      )}
      <TextField label="Ou data fatal manual" type="date" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
      <div className="grid grid-cols-2 items-center gap-3">
        <SelectField label="Prioridade" value={f.priority} onChange={(e) => set("priority", e.target.value)}>
          <option value="normal">Normal</option>
          <option value="alta">Alta</option>
          <option value="urgente">Urgente</option>
        </SelectField>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={fatal} onChange={(e) => setFatal(e.target.checked)} /> Prazo fatal
        </label>
      </div>
      <TextareaField label="Descrição" value={f.description} onChange={(e) => set("description", e.target.value)} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !f.title} className="w-full">
        {saving ? "Salvando…" : "Salvar prazo"}
      </Button>
    </div>
  );
}
