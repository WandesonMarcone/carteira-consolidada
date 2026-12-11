// Painel consolidado de Preço Teto (Ward, auditoria 08/12/2026, §6.5).
//
// No Ward, DY desejado, payout, lucro projetivo, DPA projetivo, yield
// projetivo, preço teto e margem aparecem juntos num só painel (SANB4:
// DY desejado 6%, payout 65,67%, lucro projetivo R$ 12,9 bi, DPA
// projetivo R$ 1,14, yield projetivo 7,54%, preço teto R$ 18,92,
// margem 25,74%), com botões Salvar / Reiniciar filtros. Antes, cada
// método tinha seu teto isolado e não havia DPA/yield projetivos nem
// reset.
//
// Cadeia do painel (tudo em R$; percentuais em pontos percentuais):
//   lucro projetivo = lucro líquido do último exercício × (1 + g)
//   DPA projetivo   = lucro projetivo × payout ÷ ações ex-tesouraria
//   yield projetivo = DPA projetivo ÷ cotação
//   preço teto      = DPA projetivo ÷ DY desejado
//   margem          = (preço teto − cotação) ÷ cotação
// O crescimento padrão é g = ROE × (1 − payout), como no DCF; o DY
// desejado padrão é 6%, como no Ward.

const numero = value => {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function calcularPrecoTeto({ lucroBase = null, crescimentoPercent = null, payoutPercent = null, acoes = null, precoAtual = null, dyDesejadoPercent = null } = {}) {
  const ll = numero(lucroBase);
  const g = numero(crescimentoPercent);
  const payout = numero(payoutPercent);
  const shares = numero(acoes);
  const preco = numero(precoAtual);
  const dy = numero(dyDesejadoPercent);
  if (ll == null || ll <= 0) return null;
  if (g == null || g < -99 || g > 500) return null;
  if (payout == null || payout <= 0 || payout > 300) return null;
  if (shares == null || shares <= 0) return null;
  if (preco == null || preco <= 0) return null;
  if (dy == null || dy <= 0 || dy > 100) return null;
  const lucroProjetivo = ll * (1 + g / 100);
  if (!(lucroProjetivo > 0)) return null;
  const dpaProjetivo = (lucroProjetivo * (payout / 100)) / shares;
  const yieldProjetivo = (dpaProjetivo / preco) * 100;
  const precoTeto = dpaProjetivo / (dy / 100);
  const margemPercent = ((precoTeto - preco) / preco) * 100;
  return { lucroProjetivo, dpaProjetivo, yieldProjetivo, precoTeto, margemPercent };
}
