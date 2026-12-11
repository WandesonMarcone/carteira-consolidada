import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
const derive=src.slice(src.indexOf('function stockValuationIndicators('),src.indexOf('async function neonRows(',src.indexOf('function stockValuationIndicators(')));
const code=src.slice(src.indexOf('function assetIndicators('),src.indexOf('function openAsset(',src.indexOf('function assetIndicators(')));
const node={innerHTML:'',insertAdjacentHTML(_where,html){this.innerHTML+=html;}};
const context={$:()=>node,money:new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}),escape:s=>String(s)};
vm.createContext(context);vm.runInContext(derive+code,context);
const valuation=context.stockValuationIndicators([
  {indicador:'LPA',valor:4.65,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'VPA',valor:5.349,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'ROE',valor:0.87,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'LPA',valor:5.3,periodo_fim:'2026-09-30',periodicidade:'TRIMESTRAL'},
],36.65,{});
assert.equal(valuation.indicators.LPA,4.65);
assert.equal(valuation.indicators.ROE,87);
assert(Math.abs(valuation.indicators.PL-36.65/4.65)<0.001);
assert(valuation.sources.PL.includes('exercício 2025'));
// Bug de unidade (print ITUB4: DY 0,08% e ROE 0,21%): a cotação traz DY/ROE
// como fração (dy 0,0796, roe 0,2137 em 08/12/2026) e a ficha exibe "%".
// O indicador derivado já multiplicava por 100, mas perdia para a cotação.
const withQuote=context.stockValuationIndicators([
  {indicador:'LPA',valor:4.65,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'VPA',valor:5.349,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'ROE',valor:0.87,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
],36.65,{dy:0.0796,roe:0.2137,pl:8.1,pvp:1.2,vpa:5.349,lpa:4.65});
assert(Math.abs(withQuote.indicators.DY-7.96)<0.01, 'DY da cotação em fração vira 7,96%');
assert(Math.abs(withQuote.indicators.ROE-21.37)<0.01, 'ROE da cotação em fração vira 21,37%');
assert(Math.abs(withQuote.indicators.PL-36.65/4.65)<0.001, 'P/L derivado do LPA anual, não da cotação');
assert(!('LPA_12M' in withQuote.indicators)&&!('VPA_12M' in withQuote.indicators),'sem divergência, o 12m não duplica o anual');
context.assetIndicators({asset_type:'stock'},{indicators:withQuote.indicators,indicator_sources:withQuote.sources,share_capital:{}});
assert(node.innerHTML.includes('7,96%')&&node.innerHTML.includes('21,37%'), 'ficha exibe DY 7,96% e ROE 21,37%');
context.assetIndicators({asset_type:'stock'},{indicators:valuation.indicators,indicator_sources:valuation.sources,share_capital:{}});
assert(node.innerHTML.includes('Lucro por ação')&&node.innerHTML.includes('exercício 2025'));
// Divergência LPA/VPA (ficha Yahoo 12m vs Metodologias DFP 2025): a ficha
// mostrava o LPA/VPA do Yahoo e o P/L do Fundamentus, enquanto a
// Metodologias usa o anual da CVM — ex.: ITUB4 LPA 4,20 vs 4,01 e VPA
// 20,80 vs 19,51 em 10/12/2026. Fonte única: a ficha passa a usar o
// anual, com o período exibido; o Yahoo aparece separado, com rótulo
// próprio ("LPA 12m — Yahoo"). LPA/VPA e preço abaixo são os reais do
// Neon; P/L e P/VP da cotação são valores de fixture (só precisam
// diferir do derivado para provar que o anual vence).
const itub=context.stockValuationIndicators([
  {indicador:'LPA',valor:4.01,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'VPA',valor:19.51,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'ROE',valor:0.2137,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
],38.87,{dy:0.0796,roe:0.2137,pl:9.25,pvp:1.87,vpa:20.80,lpa:4.20});
assert.equal(itub.indicators.LPA,4.01,'LPA da ficha é o anual, igual ao da Metodologias');
assert.equal(itub.indicators.VPA,19.51,'VPA da ficha é o anual, igual ao da Metodologias');
assert(Math.abs(itub.indicators.PL-38.87/4.01)<0.001,'P/L derivado do LPA anual');
assert(Math.abs(itub.indicators.PVP-38.87/19.51)<0.001,'P/VP derivado do VPA anual');
assert.equal(itub.indicators.LPA_12M,4.20,'LPA 12m do Yahoo aparece separado');
assert.equal(itub.indicators.VPA_12M,20.80,'VPA 12m do Yahoo aparece separado');
assert(itub.sources.LPA.includes('exercício 2025'),'fonte do LPA mostra o exercício');
assert(itub.sources.VPA.includes('exercício 2025'),'fonte do VPA mostra o exercício');
// Graham com os insumos da ficha é igual ao da Metodologias.
const grahamFicha=Math.sqrt(22.5*itub.indicators.LPA*itub.indicators.VPA);
assert(Math.abs(grahamFicha-Math.sqrt(22.5*4.01*19.51))<0.001,'Graham usa os mesmos insumos nas duas telas');
context.assetIndicators({asset_type:'stock'},{indicators:itub.indicators,indicator_sources:itub.sources,share_capital:{}});
assert(node.innerHTML.includes('LPA 12m — Yahoo')&&node.innerHTML.includes('VPA 12m — Yahoo'),'ficha exibe o 12m do Yahoo separado');
assert(node.innerHTML.includes('exercício 2025'),'ficha exibe o período do fundamento anual');
// PETR4: sem VPA anual — o P/VP usa a cotação como fallback e o VPA do
// Yahoo aparece só com o rótulo 12m, nunca como "Valor patrimonial por ação".
// LPA anual 8,54 e VPA Yahoo 39,16 são os reais do Neon; preço e múltiplos
// da cotação são valores de fixture.
const petr=context.stockValuationIndicators([
  {indicador:'LPA',valor:8.54,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
  {indicador:'ROE',valor:0.15,periodo_fim:'2025-12-31',periodicidade:'ANUAL'},
],37.50,{pl:5.29,pvp:1.49,vpa:39.16,lpa:11.01});
assert.equal(petr.indicators.LPA,8.54,'LPA da ficha é o anual');
assert.equal(petr.indicators.VPA_12M,39.16,'VPA do Yahoo aparece só com o rótulo 12m');
assert(petr.indicators.VPA==null,'sem VPA anual, a ficha não inventa um VPA anual');
assert(Math.abs(petr.indicators.PVP-1.49)<0.001,'P/VP usa a cotação quando não há VPA anual');
assert(Math.abs(petr.indicators.PL-37.50/8.54)<0.001,'P/L derivado do LPA anual');
context.assetIndicators({asset_type:'fii'},{indicators:{DY:null,PL:null,VPA:9.5,MONTHLY_DIVIDEND:null}});
assert(node.innerHTML.includes('Valor patrimonial por cota'));
assert(!node.innerHTML.includes('Preço/Lucro')&&!node.innerHTML.includes('N/D')&&!node.innerHTML.includes('Ações do ticker'));
context.assetIndicators({asset_type:'fii'},{indicators:{DY:0.0979}});
assert(node.innerHTML.includes('9,79%'), 'DY de FII é armazenado como fração');
context.assetIndicators({asset_type:'stock'},{indicators:{DY:9.79}});
assert(node.innerHTML.includes('9,79%'), 'DY de ação já é armazenado em pontos percentuais');
context.assetIndicators({asset_type:'stock'},{indicators:{PL:8.1},share_capital:{company_shares:1941400000,reference_date:'2026-09-30'}});
assert(node.innerHTML.includes('1.941.400.000')&&node.innerHTML.includes('Ações do ticker'));
context.assetIndicators({asset_type:'etf'},{indicators:{VARIATION:1.2,VOLUME:240000}});
assert(node.innerHTML.includes('Variação da última sessão')&&!node.innerHTML.includes('Preço/Lucro'));
console.log('Indicadores por classe e capital confirmados.');
