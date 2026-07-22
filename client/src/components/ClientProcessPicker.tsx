import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { SelectField } from "./ui/Field";
import type { Client, ProcessRow } from "../lib/types";

/**
 * Seletor em cascata: escolhe o CLIENTE primeiro e depois o PROCESSO daquele
 * cliente (um cliente pode ter vários processos). Reutilizável em qualquer form
 * que precise vincular a um processo existente.
 */
export function ClientProcessPicker({
  value,
  onChange,
  label,
  optional,
}: {
  value: string;
  onChange: (processId: string) => void;
  label?: string;
  optional?: boolean;
}) {
  const { activeOrgSlug } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [clientId, setClientId] = useState("");

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcesses).catch(() => {});
  }, [activeOrgSlug]);

  // Se já veio um processo pré-selecionado (ex.: "criar prazo" de uma publicação),
  // deriva o cliente dele para preencher o primeiro select.
  useEffect(() => {
    if (value && !clientId) {
      const p = processes.find((x) => x.id === value);
      if (p?.clientId) setClientId(p.clientId);
    }
  }, [value, processes, clientId]);

  const clientProcs = processes.filter((p) => p.clientId === clientId);

  return (
    <div className="grid grid-cols-2 gap-3">
      <SelectField
        label="Cliente"
        value={clientId}
        onChange={(e) => {
          setClientId(e.target.value);
          onChange(""); // troca de cliente zera o processo
        }}
      >
        <option value="">— selecionar cliente —</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={label ?? "Processo"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={!clientId}
      >
        <option value="">
          {clientId ? (optional ? "— opcional —" : "— selecionar —") : "escolha o cliente"}
        </option>
        {clientProcs.map((p) => (
          <option key={p.id} value={p.id}>
            {p.cnjNumber ?? "sem nº"}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
