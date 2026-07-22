import type { Client, ProcessRow, CurrentOrg, ProcessDetail, DocumentMeta } from "./types";

export interface DocTemplateDef {
  key: string;
  name: string;
  category: string;
  body: string;
}

/** Modelos embutidos (sempre disponíveis). O escritório também cria os próprios. */
export const DEFAULT_TEMPLATES: DocTemplateDef[] = [
  {
    key: "procuracao-ad-judicia",
    name: "Procuração ad judicia et extra",
    category: "procuracao",
    body: `<h1>PROCURAÇÃO AD JUDICIA ET EXTRA</h1>
<p><strong>OUTORGANTE:</strong> {{cliente.nome}}, portador(a) do documento {{cliente.documento}}, residente e domiciliado(a) em {{cliente.endereco}}.</p>
<p><strong>OUTORGADO(S):</strong> {{escritorio.nome}}, inscrita na {{escritorio.oab}}, com endereço profissional em {{escritorio.endereco}}.</p>
<p style="text-align:justify;"><strong>PODERES:</strong> Pelo presente instrumento, o(a) outorgante nomeia e constitui seu(s) bastante(s) procurador(es) o(s) outorgado(s), a quem confere os poderes da cláusula <em>ad judicia et extra</em>, para o foro em geral, podendo propor e acompanhar ações, apresentar defesas, recorrer, transigir, firmar acordos, receber e dar quitação, substabelecer com ou sem reserva de poderes, e praticar todos os demais atos necessários ao fiel cumprimento do presente mandato.</p>
<p>As partes reconhecem a validade da assinatura eletrônica deste instrumento, nos termos do art. 10, §2º, da MP 2.200-2/2001.</p>
<p style="margin-top:36px;">{{cidade}}, {{data}}.</p>
<p style="margin-top:56px;text-align:center;">__________________________________________</p>
<p style="text-align:center;">{{cliente.nome}}</p>`,
  },
  {
    key: "contrato-honorarios",
    name: "Contrato de honorários advocatícios",
    category: "contrato",
    body: `<h1>CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS</h1>
<p><strong>CONTRATANTE:</strong> {{cliente.nome}}, {{cliente.documento}}, residente em {{cliente.endereco}}.</p>
<p><strong>CONTRATADO:</strong> {{escritorio.nome}}, {{escritorio.oab}}, com sede em {{escritorio.endereco}}.</p>
<p style="text-align:justify;"><strong>CLÁUSULA 1ª — OBJETO.</strong> O CONTRATADO prestará serviços de advocacia ao CONTRATANTE referentes a {{objeto}}.</p>
<p style="text-align:justify;"><strong>CLÁUSULA 2ª — HONORÁRIOS CONTRATUAIS.</strong> A título de honorários, o CONTRATANTE pagará o valor de {{valor_honorarios}}, na forma {{forma_pagamento}}.</p>
<p style="text-align:justify;"><strong>CLÁUSULA 3ª — HONORÁRIOS DE ÊXITO.</strong> Fica ajustado o percentual de {{percentual_exito}} sobre o proveito econômico obtido.</p>
<p style="text-align:justify;"><strong>CLÁUSULA 4ª — SUCUMBÊNCIA.</strong> Os honorários de sucumbência pertencem ao CONTRATADO (art. 23 da Lei 8.906/94).</p>
<p style="text-align:justify;"><strong>CLÁUSULA 5ª — FORO.</strong> Elege-se o foro da comarca de {{cidade}}.</p>
<p>As partes reconhecem a validade da assinatura eletrônica, nos termos do art. 10, §2º, da MP 2.200-2/2001.</p>
<p style="margin-top:36px;">{{cidade}}, {{data}}.</p>
<div style="display:flex;justify-content:space-between;margin-top:56px;gap:24px;">
  <div style="flex:1;">
    <div style="text-align:center;">______________________</div>
    <div style="text-align:center;">{{cliente.nome}}</div>
    <div style="text-align:center;">CONTRATANTE</div>
  </div>
  <div style="flex:1;">
    <div style="text-align:center;">______________________</div>
    <div style="text-align:center;">{{escritorio.nome}}</div>
    <div style="text-align:center;">CONTRATADO</div>
  </div>
</div>`,
  },
];

export function extractVars(body: string): string[] {
  const set = new Set<string>();
  const re = /\{\{\s*([\w.]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) set.add(m[1]);
  return [...set];
}

export function mergeTemplate(body: string, vars: Record<string, string>): string {
  // Blocos condicionais {{#campo}}…{{/campo}}: só aparecem se o campo tiver valor.
  let out = body.replace(
    /\{\{#\s*([\w.]+)\s*\}\}([\s\S]*?)\{\{\/\s*\1\s*\}\}/g,
    (_m, key: string, inner: string) => (vars[key] && vars[key].trim() ? inner : ""),
  );
  // Substituição simples: valor do campo ou vazio (sem underscores).
  out = out.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => vars[key] ?? "");
  return out;
}

/** Remove espaços em branco ENTRE tags (não afeta o texto). Necessário com
 *  white-space: pre-wrap, senão as quebras de linha do template viram linhas em branco. */
export function stripTagWs(html: string): string {
  return html.replace(/>\s+</g, "><");
}

/** Variáveis que conseguimos preencher automaticamente do cliente/processo/escritório. */
export function knownVars(
  client: Client | undefined,
  proc: ProcessRow | undefined,
  org: CurrentOrg,
): Record<string, string> {
  const data = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  return {
    "cliente.nome": client?.name ?? "",
    "cliente.documento": client?.document ?? "",
    "cliente.endereco": client?.address ?? "",
    "cliente.email": client?.email ?? "",
    "cliente.telefone": client?.phone ?? "",
    "processo.numero": proc?.cnjNumber ?? "",
    "processo.area": proc?.area ?? "",
    "processo.vara": proc?.vara ?? "",
    "processo.comarca": proc?.comarca ?? "",
    "escritorio.nome": org.name,
    "escritorio.oab": org.letterhead?.oab ?? "",
    "escritorio.cnpj": org.letterhead?.cnpj ?? "",
    "escritorio.endereco": org.letterhead?.address ?? "",
    data,
  };
}

/** Cabeçalho e rodapé do timbrado (HTML), reutilizados no print e no preview. */
export function letterheadHeaderHtml(org: CurrentOrg): string {
  const l = org.letterhead ?? {};
  const primary = org.branding.primary;
  const logo = org.branding.logoUrl ? `<img src="${org.branding.logoUrl}" style="max-height:50px;" />` : "";
  const sub = [l.oab, l.cnpj].filter(Boolean).join(" · ");
  return `<div style="display:flex;align-items:center;gap:14px;border-bottom:3px solid ${primary};padding-bottom:8px;">
    ${logo}<div><div style="font-family:Arial,sans-serif;font-weight:700;font-size:15pt;color:${primary};">${org.name}</div>
    <div style="font-family:Arial,sans-serif;font-size:9pt;color:#555;">${sub}</div></div></div>`;
}

export function letterheadFooterHtml(org: CurrentOrg): string {
  const l = org.letterhead ?? {};
  const footer = [l.address, l.phone, l.email, l.website].filter(Boolean).join(" · ");
  return `<div style="border-top:1px solid #ccc;padding-top:6px;text-align:center;font-family:Arial,sans-serif;font-size:8pt;color:#666;">${footer}</div>`;
}

/**
 * Documento completo no papel timbrado (A4). Usa a técnica de <thead>/<tfoot>:
 * o navegador repete o cabeçalho e o rodapé em TODAS as páginas e reserva o
 * espaço deles automaticamente — o conteúdo nunca sobrepõe o timbrado.
 */
export function renderLetterheadHtml(innerHtml: string, org: CurrentOrg): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>${org.name}</title>
<style>
  @page { size: A4; margin: 1.2cm 2cm; }
  * { box-sizing: border-box; }
  body { font-family: "Times New Roman", Georgia, serif; color:#111; font-size:12pt; line-height:1.6; margin:0; }
  /* thead/tfoot repetem o cabeçalho/rodapé em TODAS as páginas e reservam o espaço deles. */
  table.doc { width:100%; border-collapse:collapse; }
  .doc thead td, .doc tfoot td { padding:0; }
  .doc .space-top { height:16px; }
  .doc .space-bot { height:14px; }
  h1 { text-align:center; font-size:14pt; margin:0 0 20px; }
  p { margin:0 0 12px; }
  /* Preserva os espaços e as linhas em branco que o usuário digitou. */
  .lh-body { white-space: pre-wrap; }
</style></head><body>
  <table class="doc">
    <thead><tr><td>${letterheadHeaderHtml(org)}<div class="space-top"></div></td></tr></thead>
    <tfoot><tr><td><div class="space-bot"></div>${letterheadFooterHtml(org)}</td></tr></tfoot>
    <tbody><tr><td><div class="lh-body">${stripTagWs(innerHtml)}</div></td></tr></tbody>
  </table>
</body></html>`;
}

/** Corpo do documento (só o texto) para o PDF — o timbrado vai como header/footer do Puppeteer. */
export function renderBodyDocHtml(body: string): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><style>
    * { box-sizing: border-box; }
    body { font-family:"Times New Roman", Georgia, serif; font-size:12pt; line-height:1.6; color:#111; margin:0; }
    h1 { text-align:center; font-size:14pt; margin:0 0 20px; }
    p { margin:0 0 12px; }
    .lh-body { white-space: pre-wrap; }
  </style></head><body><div class="lh-body">${stripTagWs(body)}</div></body></html>`;
}

/** Template de cabeçalho para page.pdf (repete no topo de TODA página). */
export function pdfHeaderTemplate(org: CurrentOrg): string {
  const l = org.letterhead ?? {};
  const primary = org.branding.primary;
  const sub = [l.oab, l.cnpj].filter(Boolean).join(" · ");
  const logo = org.branding.logoUrl
    ? `<img src="${org.branding.logoUrl}" style="max-height:34px;margin-right:10px;" />`
    : "";
  return `<div style="width:100%;font-family:Arial,sans-serif;-webkit-print-color-adjust:exact;padding:0 2cm;box-sizing:border-box;">
    <div style="display:flex;align-items:center;border-bottom:2.5px solid ${primary};padding-bottom:5px;">
      ${logo}<div><div style="font-weight:700;font-size:12px;color:${primary};">${org.name}</div>
      <div style="font-size:7.5px;color:#555;">${sub}</div></div>
    </div>
  </div>`;
}

/** Template de rodapé para page.pdf (fixo no rodapé de TODA página, inclusive a última). */
export function pdfFooterTemplate(org: CurrentOrg): string {
  const l = org.letterhead ?? {};
  const footer = [l.address, l.phone, l.email, l.website].filter(Boolean).join(" · ");
  return `<div style="width:100%;font-family:Arial,sans-serif;font-size:7.5px;color:#666;-webkit-print-color-adjust:exact;padding:0 2cm;box-sizing:border-box;text-align:center;">
    <div style="border-top:1px solid #ccc;padding-top:4px;">${footer}</div>
  </div>`;
}

/**
 * Paginação por blocos para o PREVIEW: mede cada bloco (parágrafo/título) numa
 * largura A4 e distribui em páginas de altura útil `contentHeightPx`.
 * Aproximado (não quebra dentro de um parágrafo) — a paginação exata é a do PDF.
 */
export function paginate(bodyHtml: string, contentWidthPx: number, contentHeightPx: number): string[] {
  const measurer = document.createElement("div");
  measurer.style.cssText = `position:absolute;left:-99999px;top:0;visibility:hidden;width:${contentWidthPx}px;font-family:"Times New Roman",Georgia,serif;font-size:12pt;line-height:1.6;`;
  document.body.appendChild(measurer);
  const doc = new DOMParser().parseFromString(`<div>${bodyHtml}</div>`, "text/html");
  const blocks = Array.from(doc.body.firstElementChild?.children ?? []);
  const pages: string[] = [];
  let cur = "";
  let curH = 0;
  for (const block of blocks) {
    const html = block.outerHTML;
    measurer.innerHTML = html;
    const h = measurer.offsetHeight + 4;
    if (curH + h > contentHeightPx && cur) {
      pages.push(cur);
      cur = "";
      curH = 0;
    }
    cur += html;
    curH += h;
  }
  if (cur) pages.push(cur);
  document.body.removeChild(measurer);
  return pages.length ? pages : [bodyHtml];
}

export function openPrint(html: string): void {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
}

/** base64 UTF-8 seguro (para salvar o HTML gerado no GED). */
export function toBase64Utf8(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

/** base64 → Blob (para baixar/abrir PDF vindo do servidor). */
export function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || "application/octet-stream" });
}

/* ───────────────────────── Ficha cadastral do cliente (dossiê) ───────────────────────── */

const POLO_LABEL: Record<string, string> = {
  ativo: "Ativo (cliente é autor)",
  passivo: "Passivo (cliente é réu)",
  outro: "Outro",
};
const PARTY_ROLE_LABEL: Record<string, string> = {
  autor: "Autor",
  reu: "Réu",
  terceiro: "Terceiro",
  adv_contrario: "Advogado contrário",
};
const DOC_CAT_LABEL: Record<string, string> = {
  peticao: "Petição",
  contrato: "Contrato",
  procuracao: "Procuração",
  doc_pessoal: "Doc. pessoal",
  decisao: "Decisão",
  comprovante: "Comprovante",
  parecer: "Parecer",
  outro: "Outro",
};
const SIG_LABEL: Record<string, string> = {
  nao_solicitado: "—",
  pendente: "Aguardando assinatura",
  assinado: "Assinado",
};

function esc(s?: string | null): string {
  return (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function cap(s?: string | null): string {
  if (!s) return "";
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function moneyBr(c?: number | null): string {
  if (c == null) return "—";
  return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function dateBr(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(+d) ? iso : d.toLocaleDateString("pt-BR");
}

/**
 * Ficha cadastral completa do cliente no papel timbrado (o corpo; o timbrado
 * vai como header/footer do Puppeteer via pdfHeaderTemplate/pdfFooterTemplate).
 * Reúne: dados do cliente, todos os processos (detalhes iniciais + partes) e documentos.
 */
export function clientDossierHtml(
  client: Client,
  procs: ProcessDetail[],
  docs: DocumentMeta[],
  org: CurrentOrg,
  generatedAt: string,
): string {
  const primary = org.branding.primary;
  const tipo =
    client.type === "pj" ? "Pessoa jurídica" : client.type === "pf" ? "Pessoa física" : cap(client.type);

  const kv = (k: string, v: string) => `<tr><td class="k">${k}</td><td>${v || "—"}</td></tr>`;
  const dados = `<h2>Dados do cliente</h2><table class="kv">
    ${kv("Nome / Razão social", esc(client.name))}
    ${kv("Tipo", tipo)}
    ${kv("CPF / CNPJ", esc(client.document))}
    ${kv("E-mail", esc(client.email))}
    ${kv("Telefone", esc(client.phone))}
    ${kv("Endereço", esc(client.address))}
  </table>`;

  const cell = (label: string, value: string) =>
    value && value !== "—" ? `<div class="cell"><b>${label}</b>${value}</div>` : "";

  const procCards = procs.length
    ? procs
        .map((p) => {
          const fields = [
            cell("Tribunal", esc(p.court)),
            cell("Comarca", esc(p.comarca)),
            cell("Vara", esc(p.vara)),
            cell("Classe", esc(p.classe)),
            cell("Assunto", esc(p.assunto)),
            cell("Área", cap(p.area)),
            cell("Instância", cap(p.instancia)),
            cell("Fase", cap(p.fase)),
            cell("Polo do cliente", p.polo ? POLO_LABEL[p.polo] ?? cap(p.polo) : ""),
            cell("Valor da causa", p.valueCents != null ? moneyBr(p.valueCents) : ""),
            cell("Distribuição", p.dataDistribuicao ? dateBr(p.dataDistribuicao) : ""),
          ].join("");
          const parties = (p.parties ?? []).length
            ? `<div class="parties"><b>Partes:</b> ${p.parties
                .map(
                  (pt) =>
                    `${PARTY_ROLE_LABEL[pt.role] ?? cap(pt.role)}: ${esc(pt.name)}${pt.document ? ` (${esc(pt.document)})` : ""}`,
                )
                .join("; ")}</div>`
            : "";
          const obs = p.observacoes
            ? `<div class="parties"><b>Observações:</b> ${esc(p.observacoes)}</div>`
            : "";
          return `<div class="proc"><div class="phead"><span class="num">${esc(p.cnjNumber) || "Processo sem número"}</span><span class="tag">${cap(p.status)}</span></div><div class="grid">${fields}</div>${parties}${obs}</div>`;
        })
        .join("")
    : `<p class="muted">Nenhum processo vinculado a este cliente.</p>`;
  const processos = `<h2>Processos (${procs.length})</h2>${procCards}`;

  const docsRows = docs.length
    ? docs
        .map(
          (d) =>
            `<tr><td>${esc(d.name)}</td><td>${DOC_CAT_LABEL[d.category] ?? cap(d.category)}</td><td>${d.editable ? SIG_LABEL[d.signatureStatus ?? "nao_solicitado"] ?? "—" : "—"}</td><td>${dateBr(d.createdAt)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">Nenhum documento emitido para este cliente.</td></tr>`;
  const documentos = `<h2>Documentos (${docs.length})</h2><table class="docs"><thead><tr><th>Documento</th><th>Categoria</th><th>Assinatura</th><th>Emitido em</th></tr></thead><tbody>${docsRows}</tbody></table>`;

  const inner = `<h1>FICHA CADASTRAL DO CLIENTE</h1><div class="subtitle">${esc(org.name)} · Emitida em ${generatedAt}</div>${dados}${processos}${documentos}`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><style>
    * { box-sizing:border-box; }
    body { font-family:"Times New Roman", Georgia, serif; font-size:11pt; line-height:1.5; color:#111; margin:0; }
    h1 { text-align:center; font-size:15pt; margin:0 0 4px; letter-spacing:.5px; }
    .subtitle { text-align:center; font-size:8.5pt; color:#666; margin:0 0 18px; font-family:Arial,sans-serif; }
    h2 { font-family:Arial,sans-serif; font-size:10.5pt; color:${primary}; border-bottom:1.5px solid ${primary}33; padding-bottom:3px; margin:22px 0 10px; text-transform:uppercase; letter-spacing:.4px; }
    table.kv { width:100%; border-collapse:collapse; }
    table.kv td { padding:3px 0; vertical-align:top; font-size:10.5pt; }
    table.kv td.k { width:180px; color:#555; font-family:Arial,sans-serif; font-size:8.5pt; text-transform:uppercase; letter-spacing:.3px; padding-top:5px; }
    .proc { border:1px solid #e2e2e2; border-radius:6px; padding:9px 13px; margin-bottom:11px; page-break-inside:avoid; }
    .phead { display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .proc .num { font-family:Arial,sans-serif; font-weight:700; font-size:10.5pt; }
    .tag { font-family:Arial,sans-serif; font-size:8pt; padding:1px 9px; border-radius:10px; background:${primary}1f; color:${primary}; white-space:nowrap; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:3px 24px; margin-top:7px; }
    .cell { font-size:10pt; }
    .cell b { font-family:Arial,sans-serif; font-weight:400; font-size:7.5pt; color:#888; text-transform:uppercase; letter-spacing:.3px; display:block; }
    .parties { margin-top:7px; font-size:9.5pt; }
    .parties b { font-family:Arial,sans-serif; font-size:8pt; color:#666; }
    table.docs { width:100%; border-collapse:collapse; margin-top:2px; font-size:10pt; }
    table.docs th { text-align:left; font-family:Arial,sans-serif; font-size:8pt; color:#666; text-transform:uppercase; border-bottom:1.5px solid #ccc; padding:4px 6px; }
    table.docs td { padding:4px 6px; border-bottom:1px solid #eee; vertical-align:top; }
    .muted { color:#999; }
  </style></head><body>${inner}</body></html>`;
}
