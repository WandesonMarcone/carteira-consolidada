import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const catalogTypes='),src.indexOf('async function neonRequest('));
const calls=[];
const context={
  neonRows:async(view,params)=>{
    calls.push({view,params});
    if(view==='catalogo_filtros'){
      if(String(params.asset_type||'').includes('acao'))return [
        {asset_type:'acao',setor:'Financeiro',subsetor:'Intermediários Financeiros',segmento:'Bancos',family:null,segment:null},
        {asset_type:'acao',setor:'Financeiro',subsetor:'Previdência e Seguros',segmento:'Seguros',family:null,segment:null},
        {asset_type:'acao',setor:'Petróleo, Gás e Biocombustíveis',subsetor:'Exploração, Refino e Distribuição',segmento:'Exploração e Produção',family:null,segment:null},
      ];
      return [
        {asset_type:'fii',setor:'CRI',family:'Papel',segment:'Recebíveis (CRI)'},
        {asset_type:'fii',setor:'Logística',family:'Tijolo',segment:'Logística'},
        {asset_type:'fii',setor:'Multicategoria',family:'Multissegmento',segment:'Multicategoria'},
        {asset_type:'fii',setor:null,family:'Em revisão',segment:null},
      ];
    }
    return [{ticker:'GARE11',asset_type:'fii',setor:'Multicategoria'}];
  },
  neonLogos:async()=>[null],
};
vm.createContext(context);
vm.runInContext(code,context);
const query=new URLSearchParams({page:'2',page_size:'24',q:'GARE',family:'Multissegmento'});
const result=await context.neonCatalog(query,'fii',row=>row);
assert.equal(calls[1].params.offset,24);
assert.equal(calls[1].params.limit,25);
assert.equal(calls[1].params.asset_type,'eq.fii');
assert.equal(calls[1].params.setor,'in.("Multicategoria")');
assert.equal(calls[1].params.or,'(ticker.ilike.*GARE*,nome.ilike.*GARE*)');
assert.equal(result.data[0].ticker,'GARE11');
assert.equal(result.has_more,false);
// Ações: cascata Setor (B3) → Subsetor na consulta do catálogo.
calls.length=0;
const stockQuery=new URLSearchParams({page:'1',page_size:'24',sector:'Financeiro',subsetor:'Intermediários Financeiros'});
const stockResult=await context.neonCatalog(stockQuery,'stock',row=>row);
assert.equal(calls[1].params.asset_type,'eq.acao');
assert.equal(calls[1].params.setor,'in.("Financeiro")');
assert.equal(calls[1].params.and,'(subsetor.in.("Intermediários Financeiros"))');
assert.deepEqual(Array.from(stockResult.sectors),['Financeiro','Petróleo, Gás e Biocombustíveis']);
assert.deepEqual(Array.from(stockResult.subsetores),['Intermediários Financeiros','Previdência e Seguros']);
console.log('Catálogo filtrado e paginado na consulta.');
