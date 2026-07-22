import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useBranding } from "../../context/BrandingContext";
import { useConfirm } from "../../context/ConfirmContext";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Badge, Button, EmptyState } from "../../components/ui/primitives";
import { Drawer } from "../../components/ui/Drawer";
import { DocumentUploadForm } from "./DocumentUploadForm";
import { GenerateDialog } from "./GenerateDialog";
import { renderBodyDocHtml, pdfHeaderTemplate, pdfFooterTemplate, base64ToBlob } from "../../lib/docgen";
import type { DocumentMeta } from "../../lib/types";

const CAT_LABEL: Record<string, string> = {
  peticao: "Petição",
  contrato: "Contrato",
  procuracao: "Procuração",
  doc_pessoal: "Doc. pessoal",
  decisao: "Decisão",
  comprovante: "Comprovante",
  parecer: "Parecer",
  outro: "Outro",
};

function fmtSize(b?: number | null) {
  if (b == null) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}
function decodeUtf8(base64: string) {
  return decodeURIComponent(escape(atob(base64)));
}
function triggerDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function DocumentList({
  processId,
  clientId,
  category,
  q,
  showUpload = true,
}: {
  processId?: string;
  clientId?: string;
  category?: string;
  q?: string;
  showUpload?: boolean;
}) {
  const { activeOrgSlug } = useAuth();
  const org = useBranding();
  const confirm = useConfirm();
  const [rows, setRows] = useState<DocumentMeta[]>([]);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editDoc, setEditDoc] = useState<{ id: string; name: string; category: string; body: string } | null>(null);
  const [signDoc, setSignDoc] = useState<{ doc: DocumentMeta; link: string } | null>(null);
  const [sendMsg, setSendMsg] = useState<string | null>(null);

  function load() {
    if (!activeOrgSlug) return;
    const params = new URLSearchParams();
    if (processId) params.set("processId", processId);
    if (clientId) params.set("clientId", clientId);
    if (category) params.set("category", category);
    if (q) params.set("q", q);
    const qs = params.toString();
    api<DocumentMeta[]>(`/documents${qs ? `?${qs}` : ""}`, { orgSlug: activeOrgSlug })
      .then(setRows)
      .catch(() => {});
  }
  useEffect(load, [activeOrgSlug, processId, clientId, category, q]);

  async function fetchContent(id: string) {
    return api<{ name: string; mimeType: string; base64: string }>(`/documents/${id}/content`, { orgSlug: activeOrgSlug });
  }
  async function toPdfBlob(d: DocumentMeta) {
    const c = await fetchContent(d.id);
    const r = await api<{ base64: string }>("/documents/render-pdf", {
      method: "POST",
      orgSlug: activeOrgSlug,
      body: { body: renderBodyDocHtml(decodeUtf8(c.base64)), header: pdfHeaderTemplate(org), footer: pdfFooterTemplate(org) },
    });
    return base64ToBlob(r.base64, "application/pdf");
  }

  async function view(d: DocumentMeta) {
    setBusyId(d.id);
    try {
      if (d.editable) window.open(URL.createObjectURL(await toPdfBlob(d)), "_blank");
      else {
        const c = await fetchContent(d.id);
        window.open(URL.createObjectURL(base64ToBlob(c.base64, c.mimeType || "")), "_blank");
      }
    } finally {
      setBusyId(null);
    }
  }
  async function download(d: DocumentMeta) {
    setBusyId(d.id);
    try {
      if (d.editable) triggerDownload(await toPdfBlob(d), `${d.name}.pdf`);
      else {
        const c = await fetchContent(d.id);
        triggerDownload(base64ToBlob(c.base64, c.mimeType || ""), c.name);
      }
    } finally {
      setBusyId(null);
    }
  }
  async function edit(d: DocumentMeta) {
    const c = await fetchContent(d.id);
    setEditDoc({ id: d.id, name: d.name, category: d.category, body: decodeUtf8(c.base64) });
  }
  async function remove(d: DocumentMeta) {
    if (!(await confirm({ message: `Excluir "${d.name}"? Esta ação não pode ser desfeita.` }))) return;
    await api(`/documents/${d.id}`, { method: "DELETE", orgSlug: activeOrgSlug });
    load();
  }
  async function requestSign(d: DocumentMeta) {
    setBusyId(d.id);
    try {
      const r = await api<{ token: string }>(`/documents/${d.id}/request-signature`, { method: "POST", orgSlug: activeOrgSlug });
      const link = `${window.location.origin}/assinar/${r.token}`;
      setSignDoc({ doc: d, link });
      setSendMsg(null);
      load();
    } finally {
      setBusyId(null);
    }
  }
  async function sendEmail() {
    if (!signDoc) return;
    const token = signDoc.link.split("/assinar/")[1];
    try {
      const r = await api<{ sent: boolean; to?: string }>(`/documents/${signDoc.doc.id}/send-signature-email`, {
        method: "POST",
        orgSlug: activeOrgSlug,
        body: { token, link: signDoc.link },
      });
      setSendMsg(r.sent ? `E-mail enviado a ${r.to}` : "E-mail não enviado (provider desativado no dev).");
    } catch (e) {
      setSendMsg((e as Error).message);
    }
  }
  function sendWhatsapp() {
    if (!signDoc) return;
    const text = `Olá! Segue o documento "${signDoc.doc.name}" para sua assinatura eletrônica: ${signDoc.link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  const cols: Column<DocumentMeta>[] = [
    { header: "Nome", cell: (d) => <span className="font-medium">{d.name}</span> },
    { header: "Categoria", cell: (d) => <Badge>{CAT_LABEL[d.category] ?? d.category}</Badge> },
    {
      header: "Assinatura",
      cell: (d) => {
        if (!d.editable) return <span className="text-gray-400">—</span>;
        if (d.signatureStatus === "assinado")
          return <Badge tone="success">assinado{d.signerName ? ` · ${d.signerName}` : ""}</Badge>;
        if (d.signatureStatus === "pendente")
          return (
            <div className="flex items-center gap-2">
              <Badge tone="warning">aguardando</Badge>
              <button onClick={() => requestSign(d)} className="text-xs text-gray-500">
                reenviar
              </button>
            </div>
          );
        return (
          <button onClick={() => requestSign(d)} disabled={busyId === d.id} className="text-xs" style={{ color: "var(--wl-primary)" }}>
            {busyId === d.id ? "…" : "solicitar assinatura"}
          </button>
        );
      },
    },
    {
      header: "",
      cell: (d) => (
        <div className="flex gap-2">
          <button onClick={() => view(d)} disabled={busyId === d.id} className="text-xs" style={{ color: "var(--wl-primary)" }}>
            {busyId === d.id ? "…" : "ver"}
          </button>
          <button onClick={() => download(d)} disabled={busyId === d.id} className="text-xs text-gray-500">
            baixar PDF
          </button>
          {d.editable && (
            <button onClick={() => edit(d)} className="text-xs text-gray-500">
              editar
            </button>
          )}
          <button onClick={() => remove(d)} className="text-xs text-red-500">
            excluir
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {showUpload && (
        <div className="mb-3 flex justify-end">
          <Button onClick={() => setOpen(true)}>Enviar documento</Button>
        </div>
      )}
      <DataTable columns={cols} rows={rows} empty={<EmptyState title="Nenhum documento" hint="Gere um documento a partir de um modelo ou envie um arquivo." />} />

      <Drawer open={open} onClose={() => setOpen(false)} title="Enviar documento">
        <DocumentUploadForm defaultProcessId={processId} onSaved={() => { setOpen(false); load(); }} />
      </Drawer>

      {editDoc && (
        <GenerateDialog docEdit={editDoc} onClose={() => setEditDoc(null)} onSaved={() => { setEditDoc(null); load(); }} />
      )}

      {signDoc && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSignDoc(null)} />
          <div className="relative w-full max-w-md rounded-2xl p-6 shadow-2xl" style={{ background: "var(--wl-bg)" }}>
            <h3 className="text-base font-semibold" style={{ color: "var(--wl-fg)" }}>Enviar para assinatura</h3>
            <p className="mt-1 text-sm text-gray-500">{signDoc.doc.name}</p>
            <div className="mt-4 flex gap-2">
              <input readOnly value={signDoc.link} className="flex-1 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: "rgba(0,0,0,.15)" }} />
              <Button variant="ghost" onClick={() => navigator.clipboard?.writeText(signDoc.link)}>Copiar</Button>
            </div>
            <div className="mt-4 flex gap-2">
              <Button onClick={sendEmail} className="flex-1">Enviar por E-mail</Button>
              <Button variant="ghost" onClick={sendWhatsapp} className="flex-1">WhatsApp</Button>
            </div>
            {sendMsg && <p className="mt-3 text-xs" style={{ color: "var(--wl-primary)" }}>{sendMsg}</p>}
            <div className="mt-4 text-right">
              <button onClick={() => setSignDoc(null)} className="text-xs text-gray-500">fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
