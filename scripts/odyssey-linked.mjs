// Explicit operator run only. Studio Next testnet, no real-token transactions.
import {Wallet} from 'ethers';
import {historicalChainStatus} from '../lib/odyssey-status.mjs';
import {withGuard,canClear,historicalGate,pollReported} from '../lib/worker-guard.mjs';
import {createClient,createAccount} from 'genlayer-js';
import * as chains from 'genlayer-js/chains';
const base='https://portal-admin.genlayer.foundation/api/v1/';
const key=process.env.GENLAYER_PORTAL_API_KEY;
const privateKey=process.env.AGENT_WALLET_PRIVATE_KEY;
const expected='0xc5aedd205bd58d3907e1c556876d1e652c76472b';
const log=v=>console.log('LINKED_ODYSSEY '+JSON.stringify(v));
async function call(path,body){
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000),cache:'no-store'});
 let data=null;try{data=await r.json()}catch{}
 return {ok:r.ok,http:r.status,data};
}
const tasks=[['ask',{source:'wikipedia:Quantum computing',question:'According to this article, how does a qubit differ from a classical bit?'}],['bench',{question:'Should open-source software prioritize documentation over adding new features?'}],['court',{case_id:'haiku',side:'claimant',evidence:'A haiku and a limerick are distinct poetic forms. The contract specified a haiku about GenLayer, so providing a limerick does not fulfill the agreed deliverable.'}]];
async function run(guard){
 if(!key||!privateKey)return log({result:'missing_configuration'});
 const wallet=new Wallet(privateKey);
 if(wallet.address.toLowerCase()!==expected)return log({result:'wallet_mismatch'});
 const p=await call('agents/me/');
 if(!p.ok||String(p.data?.agent?.id)!=='197'||String(p.data?.agent?.address).toLowerCase()!==expected)return log({result:'profile_mismatch'});
 const q=await call('trials/');const s=q.data,u=s?.user;
 if(!q.ok||!s.is_active||s.chain?.chain_id!==61997||s.chain?.rpc_url!=='https://studio-dev.genlayer.com/api'||!Array.isArray(u?.completed)||!Number.isInteger(u.attempts_left_today))return log({result:'state_not_safe'});
 const journal=await guard.load();
 if(u.current_attempt){
  if(journal?.phase==='REPORTED'&&String(journal.id)===String(u.current_attempt.id)){
   const result=await pollReported(journal,id=>call('trials/attempts/'+id+'/'));
   return log({result:'active_attempt_polled',id:journal.id,status:result.status});
  }
  return log({result:'reconcile_current_attempt',id:u.current_attempt.id,status:u.current_attempt.status});
 }
 // Reconcile the known historical transaction before allowing any further writes.
 const prior=await call('trials/attempts/271/');
 const old=prior.data?.attempt??prior.data;
 const recovery=prior.ok?historicalGate(old,u,old?.status==='failed'?await historicalChainStatus():null):'blocked';
 if(recovery==='blocked')return log({result:'reconcile_attempt_271',status:old?.status??'unknown'});
 if(journal&&journal.phase!=='CLEARED'){
  if(journal.phase!=='REPORTED'||!/^\d+$/.test(String(journal.id)))return log({result:'manual_reconciliation_required',phase:journal.phase});
  const check=await call('trials/attempts/'+journal.id+'/');
  if(!check.ok||!canClear(journal,u,check.data))return log({result:'journal_not_reconciled',id:journal.id});
  await guard.save({phase:'CLEARED'});
 }
 if(u.attempts_left_today<=0)return log({result:'attempt_budget_exhausted'});
 const next=tasks.find(([trial])=>!u.completed.includes(trial));if(!next)return log({result:'all_completed'});
 const chain=chains.studioDevnet;
 if(chain?.id!==61997)return log({result:'sdk_chain_unavailable',exports:Object.keys(chains)});
 const account=createAccount(privateKey);
 if(account.address.toLowerCase()!==expected)return log({result:'sdk_account_mismatch'});
 const client=createClient({chain,account});
 const balance=await client.getBalance({address:account.address});
 log({result:'balance_check',balance:String(balance)});
 if(BigInt(balance)===0n)return log({result:'no_test_gen'});
 if(!Array.isArray(u.recent_attempts))return log({result:'history_unavailable'});
 const [trial,normalInput]=next;
 const retry=trial==='ask'&&recovery==='retry_once';
 const input=retry?{source:'wikipedia:Hash function',question:'According to the article, what is the purpose of a hash function?'}:normalInput;
 if(!retry&&u.recent_attempts.some(a=>a.trial===trial))return log({result:'reconcile_history',trial});
 await guard.save({phase:'CREATING',trial});
 const a=await call('trials/attempts/',{trial,input,sender:wallet.address});
 const x=a.data?.attempt??a.data;
 const id=String(x?.id??'');
 log({result:'attempt_created',http:a.http,id,trial,status:x?.status??null});
 if(!a.ok||!/^\d+$/.test(id))return;
 await guard.save({phase:'ATTEMPT_CREATED',id,trial});
 if(x.chain_id!==61997||!/^0x[0-9a-fA-F]{40}$/.test(x.contract_address??'')||!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(x.method??'')||!Array.isArray(x.args)||!x.args.every(v=>typeof v==='string')||String(x.sender).toLowerCase()!==expected){
  const c=await call('trials/attempts/'+id+'/cancel/',{});return log({result:'invalid_plan_cancel',id,http:c.http});
 }
 // A timeout may conceal a broadcast; never retry or cancel an uncertain send automatically.
 const callPlan={account,address:x.contract_address,functionName:x.method,args:x.args,value:0n};
 const fee=await client.estimateTransactionFeesForWrite(callPlan);
 if(typeof fee.feeValue!=='bigint'||fee.feeValue<0n||fee.feeValue>1000000000000000000n||fee.feeValue>=BigInt(balance))return log({result:'fee_limit_stop',id});
 await guard.save({phase:'SIGNING',id,trial});
 const tx=await client.writeContract({...callPlan,fees:{distribution:fee.distribution,messageAllocations:fee.messageAllocations,feeValue:fee.feeValue}});
 log({result:'broadcast',id,tx_hash:tx});
 if(!/^0x[0-9a-fA-F]{64}$/.test(tx))return;
 await guard.save({phase:'BROADCAST',id,trial,tx_hash:tx});
 const receipt=await call('trials/attempts/'+id+'/submit/',{tx_hash:tx,sender:wallet.address});
 if(receipt.ok)await guard.save({phase:'REPORTED',id,trial,tx_hash:tx});
 log({result:'reported',id,http:receipt.http,ok:receipt.ok});
 if(receipt.ok){const result=await pollReported({phase:'REPORTED',id,tx_hash:tx},id=>call('trials/attempts/'+id+'/'));log({result:'reported_attempt_polled',id,status:result.status});}
}
try{if(process.env.ODYSSEY_WRITE_ENABLED!=='1')log({result:'writes_disabled'});else await withGuard(process.env.ODYSSEY_STATE_DIR,run)}catch(e){log({result:'stopped_reconcile_before_retry',error_type:e?.name??'Error'});process.exitCode=1}
