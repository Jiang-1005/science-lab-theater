(function(g){
 'use strict';
 function create(core){
  if(!core||typeof core.create!=='function'||typeof core.dispatch!=='function'||typeof core.model!=='function')
    throw new TypeError('Original SampleFreshnessCore is required.');
  let solution,frozen;
  function publish(next){
   if(!core.model(next))throw new Error('The original sensor sample model rejected this receipt state.');
   solution=next;
   // Probe the original pure model on a detached state. Its candidate
   // receipt is never published; only the reason of the shared retry limit.
   const receivedId=next.received[0];
   const retry=receivedId===undefined?null:core.dispatch(next,{type:'resend',id:receivedId});
   const resendBlockedReason=retry?.code==='history-limit'?retry.message:null;
   frozen=Object.freeze({solution,clock:solution.clock,samples:solution.samples,pending:solution.pending,resendBlockedReason,
    received:solution.received,latest:solution.latest,lastArrived:solution.lastArrived,maxReading:solution.maxReading,
    lastReceipt:solution.lastReceipt,deliveries:solution.deliveries});
   return frozen;
  }
  function prepare(next){
   const q=core.dispatch(next,{type:'prepare'});
   if(!q.ok)throw new Error('Original local sample preparation failed.');
   return q.state;
  }
  publish(prepare(core.create())); // Same prepared opening as original lab.
  function dispatch(type,id){
   if(type==='reset')return publish(prepare(core.create()));
   if(type==='prepare'){
    const next=prepare(solution);
    return next===solution?frozen:publish(next);
   }
   if(type==='press')type=solution.received.includes(id)?'resend':'deliver';
   if(type!=='deliver'&&type!=='resend')return frozen;
   const q=core.dispatch(solution,{type,id});
   return q.ok?publish(q.state):frozen;
  }
  return Object.freeze({getState:()=>frozen,dispatch});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveSensorSession=api;
})(globalThis);
