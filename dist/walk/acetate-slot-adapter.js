/* Local acetate slot adapter, not a root owner or route. Real host supplies
 * eligible/snapshot/retire/restore, controls both devices' outer UI, and
 * owns actual camera and mutual exclusion. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAcetateSlotAdapter=api;})(globalThis,function(){'use strict';
const F=Object.freeze;
function create({T,scene,renderer,canvas,camera,document,table,prior,bounds,source,core,fitAPI,controlAPI,scope,host}={}){
 if(!table?.isGroup||!prior?.isGroup||!fitAPI?.fit||!controlAPI?.create||typeof scope!=='function'||!host||['eligible','snapshot','retire','retired','restore'].some(k=>typeof host[k]!=='function'))return null;
 let context=null,raw=null,bridge=null,retireAccepted=false,dead=false;
 const isCurrent=()=>!!raw&&raw.isCurrent()===true;
 const state=()=>{const s=context&&scope(context,raw);return s?{...s,owner:bridge,active:isCurrent()}:null;};
 const ctl=controlAPI.create({T,scene,renderer,canvas,camera,document,source,core,fitFactory:fitAPI.fit,scope:state});
 if(!ctl)return null;
 function eligible(ctx){return !dead&&!context&&!raw&&!ctl.active&&host.eligible(ctx)===true;}
 function snapshot(ctx){return eligible(ctx)?host.snapshot(ctx):null;}
 function retire(ctx){
  if(dead||context||raw||ctl.active)return false;
  context=ctx;retireAccepted=false;
  // Keep context even if host refuses after a partial retire, so the root
  // owner can call its actual restore(snapshot) and verify the result.
  retireAccepted=host.retire(ctx)===true;return retireAccepted;
 }
 function activate(ctx,lease){
  if(dead||ctx!==context||!retireAccepted||raw||ctl.active||!lease||typeof lease.isCurrent!=='function'||lease.isCurrent()!==true)return false;
  raw=lease;bridge=F({isCurrent:()=>raw===lease&&lease.isCurrent()===true,retired:()=>raw===lease&&retireAccepted&&host.retired(ctx,lease)===true});
  if(!ctl.activate({lease:bridge,table,prior,bounds}))return false;
  if(host.onMounted&&host.onMounted({context:ctx,lease,geometry:ctl.geometry})!==true)return false;
  return true;
 }
 function healthy(ctx,lease){return !dead&&context===ctx&&raw===lease&&ctl.active&&ctl.healthy();}
 function revoke(reason,lease){if(raw&&raw!==lease)return false;return !ctl.active||ctl.revoke();}
 function deactivate(ctx,lease){
  if(context!==ctx)return false;if(raw&&raw!==lease)return false;
  if(ctl.active&&(!bridge||!ctl.deactivate(bridge)))return false;
  raw=bridge=null;return true;
 }
 function restore(snap,lease){
  if(!context||ctl.active||raw&&raw!==lease)return false;
  if(host.restore(snap,lease)!==true)return false;
  context=raw=bridge=null;retireAccepted=false;return true;
 }
 // Let the real local physical gate observe raw lease withdrawal too, so
 // a revoked owner cannot revive an old submitted receipt on pose restore.
 const active=()=>!!context&&!!raw&&ctl.active&&ctl.healthy()&&isCurrent();
 function dispose(){if(dead||context||ctl.active)return false;dead=true;return ctl.dispose();}
 return F({adapter:F({eligible,snapshot,retire,activate,healthy,revoke,deactivate,restore}),
  prepare:(...a)=>active()?ctl.prepare(...a):null,present:(...a)=>active()?ctl.present(...a):false,
  read:()=>active()?ctl.read():null,action:(...a)=>active()?ctl.action(...a):F({ok:false,code:'no-current-owner'}),
  beginNear:x=>active()&&ctl.beginNear(x),endNear:()=>active()&&ctl.endNear(),
  get active(){return active();},get near(){return ctl.near;},get geometry(){return active()?ctl.geometry:null;},dispose});
}
return F({create});
});
