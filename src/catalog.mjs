import {DIRECTORY, PLUGIN_DOCS} from "./model.mjs";
import {publicCatalogs, hostedSkillLink} from "./world-index.mjs";

const codexSkillHosts=["codex","desktop","vscode"];
const indexedSkillSetup="Quellrepository, Skill-Datei, Abhängigkeiten und Unterstützung am konkreten Codex-Host prüfen.";

function hydrateWorld([key,mask,repoUrl,vercelUrl,officialUrl],dates) {
  const sources=[];
  for(const [kind,bit] of [["vercel",1],["official",2],["atlas",4]]){
    if(!(mask&bit))continue;
    const original=kind==="vercel"?vercelUrl:kind==="official"?officialUrl:null;
    sources.push({url:original||hostedSkillLink(key,kind),label:publicCatalogs[kind].label,checkedAt:dates[kind]});
  }
  const main=sources[0];
  const parts=key.split("/");
  return {id:"world-skill:"+key,name:parts[2],type:"skill",provider:parts[0],aliases:[key,parts.slice(0,2).join("/")],
    checkedAt:main.checkedAt,capability:"Öffentlich gelisteter Agent Skill. Funktionen und Codex-Kompatibilität sind nicht einzeln geprüft.",
    setup:indexedSkillSetup, sources, evidence:"metadata",match:{},
    routes:codexSkillHosts.map(platform=>({platform,method:"unknown",url:repoUrl||main.url,source:main,
      checkedAt:main.checkedAt,setup:indexedSkillSetup,setupLevel:3}))};
}

export function hydrateCatalog(catalog) {
  const metadata=catalog.metadata.map(([name,key,version,canonical])=>{
    const checkedAt=catalog.metadataCheckedAt;
    const source={url:DIRECTORY,label:"OpenAI Codex-Katalog · "+key,checkedAt};
    const setup="Plattform, Anbieter, Aktionen und Kontofreigaben anhand des konkreten Plugin-Eintrags prüfen.";
    return {id:"catalog:"+canonical,name,type:"plugin",provider:"Anbieter nicht verifiziert",aliases:[key,canonical],version,
      checkedAt,capability:"Katalogmetadaten. Dokumentierte Assistentenfunktionen sind noch offen.",setup,
      sources:[source],evidence:"metadata",match:{},
      routes:[{platform:"codex",method:"unknown",url:PLUGIN_DOCS,source,checkedAt,setup,setupLevel:3}]};
  });
  const global=(catalog.globalMetadata??[]).map(row=>hydrateWorld(row,catalog.sourceDates??{}));
  const {metadata:ignored,globalMetadata:ignoredGlobal,sourceDates:ignoredDates,...base}=catalog;
  return {...base,entries:[...catalog.entries,...metadata,...global]};
}
