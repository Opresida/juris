/** Formatação/parse de valores monetários (centavos ⇄ R$). */

export function fmtMoney(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function centsToStr(c?: number | null): string {
  if (c == null) return "";
  return (c / 100).toFixed(2);
}

/** Aceita "1500", "1500,50", "1500.50" e "1.500,50" → centavos (ou null se inválido). */
export function toCents(s: string): number | null {
  let str = s.trim();
  if (!str) return null;
  const hasComma = str.includes(",");
  const hasDot = str.includes(".");
  if (hasComma && hasDot) str = str.replace(/\./g, "").replace(",", "."); // pt-BR: ponto=milhar, vírgula=decimal
  else if (hasComma) str = str.replace(",", ".");
  const n = Number(str);
  if (!isFinite(n)) return null;
  return Math.round(n * 100);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function fmtDateBR(d?: string | null): string {
  if (!d) return "—";
  const dt = new Date(`${d}T00:00:00`);
  return isNaN(+dt) ? d : dt.toLocaleDateString("pt-BR");
}
