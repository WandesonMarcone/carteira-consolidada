// Peter Lynch do Ward (auditoria 08/12/2026, §6.5 — print do SANB4).
//
// Antes, o cartão devolvia um PREÇO (LPA × crescimento ÷ PEG desejado).
// O Ward devolve um ÍNDICE e uma CLASSIFICAÇÃO, com o DY 12m visível:
//   DY 12m 7,57% · crescimento projetado 3,00% · índice 1,22 · "Justo".
//
// Índice PEG = P/L ÷ crescimento projetado (crescimento em pontos
// percentuais, ex.: 3,00). Faixas clássicas de Lynch, confirmadas pelo
// exemplo do print (1,22 → "Justo"):
//   índice < 1  → Barato    (o mercado paga menos que o crescimento)
//   1 ≤ índice ≤ 2 → Justo
//   índice > 2  → Caro
//
// O DY 12m é insumo de contexto, como no Ward: ele é exibido no cartão
// mas NÃO entra no índice (o índice segue P/L ÷ crescimento).
// O preço pelo PEG desejado (LPA × crescimento ÷ PEG) continua existindo
// como referência secundária — é ele que alimenta margem e salvamento —
// mas o resultado principal do cartão passa a ser índice + classificação.

// Classificação do índice PEG. Os limites 1 e 2 pertencem à faixa Justo.
export function classificarPeg(indice) {
  if (indice == null || !Number.isFinite(indice)) return null;
  if (indice < 1) return "Barato";
  if (indice <= 2) return "Justo";
  return "Caro";
}

const numero = value => {
  // Number(null) é 0 — sem este guarda, um valor ausente viraria zero
  // e contaria como presente (ex.: DY 12m 0% em vez de N/D).
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

// Calcula o índice de Lynch. `pl` é o P/L da cotação quando existe (o
// mesmo P/L que a ficha mostra); sem ele, usa preço ÷ LPA. `dy12mPercent`
// é o DY 12m em pontos percentuais (ex.: 8,37), só para exibição.
// Devolve null quando não há P/L válido ou crescimento projetado ≤ 0.
export function calcularLynch({ preco = null, lpa = null, crescimentoPercent = null, pl = null, dy12mPercent = null } = {}) {
  const plValor = numero(pl);
  const precoValor = numero(preco);
  const lpaValor = numero(lpa);
  const crescimento = numero(crescimentoPercent);
  const plEfetivo = plValor != null && plValor > 0
    ? plValor
    : precoValor != null && precoValor > 0 && lpaValor != null && lpaValor > 0
      ? precoValor / lpaValor
      : null;
  if (plEfetivo == null || crescimento == null || crescimento <= 0) return null;
  const indice = plEfetivo / crescimento;
  const dy = numero(dy12mPercent);
  return { pl: plEfetivo, indice, classificacao: classificarPeg(indice), dy12mPercent: dy };
}

// Preço pelo PEG desejado (fórmula antiga do cartão, mantida como
// referência secundária): LPA × crescimento ÷ PEG desejado.
export function precoPorPeg({ lpa = null, crescimentoPercent = null, pegDesejado = null } = {}) {
  const lpaValor = numero(lpa);
  const crescimento = numero(crescimentoPercent);
  const peg = numero(pegDesejado);
  if (lpaValor == null || lpaValor <= 0 || crescimento == null || crescimento <= 0 || peg == null || peg <= 0) return null;
  return (lpaValor * crescimento) / peg;
}
