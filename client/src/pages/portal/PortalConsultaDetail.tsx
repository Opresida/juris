import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { Card, Badge } from "../../components/ui/primitives";
import { AdvisoryThread } from "../../components/AdvisoryThread";
import type { AdvisoryMatter } from "../../lib/types";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const STATUS_LABEL: Record<string, string> = {
  em_analise: "Recebida — em análise",
  em_elaboracao: "Em elaboração",
  em_revisao: "Em revisão",
  entregue: "Respondida",
  arquivado: "Arquivada",
};
function statusTone(s: string): Tone {
  return s === "entregue" ? "success" : s === "arquivado" ? "neutral" : s === "em_revisao" ? "info" : "warning";
}

export default function PortalConsultaDetail() {
  const { id } = useParams();
  const { activeOrgSlug } = useAuth();
  const [m, setM] = useState<AdvisoryMatter | null>(null);

  function load() {
    if (!activeOrgSlug || !id) return;
    api<AdvisoryMatter>(`/portal/advisory/${id}`, { orgSlug: activeOrgSlug }).then(setM).catch(() => {});
  }
  useEffect(load, [activeOrgSlug, id]);

  if (!m) return <p className="text-sm text-gray-500">Carregando…</p>;

  const waiting = m.lastMessageSide === "cliente" && m.status !== "arquivado";

  return (
    <div>
      <Link to="/portal/consultivo" className="text-xs text-gray-500">
        ← voltar às consultas
      </Link>
      <div className="mt-2 mb-1 flex items-center justify-between gap-3">
        <h1 className="text-lg font-bold" style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}>
          {m.title}
        </h1>
        <Badge tone={statusTone(m.status)}>{STATUS_LABEL[m.status] ?? m.status}</Badge>
      </div>
      <p className="mb-4 text-xs text-gray-400">
        {waiting ? "Aguardando resposta do escritório." : "O escritório respondeu — veja abaixo."}
      </p>

      <Card>
        <AdvisoryThread base="/portal/advisory" matterId={m.id} mySide="cliente" onPosted={load} />
      </Card>
    </div>
  );
}
