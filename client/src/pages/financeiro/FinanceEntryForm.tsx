import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import { centsToStr, toCents, todayISO } from "../../lib/money";
import type { Client, ProcessRow, Member, FinancialEntry } from "../../lib/types";

const CATEGORY_OPTIONS: [string, string][] = [
  ["honorarios_contratuais", "Honorários contratuais"],
  ["honorarios_exito", "Honorários de êxito"],
  ["honorarios_sucumbencia", "Honorários de sucumbência"],
  ["consultivo", "Consultivo"],
  ["custas", "Custas processuais"],
  ["reembolsavel", "Despesa reembolsável"],
  ["contas_fixas", "Contas fixas"],
  ["outro", "Outro"],
];

export function FinanceEntryForm({
  clients,
  processes,
  members,
  initial,
  onSaved,
  onDelete,
}: {
  clients: Client[];
  processes: ProcessRow[];
  members: Member[];
  initial?: FinancialEntry;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const editing = !!initial;
  const [f, setF] = useState<Record<string, string>>({
    type: initial?.type ?? "receita",
    category: initial?.category ?? "honorarios_contratuais",
    description: initial?.description ?? "",
    amount: centsToStr(initial?.amountCents),
    clientId: initial?.clientId ?? "",
    processId: initial?.processId ?? "",
    dueDate: initial?.dueDate ?? "",
    status: initial?.status ?? "pendente",
    paidDate: initial?.paidDate ?? "",
    paymentMethod: initial?.paymentMethod ?? "",
    responsibleUserId: initial?.responsibleUserId ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    const cents = toCents(f.amount);
    if (cents == null || cents <= 0) return setError("Informe um valor válido.");
    if (!f.description.trim()) return setError("Informe a descrição.");
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        type: f.type,
        category: f.category,
        description: f.description.trim(),
        amountCents: cents,
        clientId: f.clientId || null,
        processId: f.processId || null,
        dueDate: f.dueDate || null,
        status: f.status,
        paidDate: f.status === "pago" ? f.paidDate || todayISO() : f.paidDate || null,
        paymentMethod: f.paymentMethod || null,
        responsibleUserId: f.responsibleUserId || null,
      };
      if (editing) await api(`/finance/${initial!.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      else await api("/finance", { method: "POST", body, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const clientProcs = processes.filter((p) => p.clientId === f.clientId);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Tipo" value={f.type} onChange={(e) => set("type", e.target.value)}>
          <option value="receita">A receber (receita)</option>
          <option value="despesa">A pagar (despesa)</option>
        </SelectField>
        <SelectField label="Categoria" value={f.category} onChange={(e) => set("category", e.target.value)}>
          {CATEGORY_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField
        label="Descrição"
        value={f.description}
        onChange={(e) => set("description", e.target.value)}
        placeholder="Ex.: Honorários iniciais — ação trabalhista"
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Valor (R$)"
          value={f.amount}
          onChange={(e) => set("amount", e.target.value)}
          placeholder="1500,00"
          inputMode="decimal"
        />
        <TextField label="Vencimento" type="date" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Cliente"
          value={f.clientId}
          onChange={(e) => {
            set("clientId", e.target.value);
            set("processId", "");
          }}
        >
          <option value="">— opcional —</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Processo (opcional)"
          value={f.processId}
          onChange={(e) => set("processId", e.target.value)}
          disabled={!f.clientId}
        >
          <option value="">{f.clientId ? "— nenhum —" : "escolha o cliente"}</option>
          {clientProcs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.cnjNumber ?? "sem nº"}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Status" value={f.status} onChange={(e) => set("status", e.target.value)}>
          <option value="pendente">Pendente</option>
          <option value="pago">Pago</option>
          <option value="cancelado">Cancelado</option>
        </SelectField>
        <TextField
          label="Forma de pagamento"
          value={f.paymentMethod}
          onChange={(e) => set("paymentMethod", e.target.value)}
          placeholder="PIX, boleto, transferência…"
        />
      </div>
      {f.status === "pago" && (
        <TextField label="Data do pagamento" type="date" value={f.paidDate} onChange={(e) => set("paidDate", e.target.value)} />
      )}
      <SelectField label="Responsável" value={f.responsibleUserId} onChange={(e) => set("responsibleUserId", e.target.value)}>
        <option value="">— nenhum —</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
      </SelectField>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving} className="w-full">
        {saving ? "Salvando…" : editing ? "Salvar" : "Adicionar lançamento"}
      </Button>
      {editing && onDelete && (
        <button onClick={onDelete} className="w-full text-center text-xs text-red-500">
          Excluir lançamento
        </button>
      )}
    </div>
  );
}
