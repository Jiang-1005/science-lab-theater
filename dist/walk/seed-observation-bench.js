/* One physical Science Hall table and one original observation notebook.
 * Rendering, pick receipts, route transactions and presentation live in the host. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedObservationBench=api;
})(globalThis,function(g){
 'use strict';
 const F=Object.freeze,claimed=new WeakSet(),id='science-seed-record',local=F({x:4.95,z:1.76}),radius=.12;
 const commands=new Set(['day','draft','save','remove','draft-conditions','conditions','fork','restore','example','manual']);
 const group=k=>k==='a'||k==='b',point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const distance=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
 const under=(o,r)=>{if(!r)return false;for(let n=o;n;n=n.parent)if(n===r)return true;return false;};
 const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
 const failure=F({ok:false,reason:'view-unavailable'});
 function link({T,scene,cup,mount,mountAPI=g.ScienceSeedMount,createSession,createControls,host={}}={}){
  const door=cup?.door,rig=mount?.stage?.root,root=mount?.root,anchor=mount?.anchor;
  if(!T?.Vector3||!scene?.isScene||!door?.toWorld||!door?.classify||
     cup?.name!=='科学总馆'||cup.transactionalTransfer!==true||!under(cup.anchor,scene)||
     mountAPI?.isCertified?.(mount)!==true||!root?.isGroup||claimed.has(root)||!under(root,scene)||
     rig!==mount.apparatus?.root||rig?.parent!==root||!under(anchor,root)||
     mount.stationObject!==root||mount.stage.anchor!==anchor||typeof mount.verify!=='function'||
     typeof createSession!=='function'||typeof createControls!=='function'||typeof host.canActivate!=='function')return null;
  let binding=null,session=null,station=null,disposed=false,lastApplied=null,installed=null;
  let selected=null,epoch=0,inspection=null,prepared=null,presented=null,mask=null;
  const seated=door.toWorld(local.x,local.z);
  if(!point(seated)||door.classify(seated)!=='inside')return null;
  const view=F({x:seated.x,z:seated.z});
  const pose=[root,rig,anchor].map(node=>{
   node.updateWorldMatrix(true,false);
   return [node,Array.from(node.matrixWorld.elements)];
  });
  function live(){
   return !disposed&&mountAPI.isCertified(mount)===true&&under(root,scene)&&under(cup.anchor,scene)&&
    rig.parent===root&&shown(rig)&&pose.every(([node,m])=>{
     node.updateWorldMatrix(true,false);return m.every((v,i)=>Math.abs(v-node.matrixWorld.elements[i])<1e-7);
    });
  }
  function inScope(){try{return live()&&host.canActivate(station)===true;}catch(_){return false;}}
  const attached=b=>!!b&&binding===b&&b.ui.element.parentNode===b.parent;
  const active=b=>attached(b)&&b.ui.element.hidden===false&&inScope();
  function revoke(){prepared=presented=null;}
  function maskObservations(hidden=!!session.getState().stale){
   if(hidden){
    if(!mask){
     // The authored wall/underside badges only identify A/B. Hide just the
     // factual bean and radicle groups, not the glass, substrate or table.
     mask=['a','b'].map(k=>{const n=mount.apparatus.trays[k].seeds;return [n,n.visible];});
     for(const [n] of mask)n.visible=false;
    }
   }else if(mask){
    for(const [n,visible] of mask)n.visible=visible;
    mask=null;
   }
  }
  function readTray(){
   const q=presented,ticket=session.getRenderState();
   return q&&!session.getState().stale&&active(binding)&&q.owner===station&&q.ticket===ticket&&q.tray===selected&&
    q.tray===inspection&&installed===mount.apparatus.frame&&inScope()?q:null;
  }
  function publicView(){
   return F({state:session.getState(),selected,inspection,epoch,readable:!!readTray()});
  }
  function update(b,retire=false){
   if(!active(b)){
    if(retire&&attached(b))b.ui.update(null,{retire,restoreFocus:false});
    return true;
   }
   return b.ui.update(session.getState(),{ticket:session.getRenderState(),retire})!==false&&b.ui.setView?.({
    tray:selected,near:inspection,available:session.getState().stale||host.nearPossible?.(station)===false?[]:['a','b'],readable:!!readTray(),
    look:host.look?.(station)||'front',busy:host.inspectionBusy?.(station)===true
   })!==false;
  }
  function paint(ticket=session.getRenderState()){
   if(!live()||ticket!==session.getRenderState()){revoke();return false;}
   if(lastApplied!==ticket||installed!==mount.apparatus.frame){
    revoke();
    if(mount.stage.update(ticket)!==true){lastApplied=installed=null;maskObservations(true);return false;}
    lastApplied=ticket;installed=mount.apparatus.frame;
   }
   maskObservations();return true;
  }
  const visual=F({root:rig,anchor,trays:mount.stage.trays,getWorldAnchor:mount.stage.getWorldAnchor,
   update:paint,setViewDirection:y=>live()&&mount.stage.setViewDirection(y)});
  function refreshStorage(){
   if(!live()||!session)return false;
   const before=session.getState(),ticket=session.getRenderState(),
    next=session.refreshStorage?.({defer:binding?.ui.hasLocalDraft?.()===true})??before,
    retire=!next.stale&&session.getRenderState()!==ticket;
   if(next!==before){
    epoch++;revoke();
    if(next.stale){maskObservations(true);endInspection();}
   }
   const painted=paint();
   if(!painted){
    if(active(binding)||retire&&attached(binding))binding.ui.update(null,{retire,restoreFocus:active(binding)});
    return false;
   }
   const ready=update(binding,retire);
   if(next!==before)try{host.onCommittedFrame?.(station,session.getRenderState(),inspection);}catch(_){}
   return ready;
  }
  function prepareDraw(k,ticket){
   if(session.getState().stale||!active(binding)||!group(k)||k!==inspection||k!==selected||ticket!==session.getRenderState()||!paint(ticket)){
    revoke();return null;
   }
   prepared=F({owner:station,tray:k,ticket,installed});return prepared;
  }
  function confirmDraw(receipt,k,proof){
   const next=receipt&&receipt===prepared&&!session.getState().stale&&active(binding)&&k===inspection&&k===selected&&
    k===receipt.tray&&receipt.ticket===session.getRenderState()&&receipt.installed===mount.apparatus.frame&&
    proof?.owner===station&&proof?.tray===k&&proof?.steady===true&&proof?.visible===true;
   prepared=null;presented=next?receipt:null;update(binding);return !!next;
  }
  function endInspection(){
   if(!inspection)return false;
   inspection=null;epoch++;revoke();
   try{host.onExitInspect?.(station);}catch(_){}
   update(binding);return true;
  }
  function cancelBenchAction(){
   const had=!!(selected||inspection);endInspection();selected=null;epoch++;
   try{host.cancelActions?.(station);}catch(_){}
   if(active(binding))update(binding);
   return had;
  }
  function choose(k){
   if(!group(k)||!active(binding)||!paint()||inspection)return false;
   if(selected!==k){selected=k;epoch++;revoke();}
   return update(binding);
  }
  function inspect(k=selected){
   if(session.getState().stale||!group(k)||!active(binding)||!paint()||inspection||selected!==k||
      typeof host.onInspect!=='function'||host.onInspect(station,k)!==true)return false;
   inspection=k;epoch++;revoke();return update(binding);
  }
  function chooseLook(which){
   if(session.getState().stale||!['front','back','whole','spatial'].includes(which)||!inspection||!active(binding)||
      host.onView?.(station,inspection,which)!==true)return false;
   epoch++;revoke();return update(binding);
  }
  function requestBenchAction(action,value,ticket){
   if(!active(binding)||!commands.has(action)||!paint())return failure;
   if(inspection&&['save','remove','draft'].includes(action)){
    const reading=readTray();
    if(!reading||value?.group!==reading.tray)return F({ok:false,reason:'unproven-tray'});
   }
   const prior=session.getRenderState(),wasStale=session.getState().stale;
   if(ticket!==undefined&&ticket!==prior)return F({ok:false,reason:'stale-view'});
   const result=session.dispatch(action,value,ticket);
   if(result.persistence==='changed'){refreshStorage();return result;}
   const stale=session.getState().stale,retire=result.rebased===true;
   if(session.getRenderState()!==prior||stale!==wasStale){
    epoch++;
    if(stale&&inspection)endInspection();
    if(!paint()){
     endInspection();
     if(retire)binding.ui.update(null,{retire,restoreFocus:false});
     binding.ui.setVisible(false);
     return failure;
    }
    try{host.onCommittedFrame?.(station,session.getRenderState(),inspection);}catch(_){}
   }
   update(binding,retire);return result;
  }
  function release(b){
   if(!b)return;
   try{b.ui.setVisible(false);b.ui.destroy?.();if(b.ui.element.parentNode===b.parent)b.ui.element.remove();}catch(_){}
  }
  function bind(parent){
   if(!inScope()||!parent?.ownerDocument?.createElement)return null;
   if(attached(binding)&&binding.parent===parent)return binding.api;
   const staging=parent.ownerDocument.createElement('div');
   let ui;
   try{
    ui=createControls({parent:staging,onAction:requestBenchAction,onTray:choose,onNear:k=>k===null?endInspection():inspect(k),onView:chooseLook,
     onExitFocus:()=>host.onExitFocus?.(station)});
    if(!ui?.element||ui.element.parentNode!==staging||ui.element.hidden!==true||
       !['setVisible','update'].every(k=>typeof ui[k]==='function'))return null;
    parent.append(ui.element);
    const b={ui,parent,api:null};
    b.api=F({element:ui.element,setVisible(visible){
     if(!attached(b))return false;
     if(visible!==true){cancelBenchAction();ui.setVisible(false);return ui.element.hidden===true;}
     if(!inScope()||!refreshStorage()||!paint()||ui.update(session.getState())===false)return false;
     ui.setVisible(true);return ui.element.hidden===false&&update(b);
    },update:()=>update(b)});
    const old=binding;cancelBenchAction();binding=b;release(old);
    return b.api;
   }catch(_){try{ui?.destroy?.();ui?.element?.remove();}catch(_){}return null;}
  }
  function dispose(){
   if(disposed)return false;
   cancelBenchAction();release(binding);binding=null;disposed=true;claimed.delete(root);return true;
  }
  claimed.add(root);
  try{
   const cert=mount.verify(),a=mount.stage.getWorldAnchor();
   if(!cert||!Number.isFinite(a?.y)||!Number.isFinite(cert.donorMinY+cert.donorMaxY)||
      distance(a,view)<=0||distance(a,view)>1.5)return null;
   session=createSession();
   if(!['getState','getRenderState','dispatch'].every(k=>typeof session?.[k]==='function')||!paint())return null;
   const targetY=(cert.donorMinY+cert.donorMaxY)/2;
   station={name:'科学总馆',labName:'种子萌发对照',stationId:id,door,view,anchor,stationObject:root,transactionalTransfer:true,
    approach:door.approach,pitch:Math.atan2(targetY-1.65,distance(a,view)),benchReach:p=>live()&&distance(p,view)<=radius&&station.door.classify(p)==='inside',
    createStage:()=>live()?visual:null,createSession:()=>live()?session:null,createControls:bind,
    repaintBench:()=>paint()&&update(binding),requestBenchAction,cancelBenchAction,refreshStorage,
    chooseTray:choose,inspectTray:inspect,chooseLook,endInspection,getView:publicView,prepareDraw,confirmDraw,readTray,revokeDraw:()=>{revoke();update(binding);}};
   return F({station,dispose});
  }catch(_){return null;}
  finally{if(!station)claimed.delete(root);}
 }
 return F({link,id,seat:local,seatRadius:radius});
});
