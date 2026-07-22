import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { OrgRef } from "../lib/types";

export default function Login() {
  const { login, selectOrg } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("socio@silva.adv.br");
  const [password, setPassword] = useState("senha1234");
  const [pending, setPending] = useState<OrgRef[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const list = await login(email, password);
      if (list.length <= 1) navigate(list[0]?.role === "cliente" ? "/portal" : "/");
      else setPending(list);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function choose(slug: string) {
    selectOrg(slug);
    const role = pending?.find((o) => o.slug === slug)?.role;
    navigate(role === "cliente" ? "/portal" : "/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#0e1a30" }}>
      <div
        className="w-full max-w-sm rounded-2xl p-8"
        style={{ background: "#ffffff", boxShadow: "0 20px 60px rgba(0,0,0,.35)" }}
      >
        <div className="mb-6">
          <div className="text-2xl font-bold tracking-tight" style={{ color: "#12305a" }}>
            JURIS
          </div>
          <div className="text-sm text-gray-500">Plataforma jurídica · MAZARI</div>
        </div>

        {!pending ? (
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-600">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Senha</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
                required
              />
            </div>
            {error && <div className="text-sm text-red-600">{error}</div>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg py-2 text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "#12305a" }}
            >
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="text-sm text-gray-600">Escolha o escritório:</div>
            {pending.map((o) => (
              <button
                key={o.orgId}
                onClick={() => choose(o.slug)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-left text-sm hover:border-gray-400"
              >
                <span className="font-medium">{o.name}</span>
                <span className="ml-2 text-xs text-gray-400">{o.role}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
