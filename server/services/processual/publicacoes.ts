/**
 * Adapter de PUBLICAÇÕES / INTIMAÇÕES. Provider comercial a definir
 * (Judit / Escavador / Codilo) — cada um cobra por OAB monitorada.
 * Requer chave. Até a fiação, a captura é manual pela UI.
 */
export interface PublicacaoCapturada {
  date: string;
  content: string;
  cnj?: string;
  oab?: string;
}

export interface PublicacoesAdapter {
  name: string;
  configured(): boolean;
  fetchNew(oab: string): Promise<PublicacaoCapturada[]>;
}

export const publicacoesAdapter: PublicacoesAdapter = {
  name: process.env.PUBLICACOES_PROVIDER ?? "manual",
  configured() {
    return !!process.env.PUBLICACOES_API_KEY;
  },
  async fetchNew(_oab: string) {
    if (!this.configured()) {
      throw new Error("Provider de publicações não configurado (Judit/Escavador/Codilo).");
    }
    throw new Error("Integração de publicações pendente de fiação (adapter pronto).");
  },
};
