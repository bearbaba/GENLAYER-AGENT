// Prototype only: kept OUTSIDE api/ until the private schedule trigger is reviewed.
import {handleSchedule} from '@vercel/schedules';
import {Sandbox,Drive} from '@vercel/sandbox';
import {withDriveGuard} from '../lib/drive-guard.mjs';
import {runOdyssey} from '../lib/odyssey-runner.mjs';
const log=result=>console.log(JSON.stringify({privateOperator:result}));
export const POST=handleSchedule(async metadata=>{
 if(metadata.name!=='odyssey-operator'||metadata.namespace!=='default'||metadata.source!=='static')throw Error('Unexpected schedule');
 if(process.env.VERCEL_ENV!=='production'||process.env.ODYSSEY_PRIVATE_SCHEDULE_ENABLED!=='1'||process.env.ODYSSEY_WRITE_ENABLED!=='1'){log('DISABLED');return}
 // Existing production credentials are consumed only by the trusted function.
 // Never pass keys or OIDC tokens into the sandbox. The sandbox is a filesystem adapter only.
 if(!process.env.GENLAYER_PORTAL_API_KEY||!process.env.AGENT_WALLET_PRIVATE_KEY){log('CREDENTIALS_UNAVAILABLE');return}
 const driveName=process.env.ODYSSEY_DRIVE_NAME,driveId=process.env.ODYSSEY_DRIVE_ID;
 if(driveName!=='genlayer-agent-197-journal'||!driveId){log('DRIVE_NOT_APPROVED');return}
 let sandbox;
 try{
  const drive=await Drive.get({name:driveName});
  if(drive.driveId!==driveId){log('DRIVE_ID_MISMATCH');return}
  sandbox=await Sandbox.create({persistent:false,resources:{vcpus:1},timeout:275000,region:'iad1',ports:[],networkPolicy:'deny-all',mounts:{'/odyssey-state':drive}});
  await withDriveGuard(sandbox,runOdyssey);
 }catch{log('STOPPED_RECONCILE_BEFORE_RETRY');throw Error('Private operator stopped')}
 finally{if(sandbox)try{await sandbox.stop()}catch{log('SANDBOX_STOP_UNCONFIRMED')}}
});
