// Fluxo de Caixa Descontado (DCF) no modelo do Ward (ward.app.br).
//
// O DCF do Ward projeta o LUCRO LÍQUIDO (não FCFF/FCFE) e desconta cada
// ano à taxa escolhida, somando o valor presente do perpétuo. Referência:
// transcrição da auditoria de 08/12/2026, seção 6.5 — os prints originais
// do Ward não foram localizados no workspace, então nenhum detalhe além
// do transcrito foi assumido.
//
// Fórmulas (todas as taxas em pontos percentuais, ex.: 6,60 e 32,24):
//   crescimento esperado g = ROE × (1 − payout médio)
//     Verificado contra a transcrição: BBAS3 6,60% × (1 − 32,24%) = 4,47% e
//     SANB4 10,24% × (1 − 65,67%) = 3,52% — os dois batem até a 2ª casa.
//   lucro projetado no ano t: LL_t = LL_0 × (1 + g)^t
//   VPL do ano t: LL_t / (1 + r)^t
//   valor terminal (perpétuo): TV = LL_n × (1 + g_perp) / (r − g_perp)
//   valor total = soma dos VPLs + TV / (1 + r)^n
//   preço por ação = valor total / ações ex-tesouraria
//   upside/downside = preço por ação / cotação − 1
//
// Divergência documentada (não forçada): com as premissas transcritas do
// Ward para o BBAS3 (ROE 6,60%, payout 32,24%, r 20%, perpétuo 3%) e o
// lucro líquido 2025 do Neon (R$ 13,70 bi), este modelo dá preço
// R$ 15,34 e perpétuo R$ 103,3 bi, contra R$ 14,36 e R$ 80,4 bi
// transcritos do print — o upside fica perto (−3,15% aqui, −2,71% no
// Ward), mas os agregados não se reproduzem exatamente. A transcrição não
// registra o ano-base do lucro, o nº de ações nem a data da cotação do
// print, então a diferença é de instantâneo/insumo, não da fórmula: a
// derivação do crescimento bate exatamente nos dois exemplos.

export function derivarCrescimento(roePercent, payoutPercent) {
  if (!Number.isFinite(roePercent) || !Number.isFinite(payoutPercent)) return null;
  return roePercent * (1 - payoutPercent / 100);
}

export function upsideDownside(precoAcao, cotacao) {
  if (!Number.isFinite(precoAcao) || !Number.isFinite(cotacao) || cotacao <= 0) return null;
  return (precoAcao / cotacao - 1) * 100;
}

// Entradas em R$ e pontos percentuais. Retorna null quando as premissas
// são inválidas (lucro ou ações sem valor, taxa de desconto menor ou
// igual ao crescimento do perpétuo, horizonte fora de 1–10 anos).
export function calcularDCF({ lucroBase, crescimentoPercent, descontoPercent, crescimentoPerpetuoPercent = 3, anos = 5, acoes }) {
  const r = Number(descontoPercent) / 100;
  const g = Number(crescimentoPercent) / 100;
  const gPerp = Number(crescimentoPerpetuoPercent) / 100;
  const n = Math.round(Number(anos));
  const ll0 = Number(lucroBase);
  const shares = Number(acoes);
  if (![ll0, g, r, gPerp, shares].every(Number.isFinite) || ll0 <= 0 || shares <= 0 || r <= 0 || r <= gPerp || n < 1 || n > 10) return null;
  const projecao = [];
  let somaVpl = 0;
  for (let t = 1; t <= n; t++) {
    const lucro = ll0 * (1 + g) ** t;
    const vpl = lucro / (1 + r) ** t;
    somaVpl += vpl;
    projecao.push({ ano: t, lucro, vpl });
  }
  const ultimoLucro = projecao.at(-1).lucro;
  const valorTerminal = ultimoLucro * (1 + gPerp) / (r - gPerp);
  const vplTerminal = valorTerminal / (1 + r) ** n;
  const valorTotal = somaVpl + vplTerminal;
  return { crescimentoPercent: Number(crescimentoPercent), projecao, somaVpl, valorTerminal, vplTerminal, valorTotal, precoAcao: valorTotal / shares };
}
