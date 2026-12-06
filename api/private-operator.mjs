// Deployment smoke-test only. This module contains no transaction write path.
import {handleSchedule} from '@vercel/schedules';
import {Sandbox,Drive} from '@vercel/sandbox';
import {withDriveGuard} from '../lib/drive-guard.mjs';
import {probeOperator} from '../lib/private-operator-probe.mjs';
const log=result=>console.log(JSON.stringify({privateOperatorDryRun:result}));
export const POST=handleSchedule(async metadata=>{
 if(metadata.name!=='odyssey-operator-dry-run'||metadata.namespace!=='default'||metadata.source!=='static')throw Error('Unexpected schedule');
 if(process.env.VERCEL_ENV!=='production'){log('SKIP_NON_PRODUCTION');return}
 if(process.env.ODYSSEY_DRIVE_NAME!=='genlayer-agent-197-journal'||!process.env.ODYSSEY_DRIVE_ID){log('DRIVE_NOT_APPROVED');return}
 let sandbox;
 try{
  const drive=await Drive.get({name:process.env.ODYSSEY_DRIVE_NAME});
  if(drive.driveId!==process.env.ODYSSEY_DRIVE_ID){log('DRIVE_ID_MISMATCH');return}
  sandbox=await Sandbox.create({persistent:false,resources:{vcpus:1},timeout:90000,region:'iad1',ports:[],networkPolicy:'deny-all',mounts:{'/odyssey-state':drive}});
  const result=await withDriveGuard(sandbox,probeOperator);
  log(result);
 }catch{log('PREFLIGHT_RUNTIME_UNAVAILABLE');throw Error('Private preflight stopped')}
 finally{if(sandbox)try{await sandbox.stop()}catch{log('SANDBOX_STOP_UNCONFIRMED')}}
});
