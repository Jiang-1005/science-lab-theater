(function(g){
'use strict';
// Reversible host slot owner. No navigation, rendering or model math in this module.
// Adapter methods operate only on genuine host-owned slots; lease identity cannot be reconstructed.
function create(adapters){
 const entries=new Map(Object.entries(adapters||{}));let active=null,opening=null,serial=0,busy=false,poisoned=false;
 const required=['snapshot','eligible','retire','activate','healthy','revoke','deactivate','restore'];
 for(const [slot,a] of entries)if(!slot||!a||required.some(k=>typeof a[k]!=='function'))throw new TypeError('invalid adapter '+slot);
 function restore(tx,reason){
  let ok=true;
  for(const step of [()=>tx.a.revoke(reason,tx.lease),()=>tx.a.deactivate(tx.context,tx.lease),()=>tx.a.restore(tx.snapshot,tx.lease)]){
   try{if(step()===false)ok=false;}catch(_){ok=false;}
  }
  if(!ok)poisoned=true;return ok;
 }
 function detach(reason){
  if(!active)return true;
  const tx=active;active=null;++serial;return restore(tx,reason);
 }
 function open(slot,context){
  const a=entries.get(slot);
  if(busy||active||opening||poisoned||!a)return null;
  busy=true;let tx=null,started=false;const epoch=++serial;
  try{
   if(!a.eligible(context))return null;
   const snapshot=a.snapshot(context);
   if(snapshot==null)return null;
   tx={slot,a,context,snapshot,epoch};
   tx.ticket=Object.freeze({slot,epoch});
   // isCurrent is identity+phase only: no recursion through adapter.healthy or public current.
   tx.lease=Object.freeze({slot,epoch,isCurrent:()=>!poisoned&&(opening===tx||active===tx)});
   started=true;
   if(a.retire(context)===false)throw Error('retire denied');
   opening=tx;
   if(a.activate(context,tx.lease)===false||!a.healthy(context,tx.lease))throw Error('unhealthy');
   active=tx;opening=null;return tx.ticket;
  }catch(_){
   opening=null;if(started&&tx)restore(tx,'activation-failed');return null;
  }finally{busy=false;}
 }
 function current(ticket){
  if(!active||busy||active.ticket!==ticket||poisoned)return false;
  try{return !!active.a.healthy(active.context,active.lease);}catch(_){return false;}
 }
 function close(ticket,reason='return'){
  if(busy||!active||active.ticket!==ticket)return false;
  busy=true;try{return detach(reason);}finally{busy=false;}
 }
 function invalidate(reason='invalid'){
  if(busy)return false;
  busy=true;try{return detach(reason);}finally{busy=false;}
 }
 return Object.freeze({open,current,close,invalidate,active:()=>active?.slot??null,blocked:()=>poisoned});
}
g.SciencePhysicalSlotOwner=Object.freeze({create});
if(typeof module==='object')module.exports={create};
})(typeof window==='object'?window:globalThis);
