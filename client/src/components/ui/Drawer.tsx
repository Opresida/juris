import type { ReactNode } from "react";

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative h-full w-full max-w-md overflow-y-auto p-6 shadow-2xl"
        style={{ background: "var(--wl-bg)" }}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2
            className="text-lg font-semibold"
            style={{ color: "var(--wl-fg)", fontFamily: "var(--wl-font-heading)" }}
          >
            {title}
          </h2>
          <button onClick={onClose} className="text-xl text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
