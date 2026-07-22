import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useBranding } from "../context/BrandingContext";
import { api } from "../lib/api";
import { Card, PageHeader } from "../components/ui/primitives";
import { Icon } from "../components/ui/icons";
import type { Client, ProcessRow } from "../lib/types";

export default function Overview() {
  const { activeOrgSlug } = useAuth();
  const org = useBranding();
  const [clients, setClients] = useState<Client[]>([]);
  const [procs, setProcs] = useState<ProcessRow[]>([]);

  useEffect(() => {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setClients).catch(() => {});
    api<ProcessRow[]>("/processes", { orgSlug: activeOrgSlug }).then(setProcs).catch(() => {});
  }, [activeOrgSlug]);

  const ativos = procs.filter((p) => p.status === "ativo").length;
  const tiles = [
    { icon: "processos", label: "Processos ativos", value: String(ativos) },
    { icon: "clientes", label: "Clientes", value: String(clients.length) },
    { icon: "prazos", label: "Prazos esta semana", value: "—" },
  ];

  return (
    <>
      <PageHeader title={org.name} subtitle="Visão geral do escritório" />
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label}>
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{
                  background: "color-mix(in srgb, var(--wl-primary) 12%, transparent)",
                  color: "var(--wl-primary)",
                }}
              >
                <Icon name={t.icon} />
              </div>
              <div>
                <div className="text-2xl font-bold" style={{ color: "var(--wl-fg)" }}>
                  {t.value}
                </div>
                <div className="text-xs text-gray-500">{t.label}</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <p className="mt-6 text-xs text-gray-400">
        Dados filtrados por <code>orgId</code> no servidor — este escritório nunca enxerga dados de
        outro tenant.
      </p>
    </>
  );
}
