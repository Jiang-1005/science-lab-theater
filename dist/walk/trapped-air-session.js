(function(g){
 'use strict';
 function create(core){
  if(!core||typeof core.solve!=='function'||!core.defaults)
   throw new TypeError('Original TrappedAirCore is required.');
  let q=core.solve({...core.defaults,depth:0}),view='front',s;
  if(!q.ok)throw new Error('Original trapped-air opening could not be solved.');
  function paint(){
    return s=Object.freeze({solution:q,depth:q.params.depth,depthExact:q.paramsExact.depth,
     height:q.params.height,view,sealed:q.sealed,open:q.open,geometry:q.geometry});
  }
  function set(depth){
   const next=core.solve({...q.paramsExact,depth});
   if(!next.ok||next.paramsExact.depth===q.paramsExact.depth)return s;
   q=next;return paint();
  }
  let proposedHeight=null;
  function previewHeight(value){
   proposedHeight=null;if(value!=='8'&&value!=='12'||value===q.paramsExact.height)return null;
   const next=core.solve({...q.paramsExact,height:value});if(!next.ok)return null;
   proposedHeight=Object.freeze({before:q,next});return proposedHeight;
  }
  function commitHeight(t){if(!t||t!==proposedHeight||t.before!==q)return s;proposedHeight=null;q=t.next;return paint();}
  function discardHeight(){proposedHeight=null;}
  function dispatch(action,value){
   discardHeight();
   switch(action){
    case 'depth':return set(value);
    case 'shallow':return set(String(q.params.height/2));
    case 'deep':return set(String(q.params.height+4));
    case 'reset':return set('0');
    case 'view':
     if((value!=='front'&&value!=='sealed'&&value!=='open')||view===value)return s;
     view=value;return paint();
    default:return s;
   }
  }
  paint();return Object.freeze({getState:()=>s,dispatch,previewHeight,commitHeight,discardHeight});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveTrappedAirSession=api;
})(globalThis);
