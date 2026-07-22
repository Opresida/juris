import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/primitives";
import { TextareaField } from "./ui/Field";
import type { AdvisoryMessage } from "../lib/types";

/**
 * Conversa (thread) de uma matéria consultiva — reutilizada pelo escritório e pelo cliente.
 * `base` = "/advisory" (escritório) ou "/portal/advisory" (cliente).
 * `mySide` = de que lado estou, para alinhar/rotular as mensagens.
 */
export function AdvisoryThread({
  base,
  matterId,
  mySide,
  onPosted,
}: {
  base: string;
  matterId: string;
  mySide: "cliente" | "escritorio";
  onPosted?: () => void;
}) {
  const { activeOrgSlug } = useAuth();
  const [messages, setMessages] = useState<AdvisoryMessage[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  function load() {
    if (!activeOrgSlug) return;
    api<{ messages: AdvisoryMessage[] }>(`${base}/${matterId}`, { orgSlug: activeOrgSlug })
      .then((r) => setMessages(r.messages ?? []))
      .catch(() => {});
  }
  useEffect(load, [base, matterId, activeOrgSlug]);

  async function send() {
    if (!body.trim()) return;
    setSending(true);
    try {
      await api(`${base}/${matterId}/messages`, { method: "POST", orgSlug: activeOrgSlug, body: { body: body.trim() } });
      setBody("");
      load();
      onPosted?.();
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="space-y-2">
        {messages.length === 0 && <p className="text-xs text-gray-400">Sem mensagens ainda.</p>}
        {messages.map((m) => {
          const mine = m.side === mySide;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className="max-w-[85%] rounded-2xl px-3 py-2 text-sm"
                style={{
                  background: mine ? "var(--wl-primary)" : "var(--wl-card)",
                  color: mine ? "#fff" : "var(--wl-fg)",
                  border: mine ? "none" : "1px solid rgba(0,0,0,.08)",
                }}
              >
                <div className="mb-0.5 text-[10px] uppercase tracking-wide" style={{ color: mine ? "rgba(255,255,255,.7)" : "#999" }}>
                  {mine ? "Você" : m.side === "cliente" ? "Cliente" : "Escritório"}
                </div>
                <div style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
                <div className="mt-1 text-[10px]" style={{ color: mine ? "rgba(255,255,255,.6)" : "#aaa" }}>
                  {new Date(m.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3">
        <TextareaField
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder={mySide === "escritorio" ? "Escreva a resposta ao cliente…" : "Escreva sua mensagem…"}
        />
        <Button onClick={send} disabled={sending || !body.trim()} className="mt-2 w-full">
          {sending ? "Enviando…" : mySide === "escritorio" ? "Responder ao cliente" : "Enviar mensagem"}
        </Button>
      </div>
    </div>
  );
}
