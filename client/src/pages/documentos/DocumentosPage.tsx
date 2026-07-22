import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBranding } from "../../context/BrandingContext";
import { useConfirm } from "../../context/ConfirmContext";
import { api } from "../../lib/api";
import { PageHeader, Button, Card, Badge } from "../../components/ui/primitives";
import { Tabs } from "../../components/ui/Tabs";
import { TextField, SelectField } from "../../components/ui/Field";
import { Drawer } from "../../components/ui/Drawer";
import { DocumentList } from "./DocumentList";
import { TemplateForm } from "./TemplateForm";
import { LetterheadForm } from "./LetterheadForm";
import { GenerateDialog } from "./GenerateDialog";
import { CATEGORY_OPTIONS } from "./DocumentUploadForm";
import { DEFAULT_TEMPLATES } from "../../lib/docgen";
import type { DocTemplate } from "../../lib/types";

const CAT_LABEL = Object.fromEntries(CATEGORY_OPTIONS);

export default function DocumentosPage() {
  const { activeOrgSlug } = useAuth();
  const org = useBranding();
  const confirm = useConfirm();
  const [tab, setTab] = useState("arquivos");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [editT, setEditT] = useState<DocTemplate | null>(null);
  const [newT, setNewT] = useState(false);
  const [editLh, setEditLh] = useState(false);
  const [gen, setGen] = useState<{ name: string; category: string; body: string } | null>(null);
  const seededRef = useRef(false);

  async function loadTemplates() {
    if (!activeOrgSlug) return;
    let list = await api<DocTemplate[]>("/templates", { orgSlug: activeOrgSlug }).catch(() => [] as DocTemplate[]);
    // Semeia os 2 modelos padrão na primeira vez (viram editáveis do escritório).
    if (list.length === 0 && !seededRef.current) {
      seededRef.current = true;
      for (const t of DEFAULT_TEMPLATES) {
        await api("/templates", {
          method: "POST",
          orgSlug: activeOrgSlug,
          body: { name: t.name, category: t.category, body: t.body },
        }).catch(() => {});
      }
      list = await api<DocTemplate[]>("/templates", { orgSlug: activeOrgSlug }).catch(() => [] as DocTemplate[]);
    }
    setTemplates(list);
  }
  useEffect(() => {
    loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrgSlug]);

  async function delTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!(await confirm({ message: `Excluir o modelo "${t?.name ?? ""}"?` }))) return;
    await api(`/templates/${id}`, { method: "DELETE", orgSlug: activeOrgSlug });
    loadTemplates();
  }

  return (
    <>
      <PageHeader
        title="Documentos"
        subtitle="GED, modelos e geração no papel timbrado"
        action={
          tab === "modelos" ? (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditLh(true)}>
                Papel timbrado
              </Button>
              <Button onClick={() => setNewT(true)}>Novo modelo</Button>
            </div>
          ) : undefined
        }
      />
      <Tabs
        tabs={[
          { key: "arquivos", label: "Arquivos" },
          { key: "modelos", label: "Modelos & Geração" },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="mt-4">
        {tab === "arquivos" && (
          <>
            <div className="mb-4 flex gap-3">
              <div className="flex-1">
                <TextField placeholder="Buscar por nome…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="w-full sm:w-52">
                <SelectField value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Todas as categorias</option>
                  {CATEGORY_OPTIONS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>
            <DocumentList q={q} category={category} />
          </>
        )}

        {tab === "modelos" && (
          <Card>
            <h3 className="mb-3 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
              Modelos do escritório
            </h3>
            <div className="space-y-2">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg px-3 py-2"
                  style={{ background: "var(--wl-card)" }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{t.name}</span>
                    <Badge>{CAT_LABEL[t.category] ?? t.category}</Badge>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setGen(t)} className="text-xs" style={{ color: "var(--wl-primary)" }}>
                      gerar
                    </button>
                    <button onClick={() => setEditT(t)} className="text-xs text-gray-500">
                      editar
                    </button>
                    <button onClick={() => delTemplate(t.id)} className="text-xs text-red-500">
                      excluir
                    </button>
                  </div>
                </div>
              ))}
              {templates.length === 0 && <p className="text-xs text-gray-400">Carregando modelos…</p>}
            </div>
          </Card>
        )}
      </div>

      <Drawer open={newT} onClose={() => setNewT(false)} title="Novo modelo">
        <TemplateForm
          onSaved={() => {
            setNewT(false);
            loadTemplates();
          }}
        />
      </Drawer>
      <Drawer open={editT !== null} onClose={() => setEditT(null)} title="Editar modelo">
        {editT && (
          <TemplateForm
            initial={editT}
            onSaved={() => {
              setEditT(null);
              loadTemplates();
            }}
          />
        )}
      </Drawer>
      <Drawer open={editLh} onClose={() => setEditLh(false)} title="Papel timbrado">
        <LetterheadForm
          initial={org.letterhead}
          onSaved={() => {
            setEditLh(false);
            window.location.reload();
          }}
        />
      </Drawer>
      {gen && <GenerateDialog template={gen} onClose={() => setGen(null)} />}
    </>
  );
}
