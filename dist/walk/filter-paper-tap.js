/* Exclusive short tap on the same physical target: dry filter paper, a stopped water timer selector or a physical sample card. */
(function(g,f){'use strict';
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFilterPaperTap=api;
})(globalThis,function(){'use strict';
 const T=4,EXACT=new Set(['0.02','0.1']),DURATIONS=new Set([0,2,4]),PACKETS=new Set(['A','B','C']),JOINT=new Set(['unseat','reseat']);
 // The picker/session contract may supply normalized decimal values. Treat
 // string identity as part of the captured preset, not merely a numeric match.
 const point=e=>!!e&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
 function begin(e,room,allowed,preset,action='paper'){
  const known=action==='paper'?EXACT:action==='duration'?DURATIONS:action==='packet'?PACKETS:action==='throughJoint'?JOINT:null;
  if(!point(e)||e.button!==0||e.isPrimary!==true||!Number.isInteger(e.pointerId)||
     !room||allowed!==true||!known?.has(preset))return null;
  return {id:e.pointerId,room,preset,action,x:e.clientX,y:e.clientY,travel:0,invalid:false,done:false};
 }
 function move(t,e){
  if(!t||t.done||e?.pointerId!==t.id)return false;
  if(!point(e)){t.invalid=true;return true;}
  t.travel+=Math.hypot(e.clientX-t.x,e.clientY-t.y);t.x=e.clientX;t.y=e.clientY;
  if(t.travel>=T)t.invalid=true;
  return true;
 }
 function cancel(t){if(t)t.invalid=true;}
 function competing(t,e){
  if(t&&e&&e.pointerId!==t.id)cancel(t);
 }
 function finish(t,e,{room,allowed,pick,plainClick=true}={}){
  if(!t||t.done||e?.pointerId!==t.id)return null;
  move(t,e);t.done=true;
  if(t.invalid||!plainClick||room!==t.room||allowed!==true||typeof pick!=='function')return null;
  return pick()===t.preset?t.preset:null;
 }
 return Object.freeze({begin,move,cancel,competing,finish});
});
