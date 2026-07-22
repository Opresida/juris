export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="flex gap-1 border-b" style={{ borderColor: "rgba(0,0,0,.1)" }}>
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className="px-4 py-2 text-sm font-medium transition"
            style={{
              color: on ? "var(--wl-primary)" : "#6b7280",
              borderBottom: on ? "2px solid var(--wl-primary)" : "2px solid transparent",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
