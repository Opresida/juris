import type { OrgBranding } from "../../shared/schema";

/**
 * "Casca" de marca do e-mail — WHITELABEL.
 * Diferente do IDASAM (onde o shell era hardcoded verde), aqui a identidade
 * vem do branding do tenant: cada escritório envia e-mail com a própria marca.
 */
export function wrapEmailHtml(bodyHtml: string, branding: OrgBranding, orgName: string): string {
  const primary = branding.primary || "#1a2b4a";
  const fg = branding.foreground || "#1f2937";
  const header = branding.logoUrl
    ? `<img src="${branding.logoUrl}" alt="${orgName}" style="max-height:40px;" />`
    : `<span style="font-family:${branding.fontHeading};font-size:20px;font-weight:700;color:#ffffff;letter-spacing:.5px;">${orgName}</span>`;

  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f4f5f7;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;font-family:${branding.fontBody};">
        <tr><td style="background:${primary};padding:20px 28px;">${header}</td></tr>
        <tr><td style="padding:28px;color:${fg};font-size:15px;line-height:1.6;">${bodyHtml}</td></tr>
        <tr><td style="padding:18px 28px;background:#f0f1f3;color:#8a94a6;font-size:12px;line-height:1.5;">
          ${orgName}<br/>Mensagem institucional. Este é um informativo — não responda a este e-mail.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}
