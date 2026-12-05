import {readStatus,BASE} from '../lib/odyssey-status.mjs';
const key=process.env.GENLAYER_PORTAL_API_KEY;
try{
 const status=await readStatus(key);
 const r=await fetch(BASE+'trials/attempts/271/',{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});
 if(!r.ok)throw Error('Attempt unavailable');
 const j=await r.json(),a=j.attempt??j;
 const expected='0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c';
 console.log(JSON.stringify({...status,attempt271:{idMatches:String(a.id)==='271',hashMatches:String(a.tx_hash).toLowerCase()===expected,status:['submitted','decided','failed','undetermined'].includes(a.status)?a.status:'unknown',stage:['PENDING','ACCEPTED','FINALIZED'].includes(a.stage)?a.stage:null}}));
}catch{console.error('Reconciliation unavailable; no transaction sent');process.exitCode=1}
