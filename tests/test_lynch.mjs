import assert from 'node:assert/strict';
import { classificarPeg, calcularLynch, precoPorPeg } from '../assets/lynch.js';

// Peter Lynch do Ward (auditoria 08/12/2026, §6.5 — print do SANB4):
// DY 12m 7,57%, crescimento projetado 3,00%, índice 1,22, "Justo".
// O índice é P/L ÷ crescimento; as faixas são as clássicas de Lynch
// (Barato < 1, Justo 1–2, Caro > 2), confirmadas pelo exemplo do print.

// Faixas de classificação, incluindo os limites.
assert.equal(classificarPeg(0.99), 'Barato');
assert.equal(classificarPeg(0.5), 'Barato');
assert.equal(classificarPeg(1), 'Justo', 'índice 1 pertence a Justo');
assert.equal(classificarPeg(1.22), 'Justo');
assert.equal(classificarPeg(2), 'Justo', 'índice 2 pertence a Justo');
assert.equal(classificarPeg(2.01), 'Caro');
assert.equal(classificarPeg(null), null);
assert.equal(classificarPeg(Number.NaN), null);

// Exemplo do Ward: índice 1,22 com crescimento 3,00% implica P/L 3,66.
const ward = calcularLynch({ pl: 3.66, crescimentoPercent: 3.0, dy12mPercent: 7.57 });
assert(ward, 'Ward SANB4 calcula');
assert(Math.abs(ward.indice - 1.22) < 0.005, 'índice 1,22 do print');
assert.equal(ward.classificacao, 'Justo', 'classificação "Justo" do print');
assert.equal(ward.pl, 3.66);
assert.equal(ward.dy12mPercent, 7.57, 'DY 12m visível como insumo');

// SANB4 com os dados reais do Neon em 10/12/2026: P/L 7,28 (cotação),
// crescimento 3,52% (ROE 10,24% × (1 − payout 65,67%), como no DCF),
// DY 12m 8,37% (dy 0,0837 da cotação).
const sanb = calcularLynch({ pl: 7.28, crescimentoPercent: 3.5154, dy12mPercent: 8.37 });
assert(sanb && Math.abs(sanb.indice - 2.07) < 0.01, 'SANB4 Neon: 7,28 ÷ 3,52 ≈ 2,07');
assert.equal(sanb.classificacao, 'Caro');
assert.equal(sanb.dy12mPercent, 8.37);

// Sem P/L da cotação, usa preço ÷ LPA: 13,24 ÷ 1,62 = 8,17.
const semPl = calcularLynch({ preco: 13.24, lpa: 1.62, crescimentoPercent: 3.52 });
assert(semPl && Math.abs(semPl.pl - 8.17) < 0.01, 'P/L derivado do preço ÷ LPA');
assert(Math.abs(semPl.indice - 2.32) < 0.01, 'índice 2,32');
assert.equal(semPl.classificacao, 'Caro');
assert.equal(semPl.dy12mPercent, null, 'sem DY informado, volta null (não inventa)');

// O P/L da cotação tem prioridade sobre preço ÷ LPA.
const prioridade = calcularLynch({ preco: 13.24, lpa: 1.62, pl: 7.28, crescimentoPercent: 3.52 });
assert.equal(prioridade.pl, 7.28);

// Entradas inválidas não inventam índice: devolvem null.
assert.equal(calcularLynch({ pl: 7.28, crescimentoPercent: 0 }), null, 'crescimento zero');
assert.equal(calcularLynch({ pl: 7.28, crescimentoPercent: -3 }), null, 'crescimento negativo');
assert.equal(calcularLynch({ pl: 0, crescimentoPercent: 3 }), null, 'P/L zero');
assert.equal(calcularLynch({ crescimentoPercent: 3 }), null, 'sem P/L e sem preço/LPA');
assert.equal(calcularLynch({ preco: 13.24, lpa: 0, crescimentoPercent: 3 }), null, 'LPA zero não deriva P/L');
assert.equal(calcularLynch({ preco: 0, lpa: 1.62, crescimentoPercent: 3 }), null, 'preço zero não deriva P/L');
assert.equal(calcularLynch({}), null);

// Preço pelo PEG desejado (fórmula antiga, mantida como referência
// secundária): LPA × crescimento ÷ PEG.
assert(Math.abs(precoPorPeg({ lpa: 1.62, crescimentoPercent: 3.52, pegDesejado: 1 }) - 5.7024) < 0.001, 'SANB4: 1,62 × 3,52 ÷ 1');
assert(Math.abs(precoPorPeg({ lpa: 1.62, crescimentoPercent: 3.52, pegDesejado: 2 }) - 2.8512) < 0.001, 'PEG 2 corta o preço pela metade');
assert.equal(precoPorPeg({ lpa: 0, crescimentoPercent: 3.52, pegDesejado: 1 }), null, 'LPA zero não dá preço');
assert.equal(precoPorPeg({ lpa: 1.62, crescimentoPercent: 0, pegDesejado: 1 }), null, 'crescimento zero não dá preço');
assert.equal(precoPorPeg({ lpa: 1.62, crescimentoPercent: 3.52, pegDesejado: 0 }), null, 'PEG zero não dá preço');

console.log('Peter Lynch do Ward confirmado (índice 1,22 "Justo", faixas, SANB4 do Neon, preço por PEG).');
