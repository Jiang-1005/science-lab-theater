/* One physical cart, two sequential observed-model trials.
 * Pure data/control handoff only: no renderer, geometry, clock, DOM or I/O.
 * The host MUST authorize an actual source receipt after its existing
 * successful presentation (or a structural restore on forced exit).
 * A calculated frame or a preview alone is never an observation. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAccelerationAB=api;})(globalThis,function(){
'use strict';
const F=Object.freeze, keys=F(['mass','force','x0','v0','duration']);
const yes=(action,details={})=>F({ok:true,action,...details});
const no=reason=>F({ok:false,reason});
const terminal=q=>q?.status==='track-end'||q?.status==='window-end';
const states=F(['ready','running','window-end','track-end']);
function create({core,evidence,authorize,sampleInterval=.05,maxFrames=600}={}){
 if(!core?.validate||!core?.sameSettings||!evidence?.model||!evidence?.read||typeof authorize!=='function'||
    !Number.isFinite(sampleInterval)||sampleInterval<=0||sampleInterval>1||!Number.isInteger(maxFrames)||maxFrames<2||maxFrames>600)return null;
 let current=null,reference=null,phase='idle',last=null,serial=0,pending=null,replay=null;
 const finite=Number.isFinite;
 function validFrame(q){
  if(!q?.ok||!Object.isFrozen(q)||!Object.isFrozen(q.params)||core.validate(q.params)?.params!==q.params||
    !states.includes(q.status)||!finite(q.time)||q.time<0||q.time>5||!finite(q.x)||q.x<0||q.x>4||!finite(q.v)||!finite(q.a))return false;
  if(q.status==='ready'&&q.time!==0||q.status==='running'&&q.time<=0)return false;
  if(q.status==='track-end'){
   const t=q.terminal;
   return !!t&&Object.isFrozen(t)&&q.time>0&&(q.x===0||q.x===4)&&t.time===q.time&&t.end===q.x&&t.approachVelocity===q.v&&['moving-contact','tangent-contact'].includes(t.kind);
  }
  return q.terminal===null;
 }
 function observation(ticket,purpose,structural=false){
  if(!ticket||typeof ticket!=='object')return null;
  let p;try{p=authorize(ticket,purpose);if(!p||!validFrame(p.frame))return null;}catch(_){return null;}
  // Trust the host's proof, not any values present on the proposed ticket.
  if(p.ticket!==ticket||p.measurement!==false||
     (structural?p.structural!==true:p.structural===true||!Number.isSafeInteger(p.seq)||p.seq<0))return null;
  return F({frame:p.frame,seq:p.seq,structural});
 }
 function acceptedRaw(raw,params){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||!keys.every(k=>Object.hasOwn(raw,k)))return null;
  const values={};for(const k of keys){if(!['number','string'].includes(typeof raw[k]))return null;values[k]=String(raw[k]).trim();}
  const v=core.validate(values);return v?.ok&&core.sameSettings(v.params,params)?F(values):null;
 }
 function sameValue(a,b){
  if(a===b)return true;
  if(!a||!b||!core.sameSettings(a.params,b.params)||!['time','x','v','a','status'].every(k=>a[k]===b[k]))return false;
  if(!a.terminal&&!b.terminal)return true;
  return !!a.terminal&&!!b.terminal&&['time','end','approachVelocity','kind'].every(k=>a.terminal[k]===b.terminal[k]);
 }
 function record(id,raw,params,frames,submissions){
  return F({ok:true,id,raw,params,frames:F(frames),submissions:F(submissions),terminal:frames.at(-1)?.terminal??null});
 }
 const immutableObservation=(o)=>F({frame:o.frame,seq:o.seq});
 function put(o,force){
  // o has already been authorized. A forced sample is an already-presented
  // frame (pause/suspend/end), not a generated interpolant or a new receipt.
  const q=o.frame,prev=current.frames.at(-1),seq=current.submissions.at(-1);
  const atSame=q.time===prev.time;
  if(atSame){
   if(q===prev)return yes('same-sample');
   if(!terminal(q)&&(!force||!sameValue(q,prev)))return yes('same-time');
   if(terminal(prev)&&!sameValue(prev,q))return no('terminal-rewrite');
   current=record(current.id,current.raw,current.params,[...current.frames.slice(0,-1),q],[...current.submissions.slice(0,-1),o.seq]);
   if(terminal(q))phase='terminal';
   return yes('replace-same-time',{pause:phase==='terminal'});
  }
  if(q.time<prev.time||terminal(prev)||o.seq<=seq)return no('sample-order');
  if(!force&&!terminal(q)&&q.time-prev.time<sampleInterval)return yes('cadence-skip');
  if(current.frames.length>=maxFrames){phase='full';return no('capacity-already-full');}
  current=record(current.id,current.raw,current.params,[...current.frames,q],[...current.submissions,o.seq]);
  if(terminal(q))phase='terminal';else if(current.frames.length>=maxFrames)phase='full';
  return yes('append',{pause:phase==='terminal'||phase==='full',count:current.frames.length});
 }
 function verifyOrder(o){
  if(!current||!last||!core.sameSettings(current.params,o.frame.params))return no('different-settings');
  const q=o.frame,prior=last.frame;
  if(o.seq<last.seq||o.seq===last.seq&&q!==prior||q.time<prior.time)return no('stale-frame');
  if(terminal(prior)&&!sameValue(prior,q))return no('after-terminal');
  if(q.time===prior.time&&!sameValue(q,prior)){
   // The existing core may publish the first contact at the same rounded
   // public timestamp as its immediately preceding accepted frame.
   if(!terminal(q)||terminal(prior)||o.seq<=last.seq)return no('conflicting-time');
  }
  return yes('ordered');
 }
 function accept(o,force=false){
  const v=verifyOrder(o);if(!v.ok)return v;
  const result=put(o,force);if(!result.ok)return result;
  last=immutableObservation(o);
  if(terminal(o.frame))phase='terminal';
  return result;
 }
 function setupCommitted(ticket,raw,{reason='parameter'}={}){
  if(phase==='running'||pending||replay)return no('busy');
  if(!['parameter','drag','reset'].includes(reason))return no('setup-reason');
  const o=observation(ticket,'setup');if(!o||o.frame.status!=='ready'||o.frame.time!==0||!acceptedRaw(raw,o.frame.params))return no('setup-authority');
  if(current&&reason!=='reset'&&core.sameSettings(current.params,o.frame.params))return yes('unchanged-setup');
  current=null;last=null;phase='idle';return yes('new-setup');
 }
 function begin(ticket,raw){
  if(pending||replay||phase==='running'||phase==='terminal'||phase==='full')return no('busy-or-ended');
  const o=observation(ticket,'begin'),setup=o&&acceptedRaw(raw,o.frame.params);
  if(!o||!setup||terminal(o.frame))return no('start-authority');
  if(current){
   if(phase!=='paused'||!last||!sameValue(o.frame,last.frame)||!core.sameSettings(current.params,o.frame.params)||o.seq<last.seq)return no('not-contiguous');
   const r=accept(o,true);if(!r.ok)return r;phase='running';return yes('resume',{id:current.id});
  }
  if(o.frame.time!==0||o.frame.status!=='ready')return no('reset-required');
  current=record(++serial,setup,o.frame.params,[o.frame],[o.seq]);last=immutableObservation(o);phase='running';return yes('begin',{id:current.id});
 }
 function append(ticket){
  if(phase!=='running'||pending||replay)return no('not-running');
  const o=observation(ticket,'append');return o?accept(o,false):no('append-authority');
 }
 function pause(ticket){
  if(phase!=='running'||pending||replay)return no('not-running');
  const o=observation(ticket,'pause');if(!o)return no('pause-authority');
  const r=accept(o,true);if(!r.ok)return r;if(phase==='running')phase='paused';return yes('pause',{count:current.frames.length});
 }
 function suspend(){
  // A hidden/lost-frame suspend may retain the last previously witnessed
  // frame. It may not manufacture a new frame or consume elapsed time.
  if(phase!=='running')return yes('unchanged-suspend');
  if(!last||pending||replay)return no('suspend-state');
  const r=put(last,true);if(!r.ok)return r;if(phase==='running')phase='paused';return yes('suspend',{count:current.frames.length});
 }
 function pinReference(ticket,{replace=false}={}){
  if(!current||current.frames.length<2||!['paused','terminal','full'].includes(phase)||pending||replay)return no('pin-not-ready');
  if(reference&&replace!==true)return no('replace-required');
  const o=observation(ticket,'pin');if(!o||!sameValue(o.frame,current.frames.at(-1))||o.seq<last.seq)return no('pin-authority');
  reference=current;return yes('pin',{id:reference.id,count:reference.frames.length});
 }
 function clearReference(ticket){
  if(phase==='running'||pending||replay||!reference)return no('clear-not-ready');
  if(!observation(ticket,'clear'))return no('clear-authority');
  reference=null;return yes('clear');
 }
 function groupRecord(g){return g==='A'?current:g==='B'?reference:null;}
 function requestReplay(group,index,ticket,liveRaw){
  if(phase==='running'||pending)return no('replay-busy');
  const r=groupRecord(group),o=observation(ticket,'replay-request');
  if(!r||!Number.isSafeInteger(index)||index<0||index>=r.frames.length||!o)return no('replay-request');
  if(replay&&o.frame!==replay.frame)return no('replay-source-changed');
  const raw=replay?replay.origin.raw:acceptedRaw(liveRaw,o.frame.params);
  if(!raw)return no('replay-source-params');
  const origin=replay?.origin??F({frame:o.frame,raw});
  pending=F({kind:'view',group,index,record:r,frame:r.frames[index],raw:r.raw,origin,requestedAt:o.seq});
  return yes('replay-request',{plan:pending});
 }
 function commitReplay(plan,ticket){
  if(!plan||plan!==pending||plan.kind!=='view'||groupRecord(plan.group)!==plan.record)return no('replay-stale-plan');
  const o=observation(ticket,'replay-commit');if(!o||o.frame!==plan.frame||o.seq<=plan.requestedAt)return no('replay-unsubmitted');
  replay=F({group:plan.group,index:plan.index,record:plan.record,frame:plan.frame,raw:plan.raw,origin:plan.origin,seq:o.seq});
  pending=null;return yes('replay-commit',{group:replay.group,index:replay.index});
 }
 function requestReturn(ticket){
  if(!replay||pending)return no('return-not-ready');
  const o=observation(ticket,'return-request');if(!o||o.frame!==replay.frame)return no('return-source-changed');
  pending=F({kind:'return',frame:replay.origin.frame,raw:replay.origin.raw,origin:replay.origin,requestedAt:o.seq});
  return yes('return-request',{plan:pending});
 }
 function commitReturn(plan,ticket){
  if(!replay||!plan||plan!==pending||plan.kind!=='return')return no('return-stale-plan');
  const o=observation(ticket,'return-commit');if(!o||o.frame!==plan.frame||o.seq<=plan.requestedAt)return no('return-unsubmitted');
  // This is a return of the real cart to the parked live frame, not a new
  // trial sample. A later real start/append must obtain fresh authority.
  if(last&&sameValue(last.frame,o.frame))last=immutableObservation(o);
  replay=pending=null;return yes('return-commit');
 }
 function cancelPending(plan){if(!pending||plan!==pending||plan.kind==='forced-return')return no('cancel-stale-plan');pending=null;return yes('cancel-replay-plan');}
 function interruptReplay(){
  if(pending?.kind==='forced-return')return yes('forced-return-request',{plan:pending});
  pending=null;if(!replay)return yes('pending-retired');
  pending=F({kind:'forced-return',frame:replay.origin.frame,raw:replay.origin.raw,origin:replay.origin});
  return yes('forced-return-request',{plan:pending});
 }
 function commitForcedReturn(plan,ticket){
  if(!replay||!plan||plan!==pending||plan.kind!=='forced-return')return no('forced-return-stale-plan');
  const o=observation(ticket,'forced-return',true);if(!o||o.frame!==plan.frame)return no('forced-return-not-restored');
  // Structural restoration after hidden/exit is not a rendered observation.
  // A new observed frame must be proved by the host after reactivation.
  replay=pending=null;return yes('parked-restored-unsubmitted');
 }
 function chart({mode='v',probe,showTheory=false}={}){return evidence.model({mode,current,reference,probe,showTheory});}
 function read(group,options){return evidence.read(groupRecord(group),options);}
 function timeWindow(){
  const pairs=[current,reference].filter(Boolean);if(!pairs.length)return F({union:null,common:null});
  const union=F({min:0,max:Math.max(...pairs.map(r=>r.frames.at(-1).time))});
  if(pairs.length!==2)return F({union,common:null});
  const min=Math.max(current.frames[0].time,reference.frames[0].time),max=Math.min(current.frames.at(-1).time,reference.frames.at(-1).time);
  return F({union,common:max>=min?F({min,max,hasInterval:max>min}):null});
 }
 function displacementSeries(){
  // Display-only transform of existing source frames. Never send the
  // signed displacement through the old evidence validator's x∈[0,4].
  const groups=[];let lo=0,hi=0;
  for(const g of ['A','B']){const r=groupRecord(g);if(!r)continue;
   const points=r.frames.map(q=>{const s=q.x-r.params.x0;lo=Math.min(lo,s);hi=Math.max(hi,s);return F({time:q.time,displacement:s,sourceFrame:q});});
   groups.push(F({group:g,record:r,points:F(points)}));
  }
  return F({groups:F(groups),value:F({min:lo,max:hi,unit:'m'}),time:timeWindow(),label:'位移 s = x − x₀（模型计算值）'});
 }
 function snapshot(){return F({current,reference,phase,replay,pending:!!pending});}
 return F({setupCommitted,begin,append,pause,suspend,pinReference,clearReference,requestReplay,commitReplay,requestReturn,commitReturn,cancelPending,interruptReplay,commitForcedReturn,chart,read,timeWindow,displacementSeries,snapshot});
}
return F({create});
});
