import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, Badge, Button, EmptyState } from "../../components/ui/primitives";
import { TextField, TextareaField } from "../../components/ui/Field";
import type { AdvisoryMatter } from "../../lib/types";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const TYPE_LABEL: Record<string, string> = {
  parecer: "Parecer",
  consulta: "Consulta",
  contrato: "Contrato",
  due_diligence: "Due diligence",
  compliance: "Compliance",
  outro: "Outro",
};
const STATUS_LABEL: Record<string, string> = {
  em_analise: "Recebida — em análise",
  em_elaboracao: "Em elaboração",
  em_revisao: "Em revisão",
  entregue: "Respondida",
  arquivado: "Arquivada",
};
function convBadge(m: AdvisoryMatter) {
  if (m.status === "arquivado") return <Badge tone="neutral">Arquivada</Badge>;
  if (m.lastMessageSide === "escritorio") return <Badge tone="success">Escritório respondeu</Badge>;
  return <Badge tone="warning">Aguardando resposta</Badge>;
}

export default function PortalConsultivo() {
  const { activeOrgSlug } = useAuth();
  const [rows, setRows] = useState<AdvisoryMatter[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function load() {
    if (!activeOrgSlug) return;
    api<AdvisoryMatter[]>("/portal/advisory", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }
  useEffect(load, [activeOrgSlug]);

  async function submit() {
    if (title.trim().length < 3) return setError("Escreva o assunto da sua dúvida.");
    setSaving(true);
    setError(null);
    try {
      await api("/portal/advisory", { method: "POST", orgSlug: activeOrgSlug, body: { title: title.trim(), description: desc.trim() || undefined } });
      setTitle("");
      setDesc("");
      setOpen(false);
      setSent(true);
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
          Consultivo
        </h1>
        <Button onClick={() => { setOpen((v) => !v); setSent(false); }}>{open ? "Fechar" : "Tirar uma dúvida"}</Button>
      </div>

      {/* Explicação em linguagem simples */}
      <Card className="mb-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--wl-primary)" }}>
          Para que serve esta área?
        </h3>
        <p className="mt-1 text-sm text-gray-600">
          Aqui você tira dúvidas jurídicas <strong>antes que virem um problema</strong>. Vai assinar um
          contrato e quer saber se está seguro? Tem uma decisão a tomar e não sabe o risco? Precisa de uma
          orientação? É só perguntar — o escritório analisa e te responde. Não é um processo: é
          <strong> prevenção e orientação</strong>. Acompanhe abaixo o andamento de cada consulta.
        </p>
      </Card>

      {sent && (
        <div className="mb-4 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--wl-primary)", color: "var(--wl-primary)" }}>
          ✓ Sua dúvida foi enviada ao escritório. Você acompanha o andamento aqui embaixo.
        </div>
      )}

      {open && (
        <Card className="mb-4">
          <h3 className="mb-2 text-sm font-semibold" style={{ color: "var(--wl-fg)" }}>
            Nova consulta
          </h3>
          <div className="space-y-3">
            <TextField label="Assunto" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Posso rescindir este contrato sem multa?" />
            <TextareaField label="Sua dúvida (detalhe o que precisar)" value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button onClick={submit} disabled={saving} className="w-full">
              {saving ? "Enviando…" : "Enviar dúvida ao escritório"}
            </Button>
          </div>
        </Card>
      )}

      {rows.length === 0 ? (
        <EmptyState title="Nenhuma consulta ainda" hint="Clique em “Tirar uma dúvida” para enviar a primeira." />
      ) : (
        <div className="space-y-3">
          {rows.map((m) => (
            <Link key={m.id} to={`/portal/consultivo/${m.id}`} className="block">
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium" style={{ color: "var(--wl-fg)" }}>
                      {m.title}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {STATUS_LABEL[m.status] ?? m.status} · ver conversa →
                    </div>
                  </div>
                  {convBadge(m)}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
