import assert from 'node:assert/strict';
import { calcularPrecoTeto } from '../assets/preco_teto.js';

// Painel consolidado de Preço Teto do Ward (auditoria 08/12/2026, §6.5):
// DY desejado, payout, lucro projetivo, DPA projetivo, yield projetivo,
// preço teto e margem juntos, com Salvar / Reiniciar filtros.

// Caso exato, com números redondos: LL 10 bi, g 10%, payout 50%,
// 1 bi de ações, cotação R$ 20, DY desejado 5%.
const redondo = calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 10, payoutPercent: 50, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 5 });
assert(redondo, 'caso redondo calcula');
assert(Math.abs(redondo.lucroProjetivo - 11e9) < 1, 'lucro projetivo 11 bi');
assert(Math.abs(redondo.dpaProjetivo - 5.5) < 1e-9, 'DPA projetivo R$ 5,50');
assert(Math.abs(redondo.yieldProjetivo - 27.5) < 1e-9, 'yield projetivo 27,5%');
assert(Math.abs(redondo.precoTeto - 110) < 1e-9, 'preço teto R$ 110');
assert(Math.abs(redondo.margemPercent - 450) < 1e-9, 'margem 450%');

// Ward SANB4 (print): DY desejado 6%, payout 65,67%, lucro projetivo
// R$ 12,9 bi, DPA projetivo R$ 1,14, yield projetivo 7,54%, preço teto
// R$ 18,92, margem 25,74%, cotação R$ 15,05. O print não mostra como o
// Ward derivou o lucro projetivo de 12,9 bi (LL 2025 no Neon: 12,766 bi;
// 12,9 bi implica g ≈ 1,05%, não os 3,00%/3,52% do Lynch/DCF) — por
// isso o teste parte do lucro projetivo do print e confere a cadeia
// DPA → yield → teto → margem dentro do arredondamento do print.
const ward = calcularPrecoTeto({ lucroBase: 12.766035e9, crescimentoPercent: 1.05, payoutPercent: 65.67, acoes: 7.4712e9, precoAtual: 15.05, dyDesejadoPercent: 6 });
assert(ward, 'Ward SANB4 calcula');
assert(Math.abs(ward.lucroProjetivo / 1e9 - 12.9) < 0.01, 'lucro projetivo ~R$ 12,9 bi');
assert(Math.abs(ward.dpaProjetivo - 1.14) < 0.02, 'DPA projetivo ~R$ 1,14');
assert(Math.abs(ward.yieldProjetivo - 7.54) < 0.1, 'yield projetivo ~7,54%');
assert(Math.abs(ward.precoTeto - 18.92) < 0.1, 'preço teto ~R$ 18,92');
assert(Math.abs(ward.margemPercent - 25.74) < 0.5, 'margem ~25,74%');

// Crescimento negativo encolhe o lucro projetado, sem travar.
const queda = calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: -10, payoutPercent: 50, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 5 });
assert(queda && Math.abs(queda.lucroProjetivo - 9e9) < 1, 'g −10% → lucro 9 bi');
assert(Math.abs(queda.precoTeto - 90) < 0.001, 'teto cai para R$ 90');

// Entradas inválidas não inventam teto: devolvem null.
assert.equal(calcularPrecoTeto({ lucroBase: 0, crescimentoPercent: 3, payoutPercent: 50, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 6 }), null, 'LL zero');
assert.equal(calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 3, payoutPercent: 0, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 6 }), null, 'payout zero não dá DPA');
assert.equal(calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 3, payoutPercent: -5, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 6 }), null, 'payout negativo');
assert.equal(calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 3, payoutPercent: 50, acoes: 0, precoAtual: 20, dyDesejadoPercent: 6 }), null, 'sem ações');
assert.equal(calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 3, payoutPercent: 50, acoes: 1e9, precoAtual: 0, dyDesejadoPercent: 6 }), null, 'sem cotação');
assert.equal(calcularPrecoTeto({ lucroBase: 10e9, crescimentoPercent: 3, payoutPercent: 50, acoes: 1e9, precoAtual: 20, dyDesejadoPercent: 0 }), null, 'DY desejado zero');
assert.equal(calcularPrecoTeto({}), null);

console.log('Painel de Preço Teto confirmado (caso exato, cadeia do Ward SANB4, inválidos).');
