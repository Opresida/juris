import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

interface PublicOrg {
  name: string;
  branding: { primary: string; logoUrl?: string };
  letterhead?: { oab?: string; cnpj?: string; address?: string; phone?: string; email?: string; website?: string } | null;
}
interface PublicDoc {
  name: string;
  status: string;
  signedAt?: string | null;
  signerName?: string | null;
  contentBase64: string;
  org: PublicOrg | null;
}

function decodeUtf8(base64: string) {
  return decodeURIComponent(escape(atob(base64)));
}

export default function SigningPage() {
  const { token } = useParams();
  const [doc, setDoc] = useState<PublicDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [signing, setSigning] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/public/sign/${token}`)
      .then(async (r) => {
        if (!r.ok) {
          setError((await r.json().catch(() => ({}))).error || "Link inválido.");
          return;
        }
        setDoc(await r.json());
      })
      .catch(() => setError("Falha ao carregar o documento."));
  }, [token]);

  function getGeo(): Promise<{ lat?: number; lng?: number; accuracy?: number } | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        () => resolve(null),
        { timeout: 8000 },
      );
    });
  }

  async function sign() {
    setSigning(true);
    setError(null);
    try {
      const geo = await getGeo();
      const r = await fetch(`/api/public/sign/${token}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signerName: name, geo }),
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error || "Não foi possível assinar.");
        return;
      }
      setDone(true);
    } catch {
      setError("Falha ao assinar.");
    } finally {
      setSigning(false);
    }
  }

  if (error && !doc)
    return <Centered><p className="text-sm text-red-600">{error}</p></Centered>;
  if (!doc) return <Centered><p className="text-sm text-gray-500">Carregando…</p></Centered>;

  const primary = doc.org?.branding.primary ?? "#1f3d34";
  const l = doc.org?.letterhead ?? {};
  const alreadySigned = doc.status === "assinado" || done;

  return (
    <div style={{ minHeight: "100vh", background: "#e9eaec", padding: "24px 12px" }}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        {/* Documento no timbrado */}
        <div style={{ background: "#fff", boxShadow: "0 2px 16px rgba(0,0,0,.15)", padding: "40px 56px", fontFamily: '"Times New Roman", Georgia, serif', fontSize: "12pt", color: "#111" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, borderBottom: `3px solid ${primary}`, paddingBottom: 8, marginBottom: 24 }}>
            {doc.org?.branding.logoUrl && <img src={doc.org.branding.logoUrl} style={{ maxHeight: 44 }} alt="" />}
            <div>
              <div style={{ fontFamily: "Arial, sans-serif", fontWeight: 700, fontSize: "15pt", color: primary }}>{doc.org?.name}</div>
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: "9pt", color: "#555" }}>
                {[l.oab, l.cnpj].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: decodeUtf8(doc.contentBase64) }} />
          <div style={{ borderTop: "1px solid #ccc", marginTop: 24, paddingTop: 6, fontFamily: "Arial, sans-serif", fontSize: "8pt", color: "#666", textAlign: "center" }}>
            {[l.address, l.phone, l.email, l.website].filter(Boolean).join(" · ")}
          </div>
        </div>

        {/* Bloco de assinatura */}
        <div style={{ background: "#fff", boxShadow: "0 2px 16px rgba(0,0,0,.15)", borderRadius: 12, padding: 24, marginTop: 20, fontFamily: "system-ui, sans-serif" }}>
          {alreadySigned ? (
            <div>
              <div style={{ fontWeight: 700, color: primary }}>✓ Documento assinado</div>
              <p style={{ fontSize: 13, color: "#555", marginTop: 6 }}>
                {done ? "Sua assinatura foi registrada com sucesso." : `Assinado por ${doc.signerName ?? "—"}.`}
              </p>
            </div>
          ) : (
            <div>
              <div style={{ fontWeight: 700, color: "#222" }}>Assinar documento</div>
              <p style={{ fontSize: 12, color: "#777", marginTop: 4 }}>
                Confirme seu nome e aceite os termos para assinar eletronicamente.
              </p>
              <input
                placeholder="Seu nome completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ width: "100%", marginTop: 12, padding: "10px 12px", border: "1px solid #ccc", borderRadius: 8, fontSize: 14 }}
              />
              <label style={{ display: "flex", gap: 8, marginTop: 12, fontSize: 12, color: "#555", alignItems: "flex-start", cursor: "pointer" }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
                <span>
                  Li o documento e concordo com seu conteúdo. Reconheço a validade jurídica desta assinatura eletrônica
                  (art. 10, §2º, da MP 2.200-2/2001), autorizando o registro do meu nome, IP, data/hora e localização (GPS).
                </span>
              </label>
              {error && <p style={{ color: "#c0261d", fontSize: 13, marginTop: 10 }}>{error}</p>}
              <button
                onClick={sign}
                disabled={signing || !name.trim() || !consent}
                style={{ marginTop: 14, width: "100%", padding: "11px", borderRadius: 8, background: primary, color: "#fff", fontWeight: 600, fontSize: 14, border: "none", cursor: signing || !name.trim() || !consent ? "not-allowed" : "pointer", opacity: signing || !name.trim() || !consent ? 0.6 : 1 }}
              >
                {signing ? "Assinando…" : "Assinar documento"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#e9eaec" }}>
      {children}
    </div>
  );
}
