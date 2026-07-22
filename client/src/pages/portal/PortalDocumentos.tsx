import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, Badge, EmptyState } from "../../components/ui/primitives";
import { base64ToBlob } from "../../lib/docgen";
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

export default function PortalDocumentos() {
  const { activeOrgSlug } = useAuth();
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  function load() {
    if (!activeOrgSlug) return;
    api<DocumentMeta[]>("/portal/documents", { orgSlug: activeOrgSlug }).then(setDocs).catch(() => {});
  }
  useEffect(load, [activeOrgSlug]);

  async function openSign(d: DocumentMeta) {
    setBusy(d.id);
    setMsg(null);
    try {
      const r = await api<{ token: string }>(`/portal/documents/${d.id}/sign-link`, { orgSlug: activeOrgSlug });
      window.open(`/assinar/${r.token}`, "_blank");
    } catch {
      setMsg("Este documento ainda não foi disponibilizado para assinatura pelo escritório.");
    } finally {
      setBusy(null);
    }
  }

  async function download(d: DocumentMeta) {
    setBusy(d.id);
    try {
      const c = await api<{ name: string; mimeType: string; base64: string }>(`/portal/documents/${d.id}/content`, {
        orgSlug: activeOrgSlug,
      });
      const url = URL.createObjectURL(base64ToBlob(c.base64, c.mimeType || "application/octet-stream"));
      const a = document.createElement("a");
      a.href = url;
      a.download = c.name;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
        Documentos
      </h1>
      {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
      {docs.length === 0 ? (
        <EmptyState title="Nenhum documento" hint="Os documentos emitidos no seu nome aparecerão aqui." />
      ) : (
        <div className="space-y-3">
          {docs.map((d) => (
            <Card key={d.id}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium" style={{ color: "var(--wl-fg)" }}>
                    {d.name}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge>{CAT_LABEL[d.category] ?? d.category}</Badge>
                    {d.signatureStatus === "assinado" && <Badge tone="success">assinado</Badge>}
                    {d.signatureStatus === "pendente" && <Badge tone="warning">aguardando sua assinatura</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-3">
                  {d.editable ? (
                    <button
                      onClick={() => openSign(d)}
                      disabled={busy === d.id}
                      className="text-sm font-medium"
                      style={{ color: "var(--wl-primary)" }}
                    >
                      {busy === d.id ? "…" : d.signatureStatus === "pendente" ? "Assinar" : "Ver documento"}
                    </button>
                  ) : (
                    <button onClick={() => download(d)} disabled={busy === d.id} className="text-sm text-gray-600">
                      {busy === d.id ? "…" : "Baixar"}
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
