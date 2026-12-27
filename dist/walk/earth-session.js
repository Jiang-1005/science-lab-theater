(function(g){
 'use strict';
 function create(core){
  if(!core||typeof core.solve!=='function'||core.defaults?.referenceHour!==6)
   throw new TypeError('Original EarthRotationCore is required.');
  const min=0,max=1440,home=360; // Exact minute; the original pointer/range stays at 3-minute notches.
  let current=home,state,sites={a:core.defaults.a,b:core.defaults.b};
  function publish(minute){
   const referenceHour=minute%3===0?minute/60:String(minute)+'/60';
   const solution=core.solve({referenceHour,...sites});
   if(!solution?.ok)throw new Error('Original EarthRotationCore rejected an allowed time notch.');
   current=minute;sites={a:solution.paramsExact.a,b:solution.paramsExact.b};
   return state=Object.freeze({referenceHour:solution.referenceHour,referenceHourExact:solution.paramsExact.referenceHour,
    geometry:solution.geometry,a:solution.groups.a,b:solution.groups.b,solution});
  }
  function set(tick){
   return !Number.isInteger(tick)||tick<min||tick>max||tick===current?state:publish(tick);
  }
  function dispatch(type,value){
   if(type==='hour'){
    const n=typeof value==='number'?value:
     typeof value==='string'&&/^(?:[0-9]|1[0-9]|2[0-4])(?:\.\d{1,2})?$/.test(value)?Number(value):NaN;
    if(!Number.isFinite(n)||n<0||n>24)return state;
    const ticks=Math.round(n*20);
    return ticks/20===n?set(ticks*3):state;
   }
   if(type==='place'){
    if(!value||!['a','b'].includes(value.site)||!Object.hasOwn(value,'longitude')||!Object.hasOwn(value,'latitude'))return state;
    const next={...sites,[value.site]:{longitude:value.longitude,latitude:value.latitude}};
    const trial=core.solve({referenceHour:state.referenceHourExact,...next});
    if(!trial.ok)return state;
    const a=trial.paramsExact[value.site],old=sites[value.site];
    if(a.longitude===old.longitude&&a.latitude===old.latitude)return state;
    sites={a:trial.paramsExact.a,b:trial.paramsExact.b};return publish(current);
   }
   if(type==='minute')return set(value);
   if(type==='step')return set(Math.min(max,current+60));
   if(type==='reset')return set(home);
   return state;
  }
  publish(home);return Object.freeze({getState:()=>state,dispatch});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceLiveEarthSession=api;
})(globalThis);
