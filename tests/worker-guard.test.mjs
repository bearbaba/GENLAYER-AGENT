import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {withGuard,canClear,historicalGate} from '../lib/worker-guard.mjs';
test('exclusive lock and persistent uncertain journal',async()=>{const d=await mkdtemp(join(tmpdir(),'odyssey-'));try{await withGuard(d,async g=>{await assert.rejects(withGuard(d,async()=>{}));await g.save({phase:'SIGNING',id:'271',trial:'ask'});});await withGuard(d,async g=>assert.equal((await g.load()).phase,'SIGNING'));}finally{await rm(d,{recursive:true,force:true})}});
test('abandoned lock is never auto-expired',async()=>{const d=await mkdtemp(join(tmpdir(),'odyssey-'));try{await mkdir(join(d,'odyssey.lock'));await assert.rejects(withGuard(d,async()=>{}));}finally{await rm(d,{recursive:true,force:true})}});
test('only exact decided report clears journal',()=>{const s={phase:'REPORTED',id:271,trial:'ask',tx_hash:('0x'+'a'.repeat(64))};const u={completed:['ask']};assert.equal(canClear(s,u,{id:271,status:'submitted',stage:'FINALIZED',tx_hash:('0x'+'a'.repeat(64))}),false);assert.equal(canClear(s,u,{id:271,status:'decided',tx_hash:('0x'+'b'.repeat(64))}),false);assert.equal(canClear(s,u,{id:271,status:'decided',tx_hash:('0x'+'a'.repeat(64))}),true);assert.equal(canClear({...s,phase:'SIGNING'},u,{id:271,status:'decided',tx_hash:('0x'+'a'.repeat(64))}),false)});

test('terminal timeout recovery requires exact hash, finality, no active or unknown history',()=>{
 const old={id:271,status:'failed',tx_hash:'0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c',failure_reason:'timeout'};
 const u={completed:[],current_attempt:null,recent_attempts:[{id:271,trial:'ask',status:'failed'},{id:259,trial:'ask',status:'failed'}]};
 assert.equal(historicalGate(old,u,'FINALIZED'),'retry_once');
 assert.equal(historicalGate(old,u,null),'blocked');
 assert.equal(historicalGate(old,{...u,current_attempt:{id:272}},'FINALIZED'),'blocked');
 assert.equal(historicalGate({...old,status:'submitted'},u,'FINALIZED'),'blocked');
 assert.equal(historicalGate({...old,tx_hash:'wrong'},u,'FINALIZED'),'blocked');
 assert.equal(historicalGate(old,{...u,recent_attempts:[...u.recent_attempts,{id:300,trial:'ask',status:'failed'}]},'FINALIZED'),'blocked');
 assert.equal(historicalGate(old,{...u,completed:['ask']},'FINALIZED'),'cleared');
});
