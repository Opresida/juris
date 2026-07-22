/**
 * Renderização de HTML → PDF com Chromium headless (Puppeteer).
 * O HTML já vem no papel timbrado (cabeçalho/rodapé por thead/tfoot + @page),
 * então o PDF sai vetorial, com texto selecionável e paginação correta.
 */
import puppeteer, { type Browser } from "puppeteer";

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      // Em container (Render/Docker) usamos o Chromium do sistema via env;
      // local (dev) cai no Chromium que o Puppeteer baixa por padrão.
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    });
  }
  return browserPromise;
}

export async function htmlToPdf(
  html: string,
  opts?: { headerTemplate?: string; footerTemplate?: string },
): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    const hf = opts?.headerTemplate !== undefined || opts?.footerTemplate !== undefined;
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      // Cabeçalho/rodapé nativos: repetem em toda página e ficam fixos no topo/rodapé.
      displayHeaderFooter: hf,
      headerTemplate: opts?.headerTemplate ?? "<span></span>",
      footerTemplate: opts?.footerTemplate ?? "<span></span>",
      margin: hf ? { top: "3cm", bottom: "2.4cm", left: "2cm", right: "2cm" } : undefined,
      preferCSSPageSize: !hf,
    });
    return Buffer.from(bytes);
  } finally {
    await page.close();
  }
}
