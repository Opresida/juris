import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Tag } from "../lib/types";

/** Paleta de cores para novas tags. */
export const TAG_COLORS = [
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#4b5563",
];

/** Etiqueta colorida (chip). Com `onRemove`, mostra o × para remover. */
export function TagChip({ tag, onRemove }: { tag: Tag; onRemove?: () => void }) {
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium"
      style={{ background: `${tag.color}1f`, color: tag.color, border: `1px solid ${tag.color}55` }}
    >
      {tag.name}
      {onRemove && (
        <button onClick={onRemove} className="leading-none" style={{ color: tag.color }} aria-label="remover tag">
          ×
        </button>
      )}
    </span>
  );
}

/** Gerenciador de tags de UM processo: mostra, adiciona (existentes ou nova) e remove. */
export function ProcessTags({
  processId,
  tags,
  onChange,
}: {
  processId: string;
  tags: Tag[];
  onChange: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const [all, setAll] = useState<Tag[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(TAG_COLORS[0]);
  const [busy, setBusy] = useState(false);

  function loadTags() {
    if (!activeOrgSlug) return;
    api<Tag[]>("/tags", { orgSlug: activeOrgSlug }).then(setAll).catch(() => {});
  }
  useEffect(loadTags, [activeOrgSlug]);

  const applied = new Set(tags.map((t) => t.id));
  const available = all.filter((t) => !applied.has(t.id));

  async function attach(tagId: string) {
    setBusy(true);
    try {
      await api(`/processes/${processId}/tags`, { method: "POST", body: { tagId }, orgSlug: activeOrgSlug });
      onChange();
    } finally {
      setBusy(false);
    }
  }
  async function detach(tagId: string) {
    await api(`/processes/${processId}/tags/${tagId}`, { method: "DELETE", orgSlug: activeOrgSlug });
    onChange();
  }
  async function createAndAttach() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const t = await api<Tag>("/tags", { method: "POST", body: { name: name.trim(), color }, orgSlug: activeOrgSlug });
      await api(`/processes/${processId}/tags`, { method: "POST", body: { tagId: t.id }, orgSlug: activeOrgSlug });
      setName("");
      setCreating(false);
      loadTags();
      onChange();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map((t) => (
        <TagChip key={t.id} tag={t} onRemove={() => detach(t.id)} />
      ))}
      {available.map((t) => (
        <button
          key={t.id}
          onClick={() => attach(t.id)}
          disabled={busy}
          className="rounded-full border border-dashed px-2 py-0.5 text-xs text-gray-500 hover:text-gray-700"
          style={{ borderColor: "rgba(0,0,0,.2)" }}
        >
          + {t.name}
        </button>
      ))}
      {!creating ? (
        <button onClick={() => setCreating(true)} className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ color: "var(--wl-primary)" }}>
          + Nova tag
        </button>
      ) : (
        <span className="inline-flex items-center gap-2 rounded-lg border px-2 py-1" style={{ borderColor: "rgba(0,0,0,.15)" }}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="nome da tag"
            className="w-28 text-xs outline-none"
            style={{ background: "transparent", color: "var(--wl-fg)" }}
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && createAndAttach()}
          />
          <span className="flex gap-1">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className="h-4 w-4 rounded-full"
                style={{ background: c, outline: color === c ? `2px solid ${c}` : "none", outlineOffset: 1 }}
                aria-label={`cor ${c}`}
              />
            ))}
          </span>
          <button onClick={createAndAttach} disabled={busy || !name.trim()} className="text-xs font-semibold" style={{ color: "var(--wl-primary)" }}>
            criar
          </button>
          <button
            onClick={() => {
              setCreating(false);
              setName("");
            }}
            className="text-xs text-gray-400"
          >
            ✕
          </button>
        </span>
      )}
    </div>
  );
}
