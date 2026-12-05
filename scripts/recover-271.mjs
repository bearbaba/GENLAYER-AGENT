// Recovery of the already-open trial only. No new attempt or faucet request.
import {createAccount,createClient} from 'genlayer-js';
import {studioDevnet} from 'genlayer-js/chains';
const BASE='https://portal-admin.genlayer.foundation/api/v1/';
const RPC='https://studio-dev.genlayer.com/api';
const EXPECTED='0xc5aedd205bd58d3907e1c556876d1e652c76472b';
const CONTRACT='0x8283278a363331d780200f7fdf24eb2aafbbc9f5';
const ID='271';
const log=(v)=>console.log('ODYSSEY_RECOVERY '+JSON.stringify(v));
let phase='setup';
async function request(path,body){
 const r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+process.env.GENLAYER_PORTAL_API_KEY,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(18000),cache:'no-store'});
 let d=null;try{d=await r.json()}catch{}
 if(!r.ok)throw new Error('portal_http_'+r.status);
 return d;
}
async function rpc(method,params){
 const r=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),redirect:'error',signal:AbortSignal.timeout(15000)});
 const d=await r.json();if(!r.ok||d.error||typeof d.result!=='string')throw new Error('rpc_failed_'+method);
 return BigInt(d.result);
}
function classify(e){
 const m=String(e?.shortMessage??e?.message??'').toLowerCase();
 return ['fees','fee','account','chain','nonce','gas','insufficient','timeout','revert','invalid','method','network','fetch','portal_http_','rpc_failed_','simulation'].filter(x=>m.includes(x));
}
async function run(){
 const key=process.env.AGENT_WALLET_PRIVATE_KEY;
 if(!key||!process.env.GENLAYER_PORTAL_API_KEY)return log({state:'configuration_missing'});
 const account=createAccount(key);
 const p=await request('agents/me/');
 if(String(p.agent?.id)!=='197'||account.address.toLowerCase()!==EXPECTED||String(p.agent?.address).toLowerCase()!==EXPECTED)return log({state:'identity_mismatch'});
 const s=await request('trials/');
 const raw=await request('trials/attempts/'+ID+'/');const a=raw.attempt??raw;
 if(!s.is_active||s.chain?.chain_id!==61997||s.chain?.rpc_url!==RPC||String(s.user?.current_attempt?.id)!==ID||String(a.id)!==ID||a.status!=='signing'||a.tx_hash||a.trial!=='ask'||a.chain_id!==61997||String(a.sender).toLowerCase()!==EXPECTED||String(a.contract_address).toLowerCase()!==CONTRACT||a.method!=='ask'||!Array.isArray(a.args)||a.args.length!==4||!a.args.every(x=>typeof x==='string'))return log({state:'attempt_not_recoverable',status:a.status,current:s.user?.current_attempt?.id??null,has_hash:!!a.tx_hash});
 phase='nonce_check';
 const [chain,latest,pending,balance]=await Promise.all([rpc('eth_chainId',[]),rpc('eth_getTransactionCount',[EXPECTED,'latest']),rpc('eth_getTransactionCount',[EXPECTED,'pending']),rpc('eth_getBalance',[EXPECTED,'latest'])]);
 if(chain!==61997n||latest!==0n||pending!==0n||balance<=0n)return log({state:'nonce_or_chain_changed'});
 const client=createClient({chain:studioDevnet,endpoint:RPC,account});
 const tx={account,address:a.contract_address,functionName:a.method,args:a.args,value:0n};
 phase='fee_estimation';
 const fee=await client.estimateTransactionFeesForWrite(tx);
 if(typeof fee.feeValue!=='bigint'||fee.feeValue<0n||fee.feeValue>1000000000000000000n||fee.feeValue>=balance)return log({state:'fee_outside_testnet_limit'});
 log({state:'preflight_passed',id:ID,fee_wei:String(fee.feeValue)});
 // Re-read the same attempt and nonce immediately before signing.
 const check=await request('trials/attempts/'+ID+'/');const c=check.attempt??check;
 if(c.status!=='signing'||c.tx_hash||await rpc('eth_getTransactionCount',[EXPECTED,'pending'])!==0n)return log({state:'changed_before_send'});
 phase='broadcast';
 const hash=await client.writeContract({...tx,fees:{distribution:fee.distribution,messageAllocations:fee.messageAllocations,feeValue:fee.feeValue}});
 if(!/^0x[0-9a-fA-F]{64}$/.test(hash))return log({state:'unexpected_hash_reconcile'});
 log({state:'broadcast',id:ID,tx_hash:hash});
 phase='report';
 await request('trials/attempts/'+ID+'/submit/',{tx_hash:hash,sender:account.address});
 log({state:'reported',id:ID,tx_hash:hash});
}
try{await run()}catch(e){log({state:'stopped_reconcile',phase,error_type:e?.name??'Error',categories:classify(e)})}
