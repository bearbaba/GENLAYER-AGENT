const el=id=>document.getElementById(id);
const set=(id,value)=>{el(id).textContent=value};
async function refresh(){
 try{
  const r=await fetch('/api/status');const d=await r.json();
  if(!r.ok||!d.available||!Array.isArray(d.completed))throw Error();
  set('connection','Portal response');set('progress',d.completed.length+' / 3');el('bar').value=d.completed.length;
  for(const id of ['ask','bench','court'])set(id,d.completed.includes(id)?'Decided':'Not completed');
  set('active',d.active?[d.active.status,d.active.stage].filter(Boolean).join(' · '):'None');
  set('historical',d.attempt271?[d.attempt271.status,d.attempt271.failureCategory,d.attempt271.chainStatus].filter(Boolean).join(' · '):'Unavailable');
  set('credit',d.creditConfirmed&&d.allStops?'50 GLP receipt verified':d.taskDone?'Task marked done; receipt not verified':'Not confirmed');
  set('checked','Portal response: '+new Date(d.checkedAt).toLocaleString());
 }catch{
  set('connection','Unavailable');set('progress','— / 3');el('bar').value=0;
  for(const id of ['ask','bench','court'])set(id,'Unknown');
  set('active','Unknown');set('historical','Unknown');set('credit','Unverified');set('checked','Live status unavailable; no completion inferred.');
 }
}
refresh();setInterval(refresh,120000);
