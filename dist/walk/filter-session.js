(function(g){
 'use strict';
 function create(core){
  if(!core||typeof core.solve!=='function'||!core.defaults?.diameters)
   throw new TypeError('WaterFiltrationCore is required.');
  let q=core.solve(), running=false, state=null;
  // The original stand maps 120 transport units to 100% and uses speed 10.
  // This animation clock controls only the progress cursor, not liquid physics.
  const pace=10, duration=120, toTransport=p=>p*6/5;
  let clock=toTransport(q.params.progress);
  if(!q.ok)throw new Error('Original filtration defaults did not solve.');
  function publish(error=null){
   const {params,paramsExact,status,initial,feed,filter,filtrate,batches,ledgerExact}=q;
   const moved=filter.mineral+filtrate.mineral;
   state=Object.freeze({pore:params.pore,progress:params.progress,progressExact:paramsExact.progress,running,status,
    initial,feed,filter,filtrate,batches,ledgerExact,
    paperExchangeAllowed:!running&&paramsExact.progress==='0',
    capturePct:moved>0?100*filter.mineral/moved:null,passPct:moved>0?100*filtrate.mineral/moved:null,solution:q,error});
   return state;
  }
  function invalid(result){
   return publish(Object.freeze({field:result.field,code:result.code,message:result.message??null}));
  }
  function go(raw,{pause=true,resetClock=true,pore=q.paramsExact.pore}={}){
   const solved=core.solve({...q.paramsExact,pore,progress:raw});
   if(!solved.ok)return invalid(solved);
   q=solved;
   if(pause||q.status==='complete')running=false;
   if(resetClock)clock=toTransport(q.params.progress);
   return publish();
  }
  function advanceTen(){
   const [n,f='']=q.paramsExact.progress.split('.');
   const unit=10n**BigInt(f.length),next=BigInt(n+f)+10n*unit;
   return next>=100n*unit?'100':String(next/unit)+(f?'.'+String(next%unit).padStart(f.length,'0'):'');
  }
  function presetPore(value){
   const text=typeof value==='number'||typeof value==='string'?String(value).trim():'';
   return /^0?\.02(?:0*)$/.test(text)?'0.02':/^0?\.1(?:0*)$/.test(text)?'0.1':null;
  }
  function dispatch(type,value){
   switch(type){
    case 'toggle':
     if(running){running=false;return publish();}
     if(q.status==='complete')go('0');
     else if(clock>=duration)return go('100'); // Match original exact near-end startup.
     running=true;return publish();
    case 'pause':
     if(!running)return state;
     running=false;return publish();
    case 'step':return go(advanceTen());
    case 'progress':return go(value);
    case 'end':return go('100');
    case 'reset':return go('0');
    case 'preset':q=core.solve();running=false;clock=0;return publish();
    case 'paper':{
     // Physical replacement is pre-run only. Reject with the exact same
     // snapshot and clock, especially while running or after any transfer.
     if(!state.paperExchangeAllowed)return state;
     const pore=presetPore(value);
     if(!pore||pore===q.paramsExact.pore)return state;
     return go('0',{pore});
    }
    case 'pore':{
     const pore=presetPore(value);
     if(!pore)return invalid({field:'pore',code:'unavailable-comparison-preset'});
     if(pore===q.paramsExact.pore)return state.error?publish():state;
     return go(q.paramsExact.progress,{pore}); // Paused like the original same-progress comparison.
    }
    default:return state;
   }
  }
  function tick(seconds){
   if(!running||!Number.isFinite(seconds)||seconds<=0)return state;
   clock=Math.min(duration,clock+seconds*pace);
   return go(clock>=duration?'100':String(clock*5/6),{pause:false,resetClock:false});
  }
  publish();return Object.freeze({getState:()=>state,dispatch,tick});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceLiveFilterSession=api;
})(globalThis);
