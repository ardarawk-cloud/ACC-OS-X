// ACC OS X — PRODUCE OWNER ACCESS GUARD v1
// Outermost auth fence for all generative production endpoints.
// Rescue layers may recover model/runtime failures, but never authentication failures.
import baseWorker from "./worker-map-icon-proxy-v1.js";

const REVISION = "PRODUCE_OWNER_ACCESS_GUARD_V2";
const GUARDED = new Set(["/api/acc-ai", "/api/acc-image"]);

function json(data, status = 200, headersLike = null) {
  const headers = new Headers(headersLike || {});
  headers.set("Content-Type", "application/json;charset=UTF-8");
  headers.set("Cache-Control", "no-store");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Headers", "Content-Type,X-ACC-Access-Code");
  return new Response(JSON.stringify(data), { status, headers });
}

function expectedAccess(env) {
  return String(env?.ACC_AI_ACCESS_CODE || env?.ACC_ACCESS_CODE || "").trim();
}

function deny(request, env) {
  const expected = expectedAccess(env);
  const supplied = String(request.headers.get("X-ACC-Access-Code") || "").trim();
  if (!supplied) {
    return json({ok:false,error:"ACCESS_CODE_REQUIRED: ACC AI access code required.",errorDetail:{code:"ACCESS_CODE_REQUIRED",message:"ACC AI access code required."},produceAccessGuard:REVISION},401);
  }
  if (!expected) {
    return json({ok:false,error:"ACCESS_SECRET_MISSING: Owner access is not configured on server.",errorDetail:{code:"ACCESS_SECRET_MISSING",message:"Owner access is not configured on server."},produceAccessGuard:REVISION},503);
  }
  if (supplied !== expected) {
    return json({ok:false,error:"ACCESS_DENIED: Invalid ACC AI access code.",errorDetail:{code:"ACCESS_DENIED",message:"Invalid ACC AI access code."},produceAccessGuard:REVISION},403);
  }
  return null;
}

// Owner-only, explicit per-channel knowledge snapshots. No secrets or AI history.
const KNOWLEDGE_PATH="/api/knowledge-sync";
const KNOWLEDGE_TYPES=new Set(["CHANNEL_PASSPORT","WORKFLOW_RULES","BRAND_CANON","CURRENT_STATE","CUSTOM"]);
function knowledgeReply(data,status=200){
  return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json;charset=UTF-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
function knowledgeEntries(input){
  if(!Array.isArray(input)||input.length>100)throw Error("INVALID_ENTRIES");
  const keys=new Set();
  return input.map(x=>{
    if(!x||!KNOWLEDGE_TYPES.has(x.type)||typeof x.id!=="string"||!x.id||x.id.length>180||
       typeof x.title!=="string"||!x.title.trim()||x.title.length>300||
       typeof x.content!=="string"||x.content.length>50000||
       !Number.isSafeInteger(x.version)||x.version<1||typeof x.active!=="boolean"||
       x.source==="ACC_AI_CONSOLE"||/^ACC AI Note\s*[—-]/i.test(x.title))throw Error("INVALID_ENTRY");
    const key=x.type==="CUSTOM"?"CUSTOM:"+x.id:x.type;
    if(keys.has(key))throw Error("DUPLICATE_ENTRY");
    keys.add(key);
    return {id:x.id,type:x.type,title:x.title,version:x.version,active:x.active,content:x.content};
  });
}
async function boundedKnowledgeBody(request){
  const reader=request.body?.getReader();
  if(!reader)throw Error("INVALID_BODY");
  const decoder=new TextDecoder();let bytes=0,raw="";
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;if(bytes>262144){await reader.cancel();throw Error("PAYLOAD_TOO_LARGE");}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();return JSON.parse(raw);
  }finally{reader.releaseLock();}
}
async function handleKnowledge(request,env){
  if(request.method!=="POST")return knowledgeReply({ok:false,error:"METHOD_NOT_ALLOWED"},405);
  const origin=request.headers.get("Origin");
  if(origin&&origin!==new URL(request.url).origin)return knowledgeReply({ok:false,error:"ORIGIN_DENIED"},403);
  const denied=deny(request,env);if(denied)return denied;
  if(!env.ACC_KNOWLEDGE)return knowledgeReply({ok:false,error:"KNOWLEDGE_STORAGE_UNAVAILABLE"},503);
  let body;try{body=await boundedKnowledgeBody(request);}catch{return knowledgeReply({ok:false,error:"INVALID_OR_OVERSIZED_BODY"},400);}
  if(!body||typeof body.channelId!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(body.channelId))return knowledgeReply({ok:false,error:"INVALID_CHANNEL"},400);
  const key="knowledge/v1/"+body.channelId+".json";
  try{
    if(body.action==="read"){
      const obj=await env.ACC_KNOWLEDGE.get(key);
      if(!obj)return knowledgeReply({ok:true,revision:null,entries:[],updatedAt:null});
      const data=await obj.json();
      if(data.channelId!==body.channelId||data.schema!==1)return knowledgeReply({ok:false,error:"INVALID_SNAPSHOT"},500);
      return knowledgeReply({ok:true,revision:obj.httpEtag,entries:knowledgeEntries(data.entries),updatedAt:data.updatedAt});
    }
    if(body.action!=="write")return knowledgeReply({ok:false,error:"INVALID_ACTION"},400);
    if(body.baseRevision!==null&&(typeof body.baseRevision!=="string"||!/^"[a-fA-F0-9]{32}"$/.test(body.baseRevision)))return knowledgeReply({ok:false,error:"INVALID_REVISION"},400);
    let entries;try{entries=knowledgeEntries(body.entries);}catch(e){return knowledgeReply({ok:false,error:e.message},400);}
    if(!entries.length)return knowledgeReply({ok:false,error:"EMPTY_SNAPSHOT"},400);
    const updatedAt=new Date().toISOString();
    const onlyIf=new Headers(body.baseRevision===null?{"If-None-Match":"*"}:{"If-Match":body.baseRevision});
    const data=JSON.stringify({schema:1,channelId:body.channelId,updatedAt,entries});
    const result=await env.ACC_KNOWLEDGE.put(key,data,{onlyIf,httpMetadata:{contentType:"application/json",cacheControl:"no-store"}});
    if(!result)return knowledgeReply({ok:false,error:"REVISION_CONFLICT"},409);
    return knowledgeReply({ok:true,revision:result.httpEtag,updatedAt,count:entries.length});
  }catch{return knowledgeReply({ok:false,error:"KNOWLEDGE_STORAGE_ERROR"},502);}
}

async function health(request, env, ctx) {
  const upstream = await baseWorker.fetch(request, env, ctx);
  let payload = {};
  try { payload = await upstream.clone().json(); } catch {}
  return json({
    ...payload,
    produceAccessGuard:"ACTIVE",
    produceAccessGuardRevision:REVISION,
    produceAuthPolicy:"OWNER_CODE_REQUIRED_FAIL_CLOSED",
    accessSecretConfigured:Boolean(expectedAccess(env))
  }, upstream.status, upstream.headers);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname===KNOWLEDGE_PATH)return handleKnowledge(request,env);

    if (request.method === "OPTIONS" && GUARDED.has(url.pathname)) {
      return new Response(null,{status:204,headers:{
        "Access-Control-Allow-Origin":"*",
        "Access-Control-Allow-Methods":"GET,POST,OPTIONS",
        "Access-Control-Allow-Headers":"Content-Type,X-ACC-Access-Code",
        "Access-Control-Max-Age":"86400"
      }});
    }

    if (request.method === "GET" && url.pathname === "/api/produce-health") {
      return json({
        ok:true,
        service:"ACC OS X Produce",
        produceAccessGuard:"ACTIVE",
        revision:REVISION,
        aiBinding:Boolean(env?.AI),
        browserBinding:Boolean(env?.BROWSER),
        accessSecretConfigured:Boolean(expectedAccess(env)),
        commands:["K","P","C","N"],
        auth:"OWNER_CODE_REQUIRED",
        authReady:Boolean(expectedAccess(env)),
        authPolicy:"FAIL_CLOSED"
      });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return health(request, env, ctx);
    }

    if (request.method === "POST" && GUARDED.has(url.pathname)) {
      const blocked = deny(request, env);
      if (blocked) return blocked;
    }

    return baseWorker.fetch(request, env, ctx);
  }
};
