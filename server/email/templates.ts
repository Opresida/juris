import { marked } from "marked";

/** Substituição de placeholders {{var}} (herdado do IDASAM). */
export function renderTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key: string) => vars[key] ?? "");
}

/** Renderiza corpo em Markdown para HTML. */
export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false }) as string;
}
