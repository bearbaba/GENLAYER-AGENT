import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {withDriveGuard,DRIVE_MARKER} from '../lib/drive-guard.mjs';
const execute=promisify(execFile);
const fake={async runCommand(cmd,args){assert.equal(cmd,'node');try{const r=await execute(process.execPath,args);return {exitCode:0,stdout:async()=>r.stdout}}catch{return {exitCode:1,stdout:async()=>''}}}};
async function fixture(work){const root=await mkdtemp(join(tmpdir(),'odyssey-drive-'));try{
 await writeFile(join(root,'marker'),DRIVE_MARKER+'\n',{mode:0o600});
 await writeFile(join(root,'odyssey.json'),JSON.stringify({version:1,phase:'CLEARED'}),{mode:0o600});
 await work(root);
}finally{await rm(root,{recursive:true,force:true})}}
test('drive journal survives new operator invocations and enforces exclusive lock',()=>fixture(async root=>{
 await withDriveGuard(fake,async g=>{
  assert.equal((await g.load()).phase,'CLEARED');
  await assert.rejects(withDriveGuard(fake,async()=>{}, {root}));
  await g.save({phase:'CREATING',trial:'ask'});
  await g.save({phase:'ATTEMPT_CREATED',trial:'ask',id:'272'});
  await g.save({phase:'SIGNING',trial:'ask',id:'272'});
 },{root});
 await withDriveGuard(fake,async g=>assert.equal((await g.load()).phase,'SIGNING'),{root});
}));
test('unconfirmed or invalid state write leaves lock and forbids another invocation',()=>fixture(async root=>{
 await assert.rejects(withDriveGuard(fake,async g=>{await g.save({phase:'SIGNING',trial:'ask',id:'272'})},{root}));
 assert.equal(JSON.parse(await readFile(join(root,'odyssey.json'),'utf8')).phase,'CLEARED');
 await assert.rejects(withDriveGuard(fake,async()=>{}, {root}));
}));
test('missing journal or wrong marker cannot silently initialize state',()=>fixture(async root=>{
 await rm(join(root,'odyssey.json'));
 await assert.rejects(withDriveGuard(fake,async()=>{}, {root}));
}));
test('known complete transition can be retained and later cleared by the guarded runner',()=>fixture(async root=>{
 const id='272',trial='ask',tx_hash='0x'+'a'.repeat(64);
 await withDriveGuard(fake,async g=>{
  await g.save({phase:'CREATING',trial});await g.save({phase:'ATTEMPT_CREATED',trial,id});await g.save({phase:'SIGNING',trial,id});
  await g.save({phase:'BROADCAST',trial,id,tx_hash});await g.save({phase:'REPORTED',trial,id,tx_hash});
 },{root});
 await withDriveGuard(fake,async g=>{assert.equal((await g.load()).tx_hash,tx_hash);await g.save({phase:'CLEARED'})},{root});
}));
