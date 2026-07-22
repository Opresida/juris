import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField, SelectField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import type { Client } from "../../lib/types";

export function ClientForm({ initial, onSaved }: { initial?: Client; onSaved: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [type, setType] = useState<string>(initial?.type ?? "PF");
  const [name, setName] = useState(initial?.name ?? "");
  const [doc, setDoc] = useState(initial?.document ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = {
        type,
        name,
        document: doc || null,
        email: email || null,
        phone: phone || null,
        address: address || null,
      };
      if (initial) await api(`/clients/${initial.id}`, { method: "PATCH", body, orgSlug: activeOrgSlug });
      else await api("/clients", { method: "POST", body, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="PF">Pessoa Física</option>
        <option value="PJ">Pessoa Jurídica</option>
      </SelectField>
      <TextField label="Nome / Razão social" value={name} onChange={(e) => setName(e.target.value)} />
      <TextField label="CPF / CNPJ" value={doc ?? ""} onChange={(e) => setDoc(e.target.value)} />
      <TextField label="E-mail" value={email ?? ""} onChange={(e) => setEmail(e.target.value)} />
      <TextField label="Telefone" value={phone ?? ""} onChange={(e) => setPhone(e.target.value)} />
      <TextField label="Endereço" value={address ?? ""} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, nº, bairro, cidade/UF" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !name} className="w-full">
        {saving ? "Salvando…" : "Salvar"}
      </Button>
    </div>
  );
}
