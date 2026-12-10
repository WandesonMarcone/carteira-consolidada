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
assert(valuation.sources.PL.includes('2025-12-31'));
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
assert(Math.abs(withQuote.indicators.PL-8.1)<0.001, 'P/L da cotação não muda');
context.assetIndicators({asset_type:'stock'},{indicators:withQuote.indicators,indicator_sources:withQuote.sources,share_capital:{}});
assert(node.innerHTML.includes('7,96%')&&node.innerHTML.includes('21,37%'), 'ficha exibe DY 7,96% e ROE 21,37%');
context.assetIndicators({asset_type:'stock'},{indicators:valuation.indicators,indicator_sources:valuation.sources,share_capital:{}});
assert(node.innerHTML.includes('Lucro por ação')&&node.innerHTML.includes('2025-12-31'));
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
