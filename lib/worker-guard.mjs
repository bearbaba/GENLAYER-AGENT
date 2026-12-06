import {mkdir,open,readFile,rename,rmdir,stat} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {randomUUID} from 'node:crypto';
export async function withGuard(dir,work){
 if(!dir||!isAbsolute(dir))throw Error('Durable absolute state directory required');
 const meta=await stat(dir);
 if(!meta.isDirectory()||(process.platform!=='win32'&&(meta.mode&0o077)!==0))throw Error('State directory must be private');
 const lock=join(dir,'odyssey.lock'), file=join(dir,'odyssey.json');
 await mkdir(lock,{mode:0o700}); // EEXIST: fail closed; never expire locks automatically.
 async function load(){
  try{const state=JSON.parse(await readFile(file,'utf8'));if(state.version!==1||!['CREATING','ATTEMPT_CREATED','SIGNING','BROADCAST','REPORTED','CLEARED'].includes(state.phase))throw Error('Invalid journal');return state}
  catch(e){if(e.code==='ENOENT')return null;throw e}
 }
 async function save(state){
  const tmp=join(dir,'.odyssey-'+randomUUID());const fd=await open(tmp,'wx',0o600);
  try{await fd.writeFile(JSON.stringify({version:1,...state,updatedAt:new Date().toISOString()})+'\n');await fd.sync()}finally{await fd.close()}
  await rename(tmp,file);
  if(process.platform!=='win32'){const d=await open(dir,'r');try{await d.sync()}finally{await d.close()}}
 }
 // On an abrupt process crash the lock stays. On a caught error the journal still blocks writes.
 try{return await work({load,save})}finally{await rmdir(lock)}
}
export function canClear(state,user,attempt){
 if(!state||state.phase==='CLEARED')return true;
 const a=attempt?.attempt??attempt;
 return state.phase==='REPORTED'&&typeof state.tx_hash==='string'&&/^0x[0-9a-f]{64}$/i.test(state.tx_hash)&&String(a?.id)===String(state.id)&&a.status==='decided'&&a.tx_hash?.toLowerCase()===state.tx_hash?.toLowerCase()&&Array.isArray(user?.completed)&&user.completed.includes(state.trial);
}

export function historicalGate(old,user,chainStatus){
 const hash='0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c';
 if(String(old?.id)!=='271'||String(old?.tx_hash).toLowerCase()!==hash||user?.current_attempt||!Array.isArray(user?.completed)||!Array.isArray(user?.recent_attempts))return 'blocked';
 if(old.status==='decided'&&user.completed.includes('ask'))return 'cleared';
 if(old.status!=='failed'||chainStatus!=='FINALIZED'||!/timeout|timed out|expired|deadline/i.test(String(old.failure_reason??'')))return 'blocked';
 if(user.completed.includes('ask'))return 'cleared';
 // A single fresh ask is allowed after the two known failed attempts only.
 const previous=user.recent_attempts.filter(a=>a.trial==='ask');
 if(!previous.some(a=>String(a.id)==='271'&&a.status==='failed'))return 'blocked';
 if(previous.some(a=>a.status!=='failed'||!(String(a.id)==='271'||(String(a.id)==='259'&&!a.tx_hash))))return 'blocked';
 return 'retry_once';
}

 // Poll a previously reported attempt without creating, signing, reporting or canceling anything.
 export async function pollReported(state,read,{wait=ms=>new Promise(r=>setTimeout(r,ms)),maxReads=8}={}){
  if(state?.phase!=='REPORTED'||!/^\d+$/.test(String(state.id))||!/^0x[0-9a-f]{64}$/i.test(state.tx_hash??'')||!Number.isInteger(maxReads)||maxReads<1||maxReads>8)return {status:'unsafe'};
  for(let n=0;n<maxReads;n++){
   await wait(15000);
   let response;
   try{response=await read(String(state.id))}catch{return {status:'unavailable'}}
   if(!response?.ok)return {status:response?.http===429?'rate_limited':'unavailable'};
   const a=response.data?.attempt??response.data;
   if(String(a?.id)!==String(state.id)||String(a?.tx_hash).toLowerCase()!==state.tx_hash.toLowerCase())return {status:'identity_mismatch'};
   if(['decided','failed','undetermined'].includes(a.status))return {status:a.status};
   if(a.status!=='submitted')return {status:'unknown'};
  }
  return {status:'pending'};
 }
