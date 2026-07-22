import { useState, type ChangeEvent } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { ClientProcessPicker } from "../../components/ClientProcessPicker";

export const CATEGORY_OPTIONS: [string, string][] = [
  ["peticao", "Petição"],
  ["contrato", "Contrato"],
  ["procuracao", "Procuração"],
  ["doc_pessoal", "Doc. pessoal"],
  ["decisao", "Decisão"],
  ["comprovante", "Comprovante"],
  ["parecer", "Parecer"],
  ["outro", "Outro"],
];

export function DocumentUploadForm({
  defaultProcessId,
  onSaved,
}: {
  defaultProcessId?: string;
  onSaved: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("outro");
  const [tags, setTags] = useState("");
  const [processId, setProcessId] = useState(defaultProcessId ?? "");
  const [base64, setBase64] = useState("");
  const [mime, setMime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!name) setName(file.name);
    setMime(file.type);
    const reader = new FileReader();
    reader.onload = () => setBase64((reader.result as string).split(",")[1] ?? "");
    reader.readAsDataURL(file);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api("/documents", {
        method: "POST",
        orgSlug: activeOrgSlug,
        body: {
          name,
          category,
          tags: tags ? tags.split(",").map((t) => t.trim()).filter(Boolean) : undefined,
          processId: processId || null,
          base64,
          mimeType: mime || null,
        },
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
      <input type="file" onChange={onFile} className="w-full text-sm" />
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORY_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <TextField label="Tags (vírgula)" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="urgente, inicial" />
      </div>
      {!defaultProcessId && (
        <ClientProcessPicker value={processId} onChange={setProcessId} label="Processo (opcional)" optional />
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !base64 || !name} className="w-full">
        {saving ? "Enviando…" : "Enviar documento"}
      </Button>
    </div>
  );
}
