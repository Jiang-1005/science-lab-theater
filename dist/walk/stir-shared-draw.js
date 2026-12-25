/* Stir-only shared-draw boundary. Owns neither the scene, the draw callback nor a clock. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirSharedDraw=api;
})(globalThis,function(g){
 'use strict';
 const F=Object.freeze,mounts=new WeakSet(),sessions=new WeakSet();
 const under=(o,owner)=>{for(let n=o;n;n=n.parent)if(n===owner)return true;return false;};
 const visible=o=>{for(let n=o;n;n=n.parent)if(n.visible===false)return false;return !!o;};
 const valid=q=>!!q&&Object.isFrozen(q)&&q.q?.ok===true&&q.frame?.ok===true&&
  Object.hasOwn(q,'sourceTime');
 const result=(called,drawn,presented,reason,error)=>F(error?
  {called,drawn,presented,reason,error}:{called,drawn,presented,reason});

 function create({session,mount,mountAPI=g.ScienceStirDissolveMount,scene,frameHost=g.ScienceStirFrameHost,
    core=g.StirDissolveCore,scope,onPresent,onWithdraw}={}){
  const stage=mount?.stage,apparatus=mount?.apparatus,rig=stage?.root,desk=mount?.root;
  if(!scene?.isScene||!rig?.isGroup||!desk?.isGroup||rig!==apparatus?.root||
     mount.stationObject!==desk||mounts.has(mount)||!session||sessions.has(session)||
     typeof scope!=='function'||typeof stage.update!=='function'||typeof mount.verify!=='function'||
     typeof frameHost?.create!=='function')return null;
  let dead=false,working=false,epoch=0,stamp=-1,lastDrawn=null,flight=null,lease=null,withdrawn=0;
  function mounted(){
   try{return !dead&&mountAPI?.isCertified?.(mount)===true&&rig.parent===desk&&under(desk,scene);}
   catch(_){return false;}
  }
  const matches=q=>valid(q)&&apparatus.solution===q.q&&apparatus.frame===q.frame&&Object.is(apparatus.sourceTime,q.sourceTime);
  function paint(q){
   let ok=false;
   try{ok=mounted()&&valid(q)&&stage.update(q.q,q.frame,q.sourceTime)===true&&matches(q);}catch(_){}
   // Do not change the furniture, room floor, station collisions or other apparatus.
   rig.visible=ok;
   return ok;
  }
  let stock=null,bridge;
  function park(){return paint(lastDrawn??stock);}
  function signal(reason){
   lease=null;park();withdrawn++;
   try{onWithdraw?.(reason);}catch(_){}
  }
  function scopeKey(view,phase){
   if(!mounted()||!view?.isCamera)return null;
   try{const key=scope(view,phase);return mounted()&&key&&(typeof key==='object'||typeof key==='symbol')?key:null;}
   catch(_){return null;}
  }
  function suspend(reason='suspend'){
   if(dead)return false;
   epoch++;lease=null;
   const n=withdrawn,changed=bridge.suspend(reason);
   if(n===withdrawn){if(changed)signal(reason);else park();}
   return changed;
  }
  function rebase(){
   if(dead)return false;
   epoch++;lease=null;
   const n=withdrawn,rebased=bridge.rebase();
   if(n===withdrawn)park();
   return rebased;
  }
  function draw(nowMs,view,sharedDraw){
   if(dead||working||typeof sharedDraw!=='function'||!view?.isCamera||
      !Number.isFinite(nowMs)||nowMs<0||nowMs<=stamp)
    return result(false,false,false,dead?'disposed':working?'in-progress':'invalid-or-old-frame');
   working=true;stamp=nowMs;
   const life=epoch;
   let ticket=null,called=false,drawn=false,presented=false,reason='scope-unavailable';
   try{
    const key=scopeKey(view,'prepare');
    if(!dead&&key&&epoch===life){
     bridge.resume();
     ticket=bridge.prepare(nowMs);
     if(!ticket)reason='frame-unavailable';
     else{
      const before=scopeKey(view,'before-draw');
      if(epoch!==life||before!==key)reason='scope-changed-before-draw';
      else{flight={view,key,life};reason='draw-attempt';}
     }
    }
    if(dead)return result(false,false,false,'disposed-before-draw');
    if(!flight){suspend(reason);ticket=null;}
    if(dead)return result(false,false,false,'disposed-before-draw');
    // There is no second render on failure: a pre-draw refusal parks the
    // rig first, then the same callback renders the ordinary shared scene.
    called=true;drawn=sharedDraw(view,scene)===true;
    if(ticket){
     const after=drawn?scopeKey(view,'after-draw'):null;
     if(!drawn||epoch!==life||after!==flight?.key){
      reason=drawn?'scope-changed-after-draw':'draw-not-confirmed';
      suspend(reason);
     }else{
      presented=bridge.present(ticket,true);
      reason=presented?'presented':'receipt-rejected';
      if(!presented)suspend(reason);
     }
    }else if(!drawn)reason='draw-not-confirmed';
    return result(called,drawn,presented,reason);
   }catch(error){
    suspend('shared-render-failed');
    return result(called,false,false,'shared-render-failed',error);
   }finally{flight=null;working=false;}
  }
  function getPresented(){
   const old=lease;
   if(!dead&&old&&scopeKey(old.view,'after-draw')===old.key&&old===lease&&!dead&&visible(rig)&&
      matches(old.record.render)&&bridge.getPresented()===old.record)return old.record;
   return null;
  }
  function dispose(){
   if(dead)return false;
   suspend('dispose');bridge.dispose();dead=true;mounts.delete(mount);sessions.delete(session);
   return true;
  }
  try{
   if(!mounted()||!mount.verify())return null;
   const h=session.getState(),q=session.getRenderState(),defaults=core?.DEFAULTS;
   // A pristine, stopped source default is safe static apparatus artwork
   // when there has been no observed draw. A prior teacher seek is NOT a stock pair.
   if(h?.running===false&&valid(q)&&q.frame.t===0&&q.sourceTime===0&&defaults&&
      q.q.params?.stirA===defaults.stirA&&q.q.params?.stirB===defaults.stirB)stock=q;
   bridge=frameHost.create({session,apply:paint,onPresent(record){
    const active=flight;
    if(!active||active.life!==epoch||!mounted()||!visible(rig)||!matches(record.render))
     throw new Error('No live original stirring apparatus for this receipt.');
    lastDrawn=record.render;lease={view:active.view,key:active.key,record};
    onPresent?.(record);
   },onWithdraw:signal});
   if(!['resume','suspend','rebase','prepare','present','getPresented','dispose']
       .every(k=>typeof bridge?.[k]==='function'))return null;
   mounts.add(mount);sessions.add(session);
   return F({draw,suspend,rebase,getPresented,dispose});
  }catch(_){return null;}
 }
 return F({create});
});
