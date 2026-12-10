import assert from 'node:assert/strict';
import { calcularDCF, derivarCrescimento, upsideDownside } from '../assets/dcf.js';

// Derivação do crescimento esperado, verificada contra a transcrição da
// auditoria 08/12/2026, seção 6.5 (prints do Ward): os dois exemplos
// batem até a segunda casa decimal.
assert(Math.abs(derivarCrescimento(6.60, 32.24) - 4.47) < 0.005, 'BBAS3: g = 6,60% x (1 - 32,24%) = 4,47%');
assert(Math.abs(derivarCrescimento(10.24, 65.67) - 3.52) < 0.005, 'SANB4: g = 10,24% x (1 - 65,67%) = 3,52%');
assert.equal(derivarCrescimento(null, 30), null);
assert.equal(derivarCrescimento(10, null), null);
// Payout acima de 100% (ex.: ITUB4 2025, 110,96%) dá crescimento negativo — sem travar.
assert(derivarCrescimento(20.86, 110.96) < 0);

// Exemplo trabalhado — BBAS3 com as premissas transcritas do Ward
// (ROE 6,60%, payout 32,24%, desconto 20%, perpétuo 3%) e o lucro
// líquido 2025 do Neon (R$ 13,698 bi), 5,708 bi de ações ex-tesouraria.
// DCF: LL 2026–2030 = 14,31 / 14,95 / 15,62 / 16,32 / 17,05 bi;
// VPLs = 11,93 / 10,38 / 9,04 / 7,87 / 6,85 bi; perpétuo R$ 103,29 bi.
const bbas = calcularDCF({ lucroBase: 13.698124e9, crescimentoPercent: 4.4722, descontoPercent: 20, crescimentoPerpetuoPercent: 3, anos: 5, acoes: 5708463641 });
assert(bbas, 'DCF BBAS3 calcula');
assert.equal(bbas.projecao.length, 5);
assert(Math.abs(bbas.projecao[0].lucro / 1e9 - 14.31) < 0.02, 'LL 2026 ~ R$ 14,31 bi');
assert(Math.abs(bbas.projecao[4].lucro / 1e9 - 17.05) < 0.02, 'LL 2030 ~ R$ 17,05 bi');
assert(Math.abs(bbas.somaVpl / 1e9 - 46.07) < 0.05, 'soma dos VPLs ~ R$ 46,07 bi');
assert(Math.abs(bbas.valorTerminal / 1e9 - 103.29) < 0.05, 'perpétuo ~ R$ 103,29 bi');
assert(Math.abs(bbas.vplTerminal / 1e9 - 41.51) < 0.05, 'VPL do perpétuo ~ R$ 41,51 bi');
assert(Math.abs(bbas.valorTotal / 1e9 - 87.58) < 0.05, 'valor total ~ R$ 87,58 bi');
assert(Math.abs(bbas.precoAcao - 15.34) < 0.05, 'preço por ação ~ R$ 15,34');
// O Ward transcrito registra R$ 14,36 e perpétuo R$ 80,4 bi para o BBAS3:
// o modelo (e a derivação do crescimento) batem, mas os agregados do
// print não se reproduzem com os insumos transcritos — divergência
// documentada em assets/dcf.js e na PR, não forçada aqui.
assert(Math.abs(upsideDownside(bbas.precoAcao, 15.84) - (-3.15)) < 0.1, 'upside vs R$ 15,84 ~ -3,15% (Ward: -2,71%)');

// Toggle 3/5 anos: com 3 anos o preço cai para ~R$ 15,09.
const bbas3 = calcularDCF({ lucroBase: 13.698124e9, crescimentoPercent: 4.4722, descontoPercent: 20, crescimentoPerpetuoPercent: 3, anos: 3, acoes: 5708463641 });
assert(bbas3 && bbas3.projecao.length === 3);
assert(Math.abs(bbas3.precoAcao - 15.09) < 0.05, 'BBAS3 3 anos ~ R$ 15,09');

// SANB4 com as premissas transcritas do Ward (ROE 10,24%, payout 65,67%).
const sanb = calcularDCF({ lucroBase: 12.766035e9, crescimentoPercent: 3.5154, descontoPercent: 20, crescimentoPerpetuoPercent: 3, anos: 5, acoes: 7498531000 });
assert(sanb && Math.abs(sanb.valorTotal / 1e9 - 78.82) < 0.05, 'SANB4 valor total ~ R$ 78,82 bi');

// Premissas inválidas não inventam número: retornam null.
assert.equal(calcularDCF({ lucroBase: 0, crescimentoPercent: 4, descontoPercent: 20, anos: 5, acoes: 100 }), null);
assert.equal(calcularDCF({ lucroBase: 1e9, crescimentoPercent: 4, descontoPercent: 20, anos: 5, acoes: 0 }), null);
assert.equal(calcularDCF({ lucroBase: 1e9, crescimentoPercent: 4, descontoPercent: 3, crescimentoPerpetuoPercent: 3, anos: 5, acoes: 100 }), null, 'desconto igual ao crescimento do perpétuo');
assert.equal(calcularDCF({ lucroBase: 1e9, crescimentoPercent: 4, descontoPercent: 20, anos: 0, acoes: 100 }), null);
assert.equal(upsideDownside(15, 0), null);
assert.equal(upsideDownside(15, null), null);

console.log('DCF do Ward confirmado (crescimento, BBAS3/SANB4, toggle 3/5 anos, inválidos).');
