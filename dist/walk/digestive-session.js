(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.ScienceDigestiveSession=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  function create(C,{model=C?.buildModel?.(),reduced=()=>false}={}){
    if(!model||typeof C?.routeCommand!=='function'||typeof C?.sample!=='function')return null;
    let t=0,guess=null,comment='',trip=null;
    const snapshot=()=>Object.freeze({t,organId:C.sample(model,t).organId,guess,comment,running:trip!==null});
    function dispatch(action,value){
      if(action==='pause'||action==='toggle'){trip=null;return snapshot();}
      const p=C.routeCommand(model,t,action,value);
      if(!p)return snapshot();
      trip=null;guess=p.guess;comment=p.comment;
      if(!p.animate||reduced()||t===p.target){t=p.target;return snapshot();}
      trip={start:t,to:p.target,elapsed:0,duration:Math.min(1050,320+Math.abs(p.target-t)*3000)/1000};
      return snapshot();
    }
    function tick(dt){
      if(!trip||!Number.isFinite(dt)||dt<=0)return snapshot();
      trip.elapsed+=dt;
      if(trip.elapsed>=trip.duration){t=trip.to;trip=null;}
      else t=trip.start+(trip.to-trip.start)*(trip.elapsed/trip.duration);
      return snapshot();
    }
    return Object.freeze({getState:snapshot,dispatch,tick});
  }
  return Object.freeze({create});
});
