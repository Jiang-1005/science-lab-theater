/* Bind the certified tabletop exhibit to the existing walk owner. The
 * caller owns events, camera selection, rendering and the actual dock. */
(function(g,f){
 'use strict';
 const api=f(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceDayShadowHallBench=api;
})(globalThis,function(g){
 'use strict';
 function link({T,scene,canvas,renderer,walkerCamera,cup,mount,doorAPI=g.ScienceHallDoor,
   bindInspector,createControls,document=g.document,api=g,enable=false,onFailure}={}){
  const dig=mount?.station,previous=cup?.scienceRouting;
  const {ScienceDayShadowTableMount:table,ScienceDayShadowInspector:camera,ScienceDayShadowRouting:routing,
    ScienceLiveDayShadowSession:sessionAPI,DayShadowStage:stage,DayShadowCore:core,DayShadowEvidence:evidence}=api||{};
  // Check all dependencies before allocating a tray, including the app's
  // real input/dock connection. Leaving the opt-in out mounts nothing.
  if(enable!==true||!T||!scene?.isScene||!canvas||renderer?.domElement!==canvas||!walkerCamera?.isPerspectiveCamera||
     !previous?.connected(cup,dig)||cup.otherStation!==dig||!mount?.table||
     typeof bindInspector!=='function'||typeof createControls!=='function'||typeof doorAPI?.benchRouting!=='function'||
     typeof table?.mount!=='function'||typeof camera?.create!=='function'||typeof routing?.link!=='function'||
     typeof stage?.buildApparatus!=='function'||typeof core?.solve!=='function'||typeof evidence?.reading!=='function'||
     typeof sessionAPI?.create!=='function')return null;
  const oldDig=dig.scienceRouting;
  let carrier,controller,owner=null,binding,installed,disposed=false;
  const report=e=>{try{onFailure?.(e);}catch(_){}};
  const attempt=fn=>{try{return fn();}catch(e){report(e);return null;}};
  const active=()=>typeof controller?.active==='function'&&attempt(()=>controller.active())===true;
  function close(station){
   if(!owner&&!active())return false;
   const target=owner||station;owner=null;
   attempt(()=>binding?.close(target));
   if(active()&&typeof controller.cancel==='function')attempt(()=>controller.cancel());
   return true;
  }
  function dispose(){
   if(disposed)return;
   disposed=true;close(installed?.station);
   // Do not replace a roster installed later by the owner.
   if(installed&&cup.scienceRouting===installed.roster)cup.scienceRouting=previous;
   if(installed&&dig.scienceRouting===installed.roster)dig.scienceRouting=oldDig;
   attempt(()=>binding?.dispose?.());attempt(()=>carrier?.dispose());
  }
  try{
   const session=sessionAPI.create(core,evidence);
   if(!session?.getState?.()?.solution?.ok||typeof session.dispatch!=='function')return null;
   carrier=table.mount(T,mount.table,{stage,core,document});
   if(!carrier?.rig?.root)return null;
   // Synchronize the new subtree's transforms before the CPU support
   // rays and camera-certificate checks; no frame or renderer is needed.
   carrier.root?.updateWorldMatrix?.(true,true);
   const apparatus=carrier.rig.root;
   controller=camera.create(T,{modelRoot:apparatus,walkerCamera});
   if(!controller||!['canInspect','begin','active','cancel','leave','update','setView','orbit'].every(k=>typeof controller[k]==='function'))return null;
   binding=bindInspector({controller,carrier,scene,canvas,renderer,walkerCamera});
   if(binding?.controller!==controller||typeof binding.open!=='function'||typeof binding.close!=='function')return null;
   const inspector=Object.freeze({scene,canvas,renderer,apparatus,close,
     supportsEntry({view,radius}){
      if(disposed||!Number.isFinite(view?.x)||!Number.isFinite(view?.z)||radius!==routing.seatRadius)return false;
      // A private camera clone qualifies the standing envelope without
      // moving the live walker, opening the inspector or even rendering.
      const pose=walkerCamera.clone(),probe=camera.create(T,{modelRoot:apparatus,walkerCamera:pose});
      if(typeof probe?.canInspect!=='function')return false;
      for(const x of [-radius,0,radius])for(const z of [-radius,0,radius]){
       pose.position.set(view.x+x,1.65,view.z+z);pose.updateMatrixWorld(true);
       if(probe.canInspect()!==true)return false;
      }
      return true;
     },
     open(station,view){
      if(disposed||station!==installed?.station)return false;
      if(owner&&!active())close(owner);
      if(owner||active()||attempt(()=>controller.canInspect())!==true)return false;
      owner=station;
      if(attempt(()=>binding.open(station,view))===true&&active())return true;
      close(station);return false;
     }});
   installed=routing.link({T,doorAPI,cup,mount,carrier,inspector,scene,canvas,renderer,enable:true,
     createSession:()=>session,createControls});
   if(!installed)return null;
   return Object.freeze({...installed,carrier,controller,inspector,dispose});
  }catch(e){report(e);return null;}
  finally{if(!installed)dispose();}
 }
 return Object.freeze({link});
});
