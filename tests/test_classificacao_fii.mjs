import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Item 49: segmento de atuação não é mandato. Sem family da view
// (evidência/manual), "Logística"/"Multicategoria" não viram Tijolo.
const src=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
const inicio=src.indexOf('const fiiTaxonomy=');
const fim=src.indexOf('function badgeText(');
assert.ok(inicio>=0&&fim>inicio,'classifyFii não encontrado em app.js');
const context={neonAssetType:v=>String(v||'').toLowerCase()};
vm.createContext(context);
vm.runInContext(src.slice(inicio,fim),context);
const classify=context.classifyFii;

// Family da view (evidência do robô) sempre vence o segmento.
assert.equal(classify({asset_type:'fii',ticker:'MXRF11',setor:'Logística',family:'Papel',segment:'Recebíveis (CRI)'}).family,'Papel');
assert.equal(classify({asset_type:'fii',ticker:'KNSC11',setor:'Multicategoria',family:'Papel'}).family,'Papel');
assert.equal(classify({asset_type:'fii',ticker:'HGLG11',setor:'Multicategoria',family:'Tijolo',segment:'Logística'}).family,'Tijolo');
// Sem evidência: segmento físico fica Em revisão, segmento preservado.
assert.equal(classify({asset_type:'fii',setor:'Logística'}).family,'Em revisão');
assert.equal(classify({asset_type:'fii',setor:'Logística'}).segment,'Logística');
assert.equal(classify({asset_type:'fii',setor:'Multicategoria'}).family,'Em revisão');
assert.equal(classify({asset_type:'fii',setor:'Shoppings'}).family,'Em revisão');
// Rótulo de mandato classifica; vocabulário igual ao do robô.
assert.equal(classify({asset_type:'fii',setor:'CRI'}).family,'Papel');
assert.equal(classify({asset_type:'fii',setor:'Cotas de FIIs'}).family,'FOF');
assert.equal(classify({asset_type:'fii',setor:'Misto'}).family,'Híbrido');
assert.equal(classify({asset_type:'fii',setor:'Infraestrutura'}).segment,'Infraestrutura');
// Não-FII passa intacto.
assert.equal(classify({asset_type:'stock',setor:'Financeiro'}).family,undefined);
console.log('Classificação de FII sem chute por segmento.');
