const versions=["2026-07-28","2025-11-25","2025-06-18","2025-03-26"];
const toolDefinitions = [
  {
    name:"search_extensions",
    description:"Search public ChatGPT and Codex apps, plugins and skills from a German or English task. Returns compact documented recommendations with install links. Set platform when known.",
    annotations:{title:"Search extensions",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
    inputSchema:{type:"object",properties:{
      q:{type:"string",minLength:1,maxLength:360},
      platform:{type:"string",enum:["all","chatgpt","work","codex","desktop","vscode","cloud"],default:"all"},
      type:{type:"string",enum:["all","app","plugin","skill"],default:"all"},
      route:{type:"string",enum:["all","direct","github","other","unknown"],default:"all"},
      lang:{type:"string",enum:["de","en","auto"],default:"auto"},
      limit:{type:"integer",minimum:1,maximum:6,default:4}
    },required:["q"],additionalProperties:false}
  },
  {
    name:"get_extension",
    description:"Look up a specific recommendation ID returned by search_extensions. Returns documented capabilities, prerequisites, routes and source links.",
    annotations:{title:"Get extension details",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
    inputSchema:{type:"object",properties:{id:{type:"string",minLength:1,maxLength:300}},required:["id"],additionalProperties:false}
  },
  {
    name:"browse_extension_catalog",
    description:"Browse the curated local snapshot using a name, repository or keyword. Includes index-only metadata, which does not establish support.",
    annotations:{title:"Browse extension catalog",readOnlyHint:true,openWorldHint:false},
    inputSchema:{type:"object",properties:{q:{type:"string",maxLength:360},platform:{type:"string",enum:["all","chatgpt","work","codex","desktop","vscode","cloud"]},
      type:{type:"string",enum:["all","app","plugin","skill"]},limit:{type:"integer",minimum:1,maximum:12},offset:{type:"integer",minimum:0}},
      additionalProperties:false}
  }
];
const error=(id,code,message)=>({jsonrpc:"2.0",id:id??null,error:{code,message}});
const success=(id,result)=>({jsonrpc:"2.0",id,result});
const resultError=(id,text)=>success(id,{isError:true,content:[{type:"text",text}]});
const toolOk=(id,value)=>success(id,{content:[{type:"text",text:JSON.stringify(value)}],structuredContent:value});
function compact(r) {
  if(!r)return null;
  const {id,name,type,platform,installMethod,link,capability,reason,setup,source,checkedAt,evidence}=r;
  return {id,name,type,platform,installMethod,link,capability,reason,setup,source,checkedAt,evidence};
}

export async function dispatchMcp(message, search) {
  if (!message || typeof message!=="object" || Array.isArray(message) || message.jsonrpc!=="2.0" ||
      typeof message.method!=="string" || (Object.hasOwn(message,"id") &&
      !["string","number"].includes(typeof message.id))) return error(null,-32600,"Invalid Request");
  const {id,method}=message;
  const params=message.params??{};
  if(id===undefined) return null;
  if(params===null || typeof params!=="object" || Array.isArray(params)) return error(id,-32602,"Invalid params");
  if(method==="server/discover") return success(id,{
    supportedVersions:[versions[0]],capabilities:{tools:{}},serverInfo:{name:"extension-finder",version:"1.0.0"}
  });
  if(method==="initialize") return success(id,{
    protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:"2025-11-25",
    capabilities:{tools:{}},serverInfo:{name:"extension-finder",version:"1.0.0"}
  });
  if(method==="ping") return success(id,{});
  if(method==="tools/list") return success(id,{tools:toolDefinitions});
  if(method!=="tools/call") return error(id,-32601,"Method not found");
  const args=params.arguments??{};
  if(typeof args!=="object" || Array.isArray(args)) return error(id,-32602,"Invalid params");
  try {
    if(params.name==="search_extensions") {
      const {q,platform,type,route,lang,limit=4,...extra}=args;
      if(typeof q!=="string" || !q.trim() || Object.keys(extra).length || !Number.isInteger(limit) || limit<1 || limit>6) {
        return resultError(id,"Provide q and valid search filters (limit 1–6).");
      }
      const result=search.search({q,platform,type,route,lang,limit});
      const best=Object.fromEntries(Object.entries(result.best).map(([k,v])=>[k,v?.id??null]));
      const seen=new Set();
      const recommendations=[...Object.values(result.best).filter(Boolean),...result.matches]
        .filter(r=>{if(seen.has(r.id))return false; seen.add(r.id); return true;}).slice(0,limit).map(compact);
      const combination=result.combination?{
        primary:result.combination.primary.id,skill:result.combination.skill.id,reason:result.combination.reason
      }:null;
      return toolOk(id,{query:result.query,platform:result.platform,asOf:result.asOf,total:result.total,
        noRecommendation:result.noRecommendation,best,combination,recommendations});
    }
    if(params.name==="browse_extension_catalog") {
      const {q="",platform,type,limit=6,offset=0,...extra}=args;
      if(typeof q!=="string"||Object.keys(extra).length||!Number.isInteger(limit)||limit<1||limit>12)
        return resultError(id,"Provide valid catalog filters (limit 1–12).");
      const result=search.search({q,platform,type,limit,offset,mode:"browse"});
      return toolOk(id,{query:result.query,asOf:result.asOf,total:result.total,offset:result.offset,
        matches:result.matches.map(compact)});
    }
    if(params.name==="get_extension") {
      const {id:entryId,...extra}=args;
      if(typeof entryId!=="string" || entryId.length>300 || Object.keys(extra).length) return resultError(id,"Provide a valid extension ID.");
      const e=search.get(entryId);
      if(!e)return resultError(id,"Extension ID not found.");
      const {name,type,provider,capability,setup,limitations,routes,sources,evidence,checkedAt}=e;
      return toolOk(id,{id:entryId,name,type,provider,capability,setup,limitations,routes,sources,evidence,checkedAt});
    }
    return resultError(id,"Unknown tool.");
  } catch(e) {
    return resultError(id,e instanceof TypeError || e instanceof RangeError ? e.message : "The request could not be completed.");
  }
}
