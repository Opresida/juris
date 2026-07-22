import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { TextField } from "../../components/ui/Field";
import { Button } from "../../components/ui/primitives";
import type { Letterhead } from "../../lib/types";

export function LetterheadForm({ initial, onSaved }: { initial?: Letterhead | null; onSaved: () => void }) {
  const { activeOrgSlug } = useAuth();
  const [f, setF] = useState<Record<string, string>>({
    fullName: initial?.fullName ?? "",
    cnpj: initial?.cnpj ?? "",
    oab: initial?.oab ?? "",
    address: initial?.address ?? "",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    website: initial?.website ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api("/orgs/current/letterhead", { method: "PATCH", body: f, orgSlug: activeOrgSlug });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">Estes dados aparecem no cabeçalho e rodapé dos documentos gerados.</p>
      <TextField label="Razão social" value={f.fullName} onChange={(e) => set("fullName", e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="OAB (sociedade)" value={f.oab} onChange={(e) => set("oab", e.target.value)} />
        <TextField label="CNPJ" value={f.cnpj} onChange={(e) => set("cnpj", e.target.value)} />
      </div>
      <TextField label="Endereço" value={f.address} onChange={(e) => set("address", e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Telefone" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
        <TextField label="E-mail" value={f.email} onChange={(e) => set("email", e.target.value)} />
      </div>
      <TextField label="Site" value={f.website} onChange={(e) => set("website", e.target.value)} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving} className="w-full">
        {saving ? "Salvando…" : "Salvar timbrado"}
      </Button>
    </div>
  );
}
