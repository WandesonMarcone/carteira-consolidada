import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { mapProventoRow, resumoCobertura } from '../assets/proventos.js';
import { avaliarCobertura } from '../assets/coverage.js';

// Recorta neonRequest de assets/app.js (mesmo padrão de test_catalog.mjs)
// e executa com neonRows mockado, para provar que os branches `income`
// consultam a view carteira_api.proventos com os filtros certos — sem rede.
const src = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
const code = src.slice(src.indexOf('const catalogTypes='), src.indexOf('const api ='));
const calls = [];
const proventosFixture = [
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 1.056108, moeda: 'BRL', data_ex: '2026-11-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', asset_type: 'acao', nome: 'TAESA', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.600238, moeda: 'BRL', data_ex: '2026-08-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
];
const context = {
  URL,
  neonRows: async (view, params) => {
    calls.push({ view, params });
    if (view === 'proventos') return proventosFixture;
    return [];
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
assert.equal(agenda.coverage.total, 2);
assert.equal(agenda.coverage.semPagamento, 2);

// Filtro por classe vira classe do Neon (fii -> FII).
calls.length = 0;
await context.neonRequest('/api/v1/income?days=90&asset_type=fii');
assert.equal(calls[0].params.classe, 'eq.FII');

// Busca por ticker/nome vira filtro `or` do PostgREST.
calls.length = 0;
await context.neonRequest('/api/v1/income?days=365&q=TAEE');
assert.equal(calls[0].params.or, '(ticker.ilike.*TAEE*,nome.ilike.*TAEE*)');

// Por ativo: ticker + classe + janela pela data-ex, mapeado igual.
calls.length = 0;
const perTicker = await context.neonRequest('/api/v1/assets/TAEE11/income?asset_type=stock&days=120');
assert.equal(calls[0].view, 'proventos');
assert.equal(calls[0].params.ticker, 'eq.TAEE11');
assert.equal(calls[0].params.asset_type, 'eq.acao');
assert.match(calls[0].params['data_ex'], /^gte\.\d{4}-\d{2}-\d{2}$/);
assert.equal(perTicker.data.length, 2);
assert.equal(perTicker.data[0].valor, 1.056108);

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

console.log('Branches income do neonRequest confirmados (view proventos, filtros, mapeamento).');
