import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, TextareaField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { ClientProcessPicker } from "../../components/ClientProcessPicker";

export function PublicationForm({ onSaved }: { onSaved: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [date, setDate] = useState("");
  const [oab, setOab] = useState("");
  const [processId, setProcessId] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api("/publications", {
        method: "POST",
        orgSlug: activeOrgSlug,
        body: { date, oabMonitored: oab || null, processId: processId || null, content },
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="OAB monitorada" value={oab} onChange={(e) => setOab(e.target.value)} placeholder="OAB/AM 12.345" />
      </div>
      <ClientProcessPicker value={processId} onChange={setProcessId} label="Processo (opcional)" optional />
      <TextareaField label="Conteúdo da publicação" rows={5} value={content} onChange={(e) => setContent(e.target.value)} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !date || !content} className="w-full">
        {saving ? "Salvando…" : "Salvar publicação"}
      </Button>
    </div>
  );
}
