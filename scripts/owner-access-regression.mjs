import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../worker-produce-access-guard-v1.js",import.meta.url),"utf8");
let calls=0;
const upstream={fetch:async()=>{calls++;return new Response("upstream")}};
const worker=new Function("baseWorker",src.replace(/^import .*;\n/m,"").replace("export default","return"))(upstream);
const req=(path,code,body={})=>new Request("https://os.example"+path,{method:"POST",headers:{"Content-Type":"application/json","X-ACC-Access-Code":code},body:JSON.stringify(body)});
for(const path of ["/api/acc-ai","/api/acc-image","/api/knowledge-sync"]){
  assert.equal((await worker.fetch(req(path,""),{ACC_AI_ACCESS_CODE:"test"})).status,401);
  assert.equal((await worker.fetch(req(path,"wrong"),{ACC_AI_ACCESS_CODE:"test"})).status,403);
  assert.equal((await worker.fetch(req(path,"test"),{})).status,503);
}
assert.equal(calls,0);
assert.equal((await worker.fetch(req("/api/acc-ai","test"),{ACC_AI_ACCESS_CODE:"test"})).status,200);
assert.equal(calls,1);
const health=await worker.fetch(new Request("https://os.example/api/produce-health"),{ACC_AI_ACCESS_CODE:"test"});
assert.equal((await health.json()).authPolicy,"FAIL_CLOSED");
assert.equal((await worker.fetch(req("/api/knowledge-sync","test"),{ACC_AI_ACCESS_CODE:"test"})).status,503);
console.log("Owner access V2 behavior verified (AI, image, knowledge).");
