import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField, TextareaField } from "../ui/Field";
import { Button } from "../ui/primitives";
import type { Client, Member, ProcessRow } from "../../lib/types";

export function ProcessForm({ initial, onSaved }: { initial?: ProcessRow; onSaved: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [f, setF] = useState<Record<string, string>>({
    cnjNumber: initial?.cnjNumber ?? "",
    clientId: initial?.clientId ?? "",
    responsibleUserId: initial?.responsibleUserId ?? "",
    court: initial?.court ?? "",
    comarca: initial?.comarca ?? "",
    vara: initial?.vara ?? "",
    classe: initial?.classe ?? "",
    assunto: initial?.assunto ?? "",
    area: initial?.area ?? "",
    instancia: initial?.instancia ?? "",
    fase: initial?.fase ?? "",
    polo: initial?.polo ?? "",
    status: initial?.status ?? "ativo",
    valueReais: initial?.valueCents != null ? String(initial.valueCents / 100) : "",
    dataDistribuicao: initial?.dataDistribuicao ?? "",
    observacoes: initial?.observacoes ?? "",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<Member[]>("/orgs/members", { orgSlug: activeOrgSlug }).then(setMembers).catch(() => {});
  }, [activeOrgSlug]);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        cnjNumber: f.cnjNumber || null,
        clientId: f.clientId || null,
        responsibleUserId: f.responsibleUserId || null,
        court: f.court || null,
        comarca: f.comarca || null,
        vara: f.vara || null,
        classe: f.classe || null,
        assunto: f.assunto || null,
        area: f.area || null,
        instancia: f.instancia || null,
        fase: f.fase || null,
        polo: f.polo || null,
        status: f.status,
        dataDistribuicao: f.dataDistribuicao || null,
        observacoes: f.observacoes || null,
        valueCents: f.valueReais ? Math.round(parseFloat(f.valueReais) * 100) : null,
      };
      if (initial) await api(`/processes/${initial.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      else await api("/processes", { method: "POST", body, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <TextField label="Nº do processo (CNJ)" value={f.cnjNumber} onChange={(e) => set("cnjNumber", e.target.value)} />
      <SelectField label="Cliente" value={f.clientId} onChange={(e) => set("clientId", e.target.value)}>
        <option value="">— selecionar —</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </SelectField>
      <SelectField label="Responsável" value={f.responsibleUserId} onChange={(e) => set("responsibleUserId", e.target.value)}>
        <option value="">— selecionar —</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
      </SelectField>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Área" value={f.area} onChange={(e) => set("area", e.target.value)} />
        <TextField label="Fase" value={f.fase} onChange={(e) => set("fase", e.target.value)} />
        <TextField label="Tribunal" value={f.court} onChange={(e) => set("court", e.target.value)} />
        <TextField label="Comarca" value={f.comarca} onChange={(e) => set("comarca", e.target.value)} />
        <TextField label="Vara" value={f.vara} onChange={(e) => set("vara", e.target.value)} />
        <TextField label="Instância" value={f.instancia} onChange={(e) => set("instancia", e.target.value)} />
        <TextField label="Classe" value={f.classe} onChange={(e) => set("classe", e.target.value)} />
        <TextField label="Assunto" value={f.assunto} onChange={(e) => set("assunto", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Nosso cliente é" value={f.polo} onChange={(e) => set("polo", e.target.value)}>
          <option value="">—</option>
          <option value="ativo">Autor (polo ativo)</option>
          <option value="passivo">Réu (polo passivo)</option>
          <option value="outro">Terceiro / outro</option>
        </SelectField>
        <SelectField label="Status" value={f.status} onChange={(e) => set("status", e.target.value)}>
          <option value="ativo">Ativo</option>
          <option value="suspenso">Suspenso</option>
          <option value="arquivado">Arquivado</option>
          <option value="encerrado">Encerrado</option>
        </SelectField>
        <TextField label="Valor da causa (R$)" value={f.valueReais} onChange={(e) => set("valueReais", e.target.value)} inputMode="decimal" />
        <TextField label="Distribuição" type="date" value={f.dataDistribuicao} onChange={(e) => set("dataDistribuicao", e.target.value)} />
      </div>
      <TextareaField label="Observações" value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving} className="w-full">
        {saving ? "Salvando…" : "Salvar processo"}
      </Button>
    </div>
  );
}
