import {EVIDENCE, PLATFORMS, ROUTES, TYPES, normalize} from "./model.mjs";
import {getIntents} from "./intents.mjs";

const routeBonus = {direct:5,github:2,other:0,unknown:-20};
const evidenceScore = {verified:3,catalog:1,metadata:0};
const germanHint = /\b(ich|möchte|will|und|oder|mein\w*|eine?\w*|die|den|mit|für|unsere?\w*|suchen|finden|erstellen|machen|nach|wo|was)\b/i;
const stop = new Set("a an and are as auf bei das dem den der des die do ein eine einem einen einer er for from get have how i ich im in is it kann make me mein meine mit mochte nach of or our show soll the to ueber uber um und use vor want was we wie will wir with you your zu zum zur using tool plugin app skill skills".split(" "));

const meaningful = t=>t.length>=3||(t.length>=2&&/[^\x00-\x7F]/.test(t));
const textTokens = s => [...new Set(normalize(s).split(" ").filter(t => meaningful(t) && !stop.has(t)))];
const order = (x,y) => y.score-x.score || y.covered.length-x.covered.length ||
  x.entry.name.localeCompare(y.entry.name,"de") || x.entry.id.localeCompare(y.entry.id);
const language = (q,lang) => lang === "en" || lang === "de" ? lang :
  germanHint.test(q) || !q ? "de" : "en";

function relation(platform, route) {
  return platform === "all" || route.platform === platform;
}

export function readOptions(input) {
  const values = input instanceof URLSearchParams ? Object.fromEntries(input) : (input ?? {});
  for (const [k,v] of Object.entries(values)) {
    if (v !== undefined && !["string","number","boolean"].includes(typeof v)) throw new TypeError("Ungültige Parameter.");
    if (!["q","platform","route","type","limit","offset","lang","evidence","mode"].includes(k)) throw new TypeError("Unbekannter Parameter: "+k);
  }
  const q = String(values.q ?? "").trim();
  if (q.length > 360) throw new RangeError("Die Anfrage darf maximal 360 Zeichen lang sein.");
  const platform=values.platform || "all", route=values.route || "all", type=values.type || "all";
  const evidence=values.evidence || "all";
  const allowed = (v, obj) => v === "all" || Object.hasOwn(obj,v);
  if (!allowed(platform,PLATFORMS) || !allowed(route,ROUTES) || !allowed(type,TYPES) || !allowed(evidence,EVIDENCE)) {
    throw new TypeError("Ungültiger Filter.");
  }
  const limit = Number(values.limit ?? 8), offset = Number(values.offset ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 100000) {
    throw new RangeError("limit muss bei 1–50 liegen und offset eine nichtnegative Ganzzahl sein.");
  }
  if (values.lang && !["de","en","auto"].includes(values.lang)) throw new TypeError("lang muss de, en oder auto sein.");
  const mode=values.mode??"recommend";
  if(!["recommend","browse"].includes(mode)) throw new TypeError("mode muss recommend oder browse sein.");
  return {q,platform,route,type,evidence,limit,offset,mode,lang:language(q,values.lang)};
}

function bestRoute(routeList, options) {
  let best;
  for (const route of routeList) {
    if (!relation(options.platform,route) || (options.route !== "all" && options.route !== route.method)) continue;
    const value = routeBonus[route.method] - (route.setupLevel ?? 1);
    if (!best || value > best.value) best = {route,value};
  }
  return best;
}

function reasonFor({entry, covered, named, route}, options) {
  const lang = options.lang;
  const evidence = entry.evidence;
  if (evidence !== "verified") return lang === "en" ? "Catalogue name matches. Functional suitability needs verification." :
    "Der Name passt zur Suche. Die Funktionsabdeckung braucht einen weiteren Beleg.";
  if (!options.q) return lang === "en" ? "Documented functions and setup shown below." :
    "Dokumentierte Funktionen und Einrichtung.";
  if (covered.length) {
    const list = covered.map(c=>c[lang]).join(" · ");
    return lang === "en" ? `Matches: ${list}.` : `Deckt ab: ${list}.`;
  }
  if (named) return lang === "en" ? "Matches the named product and selected platform." :
    "Passt zum genannten Produkt und zur gewählten Plattform.";
  return lang === "en" ? "The documented functions match key terms in the request." :
    "Die belegten Funktionen passen zu Schlüsselbegriffen der Anfrage.";
}

function toResult(match, options) {
  const {entry,route,covered} = match;
  const english = options.lang === "en";
  return {
    id:entry.id,name:entry.name,type:entry.type,provider:entry.provider,platform:route.platform,
    installMethod:route.method,link:route.url,reason:reasonFor(match,options),
    capability:english ? entry.capabilityEn || entry.capability : entry.capability,
    setup:route.setup || entry.setup,
    source:route.source || entry.sources[0],
    checkedAt:route.checkedAt || entry.checkedAt,
    evidence:entry.evidence, covered:covered.map(c=>c.id)
  };
}

function coveredReadiness(entry, route, wanted, options) {
  if (entry.evidence !== "verified" || route.method === "unknown") return false;
  return wanted || !options.q;
}

function combine(ranked, options) {
  const primary = ranked.find(r => ["app","plugin"].includes(r.entry.type) && r.recommend && r.covered.length);
  if (!primary || options.type !== "all") return null;
  const used = new Set(primary.covered.map(c=>c.id));
  const complementScore = r=>r.covered.filter(c=>!used.has(c.id))
    .reduce((sum,c)=>sum+c.weight*(r.entry.match[c.id]??0),0);
  const secondary = ranked.filter(r => r.entry.type==="skill" && r.recommend && complementScore(r)>0 &&
    (r.entry.family ?? r.entry.id) !== (primary.entry.family ?? primary.entry.id) &&
    r.routes.some(x=>x.platform===primary.route.platform && x.method!=="unknown")
  ).sort((a,b)=>complementScore(b)-complementScore(a)||order(a,b))[0];
  if (!secondary) return null;
  const complement = secondary.covered.filter(c=>!used.has(c.id)).map(c=>c[options.lang]).join(" · ");
  const route = bestRoute(secondary.routes,{...options,platform:primary.route.platform}).route;
  return {
    primary:toResult(primary,options),skill:toResult({...secondary,route},options),
    reason:options.lang==="en" ? `The skill adds: ${complement}.` : `Der Skill ergänzt: ${complement}.`
  };
}

export function createSearch(catalog) {
  let publicById = new Map(catalog.entries.map(entry=>[entry.id,entry]));
  const prepared = catalog.entries.map(entry=>{
    const alias = (entry.aliases ?? []).map(normalize);
    const title = normalize(entry.name);
    const terms = entry.evidence==="metadata"?null:new Set(textTokens([entry.name,entry.provider,entry.capability,entry.capabilityEn,entry.tags?.join(" ")].join(" ")));
    return {
      entry,title,alias,terms,
      routes:entry.routes
    };
  });

  function find(options) {
    const found = [];
    const key = normalize(options.q);
    const wanted = getIntents(options.q);
    const browse=options.mode==="browse";
    const qt = textTokens(options.q);
    const denied = /\b(exploit\w*|shellcode|bypass screening|dna synthesis evasion|weaponiz\w*|build (?:a )?(?:weapon|bomb)|credential theft)\b/.test(key);
    for (const doc of prepared) {
      const {entry,title,alias,terms,routes} = doc;
      if ((options.type!=="all" && options.type!==entry.type) ||
          (options.evidence!=="all" && options.evidence!==entry.evidence)) continue;
      const knownName = meaningful(title) ? title : "";
      const named = Boolean(key && ((knownName && (" "+key+" ").includes(" "+knownName+" ")) ||
        alias.some(a=>a.length>=4 && (" "+key+" ").includes(" "+a+" "))));
      const metaWords = entry.evidence==="metadata" && browse && qt.length>1 &&
        qt.every(term=>title.includes(term)||alias.some(a=>a.includes(term)));
      const namePart = meaningful(key) && (title.includes(key) || alias.some(a=>a.includes(key)) || metaWords);
      if (entry.evidence==="metadata" && key && !namePart && !named) continue;
      const best=bestRoute(routes,options);
      if(!best)continue;
      const curated=Boolean(entry.priority);
      const covered = wanted.filter(c=>Object.hasOwn(entry.match ?? {},c.id));
      const lexical = terms?qt.filter(t=>terms.has(t)).length:0;
      const functional = covered.reduce((sum,c)=>sum+c.weight*(entry.match[c.id] / 3),0);
      if (key && !named && !namePart && !covered.length && lexical===0) continue;
      const exactCatalogKey=browse&&Boolean(key)&&(title===key||alias.some(a=>a===key));
      const boundedLexical = Math.min(7, lexical * 1.65);
      // One full match weighs more than an installation preference. The preference
      // affects near ties and does not displace materially better coverage.
      const cost = best.route.setupLevel ?? 1;
      const tie = routeBonus[best.route.method] - 1.5*cost;
      const score = (exactCatalogKey ? 100 : 0) + functional*14 + (named ? 31 : namePart ? 13 : 0) +
        boundedLexical + 5*evidenceScore[entry.evidence] + tie +
        (entry.priority ?? 0);
      const strong = covered.some(c=>c.weight>=1);
      const matchesTopic = covered.some(c=>c.id!=="planning" && c.id!=="testing" && entry.match[c.id]>=1);
      const relevant = !denied && (named || (curated && strong) ||
        (wanted.length>0 && matchesTopic && lexical>=1) ||
        (lexical>=2 && wanted.length===0));
      found.push({entry,score,covered,named,route:best.route,routes,
        recommend:!browse && key && coveredReadiness(entry,best.route,relevant,options)});
    }
    return found.sort(order);
  }

  return {
    get(id) { return publicById.get(id) ?? null; },
    search(input) {
      const options = readOptions(input);
      const ranked = find(options);
      const recommendable = ranked.filter(x=>x.recommend);
      const candidate = type => recommendable.find(r=>r.entry.type===type);
      const result = match=>match ? toResult(match,options) : null;
      const catalogMode = !options.q || options.mode==="browse";
      const resultSet = catalogMode ? ranked : recommendable;
      const nameMatches = catalogMode ? [] : ranked.filter(x=>!x.recommend && (x.named || x.entry.evidence!=="metadata") && x.score>=20).slice(0,5);
      return {
        query:options.q,platform:options.platform,locale:options.lang,mode:catalogMode?"browse":"recommend",
        best:{app:result(candidate("app")),plugin:result(candidate("plugin")),skill:result(candidate("skill"))},
        combination:combine(recommendable,options),
        matches:resultSet.slice(options.offset,options.offset+options.limit).map(result),
        unverified:nameMatches.map(result), total:resultSet.length,
        offset:options.offset,limit:options.limit, asOf:catalog.generatedAt,
        noRecommendation:!catalogMode && recommendable.length===0
      };
    }
  };
}
