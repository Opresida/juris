import type { SVGProps } from "react";

/** Ícones SVG inline (sem dependência externa). stroke = currentColor. */
const PATHS: Record<string, string> = {
  home: "M3 11l9-8 9 8 M5 10v10h14V10",
  processos: "M12 3v16 M5 21h14 M4 8l4-2 4 2 M6 6l-2 6a3 3 0 0 0 6 0z M18 6l-2 6a3 3 0 0 0 6 0z",
  prazos: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  audiencias: "M14 4l6 6 M4 14l6 6 M10.5 7.5l6 6 M3 21h9",
  clientes: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M3 20a6 6 0 0 1 12 0 M16 5a3.5 3.5 0 0 1 0 6 M18 20a6 6 0 0 0-3-5",
  documentos: "M7 3h7l5 5v13H7z M14 3v5h5",
  financeiro: "M3 6h18v13H3z M3 10h18 M16 15h2",
  timesheet: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 8v4l3 2",
  consultivo: "M7 3h7l5 5v13H7z M14 3v5h5 M9.5 13h5 M9.5 16h5",
  correspondentes: "M6 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M12 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8 7l3 9 M16 7l-3 9",
  conflito_interesses: "M12 3l7 3v6c0 5-3.5 7.5-7 9-3.5-1.5-7-4-7-9V6z M9.5 12l2 2 3.5-4",
  comunicacao: "M3 5h18v14H3z M4 7l8 6 8-6",
  ia: "M12 4l1.8 4.2L18 10l-4.2 1.8L12 16l-1.8-4.2L6 10l4.2-1.8z M18 16l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z",
  jurimetria: "M3 21h18 M6 18v-6 M11 18V7 M16 18v-9",
  portal_cliente: "M4 12l8-8 8 8 M6 10v10h12V10 M10 20v-6h4v6",
  dot: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
};

export function Icon({ name, ...props }: { name: string } & SVGProps<SVGSVGElement>) {
  const d = PATHS[name] ?? PATHS.dot;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={18}
      height={18}
      {...props}
    >
      {d.split(" M").map((seg, i) => (
        <path key={i} d={(i === 0 ? seg : "M" + seg).trim()} />
      ))}
    </svg>
  );
}
