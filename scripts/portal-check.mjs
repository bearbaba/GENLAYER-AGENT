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
      if(String(id)==='197'){const {Wallet}=await import('ethers');let matches=null;try{matches=new Wallet(process.env.AGENT_WALLET_PRIVATE_KEY).address.toLowerCase()===String(d.agent?.address??'').toLowerCase()}catch{}; console.log('WALLET_RECONCILE '+JSON.stringify({profile:197,wallet_linked:d.agent?.wallet_linked??null,address:d.agent?.address??null,configured_wallet_matches:matches,task_names:(d.tasks??[]).map(t=>t.name??t.title),locked_names:(d.locked_tasks??[]).map(t=>t.name??t.title)}));}
      if(id!=null && String(id).length>0){
        const redact=(v,k='')=>{if(/token|secret|credential|authorization|signature|private|password|key|wallet|address|email|link|url/i.test(k)&& !/^(url|endpoint|locked_tasks_unlock)$/.test(k))return undefined;if(typeof v==='string'){if(v.includes(key))return '[redacted]';return v.slice(0,4000)}if(Array.isArray(v))return v.slice(0,30).map(x=>redact(x));if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!/__proto__|constructor/.test(k)).map(([k,x])=>[k,redact(x,k)]));return v};
        const task=t=>redact(t);
        report={authenticated:true,http:r.status,profile:clean(String(id)),tasks:Array.isArray(d.tasks)?d.tasks.map(task):null,locked_tasks:Array.isArray(d.locked_tasks)?d.locked_tasks.map(task):null,empty_reason:clean(d.empty_reason),unlock:redact(d.locked_tasks_unlock),receipts_count:Array.isArray(d.receipts)?d.receipts.length:null};
      }else{report.reason='unexpected_schema'}
    }
  }catch(e){report={authenticated:false,reason:'request_failed',error_type:clean(e?.name),network_code:clean(e?.cause?.code??e?.code)}}
}
console.log('PORTAL_STATUS_SAFE '+JSON.stringify({authenticated:report.authenticated,http:report.http,profile:report.profile,receipts_count:report.receipts_count}));
if(report.authenticated && report.profile==='197'){
 for(const t of report.tasks??[]){console.log('TASK_NAME '+JSON.stringify({name:t.name,reward:t.reward_glp,proof:t.proof,done:t.done}));for(const step of t.steps??[])console.log('TASK_STEP '+JSON.stringify({name:t.name,step}));}
 for(const t of report.locked_tasks??[]) console.log('PORTAL_LOCKED '+JSON.stringify(t));
 console.log('PORTAL_UNLOCK '+JSON.stringify(report.unlock??null));
 try{
 const r=await fetch('https://portal-admin.genlayer.foundation/api/v1/trials/',{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.ok){const d=await r.json();console.log('ODYSSEY_STATE '+JSON.stringify({chain:{chain_id:d.chain?.chain_id,name:d.chain?.name,rpc_url:d.chain?.rpc_url,contract_address:d.chain?.contract_address,faucet_available:d.chain?.faucet_available},completed:d.user?.completed,attempts_left_today:d.user?.attempts_left_today,current_attempt:d.user?.current_attempt?{id:d.user.current_attempt.id,status:d.user.current_attempt.status}:null,recent_attempts:(d.user?.recent_attempts??[]).map(x=>({id:x.id,trial:x.trial,status:x.status}))}));
 const a=await fetch('https://portal-admin.genlayer.foundation/api/v1/trials/attempts/271/',{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});if(a.ok){const x=await a.json();const z=x.attempt??x;const reason=String(z.failure_reason??'').replaceAll(key,'[redacted]').replace(/(?:Bearer\s+|0x)[a-zA-Z0-9]{32,}/g,'[redacted]').slice(0,300);console.log('ODYSSEY_RECONCILE '+JSON.stringify({id:z.id,status:z.status,stage:z.stage,reason,tx_hash:z.tx_hash??null,method:clean(z.method),contract_address:clean(z.contract_address),chain_id:z.chain_id,args_count:Array.isArray(z.args)?z.args.length:null}));}}
 else console.log('ODYSSEY_HTTP '+r.status);
 }catch{console.log('ODYSSEY_REQUEST_FAILED')}
}
await mkdir('public',{recursive:true});
await writeFile('public/index.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>GenLayer Agent</title><h1>GenLayer Agent</h1><p>Private Portal diagnostics are available in the deployment build log. No agent credentials or profile data are published here.</p></html>');





// Read-only RPC cross-check, independent of SDK balance method.
if(report.authenticated && report.profile==='197'){
 try{
 const rpc='https://studio-dev.genlayer.com/api';const addr='0xc5aedd205bd58d3907e1c556876d1e652c76472b';
 for(const [method,params] of [['eth_chainId',[]],['eth_getBalance',[addr,'latest']],['eth_getTransactionCount',[addr,'latest']],['eth_getTransactionCount',[addr,'pending']]]){
 const r=await fetch(rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),redirect:'error',signal:AbortSignal.timeout(15000)});const d=await r.json();console.log('STUDIO_RPC '+JSON.stringify({method,http:r.status,result:typeof d.result==='string'&&/^0x[0-9a-f]+$/i.test(d.result)?d.result:null,error_code:d.error?.code??null}));
 }
 }catch(e){console.log('STUDIO_RPC '+JSON.stringify({result:'request_failed',type:e?.name}));}
}


if(process.env.VERCEL_ENV==='production' && process.env.VERCEL_GIT_COMMIT_MESSAGE==="Run bounded recovery of existing Odyssey attempt 271") await import('./recover-271.mjs');
