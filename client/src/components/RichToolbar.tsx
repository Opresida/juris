import { type MouseEvent, type RefObject } from "react";

function AlignIcon({ name }: { name: string }) {
  const map: Record<string, [number, number][]> = {
    left: [[1, 14], [1, 9], [1, 12]],
    center: [[2, 14], [4, 12], [3, 13]],
    right: [[2, 15], [7, 15], [4, 15]],
    justify: [[1, 15], [1, 15], [1, 15]],
  };
  const lines = map[name] ?? map.left;
  return (
    <svg width="15" height="12" viewBox="0 0 16 12" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" fill="none">
      {lines.map(([x1, x2], i) => (
        <line key={i} x1={x1} x2={x2} y1={3 + i * 3.2} y2={3 + i * 3.2} />
      ))}
    </svg>
  );
}

type Cmd =
  | "bold"
  | "italic"
  | "underline"
  | "justifyLeft"
  | "justifyCenter"
  | "justifyRight"
  | "justifyFull";

/** Barra de formatação (negrito/itálico/sublinhado + alinhamentos) para um contentEditable. */
export function RichToolbar({
  editorRef,
  onAfter,
}: {
  editorRef: RefObject<HTMLDivElement | null>;
  onAfter?: () => void;
}) {
  function fmt(cmd: Cmd) {
    return (e: MouseEvent) => {
      e.preventDefault();
      document.execCommand(cmd);
      editorRef.current?.focus();
      onAfter?.();
    };
  }
  const btn = "rounded px-2.5 py-1 text-xs font-medium border inline-flex items-center";
  const bs = { borderColor: "rgba(0,0,0,.15)" };
  const div = <span className="mx-1 h-4 w-px" style={{ background: "rgba(0,0,0,.15)" }} />;

  return (
    <div className="flex items-center gap-1.5">
      <button onMouseDown={fmt("bold")} title="Negrito" className={btn} style={bs}>
        <b>N</b>
      </button>
      <button onMouseDown={fmt("italic")} title="Itálico" className={btn} style={bs}>
        <i>I</i>
      </button>
      <button onMouseDown={fmt("underline")} title="Sublinhado" className={btn} style={bs}>
        <u>S</u>
      </button>
      {div}
      <button onMouseDown={fmt("justifyLeft")} title="Alinhar à esquerda" className={btn} style={bs}>
        <AlignIcon name="left" />
      </button>
      <button onMouseDown={fmt("justifyCenter")} title="Centralizar" className={btn} style={bs}>
        <AlignIcon name="center" />
      </button>
      <button onMouseDown={fmt("justifyRight")} title="Alinhar à direita" className={btn} style={bs}>
        <AlignIcon name="right" />
      </button>
      <button onMouseDown={fmt("justifyFull")} title="Justificar" className={btn} style={bs}>
        <AlignIcon name="justify" />
      </button>
    </div>
  );
}
