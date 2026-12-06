const $ = id => document.getElementById(id);
const form=$("search-form"), input=$("query"), results=$("results"), recommendations=$("recommendations");
const filters=["platform","route","type","evidence"];
const names={app:"App",plugin:"Plugin",skill:"Skill"};
const methods={direct:"Direkt installierbar",github:"Über GitHub verfügbar",other:"Anderer Installationsweg",unknown:"Nicht verifiziert"};
const labels={all:"Alle Plattformen",chatgpt:"ChatGPT",work:"ChatGPT Work",codex:"Codex CLI",desktop:"Codex Desktop",vscode:"VS Code",cloud:"Codex Cloud"};
const levels={verified:"Funktion belegt",catalog:"Katalognachweis",metadata:"Nur Metadaten"};
const shortcuts={app:"▦",plugin:"◇",skill:"≡"};
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const link=s=>/^https:\/\//.test(s??"") ? safe(s) : "#";
const numb=new Intl.NumberFormat("de-DE");
const formatDate=d=>d ? d.split("-").reverse().join(".") : "offen";
let currentRequest, detailRequest, offset=0, lastPayload, lastDetailButton, catalogMode=false;
const pageSize=9;

function installLabel(method) {
  return {direct:"Im Verzeichnis öffnen",github:"GitHub öffnen",other:"Einrichtung öffnen",unknown:"Installationsinfo"}[method] ?? "Quelle öffnen";
}

function card(r, featured=false) {
  return `<article class="result-card ${featured?"featured":""}" data-entry-id="${safe(r.id)}">
    <div class="card-top"><span class="card-type"><span class="card-icon ${r.type}" aria-hidden="true">${shortcuts[r.type]}</span>${featured?({app:"Beste App",plugin:"Bestes Plugin",skill:"Bester Skill"}[r.type]):names[r.type]}</span><span class="method ${r.installMethod}">${methods[r.installMethod]}</span></div>
    <h3>${safe(r.name)}</h3>
    <p class="provider">${safe(r.provider)} · ${labels[r.platform]??safe(r.platform)}</p>
    <p class="capability">${safe(r.capability)}</p>
    ${featured ? `<p class="reason">${safe(r.reason)}</p>` : ""}
    <p class="requirement"><strong>Einrichtung</strong> ${safe(r.setup)}</p>
    <div class="card-end"><a class="button get" href="${link(r.link)}" target="_blank" rel="noopener noreferrer">${installLabel(r.installMethod)}</a>
      <button type="button" class="details-button" data-entry="${safe(r.id)}" aria-label="Details zu ${safe(r.name)}">Details</button></div>
    <p class="metadata-line"><span>${levels[r.evidence]??""}</span><a href="${link(r.source?.url)}" target="_blank" rel="noopener noreferrer">Quelle · ${formatDate(r.checkedAt)}</a></p>
  </article>`;
}

function orderCard(r) { return r.type==="app"?0:r.type==="plugin"?1:2; }

function show(payload) {
  lastPayload=payload;
  const query=Boolean(payload.query) && payload.mode!=="browse";
  const rec=Object.values(payload.best).filter(Boolean).sort((a,b)=>orderCard(a)-orderCard(b));
  const recIDs=new Set(rec.map(x=>x.id));
  $("result-title").textContent=query?"Empfehlungen":"Katalog entdecken";
  $("evidence-field").hidden=query;
  form.querySelector("[type=submit]").textContent=catalogMode?"Katalog durchsuchen":"Erweiterungen finden";
  $("result-subtitle").textContent=query?`Für „${payload.query}“ · ${labels[payload.platform]}`:"Apps, Plugins und Skills nach Plattform und Installationsweg filtern.";
  $("result-count").textContent=numb.format(payload.total)+(payload.total===1?" Treffer":" Treffer");
  recommendations.innerHTML=rec.map(r=>card(r,true)).join("");
  const alt=payload.matches.filter(r=>!recIDs.has(r.id)||offset>0);
  $("alternative-heading").hidden=!(query && alt.length);
  const combo=payload.combination;
  $("combination").hidden=!combo;
  $("combination").innerHTML=combo?`<aside class="combine-box"><h3>Kombination für deine Aufgabe</h3><p><strong>${safe(combo.primary.name)}</strong> und <strong>${safe(combo.skill.name)}</strong> · ${safe(combo.reason)}</p></aside>`:"";
  const unidentified=payload.unverified;
  $("unverified").hidden=!unidentified.length;
  $("unverified").innerHTML=unidentified.length?`<details class="source-details"><summary>Ähnliche Namen ohne belegte Empfehlung · ${unidentified.length}</summary><div class="result-grid">${unidentified.map(r=>card(r)).join("")}</div></details>`:"";
  results.innerHTML=alt.length?alt.map(r=>card(r)).join(""):query&&payload.noRecommendation?
    '<article class="empty-state"><h3>Keine belegte Empfehlung</h3><p>Für diese Aufgabe erfüllen die geprüften Quellen die gewählten Filter nicht. Ändere die Formulierung oder lockere die Filter.</p></article>':
    !query&&!payload.total?'<article class="empty-state"><h3>Keine Katalogeinträge für diese Filter</h3><p>Wähle eine andere Plattform oder einen anderen Installationsweg.</p></article>':"";
  $("pagination").hidden=payload.total<=pageSize;
  $("previous").disabled=offset===0;
  $("next").disabled=offset+pageSize>=payload.total;
  $("pagination-label").textContent=payload.total?`${numb.format(offset+1)}–${numb.format(Math.min(offset+pageSize,payload.total))} von ${numb.format(payload.total)}`:"0 Treffer";
}

function onlyValid(select,value) {return [...select.options].some(o=>o.value===value);}
function initialFromUrl() {
  const values=new URLSearchParams(location.search);
  input.value=(values.get("q")||"").slice(0,360);
  catalogMode=values.get("mode")==="browse";
  for(const key of filters){
    const select=$(key);
    const value=values.get(key);
    if(onlyValid(select,value))select.value=value;
  }
}
function urlParameters() {
  const params=new URLSearchParams();
  if(input.value.trim())params.set("q",input.value.trim());
  if(catalogMode)params.set("mode","browse");
  for(const key of filters){
    if(key==="evidence" && input.value.trim() && !catalogMode)continue;
    if($(key).value!=="all")params.set(key,$(key).value);
  }
  return params;
}

async function run({reset=true,scroll=false}={}) {
  if(reset)offset=0;
  currentRequest?.abort();
  currentRequest=new AbortController();
  const controller=currentRequest;
  const publicParams=urlParameters();
  history.replaceState(null,"",location.pathname+(publicParams.size?"?"+publicParams:"")+(location.hash||""));
  publicParams.set("limit",String(pageSize));
  publicParams.set("offset",String(offset));
  results.setAttribute("aria-busy","true");
  $("result-error").hidden=true;
  $("result-count").textContent="Suche läuft …";
  try{
    const response=await fetch("/api/search?"+publicParams,{signal:controller.signal});
    const payload=await response.json();
    if(!response.ok)throw Error(payload.error??"Die Anfrage konnte nicht ausgeführt werden.");
    if(controller.signal.aborted)return;
    show(payload);
    if(scroll)$("ergebnisse").scrollIntoView({block:"start"});
  }catch(error){
    if(error.name==="AbortError")return;
    $("result-error").hidden=false;
    $("result-error").textContent=error.message;
    $("result-count").textContent="";
  }finally{
    if(currentRequest===controller)results.setAttribute("aria-busy","false");
  }
}

async function loadSources() {
  try {
    const response=await fetch("/api/sources");
    if(!response.ok)throw Error();
    const meta=await response.json();
    const x=meta.stats;
    $("source-summary").textContent=`${numb.format(x.total)} Einträge · ${numb.format(x.verified)} mit belegten Funktionen · ${numb.format(x.metadata)} reine Metadatensätze · Stand ${formatDate(meta.asOf)}`;
    const status={ok:"geprüft",reviewed:"geprüft",snapshot:"Snapshot",partial:"teilweise aktualisiert",unavailable:"nicht erreichbar"};
    $("source-list").innerHTML=meta.sources.map(s=>`<div class="source-row"><a href="${link(s.url)}" target="_blank" rel="noopener noreferrer">${safe(s.label)}</a><p>${safe(status[s.status]??s.status)} · ${formatDate(s.checkedAt)} · ${numb.format(s.count)} Einträge. ${safe(s.detail)}</p></div>`).join("");
  }catch{
    $("source-summary").textContent="Quellenstatus konnte nicht geladen werden.";
  }
}

async function openEntry(button) {
  const dialog=$("entry-dialog");
  lastDetailButton=button;
  detailRequest?.abort();
  detailRequest=new AbortController();
  const controller=detailRequest;
  $("detail-content").innerHTML='<h2 id="detail-title">Details werden geladen</h2>';
  if(!dialog.open)dialog.showModal();
  try{
    const r=await fetch("/api/entry?id="+encodeURIComponent(button.dataset.entry),{signal:controller.signal});
    if(!r.ok)throw Error("Der Eintrag konnte nicht geladen werden.");
    const {entry:e}=await r.json();
    if(controller.signal.aborted)return;
    $("detail-content").innerHTML=`<h2 id="detail-title">${safe(e.name)}</h2>
      <p class="provider">${names[e.type]} · ${safe(e.provider)} · ${levels[e.evidence]}</p>
      <p>${safe(e.capability)}</p>
      ${e.limitations?`<p class="muted">${safe(e.limitations)}</p>`:""}
      <h3>Installationswege</h3>
      <ul class="detail-list">${e.routes.map(w=>`<li><strong>${labels[w.platform]}</strong> · <a target="_blank" rel="noopener noreferrer" href="${link(w.url)}">${methods[w.method]}</a><br>${safe(w.setup??e.setup)}</li>`).join("")}</ul>
      <h3>Quellen</h3>
      <ul class="detail-list">${e.sources.map(s=>`<li><a target="_blank" rel="noopener noreferrer" href="${link(s.url)}">${safe(s.label)}</a> · ${formatDate(s.checkedAt)}</li>`).join("")}</ul>`;
  }catch(error){
    if(error.name!=="AbortError")$("detail-content").innerHTML=`<h2 id="detail-title">Eintrag</h2><p>${safe(error.message)}</p>`;
  }
}

form.addEventListener("submit",event=>{event.preventDefault();run({scroll:true});});
for(const key of filters)$(key).addEventListener("change",()=>run());
$("query").addEventListener("search",()=>{if(!input.value.trim())run();});
$("previous").addEventListener("click",()=>{if(offset){offset=Math.max(0,offset-pageSize);run({reset:false,scroll:true});}});
$("next").addEventListener("click",()=>{if(lastPayload && offset+pageSize<lastPayload.total){offset+=pageSize;run({reset:false,scroll:true});}});
$("dialog-close").addEventListener("click",()=>$("entry-dialog").close());
$("entry-dialog").addEventListener("close",()=>{detailRequest?.abort();lastDetailButton?.focus();});
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-entry]");
  if(button){openEntry(button);return;}
  const chip=event.target.closest("[data-example]");
  if(chip){
    catalogMode=false;
    input.value=chip.dataset.example;
    $("platform").value=chip.dataset.platform;
    $("route").value="all";$("type").value="all";
    run({scroll:true});return;
  }
  if(event.target.closest("[data-catalog]")){
    catalogMode=true;
    input.value="";
    for(const key of filters)$(key).value="all";
    run();
  } else if(event.target.closest("[data-finder]") && catalogMode){
    catalogMode=false;
    input.value="";
    run();
  }
});
initialFromUrl();
loadSources();
run();

