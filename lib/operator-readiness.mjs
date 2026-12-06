import {historicalGate,canClear} from './worker-guard.mjs';
export function classifyOperator({profileMatches,walletMatches,sdkMatches,trials,prior,chainStatus,journal,journalAttempt,balance}){
 if(!profileMatches||!walletMatches||!sdkMatches)return 'IDENTITY_OR_CHAIN_MISMATCH';
 const u=trials?.user;
 if(!trials?.is_active||trials?.chain?.chain_id!==61997||trials?.chain?.rpc_url!=='https://studio-dev.genlayer.com/api'||!Array.isArray(u?.completed)||!Array.isArray(u?.recent_attempts)||!Number.isInteger(u?.attempts_left_today))return 'PORTAL_STATE_UNAVAILABLE';
 if(u.current_attempt)return journal?.phase==='REPORTED'&&String(journal.id)===String(u.current_attempt.id)?'POLL_EXISTING_ONLY':'RECONCILE_EXISTING_ONLY';
 if(historicalGate(prior,u,chainStatus)==='blocked')return 'HISTORICAL_GATE_BLOCKED';
 if(journal&&journal.phase!=='CLEARED'&&!canClear(journal,u,journalAttempt))return 'JOURNAL_RECONCILIATION_REQUIRED';
 const next=['ask','bench','court'].find(x=>!u.completed.includes(x));
 if(!next)return 'ALL_STOPS_DECIDED_CHECK_RECEIPT';
 if(u.attempts_left_today<=0)return 'DAILY_LIMIT';
 const retry=next==='ask'&&historicalGate(prior,u,chainStatus)==='retry_once';
 if(!retry&&u.recent_attempts.some(a=>a.trial===next))return 'REVIEW_HISTORY';
 if(typeof balance!=='bigint'||balance<=0n)return 'NO_TEST_GEN_OR_BALANCE_UNAVAILABLE';
 return 'READY_FOR_ONE_GUARDED_INVOCATION';
}
