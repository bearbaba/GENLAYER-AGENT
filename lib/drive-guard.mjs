import {randomUUID} from 'node:crypto';
export const DRIVE_MARKER='GENLAYER-ODYSSEY-JOURNAL/1:197:61997';
export const DRIVE_ROOT='/odyssey-state/agent197';
export const DRIVE_PROGRAM=String.raw`
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const [root,op,owner,payload]=process.argv.slice(1);
const expected='GENLAYER-ODYSSEY-JOURNAL/1:197:61997';
const phases=['CREATING','ATTEMPT_CREATED','SIGNING','BROADCAST','REPORTED','CLEARED'];
function check(x){
 if(!x||x.version!==1||!phases.includes(x.phase)||Object.keys(x).some(k=>!['version','phase','trial','id','tx_hash','updatedAt'].includes(k)))throw Error('Invalid state');
 if(x.phase!=='CLEARED'&&!['ask','bench','court'].includes(x.trial))throw Error('Invalid trial');
 if(!['CLEARED','CREATING'].includes(x.phase)&&!/^\d+$/.test(String(x.id??'')))throw Error('Invalid id');
 if(['BROADCAST','REPORTED'].includes(x.phase)&&!/^0x[0-9a-fA-F]{64}$/.test(x.tx_hash??''))throw Error('Invalid hash');
 return x;
}
function file(name){const p=path.join(root,name);if(!fs.lstatSync(p).isFile())throw Error('Unsafe file');return p}
function syncDir(p){const fd=fs.openSync(p,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function writeExclusive(p,value){const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,value);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
if(!path.isAbsolute(root)||!/^[0-9a-f-]{36}$/.test(owner??''))throw Error('Invalid guard request');
const meta=fs.lstatSync(root);
if(!meta.isDirectory()||(meta.mode&0o077)!==0)throw Error('Private state directory required');
if(fs.readFileSync(file('marker'),'utf8').trim()!==expected)throw Error('Uninitialized or wrong Drive');
const journal=file('odyssey.json'),lock=path.join(root,'odyssey.lock'),ownerFile=path.join(lock,'owner');
const read=()=>check(JSON.parse(fs.readFileSync(file('odyssey.json'),'utf8')));
if(op==='acquire'){
 fs.mkdirSync(lock,{mode:0o700});syncDir(root);
 writeExclusive(ownerFile,owner);syncDir(lock);read();
}else{
 if(!fs.lstatSync(lock).isDirectory()||!fs.lstatSync(ownerFile).isFile()||fs.readFileSync(ownerFile,'utf8')!==owner)throw Error('Lock owner mismatch');
 if(op==='load'){console.log(JSON.stringify({ok:true,state:read()}));process.exit(0)}
 else if(op==='save'){
  const next=check({...JSON.parse(payload),version:1,updatedAt:new Date().toISOString()});
  const current=read();
  const transitions={CLEARED:['CREATING'],CREATING:['ATTEMPT_CREATED'],ATTEMPT_CREATED:['SIGNING'],SIGNING:['BROADCAST'],BROADCAST:['REPORTED'],REPORTED:['CLEARED']};
  if(!transitions[current.phase]?.includes(next.phase))throw Error('Invalid journal transition');
  if(!['CLEARED','CREATING'].includes(current.phase)&&next.phase!=='CLEARED'&&(String(current.id)!==String(next.id)||current.trial!==next.trial))throw Error('Attempt identity changed');
  if(current.phase==='BROADCAST'&&current.tx_hash!==next.tx_hash)throw Error('Broadcast hash changed');
  const tmp=path.join(root,'.journal-'+randomUUID());
  writeExclusive(tmp,JSON.stringify(next)+'\n');fs.renameSync(tmp,journal);syncDir(root);
 }else if(op==='release'){fs.unlinkSync(ownerFile);fs.rmdirSync(lock);syncDir(root)}
 else throw Error('Unknown operation');
}
console.log(JSON.stringify({ok:true}));
`;
export async function withDriveGuard(sandbox,work,{root=DRIVE_ROOT}={}){
 const owner=randomUUID();let uncertain=false;
 async function invoke(op,state){
  try{
   const command=await sandbox.runCommand('node',['-e',DRIVE_PROGRAM,root,op,owner,...(state===undefined?[]:[JSON.stringify(state)])]);
   if(command.exitCode!==0)throw Error('Drive operation rejected');
   const output=await command.stdout();
   if(typeof output!=='string'||output.length>4096)throw Error('Invalid guard response');
   const data=JSON.parse(output);
   if(data?.ok!==true)throw Error('Guard did not acknowledge operation');
   return data;
  }catch{uncertain=true;throw Error('Drive journal operation not confirmed')}
 }
 await invoke('acquire');
 try{return await work({load:async()=>(await invoke('load')).state,save:async state=>{await invoke('save',state)}})}
 finally{if(!uncertain)await invoke('release')}
}
