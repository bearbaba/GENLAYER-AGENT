// Runs only in a secret-free public CI job, with dependencies installed.
import assert from 'node:assert/strict';
import {Sandbox,Drive} from '@vercel/sandbox';
import {handleSchedule} from '@vercel/schedules';
import {createClient,createAccount} from 'genlayer-js';
import {studioDevnet} from 'genlayer-js/chains';
assert.equal(typeof Sandbox.create,'function');
assert.equal(typeof Drive.get,'function');
assert.equal(typeof handleSchedule,'function');
assert.equal(studioDevnet.id,61997);
assert.equal(typeof createClient,'function');
assert.equal(typeof createAccount,'function');
let called=false;
const handler=handleSchedule(async()=>{called=true});
const response=await handler(new Request('https://invalid.example/',{method:'POST'}));
assert.equal(response.status,400);
assert.equal(called,false);
console.log('SDK surface and invalid schedule rejection verified; no provider calls');

// The REST record uses id, but the SDK's public Drive accessor is driveId.
const drive=new Drive({drive:{id:'drive_fixture',name:'fixture',projectId:'prj_fixture',region:'iad1',maxSizeBytes:1073741824},projectId:'prj_fixture'});
assert.equal(drive.driveId,'drive_fixture');
assert.equal(drive.projectId,'prj_fixture');
assert.equal(drive.name,'fixture');
assert.equal(drive.region,'iad1');
