import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useBranding } from "../../context/BrandingContext";
import { Button } from "../../components/ui/primitives";
import { SelectField, TextField } from "../../components/ui/Field";
import { RichToolbar } from "../../components/RichToolbar";
import {
  extractVars,
  knownVars,
  mergeTemplate,
  renderBodyDocHtml,
  pdfHeaderTemplate,
  pdfFooterTemplate,
  letterheadHeaderHtml,
  letterheadFooterHtml,
  paginate,
  toBase64Utf8,
  base64ToBlob,
  stripTagWs,
} from "../../lib/docgen";
import type { Client, ProcessRow } from "../../lib/types";

const A4_W = 794;
const A4_H = 1123;
const CONTENT_W = A4_W - 152;
const CONTENT_H = 900;

const VAR_LABEL: Record<string, string> = {
  "cliente.nome": "Cliente — nome",
  "cliente.documento": "Cliente — CPF/CNPJ",
  "cliente.endereco": "Cliente — endereço",
  "cliente.email": "Cliente — e-mail",
  "cliente.telefone": "Cliente — telefone",
  "escritorio.nome": "Escritório — nome",
  "escritorio.oab": "Escritório — OAB",
  "escritorio.cnpj": "Escritório — CNPJ",
  "escritorio.endereco": "Escritório — endereço",
  "processo.numero": "Processo — nº CNJ",
  data: "Data",
  cidade: "Cidade (foro)",
  objeto: "Objeto do contrato",
  valor_honorarios: "Valor dos honorários",
  forma_pagamento: "Forma de pagamento",
  percentual_exito: "% de êxito",
  poderes_especiais: "Poderes especiais (texto)",
};

export function GenerateDialog({
  template,
  docEdit,
  onClose,
  onSaved,
}: {
  template?: { name: string; category: string; body: string };
  docEdit?: { id: string; name: string; category: string; body: string };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const editMode = !!docEdit;
  const { activeOrgSlug } = useAuth();
  const org = useBranding();
  const [clients, setClients] = useState<Client[]>([]);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [clientId, setClientId] = useState("");
  const [processId, setProcessId] = useState("");
  const [vars, setVars] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pages, setPages] = useState(1);
  const [mode, setMode] = useState<"editar" | "paginas">("editar");
  const [pageHtmls, setPageHtmls] = useState<string[]>([]);

  const editorRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const lastSeed = useRef<string>("");

  useEffect(() => {
    if (!activeOrgSlug || editMode) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcesses).catch(() => {});
  }, [activeOrgSlug, editMode]);

  const templateVars = useMemo(() => (editMode ? [] : extractVars(template!.body)), [template, editMode]);
  const client = clients.find((c) => c.id === clientId);
  const proc = processes.find((p) => p.id === processId);
  const clientProcs = processes.filter((p) => p.clientId === clientId);
  // Os dados do escritório (escritorio.*) vêm do Papel timbrado — cabeçalho e corpo juntos.
  // Não são campos por documento (evita divergir do cabeçalho).
  const editableVars = templateVars.filter((v) => !v.startsWith("escritorio."));

  useEffect(() => {
    if (editMode) return;
    const known = knownVars(client, proc, org);
    setVars((prev) => {
      const next = { ...prev };
      for (const v of templateVars) if (known[v] !== undefined && !next[v]) next[v] = known[v];
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, processId, clients, processes]);

  const merged = editMode ? docEdit!.body : mergeTemplate(template!.body, vars);
  const headerHtml = letterheadHeaderHtml(org);
  const footerHtml = letterheadFooterHtml(org);

  function measure() {
    const h = sheetRef.current?.scrollHeight ?? 0;
    setPages(Math.max(1, Math.ceil(h / A4_H)));
  }
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (el && merged !== lastSeed.current) {
      el.innerHTML = stripTagWs(merged);
      lastSeed.current = merged;
    }
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merged]);

  function currentBody() {
    return editorRef.current?.innerHTML ?? stripTagWs(merged);
  }
  function docName() {
    return editMode ? docEdit!.name : `${template!.name}${client ? ` - ${client.name}` : ""}`;
  }
  function goPreview() {
    setPageHtmls(paginate(currentBody(), CONTENT_W, CONTENT_H));
    setMode("paginas");
  }

  async function save() {
    setBusy(true);
    setSaved(null);
    try {
      if (editMode) {
        await api(`/documents/${docEdit!.id}`, {
          method: "PATCH",
          orgSlug: activeOrgSlug,
          body: { base64: toBase64Utf8(currentBody()) },
        });
      } else {
        await api("/documents", {
          method: "POST",
          orgSlug: activeOrgSlug,
          body: {
            name: docName(),
            category: template!.category,
            processId: processId || null,
            clientId: clientId || null,
            base64: toBase64Utf8(currentBody()),
            mimeType: "text/html",
            editable: true,
          },
        });
      }
      setSaved("Salvo no GED.");
      onSaved?.();
    } catch (e) {
      setSaved(`Erro: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf() {
    setBusy(true);
    setSaved(null);
    try {
      const r = await api<{ base64: string }>("/documents/render-pdf", {
        method: "POST",
        orgSlug: activeOrgSlug,
        body: {
          body: renderBodyDocHtml(currentBody()),
          header: pdfHeaderTemplate(org),
          footer: pdfFooterTemplate(org),
        },
      });
      const url = URL.createObjectURL(base64ToBlob(r.base64, "application/pdf"));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${docName()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setSaved(`Erro ao gerar PDF: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const tbBtn = "rounded px-2.5 py-1 text-xs font-medium";
  const pageGuide = `repeating-linear-gradient(to bottom, transparent 0, transparent ${A4_H - 1}px, rgba(220,38,38,.30) ${A4_H - 1}px, rgba(220,38,38,.30) ${A4_H}px)`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl" style={{ background: "var(--wl-bg)" }}>
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: "rgba(0,0,0,.1)" }}>
          <h2 className="text-base font-semibold" style={{ color: "var(--wl-fg)" }}>
            {editMode ? `Editar: ${docEdit!.name}` : `Gerar: ${template!.name}`}
          </h2>
          <button onClick={onClose} className="text-xl text-gray-400">
            ✕
          </button>
        </div>

        <div className={`grid flex-1 overflow-hidden ${editMode ? "grid-cols-1" : "grid-cols-[340px_1fr]"}`}>
          {!editMode && (
            <div className="space-y-3 overflow-y-auto border-r p-5" style={{ borderColor: "rgba(0,0,0,.08)" }}>
              <SelectField label="Cliente" value={clientId} onChange={(e) => { setClientId(e.target.value); setProcessId(""); }}>
                <option value="">— selecionar —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </SelectField>
              <SelectField label="Processo (opcional)" value={processId} onChange={(e) => setProcessId(e.target.value)} disabled={!clientId}>
                <option value="">— opcional —</option>
                {clientProcs.map((p) => (
                  <option key={p.id} value={p.id}>{p.cnjNumber ?? "sem nº"}</option>
                ))}
              </SelectField>
              <div className="pt-2 text-xs font-semibold text-gray-500">Campos do documento</div>
              {editableVars.map((v) => (
                <TextField key={v} label={VAR_LABEL[v] ?? v} value={vars[v] ?? ""} onChange={(e) => setVars((s) => ({ ...s, [v]: e.target.value }))} />
              ))}
              <p className="pt-2 text-[11px] text-gray-400">
                Os dados do escritório (nome, OAB, CNPJ, endereço) vêm do <strong>Papel timbrado</strong> e
                aparecem no cabeçalho e no corpo. Altere-os lá, uma vez. Mudar um campo aqui regenera o texto.
              </p>
            </div>
          )}

          <div className="flex flex-col overflow-hidden">
            <div className="flex items-center gap-2 border-b px-4 py-2" style={{ borderColor: "rgba(0,0,0,.08)" }}>
              <button onClick={() => setMode("editar")} className={tbBtn} style={{ background: mode === "editar" ? "var(--wl-primary)" : "transparent", color: mode === "editar" ? "#fff" : "var(--wl-fg)" }}>
                Editar
              </button>
              <button onClick={goPreview} className={tbBtn} style={{ background: mode === "paginas" ? "var(--wl-primary)" : "transparent", color: mode === "paginas" ? "#fff" : "var(--wl-fg)" }}>
                Ver páginas
              </button>
              {mode === "editar" && (
                <>
                  <span className="mx-1 h-4 w-px" style={{ background: "rgba(0,0,0,.15)" }} />
                  <RichToolbar editorRef={editorRef} onAfter={measure} />
                </>
              )}
              <span className="ml-auto text-xs text-gray-500">
                {mode === "paginas" ? pageHtmls.length : pages} página(s)
              </span>
            </div>

            <div className="flex-1 overflow-auto p-6" style={{ background: "#e9eaec" }}>
              <div style={{ display: mode === "editar" ? "block" : "none" }}>
                <div ref={sheetRef} style={{ width: A4_W, minHeight: A4_H, margin: "0 auto", background: "#fff", boxShadow: "0 2px 16px rgba(0,0,0,.18)", display: "flex", flexDirection: "column", padding: "48px 76px 36px", fontFamily: '"Times New Roman", Georgia, serif', fontSize: "12pt", color: "#111", backgroundImage: pageGuide }}>
                  <div dangerouslySetInnerHTML={{ __html: headerHtml }} />
                  <div style={{ height: 18 }} />
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={measure}
                    style={{ flex: 1, outline: "none", lineHeight: 1.6, minHeight: 200, whiteSpace: "pre-wrap" }}
                  />
                  <div style={{ height: 16 }} />
                  <div dangerouslySetInnerHTML={{ __html: footerHtml }} />
                </div>
                <p className="mt-3 text-center text-[11px] text-gray-500">
                  Linha vermelha = quebra de página (aproximada). "Ver páginas" e o PDF mostram a paginação exata.
                </p>
              </div>

              {mode === "paginas" && (
                <div>
                  {pageHtmls.map((html, i) => (
                    <div key={i} style={{ width: A4_W, height: A4_H, margin: "0 auto 24px", background: "#fff", boxShadow: "0 2px 16px rgba(0,0,0,.18)", display: "flex", flexDirection: "column", padding: "48px 76px 36px", overflow: "hidden", fontFamily: '"Times New Roman", Georgia, serif', fontSize: "12pt", color: "#111" }}>
                      <div dangerouslySetInnerHTML={{ __html: headerHtml }} />
                      <div style={{ height: 16 }} />
                      <div style={{ flex: 1, overflow: "hidden", whiteSpace: "pre-wrap" }} dangerouslySetInnerHTML={{ __html: html }} />
                      <div style={{ height: 12 }} />
                      <div dangerouslySetInnerHTML={{ __html: footerHtml }} />
                      <div className="mt-1 text-right text-[9px] text-gray-400">Página {i + 1} de {pageHtmls.length}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t px-5 py-3" style={{ borderColor: "rgba(0,0,0,.1)" }}>
          {saved && <span className="mr-auto text-xs" style={{ color: "var(--wl-primary)" }}>{saved}</span>}
          <Button variant="ghost" onClick={downloadPdf} disabled={busy}>
            {busy ? "…" : "Baixar PDF"}
          </Button>
          <Button onClick={save} disabled={busy || (!editMode && !clientId)}>
            {editMode ? "Salvar alterações" : "Salvar no GED"}
          </Button>
        </div>
      </div>
    </div>
  );
}
