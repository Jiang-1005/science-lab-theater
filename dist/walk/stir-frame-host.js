/* Native stirring frame handshake. Walk owns the clock source, draw and visibility. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirFrameHost=api;
})(globalThis,function(){
 'use strict';
 const F=Object.freeze;
 const validDraw=r=>!!r&&r.q?.ok===true&&r.frame?.ok===true&&
  !!r.frame.a&&!!r.frame.b&&Number.isFinite(r.frame.t)&&Object.hasOwn(r,'sourceTime')&&Object.isFrozen(r);
 function create({session,apply,onPresent,onWithdraw}={}){
  if(!['getState','getRenderState','previewTick','commitTick','discardTick','dispatch']
      .every(k=>typeof session?.[k]==='function')||typeof apply!=='function')return null;
  let enabled=false,dead=false,working=false,epoch=0,highWater=-1,baseline=null;
  let pending=null,presented=null,shown=false;
  function read(){
   const state=session.getState(),render=session.getRenderState();
   return validDraw(render)&&state&&Object.isFrozen(state)&&typeof state.running==='boolean'&&
    state.t===render.frame.t?{state,render}:null;
  }
  const same=(a,b)=>!!a&&!!b&&a.render===b.render&&a.state===b.state;
  function discard(preview){if(preview)try{session.discardTick(preview);}catch(_){}}
  function withdraw(reason,force=false){
   presented=null;
   if(!shown&&!force)return;
   shown=false;try{onWithdraw?.(reason);}catch(_){}
  }
  function clear(){
   const old=pending;pending=null;baseline=null;presented=null;
   discard(old?.preview);
  }
  function suspend(reason='suspend'){
   const changed=enabled||!!pending||shown;
   enabled=false;
   if(changed)epoch++;
   clear();
   // Discard before pause. Pause neither samples undelivered wall time nor
   // toggles a stopped run back on.
   if(!dead)try{if(session.getState()?.running===true)session.dispatch('pause');}catch(_){}
   withdraw(reason,changed);return changed;
  }
  function resume(){
   if(dead||working||enabled)return false;
   enabled=true;baseline=null;epoch++;return true;
  }
  function rebase(){
   if(!enabled||dead||working)return false;
   epoch++;clear();withdraw('action');return true;
  }
  function prepare(nowMs){
   // A Walk RAF stamp must be shared by normal and near branches. Do not
   // reset the high-water mark on a visibility or route change.
   if(!enabled||dead||working||!Number.isFinite(nowMs)||nowMs<0||nowMs<=highWater)return null;
   highWater=nowMs;working=true;
   const life=epoch;let preview=null,handed=false;
   try{
    if(pending){clear();withdraw('abandoned-draw');}
    if(!enabled||epoch!==life)return null;
    const before=read();
    if(!before)throw new Error('No committed stirring frame.');
    const delta=baseline?.render===before.render&&baseline.running&&before.state.running?nowMs-baseline.timeMs:0;
    if(delta>0)preview=session.previewTick(delta);
    if(!same(before,read())||preview!==null&&(!validDraw(preview)||
       preview.q!==before.render.q||preview.frame.t<=before.render.frame.t))
     throw new Error('Stirring preview is not a transaction.');
    const render=preview||before.render;
    const ticket=F({timeMs:nowMs});
    presented=null;pending={ticket,before,render,preview};handed=true;
    // This installs BOTH cups from one exact original frame. It is not
    // evidence that the Walk renderer actually drew a visible result.
    if(apply(render)!==true)throw new Error('Stirring apparatus did not apply the complete frame.');
    if(!enabled||epoch!==life)return null;
    if(!same(before,read())){clear();withdraw('changed-before-draw');return null;}
    return ticket;
   }catch(_){
    if(!handed)discard(preview);
    if(epoch===life)suspend('frame-unavailable');
    return null;
   }finally{working=false;}
  }
  function present(ticket,drawn){
   if(!enabled||dead||working||!pending||ticket!==pending.ticket)return false;
   working=true;
   const life=epoch,p=pending;
   try{
    if(drawn!==true){suspend('draw-not-confirmed');return false;}
    if(!same(p.before,read())){clear();withdraw('changed-before-commit');return false;}
    const result=p.preview?session.commitTick(p.preview):p.before.state;
    if(!enabled||epoch!==life)return false;
    const after=read();
    if(!after||after.render!==p.render||after.state!==result)
     throw new Error('Uncommitted stirring draw.');
    pending=null;baseline={timeMs:ticket.timeMs,render:p.render,running:after.state.running};
    const record=F({timeMs:ticket.timeMs,render:p.render,state:after.state});
    presented=record;shown=true;
    onPresent?.(record);
    return enabled&&epoch===life&&presented===record;
   }catch(_){
    if(epoch===life)suspend('presentation-unavailable');
    return false;
   }finally{working=false;}
  }
  function getPresented(){
   try{return enabled&&same(presented,read())?presented:null;}catch(_){return null;}
  }
  function dispose(){
   if(dead)return false;
   suspend('dispose');dead=true;return true;
  }
  return F({resume,suspend,rebase,prepare,present,getPresented,dispose});
 }
 return F({create});
});
