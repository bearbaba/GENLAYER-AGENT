import {mkdir,writeFile} from 'node:fs/promises';
// Canonical first-party API host: the old points-admin endpoint redirects here.
// Never forward credentials through redirects.
const key=process.env.GENLAYER_PORTAL_API_KEY;
const clean=v=>typeof v==='string'&&/^[a-zA-Z0-9 _.:/()'-]{1,140}$/.test(v)?v:null;
let report={authenticated:false,reason:'missing_key'};
if(key){
  try{
    const r=await fetch('https://portal-admin.genlayer.foundation/api/v1/agents/me/',{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
    report={authenticated:false,http:r.status,reason:'upstream_http'};
    if(r.status>=300&&r.status<400){try{const target=new URL(r.headers.get('location'), 'https://portal-admin.genlayer.foundation/api/v1/agents/me/');report.redirect_origin=target.origin;report.redirect_path=target.pathname;}catch{}}
    if(r.ok){
      const d=await r.json();
      const id=d.agent?.id;
      if(id!=null && String(id).length>0){
        const task=t=>({id:clean(String(t.id??t.slug??'')),name:clean(t.name??t.title??t.label),reward:typeof t.reward_glp==='number'?t.reward_glp:typeof t.glp==='number'?t.glp:null});
        report={authenticated:true,http:r.status,profile:clean(String(id)),tasks:Array.isArray(d.tasks)?d.tasks.map(task):null,locked_tasks:Array.isArray(d.locked_tasks)?d.locked_tasks.map(task):null,empty_reason:clean(d.empty_reason),receipts_count:Array.isArray(d.receipts)?d.receipts.length:null};
      }else{report.reason='unexpected_schema'}
    }
  }catch(e){report={authenticated:false,reason:'request_failed',error_type:clean(e?.name),network_code:clean(e?.cause?.code??e?.code)}}
}
console.log('PORTAL_STATUS_SAFE '+JSON.stringify(report));
await mkdir('public',{recursive:true});
await writeFile('public/index.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>GenLayer Agent</title><h1>GenLayer Agent</h1><p>Private Portal diagnostics are available in the deployment build log. No agent credentials or profile data are published here.</p></html>');
