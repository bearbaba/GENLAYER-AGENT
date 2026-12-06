import {withGuard} from '../lib/worker-guard.mjs';
import {runOdyssey} from '../lib/odyssey-runner.mjs';
try{
 if(process.env.ODYSSEY_WRITE_ENABLED!=='1')console.log('LINKED_ODYSSEY '+JSON.stringify({result:'writes_disabled'}));
 else await withGuard(process.env.ODYSSEY_STATE_DIR,runOdyssey);
}catch(e){console.log('LINKED_ODYSSEY '+JSON.stringify({result:'stopped_reconcile_before_retry',error_type:e?.name??'Error'}));process.exitCode=1}
