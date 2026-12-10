// Proventos e dividendos de mercado: funções puras sobre as linhas da
// view carteira_api.proventos (Neon), alimentada por
// public.proventos_ativos — hoje só Yahoo Finance (complementar), sem
// distinção dividendo/JCP e sem data de pagamento (100% NULL no Neon
// em 10/12/2026; a conciliação oficial B3 ainda não materializou
// nenhuma linha). Nenhum dado é inventado: sem data de pagamento na
// fonte, o campo fica ausente e a tela mostra "Não informada".

export function tipoProventoLabel(tipo) {
  const t = String(tipo || "").toUpperCase();
  if (t === "DISTRIBUICAO") return "Distribuição";
  if (t === "GANHO_CAPITAL") return "Ganho de capital";
  return t || "Não informado";
}

// A view devolve asset_type como 'acao'/'fii' (lower da classe do
// Neon); o frontend usa o canônico 'stock'/'fii'/... — mesmo mapa de
// neonAssetType em assets/app.js.
const tiposAtivo = { acao: "stock", acao_unit: "stock", acao_on: "stock", fii: "fii", etf: "etf", bdr: "bdr", cripto: "crypto", moeda: "currency", renda_fixa: "fixed_income" };
export function normalizarTipoAtivo(value) {
  const raw = String(value || "").toLowerCase();
  return tiposAtivo[raw] || raw || null;
}

export function mapProventoRow(row) {
  if (!row) return null;
  const valor = row.valor_unitario == null ? null : Number(row.valor_unitario);
  return {
    ticker: String(row.ticker || "").toUpperCase(),
    nome: row.nome || null,
    asset_type: normalizarTipoAtivo(row.asset_type || row.classe),
    classe: row.classe || null,
    tipo: row.tipo || null,
    tipoLabel: tipoProventoLabel(row.tipo),
    valor: Number.isFinite(valor) ? valor : null,
    moeda: row.moeda || "BRL",
    dataEx: String(row.data_ex || "").slice(0, 10) || null,
    dataPagamento: String(row.data_pagamento || "").slice(0, 10) || null,
    fonte: row.fonte || null,
    qualidade: row.qualidade_fonte || null,
    coletadoEm: row.coletado_em || null,
  };
}

// Hoje em ISO (AAAA-MM-DD); comparar datas ISO como texto é seguro.
export function hojeISO(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

// Agenda = proventos com data-ex futura (anunciados). Pagamento
// pendente = data-ex já passou e a fonte não informou a data de
// pagamento. Histórico = tudo, da data-ex mais recente para a antiga.
export function splitProventos(events, hoje) {
  const list = (events || []).filter(Boolean);
  const ref = hoje || hojeISO();
  const agenda = list
    .filter((ev) => ev.dataEx && ev.dataEx >= ref)
    .sort((a, b) => String(a.dataEx).localeCompare(String(b.dataEx)));
  const pendentes = list
    .filter((ev) => ev.dataEx && ev.dataEx < ref && !ev.dataPagamento)
    .sort((a, b) => String(b.dataEx).localeCompare(String(a.dataEx)));
  const historico = [...list].sort((a, b) =>
    String(b.dataEx || "").localeCompare(String(a.dataEx || "")));
  return { agenda, pendentes, historico };
}

export function filtrarProventos(events, { classe = "", busca = "", de = null, ate = null } = {}) {
  const q = String(busca || "").trim().toUpperCase();
  return (events || []).filter((ev) => {
    if (classe && ev.asset_type !== classe) return false;
    if (q && !(String(ev.ticker || "").includes(q) || String(ev.nome || "").toUpperCase().includes(q))) return false;
    if (de && (!ev.dataEx || ev.dataEx < de)) return false;
    if (ate && (!ev.dataEx || ev.dataEx > ate)) return false;
    return true;
  });
}

// Soma de valores POR UNIDADE por ativo (não é valor recebido — para
// isso, multiplique pela sua quantidade). Ordenado pelo total.
export function totaisPorTicker(events) {
  const by = new Map();
  for (const ev of events || []) {
    if (!ev?.ticker || ev.valor == null) continue;
    const cur = by.get(ev.ticker) || { ticker: ev.ticker, nome: ev.nome, total: 0, count: 0 };
    cur.total += ev.valor;
    cur.count += 1;
    by.set(ev.ticker, cur);
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

export function resumoCobertura(events) {
  const list = (events || []).filter(Boolean);
  const comPagamento = list.filter((ev) => ev.dataPagamento).length;
  const exDates = list.map((ev) => ev.dataEx).filter(Boolean).sort();
  const coletados = list.map((ev) => ev.coletadoEm).filter(Boolean).sort();
  return {
    total: list.length,
    tickers: new Set(list.map((ev) => ev.ticker)).size,
    comPagamento,
    semPagamento: list.length - comPagamento,
    exMin: exDates[0] || null,
    exMax: exDates.at(-1) || null,
    coletadoMax: coletados.at(-1) || null,
  };
}

// Proventos recebidos (lançamentos manuais, operação "dividend"):
// linhas {ticker, traded_at, total} já com o total em R$. Devolve o
// total recebido, por ativo e por mês — dinheiro real, não por unidade.
export function resumirProventosRecebidos(rows) {
  const list = (rows || []).filter((r) => r && Number.isFinite(Number(r.total)));
  const byTicker = new Map();
  const byMonth = new Map();
  let total = 0;
  for (const r of list) {
    const value = Number(r.total);
    total += value;
    const t = byTicker.get(r.ticker) || { ticker: r.ticker, total: 0, count: 0 };
    t.total += value;
    t.count += 1;
    byTicker.set(r.ticker, t);
    const mes = String(r.traded_at || "").slice(0, 7);
    if (mes) byMonth.set(mes, (byMonth.get(mes) || 0) + value);
  }
  return {
    total,
    count: list.length,
    byTicker: [...byTicker.values()].sort((a, b) => b.total - a.total),
    byMonth: [...byMonth.entries()]
      .map(([mes, value]) => ({ mes, total: value }))
      .sort((a, b) => b.mes.localeCompare(a.mes)),
  };
}
