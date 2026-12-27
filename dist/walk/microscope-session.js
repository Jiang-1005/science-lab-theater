(function(g){
 'use strict';
 const opening=Object.freeze({objective:4,x:0,y:0,z:76,light:64});
 const objectives=[4,10,40], axes=['x','y','z','light'];
 function create(core,slide,samples=null){
  if(!core||typeof core.solve!=='function'||typeof core.toOcular!=='function'||
   !slide||typeof slide.draw!=='function'||typeof slide.raster!=='function')
   throw new TypeError('The original MicroscopeCore and MicroscopeSlide are required.');
  let q=Object.freeze(core.solve(opening)),state=null,sampleId='onion';
  if(samples&&(!samples.sample?.(sampleId)||!samples.provider?.(sampleId)))throw new TypeError('Prepared slide registry is unavailable.');
  function publish(error=null){
   // Presentation categories are the existing classroom app's own limits.
   const lightStatus=q.light===0?'off':q.light<15?'dim':q.light>=94?'glare':'readable';
   const observation=lightStatus!=='readable'?lightStatus:sampleId==='blank'?'blank':q.sharp?'sharp':'blur';
   state=Object.freeze({...q,solution:q,observation,lightStatus,error,...(samples?{sampleId}: {})});return state;
  }
  function numeric(value){
   if(typeof value==='number')return Number.isFinite(value)?value:NaN;
   return typeof value==='string'&&value.trim()&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())?Number(value):NaN;
  }
  function reject(field,code){return publish(Object.freeze({field,code}));}
  function go(patch){
   const prior={objective:q.objective,x:q.x,y:q.y,z:q.z,light:q.light};
   const next=core.solve({...prior,...patch});
   if(['objective',...axes].every(k=>next[k]===q[k]))return state.error?publish():state;
   q=Object.freeze(next);return publish();
  }
  function focusBy(value,allowed){
   const delta=numeric(value);
   if(!allowed.includes(delta))return reject('z','unsupported-focus-step');
   if(q.objective===40&&Math.abs(delta)>2)return reject('z','coarse-focus-disabled-at-40x');
   return go({z:q.z+delta});
  }
  function dispatch(type,value){
   if(axes.includes(type)||type==='focus'){
    const key=type==='focus'?'z':type,n=numeric(value);
    return Number.isFinite(n)?go({[key]:n}):reject(key,'invalid-control-value');
   }
   switch(type){
    case 'specimen':{
     if(!samples?.sample(value)||!samples.provider(value))return reject('specimen','unavailable-prepared-slide');
     if(q.objective!==4)return reject('specimen','use-low-power-for-exchange');
     if(sampleId===value)return state.error?publish():state;
     sampleId=value;
     // The new slide is a different presented specimen even at identical
     // optical values. Never reuse the previous q receipt.
     q=Object.freeze({...q});return publish();
    }
    case 'slide':{
     const x=numeric(value?.x),y=numeric(value?.y);
     if(!Number.isFinite(x)||!Number.isFinite(y))return reject('slide','invalid-control-value');
     const snap=(n,a)=>Math.max(-core.limits[a],Math.min(core.limits[a],Math.round(n/10)*10))||0;
     return go({x:snap(x,'x'),y:snap(y,'y')});
    }
    case 'objective':{
     const n=numeric(value);
     return objectives.includes(n)?go({objective:n}):reject(type,'unavailable-objective');
    }
    case 'focusBy':return focusBy(value,[-20,-2,2,20]);
    case 'fine':return focusBy(value,[-2,2]);
    case 'coarse':return focusBy(value,[-20,20]);
    case 'center':return go({x:0,y:0});
    case 'reset':return go(opening);
    default:return state;
   }
  }
  publish();
  return Object.freeze({
   getState:()=>state,dispatch,
   draw:(canvas,options)=>(samples?.provider(sampleId)??slide).draw(canvas,q,options),
   raster:size=>(samples?.provider(sampleId)??slide).raster(size,q),
   toOcular:(x,y,size)=>core.toOcular(q,x,y,size),
   fromOcular:(x,y,size)=>core.fromOcular(q,x,y,size)
  });
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceLiveMicroscopeSession=api;
})(globalThis);
