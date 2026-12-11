import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { mapProventoRow, resumoCobertura } from '../assets/proventos.js';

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

console.log('Branches income do neonRequest confirmados (view proventos, filtros, mapeamento).');
