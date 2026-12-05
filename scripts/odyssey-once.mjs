// One-shot operator initiated runner. Never invoke from a public HTTP route.
const base='https://portal-admin.genlayer.foundation/api/v1/';
const key=process.env.GENLAYER_PORTAL_API_KEY;
const log=(label,v)=>console.log(label+' '+JSON.stringify(v));
const stops=[
 ['ask',{source:'wikipedia:Quantum computing',question:'According to this page, what is a qubit and how does it differ from a classical bit?'}],
 ['bench',{question:'Should open-source software projects prioritize clear documentation over adding new features?'}],
 ['court',{case_id:'haiku',side:'claimant',evidence:'The agreed deliverable was a haiku about GenLayer. A limerick is a different poetic form, typically five lines with a distinct rhyme pattern. It does not satisfy the agreed format, regardless of its literary quality. The claimant paid for the specified deliverable, not a substitute.'}]
];
async function call(path,body){
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000),cache:'no-store'});
 let d;try{d=await r.json()}catch{d=null}
 return {http:r.status,ok:r.ok,d};
}
const safeId=v=>typeof v==='number'||(typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v))?String(v):null;
async function run(){
 if(!key)return log('ODYSSEY_RUN',{result:'missing_key'});
 const p=await call('agents/me/');
 if(!p.ok||String(p.d?.agent?.id)!=='197')return log('ODYSSEY_RUN',{result:'wrong_profile_or_auth',http:p.http});
 const s=await call('trials/');
 const u=s.d?.user;
 if(!s.ok||!s.d?.is_active||!Array.isArray(u?.completed)||!Number.isInteger(u?.attempts_left_today)||u.attempts_left_today<=0||!('current_attempt' in u)||!Array.isArray(u.recent_attempts))return log('ODYSSEY_RUN',{result:'state_not_safe',http:s.http});
 if(u.current_attempt)return log('ODYSSEY_RUN',{result:'current_attempt_exists',id:safeId(u.current_attempt.id),status:u.current_attempt.status});
 // Do not start another attempt on an ambiguous or previously attempted stop.
 const completed=new Set(u.completed);
 const next=stops.find(([name])=>!completed.has(name));
 if(!next)return log('ODYSSEY_RUN',{result:'all_completed'});
 if(u.recent_attempts.some(a=>!a||typeof a.trial!=='string'||a.trial===next[0]))return log('ODYSSEY_RUN',{result:'reconcile_recent_attempts',trial:next[0]});
 const [trial,input]=next;
 const a=await call('trials/attempts/',{trial,input});
 const data=a.d?.attempt??a.d;
 const id=safeId(data?.id??data?.attempt_id);
 log('ODYSSEY_SUBMIT',{http:a.http,trial,id,status:data?.status??null,fields:Object.keys(data??{}),error_code:a.ok?null:safeId(data?.code??data?.error)});
 if(!a.ok||!id)return;
 for(let i=0;i<3;i++){
  await new Promise(r=>setTimeout(r,15000));
  const v=await call('trials/attempts/'+encodeURIComponent(id)+'/');
  const x=v.d?.attempt??v.d;
  log('ODYSSEY_ATTEMPT',{http:v.http,id,status:x?.status??null,credited_glp:x?.credited_glp??null,pending_glp:x?.pending_glp??null,receipt_id:safeId(x?.receipt_id),fields:Object.keys(x??{})});
  if(!v.ok||!['signing','submitted'].includes(x?.status))break;
 }
}
try{await run()}catch{log('ODYSSEY_RUN',{result:'uncertain_outcome_check_state_before_retry'})}
