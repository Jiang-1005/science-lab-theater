/* Heat rail playback for a single native station. Core owns every observed frame. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRailSession=api;
})(globalThis,function(){
 'use strict';
 const fields=Object.freeze(['materialA','materialB','distA','distB','bathC','startC','targetC']);
 const speedValues=Object.freeze([1,10]);
 const distance=k=>k==='distA'||k==='distB';
 const integerTemperature=k=>k==='bathC'||k==='startC';
 function onStep(k,exact){
  if(distance(k)){
   const m=/^([0-9]+)(?:\.([0-9]{1,3}))?$/.exec(exact);
   return !!m&&(Number(m[1])*1000+Number((m[2]||'').padEnd(3,'0')))%5===0;
  }
  return !integerTemperature(k)||/^[0-9]+$/.test(exact);
 }

 function create(core,evidence){
  if(typeof core?.solve!=='function'||typeof core?.sample!=='function'||typeof evidence?.reading!=='function'||
     !core.DEFAULTS||!core.MATERIALS||!Array.isArray(core.TARGETS)||
     !['distA','distB','bathC','startC','time'].every(k=>Array.isArray(core.LIMITS?.[k])))
   throw new TypeError('Heat rail session requires the original HeatRailCore and HeatRailEvidence.');
  const defaults=core.solve(core.DEFAULTS);
  if(!defaults?.ok||!defaults.paramsExact)throw new Error('Original heat rail defaults could not be solved.');
  const choices=values=>Object.freeze({values:Object.freeze([...values])});
  const range=(k,step)=>Object.freeze({min:core.LIMITS[k][0],max:core.LIMITS[k][1],step});
  const materials=choices(Object.keys(core.MATERIALS));
  const controls=Object.freeze({
   materialA:materials,materialB:materials,distA:range('distA',.005),distB:range('distB',.005),
   bathC:range('bathC',1),startC:range('startC',1),targetC:choices(core.TARGETS),
   speed:choices(speedValues)
  });
  let solution,frame,reading,state,running=false,speed=10,repeat=null,referenceTime=null;
  function publish(error=null){
   const t=frame.t,limitSec=solution.limitSec;
   state=Object.freeze({params:solution.params,solution,frame,reading,t,limitSec,running,speed,done:t===limitSec,error,...(referenceTime===null?{}:{referenceTime})});
   return state;
  }
  function select(next,t,keepRunning,error=null){
   const snap=core.sample(next,t);
   if(!snap?.ok)throw new Error('The original heat rail could not sample a validated frame.');
   const read=Object.freeze(evidence.reading(next,snap));
   solution=next;frame=snap;reading=read;running=keepRunning&&snap.t<next.limitSec;
   return publish(error);
  }
  const clear=()=>state.error?publish():state;
  const reject=(field,code,message)=>publish(Object.freeze({field,code,message}));

  function change(k,value){
   const next=core.solve({...solution.paramsExact,[k]:value});
   if(!next.ok)return reject(next.field??k,next.code,next.message);
   if(!onStep(k,next.paramsExact[k]))
    return reject(k,'off-step',distance(k)?'探夹距离每档为 0.5 厘米。':'温度须按 1°C 调整。');
   if(next.paramsExact[k]===solution.paramsExact[k])return clear();
   // The arrival threshold only changes event reporting. All actual setup
   // changes reset both tracks, not just the edited rail's history.
   return k==='targetC'?select(next,frame.t,running):select(next,0,false);
  }

  // A selected journal time is a goal, not an instantaneous seek. The host
  // confirms each real delivered two-gauge frame before another may advance.
  function beginRepeat(target){
   if(repeat||running||state.error||!Number.isFinite(target)||target<=frame.t||target>solution.limitSec)return null;
   referenceTime=null;repeat={target,last:frame.t,pending:true};running=true;return publish();
  }
  function confirmRepeat(delivered){
   if(!repeat||!repeat.pending||delivered!==state)return null;
   repeat.last=frame.t;repeat.pending=false;
   if(frame.t!==repeat.target)return state;
   referenceTime=repeat.target;repeat=null;running=false;return publish();
  }
  function cancelRepeat(){
   if(!repeat)return null;
   const t=repeat.last;repeat=null;referenceTime=null;return select(solution,t,false);
  }
  function dispatch(action,value){
   if(action==='material-swap'){
    // One fresh comparison, not two intermediate one-rail experiments.
    if(value!==state||running||repeat||state.error||solution.params.materialA===solution.params.materialB)return state;
    const {materialA,materialB}=solution.paramsExact;
    const next=core.solve({...solution.paramsExact,materialA:materialB,materialB:materialA});
    if(!next.ok)return state;
    referenceTime=null;return select(next,0,false);
   }
   if(repeat){
    if(!fields.includes(action)&&!['run','toggle','pause','reset','speed'].includes(action))return state;
    const cancelled=cancelRepeat();
    if(['run','toggle','pause'].includes(action))return cancelled;
   }
   if(referenceTime!==null){referenceTime=null;publish(state.error);}
   if(fields.includes(action))return change(action,value);
   switch(action){
    case 'run':
    case 'toggle':
     if(state.done)return state;
     running=!running;return publish();
    case 'pause':
     if(!running)return state;
     running=false;return publish(state.error);
    case 'reset':
     if(frame.t===0){
      if(!running)return clear();
      running=false;return publish();
     }
     return select(solution,0,false);
    case 'speed':{
     const next=value===undefined?(speed===10?1:10):value==='1'?1:value==='10'?10:value;
     if(!speedValues.includes(next))return reject('speed','speed-choice','仅支持 1 倍或 10 倍。');
     if(next===speed)return clear();
     speed=next;return publish();
    }
    default:return state;
   }
  }

  function tick(seconds){
   if(!running||!Number.isFinite(seconds)||seconds<=0)return state;
   if(repeat?.pending)return state;
   const limit=repeat?.target??solution.limitSec,remaining=limit-frame.t;
   const t=seconds>=remaining/speed?limit:Math.min(limit,frame.t+speed*seconds);
   if(t===frame.t)return state;
   if(repeat)repeat.pending=true;
   return select(solution,t,true,state.error);
  }

  select(defaults,0,false);
  return Object.freeze({getState:()=>state,dispatch,tick,controls,beginRepeat,confirmRepeat,cancelRepeat,repeating:()=>!!repeat});
 }
 return Object.freeze({create});
});
