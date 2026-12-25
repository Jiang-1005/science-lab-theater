/* One native stir observation, using the original lesson's coupled solver and timing. */
(function(g,f){
 const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceStirObservationSession=api;
})(globalThis,function(){
 'use strict';
 const sides=['a','b'];
 function create(core,evidence){
  if(typeof core?.solve!=='function'||typeof core?.sample!=='function'||
     typeof evidence?.reading!=='function'||!core.DEFAULTS||
     !Array.isArray(core.LIMITS?.stir)||!Array.isArray(core.LIMITS?.timeSec))
   throw new TypeError('Use the original StirDissolveCore and StirDissolveEvidence.');
  const defaults=core.solve(core.DEFAULTS);
  if(!defaults?.ok)throw new Error('The original stir defaults are not valid.');
  const gear=Object.freeze({min:core.LIMITS.stir[0],max:core.LIMITS.stir[1],
   values:Object.freeze([0,1,2,3]),labels:Object.freeze(['不搅','轻搅','中搅','强搅'])});
  const controls=Object.freeze({stirA:gear,stirB:gear,
   time:Object.freeze({min:core.LIMITS.timeSec[0],max:core.LIMITS.timeSec[1],step:.1})});
  let q,frame,ticket,readings,state,pending=null,running=false;
  function feedback(){
   if(frame.a.reached&&frame.b.reached&&q.a.hitSec===q.b.hitSec)return '同样搅拌，两杯同时溶到 9 g。';
   if(!frame.a.reached&&!frame.b.reached)return '同温同量，哪杯先溶到 9 g？';
   const first=frame.a.reached&&(!frame.b.reached||q.a.hitSec<q.b.hitSec)?'A':'B';
   return first+' 杯先溶到 9 g。更快不等于最终能溶更多。';
  }
  const sameSide=x=>sides.every(k=>(x>=q[k].hitSec)===frame[k].reached);
  function thumb(t,shown){
   if(t<q.limitSec&&shown===q.limitSec)return q.limitSec-.1;
   if(t<1&&shown>=1)return .9;
   if(sameSide(shown))return shown;
   return (shown>t?Math.floor(t*10):Math.ceil(t*10))/10;
  }
  function clock(t,shown){
   if(t>0&&shown===0)return '＜0.1 秒';
   if(t<1&&shown>=1)return '接近 1 秒';
   if(t<q.limitSec&&shown===q.limitSec)return '接近 '+q.limitSec+' 秒';
   for(let digits=1;digits<=3;digits++){
    const x=digits===1?shown.toFixed(1):t.toFixed(digits);
    if(sameSide(Number(x)))return x+' 秒';
   }
   return '约 '+t.toFixed(3)+' 秒';
  }
  function publish(notice=''){
   pending=null;
   const t=frame.t,done=t>=q.limitSec,shown=Math.round(t*10)/10,clockText=clock(t,shown);
   return state=Object.freeze({params:q.params,t,limitSec:q.limitSec,thresholdG:q.thresholdG,running,done,
    thumbSec:thumb(t,shown),clockText,ariaTime:'模拟 '+clockText,readings,status:notice||feedback(),
    runLabel:done?'已结束':running?'暂停':t>0?'继续':'开始'});
  }
  function accept(next,sample,play,notice='',sourceTime=sample?.t,drawn=null){
   if(!sample?.ok)throw new Error('The original stir model must accept a committed sample.');
   q=next;frame=sample;running=play&&sample.t<next.limitSec;
   ticket=drawn||Object.freeze({q,frame,sourceTime});
   const mass=evidence.reading(q,frame);
   // The previous observation is one complete MODEL second back on BOTH cups.
   const prior=frame.t>=1?core.sample(q,frame.t-1):null;
   readings=Object.freeze(Object.fromEntries(sides.map(k=>{
    const g=prior?.ok?prior[k].solidG-frame[k].solidG:null,reached=frame[k].reached;
    return [k,Object.freeze({solid:mass[k].solid,dissolved:mass[k].dissolved,reached,recentG:g,
     recentText:g===null?'—':(g>0&&g<.01?'＜0.01':g.toFixed(2))+' g',
     crossingText:reached?'滑条 '+(Math.ceil(q[k].hitSec*10)/10).toFixed(1)+' 秒首达 9 g':'未溶到 9 g'})];
   })));
   return publish(notice);
  }
  function dispatch(action,value){
   if(action==='stirA'||action==='stirB'){
    const next=core.solve({...q.params,[action]:value});
    if(!next?.ok||next.params[action]===q.params[action])return state;
    return accept(next,core.sample(next,0),false,running||frame.t>0?'已换档，两杯从 0 秒重做。':'');
   }
   switch(action){
    case 'run':
     if(state.done)return state;
     running=!running;return publish();
    case 'pause':
    case 'suspend':
     // No internal clock. The owner suspends on leaving/hiding/context loss.
     // Neither suspension nor re-entry synthesizes a delivered observation.
     if(!running)return state;
     running=false;return publish();
    case 'reset':
     if(frame.t!==0)return accept(q,core.sample(q,0),false);
     running=false;return publish();
    case 'seek':{
     const f=core.sample(q,value);
     if(!f?.ok)return state;
     if(f.t===frame.t&&sides.every(k=>f[k].reached===frame[k].reached)){
      if(!running&&state.status===feedback())return state;
      running=false;return publish();
     }
     return accept(q,f,false,'',value);
    }
    default:return state;
   }
  }
  function previewTick(wallMs){
   // A visible, contiguous wall delta, never elapsed since hide/pause.
   if(!running||!Number.isFinite(wallMs)||wallMs<=0)return null;
   const t=Math.min(q.limitSec,frame.t+wallMs*.006);
   if(t===frame.t)return null;
   const sample=core.sample(q,t);
   if(!sample?.ok)throw new Error('The original stir model must accept a timed preview.');
   const next=Object.freeze({q,frame:sample,sourceTime:t});
   pending={before:state,next};
   return next;
  }
  function discardTick(next){
   if(!pending||pending.next!==next)return false;
   pending=null;return true;
  }
  function commitTick(next){
   if(!running||!pending||pending.before!==state||pending.next!==next)return state;
   return accept(q,next.frame,true,'',next.sourceTime,next);
  }
  function tick(wallMs){
   const next=previewTick(wallMs);
   return next?commitTick(next):state;
  }
  accept(defaults,core.sample(defaults,0),false);
  return Object.freeze({controls,getState:()=>state,getRenderState:()=>ticket,dispatch,tick,
   previewTick,commitTick,discardTick});
 }
 return Object.freeze({create});
});
