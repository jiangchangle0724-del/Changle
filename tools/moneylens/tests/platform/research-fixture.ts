/** Invented C59 contributors through the normal consent and contribution APIs, for the browser walk. */
import assert from "node:assert/strict";
import { peek, ORIGIN, type Server } from "./run";
import { newId } from "../../src/core/ids";
import { CONSENT_ITEMS, CURRENT, HASHES } from "../../src/core/consent";
import { RESEARCH_HASH, RESEARCH_VERSION, SPENDING, monthAt, shiftMonth } from "../../src/server/research-schema";
export const RESEARCH_ACCOUNTS=Array.from({length:20},(_,i)=>"uc59invented"+i);
export async function seedResearch(server:Server):Promise<void> {
  for(const account of RESEARCH_ACCOUNTS) {
    const jar=new Map<string,string>();
    // Node HTTPS takes the local self-signed certificate only via this explicit agent option.
    const https=await import("node:https");
    const request=(path:string,body?:unknown):Promise<{status:number;headers:import("node:http").IncomingHttpHeaders;text:string}>=>new Promise((done,failed)=>{
      const req=https.request(server.base+path,{method:body===undefined?"GET":"POST",rejectUnauthorized:false,headers:{Origin:ORIGIN,"Content-Type":"application/json",Cookie:[...jar].map(([k,v])=>k+"="+v).join("; ")}},r=>{let text="";r.setEncoding("utf8");r.on("data",p=>text+=p);r.on("end",()=>{for(const cookie of r.headers["set-cookie"]??[]){const [k,v]=cookie.split(";")[0]!.split("=");jar.set(k!,v!);}done({status:r.statusCode!,headers:r.headers,text});});});req.on("error",failed);req.end(body===undefined?undefined:JSON.stringify(body));
    });
    const entered=await request("/enter");assert.equal(entered.status,302);
    const nonce=new URL(entered.headers.location!).searchParams.get("handoff");
    const minted=await peek(server.base+"/test/mint",JSON.stringify({id:account,nonce,aud:"moneylens",master:false}));
    assert.equal((await request("/api/session",{code:JSON.parse(minted.text).code})).status,200);
    const items=CONSENT_ITEMS.map(item=>({item,version:CURRENT[item],hash:HASHES[item+"/"+CURRENT[item]+"/en"]!.at(-1)}));
    assert.equal((await request("/api/consent",{items,lang:"en",app:"invented-browser"})).status,200);
    const key=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");
    assert.equal((await request("/api/vault/start",{vault:newId(),ways:[{kind:"account",key}]})).status,200);
    assert.equal((await request("/api/research/join",{version:RESEARCH_VERSION,hash:RESEARCH_HASH.en,lang:"en",app:"invented-browser"})).status,200);
    const id=JSON.parse((await request("/api/research",{})).text).id;
    const current=monthAt(Date.now()),rows=Array.from({length:12},(_,i)=>({month:shiftMonth(current,i-12),currency:"CAD",totals:Object.fromEntries(SPENDING.map(c=>[c,c==="groceries"?12300:0]))}));
    assert.equal((await request("/api/research/send",{id,rows})).status,200);
  }
}
