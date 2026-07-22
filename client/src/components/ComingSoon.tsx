import { useLocation } from "react-router-dom";
import { MODULES } from "../lib/modules";
import { PageHeader, Card } from "./ui/primitives";

export function ComingSoon() {
  const { pathname } = useLocation();
  const mod = MODULES.find((m) => m.path === pathname);
  return (
    <>
      <PageHeader title={mod?.label ?? "Módulo"} subtitle="Em construção" />
      <Card>
        <p className="text-sm text-gray-500">
          Este módulo faz parte do roadmap do JURIS e ainda não foi construído. Estamos desenvolvendo
          módulo a módulo — <strong>Processos</strong> e <strong>Clientes</strong> já estão ativos.
        </p>
      </Card>
    </>
  );
}
