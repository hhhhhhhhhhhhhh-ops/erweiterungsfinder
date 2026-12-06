import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {createRouter} from "./router.mjs";

const assetFiles={"/":"index.html","/styles.css":"styles.css","/app.js":"app.js"};
export async function makeServer() {
  const catalog=JSON.parse(await readFile(new URL("../data/catalog.json",import.meta.url),"utf8"));
  const assets=Object.fromEntries(await Promise.all(Object.entries(assetFiles).map(async([url,name])=>
    [url,await readFile(new URL("../public/"+name,import.meta.url),"utf8")])));
  const handle=createRouter(catalog,assets);
  return createServer(async(incoming,outgoing)=>{
    try {
      const chunks=[];
      let size=0;
      for await(const chunk of incoming){
        size+=chunk.length;
        if(size>65536){outgoing.writeHead(413).end("Request too large");return;}
        chunks.push(chunk);
      }
      const address=new URL(incoming.url, "http://"+(incoming.headers.host??"localhost"));
      const response=await handle(new Request(address,{
        method:incoming.method,headers:incoming.headers, ...(size?{body:Buffer.concat(chunks)}:{})
      }));
      outgoing.writeHead(response.status,Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if(!outgoing.headersSent)outgoing.writeHead(500,{"content-type":"text/plain; charset=utf-8"});
      if(!outgoing.writableEnded)outgoing.end("Serverfehler");
    }
  });
}

if(import.meta.url===pathToFileURL(process.argv[1]??"").href){
  const cli = name=>{
    const i=process.argv.indexOf("--"+name,2);
    return i<0?undefined:process.argv[i+1];
  };
  const port=Number(cli("port")??process.env.PORT??8787);
  const host="127.0.0.1";
  const server=await makeServer();
  server.listen(port,host,()=>console.log("Erweiterungsfinder läuft unter http://"+(host.includes(":")?"["+host+"]":host)+":"+server.address().port));
}
