import { setupWorkspace, renderWorkspace, resetWorkspace } from "./workspace.js";
import { avaliarCobertura } from "./coverage.js";
import { mapProventoRow, resumoCobertura } from "./proventos.js";
// Versao EXATA pinada (auditoria 15/12/2026, item h): "@2" flutuante
// trocava a biblioteca de auth sozinho a cada release 2.x do Supabase,
// sem revisao. 2.120.1 e a versao que "@2" resolvia em 15/12/2026, entao
// pinar nao muda comportamento; atualizar passa a ser PR revisada.
// SRI nao se aplica: import de modulo nao aceita integrity e o esm.sh
// varia os bytes por User-Agent (Vary: User-Agent).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.1";

const config = window.CARTEIRA_CONFIG;
const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey);
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dates = new Intl.DateTimeFormat("pt-BR");
const types = { fii: "FII", stock: "Ação", etf: "ETF", bdr: "BDR", fixed_income: "Renda fixa", crypto: "Cripto", other: "Outro" };
const apiTypes = new Set(["stock", "fii", "etf", "bdr", "crypto", "currency"]);
const selectedDays = 120;
let positions = [], transactions = [], quotes = {}, currentUser = null, quoteProgress = null, currentAsset = null, assetOrigin = "#mercado", portfolioRequest = 0;
const $ = s => document.querySelector(s);
const dateISO = d => new Date(d).toISOString().slice(0, 10);
const displayDate = value => { const raw=String(value || "").slice(0,10); if(!raw)return "N/D"; const parsed=new Date(raw+"T12:00:00Z"); return Number.isNaN(parsed.valueOf())?raw:dates.format(parsed); };
const number = v => Number(v || 0);
const escape = s => String(s ?? "").replace(/[&<>'"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "'":"&#39;", '"':"&quot;" }[c]));
const message = (selector, text, error = false) => { const el = $(selector); el.textContent = text; el.classList.toggle("error", error); };
const assetKey = p => `${p.asset_type}:${p.ticker}`;
// Cache de leituras de mercado, somente em memória e isolado por sessão.
const marketCache = new Map(), marketPending = new Map();
let marketEpoch=0, activeToken=null, dataRevision=0, assetRevision=0;
function clearMarketCache(){marketEpoch++;marketCache.clear();marketPending.clear();}
function ttlFor(path){if(path.startsWith("/api/v1/assets?"))return 60000;if(/\/(history|income|corporate-events|performance|fundamentals|coverage)(\?|$)/.test(path))return 120000;return 30000;}
function neonAssetType(value){const raw=String(value||"").toLowerCase();return ({acao:"stock",acao_unit:"stock",acao_on:"stock",fii:"fii",etf:"etf",bdr:"bdr",cripto:"crypto",moeda:"currency",renda_fixa:"fixed_income"}[raw]||raw);}
function neonDateFilter(days){const d=new Date();d.setUTCDate(d.getUTCDate()-Number(days||120));return d.toISOString().slice(0,10);}
const neonLogoCache=new Map();
let logoDevToken=null;
// A logo é uma por empresa, pela RAIZ B3 (PETR3/PETR4 -> PETR). As chaves
// são raízes; os arquivos continuam os mesmos (PETR4.png é da Petrobras).
const localDriveLogoCache={BBAS:"./assets/logos/BBAS3.png",PETR:"./assets/logos/PETR4.png",INTB:"./assets/logos/INTB3.png",ABCB:"./assets/logos/ABCB.png",ABEV:"./assets/logos/ABEV.png",ALOS:"./assets/logos/ALOS.png",ASAI:"./assets/logos/ASAI.png",AZUL:"./assets/logos/AZUL.png",AZZA:"./assets/logos/AZZA.png",B3SA:"./assets/logos/B3SA.png",BAZA:"./assets/logos/BAZA.png",BBDC:"./assets/logos/BBDC.png",BBSE:"./assets/logos/BBSE.png",BEEF:"./assets/logos/BEEF.png",BEES:"./assets/logos/BEES.png",BGIP:"./assets/logos/BGIP.png",BLAU:"./assets/logos/BLAU.png",BMGB:"./assets/logos/BMGB.png",BPAC:"./assets/logos/BPAC.png",BRKM:"./assets/logos/BRKM.png",BRSR:"./assets/logos/BRSR.png",BSLI:"./assets/logos/BSLI.png",CAMB:"./assets/logos/CAMB.png",CCRO:"./assets/logos/CCRO.png",CEAB:"./assets/logos/CEAB.png",CEEB:"./assets/logos/CEEB.png",CLSC:"./assets/logos/CLSC.png",CMIG:"./assets/logos/CMIG.png",CPLE:"./assets/logos/CPLE.png",CRFB:"./assets/logos/CRFB.png",CSAN:"./assets/logos/CSAN.png",CSED:"./assets/logos/CSED.png",CSMG:"./assets/logos/CSMG.png",CSNA:"./assets/logos/CSNA.png",CSUD:"./assets/logos/CSUD.png",CXSE:"./assets/logos/CXSE.png",CYRE:"./assets/logos/CYRE.png",DEXP:"./assets/logos/DEXP.png",DIRR:"./assets/logos/DIRR.png",EGIE:"./assets/logos/EGIE.png",ELET:"./assets/logos/ELET.png",EMBJ:"./assets/logos/EMBJ.png",EMBR:"./assets/logos/EMBR.png",ENEV:"./assets/logos/ENEV.png",EQTL:"./assets/logos/EQTL.png",EVEN:"./assets/logos/EVEN.png",EZTC:"./assets/logos/EZTC.png",FIQE:"./assets/logos/FIQE.png",FLRY:"./assets/logos/FLRY.png",GGBR:"./assets/logos/GGBR.png",GRND:"./assets/logos/GRND.png",HAPV:"./assets/logos/HAPV.png",IGTI:"./assets/logos/IGTI.png",ISAE:"./assets/logos/ISAE.png",ITSA:"./assets/logos/ITSA.png",ITUB:"./assets/logos/ITUB.png",JBSS:"./assets/logos/JBSS.png",JHSF:"./assets/logos/JHSF.png",KLBN:"./assets/logos/KLBN.png",LAVV:"./assets/logos/LAVV.png",LOGG:"./assets/logos/LOGG.png",LPSB:"./assets/logos/LPSB.png",LREN:"./assets/logos/LREN.png",MDNE:"./assets/logos/MDNE.png",MELK:"./assets/logos/MELK.png",MGLU:"./assets/logos/MGLU.png",MOVI:"./assets/logos/MOVI.png",MRFG:"./assets/logos/MRFG.png",MRVE:"./assets/logos/MRVE.png",MULT:"./assets/logos/MULT.png",NTCO:"./assets/logos/NTCO.png",PCAR:"./assets/logos/PCAR.png",PETZ:"./assets/logos/PETZ.png",PFRM:"./assets/logos/PFRM.png",PINE:"./assets/logos/PINE.png",PLPL:"./assets/logos/PLPL.png",POMO:"./assets/logos/POMO.png",PRIO:"./assets/logos/PRIO.png",PSSA:"./assets/logos/PSSA.png",RADL:"./assets/logos/RADL.png",RAIL:"./assets/logos/RAIL.png",RAIZ:"./assets/logos/RAIZ.png",RDOR:"./assets/logos/RDOR.png",RECV:"./assets/logos/RECV.png",RENT:"./assets/logos/RENT.png",RIAA:"./assets/logos/RIAA.png",RSUL:"./assets/logos/RSUL.png",SANB:"./assets/logos/SANB.png",SAPR:"./assets/logos/SAPR.png",SBFG:"./assets/logos/SBFG.png",SBSP:"./assets/logos/SBSP.png",SEER:"./assets/logos/SEER.png",SHUL:"./assets/logos/SHUL.png",SLCE:"./assets/logos/SLCE.png",SUZB:"./assets/logos/SUZB.png",TAEE:"./assets/logos/TAEE.png",TEND:"./assets/logos/TEND.png",TIMS:"./assets/logos/TIMS.png",TOTS:"./assets/logos/TOTS.png",TRIS:"./assets/logos/TRIS.png",UGPA:"./assets/logos/UGPA.png",VALE:"./assets/logos/VALE.png",VBBR:"./assets/logos/VBBR.png",VITT:"./assets/logos/VITT.png",VIVA:"./assets/logos/VIVA.png",VIVT:"./assets/logos/VIVT.png",VLID:"./assets/logos/VLID.png",VULC:"./assets/logos/VULC.png",WEGE:"./assets/logos/WEGE.png",WIZC:"./assets/logos/WIZC.png",YDUQ:"./assets/logos/YDUQ.png"};
function raizLogo(ticker,assetType){const raw=String(ticker||"").toUpperCase();if(assetType&&assetType!=="stock")return raw;const m=/^(?=.*[A-Z])([A-Z0-9]{4})\d{1,2}$/.exec(raw);return m?m[1]:raw;}
function localDriveLogo(ticker,assetType){return localDriveLogoCache[raizLogo(ticker,assetType)]||null;}
const logoSourcePriority=Object.fromEntries((config.logoSourcePriority||["google_drive","google_drive_cache","neon_cache","logo_dev"]).map((source,index)=>[source,index]));
function captureLogoDevToken(row){if(logoDevToken||!row?.logo_url)return;try{const url=new URL(row.logo_url);if(url.hostname.endsWith("logo.dev"))logoDevToken=url.searchParams.get("token")||null;}catch{};}
function logoDevFallback(ticker,assetType){if(!logoDevToken||assetType==="fii"||!ticker)return null;return `https://img.logo.dev/ticker/${encodeURIComponent(String(ticker).toUpperCase())}.SA?token=${encodeURIComponent(logoDevToken)}&size=200&format=png&fallback=404`;}
function chooseLogoRow(rows){const valid=rows.filter(row=>!/(negativo|falha|invalido|pendente)/i.test(String(row.status||""))&&((row.verified_public&&row.public_image_url)||row.logo_url));const row=valid.sort((a,b)=>(logoSourcePriority[a.fonte]??9)-(logoSourcePriority[b.fonte]??9))[0]||null;if(row?.verified_public&&row.public_image_url)return {...row,logo_url:row.public_image_url};return row;}
async function neonLogos(tickers=[],types=[]){const roots=tickers.map((t,i)=>raizLogo(t,types[i]));const wanted=[...new Set(roots.filter(Boolean).filter(t=>!neonLogoCache.has(t)))];if(wanted.length){let rows=[];try{rows=await neonRows("logos",{select:"ticker,logo_url,fonte,status,public_image_url,verified_public",ticker:`in.(${wanted.join(",")})`,limit:1000});}catch{ /* Uma falha de imagem não deve derrubar o catálogo. */ }const byTicker=new Map();for(const row of rows){const key=String(row.ticker||"").toUpperCase();if(!key)continue;if(!byTicker.has(key))byTicker.set(key,[]);byTicker.get(key).push(row);}for(const key of wanted)neonLogoCache.set(key,chooseLogoRow(byTicker.get(key)||[]));}return tickers.map((t,i)=>localDriveLogo(t,types[i])||neonLogoCache.get(roots[i])?.logo_url||null);}
// Segmento de atuação NÃO é mandato: "Logística"/"Multicategoria" servem
// para papel (MXRF11/KNSC11) e tijolo (XPLG11/HGLG11). Sem family vinda
// da view (evidência/manual do robô), só rótulo de mandato classifica;
// o resto fica "Em revisão" com o segmento preservado — nunca Tijolo
// por padrão. Vocabulário alinhado ao robô: Papel/Tijolo/FOF/Híbrido.
const fiiTaxonomy={"CRI":["Papel","Recebíveis (CRI)"],"Cotas de FIIs":["FOF","Cotas de FIIs"],"Misto":["Híbrido","Misto"],"Logística":["Em revisão","Logística"],"Shoppings":["Em revisão","Shopping"],"Renda Urbana":["Em revisão","Renda urbana"],"Lajes Corporativas":["Em revisão","Lajes corporativas"],"Residencial":["Em revisão","Residencial"],"Hotéis":["Em revisão","Hotéis"],"Educacional":["Em revisão","Educacional"],"Hospitais":["Em revisão","Hospitais"],"Varejo":["Em revisão","Varejo"],"Desenvolvimento":["Em revisão","Desenvolvimento"],"Agronegócio":["Em revisão","Agronegócio"],"Fiagro":["Em revisão","Fiagro"],"Infraestrutura":["Em revisão","Infraestrutura"],"Multicategoria":["Em revisão","Multicategoria"],"Outros":["Em revisão","Outros"]};
function classifyFii(row){if(neonAssetType(row.asset_type)!=="fii")return row;const [family,segment]=fiiTaxonomy[row.setor]||["Em revisão",""];return {...row,family:row.family||family,segment:row.segment||segment,classification_status:row.classification_status||"Classificação preliminar do catálogo"};}
function badgeText(p){return p.asset_type==="fii"?p.ticker:String(p.ticker||"").slice(0,2);}
function stockValuationIndicators(rows,price,quote={}){
  const annual=(rows||[]).filter(row=>["ANUAL","DFP"].includes(String(row.periodicidade).toUpperCase())&&row.valor!=null&&Number.isFinite(Number(row.valor))).sort((a,b)=>String(b.periodo_fim).localeCompare(String(a.periodo_fim)));
  const latest=key=>annual.find(row=>String(row.indicador).toUpperCase()===key);
  const lpa=latest("LPA"),roe=latest("ROE"),n=Number(price),validPrice=price!=null&&Number.isFinite(n)&&n>0;
  // O VPA acompanha o período do LPA, como na Metodologias (o Graham usa
  // o VPA do mesmo periodo_fim do LPA); sem VPA nesse período, usa o
  // anual mais recente — sempre com o período exibido na fonte.
  const vpa=lpa?(annual.find(row=>String(row.indicador).toUpperCase()==="VPA"&&String(row.periodo_fim)===String(lpa.periodo_fim))||latest("VPA")):latest("VPA");
  const derived={LPA:lpa?.valor,VPA:vpa?.valor,ROE:roe?Number(roe.valor)*100:null,PL:validPrice&&Number(lpa?.valor)>0?n/Number(lpa.valor):null,PVP:validPrice&&Number(vpa?.valor)>0?n/Number(vpa.valor):null};
  const source={LPA:lpa,VPA:vpa,ROE:roe,PL:lpa,PVP:vpa};
  const exercicio=row=>row?.periodo_fim?String(row.periodo_fim).slice(0,4):"N/D";
  const fonteAnual=key=>"Fundamento anual — exercício "+exercicio(source[key])+((key==="PL"||key==="PVP")?" • preço atual":"");
  const fonteCotacao=key=>key==="LPA"?"Yahoo Finance — últimos 12 meses":key==="VPA"?"Yahoo Finance — último balanço":"Fonte: dados de mercado";
  // DY e ROE chegam de cotacoes_acoes como FRAÇÃO (ex.: DY 0,0796 e ROE
  // 0,2137 no ITUB4 em 08/12/2026) — verificado no Neon em 10/12/2026:
  // max(dy)=0,6044 e max(roe)=0,6817 em toda a view, nenhuma linha acima
  // de 1. A ficha exibe esses indicadores com o sufixo "%" sem converter,
  // por isso mostrava 0,08% e 0,21% em vez de 7,96% e 21,37%. O caminho
  // derivado (indicadores_valuation, também FRACAO) já multiplicava por
  // 100, mas perdia para a cotação, que é consultada primeiro. Aqui a
  // cotação passa pela mesma conversão, e o objeto de indicadores fica
  // sempre em pontos percentuais, como os testes já esperavam.
  const fracaoParaPercentual=value=>{const n=Number(value);return Number.isFinite(n)?n*100:null;};
  const fromQuote={DY:fracaoParaPercentual(quote?.dy),PL:quote?.pl,PVP:quote?.pvp,ROE:fracaoParaPercentual(quote?.roe),VPA:quote?.vpa,LPA:quote?.lpa},indicators={},sources={};
  // Fonte única: LPA, VPA, P/L e P/VP usam o fundamento anual (os mesmos
  // da Metodologias) como fonte primária; a cotação só entra quando o
  // anual não existe — e, para LPA/VPA, sempre com o rótulo 12m, nunca
  // com o rótulo do anual. DY e ROE continuam vindo da cotação (não há
  // derivado anual de DY), com o fallback anual para o ROE.
  const anualKeys=["LPA","VPA","PL","PVP"];
  for(const key of Object.keys(fromQuote)){
    if(anualKeys.includes(key)&&derived[key]!=null){indicators[key]=derived[key];sources[key]=fonteAnual(key);continue;}
    if(fromQuote[key]!=null&&fromQuote[key]!==""){
      if(key==="LPA"||key==="VPA"){indicators[key+"_12M"]=fromQuote[key];sources[key+"_12M"]=fonteCotacao(key);}
      else{indicators[key]=fromQuote[key];sources[key]="Fonte: dados de mercado";}
    }else if(derived[key]!=null){indicators[key]=derived[key];sources[key]=fonteAnual(key);}
  }
  // O LPA/VPA do Yahoo (12 meses) não sobrescreve mais o anual: quando
  // existe e difere dele, aparece separado, com rótulo próprio.
  if(derived.LPA!=null&&quote?.lpa!=null&&quote.lpa!==""&&Number(quote.lpa)!==Number(derived.LPA)){indicators.LPA_12M=quote.lpa;sources.LPA_12M="Yahoo Finance — últimos 12 meses";}
  if(derived.VPA!=null&&quote?.vpa!=null&&quote.vpa!==""&&Number(quote.vpa)!==Number(derived.VPA)){indicators.VPA_12M=quote.vpa;sources.VPA_12M="Yahoo Finance — último balanço";}
  return {indicators,sources};
}
async function neonRows(view,params={}){const url=new URL(config.dataApiUrl+"/"+view);for(const [key,value] of Object.entries(params))if(value!==undefined&&value!==null&&value!=="")url.searchParams.set(key,String(value));const response=await fetch(url,{headers:{Authorization:"Bearer "+activeToken,Accept:"application/json"},signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error("Neon Data API indisponível ("+response.status+").");return response.json();}
const catalogTypes={stock:"acao",fii:"fii",etf:"etf",bdr:"bdr",crypto:"cripto",currency:"moeda"};
const catalogFilterCache=new Map();
async function neonCatalog(query,assetType,mapAsset){
  const type=catalogTypes[assetType]||assetType;
  let filters=catalogFilterCache.get(type);
  if(!filters){filters=await neonRows("catalogo_filtros",{select:"asset_type,setor,subsetor,segmento,family,segment",asset_type:"eq."+type,limit:500});catalogFilterCache.set(type,filters);}
  const q=String(query.get("q")||"").replace(/[^\p{L}\p{N} ._-]/gu,"").slice(0,60).trim();
  const sector=query.get("sector")||"",family=query.get("family")||"",segment=query.get("segment")||"",subsetor=query.get("subsetor")||"";
  const selected=filters.filter(row=>(!sector||row.setor===sector)&&(!family||row.family===family)&&(!segment||row.segment===segment)&&(!subsetor||row.subsetor===subsetor));
  const page=Math.max(1,Number(query.get("page")||1)),size=Math.min(100,Math.max(1,Number(query.get("page_size")||24)));
  const params={select:"*",asset_type:"eq."+type,order:"ticker.asc",offset:(page-1)*size,limit:size+1};
  const conditions=[];
  if(q)conditions.push(`or(ticker.ilike.*${q}*,nome.ilike.*${q}*)`);
  if(sector||family||segment){
    const values=[...new Set(selected.map(row=>row.setor).filter(Boolean))];
    const quoted=values.map(v=>'"'+String(v).replace(/["\\]/g,"")+'"').join(",");
    if(selected.some(row=>row.setor==null)&&values.length)conditions.push(`or(setor.is.null,setor.in.(${quoted}))`);
    else if(selected.some(row=>row.setor==null))params.setor="is.null";
    else if(values.length)params.setor=`in.(${quoted})`;
    else return {data:[],has_more:false,sectors:[],subsetores:[],families:[],segments:[]};
  }
  if(subsetor){const sq='"'+subsetor.replace(/["\\]/g,"")+'"';conditions.push(`subsetor.in.(${sq})`);}
  if(conditions.length===1&&conditions[0].startsWith("or("))params.or=conditions[0].slice(2);
  else if(conditions.length)params.and=`(${conditions.join(",")})`;
  const found=await neonRows("catalogo_ativos",params),rows=found.slice(0,size).map(mapAsset);
  const logos=await neonLogos(rows.map(row=>row.ticker),rows.map(row=>row.asset_type));
  const scope=filters.filter(row=>!sector||row.setor===sector);
  return {data:rows.map((row,i)=>({...row,logo_url:logos[i]||null})),has_more:found.length>size,
    sectors:[...new Set(filters.map(row=>row.setor).filter(Boolean))].sort(),
    subsetores:[...new Set(scope.map(row=>row.subsetor).filter(Boolean))].sort(),
    families:[...new Set(scope.map(row=>row.family).filter(Boolean))].sort(),
    segments:[...new Set(scope.filter(row=>!family||row.family===family).map(row=>row.segment).filter(Boolean))].sort()};
}
// Caminho de proventos do painel do ativo (PR #47: os 12 mais recentes).
// Sem `days`, o endpoint usa a janela padrão de 730 dias. NÃO herdar os
// 120 dias do histórico de preço (`selectedDays`): a janela curta truncava
// o painel — TAEE11 mostrava só 2 eventos (R$ 1,66) enquanto a tela global
// (365 dias) somava 4 (R$ 3,12), na mesma view. A divergência era só a
// janela; a fonte é a mesma (carteira_api.proventos).
function assetIncomePath(ticker, assetType){
  return "/api/v1/assets/"+encodeURIComponent(ticker)+"/income?asset_type="+encodeURIComponent(assetType);
}
async function neonRequest(path){
  const parsed=new URL(path,"https://carteira.local"),parts=parsed.pathname.split("/").filter(Boolean),query=parsed.searchParams;
  if(parts[0]!=="api"||parts[1]!=="v1"||parts[2]!=="assets"){
    if(parsed.pathname==="/api/v1/market/overview"){return {data:await neonRows("mercado",{select:"*",limit:500})};}
    if(parsed.pathname==="/api/v1/income"){
      // Agenda/histórico global de proventos (view carteira_api.proventos,
      // migration 20261210_proventos). A view só existe depois de aplicada
      // no Neon — sem ela, neonRows lança e a tela mostra o aviso.
      const days=Math.min(730,Math.max(7,Number(query.get("days")||365)));
      const cutoff=new Date();cutoff.setUTCDate(cutoff.getUTCDate()-days);
      const params={select:"*",order:"data_ex.desc",limit:1000,"data_ex":"gte."+cutoff.toISOString().slice(0,10)};
      const classeMap={stock:"ACAO",fii:"FII",etf:"ETF",bdr:"BDR"};
      const classe=classeMap[neonAssetType(query.get("asset_type"))];
      if(classe)params.classe="eq."+classe;
      const q=String(query.get("q")||"").replace(/[^\p{L}\p{N} ._-]/gu,"").slice(0,60).trim();
      if(q)params.or=`(ticker.ilike.*${q}*,nome.ilike.*${q}*)`;
      const rows=await neonRows("proventos",params);
      const events=rows.map(mapProventoRow).filter(Boolean);
      return {data:events,coverage:resumoCobertura(events)};
    }
    throw new Error("Endpoint não mapeado na Neon: "+path);
  }
  const ticker=parts[3],assetType=neonAssetType(query.get("asset_type")),view=assetType==="stock"?"cotacoes_acoes":assetType==="fii"?"cotacoes_fiis":"instrumentos";
  const mapAsset=row=>({...row,asset_type:neonAssetType(row.asset_type||assetType),name:row.nome||row.nome_emissor,updated_at:row.atualizado_em||row.data_coleta||row.referencia_em,price:row.preco??row.fechamento});
  if(!ticker){
    return neonCatalog(query,assetType,row=>mapAsset(classifyFii(row)));
  }
  if(parts.length===4){
    const assets=await neonRows("catalogo_ativos",{select:"*",ticker:"eq."+ticker,asset_type:"eq."+(catalogTypes[assetType]||assetType),limit:1}),base=classifyFii(assets[0]||{ticker,asset_type:assetType}),logoRows=await neonRows("logos",{select:"ticker,logo_url,fonte,status,public_image_url,verified_public",ticker:"eq."+raizLogo(ticker,assetType),limit:1000}).catch(()=>[]),logo=chooseLogoRow(logoRows);
    let quote=null;
    if(view==="instrumentos"){const rows=await neonRows("instrumentos",{select:"*",ticker:"eq."+ticker,limit:1});quote=rows[0];}
    else {const rows=await neonRows(view,{select:"*",ticker:"eq."+ticker,order:"data_referencia.desc",limit:1});quote=rows[0];}
    const capital=assetType==="stock"?await neonRows("capital_acoes",{select:"*",ticker:"eq."+ticker,limit:1}).then(rows=>rows[0]||{}).catch(()=>({})):{};
    const price=quote?.preco??quote?.fechamento??base.price??null;
    const valuation=assetType==="stock"?await neonRows("indicadores_valuation",{select:"indicador,valor,periodo_fim,periodicidade",ticker:"eq."+ticker,order:"periodo_fim.desc",limit:200}).then(rows=>stockValuationIndicators(rows,price,quote)).catch(()=>({indicators:{DY:quote?.dy,PL:quote?.pl,PVP:quote?.pvp,ROE:quote?.roe,VPA_12M:quote?.vpa,LPA_12M:quote?.lpa},sources:{LPA_12M:"Yahoo Finance — últimos 12 meses",VPA_12M:"Yahoo Finance — último balanço"}})):null;
    const indicators=assetType==="stock"?valuation.indicators:assetType==="fii"?{DY:quote?.dy,PVP:quote?.pvp,VPA:quote?.vpa,MONTHLY_DIVIDEND:quote?.dividendo_mensal,LIQUIDITY:quote?.liquidez}:{VARIATION:quote?.variacao_percentual,VOLUME:quote?.volume};
    return {data:{...mapAsset(base),...(quote||{}),price,updated_at:quote?.data_referencia??quote?.referencia_em??base.atualizado_em??null,logo_url:localDriveLogo(ticker,assetType)||logo?.logo_url||null,share_capital:capital,indicators,indicator_sources:valuation?.sources||{},asset_type:assetType}};
  }
  if(parts[4]==="history"){const rows=await neonRows(view==="instrumentos"?"instrumentos":view,{select:"*",ticker:"eq."+ticker,order:"data_referencia.asc",limit:1000});return {data:rows.filter(row=>!query.get("days")||String(row.data_referencia||row.referencia_em).slice(0,10)>=neonDateFilter(query.get("days"))).map(row=>({date:row.data_referencia||row.referencia_em,price:row.preco??row.fechamento,close:row.preco??row.fechamento,source:row.fonte,source_quality:row.qualidade_fonte}))};}
  if(parts[4]==="corporate-events"){const rows=await neonRows("eventos_corporativos",{select:"*",ticker:"eq."+ticker,order:"data_referencia.desc",limit:1000});return {data:rows.map(row=>({...row,event_type:row.tipo,effective_date:row.data_referencia,factor:row.fator}))};}
  if(parts[4]==="fundamentals"){const facts=await neonRows("fundamentos",{select:"*",ticker:"eq."+ticker,order:"periodo_fim.desc",limit:2000}),derived=await neonRows("indicadores_valuation",{select:"*",ticker:"eq."+ticker,order:"periodo_fim.desc",limit:1000});return {data:{facts,derived_indicators:derived}};}
  if(parts[4]==="income"){
    // Proventos do ativo (view carteira_api.proventos). `days` limita a
    // janela pela data-ex; sem ele, devolve todo o histórico (limite 1000).
    const days=query.get("days")?Math.min(730,Math.max(7,Number(query.get("days")))):730;
    const cutoff=new Date();cutoff.setUTCDate(cutoff.getUTCDate()-days);
    const rows=await neonRows("proventos",{select:"*",ticker:"eq."+ticker,asset_type:"eq."+(catalogTypes[assetType]||assetType),order:"data_ex.desc",limit:1000,"data_ex":"gte."+cutoff.toISOString().slice(0,10)});
    return {data:rows.map(mapProventoRow).filter(Boolean)};
  }
  if(parts[4]==="coverage"){
    // Cobertura real dos métodos (ações): calculada a partir dos dados
    // que o Neon de fato devolve para o ticker — fundamentos,
    // indicadores_valuation e a cotação mais recente — em vez da lista
    // vazia fixa que marcava tudo como "SIMULAÇÃO" e nunca bloqueava
    // um método por falta de dados. Outras classes não têm métodos de
    // valuation nesta Carteira.
    if(assetType!=="stock")return {data:[]};
    const [facts,derived,quotes]=await Promise.all([
      neonRows("fundamentos",{select:"*",ticker:"eq."+ticker,order:"periodo_fim.desc",limit:2000}),
      neonRows("indicadores_valuation",{select:"*",ticker:"eq."+ticker,order:"periodo_fim.desc",limit:1000}),
      neonRows("cotacoes_acoes",{select:"*",ticker:"eq."+ticker,order:"data_referencia.desc",limit:1}),
    ]);
    const quote=quotes[0]||{};
    return {data:avaliarCobertura({derived,facts,price:quote.preco??quote.fechamento,pl:quote.pl})};
  }
  throw new Error("Endpoint de ativo não mapeado na Neon: "+path);
}
const api = async path => {
  const owner=currentUser?.id, epoch=marketEpoch, token=activeToken;
  if(!owner||!token)throw new Error("Sessão encerrada.");
  const key=owner+":"+path, entry=marketCache.get(key);
  if(entry&&entry.expires>Date.now())return entry.value;
  if(marketPending.has(key))return marketPending.get(key);
  const request=(async()=>{
    try{
      const value=await neonRequest(path);
      if(epoch!==marketEpoch||currentUser?.id!==owner)throw new Error("Sessão alterada.");
      marketCache.delete(key);marketCache.set(key,{value,expires:Date.now()+ttlFor(path)});
      if(marketCache.size>100)marketCache.delete(marketCache.keys().next().value);
      return value;
    }catch(e){if(e.name==="AbortError"||e.name==="TimeoutError")throw new Error("A Neon demorou a responder. Tente novamente.");throw e;}
  })();
  marketPending.set(key,request);
  try{return await request;}finally{if(marketPending.get(key)===request)marketPending.delete(key);}
};
const positionValue = p => number(quotes[assetKey(p)]?.price || p.average_price) * number(p.quantity);
const transactionTotal = t => number(t.total_value) || number(t.quantity) * number(t.unit_price);
const validFactor = event => {
  const kind = String(event.event_type || event.type || event.kind || "").toLowerCase();
  const factor = number(event.factor);
  return factor > 0 && (kind.includes("desdob") || kind.includes("split") || kind.includes("grup") || kind.includes("reverse")) ? factor : 1;
};
const eventDate = event => event.effective_date || event.date || event.ex_date || null;
const pointDate = point => point.date || point.reference_date || point.observed_at?.slice(0, 10);
const pointPrice = point => number(point.price || point.close || point.closing_price || point.value);

function normalizedList(payload) { return Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : []; }
function eventAdjustedQuantity(p, atDate, events = []) {
  let quantity = 0;
  for (const t of transactions.filter(t => t.ticker === p.ticker && t.asset_type === p.asset_type && t.traded_at <= atDate)) {
    const signal = t.operation === "sell" ? -1 : (t.operation === "buy" || t.operation === "adjustment" ? 1 : 0);
    if (!signal) continue;
    const factor = events.filter(event => {
      const day = eventDate(event);
      return day && day >= t.traded_at && day <= atDate;
    }).reduce((total, event) => total * validFactor(event), 1);
    quantity += signal * number(t.quantity) * factor;
  }
  return Math.max(0, quantity);
}
function svgChart(points, valueField, label) {
  const valid=points.filter(p=>Number.isFinite(Number(p[valueField]))&&pointDate(p));
  if(!valid.length)return '<div class="chart-empty"><span>◌</span><p>Não há histórico suficiente para exibir este gráfico.</p></div>';
  const width=760,height=310,left=82,right=22,top=22,bottom=48,plotW=width-left-right,plotH=height-top-bottom;
  const values=valid.map(p=>Number(p[valueField])),rawMin=Math.min(...values),rawMax=Math.max(...values),padding=Math.max((rawMax-rawMin)*.1,Math.abs(rawMax)*.005,.01),min=rawMin-padding,max=rawMax+padding,spread=max-min;
  const x=i=>left+(valid.length===1?plotW/2:i/(valid.length-1)*plotW),y=v=>top+plotH-(v-min)/spread*plotH;
  const line=valid.map((p,i)=>`${x(i).toFixed(2)},${y(Number(p[valueField])).toFixed(2)}`).join(" ");
  const area=valid.length>1?`${left},${top+plotH} ${line} ${left+plotW},${top+plotH}`:"";
  const fmtValue=v=>money.format(v),chartId=`area-${valueField}-${Math.random().toString(36).slice(2,8)}`;
  const grid=[0,.5,1].map(frac=>{const yy=top+frac*plotH,vv=max-frac*spread;return `<line class="chart-gridline" x1="${left}" x2="${left+plotW}" y1="${yy}" y2="${yy}"/><text class="chart-axis-label" x="${left-10}" y="${yy+4}" text-anchor="end">${fmtValue(vv)}</text>`;}).join("");
  const labelPoints=[0,Math.floor((valid.length-1)/2),valid.length-1].filter((n,i,a)=>a.indexOf(n)===i);
  const xlabels=labelPoints.map(i=>`<text class="chart-axis-label" x="${x(i)}" y="${height-12}" text-anchor="${i===0?"start":i===valid.length-1?"end":"middle"}">${escape(displayDate(pointDate(valid[i])))}</text>`).join("");
  const markers=valid.map((p,i)=>`<circle class="chart-marker" cx="${x(i)}" cy="${y(Number(p[valueField]))}" r="${valid.length>40?5:7}" tabindex="0" data-date="${escape(displayDate(pointDate(p)))}" data-value="${escape(fmtValue(Number(p[valueField])))}" aria-label="${escape(displayDate(pointDate(p)))}: ${escape(fmtValue(Number(p[valueField])))}"><title>${escape(displayDate(pointDate(p)))} • ${escape(fmtValue(Number(p[valueField])))}</title></circle>`).join("");
  return `<svg class="professional-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}"><defs><linearGradient id="${chartId}" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--chart-accent)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--chart-accent)" stop-opacity="0"/></linearGradient></defs>${grid}${area?`<polygon class="chart-area" points="${area}" fill="url(#${chartId})"/>`:""}<polyline class="chart-line" points="${line} ${valid.length===1?line:""}"/>${markers}${xlabels}</svg>`;
}
function showChartPoint(target){const marker=target?.closest?.(".chart-marker"),chart=marker?.closest(".chart");if(!chart)return;let tip=chart.querySelector(".chart-hover");if(!tip){tip=document.createElement("div");tip.className="chart-hover";chart.append(tip);}tip.textContent=marker.dataset.date+" • "+marker.dataset.value;const a=marker.getBoundingClientRect(),b=chart.getBoundingClientRect();tip.style.left=Math.max(6,Math.min(b.width-tip.offsetWidth-6,a.left+a.width/2-b.left))+"px";tip.style.top=Math.max(4,a.top-b.top-44)+"px";tip.hidden=false;}
function hideChartPoint(target){const chart=target?.closest?.(".chart");if(chart){const tip=chart.querySelector(".chart-hover");if(tip)tip.hidden=true;}}
document.addEventListener("pointerover",e=>showChartPoint(e.target));document.addEventListener("pointerout",e=>{if(e.target?.matches?.(".chart-marker"))hideChartPoint(e.target);});document.addEventListener("focusin",e=>showChartPoint(e.target));document.addEventListener("focusout",e=>{if(e.target?.matches?.(".chart-marker"))hideChartPoint(e.target);});
function xirr(flows) {
  if (flows.length < 2 || !flows.some(f => f.amount < 0) || !flows.some(f => f.amount > 0)) return null;
  const t0 = new Date(flows[0].date + "T12:00:00Z");
  const npv = rate => flows.reduce((sum, flow) => sum + flow.amount / Math.pow(1 + rate, (new Date(flow.date + "T12:00:00Z") - t0) / 86400000 / 365), 0);
  let rate = 0.1;
  for (let i = 0; i < 80; i++) { const value = npv(rate), h = 0.000001, slope = (npv(rate + h) - value) / h; if (!Number.isFinite(slope) || Math.abs(slope) < 1e-10) return null; const next = rate - value / slope; if (!Number.isFinite(next) || next <= -0.9999 || next > 1000) return null; if (Math.abs(next - rate) < 1e-7) return next; rate = next; }
  return null;
}
function portfolioHistory(priceSeriesByAsset, eventSeriesByAsset) {
  const allDates = [...new Set(Object.values(priceSeriesByAsset).flat().map(pointDate).filter(Boolean))].sort();
  return allDates.map(day => {
    let value = 0, cash = 0, externalFlow = 0;
    for (const p of positions) {
      const key = assetKey(p); const points = priceSeriesByAsset[key] || [];
      const last = [...points].reverse().find(point => pointDate(point) <= day); if (!last) continue;
      const quantity = eventAdjustedQuantity(p, day, eventSeriesByAsset[key] || []);
      value += quantity * pointPrice(last);
    }
    for (const t of transactions.filter(t => t.traded_at <= day)) {
      const total = transactionTotal(t);
      if (t.operation === "dividend") cash += total;
      if (t.operation === "fee") cash -= total;
      if (t.traded_at === day && t.operation === "buy") externalFlow += total;
      if (t.traded_at === day && t.operation === "sell") externalFlow -= total;
    }
    return { date: day, value: value + cash, externalFlow };
  });
}
function twr(points) {
  if (points.length < 2) return null; let factor = 1;
  for (let i = 1; i < points.length; i++) { const base = points[i - 1].value + points[i].externalFlow; if (base > 0 && points[i].value >= 0) factor *= points[i].value / base; }
  return (factor - 1) * 100;
}
function statusText(record) {
  const source = record?.source || "fonte não informada"; const quality = record?.source_quality || record?.quality || "qualidade não informada";
  return `${source} • ${quality}`;
}
async function loadQuotes(revision,snapshot){
  const queue=snapshot.filter(p=>apiTypes.has(p.asset_type)&&!Number(quotes[assetKey(p)]?.price));
  quoteProgress={done:0,total:queue.length,failed:0};render();let cursor=0;
  async function worker(){while(cursor<queue.length){const p=queue[cursor++];if(revision!==dataRevision)return;try{const response=await api("/api/v1/assets/"+encodeURIComponent(p.ticker)+"?asset_type="+encodeURIComponent(p.asset_type));if(revision!==dataRevision)return;const data=response.data||response;if(Number(data.price)>0)quotes[assetKey(p)]=data;else quoteProgress.failed++;}catch(_){quoteProgress.failed++;}if(revision!==dataRevision)return;quoteProgress.done++;render();}}
  await Promise.all(Array.from({length:Math.min(6,queue.length)},worker));if(revision===dataRevision){quoteProgress=null;render();}
}
async function loadData(){
  const revision=++dataRevision;
  const [p,t]=await Promise.all([supabase.from("positions").select("id,ticker,asset_type,quantity,average_price").order("ticker"),supabase.from("transactions").select("id,position_id,ticker,asset_type,operation,traded_at,quantity,unit_price,total_value,notes").order("traded_at")]);
  if(revision!==dataRevision||!currentUser)return;
  if(p.error||t.error){message("#app-message","Não foi possível carregar seus dados privados.",true);return;}
  positions=p.data||[];transactions=t.data||[];
  quotes=Object.fromEntries(Object.entries(quotes).filter(([key])=>positions.some(p=>assetKey(p)===key)));
  render();void loadQuotes(revision,positions.slice());
}
function render() {
  renderWorkspace({ positions, transactions, quotes, types, money, positionValue, transactionTotal, operationName });
  const invested = positions.reduce((sum, p) => sum + number(p.average_price) * number(p.quantity), 0);
  const marketValue = positions.reduce((sum, p) => sum + positionValue(p), 0);
  $("#total-invested").textContent = money.format(invested); $("#total-value").textContent = money.format(marketValue); $("#total-assets").textContent = positions.length;
  $("#market-status").textContent = quoteProgress?`Carregando cotações ${quoteProgress.done}/${quoteProgress.total}…`:positions.length?`${Object.keys(quotes).length} de ${positions.length} posições com cotação`:`Sua carteira ainda não tem ativos.`; $("#updated-at").textContent = positions.length ? "Dados pessoais carregados; cotações conforme cobertura da API." : "Cadastre uma posição e as transações reais para medir a rentabilidade.";
  const list = $("#positions-list");
  const term = ($("#position-search").value || "").trim().toUpperCase(), filter = $("#position-filter").value;
  const shown = positions.filter(p => (!filter || p.asset_type === filter) && p.ticker.includes(term));
  list.innerHTML = shown.length ? shown.map(p => { const quote = quotes[assetKey(p)]; return `<div class="position-row"><div><div class="ticker">${escape(p.ticker)}</div><div class="asset-type">${types[p.asset_type] || escape(p.asset_type)}</div></div><div class="asset-meta">${number(p.quantity).toLocaleString("pt-BR")} unidades<br>PM ${money.format(p.average_price)}</div><div class="value"><strong>${money.format(positionValue(p))}</strong><small>${quote?.price ? `Cotação: ${money.format(quote.price)}` : "Sem cotação: preço médio"}</small></div><div class="row-actions"><button class="secondary analyze" data-id="${p.id}">Abrir análise</button><button class="secondary transact" data-id="${p.id}">Transação</button><button class="secondary edit" data-id="${p.id}">Editar</button></div></div>`; }).join("") : '<p class="empty">Nenhuma posição encontrada.</p>';
  document.querySelectorAll(".analyze").forEach(b => b.onclick = () => openAsset(positions.find(p => p.id === b.dataset.id)));
  document.querySelectorAll(".transact").forEach(b => b.onclick = () => openTransaction(positions.find(p => p.id === b.dataset.id)));
  document.querySelectorAll(".edit").forEach(b => b.onclick = () => openPosition(positions.find(p => p.id === b.dataset.id)));
  $("#transactions-list").innerHTML = transactions.length ? transactions.slice().reverse().slice(0, 8).map(t => `<li><b>${escape(t.ticker)}</b> • ${operationName(t.operation)} • ${dates.format(new Date(t.traded_at + "T12:00:00"))} • ${money.format(transactionTotal(t))}</li>`).join("") : '<li>Nenhuma transação registrada: TWR e XIRR ficam indisponíveis.</li>';
}
function operationName(op) { return ({ buy:"Compra", sell:"Venda", dividend:"Provento", fee:"Custo", adjustment:"Ajuste" })[op] || op; }
function openPosition(p, selected = null) { $("#position-form").reset(); $("#position-id").value = p?.id || ""; $("#position-title").textContent = p ? "Editar posição" : "Adicionar posição"; if (p) { $("#position-ticker").value = p.ticker; $("#position-type").value = p.asset_type; $("#position-quantity").value = p.quantity; $("#position-average").value = p.average_price; } $("#position-ticker").readOnly=!!selected||!!p; $("#position-type").disabled=!!selected||!!p; if (selected) { $("#position-ticker").value=selected.ticker; $("#position-type").value=selected.asset_type; } $("#position-dialog").showModal(); }
function transactionMode(){return $("#transaction-operation").value === "sell" ? "sell" : "buy";}
function updateTransactionAssets(selectedTicker=""){
  const kind=$("#transaction-category").value, items=positions.filter(p=>p.asset_type===kind), list=$("#transaction-asset-options");
  list.innerHTML=items.map(p=>`<option value="${escape(p.ticker)}"></option>`).join("");
  const found=items.find(p=>p.ticker.toUpperCase()===String(selectedTicker).trim().toUpperCase());
  if(found){$("#transaction-asset-search").value=found.ticker;$("#transaction-position").value=found.id;$("#transaction-ticker").value=found.ticker;$("#transaction-type").value=found.asset_type;}
  else {$("#transaction-asset-search").value="";$("#transaction-position").value="";$("#transaction-ticker").value="";$("#transaction-type").value=kind;}
  $("#transaction-asset-search").disabled=!items.length;
  $("#transaction-asset-search").placeholder=items.length?"Busque entre os ativos da sua carteira":"Você ainda não tem ativo dessa categoria";
  updateTransactionTotal();
}
function updateTransactionTotal(){
  const extra=$("#transaction-extra-operation").value, op=extra||transactionMode();
  $("#transaction-operation").value=op;
  const costs=number($("#transaction-brokerage").value)+number($("#transaction-fees").value);
  const gross=number($("#transaction-price").value)*number($("#transaction-quantity").value);
  const total=extra?number($("#transaction-extra-total").value):(op==="sell"?gross-costs:gross+costs);
  $("#transaction-total").value=Math.max(0,total).toFixed(2);
  $("#transaction-total-preview").textContent=money.format(Math.max(0,total));
  $("#transaction-total-label").textContent=op==="sell"?"Total líquido da venda":op==="buy"?"Total da compra":"Valor do lançamento";
  $("#transaction-extra-total-wrap").classList.toggle("hidden",!extra);
  $("#transaction-price").required=!extra;$("#transaction-quantity").required=!extra;$("#transaction-extra-total").required=!!extra;
  $("#transaction-price").disabled=!!extra;$("#transaction-quantity").disabled=!!extra;
  $("#transaction-brokerage").disabled=!!extra;$("#transaction-fees").disabled=!!extra;
  $("#transaction-mode").querySelectorAll("[data-transaction-mode]").forEach(b=>{const active=!extra&&b.dataset.transactionMode===op;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});
}
function openTransaction(p) { $("#transaction-form").reset(); $("#transaction-date").value=dateISO(new Date()); $("#transaction-category").value=p.asset_type; updateTransactionAssets(p.ticker); $("#transaction-price").value=quotes[assetKey(p)]?.price ?? p.average_price ?? ""; $("#transaction-title").textContent="Adicionar transação"; $("#transaction-extra-operation").value=""; $("#transaction-operation").value="buy"; updateTransactionTotal(); $("#transaction-dialog").showModal(); }
async function personalValuation(p, method) { const result = await supabase.from("personal_valuations").select("*").eq("ticker", p.ticker).eq("asset_type", p.asset_type).eq("method", method).maybeSingle(); return result.data; }
async function saveValuation(p, method, ceiling, assumptions) { if(p.asset_type!=="stock")throw new Error("Metodologias somente para ações."); const { error } = await supabase.from("personal_valuations").upsert({ ticker:p.ticker, asset_type:p.asset_type, method, ceiling_price:ceiling, assumptions }, { onConflict:"user_id,ticker,asset_type,method" }); if (error) throw error; }
function assetIdentity(p,asset={}){
  const identity=$("#asset-identity");identity.replaceChildren();const logo=asset.logo_url||p.logo_url,mark=document.createElement("span");mark.className="asset-logo badge-"+p.asset_type;mark.textContent=badgeText(p);
  if(typeof logo==="string"&&(logo.startsWith("https://")||logo.startsWith("./assets/logos/"))){const image=document.createElement("img");image.src=logo;image.alt="";image.referrerPolicy="no-referrer";image.loading="lazy";image.onerror=()=>image.remove();mark.append(image);}identity.append(mark);
  $("#asset-title").textContent=p.ticker+" • "+(types[p.asset_type]||p.asset_type);
  $("#asset-subtitle").textContent=(p.asset_type==="fii"?[asset.name||p.name,asset.family||p.family,asset.segment||p.segment,asset.classification_status||p.classification_status]:[asset.name||p.name,asset.classification?.sector||asset.setor||p.setor,asset.classification?.subsector||asset.subsetor||p.subsetor,asset.segmento||p.segmento]).filter(Boolean).join(" • ")||"Dados da carteira e do mercado";
  const price=asset.price??p.price??quotes[assetKey(p)]?.price,updated=String(asset.updated_at||"");$("#asset-current-price").textContent=price!=null?money.format(Number(price)):"Indisponível";$("#asset-price-reference").textContent=/^\d{4}-\d{2}-\d{2}/.test(updated)?"Referência: "+displayDate(updated):"Cotação e referência retornadas pela API";
}
function assetIndicators(p,asset){
  const indicators=asset.indicators||{},labels={DY:"Dividend Yield",LPA:"Lucro por ação",LPA_12M:"LPA 12m — Yahoo",MONTHLY_DIVIDEND:"Rendimento por cota",PL:"Preço/Lucro",PVP:"Preço/Valor Patrimonial",ROE:"Retorno sobre patrimônio",VPA:p.asset_type==="fii"?"Valor patrimonial por cota":"Valor patrimonial por ação",VPA_12M:"VPA 12m — Yahoo",LIQUIDITY:"Liquidez",VARIATION:"Variação da última sessão",VOLUME:"Volume negociado"};
  const explanations={
    DY:"Rendimento distribuído em relação ao preço do ativo no período informado pela fonte. Não garante pagamentos futuros.",
    LPA:"Lucro líquido atribuído a cada ação. Ajuda a comparar o lucro com o preço negociado.",
    LPA_12M:"Lucro por ação dos últimos 12 meses, do Yahoo Finance. Não é o LPA do exercício anual da CVM.",
    MONTHLY_DIVIDEND:"Valor distribuído por cota no mês de referência, quando a fonte oferece esse dado.",
    PL:"Preço dividido pelo lucro por ação. Mostra quantas vezes o lucro anual está embutido no preço; lucros negativos exigem cuidado.",
    PVP:"Preço dividido pelo valor patrimonial por ação ou cota. Compara o preço de mercado com o patrimônio contábil.",
    ROE:"Lucro líquido dividido pelo patrimônio líquido. Indica o retorno contábil sobre o capital próprio.",
    VPA:"Patrimônio líquido dividido pelo número de ações ou cotas.",
    VPA_12M:"Valor patrimonial por ação do último balanço, do Yahoo Finance. Não é o VPA do exercício anual da CVM.",
    LIQUIDITY:"Indicador de negociação informado pela fonte do fundo; consulte a unidade e data da referência.",
    VARIATION:"Variação percentual da última sessão informada pela fonte, sem comparação com outros períodos.",
    VOLUME:"Volume de negociação informado pela fonte para a última referência.",
  };
  const help=(key,label)=>{const explanation=explanations[key];if(!explanation)return "";const id="help-"+key.toLowerCase();return `<span class="metric-help-wrap"><button class="metric-help" type="button" aria-label="Explicar ${escape(label)}" aria-describedby="${id}">?</button><span class="metric-help-text" role="tooltip" id="${id}">${escape(explanation)}</span></span>`;};
  const show=(key,value)=>{const n=Number(value);if(["LPA","VPA","LPA_12M","VPA_12M","MONTHLY_DIVIDEND"].includes(key))return money.format(n);if(key==="DY"&&p.asset_type==="fii")return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(n*100)+"%";if(["DY","ROE","VARIATION"].includes(key))return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(n)+"%";if(["PL","PVP"].includes(key))return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(n)+"×";return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(n);};
  const available=Object.entries(indicators).filter(([,v])=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v)));
  $("#asset-indicators").innerHTML=available.length?available.map(([k,v])=>{const key=k.toUpperCase();return `<article class="stat"><span class="metric-label">${escape(labels[key]||key)}${help(key,labels[key]||key)}</span><strong>${show(key,v)}</strong><small>${escape(asset.indicator_sources?.[key]||"Fonte: dados de mercado")}</small></article>`;}).join(""):'<p class="data-note">Indicadores desta classe ainda não estão disponíveis na fonte consultada. O preço e o histórico podem estar disponíveis acima.</p>';
  if(p.asset_type==="stock"){const capital=asset.share_capital||{},integer=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}),shares=v=>v!=null&&Number.isSafeInteger(Number(v))&&Number(v)>=0?integer.format(Number(v)):"Não confirmado";$("#asset-indicators").insertAdjacentHTML("beforeend",`<article class="stat share-stat"><span class="metric-label">Ações do ticker <span class="metric-help-wrap"><button class="metric-help" type="button" aria-label="Explicar ações do ticker" aria-describedby="help-ticker-shares">?</button><span class="metric-help-text" role="tooltip" id="help-ticker-shares">Quantidade de ações emitidas nesta classe e neste código, quando confirmada pela fonte.</span></span></span><strong>${shares(capital.ticker_shares)}</strong><small>${capital.reference_date?"Referência "+escape(capital.reference_date):"Sem conciliação confirmada"}</small></article><article class="stat share-stat"><span class="metric-label">Total de ações da empresa <span class="metric-help-wrap"><button class="metric-help" type="button" aria-label="Explicar total de ações da empresa" aria-describedby="help-company-shares">?</button><span class="metric-help-text" role="tooltip" id="help-company-shares">Total de ações emitidas pela companhia, considerando todas as classes. Uma estimativa não substitui a confirmação oficial.</span></span></span><strong>${shares(capital.company_shares)}</strong><small>${capital.status==="ESTIMATIVA_YAHOO"?"Estimativa Yahoo; não equivale ao capital emitido confirmado.":"Não somar entre classes do mesmo emissor."}</small></article>`);}
}
function openAsset(p){if(!p||!currentUser)return;if(!location.hash.startsWith("#ativo/"))assetOrigin=location.hash==="#carteira"?"#carteira":"#mercado";$("#asset-back").href=assetOrigin;currentAsset={...p};window.activeAsset=currentAsset;const hash=`#ativo/${encodeURIComponent(p.asset_type)}/${encodeURIComponent(p.ticker)}`;if(location.hash!==hash)location.hash=hash;renderAssetPage(currentAsset);}
function restoreActiveAsset(){const match=location.hash.match(/^#ativo\/([^/]+)\/(.+)$/);if(!match||!currentUser)return;let kind,ticker;try{kind=decodeURIComponent(match[1]);ticker=decodeURIComponent(match[2]);}catch{return;}const item=positions.find(p=>p.ticker===ticker&&p.asset_type===kind)||(currentAsset?.ticker===ticker&&currentAsset?.asset_type===kind?currentAsset:null)||{ticker,asset_type:kind};if(item.ticker===ticker&&item.asset_type===kind)openAsset(item);}
async function renderAssetPage(p){if(!currentUser)return;currentAsset={...p};window.activeAsset=currentAsset;const revision=++assetRevision,owner=currentUser.id,valid=()=>revision===assetRevision&&currentUser?.id===owner&&currentAsset?.ticker===p.ticker&&location.hash.startsWith("#ativo/");const owned=positions.find(x=>x.ticker===p.ticker&&x.asset_type===p.asset_type),path="/api/v1/assets/"+encodeURIComponent(p.ticker),type=encodeURIComponent(p.asset_type),query="?asset_type="+type+"&days="+selectedDays,get=suffix=>api(path+suffix+query);
  const reportPanel=$("#fii-report-panel"),reportLink=$("#fii-report-link");
  reportPanel.hidden=p.asset_type!=="fii";reportLink.hidden=true;reportLink.removeAttribute("href");
  const incomePanel=$("#asset-income-panel");
  incomePanel.hidden=!(p.asset_type==="stock"||p.asset_type==="fii");
  $("#asset-income-list").innerHTML="";$("#asset-income-note").textContent="";
  if(p.asset_type==="fii"){$("#fii-report-status").textContent="Consultando relatório oficial…";$("#fii-report-reference").textContent="";}
  $("#asset-add").hidden=!!owned;$("#asset-add").onclick=()=>openPosition(null,p);$("#asset-valuation").hidden=p.asset_type!=="stock";$("#asset-method-section").hidden=p.asset_type!=="stock";
  const goMethods=()=>{if(p.asset_type!=="stock")return;$("#method-ticker").value=p.ticker;$("#method-class").value="stock";location.hash="metodologias";$("#method-search").requestSubmit();};$("#asset-valuation").onclick=goMethods;$("#asset-valuation-inline").onclick=goMethods;
  $(".transact-current").onclick=()=>{if(owned)openTransaction(owned);else message("#app-message","Adicione este ativo à carteira antes de registrar uma operação.",true);};
  assetIdentity(p,quotes[assetKey(p)]||{});$("#asset-return").textContent="—";$("#asset-return-detail").textContent="Calculado com histórico real";$("#asset-indicators").innerHTML='<article class="stat skeleton"><span>Fundamentos</span><strong>Carregando…</strong></article>';$("#asset-price-chart").innerHTML='<div class="chart-loading"><span class="loader"></span>Carregando histórico de preços…</div>';$("#asset-price-summary").replaceChildren();$("#asset-history-status").textContent="";
  $("#asset-position-summary").innerHTML=owned?`<div><span>Quantidade</span><strong>${number(owned.quantity).toLocaleString("pt-BR")}</strong></div><div><span>Preço médio</span><strong>${money.format(number(owned.average_price))}</strong></div><div><span>Valor estimado</span><strong>${money.format(positionValue(owned))}</strong></div>`:'<p>Este ativo ainda não está na sua carteira. Adicione-o para acompanhar seu patrimônio e registrar transações.</p>';
  $("#asset-wealth-chart").innerHTML=owned?'<p class="empty">Carregando patrimônio desta posição…</p>':'<p class="empty">Adicione o ativo à carteira para acompanhar seu patrimônio.</p>';$("#asset-methods").replaceChildren();
  if(!apiTypes.has(p.asset_type)){message("#asset-status","Consulta de mercado indisponível para esta classe.",true);return;}message("#asset-status","Carregando cotação e indicadores…");
  const details=api(path+"?asset_type="+type).then(response=>{if(!valid())return;const asset=response.data||response;if(!asset.logo_url&&currentAsset.logo_url)asset.logo_url=currentAsset.logo_url;if(asset.logo_url)currentAsset.logo_url=asset.logo_url;assetIdentity(p,asset);assetIndicators(p,asset);message("#asset-status",/^\d{4}-\d{2}-\d{2}/.test(String(asset.updated_at||""))?"Última atualização: "+displayDate(asset.updated_at):"Dados atualizados conforme retorno do Robô.");}).catch(e=>{if(valid()){message("#asset-status",e.message,true);$("#asset-indicators").innerHTML='<article class="stat"><span>Fundamentos</span><strong>Indisponíveis</strong><small>Tente novamente mais tarde.</small></article>';}});
  // Logo por raiz via Robô, só quando o caminho rápido não achou nada: o
  // Robô procura no Drive pela raiz e, se faltar, puxa do Logo.dev e salva
  // no Drive. Falha aqui nunca derruba a página (segue sem logo).
  const logoLazy=(!p.logo_url&&config.roboApiUrl)?fetch(String(config.roboApiUrl).replace(/\/+$/,"")+"/api/v1/logos/"+encodeURIComponent(p.ticker)+"?tipo="+encodeURIComponent(p.asset_type)).then(r=>r.ok?r.json():null).then(row=>{if(!valid()||!row?.logo_url||currentAsset.logo_url)return;const raiz=raizLogo(p.ticker,p.asset_type);neonLogoCache.set(raiz,{...row,ticker:raiz});currentAsset.logo_url=row.logo_url;assetIdentity(p,{...(quotes[assetKey(p)]||{}),logo_url:row.logo_url});}).catch(()=>{}):Promise.resolve();
  const history=get("/history").then(async response=>{if(!valid())return;const rows=normalizedList(response),points=rows.map(row=>({date:pointDate(row),price:pointPrice(row)})).filter(row=>row.date&&row.price>0).sort((a,b)=>a.date.localeCompare(b.date));$("#asset-price-chart").innerHTML=svgChart(points,"price","Histórico de preço de "+p.ticker);const lastDate=points.at(-1)?.date;const age=lastDate?Math.floor((Date.now()-Date.parse(lastDate+"T12:00:00Z"))/86400000):null;$("#asset-history-status").textContent=age!=null&&age>3?"Histórico disponível somente até "+displayDate(lastDate)+". Os pregões seguintes ainda não foram gravados; a atualização está pendente.":points.length?"Variação calculada apenas entre os fechamentos disponíveis, sem preencher pregões ausentes.":"Nenhum fechamento disponível neste período.";if(points.length){const first=points[0],last=points.at(-1),change=Number(first.price)?(Number(last.price)/Number(first.price)-1)*100:null;$("#asset-price-summary").innerHTML=`<div><span>Primeiro registro</span><strong>${money.format(first.price)}</strong><small>${displayDate(first.date)}</small></div><div><span>Último registro</span><strong>${money.format(last.price)}</strong><small>${displayDate(last.date)}</small></div><div><span>Variação no período</span><strong class="${change>=0?"positive":"negative"}">${change==null?"N/D":(change>=0?"+":"")+change.toFixed(2)+"%"}</strong><small>Entre os registros retornados</small></div>`;$("#asset-return").textContent=change==null?"N/D":(change>=0?"+":"")+change.toFixed(2)+"%";$("#asset-return-detail").textContent="Variação entre primeiro e último registro.";}if(owned){const historyTransactions=transactions.filter(t=>t.ticker===p.ticker&&t.asset_type===p.asset_type&&["buy","sell","adjustment"].includes(t.operation));if(!historyTransactions.length){$("#asset-wealth-chart").innerHTML='<p class="empty">Sem transações registradas para calcular a evolução desta posição.</p>';return;}try{const events=normalizedList(await get("/corporate-events"));if(!valid())return;const wealth=points.map(point=>({date:point.date,value:eventAdjustedQuantity(owned,point.date,events)*point.price}));$("#asset-wealth-chart").innerHTML=svgChart(wealth,"value","Evolução patrimonial de "+p.ticker);}catch{$("#asset-wealth-chart").innerHTML='<p class="empty">Histórico pessoal indisponível para este ativo.</p>';}}}).catch(e=>{if(valid())$("#asset-price-chart").innerHTML='<p class="error">'+escape(e.message)+" Histórico temporariamente indisponível.</p>";});
  const report=p.asset_type==="fii"?neonRows("gerenciais_fiis",{select:"ticker,documento_id_b3,referencia,link_oficial",ticker:"eq."+p.ticker,limit:1}).then(rows=>{if(!valid())return;const row=rows[0];if(!row){$("#fii-report-status").textContent="Ainda não há relatório gerencial oficial processado para este fundo.";return;}$("#fii-report-status").textContent="Relatório oficial processado. Os indicadores do documento serão exibidos quando a evidência de cada campo for validada.";$("#fii-report-reference").textContent=row.referencia?"Referência: "+displayDate(row.referencia):"";if(/^https:\/\/fnet\.bmfbovespa\.com\.br\/fnet\/publico\/exibirDocumento\?id=\d+$/.test(row.link_oficial||"")){reportLink.href=row.link_oficial;reportLink.hidden=false;}}).catch(()=>{if(valid())$("#fii-report-status").textContent="Não foi possível consultar os relatórios agora. Tente novamente mais tarde."; }):Promise.resolve();
  const income=(p.asset_type==="stock"||p.asset_type==="fii")?api(assetIncomePath(p.ticker,p.asset_type)).then(response=>{if(!valid())return;const rows=normalizedList(response);$("#asset-income-list").innerHTML=rows.length?'<table><thead><tr><th>Data-ex</th><th>Tipo</th><th>Valor por unidade</th><th>Pagamento</th><th>Fonte</th></tr></thead><tbody>'+rows.slice(0,12).map(ev=>"<tr><td>"+escape(displayDate(ev.dataEx))+"</td><td>"+escape(ev.tipoLabel||ev.tipo||"—")+"</td><td>"+(ev.valor==null?"N/D":money.format(ev.valor))+"</td><td>"+(ev.dataPagamento?escape(displayDate(ev.dataPagamento)):"Não informada")+"</td><td>"+escape(ev.fonte||"—")+"</td></tr>").join("")+"</tbody></table>":'<p class="empty">Nenhum provento registrado para este ativo.</p>';$("#asset-income-note").textContent="Fonte: Neon (Yahoo Finance, complementar). Exibindo os 12 proventos mais recentes (até 2 anos). A data de pagamento não é informada pela fonte — a ausência não significa que não houve pagamento.";}).catch(()=>{if(valid())$("#asset-income-list").innerHTML='<p class="empty">Não foi possível consultar os proventos agora. Tente novamente mais tarde.</p>';}):Promise.resolve();
  await Promise.allSettled([details,history,report,income]);if(valid()&&owned&&!transactions.some(t=>t.ticker===p.ticker&&t.asset_type===p.asset_type))$("#asset-wealth-chart").innerHTML='<p class="empty">Sem transações reais para montar a evolução desta posição.</p>';
}
function unavailable(title, reason) { return `<article class="valuation unavailable"><span>${escape(title)}</span><strong>Indisponível</strong><span>${escape(reason)}</span></article>`; }
async function renderMethods(p, asset) {
  const container=$("#asset-methods"); container.replaceChildren();
  if(p.asset_type!=="stock")return;
  const button=document.createElement("button");button.className="primary";button.textContent="Abrir central de metodologias";
  button.onclick=()=>{$("#method-ticker").value=p.ticker;$("#method-class").value=p.asset_type;location.hash="metodologias";$("#method-search").requestSubmit();};
  container.append(button);
}
async function openPerformance(){
  const ticket=++portfolioRequest,owner=currentUser?.id,days=selectedDays;$("#portfolio-twr").textContent="—";$("#portfolio-xirr").textContent="—";$("#portfolio-chart").innerHTML='<div class="chart-loading"><span class="loader"></span>Consultando histórico da carteira…</div>';
  if(!transactions.length){$("#portfolio-chart").innerHTML='<div class="chart-empty"><span>◌</span><p>Registre transações reais para calcular o desempenho da carteira.</p></div>';message("#performance-status","Ainda não há transações suficientes para calcular TWR e XIRR.",true);return;}
  const series={},events={},assets=positions.filter(p=>apiTypes.has(p.asset_type));let completed=0;message("#performance-status",`Consultando ${assets.length} ativos para o período de ${days} dias…`);
  for(let offset=0;offset<assets.length;offset+=4){if(ticket!==portfolioRequest||currentUser?.id!==owner)return;await Promise.all(assets.slice(offset,offset+4).map(async p=>{const key=assetKey(p),type=encodeURIComponent(p.asset_type),ticker=encodeURIComponent(p.ticker);try{const [h,e]=await Promise.all([api(`/api/v1/assets/${ticker}/history?asset_type=${type}&days=${days}`),api(`/api/v1/assets/${ticker}/corporate-events?asset_type=${type}&days=${days}`)]);series[key]=normalizedList(h);events[key]=normalizedList(e);}catch(_){series[key]=[];events[key]=[];}completed++;if(ticket===portfolioRequest)message("#performance-status",`Histórico consultado: ${completed}/${assets.length} ativos.`);}));}
  if(ticket!==portfolioRequest||currentUser?.id!==owner)return;if(!assets.length||assets.some(p=>!series[assetKey(p)]?.length)){message("#performance-status","Histórico incompleto para uma ou mais posições. Rentabilidade bloqueada para evitar um resultado enganoso.",true);$("#portfolio-chart").innerHTML='<div class="chart-empty"><span>!</span><p>Faltam séries de preços para este período.</p></div>';return;}
  const points=portfolioHistory(series,events),flows=transactions.map(t=>({date:t.traded_at,amount:t.operation==="buy"||t.operation==="fee"?-transactionTotal(t):t.operation==="sell"||t.operation==="dividend"?transactionTotal(t):0})).filter(f=>f.amount);const last=points.at(-1);if(last)flows.push({date:last.date,amount:last.value});const tv=twr(points),xv=xirr(flows);
  $("#portfolio-twr").textContent=tv==null?"Indisponível":`${tv.toFixed(2)}%`;$("#portfolio-xirr").textContent=xv==null?"Indisponível":`${(xv*100).toFixed(2)}% a.a.`;$("#portfolio-chart").innerHTML=svgChart(points,"value","Evolução do patrimônio da carteira");message("#performance-status",points.length?`Série real: ${points.length} datas • janela de ${days} dias.`:"Não há histórico suficiente para este período.",!points.length);
  if(location.hash==="#patrimonio"){$("#wealth-inline").innerHTML=$("#portfolio-chart").innerHTML;$("#wealth-status").textContent=$("#performance-status").textContent;}
  if(location.hash==="#dashboard"){$("#dash-wealth").innerHTML=$("#portfolio-chart").innerHTML;$("#dash-wealth").dataset.loaded="true";$("#dash-history-status").textContent=$("#performance-status").textContent;$("#dash-return").textContent=$("#portfolio-twr").textContent;}
}
function setupAuth() {
  document.querySelectorAll(".tab").forEach(b => b.onclick = () => { document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === b)); $("#login-form").classList.toggle("hidden", b.dataset.tab !== "login"); $("#signup-form").classList.toggle("hidden", b.dataset.tab !== "signup"); });
  $("#login-form").onsubmit = async e => { e.preventDefault(); const { error } = await supabase.auth.signInWithPassword({ email:$("#login-email").value, password:$("#login-password").value }); message("#auth-message", error?.message || "", !!error); };
  $("#signup-form").onsubmit = async e => { e.preventDefault(); const { data, error } = await supabase.auth.signUp({ email:$("#signup-email").value, password:$("#signup-password").value, options:{ data:{ full_name:$("#signup-name").value }, emailRedirectTo:window.location.href } }); message("#auth-message", error?.message || (data.session ? "Conta criada." : "Conta criada. Confirme o e-mail."), !!error); };
}
$("#new-position").onclick = () => { location.hash="mercado"; }; $("#portfolio-performance").onclick = () => { location.hash="rentabilidade"; }; $("#performance-refresh").onclick=()=>openPerformance();
document.querySelectorAll("[data-close]").forEach(button => button.onclick = () => $(button.dataset.close).close());

$("#position-form").onsubmit = async e => { e.preventDefault(); const id=$("#position-id").value, payload={ ticker:$("#position-ticker").value.trim().toUpperCase(), asset_type:$("#position-type").value, quantity:number($("#position-quantity").value), average_price:number($("#position-average").value) }; const result=id ? await supabase.from("positions").update(payload).eq("id",id) : await supabase.from("positions").insert(payload); if (result.error) return message("#position-message",result.error.message,true); $("#position-dialog").close(); await loadData(); };
$("#transaction-category").onchange=()=>updateTransactionAssets();
$("#transaction-asset-search").onchange=()=>{const item=positions.find(p=>p.asset_type===$("#transaction-category").value&&p.ticker.toUpperCase()===$("#transaction-asset-search").value.trim().toUpperCase());if(item){updateTransactionAssets(item.ticker);$("#transaction-price").value=quotes[assetKey(item)]?.price??item.average_price??"";}else{$("#transaction-position").value="";$("#transaction-ticker").value="";$("#transaction-type").value=$("#transaction-category").value;}updateTransactionTotal();};
$("#transaction-mode").querySelectorAll("[data-transaction-mode]").forEach(b=>b.onclick=()=>{ $("#transaction-extra-operation").value="";$("#transaction-operation").value=b.dataset.transactionMode;updateTransactionTotal();});
["#transaction-extra-operation","#transaction-extra-total","#transaction-price","#transaction-quantity","#transaction-brokerage","#transaction-fees"].forEach(id=>{ $(id).addEventListener("input",updateTransactionTotal);$(id).addEventListener("change",updateTransactionTotal); });
$("#transaction-form").onsubmit = async e => { e.preventDefault(); if(!$("#transaction-position").value)return message("#transaction-message","Selecione um ativo já cadastrado na sua carteira.",true); const op=$("#transaction-operation").value, brokerage=number($("#transaction-brokerage").value), fees=number($("#transaction-fees").value); const extraCosts=(op==="buy"||op==="sell")&&(brokerage||fees)?`Custos — corretagem ${money.format(brokerage)}; taxas ${money.format(fees)}.`:""; const note=[$("#transaction-notes").value.trim().slice(0,150),extraCosts].filter(Boolean).join(" ").slice(0,250); const payload={ position_id:$("#transaction-position").value, ticker:$("#transaction-ticker").value, asset_type:$("#transaction-type").value, operation:op, traded_at:$("#transaction-date").value, quantity:op==="buy"||op==="sell"?number($("#transaction-quantity").value):null, unit_price:op==="buy"||op==="sell"?number($("#transaction-price").value):null, total_value:number($("#transaction-total").value), notes:note||null }; const {error}=await supabase.from("transactions").insert(payload); if(error)return message("#transaction-message",error.message,true); $("#transaction-dialog").close(); await loadData(); };
setupAuth();
async function testNeonConnection(){const output=$("#neon-connection-result"),button=$("#neon-connection-test");if(!output||!button)return;if(!activeToken){output.textContent="Faça login antes de testar.";output.className="message error";return}button.disabled=true;output.textContent="Testando sessão Supabase na Neon…";output.className="message";try{const response=await fetch(config.dataApiUrl+"/ativos?select=ticker,asset_type&limit=1",{headers:{Authorization:"Bearer "+activeToken,Accept:"application/json"}});if(!response.ok)throw new Error("HTTP "+response.status);const rows=await response.json();output.textContent="Conexão Neon aprovada. "+rows.length+" registro(s) recebido(s).";output.className="message success"}catch(error){output.textContent="Conexão Neon não validada: "+error.message;output.className="message error"}finally{button.disabled=false}}
setupWorkspace({ api, saveValuation, personalValuation, render, openPerformance, openAsset, openPosition, getPositions:()=>positions, getUser:()=>currentUser, getActiveAsset:()=>currentAsset, restoreActiveAsset, logout:()=>supabase.auth.signOut() });
supabase.auth.onAuthStateChange((_event, session) => { const previous=currentUser?.id; currentUser=session?.user || null; activeToken=session?.access_token||null; if(previous!==currentUser?.id){clearMarketCache();dataRevision++;assetRevision++;positions=[];transactions=[];quotes={};} $("#auth-view").classList.toggle("hidden",!!currentUser); $("#app-view").classList.toggle("hidden",!currentUser); if(!currentUser){ positions=[]; transactions=[]; quotes={}; $("#user-actions").replaceChildren(); resetWorkspace(); return; } $("#user-actions").innerHTML=`<span>${escape(currentUser.email)}</span><button id="logout" class="secondary">Sair</button>`; $("#logout").onclick=()=>supabase.auth.signOut(); if(previous!==currentUser.id||_event==="INITIAL_SESSION"||_event==="SIGNED_IN"&&positions.length===0) setTimeout(() => { if (currentUser?.id === session.user.id) { loadData().then(()=>{if(location.hash.startsWith("#ativo/"))restoreActiveAsset();else if(["#rentabilidade","#patrimonio"].includes(location.hash))openPerformance();}); } },0); });
$("#neon-connection-test").onclick=testNeonConnection;
