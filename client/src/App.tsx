import { Routes, Route, Navigate } from "react-router-dom";
import { type ReactNode } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { BrandingProvider } from "./context/BrandingContext";
import { ConfirmProvider } from "./context/ConfirmContext";
import { AppLayout } from "./components/AppLayout";
import { PortalLayout } from "./components/PortalLayout";
import { ComingSoon } from "./components/ComingSoon";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import ClientList from "./pages/clientes/ClientList";
import ClientDetail from "./pages/clientes/ClientDetail";
import ProcessList from "./pages/processos/ProcessList";
import ProcessDetail from "./pages/processos/ProcessDetail";
import PrazosPage from "./pages/prazos/PrazosPage";
import AudienciasPage from "./pages/audiencias/AudienciasPage";
import SigningPage from "./pages/SigningPage";
import DocumentosPage from "./pages/documentos/DocumentosPage";
import FinanceiroPage from "./pages/financeiro/FinanceiroPage";
import ConsultivoPage from "./pages/consultivo/ConsultivoPage";
import PortalHome from "./pages/portal/PortalHome";
import PortalProcessos from "./pages/portal/PortalProcessos";
import PortalProcessoDetail from "./pages/portal/PortalProcessoDetail";
import PortalDocumentos from "./pages/portal/PortalDocumentos";
import PortalFinanceiro from "./pages/portal/PortalFinanceiro";
import PortalConsultivo from "./pages/portal/PortalConsultivo";
import PortalConsultaDetail from "./pages/portal/PortalConsultaDetail";

function useActiveRole() {
  const { orgs, activeOrgSlug } = useAuth();
  return orgs.find((o) => o.slug === activeOrgSlug)?.role;
}

/** Área interna (equipe do escritório). Cliente é redirecionado ao portal. */
function Protected({ children }: { children: ReactNode }) {
  const { token, activeOrgSlug } = useAuth();
  const role = useActiveRole();
  if (!token || !activeOrgSlug) return <Navigate to="/login" replace />;
  if (role === "cliente") return <Navigate to="/portal" replace />;
  return <BrandingProvider>{children}</BrandingProvider>;
}

/** Portal do cliente. Equipe é redirecionada à área interna. */
function ProtectedPortal({ children }: { children: ReactNode }) {
  const { token, activeOrgSlug } = useAuth();
  const role = useActiveRole();
  if (!token || !activeOrgSlug) return <Navigate to="/login" replace />;
  if (role && role !== "cliente") return <Navigate to="/" replace />;
  return <BrandingProvider>{children}</BrandingProvider>;
}

export default function App() {
  return (
    <AuthProvider>
      <ConfirmProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/assinar/:token" element={<SigningPage />} />

          {/* Área interna do escritório */}
          <Route
            path="/"
            element={
              <Protected>
                <AppLayout />
              </Protected>
            }
          >
            <Route index element={<Overview />} />
            <Route path="processos" element={<ProcessList />} />
            <Route path="processos/:id" element={<ProcessDetail />} />
            <Route path="clientes" element={<ClientList />} />
            <Route path="clientes/:id" element={<ClientDetail />} />
            <Route path="prazos" element={<PrazosPage />} />
            <Route path="audiencias" element={<AudienciasPage />} />
            <Route path="documentos" element={<DocumentosPage />} />
            <Route path="financeiro" element={<FinanceiroPage />} />
            <Route path="consultivo" element={<ConsultivoPage />} />
            <Route path="*" element={<ComingSoon />} />
          </Route>

          {/* Portal do cliente (papel "cliente") */}
          <Route
            path="/portal"
            element={
              <ProtectedPortal>
                <PortalLayout />
              </ProtectedPortal>
            }
          >
            <Route index element={<PortalHome />} />
            <Route path="processos" element={<PortalProcessos />} />
            <Route path="processos/:id" element={<PortalProcessoDetail />} />
            <Route path="documentos" element={<PortalDocumentos />} />
            <Route path="financeiro" element={<PortalFinanceiro />} />
            <Route path="consultivo" element={<PortalConsultivo />} />
            <Route path="consultivo/:id" element={<PortalConsultaDetail />} />
            <Route path="*" element={<Navigate to="/portal" replace />} />
          </Route>
        </Routes>
      </ConfirmProvider>
    </AuthProvider>
  );
}
