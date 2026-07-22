import type { ReactNode, ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "ghost" | "danger";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:opacity-50";
  const style =
    variant === "primary"
      ? { background: "var(--wl-primary)", color: "#fff" }
      : variant === "danger"
        ? { background: "#b3261e", color: "#fff" }
        : { border: "1px solid rgba(0,0,0,.15)", color: "var(--wl-fg)", background: "transparent" };
  return <button {...props} className={`${base} ${className}`} style={style} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl p-5 ${className}`}
      style={{ background: "var(--wl-card)", border: "1px solid rgba(0,0,0,.07)" }}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1
          className="text-xl font-bold"
          style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}
        >
          {title}
        </h1>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const TONES: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: "#eceef1", fg: "#3a3f47" },
  success: { bg: "#e3f2ea", fg: "#1c6b40" },
  warning: { bg: "#fbf0d8", fg: "#8a5a12" },
  danger: { bg: "#fbe3e1", fg: "#a3271f" },
  info: { bg: "#e2ecfb", fg: "#25507f" },
};

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ background: t.bg, color: t.fg }}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  ativo: "success",
  suspenso: "warning",
  arquivado: "neutral",
  encerrado: "neutral",
};
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? "neutral"}>{status}</Badge>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div
      className="rounded-xl border border-dashed py-12 text-center"
      style={{ borderColor: "rgba(0,0,0,.15)" }}
    >
      <p className="text-sm font-medium" style={{ color: "var(--wl-fg)" }}>
        {title}
      </p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}
