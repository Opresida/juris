/** Fonte única do menu do dashboard. Sidebar e rotas leem daqui.
 *  `key` casa com a feature flag da org (exceto os `__` sempre visíveis). */
export interface ModuleDef {
  key: string;
  label: string;
  path: string;
  icon: string;
  status: "ready" | "soon";
}

export const MODULES: ModuleDef[] = [
  { key: "__overview", label: "Visão geral", path: "/", icon: "home", status: "ready" },
  { key: "processos", label: "Processos", path: "/processos", icon: "processos", status: "ready" },
  { key: "clientes", label: "Clientes", path: "/clientes", icon: "clientes", status: "ready" },
  { key: "prazos", label: "Prazos & Publicações", path: "/prazos", icon: "prazos", status: "ready" },
  { key: "audiencias", label: "Audiências", path: "/audiencias", icon: "audiencias", status: "ready" },
  { key: "documentos", label: "Documentos", path: "/documentos", icon: "documentos", status: "ready" },
  { key: "financeiro", label: "Financeiro", path: "/financeiro", icon: "financeiro", status: "ready" },
  { key: "consultivo", label: "Consultivo", path: "/consultivo", icon: "consultivo", status: "ready" },
  { key: "correspondentes", label: "Correspondentes", path: "/correspondentes", icon: "correspondentes", status: "soon" },
  { key: "conflito_interesses", label: "Conflito de Interesses", path: "/conflito", icon: "conflito_interesses", status: "soon" },
  { key: "comunicacao", label: "Comunicação", path: "/comunicacao", icon: "comunicacao", status: "soon" },
  { key: "ia", label: "IA Jurídica", path: "/ia", icon: "ia", status: "soon" },
  { key: "jurimetria", label: "Jurimetria & BI", path: "/jurimetria", icon: "jurimetria", status: "soon" },
  { key: "portal_cliente", label: "Portal do Cliente", path: "/portal", icon: "portal_cliente", status: "soon" },
];
