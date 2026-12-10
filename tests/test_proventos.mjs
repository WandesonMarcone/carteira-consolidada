import assert from 'node:assert/strict';
import {
  mapProventoRow, tipoProventoLabel, splitProventos, filtrarProventos,
  totaisPorTicker, resumoCobertura, resumirProventosRecebidos, hojeISO,
} from '../assets/proventos.js';

// Linhas reais de TAEE11 em public.proventos_ativos (Neon, 10/12/2026):
// ex 17/11/2026 R$ 1,056108; 17/08/2026 R$ 0,600238; 12/05/2026
// R$ 0,558998; 30/04/2026 R$ 0,908860 — todas DISTRIBUICAO,
// YAHOO_FINANCE / COMPLEMENTAR, data_pagamento NULL.
const taeeRows = [
  { ticker: 'TAEE11', nome: 'TAESA', asset_type: 'acao', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 1.056108, moeda: 'BRL', data_ex: '2026-11-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', nome: 'TAESA', asset_type: 'acao', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.600238, moeda: 'BRL', data_ex: '2026-08-17', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', nome: 'TAESA', asset_type: 'acao', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.558998, moeda: 'BRL', data_ex: '2026-05-12', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
  { ticker: 'TAEE11', nome: 'TAESA', asset_type: 'acao', classe: 'ACAO', tipo: 'DISTRIBUICAO', valor_unitario: 0.90886, moeda: 'BRL', data_ex: '2026-04-30', data_pagamento: null, fonte: 'YAHOO_FINANCE', qualidade_fonte: 'COMPLEMENTAR', coletado_em: '2026-12-10T19:18:49.160825+00' },
];
const events = taeeRows.map(mapProventoRow);

// Mapeamento da linha do Neon para o formato da tela.
assert.equal(events[0].ticker, 'TAEE11');
assert.equal(events[0].nome, 'TAESA');
assert.equal(events[0].asset_type, 'stock', "a view devolve 'acao'; o frontend usa 'stock'");
assert.equal(events[0].tipoLabel, 'Distribuição');
assert.equal(events[0].valor, 1.056108);
assert.equal(events[0].dataEx, '2026-11-17');
assert.equal(events[0].dataPagamento, null, 'sem data de pagamento na fonte: fica ausente, nunca inventada');
assert.equal(events[0].fonte, 'YAHOO_FINANCE');
assert.equal(mapProventoRow(null), null);
assert.equal(tipoProventoLabel('GANHO_CAPITAL'), 'Ganho de capital');
assert.equal(tipoProventoLabel(null), 'Não informado');

// Agenda / pendentes / histórico em 10/12/2026: as 4 datas-ex já
// passaram e nenhuma tem pagamento — agenda vazia, 4 pendentes,
// histórico da mais recente para a mais antiga.
const split = splitProventos(events, '2026-12-10');
assert.equal(split.agenda.length, 0, 'nenhuma data-ex futura no Neon hoje');
assert.equal(split.pendentes.length, 4);
assert.equal(split.historico[0].dataEx, '2026-11-17');
assert.equal(split.historico[3].dataEx, '2026-04-30');

// Data-ex futura entra na agenda, ordenada da mais próxima.
const futuro = mapProventoRow({ ...taeeRows[0], data_ex: '2026-12-20', valor_unitario: 0.5 });
const split2 = splitProventos([...events, futuro], '2026-12-10');
assert.equal(split2.agenda.length, 1);
assert.equal(split2.agenda[0].dataEx, '2026-12-20');
// Com data de pagamento informada, sai dos pendentes.
const pago = mapProventoRow({ ...taeeRows[0], data_pagamento: '2026-11-28' });
assert.equal(splitProventos([pago], '2026-12-10').pendentes.length, 0);

// Filtros: por classe, por busca (ticker ou nome) e por período.
assert.equal(filtrarProventos(events, { classe: 'fii' }).length, 0, 'TAEE11 é ação, não FII');
assert.equal(filtrarProventos(events, { classe: 'stock' }).length, 4);
assert.equal(filtrarProventos(events, { busca: 'taesa' }).length, 4);
assert.equal(filtrarProventos(events, { busca: 'WEGE' }).length, 0);
assert.equal(filtrarProventos(events, { de: '2026-08-01', ate: '2026-12-31' }).length, 2);

// Totais por ativo: soma POR UNIDADE (não é valor recebido).
const totals = totaisPorTicker(events);
assert.equal(totals.length, 1);
assert.equal(totals[0].ticker, 'TAEE11');
assert.equal(totals[0].count, 4);
assert(Math.abs(totals[0].total - 3.124204) < 1e-9, 'soma por unidade TAEE11 = 3,124204');

// Cobertura: 4 eventos, 1 ticker, 0 com pagamento, ex 30/04 a 17/11.
const coverage = resumoCobertura(events);
assert.equal(coverage.total, 4);
assert.equal(coverage.tickers, 1);
assert.equal(coverage.comPagamento, 0);
assert.equal(coverage.semPagamento, 4);
assert.equal(coverage.exMin, '2026-04-30');
assert.equal(coverage.exMax, '2026-11-17');
assert.equal(coverage.coletadoMax, '2026-12-10T19:18:49.160825+00');

// Entradas vazias não inventam número.
assert.deepEqual(splitProventos([], '2026-12-10'), { agenda: [], pendentes: [], historico: [] });
assert.deepEqual(totaisPorTicker([]), []);
assert.deepEqual(resumoCobertura([]), { total: 0, tickers: 0, comPagamento: 0, semPagamento: 0, exMin: null, exMax: null, coletadoMax: null });

// Proventos recebidos (lançamentos manuais): dinheiro real.
const received = resumirProventosRecebidos([
  { ticker: 'TAEE11', traded_at: '2026-11-20', total: 105.61 },
  { ticker: 'TAEE11', traded_at: '2026-08-20', total: 60.02 },
  { ticker: 'WEGE3', traded_at: '2026-09-15', total: 42.5 },
]);
assert(Math.abs(received.total - 208.13) < 1e-9);
assert.equal(received.count, 3);
assert.equal(received.byTicker[0].ticker, 'TAEE11');
assert(Math.abs(received.byTicker[0].total - 165.63) < 1e-9);
assert.equal(received.byMonth[0].mes, '2026-11');
assert.deepEqual(resumirProventosRecebidos([]), { total: 0, count: 0, byTicker: [], byMonth: [] });

// hojeISO devolve AAAA-MM-DD.
assert.match(hojeISO(new Date('2026-12-10T12:00:00Z')), /^2026-12-10$/);

console.log('Proventos confirmados (mapeamento TAEE11, agenda/pendentes/histórico, filtros, totais, cobertura, recebidos).');
