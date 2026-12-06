// Read-only operator verification. No signature, attempt creation, funding, or transaction reporting.
import {Wallet} from 'ethers';
import {createClient,createAccount} from 'genlayer-js';
import * as chains from 'genlayer-js/chains';
import {withGuard} from '../lib/worker-guard.mjs';
import {BASE,historicalChainStatus} from '../lib/odyssey-status.mjs';
import {classifyOperator} from '../lib/operator-readiness.mjs';
const report=result=>{console.log(JSON.stringify({result}));if(!['READY_FOR_ONE_GUARDED_INVOCATION','POLL_EXISTING_ONLY','ALL_STOPS_DECIDED_CHECK_RECEIPT'].includes(result))process.exitCode=1;};
const expected='0xc5aedd205bd58d3907e1c556876d1e652c76472b';
async function run(){
 const key=process.env.GENLAYER_PORTAL_API_KEY,pk=process.env.AGENT_WALLET_PRIVATE_KEY;
 if(!key||!pk)return report('OPERATOR_CREDENTIALS_NOT_AVAILABLE');
 const wallet=new Wallet(pk),account=createAccount(pk),chain=chains.studioDevnet;
 const walletMatches=wallet.address.toLowerCase()===expected&&account.address.toLowerCase()===expected;
 if(!walletMatches||chain?.id!==61997)return report('IDENTITY_OR_CHAIN_MISMATCH');
 async function get(path){
  const r=await fetch(BASE+path,{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});
  if(!r.ok)throw Error('Portal unavailable');
  return r.json();
 }
 await withGuard(process.env.ODYSSEY_STATE_DIR,async guard=>{
  const journal=await guard.load();
  const [p,trials,old]=await Promise.all([get('agents/me/'),get('trials/'),get('trials/attempts/271/')]);
  const profileMatches=String(p?.agent?.id)==='197'&&String(p?.agent?.address).toLowerCase()===expected;
  if(!profileMatches)return report('IDENTITY_OR_CHAIN_MISMATCH');
  const prior=old?.attempt??old;
  const chainStatus=prior?.status==='failed'?await historicalChainStatus():null;
  let journalAttempt=null;
  if(journal?.phase==='REPORTED'&&/^\d+$/.test(String(journal.id)))journalAttempt=await get('trials/attempts/'+journal.id+'/');
  let balance=null;
  try{balance=BigInt(await createClient({chain,account}).getBalance({address:account.address}))}catch{}
  report(classifyOperator({profileMatches,walletMatches,sdkMatches:true,trials,prior,chainStatus,journal,journalAttempt,balance}));
 });
}
try{await run()}catch{report('OPERATOR_PREFLIGHT_UNAVAILABLE')}
