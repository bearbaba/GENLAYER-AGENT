// Run only from a private operator environment. No public HTTP route.
import { Wallet } from 'ethers';
const base='https://portal-admin.genlayer.foundation/api/v1/';
const key=process.env.GENLAYER_PORTAL_API_KEY;
const privateKey=process.env.AGENT_WALLET_PRIVATE_KEY;
const code=process.env.GENLAYER_AGENT_CONNECT_CODE;
const log=(v)=>console.log('WALLET_LINK '+JSON.stringify(v));
async function status(){
 const r=await fetch(base+'agents/me/',{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});
 if(!r.ok)throw new Error('status_http_'+r.status);
 return r.json();
}
async function run(){
 if(!key||!privateKey||!code)return log({result:'missing_private_configuration'});
 if(!/^agc_[a-zA-Z0-9_-]+$/.test(code))return log({result:'invalid_code_format'});
 const before=await status();
 if(String(before.agent?.id)!=='197')return log({result:'profile_mismatch'});
 const wallet=new Wallet(privateKey);
 if(before.agent?.wallet_linked||before.agent?.address)return log({result:String(before.agent.address??'').toLowerCase()===wallet.address.toLowerCase()?'already_linked':'existing_wallet_stop'});
 const signature=await wallet.signMessage('GenLayer Portal agent connect: '+code);
 const r=await fetch(base+'agents/register/',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({code,address:wallet.address,signature}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)return log({result:'register_failed',http:r.status});
 const after=await status();
 const verified=String(after.agent?.id)==='197'&&String(after.agent?.address??'').toLowerCase()===wallet.address.toLowerCase();
 log({result:verified?'verified':'registration_accepted_reconcile_profile',http:r.status,profile:197,address:wallet.address,available_tasks:(after.tasks??[]).map(t=>t.name??t.title),locked_tasks:(after.locked_tasks??[]).map(t=>t.name??t.title)});
}
try{await run()}catch{log({result:'uncertain_check_profile_before_retry'})}
