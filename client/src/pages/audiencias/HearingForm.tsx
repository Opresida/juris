import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField, TextareaField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { ClientProcessPicker } from "../../components/ClientProcessPicker";
import type { Hearing, Member } from "../../lib/types";

const TYPE_OPTIONS: [string, string][] = [
  ["conciliacao", "Conciliação"],
  ["instrucao", "Instrução"],
  ["una", "Una"],
  ["julgamento", "Julgamento"],
  ["custodia", "Custódia"],
  ["justificacao", "Justificação"],
  ["outra", "Outra"],
];

function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function HearingForm({
  members,
  initial,
  onSaved,
}: {
  members: Member[];
  initial?: Hearing;
  onSaved: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const editing = !!initial;
  const [f, setF] = useState<Record<string, string>>({
    processId: initial?.processId ?? "",
    responsibleUserId: initial?.responsibleUserId ?? "",
    type: initial?.type ?? "conciliacao",
    mode: initial?.mode ?? "presencial",
    scheduledAt: toLocalInput(initial?.scheduledAt),
    location: initial?.location ?? "",
    status: initial?.status ?? "agendada",
    outcome: initial?.outcome ?? "",
  });
  const [attended, setAttended] = useState<boolean>(initial?.attended ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        processId: f.processId || null,
        responsibleUserId: f.responsibleUserId || null,
        type: f.type,
        mode: f.mode,
        scheduledAt: new Date(f.scheduledAt).toISOString(),
        location: f.location || null,
      };
      if (editing) {
        body.status = f.status;
        body.outcome = f.outcome || null;
        body.attended = attended;
        await api(`/hearings/${initial!.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      } else {
        await api("/hearings", { method: "POST", body, orgSlug: activeOrgSlug });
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
      <ClientProcessPicker value={f.processId} onChange={(pid) => set("processId", pid)} label="Processo" optional />
      <SelectField label="Responsável (designado)" value={f.responsibleUserId} onChange={(e) => set("responsibleUserId", e.target.value)}>
        <option value="">— designar —</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
      </SelectField>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Tipo" value={f.type} onChange={(e) => set("type", e.target.value)}>
          {TYPE_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <SelectField label="Modalidade" value={f.mode} onChange={(e) => set("mode", e.target.value)}>
          <option value="presencial">Presencial</option>
          <option value="virtual">Virtual</option>
          <option value="hibrida">Híbrida</option>
        </SelectField>
      </div>
      <TextField label="Data e hora" type="datetime-local" value={f.scheduledAt} onChange={(e) => set("scheduledAt", e.target.value)} />
      <TextField label="Local / link" value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Fórum, sala, ou link da videoconferência" />
      {editing && (
        <>
          <div className="grid grid-cols-2 items-center gap-3">
            <SelectField label="Status" value={f.status} onChange={(e) => set("status", e.target.value)}>
              <option value="agendada">Agendada</option>
              <option value="realizada">Realizada</option>
              <option value="adiada">Adiada</option>
              <option value="cancelada">Cancelada</option>
            </SelectField>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={attended} onChange={(e) => setAttended(e.target.checked)} /> Compareceu
            </label>
          </div>
          <TextareaField label="Resultado / observações" value={f.outcome} onChange={(e) => set("outcome", e.target.value)} />
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !f.scheduledAt} className="w-full">
        {saving ? "Salvando…" : editing ? "Salvar" : "Agendar audiência"}
      </Button>
    </div>
  );
}
