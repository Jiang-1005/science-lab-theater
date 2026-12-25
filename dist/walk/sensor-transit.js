(function(g){
 'use strict';
 function create(session,{isSeated}={}){
  if(!session||typeof session.getState!=='function'||typeof session.dispatch!=='function'||typeof isSeated!=='function')
   throw new TypeError('The original local sensor session and a physical-seat check are required.');
  const ids=new Set(['A','B','C']);
  let job=null,gen=0;
  function getState(){
   const data=session.getState();
   return Object.freeze({busy:!!job,active:job?.ticket??null,progress:job?.progress??0,data,receipt:data.lastReceipt});
  }
  function request(id){
   if(job||!ids.has(id))return null;
   const state=session.getState();
   const duplicate=state.received?.includes(id)===true;
   if(duplicate?state.resendBlockedReason:!state.pending?.includes(id))return null;
   const ticket=Object.freeze({id,duplicate,generation:++gen});
   job={ticket,base:state,progress:0};return ticket;
  }
  function move(ticket,progress){
   if(!job||job.ticket!==ticket||session.getState()!==job.base||!Number.isFinite(progress)||
    progress<job.progress||progress>1)return false;
   job.progress=progress;return true;
  }
  function arrive(ticket){
   if(!job||job.ticket!==ticket||job.progress!==1||job.checking||session.getState()!==job.base)return false;
   const settled=job;settled.checking=true;
   let seated=false;
   try{seated=isSeated(ticket)===true;}finally{settled.checking=false;}
   if(!seated)return false;
   // Retire the ticket before reaching the solver. A repeated completion,
   // delayed frame or reused sample id cannot invoke this receipt twice.
   if(job!==settled||session.getState()!==settled.base)return false;
   job=null;
   const result=session.dispatch('press',ticket.id);
   return result!==settled.base&&result.lastReceipt?.id===ticket.id;
  }
  function cancel(){
   if(!job)return false;
   job=null;return true;
  }
  return Object.freeze({getState,request,move,arrive,cancel});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSensorTransit=api;
})(globalThis);
