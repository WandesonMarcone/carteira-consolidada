// Navegação e painéis da Carteira. Não armazena dados privados fora da sessão.
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const fmt = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:4});
const titles = {dashboard:"Visão geral",carteira:"Minha carteira",patrimonio:"Patrimônio",rentabilidade:"Rentabilidade",transacoes:"Transações",composicao:"Composição",metodologias:"Metodologias para ações",mercado:"Mercado",ativo:"Análise do ativo"};
// Escopo acordado para valuation de ações; evita expor metodologias não solicitadas.
const methods = {GRAHAM:"Graham",BAZIN:"Bazin",GORDON_DDM:"Gordon",LUCRO_PROJETADO:"Projeção de lucros",PETER_LYNCH_PEG:"Peter Lynch",MULTIPLOS_PARES:"Múltiplos do setor"};
const visibleMethods = new Set(Object.keys(methods));
let actions, revision=0, catalogRevision=0, catalogClass="stock", catalogPage=1, catalogRows=[], catalogLoaded=false, currentPage="";
function route(){
  const hash=location.hash.slice(1),assetRoute=hash.startsWith("ativo/"),page=assetRoute?"ativo":Object.hasOwn(titles,hash)?hash:"dashboard",entered=page!==currentPage;currentPage=page;
  if(entered&&page==="ativo")window.scrollTo(0,0);
  document.querySelectorAll("[data-screen]").forEach(el=>el.hidden=el.dataset.screen!==page);
  document.querySelectorAll("[data-page]").forEach(el=>{if(el.dataset.page===page)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");});
  const active=actions?.getActiveAsset?.();$("#welcome-title").textContent=page==="ativo"&&active?active.ticker+" • "+(active.name||active.asset_type):titles[page];
  const group=["carteira","patrimonio","rentabilidade","transacoes","composicao","ativo"].includes(page)?"carteira":page;
  document.querySelectorAll("[data-nav]").forEach(el=>el.classList.toggle("selected",el.dataset.nav===group));
  if(page==="mercado"&&actions?.getUser()&&!catalogLoaded)loadCatalog();
  $("#new-position").hidden=!(page==="dashboard"||page==="carteira");$("#portfolio-performance").hidden=page==="rentabilidade"||page==="ativo";
  if(entered&&actions?.getUser()&&page==="rentabilidade")actions.openPerformance();
  if(entered&&actions?.getUser()&&page==="patrimonio")actions.openPerformance();
  if(page==="ativo"&&actions?.getUser()&&!actions.getActiveAsset?.())actions.restoreActiveAsset?.();
}
function table(headers, rows){return rows.length?"<table><thead><tr>"+headers.map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(x=>"<td>"+esc(x)+"</td>").join("")+"</tr>").join("")+"</tbody></table>":'<p class="empty">Nenhum registro disponível.</p>';}
function bars(items, total){return items.length?items.map(([label,value])=>'<div class="bar-item"><div><span>'+esc(label)+'</span><strong>'+money.format(value)+(total>0?' • '+fmt.format(100*value/total)+'%':'')+'</strong></div><div class="bar-track"><span style="width:'+Math.max(0,Math.min(100,total>0?100*value/total:0))+'%"></span></div></div>').join(""):'<p class="empty">Nenhum registro disponível.</p>';}
export function renderWorkspace({positions,transactions,quotes,types,positionValue,transactionTotal,operationName}){
  if(location.hash==="#mercado"&&!catalogLoaded&&actions?.getUser()&&$("#catalog-retry").hidden)loadCatalog();
  const groups={}; for(const p of positions){const label=types[p.asset_type]||p.asset_type;groups[label]=(groups[label]||0)+positionValue(p);}
  const list=Object.entries(groups).sort((a,b)=>b[1]-a[1]), total=list.reduce((s,x)=>s+x[1],0);
  const note='<p class="data-note">Estimativa: '+Object.keys(quotes).length+' de '+positions.length+' posições com cotação. Sem cotação, utiliza preço médio.</p>';
  $("#dash-allocation").innerHTML=donut(list,total)+note; $("#full-allocation").innerHTML=bars(list,total)+note;
  $("#dash-transactions").innerHTML=table(["Ativo","Operação","Valor"],transactions.slice().reverse().slice(0,5).map(t=>[t.ticker,operationName(t.operation),money.format(transactionTotal(t))]));
  $("#transaction-table").innerHTML=table(["Data","Ativo","Operação","Quantidade","Valor"],transactions.slice().reverse().map(t=>[t.traded_at,t.ticker,operationName(t.operation),t.quantity??"—",money.format(transactionTotal(t))]));
}
function donut(items,total){
 if(!(total>0)||items.some(x=>x[1]<0))return bars(items,total);
 const colors=["#174837","#C5A45D","#8BA48D","#66776A","#D6D2C5","#896F47","#477E72"];let at=0;
 const legend=items.map(([label,value],i)=>{const start=at;at+=100*value/total;return {label,value,start,end:at,color:colors[i%colors.length]};});
 return '<div class="donutbox"><div class="donut" style="background:conic-gradient('+legend.map(x=>x.color+" "+x.start+"% "+x.end+"%").join(",")+')"><span>'+esc(money.format(total))+'</span></div><div class="donut-legend">'+legend.map(x=>'<div><i style="background:'+x.color+'"></i><span>'+esc(x.label)+'</span><b>'+fmt.format(100*x.value/total)+'%</b></div>').join("")+'</div></div>';
}
function printable(v){return v==null?"N/D":Array.isArray(v)?v.join(", "):typeof v==="object"?JSON.stringify(v):String(v);}
async function searchMethods(e){
  e.preventDefault();if($("#method-class").value!=="stock"){ $("#method-status").textContent="Metodologias disponíveis apenas para ações."; return; }const ticket=++revision;const ticker=$("#method-ticker").value.trim().toUpperCase(), type="stock";const p={ticker,asset_type:type};
  const path="/api/v1/assets/"+encodeURIComponent(ticker);$("#method-status").textContent="Consultando "+ticker+"…";for(const id of ["method-cards","method-quote","method-facts"])$("#"+id).replaceChildren();
  const result=await Promise.allSettled([actions.api(path+"?asset_type="+type),actions.api(path+"/coverage"),actions.api(path+"/fundamentals?years=5")]);
  if(ticket!==revision)return;
  const [quote,coverage,facts]=result.map(r=>r.status==="fulfilled"?r.value:null);
  const asset=quote?.data, registered=(Array.isArray(coverage?.data)?coverage.data:[]).filter(r=>r.classe==="ACAO"&&visibleMethods.has(r.metodo));
  const rows=registered.length?registered:Object.keys(methods).map(metodo=>({metodo,status:"SIMULAÇÃO",anos_disponiveis:null,campos_ausentes:[],observacao:"Resultado calculado nesta página com indicadores históricos e premissas explícitas."}));
  $("#method-status").textContent=rows.length?"Escolha as premissas de cada método. Resultados dependem dos fundamentos disponíveis; não são recomendações.":"Não foi retornada cobertura para esta classe.";
  if(result.some(r=>r.status==="rejected"))$("#method-status").textContent+=" Uma ou mais consultas falharam.";
  $("#method-quote").innerHTML=asset?.price!=null?'<div class="method-price">Cotação de '+esc(ticker)+' <strong>'+money.format(asset.price)+'</strong><small>Referência: '+esc(asset.updated_at||"não informada")+'</small></div>':"";
  const derived=facts?.data?.derived_indicators||[];const observed=facts?.data?.facts||[];
  $("#method-facts").innerHTML=table(["Período","Indicador","Valor","Unidade","Qualidade"],derived.slice().reverse().map(x=>[x.periodo_fim,x.indicador,x.valor==null?"N/D":fmt.format(x.valor),x.unidade,x.qualidade]))+'<details><summary>Fatos contábeis ('+observed.length+')</summary>'+table(["Período","Métrica","Valor","Unidade","Fonte"],observed.slice().reverse().map(x=>[x.periodo_fim,x.metrica,x.valor==null?"N/D":fmt.format(x.valor),x.unidade,x.fonte]))+'</details>';
  const annual=derived.filter(x=>["ANUAL","DFP"].includes(String(x.periodicidade).toUpperCase()));
  const series=key=>annual.filter(x=>String(x.indicador).toUpperCase()===key&&x.valor!=null&&Number.isFinite(Number(x.valor))).sort((a,b)=>String(a.periodo_fim).localeCompare(String(b.periodo_fim)));
  const latest=key=>series(key).at(-1);
  const presets=(key,values)=>'<div class="preset-row" aria-label="Sugestões">'+values.map(v=>'<button class="secondary" type="button" data-preset="'+key+'" data-value="'+v+'">'+v+'%</button>').join("")+'</div>';
  const input=(key,label,value="",min="",max="",step="any")=>'<label>'+esc(label)+'<input data-param="'+key+'" type="number" step="'+step+'" '+(min!==""?'min="'+min+'" ':'')+(max!==""?'max="'+max+'" ':'')+'value="'+value+'"></label>';
  for(const r of rows){
    const card=document.createElement("article");card.className="valuation method-card";
    card.innerHTML='<span>'+esc(methods[r.metodo]||r.metodo)+'</span><strong>'+esc(r.status.replaceAll("_"," "))+'</strong>'+(r.anos_disponiveis!=null?'<span>Histórico: '+esc(r.anos_disponiveis)+' exercícios</span>':'')+(r.campos_ausentes?.length?'<span>Dados faltantes: '+esc(printable(r.campos_ausentes))+'</span>':'')+'<span>'+esc(r.observacao||"")+'</span>';
    $("#method-cards").append(card);
    let base={},formula="",calculate=null,body="",key=r.metodo.toLowerCase();
    const lpa=latest("LPA"),vpa=lpa&&series("VPA").find(x=>x.periodo_fim===lpa.periodo_fim),dpa=latest("DPA"),payout=latest("PAYOUT"),growthHistorical=latest("CRESCIMENTO_LPA_5A");
    if(r.metodo==="GRAHAM"&&lpa&&vpa&&Number(lpa.valor)>0&&Number(vpa.valor)>0){
      base={period:lpa.periodo_fim,lpa:Number(lpa.valor),vpa:Number(vpa.valor)};formula="√(22,5 × LPA × VPA)";calculate=()=>Math.sqrt(22.5*base.lpa*base.vpa);
    }else if(r.metodo==="BAZIN"&&dpa&&Number(dpa.valor)>0){
      base={period:dpa.periodo_fim,dpa:Number(dpa.valor)};formula="DPA ÷ yield desejado";body=presets("yield",[6,8,10,12])+input("yield","Yield desejado (%)","",0,100)+"<p class=\"data-warning\">DPA obtido de eventos do Yahoo; confirme os proventos antes de usar.</p>";calculate=v=>v.yield>0?base.dpa/(v.yield/100):null;
    }else if(r.metodo==="GORDON_DDM"&&dpa&&Number(dpa.valor)>0){
      base={period:dpa.periodo_fim,dpa:Number(dpa.valor)};formula="DPA × (1+g) ÷ (k−g)";body=presets("growth",[0,3,5,8])+input("growth","Crescimento anual esperado g (%)","",-99,99)+presets("rate",[8,10,12,15])+input("rate","Retorno mínimo que você exige k (%)","",0,100)+"<p>Você escolhe g e k. O sistema só calcula quando k é maior que g.</p><p class=\"data-warning\">DPA obtido de eventos do Yahoo; confirme os proventos antes de usar.</p>";calculate=v=>v.rate>v.growth&&v.rate>0?base.dpa*(1+v.growth/100)/((v.rate-v.growth)/100):null;
    }else if(r.metodo==="LUCRO_PROJETADO"&&series("LPA").length>=2){
      const lpas=series("LPA").slice(-5),positive=lpas.filter(x=>Number(x.valor)>0),baseLpa=lpas.length===5?lpas.reduce((s,x)=>s+Number(x.valor),0)/5:null;const histGrowth=positive.length>=2?((Number(positive.at(-1).valor)/Number(positive[0].valor))**(1/Math.max(1,new Date(positive.at(-1).periodo_fim).getUTCFullYear()-new Date(positive[0].periodo_fim).getUTCFullYear()))-1)*100:null;
      if(baseLpa>0){base={periodos:lpas.length,lpa_medio_5a:baseLpa,lpa_historico:lpas.map(x=>({periodo:x.periodo_fim,lpa:Number(x.valor)}))};formula="LPA projetado × P/L escolhido ou DPA projetado ÷ yield desejado";body='<p>Base: média do LPA dos cinco exercícios, incluindo anos negativos. Crescimento histórico observado: '+(Number.isFinite(histGrowth)?fmt.format(histGrowth)+'%':'indisponível')+'.</p>'+presets("growth",[5,10,15])+input("growth","Crescimento anual projetado (%)","",-99,200)+input("years","Prazo da projeção (anos)",5,1,20,1)+input("pe","P/L escolhido para o preço-teto",10,0,100,0.1)+input("payout","Payout projetado (%)",payout?fmt.format(Number(payout.valor)*100):"",0,300)+input("yield","Yield desejado para preço-teto por dividendos (%)","",0,100)+'<label>Base do preço-teto<select data-param="basis"><option value="earnings">Lucro projetado × P/L</option><option value="dividend">DPA projetado ÷ yield desejado</option></select></label><p class="projected-dividend"></p><p>O DPA projetado usa LPA projetado × payout. Se preferir, substitua o payout histórico por uma premissa sua.</p>';calculate=v=>{if(v.years<1||v.payout<0)return null;const projected=baseLpa*(1+v.growth/100)**v.years,dpaProjected=projected*v.payout/100;if(v.basis==="dividend")return v.yield>0?dpaProjected/(v.yield/100):null;return v.pe>0?projected*v.pe:null;};base.provento_historico=payout?Number(payout.valor):null;}
    }else if(r.metodo==="PETER_LYNCH_PEG"&&lpa&&Number(lpa.valor)>0){
      base={period:lpa.periodo_fim,lpa:Number(lpa.valor),crescimento_historico:growthHistorical?Number(growthHistorical.valor)*100:null};formula="LPA × crescimento esperado (%) ÷ PEG desejado";body=presets("growth",[5,10,15,20,25])+input("growth","Crescimento anual esperado (%)","",0,200)+input("peg","PEG desejado",1,0.1,10,0.1)+"<p>O crescimento é uma premissa editável; o histórico aparece como referência, não como previsão.</p>";calculate=v=>v.growth>0&&v.peg>0?base.lpa*v.growth/v.peg:null;
    }else if(r.metodo==="MULTIPLOS_PARES"&&lpa&&vpa&&Number(lpa.valor)>0&&Number(vpa.valor)>0){
      base={period:lpa.periodo_fim,lpa:Number(lpa.valor),vpa:Number(vpa.valor)};formula="média de (LPA × P/L comparável) e (VPA × P/VP comparável)";body+="<p>Informe os múltiplos de empresas do mesmo setor. Comparação automática de pares ainda depende de completar o catálogo setorial.</p>"+input("pe","P/L de referência do setor","",0,100,0.1)+input("pb","P/VP de referência do setor","",0,50,0.1);calculate=v=>v.pe>0&&v.pb>0?(base.lpa*v.pe+base.vpa*v.pb)/2:null;
    }
    if(!calculate){card.querySelector("strong").textContent="Dados insuficientes";card.insertAdjacentHTML("beforeend","<p>Faltam indicadores históricos compatíveis para calcular este método.</p>");continue;}
    card.querySelector("strong").textContent="Simulação disponível";
    const box=document.createElement("div");box.innerHTML='<p>Base: '+esc(base.period||base.periodos+' exercícios')+' • '+esc(formula)+'</p>'+body+presets("margin",[0,10,20,30])+input("margin","Margem de segurança (%)",0,0,99)+ '<p class="ceiling"></p><button class="secondary" type="button">Salvar premissas e preço</button><p class="message" role="status"></p>';card.append(box);
    const params=()=>Object.fromEntries([...box.querySelectorAll("[data-param]")].map(el=>[el.dataset.param,el.tagName==="SELECT"?el.value:el.value.trim()===""?NaN:Number(el.value)]));
    const calc=()=>{const v=params(),needsDividend=key==="lucro_projetado"&&v.basis==="dividend";if(Object.entries(v).some(([k,x])=>k==="basis"||(k==="yield"&&!needsDividend)||(k==="pe"&&needsDividend)?false:!Number.isFinite(x))||v.margin<0||v.margin>99)return null;const fair=calculate(v);return Number.isFinite(fair)&&fair>0?{fair,ceiling:fair*(1-v.margin/100),v}:null;};
    const update=()=>{const c=calc();box.querySelector(".ceiling").textContent=c?"Valor de referência: "+money.format(c.fair)+" • Preço com margem: "+money.format(c.ceiling):"Preencha premissas válidas para ver o resultado.";box.querySelector("button[type=button]:not([data-preset])").disabled=!c;const dividend=box.querySelector(".projected-dividend");if(dividend){const v=params(), projected=base.lpa_medio_5a*(1+v.growth/100)**v.years,dpaProjected=projected*v.payout/100,yieldCeiling=Number.isFinite(v.yield)&&v.yield>0?dpaProjected/(v.yield/100):null;dividend.textContent=Number.isFinite(projected)&&Number.isFinite(v.payout)?"LPA projetado: "+money.format(projected)+" • DPA projetado: "+money.format(dpaProjected)+(yieldCeiling?" • Preço-teto por yield: "+money.format(yieldCeiling):""):"";}};
    box.querySelectorAll("input,select").forEach(el=>{el.oninput=update;el.onchange=update;});box.querySelectorAll("[data-preset]").forEach(button=>button.onclick=()=>{const field=box.querySelector('[data-param="'+button.dataset.preset+'"]');if(field){field.value=button.dataset.value;update();}});update();
    box.querySelector("button[type=button]:not([data-preset])").onclick=async()=>{const c=calc();if(!c)return;try{await actions.saveValuation(p,key,c.ceiling,{formula,...base,...c.v});box.querySelector(".message").textContent="Premissas e valor salvos.";}catch{box.querySelector(".message").textContent="Não foi possível salvar. Verifique se a migração de valuation foi aplicada.";}};
    try{const saved=await actions.personalValuation(p,key);if(ticket!==revision)return;if(saved?.ceiling_price!=null)box.querySelector(".message").textContent="Valor salvo anteriormente: "+money.format(saved.ceiling_price)+" • premissas: "+JSON.stringify(saved.assumptions||{});}catch{}
  }
}
async function market(){const ticket=revision;$("#market-overview").textContent="Consultando…";try{const r=await actions.api("/api/v1/market/overview");if(ticket!==revision)return;const data=r.data;const flatten=(v,p="",depth=0)=>v!==null&&typeof v==="object"&&depth<5?Object.entries(v).flatMap(([k,x])=>flatten(x,p?p+" / "+k:k,depth+1)):[[p,printable(v)]];$("#market-overview").innerHTML=table(["Indicador","Valor"],data?flatten(data):[]);}catch(e){if(ticket===revision)$("#market-overview").textContent=e.message;}}

// Catálogo paginado: somente dados fornecidos pelo Robô, sem lista inventada.
async function loadCatalog(){
  if(!actions?.getUser())return;
  const token=++catalogRevision;catalogLoaded=true;
  const search=$("#catalog-search").value.trim(),sector=$("#catalog-sector").value,family=catalogClass==="fii"?$("#catalog-family").value:"",segment=catalogClass==="fii"?$("#catalog-segment").value:"",subsetor=catalogClass==="stock"?$("#catalog-subsetor").value:"";
  $("#catalog-manual").hidden=true;$("#catalog-retry").hidden=true;$("#catalog-status").textContent="Consultando catálogo…";$("#catalog-list").setAttribute("aria-busy","true");
  $("#catalog-prev").disabled=true;$("#catalog-next").disabled=true;
  try{
    const params=new URLSearchParams({asset_type:catalogClass,page:String(catalogPage),page_size:"24",q:search,sector,subsetor,family,segment});
    const response=await actions.api("/api/v1/assets?"+params.toString());
    if(token!==catalogRevision||!actions.getUser())return;
    if(!Array.isArray(response.data))throw Error("Formato de catálogo não suportado.");
    catalogRows=response.data.filter(x=>x&&x.asset_type===catalogClass&&/^[A-Z0-9._-]{1,16}$/.test(x.ticker));
    const sectors=Array.isArray(response.sectors)?response.sectors.filter(s=>typeof s==="string"):[];
    const select=$("#catalog-sector");select.replaceChildren(new Option("Todos os setores",""));
    for(const s of new Set([...sectors,...(sector?[sector]:[])]))select.add(new Option(s,s));select.value=sector;
    const subsetors=$("#catalog-subsetor");subsetors.replaceChildren(new Option("Todos os subsetores",""));for(const s of new Set([...(response.subsetores||[]),...(subsetor?[subsetor]:[])]))subsetors.add(new Option(s,s));subsetors.value=subsetor;subsetors.hidden=catalogClass!=="stock";
    const families=$("#catalog-family");families.replaceChildren(new Option("Todos os tipos de FII",""));for(const s of new Set([...(response.families||[]),...(family?[family]:[])]))families.add(new Option(s,s));families.value=family;
    const segments=$("#catalog-segment");segments.replaceChildren(new Option("Todos os segmentos",""));for(const s of new Set([...(response.segments||[]),...(segment?[segment]:[])]))segments.add(new Option(s,s));segments.value=segment;
    $("#catalog-status").textContent=catalogRows.length?"Página "+catalogPage+(Number.isFinite(response.total)?" • "+response.total+" ativos cadastrados no Robô":""):"Nenhum ativo encontrado.";
    $("#catalog-prev").disabled=catalogPage<=1;$("#catalog-next").disabled=response.has_more!==true;
  }catch(e){
    if(token!==catalogRevision||!actions.getUser())return;
    $("#catalog-manual").hidden=false;
    catalogRows=actions.getPositions().filter(p=>p.asset_type===catalogClass&&(!search||p.ticker.toLowerCase().includes(search.toLowerCase())));
    catalogLoaded=false;$("#catalog-retry").hidden=false;$("#catalog-status").textContent="Catálogo temporariamente indisponível. "+e.message+" Exibindo posições cadastradas.";
  }
  $("#catalog-list").replaceChildren();$("#catalog-list").removeAttribute("aria-busy");
  for(const p of catalogRows){
    const row=document.createElement("button");row.className="catalog-row";row.type="button";
    const mark=document.createElement("span");mark.className="asset-logo badge-"+p.asset_type;mark.textContent=p.asset_type==="fii"?p.ticker:p.ticker.slice(0,2);
    if(typeof p.logo_url==="string"&&(p.logo_url.startsWith("https://")||p.logo_url.startsWith("./assets/logos/"))){
      const img=document.createElement("img");img.src=p.logo_url;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();mark.append(img);
    }
    const text=document.createElement("span");text.className="catalog-name";const title=document.createElement("strong");title.textContent=p.ticker;const subtitle=document.createElement("small");subtitle.textContent=(p.asset_type==="fii"?[p.name,p.family,p.segment]:[p.name,p.setor,p.subsetor]).filter(Boolean).join(" • ")||"Ver detalhes";text.append(title,subtitle);
    const value=document.createElement("span");value.className="catalog-price";value.textContent=p.price!=null&&Number.isFinite(Number(p.price))?money.format(Number(p.price)):"›";
    row.append(mark,text,value);row.onclick=()=>actions.openAsset(actions.getPositions().find(x=>x.ticker===p.ticker&&x.asset_type===p.asset_type)||p);$("#catalog-list").append(row);
  }
}
function setupCatalog(){
  $("#catalog-retry").onclick=()=>loadCatalog();
  $("#pick-stock").onclick=()=>{catalogClass="stock";catalogPage=1;$("#catalog-search").value="";$("#catalog-sector").value="";$("#catalog-subsetor").value="";$("#catalog-subsetor").hidden=false;document.querySelectorAll("[data-market-class]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.marketClass==="stock")));catalogLoaded=false;location.hash="mercado";};
  $("#catalog-manual").onclick=()=>actions.openPosition();
  document.querySelectorAll("[data-market-class]").forEach(b=>b.onclick=()=>{catalogClass=b.dataset.marketClass;catalogPage=1;$("#catalog-sector").value="";$("#catalog-subsetor").value="";$("#catalog-subsetor").hidden=catalogClass!=="stock";$("#catalog-family").value="";$("#catalog-segment").value="";$("#catalog-fii-filters").hidden=catalogClass!=="fii";document.querySelectorAll("[data-market-class]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));loadCatalog();});
  let timer;$("#catalog-search").oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{catalogPage=1;loadCatalog();},300);};
  $("#catalog-sector").onchange=()=>{catalogPage=1;$("#catalog-subsetor").value="";loadCatalog();};
  $("#catalog-subsetor").onchange=()=>{catalogPage=1;loadCatalog();};
  $("#catalog-family").onchange=()=>{catalogPage=1;$("#catalog-segment").value="";loadCatalog();};
  $("#catalog-segment").onchange=()=>{catalogPage=1;loadCatalog();};
  $("#catalog-prev").onclick=()=>{if(catalogPage>1){catalogPage--;loadCatalog();}};
  $("#catalog-next").onclick=()=>{catalogPage++;loadCatalog();};
  document.querySelectorAll("[data-menu]").forEach(b=>b.onclick=()=>{const wallet=b.dataset.menu==="wallet";$("#wallet-menu").hidden=!wallet;$("#more-menu").hidden=wallet;$("#sheet-title").textContent=wallet?"Minha carteira":"Mais";$("#nav-sheet").showModal();});
  $("#wallet-menu").querySelectorAll("a").forEach(a=>a.onclick=()=>$("#nav-sheet").close());
  $("#profile-open").onclick=()=>{$("#nav-sheet").close();$("#profile-email").textContent=actions.getUser()?.email||"";$("#profile-dialog").showModal();};
  $("#sheet-logout").onclick=()=>{$("#nav-sheet").close();actions.logout();};
  $("[data-desktop-profile]").onclick=()=>{$("#profile-email").textContent=actions.getUser()?.email||"";$("#profile-dialog").showModal();};
  $("[data-desktop-logout]").onclick=()=>actions.logout();
}

export function setupWorkspace(opts){
  actions=opts;setupCatalog();window.addEventListener("hashchange",route);route();
  $("#position-search").oninput=opts.render;$("#position-filter").onchange=opts.render;$("#method-search").onsubmit=searchMethods;$("#market-refresh").onclick=market;
  document.querySelectorAll(".history-trigger").forEach(button=>button.onclick=async()=>{button.disabled=true;button.textContent="Consultando…";await opts.openPerformance();button.disabled=false;button.textContent="Atualizar gráfico";});
}
export function resetWorkspace(){revision++;catalogRevision++;catalogLoaded=false;catalogRows=[];catalogPage=1;$("#catalog-list").replaceChildren();$("#catalog-status").textContent="";$("#profile-email").textContent="";for(const id of ["dash-return","dash-wealth","dash-history-status","dash-transactions","method-cards","method-quote","method-facts","method-status","market-overview","wealth-inline","wealth-status","return-status","twr-inline","xirr-inline","dash-allocation","full-allocation","transaction-table","positions-list","transactions-list"])$("#"+id)?.replaceChildren();document.querySelectorAll("dialog[open]").forEach(d=>d.close());location.hash="dashboard";}
