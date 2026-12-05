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
