import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { mapProventoRow, resumoCobertura } from '../assets/proventos.js';
import { avaliarCobertura } from '../assets/coverage.js';

// Recorta neonRequest de assets/app.js (mesmo padrão de test_catalog.mjs)
// e executa com neonRows mockado, para provar que os branches `income`
// consultam a view carteira_api.proventos com os filtros certos — sem rede.
// O mock aplica os filtros que o PostgREST aplicaria (ticker, classe,
// data_ex >= corte, busca, ordem, limite), para que a janela em dias
// realmente corte as linhas — é isso que reproduz a divergência.
const src = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
const code = src.slice(src.indexOf('const catalogTypes='), src.indexOf('const api ='));
const calls = [];
// Linhas reais de TAEE11 em public.proventos_ativos (Neon, 10/12/2026):
// 8 eventos em 730 dias; 4 em 365 dias; 2 em 120 dias (17/11 e 17/08).
const proventosFixture = [
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 1.056108, moeda: 'BRL', data_ex: '2026-11-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.600238, moeda: 'BRL', data_ex: '2026-08-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.558998, moeda: 'BRL', data_ex: '2026-05-12', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.90886, moeda: 'BRL', data_ex: '2026-04-30', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.93836, moeda: 'BRL', data_ex: '2025-11-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.869171, moeda: 'BRL', data_ex: '2025-08-19', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.546522, moeda: 'BRL', data_ex: '2025-05-13', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.875206, moeda: 'BRL', data_ex: '2025-04-30', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
];
// Quantos eventos da fixture caem numa janela de N dias a partir de hoje
// (o neonRequest calcula o corte com `new Date()`; o esperado acompanha).
const isoDaysAgo = (days) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - days); return d.toISOString().slice(0, 10); };
const expectedInWindow = (days) => proventosFixture.filter((r) => r.data_ex >= isoDaysAgo(days)).length;
const context = {
  URL,
  encodeURIComponent,
  neonRows: async (view, params) => {
    calls.push({ view, params });
    if (view !== 'proventos') return [];
    let rows = [...proventosFixture];
    if (params.ticker?.startsWith('eq.')) rows = rows.filter((r) => r.ticker === params.ticker.slice(3));
    if (params.asset_type?.startsWith('eq.')) rows = rows.filter((r) => r.asset_type === params.asset_type.slice(3));
    if (params.classe?.startsWith('eq.')) rows = rows.filter((r) => r.classe === params.classe.slice(3));
    if (params['data_ex']?.startsWith('gte.')) rows = rows.filter((r) => r.data_ex >= params['data_ex'].slice(4));
    const q = params.or?.match(/ilike\.\*(.+?)\*/)?.[1];
    if (q) rows = rows.filter((r) => r.ticker.includes(q.toUpperCase()) || String(r.nome || '').toUpperCase().includes(q.toUpperCase()));
    if (params.order === 'data_ex.desc') rows.sort((a, b) => String(b.data_ex).localeCompare(String(a.data_ex)));
    if (params.limit) rows = rows.slice(0, Number(params.limit));
    return rows;
  },
  neonLogos: async () => [null],
  classifyFii: (row) => row,
  neonAssetType: (value) => ({ acao: 'stock', fii: 'fii', etf: 'etf', bdr: 'bdr' }[String(value || '').toLowerCase()] || String(value || '').toLowerCase()),
  neonDateFilter: () => '2026-08-12',
  mapProventoRow,
  resumoCobertura,
  avaliarCobertura,
};
vm.createContext(context);
vm.runInContext(code, context);

// A fixture precisa reproduzir a divergência: a janela curta corta eventos
// que a janela longa inclui. Se um dia isso deixar de valer, a fixture
// (dez/2026) está velha e precisa ser atualizada, não o teste ignorado.
assert.ok(expectedInWindow(730) > expectedInWindow(120), 'a fixture deve ter eventos fora da janela de 120 dias');

// Agenda global: consulta a view, ordena pela data-ex, janela de 365 dias.
calls.length = 0;
const agenda = await context.neonRequest('/api/v1/income?days=365');
assert.equal(calls[0].view, 'proventos');
assert.equal(calls[0].params.order, 'data_ex.desc');
assert.equal(calls[0].params.limit, 1000);
assert.match(calls[0].params['data_ex'], /^gte\.\d{4}-\d{2}-\d{2}$/);
assert.equal(agenda.data[0].ticker, 'TAEE11');
assert.equal(agenda.data[0].tipoLabel, 'Distribuição');
assert.equal(agenda.data[0].dataPagamento, null);
assert.equal(agenda.coverage.total, expectedInWindow(365));
assert.equal(agenda.coverage.semPagamento, expectedInWindow(365));

// Filtro por classe vira classe do Neon (fii -> FII).
calls.length = 0;
await context.neonRequest('/api/v1/income?days=90&asset_type=fii');
assert.equal(calls[0].params.classe, 'eq.FII');

// Busca por ticker/nome vira filtro `or` do PostgREST.
calls.length = 0;
await context.neonRequest('/api/v1/income?days=365&q=TAEE');
assert.equal(calls[0].params.or, '(ticker.ilike.*TAEE*,nome.ilike.*TAEE*)');

// Por ativo com a janela antiga de 120 dias (o defeito): só os 2 eventos
// recentes passam — é exatamente o que o painel mostrava em 10/12/2026
// (2 linhas, R$ 1,66) contra 4 (R$ 3,12) da tela global de 365 dias.
calls.length = 0;
const perTicker120 = await context.neonRequest('/api/v1/assets/TAEE11/income?asset_type=stock&days=120');
assert.equal(calls[0].view, 'proventos');
assert.equal(calls[0].params.ticker, 'eq.TAEE11');
assert.equal(calls[0].params.asset_type, 'eq.acao');
assert.match(calls[0].params['data_ex'], /^gte\.\d{4}-\d{2}-\d{2}$/);
assert.equal(perTicker120.data.length, expectedInWindow(120));
assert.equal(perTicker120.data[0].valor, 1.056108);

// Painel do ativo (PR #47: os 12 mais recentes): o caminho construído por
// assetIncomePath NÃO carrega `days` — sem ele o endpoint usa 730 dias e
// o painel volta a mostrar os eventos além dos 120 dias do preço.
const panelPath = context.assetIncomePath('TAEE11', 'stock');
assert.equal(panelPath, '/api/v1/assets/TAEE11/income?asset_type=stock');
assert.ok(!panelPath.includes('days='), 'o painel não pode herdar a janela de 120 dias do histórico de preço');
calls.length = 0;
const panel = await context.neonRequest(panelPath);
assert.equal(calls[0].view, 'proventos');
assert.equal(calls[0].params.ticker, 'eq.TAEE11');
assert.equal(panel.data.length, expectedInWindow(730));
assert.ok(panel.data.length > perTicker120.data.length, 'o painel mostra mais eventos que a janela de 120 dias');
assert.ok(panel.data.some((ev) => ev.dataEx === '2026-04-30' && ev.valor === 0.90886), 'o evento de 30/04/2026 (fora dos 120 dias) volta ao painel');

// Endpoint de ativo desconhecido continua rejeitando.
await assert.rejects(() => context.neonRequest('/api/v1/assets/TAEE11/inexistente?asset_type=stock'), /não mapeado/);

// /coverage real: consulta fundamentos + indicadores_valuation + cotação
// e devolve 7 linhas com status por método — nunca a lista vazia fixa
// do stub antigo, que marcava tudo como "SIMULAÇÃO".
const sanbDerived = [
  { indicador: 'lpa', periodo_fim: '2025-12-31', valor: 0, periodicidade: 'ANUAL' },
  { indicador: 'dpa', periodo_fim: '2025-12-31', valor: 0.982767, periodicidade: 'ANUAL' },
  { indicador: 'roe', periodo_fim: '2025-12-31', valor: 0.1019867, periodicidade: 'ANUAL' },
];
const sanbFacts = [
  { metrica: 'lucro_liquido', periodo_fim: '2025-12-31', valor: 12766035000, periodicidade: 'ANUAL' },
  { metrica: 'acoes_circulacao_ex_tesouraria', periodo_fim: '2025-12-31', valor: 7471200, periodicidade: 'ANUAL' },
];
context.neonRows = async (view, params) => {
  calls.push({ view, params });
  if (view === 'proventos') return proventosFixture;
  if (view === 'fundamentos') return sanbFacts;
  if (view === 'indicadores_valuation') return sanbDerived;
  if (view === 'cotacoes_acoes') return [{ ticker: 'SANB4', preco: 13.24, pl: 7.28 }];
  return [];
};
calls.length = 0;
const sanbCoverage = await context.neonRequest('/api/v1/assets/SANB4/coverage?asset_type=stock');
assert.deepEqual(calls.map(c => c.view), ['fundamentos', 'indicadores_valuation', 'cotacoes_acoes']);
assert.equal(sanbCoverage.data.length, 7, 'coverage devolve 7 linhas, não lista vazia');
const porMetodo = Object.fromEntries(sanbCoverage.data.map(r => [r.metodo, r]));
assert.equal(porMetodo.BAZIN.status, 'DISPONIVEL');
assert.equal(porMetodo.GRAHAM.status, 'DADOS_INSUFICIENTES');
assert.deepEqual(porMetodo.GRAHAM.campos_ausentes, ['LPA anual', 'VPA anual']);
assert.equal(porMetodo.FLUXO_CAIXA_DESCONTADO.status, 'DADOS_INSUFICIENTES');
assert.deepEqual(porMetodo.FLUXO_CAIXA_DESCONTADO.campos_ausentes, ['payout anual']);

// Outras classes não têm métodos de valuation nesta Carteira.
const fiiCoverage = await context.neonRequest('/api/v1/assets/MXRF11/coverage?asset_type=fii');
assert.equal(fiiCoverage.data.length, 0, 'FII sem métodos: lista vazia');

console.log('Branches income do neonRequest confirmados (view proventos, filtros, mapeamento; painel sem janela de 120 dias).');
