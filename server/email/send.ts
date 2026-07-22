/**
 * Envio de e-mail provider-agnóstico (herdado do IDASAM):
 * primário SMTP (Nodemailer); fallback Resend quando SMTP_HOST não está setado.
 *
 * TODO (Fase SaaS): fila + retry. Hoje o envio é direto e engole erro do provider
 * (retorna false), o que é ok para baixo volume mas arriscado em massa.
 */
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import "dotenv/config";
import { renderTemplate, markdownToHtml } from "./templates";
import { wrapEmailHtml } from "./shell";
import type { OrgBranding } from "../../shared/schema";

const SMTP_HOST = process.env.SMTP_HOST;
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || "JURIS <no-reply@exemplo.com.br>";
export const EMAIL_ENABLED = !!(SMTP_HOST || RESEND_API_KEY);

export interface EmailAttachment {
  filename: string;
  /** Conteúdo em base64 (ex.: PDF em papel timbrado). */
  content: string;
}

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
  from?: string;
}

let transporter: Transporter | null = null;
function getSmtpTransporter(): Transporter | null {
  if (!SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const from = input.from || EMAIL_FROM;
  const to = Array.isArray(input.to) ? input.to : [input.to];

  if (!EMAIL_ENABLED) {
    console.warn(`[email] desabilitado (sem SMTP/Resend) — simulando envio: "${input.subject}"`);
    return false;
  }

  try {
    const smtp = getSmtpTransporter();
    if (smtp) {
      const info = await smtp.sendMail({
        from,
        to,
        subject: input.subject,
        html: input.html,
        attachments: input.attachments?.map((a) => ({
          filename: a.filename,
          content: Buffer.from(a.content, "base64"),
        })),
      });
      return info.accepted.length > 0;
    }

    const resend = new Resend(RESEND_API_KEY);
    const result = await resend.emails.send({
      from,
      to,
      subject: input.subject,
      html: input.html,
      attachments: input.attachments,
    });
    return !result.error;
  } catch (err) {
    console.error(`[email] falha no envio: ${(err as Error).message}`);
    return false;
  }
}

/** Envia a partir de um template do tenant + vars, com a casca de marca do escritório. */
export async function sendTemplatedEmail(opts: {
  to: string | string[];
  subject: string;
  body: string;
  format: "markdown" | "html";
  vars?: Record<string, string>;
  branding: OrgBranding;
  orgName: string;
  attachments?: EmailAttachment[];
}): Promise<boolean> {
  const vars = opts.vars ?? {};
  const rendered = renderTemplate(opts.body, vars);
  const inner = opts.format === "markdown" ? markdownToHtml(rendered) : rendered;
  const html = wrapEmailHtml(inner, opts.branding, opts.orgName);
  const subject = renderTemplate(opts.subject, vars);
  return sendEmail({ to: opts.to, subject, html, attachments: opts.attachments });
}
