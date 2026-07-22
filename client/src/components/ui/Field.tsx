import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  ReactNode,
} from "react";

const inputCls = "w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-gray-500";
const inputStyle = { borderColor: "rgba(0,0,0,.15)", background: "#fff", color: "var(--wl-fg)" };

function Label({ children }: { children: ReactNode }) {
  return <label className="mb-1 block text-xs font-medium text-gray-600">{children}</label>;
}

export function TextField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <div>
      {label && <Label>{label}</Label>}
      <input {...props} className={inputCls} style={inputStyle} />
    </div>
  );
}

export function TextareaField({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <div>
      {label && <Label>{label}</Label>}
      <textarea {...props} rows={props.rows ?? 3} className={inputCls} style={inputStyle} />
    </div>
  );
}

export function SelectField({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <div>
      {label && <Label>{label}</Label>}
      <select {...props} className={inputCls} style={inputStyle}>
        {children}
      </select>
    </div>
  );
}
