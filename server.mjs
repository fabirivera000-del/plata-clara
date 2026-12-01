import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {extname,join} from "node:path";
import {createSuggestionService,SuggestionError,validateSuggestionInput} from "./ai.js";

const root=fileURLToPath(new URL("./",import.meta.url));
const port=Number(process.env.PORT||4173);
const host=process.env.HOST||"127.0.0.1";
const apiKey=process.env.OPENAI_API_KEY||"";
const configuredMaxDaily=Number(process.env.MAX_OPENAI_REQUESTS_PER_DAY??100);
const maxDaily=Number.isSafeInteger(configuredMaxDaily)&&configuredMaxDaily>=0?configuredMaxDaily:100;
const suggest=createSuggestionService({apiKey,model:process.env.OPENAI_MODEL||"gpt-6-luna"});
const requests=new Map(), daily={date:new Date().toISOString().slice(0,10),count:0};
const publicFiles=new Map([
  ["/","index.html"],["/index.html","index.html"],["/styles.css","styles.css"],
  ["/app.js","app.js"],["/finance.js","finance.js"],["/manifest.webmanifest","manifest.webmanifest"],
  ["/icon.svg","icon.svg"],["/service-worker.js","service-worker.js"]
]);
const securityHeaders={
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY",
  "Referrer-Policy":"strict-origin-when-cross-origin",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'"
};

function send(res,status,body,contentType="application/json; charset=utf-8",cacheControl="no-store"){
  res.writeHead(status,{...securityHeaders,"Content-Type":contentType,"Cache-Control":cacheControl});
  res.end(typeof body==="string"||Buffer.isBuffer(body)?body:JSON.stringify(body));
}
function clientKey(req){
  const forwarded=req.headers["x-forwarded-for"];
  return (typeof forwarded==="string"?forwarded.split(",")[0].trim():"")||req.socket.remoteAddress||"local";
}
async function readBody(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>4096)throw new SuggestionError(413,"La consulta es demasiado larga.");chunks.push(chunk);}
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new SuggestionError(400,"La consulta no es JSON válido.");}
}
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost");
    if(url.pathname==="/healthz"&&req.method==="GET"){send(res,200,{ok:true,mode:apiKey?"openai":"demo"});return;}
    if(url.pathname==="/api/financial-suggestion"){
      if(req.method!=="POST"){send(res,405,{error:"Método no permitido."});return;}
      const now=Date.now(),ip=clientKey(req),windowStart=now-60000;
      const recent=(requests.get(ip)||[]).filter(time=>time>windowStart);
      if(recent.length>=5){send(res,429,{error:"Has hecho varias consultas seguidas. Espera un minuto."});return;}
      const input=validateSuggestionInput(await readBody(req));
      const localDay=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
      if(daily.date!==localDay){daily.date=localDay;daily.count=0;}
      if(apiKey&&daily.count>=maxDaily){send(res,429,{error:"La demo llegó a su límite diario de consultas con IA. Vuelve mañana."});return;}
      recent.push(now);requests.set(ip,recent);
      if(requests.size>1500){for(const [key,times] of requests){const active=times.filter(time=>time>windowStart);if(active.length)requests.set(key,active);else requests.delete(key);}}
      if(apiKey)daily.count++;
      const result=await suggest(input);
      send(res,200,{suggestion:result,mode:apiKey?"openai":"demo"});return;
    }
    if(req.method!=="GET"){send(res,405,{error:"Método no permitido."});return;}
    let pathname;
    try{pathname=decodeURIComponent(url.pathname);}catch{send(res,400,{error:"La ruta no es válida."});return;}
    const name=publicFiles.get(pathname);
    if(!name){send(res,404,{error:"No se encontró la página."});return;}
    const data=await readFile(join(root,name));
    const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml"};
    const immutable=url.searchParams.has("v")?"public, max-age=31536000, immutable":"no-cache";
    send(res,200,data,types[extname(name)]||"application/octet-stream",immutable);
  }catch(error){
    if(error instanceof SuggestionError){send(res,error.status,{error:error.message});return;}
    send(res,500,{error:"Ocurrió un error al procesar la solicitud."});
  }
}).listen(port,host,()=>console.log("Plata Clara disponible en el puerto "+port));
