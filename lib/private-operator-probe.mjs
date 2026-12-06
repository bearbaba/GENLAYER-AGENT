import {Wallet} from 'ethers';
import {createClient,createAccount} from 'genlayer-js';
import {studioDevnet} from 'genlayer-js/chains';
import {BASE,historicalChainStatus} from './odyssey-status.mjs';
import {classifyOperator} from './operator-readiness.mjs';
const expected='0xc5aedd205bd58d3907e1c556876d1e652c76472b';
export async function probeOperator(guard){
 const key=process.env.GENLAYER_PORTAL_API_KEY,pk=process.env.AGENT_WALLET_PRIVATE_KEY;
 if(!key||!pk)return 'OPERATOR_CREDENTIALS_NOT_AVAILABLE';
 const wallet=new Wallet(pk),account=createAccount(pk),chain=studioDevnet;
 if(wallet.address.toLowerCase()!==expected||account.address.toLowerCase()!==expected||chain.id!==61997)return 'IDENTITY_OR_CHAIN_MISMATCH';
 async function get(path){
  const r=await fetch(BASE+path,{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});
  if(!r.ok)throw Error('Portal unavailable');
  return r.json();
 }
 const journal=await guard.load();
 const [p,trials,old]=await Promise.all([get('agents/me/'),get('trials/'),get('trials/attempts/271/')]);
 const profileMatches=String(p?.agent?.id)==='197'&&String(p?.agent?.address).toLowerCase()===expected;
 if(!profileMatches)return 'IDENTITY_OR_CHAIN_MISMATCH';
 const prior=old?.attempt??old;
 const chainStatus=prior?.status==='failed'?await historicalChainStatus():null;
 let journalAttempt=null;
 if(journal?.phase==='REPORTED'&&/^\d+$/.test(String(journal.id)))journalAttempt=await get('trials/attempts/'+journal.id+'/');
 let balance=null;
 try{balance=BigInt(await createClient({chain,account}).getBalance({address:account.address}))}catch{}
 return classifyOperator({profileMatches,walletMatches:true,sdkMatches:true,trials,prior,chainStatus,journal,journalAttempt,balance});
}
