export const BASE = 'https://portal-admin.genlayer.foundation/api/v1/';
export const ATTEMPT_HASH='0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c';
export async function historicalChainStatus(fetcher=fetch){
 try{
  const r=await fetcher('https://studio-dev.genlayer.com/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'gen_getTransactionStatus',params:[{txId:ATTEMPT_HASH}]}),redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
  if(!r.ok)return null;const d=await r.json();
  return d.result?.status==='FINALIZED'&&d.result?.statusCode===7?'FINALIZED':null;
 }catch{return null}
}
export const STOPS = ['ask','bench','court'];
const states = new Set(['created','pending','signing','submitted','decided','undetermined','failed','cancelled','canceled']);
const stages = new Set(['PENDING','ACCEPTED','FINALIZED']);
export function summarize(profile,trials,attempt,historical=attempt) {
 if(String(profile?.agent?.id)!=='197' || trials?.chain?.chain_id!==61997 || !Array.isArray(trials?.user?.completed)) throw Error('Unexpected Portal schema');
 const completed=STOPS.filter(x=>trials.user.completed.includes(x));
 const a=attempt?.attempt??attempt;
 const current=trials.user.current_attempt;
 const match=current && String(a?.id)===String(current.id);
 const h=historical?.attempt??historical;
 const historicalMatches=String(h?.id)==='271';
 const reason=typeof h?.failure_reason==='string'?h.failure_reason.toLowerCase():'';
 const category=!reason?null:/timeout|timed out|expired|deadline/.test(reason)?'timeout_or_expiry':/revert|execution fail/.test(reason)?'execution_failure':/sender|wallet|address/.test(reason)?'identity_mismatch':/argument|encoding|method|calldata/.test(reason)?'call_mismatch':/not found|missing|no result/.test(reason)?'result_missing':/undetermined/.test(reason)?'undetermined':'other';
 return {available:true,checkedAt:new Date().toISOString(),chain:61997,completed,allStops:completed.length===3,taskDone:(profile.tasks??[]).some(t=>t.name==='Gen Odyssey'&&t.done===true),creditConfirmed:Array.isArray(profile.receipts)&&profile.receipts.some(r=>[r.id,r.receipt_id,r.key,r.receipt_key].includes('odyssey:complete')&&String(r.credited_glp)==='50'),attempt271:historicalMatches?{status:states.has(h.status)?h.status:'unknown',stage:stages.has(h.stage)?h.stage:null,hashMatches:String(h.tx_hash).toLowerCase()==='0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c',failureCategory:category}:null,active:current?{status:states.has(current.status)?current.status:'unknown',stage:match&&stages.has(a.stage)?a.stage:null}:null};
}
export async function readStatus(key,fetcher=fetch){
 if(!key)throw Error('Not configured');
 async function get(path){
  const r=await fetcher(BASE+path,{headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
  if(!r.ok)throw Error('Portal unavailable');return r.json();
 }
 const [p,t]=await Promise.all([get('agents/me/'),get('trials/')]);
 const id=String(t?.user?.current_attempt?.id??'');
 let h=null,a=null;
 try{h=await get('trials/attempts/271/')}catch{}
 if(id==='271')a=h;else if(/^\d+$/.test(id)){try{a=await get('trials/attempts/'+id+'/')}catch{}}
 const summary=summarize(p,t,a,h);
 if(summary.attempt271)summary.attempt271.chainStatus=await historicalChainStatus(fetcher);
 return summary;
}
