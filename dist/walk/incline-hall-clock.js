/* Original virtual incline lesson timeline. Pure computation: never starts
 * an independent timer, renderer, physical machine, or observation record.
 * A host may commit an offered sample only after its own real frame gate. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallClock=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,distance=2,stages=['ready','run','paused','rest','end'];
const duration=q=>q?.ok&&q.a>0?Math.sqrt(2*distance/q.a):0;
function create(initial){
 if(initial?.ok!==true||!Number.isFinite(initial.a)||initial.a<0)return null;
 const offers=new WeakMap();
 function sample(q,stage,sec,rate){
   if(q?.ok!==true||!stages.includes(stage)||![.5,1].includes(rate)||!Number.isFinite(sec)||sec<0||sec>duration(q)||(['ready','rest'].includes(stage)&&sec!==0)||stage==='rest'&&q.slides||['run','paused','end'].includes(stage)&&!q.slides)return null;
   const travel=Math.min(distance,.5*q.a*sec*sec);
   return F({solution:q,stage,sec,travel,rate,duration:duration(q),velocity:sec*q.a,measurement:false});
 }
 let current=sample(initial,'ready',0,.5),prior=null;
 const offer=(next,kind)=>{if(!next)return null;offers.set(next,{base:current,kind});return next;};
 function action(kind,value){const a=current,q=a.solution;let n=null;
   switch(kind){
     case 'params':n=sample(value,'ready',0,a.rate);break;
     case 'reset':n=sample(q,'ready',0,a.rate);break;
     case 'toggle':
       if(a.stage==='run')n=sample(q,'paused',a.sec,a.rate);
       else if(a.stage==='rest')n=sample(q,'ready',0,a.rate);
       else n=sample(q,q.slides?'run':'rest',a.stage==='end'?0:a.sec,a.rate);
       break;
     case 'speed':n=sample(q,a.stage,a.sec,a.rate===.5?1:.5);break;
     case 'seek':
       if(a.stage==='ready'||!q.slides||!Number.isInteger(value)||value<0||value>1000)return null;
       {const sec=duration(q)*value/1000,travel=Math.min(distance,.5*q.a*sec*sec);n=sample(q,travel>=distance-1e-9?'end':'paused',sec,a.rate);}break;
     default:return null;
   }
   return offer(n,kind);
 }
 function advance(now){
   const a=current,q=a.solution;if(a.stage!=='run'||!Number.isFinite(now)||!Number.isFinite(prior)||now<=prior)return null;
   const sec=Math.min(duration(q),a.sec+Math.max(0,Math.min(.1,(now-prior)/1000))*a.rate),travel=Math.min(distance,.5*q.a*sec*sec);
   if(sec===a.sec)return null;return offer(sample(q,travel>distance-1e-9?'end':'run',sec,a.rate),'tick');
 }
 function commit(next){const x=offers.get(next);if(!x||x.base!==current)return false;offers.delete(next);current=next;prior=null;return true;}
 function observe(now,visible){prior=visible&&current.stage==='run'&&Number.isFinite(now)?now:null;return !!visible;}
 function park(){prior=null;}
 // Stopping a clock while its source is occluded is not a new physical
 // sample. Preserve all values, invalidate prior authority, and wait for
 // a fresh submitted frame before any possible observation or resume.
 function halt(){if(current.stage!=='run')return false;const a=current;current=sample(a.solution,'paused',a.sec,a.rate);prior=null;return true;}
 return F({action,advance,commit,observe,park,halt,get sample(){return current;},get armed(){return prior!==null;}});
}
return F({create,duration,distance});
});
