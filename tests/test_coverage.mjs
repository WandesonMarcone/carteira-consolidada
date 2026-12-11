import assert from 'node:assert/strict';
import { avaliarCobertura, METODOS_VALUATION } from '../assets/coverage.js';

// Cobertura real dos métodos: o `/coverage` antigo respondia lista vazia
// fixa e a tela fabricava "SIMULAÇÃO" para tudo, sem bloquear nada.
// Estes testes travam o defeito: a cobertura devolve sempre 7 linhas com
// status real por método, e os campos ausentes nomeiam o que falta.
//
// Fixtures com os valores reais do Neon em 10/12/2026 (lidos via
// carteira_api.indicadores_valuation / fundamentos / cotacoes_acoes).
const ind = (indicador, periodo_fim, valor, periodicidade = 'ANUAL') => ({ indicador, periodo_fim, valor, periodicidade });
const fato = (metrica, periodo_fim, valor, periodicidade = 'ANUAL') => ({ metrica, periodo_fim, valor, periodicidade });
const porMetodo = rows => Object.fromEntries(rows.map(r => [r.metodo, r]));

assert.equal(Object.keys(METODOS_VALUATION).length, 7, '7 métodos de valuation');

// ITUB4 — dados completos no Neon: LPA 4,01 / VPA 19,51 / DPA 4,45 /
// payout 1,1096 (fração) / ROE 0,2137 em 2025; preço R$ 39,14, P/L 9,23.
const itub4 = avaliarCobertura({
  derived: [
    ind('lpa', '2024-12-31', 3.67166814), ind('lpa', '2025-12-31', 4.01),
    ind('vpa', '2024-12-31', 20.03555285), ind('vpa', '2025-12-31', 19.50533096),
    ind('dpa', '2024-12-31', 2.129977), ind('dpa', '2025-12-31', 4.449317),
    ind('payout', '2024-12-31', 0.58011152), ind('payout', '2025-12-31', 1.10955536),
    ind('roe', '2025-12-31', 0.2137),
  ],
  facts: [
    fato('lucro_liquido', '2024-12-31', 36500000000), fato('lucro_liquido', '2025-12-31', 41000000000),
    fato('acoes_circulacao_ex_tesouraria', '2025-12-31', 9800000000),
  ],
  price: 39.14, pl: 9.23,
});
assert.equal(itub4.length, 7, 'ITUB4: 7 linhas, nunca lista vazia');
for (const row of itub4) {
  assert.equal(row.classe, 'ACAO');
  assert.equal(row.status, 'DISPONIVEL', `ITUB4: ${row.metodo} disponível`);
  assert.deepEqual(row.campos_ausentes, [], `ITUB4: ${row.metodo} sem campos ausentes`);
  assert.equal(row.anos_disponiveis, 2, 'ITUB4: 2 exercícios anuais');
}

// SANB4 — o caso real que expõe o defeito: o Neon tem LPA anual = 0 em
// todos os exercícios, sem VPA e sem payout; tem DPA 0,9828, ROE 0,1020,
// lucro líquido (2025: R$ 12,766 bi) e ações ex-tesouraria. Preço
// R$ 13,24, P/L 7,28 (cotação 10/12/2026).
const sanb4 = avaliarCobertura({
  derived: [
    ind('lpa', '2021-12-31', 0), ind('lpa', '2022-12-31', 0), ind('lpa', '2023-12-31', 0),
    ind('lpa', '2024-12-31', 0), ind('lpa', '2025-12-31', 0),
    ind('dpa', '2025-12-31', 0.982767),
    ind('roe', '2025-12-31', 0.1019867),
  ],
  facts: [
    fato('lucro_liquido', '2023-12-31', 9449313000), fato('lucro_liquido', '2024-12-31', 13365506000),
    fato('lucro_liquido', '2025-12-31', 12766035000),
    fato('acoes_circulacao_ex_tesouraria', '2025-12-31', 7471200),
  ],
  price: 13.24, pl: 7.28,
});
const sanb = porMetodo(sanb4);
assert.equal(sanb.BAZIN.status, 'DISPONIVEL', 'SANB4: Bazin disponível (DPA 0,98)');
assert.equal(sanb.GORDON_DDM.status, 'DISPONIVEL', 'SANB4: Gordon disponível (DPA 0,98)');
assert.equal(sanb.PETER_LYNCH_PEG.status, 'DISPONIVEL', 'SANB4: Lynch disponível (P/L 7,28 da cotação)');
assert.equal(sanb.GRAHAM.status, 'DADOS_INSUFICIENTES', 'SANB4: Graham bloqueado (LPA anual 0, sem VPA)');
assert.deepEqual(sanb.GRAHAM.campos_ausentes, ['LPA anual', 'VPA anual']);
assert.equal(sanb.LUCRO_PROJETADO.status, 'DADOS_INSUFICIENTES', 'SANB4: Projeção bloqueada (LPA anual 0)');
assert.ok(sanb.LUCRO_PROJETADO.campos_ausentes.join(' ').includes('LPA'), 'SANB4: Projeção cita o LPA ausente');
assert.equal(sanb.MULTIPLOS_PARES.status, 'DADOS_INSUFICIENTES', 'SANB4: Múltiplos bloqueado (LPA/VPA)');
assert.equal(sanb.FLUXO_CAIXA_DESCONTADO.status, 'DADOS_INSUFICIENTES', 'SANB4: DCF bloqueado (sem payout anual)');
assert.deepEqual(sanb.FLUXO_CAIXA_DESCONTADO.campos_ausentes, ['payout anual']);
assert.equal(sanb.GRAHAM.anos_disponiveis, 5, 'SANB4: 5 exercícios anuais no Neon');
assert.ok(sanb.GRAHAM.observacao.includes('Falta: LPA anual'), 'observação nomeia o que falta');

// Sem dado nenhum: nada de lista vazia — os 7 voltam bloqueados.
const vazio = avaliarCobertura({});
assert.equal(vazio.length, 7, 'vazio: 7 linhas, nunca lista vazia');
for (const row of vazio) {
  assert.equal(row.status, 'DADOS_INSUFICIENTES', `vazio: ${row.metodo} bloqueado`);
  assert.ok(row.campos_ausentes.length > 0, `vazio: ${row.metodo} lista o que falta`);
  assert.equal(row.anos_disponiveis, 0, 'vazio: 0 exercícios');
}

// Um só exercício de LPA: Graham calcula, Projeção exige ao menos 2.
const umAno = avaliarCobertura({
  derived: [ind('lpa', '2025-12-31', 2.0), ind('vpa', '2025-12-31', 10.0)],
  price: 20,
});
const um = porMetodo(umAno);
assert.equal(um.GRAHAM.status, 'DISPONIVEL');
assert.equal(um.LUCRO_PROJETADO.status, 'DADOS_INSUFICIENTES');
assert.ok(um.LUCRO_PROJETADO.campos_ausentes.join(' ').includes('2 exercícios'));

// Lynch sem cotação e sem LPA: bloqueado; com LPA mas sem preço nem P/L:
// bloqueado; com LPA + preço (sem P/L da cotação): disponível.
assert.equal(porMetodo(avaliarCobertura({ derived: [ind('lpa', '2025-12-31', 2.0)] })).PETER_LYNCH_PEG.status, 'DADOS_INSUFICIENTES');
assert.equal(porMetodo(avaliarCobertura({ derived: [ind('lpa', '2025-12-31', 2.0)], price: 20 })).PETER_LYNCH_PEG.status, 'DISPONIVEL');

// DCF sem ações ex-tesouraria: bloqueado e o campo ausente é nomeado;
// os demais métodos com dados completos seguem disponíveis.
const semAcoes = avaliarCobertura({
  derived: [
    ind('lpa', '2025-12-31', 4.01), ind('vpa', '2025-12-31', 19.51),
    ind('dpa', '2025-12-31', 4.45), ind('payout', '2025-12-31', 1.1096), ind('roe', '2025-12-31', 0.2137),
  ],
  facts: [fato('lucro_liquido', '2025-12-31', 41000000000)],
  price: 39.14, pl: 9.23,
});
assert.deepEqual(porMetodo(semAcoes).FLUXO_CAIXA_DESCONTADO.campos_ausentes, ['ações ex-tesouraria']);
assert.equal(porMetodo(semAcoes).GRAHAM.status, 'DISPONIVEL');

// DPA zerado bloqueia Bazin e Gordon; DPA ausente também.
assert.equal(porMetodo(avaliarCobertura({ derived: [ind('dpa', '2025-12-31', 0)] })).BAZIN.status, 'DADOS_INSUFICIENTES');
assert.equal(porMetodo(avaliarCobertura({ derived: [ind('dpa', '2025-12-31', 0)] })).GORDON_DDM.status, 'DADOS_INSUFICIENTES');

// Periodicidade: DFP conta como anual; TRIMESTRAL não conta.
const trimestral = avaliarCobertura({
  derived: [
    ind('lpa', '2025-12-31', 2.0, 'DFP'), ind('vpa', '2025-12-31', 10.0, 'DFP'),
    ind('lpa', '2026-03-31', 5.0, 'TRIMESTRAL'),
  ],
  price: 20,
});
assert.equal(porMetodo(trimestral).GRAHAM.status, 'DISPONIVEL', 'DFP vale como anual');
assert.equal(porMetodo(trimestral).GRAHAM.anos_disponiveis, 1, 'trimestral não conta como exercício');
assert.equal(porMetodo(trimestral).LUCRO_PROJETADO.status, 'DADOS_INSUFICIENTES', 'trimestral não vira série');

// VPA zerado no período do LPA bloqueia o Graham mesmo com VPA positivo
// em outro ano: o cartão usa o VPA do período do LPA quando a linha
// existe (ainda que zerada) — a cobertura espelha esse guarda.
const vpaZerado = avaliarCobertura({
  derived: [
    ind('lpa', '2025-12-31', 2.0), ind('vpa', '2025-12-31', 0), ind('vpa', '2024-12-31', 10.0),
  ],
  price: 20,
});
assert.equal(porMetodo(vpaZerado).GRAHAM.status, 'DADOS_INSUFICIENTES', 'VPA zerado no período do LPA bloqueia o Graham');
assert.deepEqual(porMetodo(vpaZerado).GRAHAM.campos_ausentes, ['VPA anual']);

// Valor nulo no Neon não conta como zero nem como presente: uma linha
// de ROE nula não libera o DCF, e um LPA nulo não conta como exercício.
const nulo = avaliarCobertura({
  derived: [
    ind('lpa', '2025-12-31', 2.0), ind('vpa', '2025-12-31', 10.0),
    ind('dpa', '2025-12-31', 1.0), ind('payout', '2025-12-31', 0.5),
    ind('roe', '2025-12-31', null),
  ],
  facts: [
    fato('lucro_liquido', '2025-12-31', 1000000000),
    fato('acoes_circulacao_ex_tesouraria', '2025-12-31', 100000000),
  ],
  price: 20, pl: 10,
});
assert.equal(porMetodo(nulo).FLUXO_CAIXA_DESCONTADO.status, 'DADOS_INSUFICIENTES', 'ROE nulo não libera o DCF');
assert.deepEqual(porMetodo(nulo).FLUXO_CAIXA_DESCONTADO.campos_ausentes, ['ROE anual']);
assert.equal(porMetodo(nulo).GRAHAM.status, 'DISPONIVEL', 'demais métodos com dados seguem disponíveis');

console.log('Cobertura real confirmada (ITUB4 completa, SANB4 parcial do Neon, vazio, bordas).');
