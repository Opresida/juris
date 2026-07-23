import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useConfirm } from "../context/ConfirmContext";
import { Button } from "./ui/primitives";
import { TAG_COLORS, TagChip } from "./ProcessTags";
import type { Tag } from "../lib/types";

/** Seletor de cor: paleta rápida + cor livre (roda de cor nativa). */
function ColorPicker({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <span className="flex items-center gap-1">
      {TAG_COLORS.map((c) => (
        <button
          key={c}
          onClick={() => onPick(c)}
          className="h-5 w-5 rounded-full"
          style={{ background: c, outline: value === c ? `2px solid ${c}` : "none", outlineOffset: 1 }}
          aria-label={`cor ${c}`}
        />
      ))}
      <input
        type="color"
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className="h-6 w-6 cursor-pointer rounded bg-transparent p-0"
        style={{ border: "1px solid rgba(0,0,0,.15)" }}
        aria-label="cor personalizada"
      />
    </span>
  );
}

const inputCls = "w-full rounded-lg border px-3 py-2 text-sm outline-none";
const inputStyle = { borderColor: "rgba(0,0,0,.15)", background: "#fff", color: "var(--wl-fg)" };

/** Gerência da biblioteca de tags do escritório: criar, renomear, recolorir e excluir. */
export function TagManager({ onChanged }: { onChanged?: () => void }) {
  const { activeOrgSlug } = useAuth();
  const confirm = useConfirm();
  const [tags, setTags] = useState<Tag[]>([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState(TAG_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState(TAG_COLORS[0]);

  function load() {
    if (!activeOrgSlug) return;
    api<Tag[]>("/tags", { orgSlug: activeOrgSlug }).then(setTags).catch(() => {});
  }
  useEffect(load, [activeOrgSlug]);

  function changed() {
    load();
    onChanged?.();
  }

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await api("/tags", { method: "POST", body: { name: name.trim(), color }, orgSlug: activeOrgSlug });
      setName("");
      changed();
    } finally {
      setBusy(false);
    }
  }
  function startEdit(t: Tag) {
    setEditId(t.id);
    setEditName(t.name);
    setEditColor(t.color);
  }
  async function saveEdit() {
    if (!editId || !editName.trim()) return;
    setBusy(true);
    try {
      await api(`/tags/${editId}`, { method: "PATCH", body: { name: editName.trim(), color: editColor }, orgSlug: activeOrgSlug });
      setEditId(null);
      changed();
    } finally {
      setBusy(false);
    }
  }
  async function remove(t: Tag) {
    const n = Number(t.usageCount ?? 0);
    const msg =
      n > 0
        ? `Excluir a tag "${t.name}"? Ela será removida de ${n} processo(s). Esta ação não pode ser desfeita.`
        : `Excluir a tag "${t.name}"? Esta ação não pode ser desfeita.`;
    if (!(await confirm({ message: msg }))) return;
    await api(`/tags/${t.id}`, { method: "DELETE", orgSlug: activeOrgSlug });
    changed();
  }

  return (
    <div className="space-y-4">
      {/* Nova tag */}
      <div className="rounded-lg border p-3" style={{ borderColor: "rgba(0,0,0,.12)" }}>
        <div className="mb-2 text-xs font-semibold text-gray-500">Nova tag</div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="nome da tag (ex.: Prioritário, Acordo, Recurso…)"
          className={`mb-2 ${inputCls}`}
          style={inputStyle}
          onKeyDown={(e) => e.key === "Enter" && create()}
        />
        <div className="flex items-center justify-between gap-2">
          <ColorPicker value={color} onPick={setColor} />
          <Button onClick={create} disabled={busy || !name.trim()} className="!px-3 !py-1.5 !text-xs">
            Criar
          </Button>
        </div>
      </div>

      {/* Biblioteca */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-gray-500">Tags do escritório ({tags.length})</div>
        {tags.length === 0 && <p className="text-xs text-gray-400">Nenhuma tag criada ainda.</p>}
        {tags.map((t) => (
          <div key={t.id} className="rounded-lg px-3 py-2" style={{ background: "var(--wl-bg)" }}>
            {editId === t.id ? (
              <div className="space-y-2">
                <input value={editName} onChange={(e) => setEditName(e.target.value)} className={inputCls} style={inputStyle} />
                <div className="flex items-center justify-between gap-2">
                  <ColorPicker value={editColor} onPick={setEditColor} />
                  <span className="flex gap-3">
                    <button onClick={saveEdit} disabled={busy || !editName.trim()} className="text-xs font-semibold" style={{ color: "var(--wl-primary)" }}>
                      salvar
                    </button>
                    <button onClick={() => setEditId(null)} className="text-xs text-gray-400">
                      cancelar
                    </button>
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TagChip tag={t} />
                  <span className="text-xs text-gray-400">{Number(t.usageCount ?? 0)} processo(s)</span>
                </div>
                <span className="flex gap-3">
                  <button onClick={() => startEdit(t)} className="text-xs text-gray-500">
                    editar
                  </button>
                  <button onClick={() => remove(t)} className="text-xs text-red-500">
                    excluir
                  </button>
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
