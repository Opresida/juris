import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useBranding } from "../../context/BrandingContext";
import { PageHeader, Card, Button, Badge } from "../../components/ui/primitives";
import { Drawer } from "../../components/ui/Drawer";
import { TextField } from "../../components/ui/Field";
import { ClientForm } from "./ClientForm";
import { DocumentList } from "../documentos/DocumentList";
import { clientDossierHtml, pdfHeaderTemplate, pdfFooterTemplate, base64ToBlob } from "../../lib/docgen";
import type { Client, ProcessRow, ProcessDetail, DocumentMeta } from "../../lib/types";

function Row({ k, v }: { k: string; v?: string | null }) {
  return (
    <div className="flex justify-between">
      <dt className="text-gray-500">{k}</dt>
      <dd style={{ color: "var(--wl-fg)" }}>{v || "—"}</dd>
    </div>
  );
}

export default function ClientDetail() {
  const { id } = useParams();
  const { activeOrgSlug } = useAuth();
  const org = useBranding();
  const nav = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [procs, setProcs] = useState<ProcessRow[]>([]);
  const [edit, setEdit] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalEmail, setPortalEmail] = useState("");
  const [portalBusy, setPortalBusy] = useState(false);
  const [portalErr, setPortalErr] = useState<string | null>(null);
  const [portalResult, setPortalResult] = useState<{ email: string; tempPassword: string | null; alreadyHadLogin: boolean } | null>(null);

  function load() {
    if (!activeOrgSlug || !id) return;
    api<Client>(`/clients/${id}`, { orgSlug: activeOrgSlug }).then(setClient).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug })
      .then((all) => setProcs(all.filter((p) => p.clientId === id)))
      .catch(() => {});
  }
  useEffect(load, [activeOrgSlug, id]);

  async function generateDossier() {
    if (!client || !activeOrgSlug) return;
    setPdfBusy(true);
    try {
      const details = await Promise.all(
        procs.map((p) => api<ProcessDetail>(`/processes/${p.id}`, { orgSlug: activeOrgSlug })),
      );
      const docs = await api<DocumentMeta[]>(`/documents?clientId=${client.id}`, { orgSlug: activeOrgSlug });
      const now = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      const html = clientDossierHtml(client, details, docs, org, now);
      const r = await api<{ base64: string }>("/documents/render-pdf", {
        method: "POST",
        orgSlug: activeOrgSlug,
        body: { body: html, header: pdfHeaderTemplate(org), footer: pdfFooterTemplate(org) },
      });
      const url = URL.createObjectURL(base64ToBlob(r.base64, "application/pdf"));
      const a = document.createElement("a");
      a.href = url;
      a.download = `Ficha - ${client.name}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPdfBusy(false);
    }
  }

  function openPortal() {
    setPortalEmail(client?.email ?? "");
    setPortalResult(null);
    setPortalErr(null);
    setPortalOpen(true);
  }
  async function grantPortal() {
    if (!activeOrgSlug || !client) return;
    setPortalBusy(true);
    setPortalErr(null);
    try {
      const r = await api<{ email: string; tempPassword: string | null; alreadyHadLogin: boolean }>(
        `/clients/${client.id}/portal-access`,
        { method: "POST", orgSlug: activeOrgSlug, body: { email: portalEmail || undefined } },
      );
      setPortalResult(r);
      load();
    } catch (e) {
      setPortalErr((e as Error).message);
    } finally {
      setPortalBusy(false);
    }
  }

  if (!client) return <p className="text-sm text-gray-500">Carregando…</p>;

  return (
    <>
      <PageHeader
        title={client.name}
        subtitle={`${client.type} · ${client.document ?? "—"}`}
        action={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEdit(true)}>
              Editar
            </Button>
            <Button variant="ghost" onClick={openPortal}>
              {client.userId ? "Portal ✓" : "Convidar p/ portal"}
            </Button>
            <Button onClick={generateDossier} disabled={pdfBusy}>
              {pdfBusy ? "Gerando…" : "Salvar ficha (PDF)"}
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="mb-3 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Dados
          </h3>
          <dl className="space-y-1 text-sm">
            <Row k="E-mail" v={client.email} />
            <Row k="Telefone" v={client.phone} />
            <Row k="Documento" v={client.document} />
          </dl>
        </Card>
        <Card>
          <h3 className="mb-3 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
            Processos ({procs.length})
          </h3>
          <div className="space-y-2">
            {procs.map((p) => (
              <button
                key={p.id}
                onClick={() => nav(`/processos/${p.id}`)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                style={{ background: "var(--wl-bg)" }}
              >
                <span>{p.cnjNumber ?? "sem nº"}</span>
                <Badge>{p.status}</Badge>
              </button>
            ))}
            {procs.length === 0 && <p className="text-xs text-gray-400">Nenhum processo vinculado.</p>}
          </div>
        </Card>
      </div>
      <div className="mt-6">
        <h3 className="mb-3 text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
          Documentos do cliente
        </h3>
        <DocumentList clientId={client.id} showUpload={false} />
      </div>

      <Drawer open={edit} onClose={() => setEdit(false)} title="Editar cliente">
        <ClientForm
          initial={client}
          onSaved={() => {
            setEdit(false);
            load();
          }}
        />
      </Drawer>

      <Drawer open={portalOpen} onClose={() => setPortalOpen(false)} title="Acesso ao Portal do Cliente">
        {!portalResult ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-500">
              Gere um login para <strong>{client.name}</strong> acompanhar processos, documentos e financeiro pelo portal.
            </p>
            <TextField
              label="E-mail de acesso"
              type="email"
              value={portalEmail}
              onChange={(e) => setPortalEmail(e.target.value)}
              placeholder="cliente@email.com"
            />
            {portalErr && <p className="text-sm text-red-600">{portalErr}</p>}
            <Button onClick={grantPortal} disabled={portalBusy || !portalEmail.trim()} className="w-full">
              {portalBusy ? "Gerando…" : client.userId ? "Regerar acesso" : "Gerar acesso"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium" style={{ color: "var(--wl-primary)" }}>
              ✓ Acesso liberado
            </p>
            <div className="rounded-lg p-3 text-sm" style={{ background: "var(--wl-bg)" }}>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">E-mail</span>
                <span style={{ color: "var(--wl-fg)" }}>{portalResult.email}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Senha</span>
                <span style={{ color: "var(--wl-fg)" }}>
                  {portalResult.tempPassword ?? "(usa a senha que o cliente já possui)"}
                </span>
              </div>
            </div>
            {portalResult.tempPassword && (
              <Button
                variant="ghost"
                className="w-full"
                onClick={() =>
                  navigator.clipboard?.writeText(
                    `Acesso ao portal ${client.name}\nE-mail: ${portalResult.email}\nSenha: ${portalResult.tempPassword}\nLink: ${window.location.origin}/login`,
                  )
                }
              >
                Copiar credenciais
              </Button>
            )}
            <p className="text-xs text-gray-400">
              O cliente entra em {window.location.origin}/login e cai direto no portal. Oriente-o a trocar a senha depois.
            </p>
          </div>
        )}
      </Drawer>
    </>
  );
}
