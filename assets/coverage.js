// Cobertura real dos métodos de valuation de ações.
//
// Antes, `neonRequest()` respondia `/coverage` com lista vazia fixa e a
// tela de metodologias fabricava um cartão "SIMULAÇÃO" para cada método,
// sem nunca bloquear um cálculo por falta de dados — contra o contrato
// com o Robô. Agora a cobertura é calculada a partir dos dados que o
// Neon de fato devolve para o ticker (`fundamentos` +
// `indicadores_valuation` + cotação) e cada método só fica DISPONIVEL
// quando os insumos que o próprio cartão exige existem.
//
// As regras aqui espelham exatamente os guardas dos cartões em
// `workspace.js` (searchMethods): se a cobertura diz DISPONIVEL, o
// cartão calcula; se diz DADOS_INSUFICIENTES, o cartão mostra o bloqueio
// com os campos ausentes. Qualquer divergência entre os dois lugares é
// um defeito — os testes travam as duas pontas com as mesmas fixtures
// (incluindo os valores reais do Neon para ITUB4 e SANB4 em 10/12/2026).

export const METODOS_VALUATION = {
  GRAHAM: "Graham",
  BAZIN: "Bazin",
  GORDON_DDM: "Gordon",
  LUCRO_PROJETADO: "Projeção de lucros",
  PETER_LYNCH_PEG: "Peter Lynch",
  MULTIPLOS_PARES: "Múltiplos do setor",
  FLUXO_CAIXA_DESCONTADO: "Fluxo de caixa descontado (DCF)",
};

const chave = value => String(value ?? "").toUpperCase();
const numero = value => {
  // Number(null) é 0 — sem este guarda, uma linha com valor nulo no Neon
  // contaria como zero e, pior, como presente (ex.: ROE nulo dado como
  // existente no DCF).
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
const isAnual = row => ["ANUAL", "DFP"].includes(chave(row.periodicidade));

// Linhas anuais com valor numérico, ordenadas pelo fim do período.
// O Neon grava indicador/métrica em minúsculas ("lpa", "lucro_liquido");
// a comparação é insensível a maiúsculas/minúsculas.
function linhasAnuais(rows) {
  return (rows || [])
    .filter(row => isAnual(row) && numero(row.valor) != null)
    .sort((a, b) => String(a.periodo_fim).localeCompare(String(b.periodo_fim)));
}
function serieIndicador(derived, indicador) {
  return linhasAnuais(derived).filter(row => chave(row.indicador) === indicador);
}
function serieFato(facts, metrica) {
  return linhasAnuais(facts).filter(row => chave(row.metrica) === metrica);
}
const ultimo = rows => (rows.length ? rows[rows.length - 1] : null);
const valorDe = row => (row ? numero(row.valor) : null);

// Avalia a cobertura dos 7 métodos para um ticker, a partir das linhas
// brutas do Neon. `derived` são as linhas de `indicadores_valuation`,
// `facts` as de `fundamentos`, `price`/`pl` vêm da cotação mais recente.
// Devolve sempre 7 linhas — nunca lista vazia: sem dados, todos os
// métodos voltam como DADOS_INSUFICIENTES com os campos ausentes.
export function avaliarCobertura({ derived = [], facts = [], price = null, pl = null } = {}) {
  const lpaSerie = serieIndicador(derived, "LPA");
  const lpa = ultimo(lpaSerie);
  const lpaValor = valorDe(lpa);
  // O VPA acompanha o período do LPA, como em `stockValuationIndicators`
  // e no cartão do Graham; sem VPA nesse período, usa o anual mais recente.
  const vpaMesmoPeriodo = lpa
    ? serieIndicador(derived, "VPA").find(row => String(row.periodo_fim) === String(lpa.periodo_fim))
    : null;
  const vpaValor = valorDe(vpaMesmoPeriodo || ultimo(serieIndicador(derived, "VPA")));
  const dpaValor = valorDe(ultimo(serieIndicador(derived, "DPA")));
  const payoutSerie = serieIndicador(derived, "PAYOUT");
  const roeValor = valorDe(ultimo(serieIndicador(derived, "ROE")));
  const llSerie = serieFato(facts, "LUCRO_LIQUIDO");
  const acoesValor = valorDe(ultimo(serieFato(facts, "ACOES_CIRCULACAO_EX_TESOURARIA")));
  const lpaMedia5 = lpaSerie.length
    ? lpaSerie.slice(-5).reduce((soma, row) => soma + numero(row.valor), 0) / Math.min(5, lpaSerie.length)
    : null;
  const preco = numero(price);
  const plValor = numero(pl);
  const anosDisponiveis = new Set(linhasAnuais(derived).map(row => String(row.periodo_fim).slice(0, 4))).size;

  // Cada regra espelha o guarda do cartão correspondente em workspace.js.
  const regras = {
    GRAHAM: {
      ok: lpaValor > 0 && vpaValor > 0,
      faltam: [...(lpaValor > 0 ? [] : ["LPA anual"]), ...(vpaValor > 0 ? [] : ["VPA anual"])],
    },
    BAZIN: {
      ok: dpaValor > 0,
      faltam: dpaValor > 0 ? [] : ["DPA anual"],
    },
    GORDON_DDM: {
      ok: dpaValor > 0,
      faltam: dpaValor > 0 ? [] : ["DPA anual"],
    },
    LUCRO_PROJETADO: {
      ok: lpaSerie.length >= 2 && lpaMedia5 > 0,
      faltam:
        lpaSerie.length < 2
          ? ["série de LPA anual (mín. 2 exercícios)"]
          : lpaMedia5 > 0
            ? []
            : ["LPA médio dos últimos 5 exercícios positivo"],
    },
    PETER_LYNCH_PEG: {
      // O índice usa o P/L da cotação quando existe (o mesmo P/L que a
      // ficha mostra); sem ele, usa preço ÷ LPA anual.
      ok: plValor > 0 || (lpaValor > 0 && preco > 0),
      faltam: plValor > 0 || (lpaValor > 0 && preco > 0) ? [] : ["P/L (cotação ou LPA anual + preço)"],
    },
    MULTIPLOS_PARES: {
      ok: lpaValor > 0 && vpaValor > 0,
      faltam: [...(lpaValor > 0 ? [] : ["LPA anual"]), ...(vpaValor > 0 ? [] : ["VPA anual"])],
    },
    FLUXO_CAIXA_DESCONTADO: {
      ok: llSerie.length >= 1 && roeValor != null && payoutSerie.length >= 1 && acoesValor != null,
      faltam: [
        ...(llSerie.length >= 1 ? [] : ["lucro líquido anual"]),
        ...(roeValor != null ? [] : ["ROE anual"]),
        ...(payoutSerie.length >= 1 ? [] : ["payout anual"]),
        ...(acoesValor != null ? [] : ["ações ex-tesouraria"]),
      ],
    },
  };

  return Object.keys(METODOS_VALUATION).map(metodo => {
    const regra = regras[metodo];
    return {
      metodo,
      classe: "ACAO",
      status: regra.ok ? "DISPONIVEL" : "DADOS_INSUFICIENTES",
      anos_disponiveis: anosDisponiveis,
      campos_ausentes: regra.faltam,
      observacao: regra.ok
        ? "Dados do Neon (fundamentos + indicadores_valuation)."
        : "Dados do Neon (fundamentos + indicadores_valuation). Falta: " + regra.faltam.join("; ") + ".",
    };
  });
}
