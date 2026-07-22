import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { RichToolbar } from "../../components/RichToolbar";
import { CATEGORY_OPTIONS } from "./DocumentUploadForm";
import { stripTagWs } from "../../lib/docgen";
import type { DocTemplate } from "../../lib/types";

export function TemplateForm({ initial, onSaved }: { initial?: DocTemplate; onSaved: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "outro");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const seeded = useRef(false);

  useLayoutEffect(() => {
    if (editorRef.current && !seeded.current) {
      editorRef.current.innerHTML = stripTagWs(initial?.body ?? "<p></p>");
      seeded.current = true;
    }
  }, [initial]);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = { name, category, body: editorRef.current?.innerHTML ?? "" };
      if (initial) await api(`/templates/${initial.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      else await api("/templates", { method: "POST", body, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <TextField label="Nome do modelo" value={name} onChange={(e) => setName(e.target.value)} />
      <SelectField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
        {CATEGORY_OPTIONS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </SelectField>
      <div>
        <div className="mb-2">
          <RichToolbar editorRef={editorRef} />
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          className="rounded-lg border p-4"
          style={{
            borderColor: "rgba(0,0,0,.15)",
            minHeight: 320,
            outline: "none",
            whiteSpace: "pre-wrap",
            fontFamily: '"Times New Roman", Georgia, serif',
            fontSize: "13px",
            lineHeight: 1.6,
            background: "#fff",
            color: "#111",
          }}
        />
      </div>
      <p className="text-[11px] text-gray-500">
        {
          "Use {{campos}}: {{cliente.nome}}, {{cliente.documento}}, {{cliente.endereco}}, {{escritorio.nome}}, {{escritorio.oab}}, {{escritorio.endereco}}, {{processo.numero}}, {{data}} são preenchidos na geração; outros ({{objeto}}, {{valor_honorarios}}…) viram campos manuais."
        }
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !name} className="w-full">
        {saving ? "Salvando…" : "Salvar modelo"}
      </Button>
    </div>
  );
}
