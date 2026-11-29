// ACC Enterprise Connector v0.1.0 — PUBLIC read-only pilot.
const VERSION = "0.1.1";
const PROJECTS = Object.freeze([
  {id:"am-comics",name:"AM STUDIO Comics",url:"https://comics.nadmo.id/"},
  {id:"nadmo-live",name:"NADMO LIVE",url:"https://live.nadmo.id/app/"},
  {id:"kw-web",name:"Kertha Wisesa",url:"https://kerthawisesa.nadmo.id/"},
  {id:"wedding-dj",name:"Bali Wedding DJ",url:"https://bookbwd.nadmo.id/"},
  {id:"rave-archive",name:"MILLENNIUM ERA",url:"https://millennium.nadmo.id/"},
  {id:"digital-office",name:"ACC Digital Office",url:"https://hq.nadmo.id/"},
  {id:"nadmo-studio",name:"NADMO Studio",url:"https://nadmo.id/"}
]);
const noArgs={type:"object",properties:{},additionalProperties:false};
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true};
const tools=[
 {name:"acc_list_public_projects",description:"List the curated public ACC Enterprise project websites. This is a static registry, not a live deployment or complete private portfolio.",inputSchema:noArgs,annotations:{...annotations,openWorldHint:false}},
 {name:"acc_check_public_site",description:"Perform one bounded HTTPS HEAD request to a curated public website. Reports reachability only, not application health or deployment verification.",inputSchema:{type:"object",properties:{project_id:{type:"string",enum:PROJECTS.map(p=>p.id)}},required:["project_id"],additionalProperties:false},annotations},
 {name:"acc_connector_status",description:"Report connector version, capabilities and security boundary; does not report private project state.",inputSchema:noArgs,annotations:{...annotations,openWorldHint:false}}
];
const versions=["2025-11-25","2025-06-18","2025-03-26"];
const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers});}
function result(id,value){return json({jsonrpc:"2.0",id,result:value});}
function error(id,code,message,status=200){return json({jsonrpc:"2.0",id:id??null,error:{code,message}},status);}
function toolResult(value,isError=false){return {content:[{type:"text",text:JSON.stringify(value)}],isError};}
function status(){return {name:"ACC Enterprise Connector",version:VERSION,mode:"public-read-only",tools:tools.map(t=>t.name),privateData:false,writeActions:false};}
async function call(name,args){
 if(!args || typeof args!=="object" || Array.isArray(args))return toolResult({error:"Invalid arguments"},true);
 if(name==="acc_list_public_projects" && Object.keys(args).length===0)return toolResult({source:"curated public registry",projects:PROJECTS});
 if(name==="acc_connector_status" && Object.keys(args).length===0)return toolResult(status());
 if(name!=="acc_check_public_site" || Object.keys(args).length!==1)return toolResult({error:"Unknown tool or invalid arguments"},true);
 const p=PROJECTS.find(x=>x.id===args.project_id);
 if(!p)return toolResult({error:"Project ID not allowlisted"},true);
 const started=Date.now();
 try{
  const r=await fetch(p.url,{method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(5000),headers:{"Accept":"text/html"}});
  return toolResult({project:p.id,url:p.url,http_status:r.status,reachable:true,successful:r.ok,redirect:r.status>=300&&r.status<400,elapsed_ms:Date.now()-started,checked_at:new Date().toISOString(),note:"HEAD only; not a deployment receipt"});
 }catch{return toolResult({project:p.id,url:p.url,reachable:false,checked_at:new Date().toISOString(),note:"Timeout or network error; not proof of outage"});}
}
export default {async fetch(req){
 const url=new URL(req.url);
 if(req.headers.has("Origin")&&req.headers.get("Origin")!==url.origin)return new Response("Forbidden origin",{status:403});
 if(url.pathname==="/health"&&req.method==="GET")return json(status());
 if(url.pathname!=="/mcp")return new Response("Not found",{status:404});
 if(req.method!=="POST")return new Response(null,{status:405,headers:{Allow:"POST"}});
 if(!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return error(null,-32600,"Expected JSON",415);
 const reader=req.body?.getReader();
 if(!reader)return error(null,-32700,"Empty body",400);
 let total=0;const decoder=new TextDecoder();let raw="";
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>16384){await reader.cancel();return error(null,-32600,"Request too large",413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}catch{return error(null,-32700,"Invalid body",400);}
 let m;try{m=JSON.parse(raw);}catch{return error(null,-32700,"Parse error",400);}
 if(!m||Array.isArray(m)||m.jsonrpc!=="2.0"||typeof m.method!=="string")return error(null,-32600,"Invalid request",400);
 const id=m.id;
 if(id===undefined){return new Response(null,{status:202});}
 if(typeof id!=="string"&&typeof id!=="number")return error(null,-32600,"Invalid ID",400);
 const version=req.headers.get("MCP-Protocol-Version");
 if(version&&!versions.includes(version))return error(id,-32600,"Unsupported protocol version",400);
 switch(m.method){
 case "initialize":return result(id,{protocolVersion:versions.includes(m.params?.protocolVersion)?m.params.protocolVersion:versions[0],capabilities:{tools:{listChanged:false}},serverInfo:{name:"acc-enterprise-connector",version:VERSION},instructions:"Public read-only pilot. Never use as proof of private state or deployment."});
 case "ping":return result(id,{});
 case "tools/list":return result(id,{tools});
 case "tools/call":return result(id,await call(m.params?.name,m.params?.arguments??{}));
 default:return error(id,-32601,"Method not found");
 }
}};
