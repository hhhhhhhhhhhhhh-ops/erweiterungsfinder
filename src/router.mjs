import {hydrateCatalog} from "./catalog.mjs";
import {createSearch} from "./search.mjs";
import {dispatchMcp} from "./mcp.mjs";
import {PLATFORMS, ROUTES, TYPES, EVIDENCE} from "./model.mjs";

const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{
  status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...extra}
});
function noMethod(allow) {return json({error:"Methode nicht unterstützt."},405,{Allow:allow});}
const contentTypes={
  "/":"text/html; charset=utf-8","/styles.css":"text/css; charset=utf-8" ,"/app.js":"text/javascript; charset=utf-8"
};

export function createRouter(unpacked,assets) {
  const catalog=hydrateCatalog(unpacked);
  const search=createSearch(catalog);

  return async request=>{
    const url=new URL(request.url);
    const {pathname,searchParams}=url;
    const method=request.method;
    if(pathname==="/mcp") {
      if(method!=="POST")return noMethod("POST");
      const origin=request.headers.get("origin");
      if(origin && origin!==url.origin) return json({error:"Origin nicht freigegeben."},403);
      if(!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
        return json({error:"MCP benötigt application/json."},415);
      }
      if(Number(request.headers.get("content-length"))>65536)return json({error:"Nachricht zu groß."},413);
      let body;
      try {
        const text=await request.text();
        if(text.length>65536)return json({error:"Nachricht zu groß."},413);
        body=JSON.parse(text);
      } catch {
        return json({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}},400);
      }
      const output=await dispatchMcp(body,search);
      return output===null?new Response(null,{status:202}):json(output);
    }
    if(pathname.startsWith("/api/")) {
      if(method!=="GET")return noMethod("GET");
      try {
        if(pathname==="/api/search" || pathname==="/api/catalog") {
          if(pathname==="/api/catalog")searchParams.set("mode","browse");
          return json(search.search(searchParams));
        }
        if(pathname==="/api/entry") {
          const id=searchParams.get("id")??"";
          const entry=id.length<=300?search.get(id):null;
          return entry?json({entry}):json({error:"Eintrag wurde nicht gefunden."},404);
        }
        if(pathname==="/api/sources")return json({asOf:catalog.generatedAt,stats:catalog.stats,sources:catalog.sources,
          filters:{platforms:PLATFORMS,routes:ROUTES,types:TYPES,evidence:EVIDENCE}});
        if(pathname==="/api/health")return json({status:"ok",asOf:catalog.generatedAt,entries:catalog.stats.total});
      } catch(e) {
        if(e instanceof TypeError||e instanceof RangeError)return json({error:e.message},400);
        return json({error:"Die Suche konnte nicht abgeschlossen werden."},500);
      }
      return json({error:"Unbekannte API-Route."},404);
    }
    const asset=assets[pathname==="/index.html"?"/":pathname];
    if(asset!==undefined) {
      if(method!=="GET"&&method!=="HEAD")return noMethod("GET, HEAD");
      return new Response(method==="HEAD"?null:asset,{headers:{
        "content-type":contentTypes[pathname==="/index.html"?"/":pathname],
        "cache-control":"no-cache","referrer-policy":"strict-origin-when-cross-origin",
        "x-content-type-options":"nosniff",
        "content-security-policy":"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
      }});
    }
    return json({error:"Seite wurde nicht gefunden."},404);
  };
}
