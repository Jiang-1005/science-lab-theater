/* Original heat-rail state and dock lifecycle for a mounted Science Hall
 * station. The walk owner still owns navigation, focus, camera frames, and renderer. */
(function(g,make){'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRailBench=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,claimed=new WeakSet();
 const local=freeze({x:3.60,z:-.05}),world=freeze({x:3.60,y:1.65,z:-23.05}),radius=.12;
 const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<=2e-6;
 const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const sceneOf=n=>{for(let p=n;p;p=p.parent)if(p.isScene)return p;return null;};
 const nodeParent=n=>n?.parentNode??n?.parentElement;
 function under(n,root){for(let p=n;p;p=p.parent)if(p===root)return true;return false;}
 const less=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
 function link({T,scene,cup,mount,walkerCamera,cameraInspector=g.ScienceHeatRailInspector,
   createSession,createControls,host={},reduced=()=>false}={}){
  const door=cup?.door,root=mount?.root,source=mount?.stage,rig=mount?.apparatus,anchor=mount?.anchor;
  const report=e=>{try{host.onFailure?.(e);}catch(_){}};
  if(!T?.Vector3||!scene?.isScene||!walkerCamera?.isPerspectiveCamera||
     (walkerCamera.parent&&sceneOf(walkerCamera)!==scene)||cup?.name!=='科学总馆'||cup.transactionalTransfer!==true||
     sceneOf(cup.anchor)!==scene||!Array.isArray(door?.rects)||!Object.isFrozen(door.rects)||
     typeof door.toWorld!=='function'||typeof door.classify!=='function'||!root?.isGroup||claimed.has(root)||
     sceneOf(root)!==scene||root!==mount.stationObject||root!==mount.desk?.root||source?.root!==rig?.root||
     !under(rig?.root,root)||!under(anchor,rig.root)||source.anchor!==anchor||!under(mount.desk.deck,root)||
     !Object.isFrozen(mount.physicalFootprint)||mount.physicalFootprint!==mount.desk.footprint||
     typeof mount.verify!=='function'||typeof source.getWorldAnchor!=='function'||typeof source.update!=='function'||
     typeof rig.accepts!=='function'||typeof createSession!=='function'||typeof createControls!=='function'||
     typeof cameraInspector?.create!=='function'||cameraInspector.seatRadius!==radius||
     !near(cameraInspector.seat?.x,world.x)||!near(cameraInspector.seat?.y,world.y)||!near(cameraInspector.seat?.z,world.z))return null;
  let disposed=false,disposing=false,installed=false,inspector,session,binding=null,station;
  const shape=s=>s?.solution?.ok===true&&s.frame?.ok===true&&s.params===s.solution.params&&
   Number.isFinite(s.t)&&s.frame.t===s.t&&typeof s.running==='boolean'&&s.solution.limitSec===s.limitSec&&
   [1,10].includes(s.speed)&&typeof s.reading?.a==='string'&&typeof s.reading?.b==='string'&&rig.accepts(s.solution,s.frame);
  const alive=()=>!disposed&&station?.door===cup.door&&sceneOf(root)===scene&&sceneOf(cup.anchor)===scene&&
   under(rig.root,root)&&under(anchor,rig.root)&&under(mount.desk.deck,root);
  function canActivate(){
   if(!alive())return false;
   try{return typeof host.canActivate!=='function'||host.canActivate(station)===true;}catch(e){report(e);return false;}
  }
  function paint(s){
   if(!alive()||s!==session.getState())return false;
   try{return source.update(s)===true;}catch(e){report(e);return false;}
  }
  const visual=freeze({root:source.root,anchor,anchors:source.anchors,probeRoots:source.probeRoots,
    getWorldAnchor:()=>source.getWorldAnchor(),update:paint});
  function clearActions(){
   if(disposed)return false;
   let cleared=false;
   try{cleared=host.cancelProbe?.(station)===true;}catch(e){report(e);}
   try{if(inspector?.active()){inspector.cancel();cleared=true;}}catch(e){report(e);}
   if(cleared)try{binding?.controls.setInspection?.({available:false,active:false,returning:false});}catch(e){report(e);}
   return cleared;
  }
  function suspend(){
   if(disposed||!session)return null;
   clearActions();
   const before=session.getState();
   if(!before.running)return before;
   const after=session.dispatch('pause');
   if(after?.running!==false||after.frame!==before.frame||after.solution!==before.solution){
    report(Error('Pausing the heat rail must retain the last accepted thermal frame.'));return null;
   }
   return after;
  }
  function releaseControl(b){
   if(!b)return;
   try{b.controls.setVisible(false);}catch(e){report(e);}
   try{b.controls.dispose?.();}catch(e){report(e);}
   try{if(nodeParent(b.controls.element)===b.parent)b.controls.element.remove();}catch(e){report(e);}
  }
  function bindControls(parent,onAction){
   if(!canActivate()||!parent?.ownerDocument?.createElement||typeof parent.append!=='function'||typeof onAction!=='function')return null;
   if(binding?.parent===parent&&nodeParent(binding.controls.element)===parent){binding.onAction=onAction;return binding.interface;}
   const provisional={parent,onAction};
   let controls,t,attached=false;
   try{
    t=parent.ownerDocument.createElement('div');
    // Build/validate in a detached wrapper. A failed dock constructor must
    // not leave an orphan or remove another station's currently mounted UI.
    controls=createControls(t,(...args)=>{
     if(binding!==provisional||controls?.element.hidden||!canActivate())return false;
     return provisional.onAction(...args);
    },{station,inspector,onExitFocus:host.onExitFocus});
    if(nodeParent(controls?.element)!==t||controls.element.hidden!==true||typeof controls.update!=='function'||
       typeof controls.setVisible!=='function')return null;
    if(controls.update(session.getState())===false)return null;
    parent.append(controls.element);attached=nodeParent(controls.element)===parent;if(!attached)return null;
   }catch(e){
    if(nodeParent(controls?.element)===parent)controls.element.remove();report(e);return null;
   }finally{
    if(!attached&&controls?.element&&nodeParent(controls.element)===t){
     try{controls.dispose?.();controls.element.remove();}catch(e){report(e);}
    }
   }
   const current=()=>!disposed&&binding===provisional&&nodeParent(controls.element)===parent;
   provisional.controls=controls;
   provisional.interface=freeze({element:controls.element,
     update(s){return current()&&alive()&&s===session.getState()&&controls.update(s)!==false;},
     setVisible(show){if(!current()||(show&&!canActivate()))return false;controls.setVisible(!!show);return true;},
     ...(typeof controls.setInspection==='function'?{setInspection(q){if(current())controls.setInspection(q);}}:{}),
     ...(typeof controls.setRecordStatus==='function'?{
       setRecordStatus(q){if(current())controls.setRecordStatus(q);},
       recordFieldsApplied(){return current()&&controls.recordFieldsApplied();},
       recordHudMatches(s){return current()&&controls.recordHudMatches(s);},
       recordHistoryOpen(){return current()&&controls.recordHistoryOpen();}
     }:{}),
     ...(typeof controls.openMaterial==='function'?{openMaterial(k){return current()&&canActivate()&&controls.openMaterial(k)===true;}}:{}),
     ...(typeof controls.backInspection==='function'?{backInspection(){return current()&&controls.backInspection();}}:{})});
   const old=binding;binding=provisional;releaseControl(old);
   return provisional.interface;
  }
  function dispose(){
   if(disposed||disposing)return false;
   disposing=true;
   try{suspend();}catch(e){report(e);}
   disposed=true;disposing=false;
   const old=binding;binding=null;releaseControl(old);claimed.delete(root);
   // The mount belongs to the caller: no removal of room objects/hull,
   // no ownership of the shared renderer or triggering any host move.
   return true;
  }
  claimed.add(root);
  try{
   if(!mount.verify())return null;
   const p=door.toWorld(local.x,local.z);
   if(!point(p)||!near(p.x,world.x)||!near(p.z,world.z)||door.classify(p)!=='inside')return null;
   const view=freeze({x:p.x,z:p.z}),where=source.getWorldAnchor();
   if(!point(where)||!Number.isFinite(where.y))return null;
   session=createSession({mount});
   if(typeof session?.getState!=='function'||typeof session.dispatch!=='function'||typeof session.tick!=='function'||
      !shape(session.getState())||session.getState().running)return null;
   inspector=cameraInspector.create(T,{modelRoot:rig.root,tabletop:mount.desk.deck,walkerCamera,reduced});
   if(!['canInspect','active','begin','leave','cancel','update'].every(k=>typeof inspector?.[k]==='function')||inspector.active())return null;
   station={name:'科学总馆',labName:'热沿着材料传过去',stationId:'science-heat-rail',door,view,anchor,stationObject:root,
     approach:door.approach,pitch:Math.atan2(where.y-world.y,less(where,view)),
     transactionalTransfer:true,pauseOnHide:true,benchReach:p=>alive()&&point(p)&&less(p,view)<=radius,
     createStage:()=>alive()?visual:null,createSession:()=>alive()?session:null,createControls:bindControls,
     cancelBenchAction:clearActions,suspend};
   installed=true;
   return freeze({station,door,inspector,physicalFootprint:mount.physicalFootprint,dispose});
  }catch(e){report(e);return null;}
  finally{if(!installed){try{if(inspector?.active?.())inspector.cancel?.();}catch(e){report(e);}claimed.delete(root);}}
 }
 return freeze({link,seat:world,seatRadius:radius});
});
