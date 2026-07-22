import type { ReactNode } from "react";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  onRowClick,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
}) {
  if (rows.length === 0) return <>{empty ?? null}</>;
  return (
    <div className="overflow-x-auto rounded-xl" style={{ border: "1px solid rgba(0,0,0,.07)" }}>
      <table className="w-full text-sm">
        <thead>
          <tr style={{ background: "var(--wl-card)" }}>
            {columns.map((c, i) => (
              <th key={i} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              onClick={() => onRowClick?.(row)}
              className={onRowClick ? "cursor-pointer hover:brightness-[0.98]" : ""}
              style={{ background: "#fff", borderTop: "1px solid rgba(0,0,0,.06)" }}
            >
              {columns.map((c, ci) => (
                <td key={ci} className={`px-4 py-3 ${c.className ?? ""}`}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
