/**
 * Adapter de ANDAMENTOS — DataJud/CNJ (Base Nacional de Dados do Poder Judiciário).
 * API pública e gratuita. Deriva o tribunal a partir do número CNJ e consulta o
 * endpoint Elasticsearch correspondente.
 *
 * Docs: https://datajud-wiki.cnj.jus.br/api-publica/
 */
export interface Andamento {
  date: string;
  title: string;
  description?: string;
  codigo?: number;
  meta?: { codigo?: number; orgao?: string; complementos?: string[] };
}

export interface AndamentoAdapter {
  name: string;
  configured(): boolean;
  fetchByCnj(cnj: string): Promise<Andamento[]>;
}

// Chave pública publicada pelo CNJ (pode ser sobrescrita por env).
const PUBLIC_KEY = "cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==";
const BASE = "https://api-publica.datajud.cnj.jus.br";

// TR (2 dígitos) → UF, conforme numeração CNJ (Justiça Estadual/Eleitoral).
const UF_BY_TR: Record<number, string> = {
  1: "ac", 2: "al", 3: "ap", 4: "am", 5: "ba", 6: "ce", 7: "df", 8: "es", 9: "go",
  10: "ma", 11: "mt", 12: "ms", 13: "mg", 14: "pa", 15: "pb", 16: "pr", 17: "pe",
  18: "pi", 19: "rj", 20: "rn", 21: "rs", 22: "ro", 23: "rr", 24: "sc", 25: "se",
  26: "sp", 27: "to",
};

/** Deriva o alias do índice DataJud a partir dos 20 dígitos do número CNJ. */
export function aliasFromCnj(digits: string): string {
  const j = digits[13]; // segmento do Judiciário
  const tr = parseInt(digits.slice(14, 16), 10); // tribunal
  switch (j) {
    case "3":
      return "api_publica_stj";
    case "4": // Justiça Federal
      if (tr < 1 || tr > 6) throw new Error(`TRF ${tr} não mapeado`);
      return `api_publica_trf${tr}`;
    case "5": // Justiça do Trabalho (TR=00 → TST)
      return tr === 0 ? "api_publica_tst" : `api_publica_trt${tr}`;
    case "6": // Justiça Eleitoral (TR=00 → TSE)
      if (tr === 0) return "api_publica_tse";
      return `api_publica_tre-${UF_BY_TR[tr] ?? "??"}`;
    case "7":
      return "api_publica_stm";
    case "8": {
      // Justiça Estadual
      const uf = UF_BY_TR[tr];
      if (!uf) throw new Error(`TJ (TR ${tr}) não mapeado`);
      return uf === "df" ? "api_publica_tjdft" : `api_publica_tj${uf}`;
    }
    case "9": {
      // Justiça Militar Estadual
      const map: Record<number, string> = { 13: "tjmmg", 21: "tjmrs", 26: "tjmsp" };
      const a = map[tr];
      if (!a) throw new Error(`Justiça Militar (TR ${tr}) não mapeada`);
      return `api_publica_${a}`;
    }
    default:
      throw new Error(`Segmento ${j} sem endpoint público no DataJud`);
  }
}

interface DataJudMovimento {
  codigo?: number;
  nome?: string;
  dataHora?: string;
  complementosTabelados?: { codigo?: number; descricao?: string; valor?: number; nome?: string }[];
  orgaoJulgador?: { codigo?: string; nome?: string };
}

export const dataJudAdapter: AndamentoAdapter = {
  name: "datajud",
  configured() {
    return true; // chave pública embutida
  },
  async fetchByCnj(cnj: string): Promise<Andamento[]> {
    const digits = cnj.replace(/\D/g, "");
    if (digits.length !== 20) {
      throw new Error("Número CNJ inválido (esperado 20 dígitos).");
    }
    const alias = aliasFromCnj(digits);
    const key = process.env.DATAJUD_API_KEY || PUBLIC_KEY;

    const resp = await fetch(`${BASE}/${alias}/_search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `APIKey ${key}` },
      body: JSON.stringify({ query: { match: { numeroProcesso: digits } }, size: 1 }),
    });
    if (!resp.ok) {
      throw new Error(`DataJud respondeu ${resp.status} (${alias})`);
    }
    const data = (await resp.json()) as {
      hits?: { hits?: { _source?: { movimentos?: DataJudMovimento[] } }[] };
    };
    const src = data.hits?.hits?.[0]?._source;
    if (!src) return [];
    const movs = Array.isArray(src.movimentos) ? src.movimentos : [];
    return movs
      .filter((m) => m.dataHora && m.nome)
      .map((m) => {
        const orgao = m.orgaoJulgador?.nome;
        const complementos = (m.complementosTabelados ?? [])
          .map((c) => c.nome || c.descricao)
          .filter((x): x is string => !!x);
        const descParts = [
          orgao ? `Órgão: ${orgao}` : null,
          complementos.length ? complementos.join("; ") : null,
        ].filter(Boolean) as string[];
        return {
          date: m.dataHora as string,
          title: m.nome as string,
          codigo: m.codigo,
          description: descParts.length ? descParts.join(" · ") : undefined,
          meta: { codigo: m.codigo, orgao, complementos },
        };
      });
  },
};
