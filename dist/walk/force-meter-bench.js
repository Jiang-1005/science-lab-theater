/* Mounted spring scale lifecycle: no render loop, pointer ownership,
 * room-map edit, or separate teaching experience. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterBench=api;
})(globalThis,function(g){
 'use strict';
 const freeze=Object.freeze,claimed=new WeakSet();
 const local=freeze({x:-5.05,z:1.38}),world=freeze({x:-5.05,y:1.65,z:-21.62}),radius=.12;
 const targetKeys=['solution','needle','estimate','force','trim','zeroOffset','loadName','selectedCore'];
 const dockActions=new Set(['meter','selectLoad','trim-by','attach','detach','clear','check-reading']);
 const actions=new Set([...dockActions,'trim','reset','reveal']);
 const isNear=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=2e-6;
 const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const parentOf=n=>n?.parentNode??n?.parentElement;
 const own=(n,key)=>Object.hasOwn(n,key);
 function under(n,o){if(!o)return false;for(let p=n;p;p=p.parent)if(p===o)return true;return false;}
 function shown(n){for(let p=n;p;p=p.parent)if(p.visible===false)return false;return true;}
 function link({T,scene,cup,mount,walkerCamera,forceMountAPI=g.ScienceForceMeterMount,
  cameraInspector=g.ScienceForceMeterInspector,createSession,createControls,host={},reduced=()=>false}={}){
  const door=cup?.door,root=mount?.root,source=mount?.stage,rig=source?.root,anchor=mount?.anchor;
  const report=e=>{try{host.onFailure?.(e);}catch(_){}};
  if(!T?.Vector3||!scene?.isScene||typeof forceMountAPI?.isCertified!=='function'||forceMountAPI.isCertified(mount)!==true||
     !walkerCamera?.isPerspectiveCamera||(walkerCamera.parent&&!under(walkerCamera,scene))||
     cup?.name!=='科学总馆'||cup.transactionalTransfer!==true||!under(cup.anchor,scene)||
     !Array.isArray(door?.rects)||!Object.isFrozen(door.rects)||typeof door.toWorld!=='function'||typeof door.classify!=='function'||
     !root?.isGroup||claimed.has(root)||root!==mount.stationObject||root!==mount.desk?.root||root.parent?.name!=='science pavilion'||
     !under(root,scene)||rig!==mount.apparatus?.root||rig?.parent!==root||!under(mount.desk.deck,root)||
     !under(anchor,root)||anchor!==mount.desk.anchor||anchor!==source.anchor||
     !Object.isFrozen(mount.physicalFootprint)||mount.physicalFootprint!==mount.desk.footprint||
     typeof mount.verify!=='function'||typeof mount.apparatus?.accepts!=='function'||
     !['update','preview','getWorldAnchor','handlePosition','readingRisk'].every(k=>typeof source?.[k]==='function')||
     typeof cameraInspector?.create!=='function'||(cameraInspector.seatRadius!==undefined&&!isNear(cameraInspector.seatRadius,radius))||
     !['x','y','z'].every(k=>isNear(cameraInspector.seat?.[k],world[k]))||
     typeof createSession!=='function'||typeof createControls!=='function'||typeof host.canActivate!=='function')return null;
  const saved=[root,mount.desk.deck,rig,anchor].map(node=>{
   node.updateWorldMatrix(true,false);return {node,pose:Array.from(node.matrixWorld.elements)};
  });
  let disposed=false,claimedOk=false,closing=false,station,session,inspector,binding,lastApplied=null;
  const live=()=>!disposed&&forceMountAPI.isCertified(mount)===true&&station?.door===cup.door&&
   under(root,scene)&&under(cup.anchor,scene)&&rig.parent===root&&under(mount.desk.deck,root)&&under(anchor,root)&&
   shown(root)&&shown(rig)&&saved.every(({node,pose})=>{
    node.updateWorldMatrix(true,false);return pose.every((v,i)=>Math.abs(v-node.matrixWorld.elements[i])<=1e-7);
   });
  function inScope(){
   try{return live()&&!station.earthTrip&&host.canActivate(station)===true;}catch(e){report(e);return false;}
  }
  const publicOnly=q=>!!q&&q===session?.getState()&&Object.isFrozen(q)&&typeof q.visible==='boolean'&&
   typeof q.attached==='boolean'&&typeof q.attempted==='boolean'&&!targetKeys.some(k=>own(q,k));
  const trusted=t=>!!t&&t===session?.getRenderState()&&Object.isFrozen(t)&&Number.isSafeInteger(t.epoch)&&
   typeof t.selectedLoad==='string'&&!!mount.apparatus.accepts(t.solution);
  const mountedUI=b=>!!b&&b===binding&&parentOf(b.controls.element)===b.parent;
  const active=b=>mountedUI(b)&&b.controls.element.hidden===false&&session.getState().visible===true&&inScope();
  function presentUI(b,q,{pending=b?.pending??null}={}){
   if(!active(b)||!publicOnly(q)||![null,'pickup','unload','trim'].includes(pending))return false;
   // Update the dock with exactly the public ledger. No trial ticket, no
   // Core result, and not even a general spread of hidden mount state.
   try{
    const ok=b.controls.update(q,{pending})===true;
    if(ok)b.pending=pending;return ok;
   }catch(e){report(e);return false;}
  }
  function updateTrusted(ticket,{carried=false}={}){
   if(!live()||!trusted(ticket)||typeof carried!=='boolean')return false;
   // Only a real seated owner may move a specimen, and must invalidate
   // its presented ticket before the visual transport starts.
   if(carried&&(!active(binding)||session.getState().presented))return false;
   try{
    const ok=source.update(ticket.solution,{selectedLoad:ticket.selectedLoad,carried})===true;
    lastApplied=ok&&!carried?ticket:null;return ok;
   }catch(e){lastApplied=null;report(e);return false;}
  }
  const visual=freeze({root:rig,anchor,anchors:source.anchors,
   getWorldAnchor:()=>source.getWorldAnchor(),
   update:updateTrusted,
   preview(ticket,options){
    if(!active(binding)||!trusted(ticket)||!source.placement?.carried||session.getState().presented)return false;
    try{return source.preview(options)===true;}catch(e){report(e);return false;}
   },
   handlePosition:k=>live()?source.handlePosition(k):null,
   readingRisk:(ticket,direction)=>live()&&trusted(ticket)?source.readingRisk(ticket.solution,direction):null,
   get placement(){return live()?source.placement:null;}
  });
  function invalidatePresentation(){
   if(!live())return null;
   lastApplied=null;
   const t=session.invalidatePresentation();
   if(active(binding))presentUI(binding,session.getState());
   return t;
  }
  function markPresented(ticket,proof){
   if(!active(binding)||!trusted(ticket))return false;
   let allowed=false;
   try{
    allowed=lastApplied===ticket&&!source.placement?.carried&&!binding.pending&&proof?.steady===true&&proof?.readingPermitted===true&&
     (typeof host.canPresent!=='function'||host.canPresent(station,proof)===true);
   }catch(e){report(e);}
   if(!allowed){
    if(session.getState().presented)invalidatePresentation();
    return false;
   }
   if(!session.markPresented(ticket,{steady:true}))return false;
   if(presentUI(binding,session.getState()))return true;
   invalidatePresentation();return false;
  }
  function clearActions(hiding=false){
   if(disposed||closing)return false;
   closing=true;
   try{
    const before=session.getRenderState(),b=binding,ui=session.getState();
    let cleared=!!(b?.pending||source.placement?.carried);
    try{cleared=host.cancelActions?.(station)===true||cleared;}catch(e){report(e);}
    try{if(inspector.active()){inspector.cancel();cleared=true;}}catch(e){report(e);}
    if(b)b.pending=null;
    if(hiding&&ui.visible){
     lastApplied=null;session.setVisible(false);cleared=true;
    }else if((cleared||ui.visible)&&before===session.getRenderState()){
     // Blur/gesture cancel invalidates a prior reading even if the
     // visible original sample is already stationary.
     lastApplied=null;session.invalidatePresentation();
    }
    if(cleared||ui.visible)updateTrusted(session.getRenderState());
    if(!hiding&&active(b))presentUI(b,session.getState());
    return cleared||ui.visible;
   }finally{closing=false;}
  }
  function deactivate(b){
   if(!mountedUI(b))return false;
   clearActions(true);
   try{b.controls.setVisible(false);return b.controls.element.hidden===true;}catch(e){report(e);return false;}
  }
  function release(b){
   if(!b)return;
   try{if(b.controls.element.hidden===false)b.controls.setVisible(false);}catch(e){report(e);}
   try{b.controls.dispose?.();}catch(e){report(e);}
   try{if(parentOf(b.controls.element)===b.parent)b.controls.element.remove();}catch(e){report(e);}
  }
  const repaintBench=()=>{
   if(!live())return false;
   const b=binding;
   if(b?.pending||source.placement?.carried)return false;
   const ok=updateTrusted(session.getRenderState());
   if(active(b))presentUI(b,session.getState());
   return ok;
  };
  function requestBenchAction(action,value,ticket){
   const b=binding;
   if(!active(b)||!actions.has(action)||
      (ticket!==undefined&&!trusted(ticket))||(b.pending&&ticket===undefined)||
      (action==='check-reading'&&(!session.getState().recordable||ticket!==undefined)))return false;
   const before=session.getRenderState();
   const q=session.dispatch(action,value,ticket);
   if(!publicOnly(q))return false;
   if(session.getRenderState()!==before){
    if(!(action==='trim'&&b.pending==='trim'&&ticket!==undefined))b.pending=null;updateTrusted(session.getRenderState());
   }
   presentUI(b,q);return q;
  }
  function bind(parent,onAction){
   if(!inScope()||!parent?.ownerDocument?.createElement||typeof parent.append!=='function'||typeof onAction!=='function')return null;
   if(binding?.parent===parent&&mountedUI(binding)){binding.onAction=onAction;return binding.api;}
   const b={parent,onAction,pending:null};
   let temp,c,added=false;
   const lens=view=>{
    if(!active(b)||b.pending||typeof host.onLens!=='function')return false;
    try{return host.onLens(station,view)===true;}catch(e){report(e);return false;}
   };
   try{
    temp=parent.ownerDocument.createElement('div');
    c=createControls(temp,(a,v)=>{
     if(!active(b)||b.pending||!dockActions.has(a))return false;
     // The Walk callback may return a private object; the dock still
     // receives only the trusted public state (or an explicit rejection).
     try{return b.onAction(a,v)===false?false:publicOnly(session.getState())?session.getState():false;}
     catch(e){report(e);return false;}
    },{options:session.options,onLens:lens,onExitFocus:host.onExitFocus});
    if(parentOf(c?.element)!==temp||c.element.hidden!==true||!['update','setVisible','setLens','backLens'].every(k=>typeof c[k]==='function'))return null;
    parent.append(c.element);added=parentOf(c.element)===parent;if(!added)return null;
   }catch(e){
    if(parentOf(c?.element)===parent)c.element.remove();report(e);return null;
   }finally{
    if(!added&&c?.element&&parentOf(c.element)===temp){try{c.dispose?.();c.element.remove();}catch(e){report(e);}}
   }
   b.controls=c;
   b.api=freeze({element:c.element,
    update(q,opts){return presentUI(b,q,opts);},
    setVisible(show){
     if(!mountedUI(b))return false;
     if(show!==true)return deactivate(b);
     if(!inScope())return false;
     if(active(b))return presentUI(b,session.getState());
     try{
      const ui=session.setVisible(true);
      if(!publicOnly(ui)||!updateTrusted(session.getRenderState())||c.update(ui,{pending:null})!==true){
       deactivate(b);return false;
      }
      b.pending=null;c.setVisible(true);
      if(c.element.hidden!==false){deactivate(b);return false;}
      return true;
     }catch(e){report(e);deactivate(b);return false;}
    },
    setLens(options){
     if(!active(b))return false;
     try{c.setLens(options);return true;}catch(e){report(e);return false;}
    },
    backLens(){
     if(!active(b))return false;
     try{return c.backLens()===true;}catch(e){report(e);return false;}
    }});
   const prior=binding;
   if(prior)deactivate(prior);
   binding=b;release(prior);return b.api;
  }
  function dispose(){
   if(disposed||closing)return false;
   clearActions(true);disposed=true;
   const old=binding;binding=null;release(old);claimed.delete(root);return true;
  }
  claimed.add(root);
  try{
   const certificate=mount.verify();
   if(!certificate||!Number.isFinite(certificate.donorMinY)||!Number.isFinite(certificate.donorMaxY)||
    certificate.donorMaxY<=certificate.donorMinY)return null;
   const position=door.toWorld(local.x,local.z),aim=source.getWorldAnchor();
   // The real deck datum is the station anchor. Normal arrival looks at
   // the actual donor center above it, not down into the bare tabletop.
   const visualCenterY=(certificate.donorMinY+certificate.donorMaxY)*.5;
   if(!point(position)||!isNear(position.x,world.x)||!isNear(position.z,world.z)||door.classify(position)!=='inside'||
     !point(aim)||!Number.isFinite(aim.y))return null;
   const view=freeze({x:position.x,z:position.z});
   session=createSession();
   if(!['getState','getRenderState','dispatch','setVisible','markPresented','invalidatePresentation'].every(k=>typeof session?.[k]==='function')||
    !session.options||!publicOnly(session.getState())||session.getState().visible||!trusted(session.getRenderState()))return null;
   inspector=cameraInspector.create(T,{modelRoot:rig,tabletop:mount.desk.deck,walkerCamera,reduced});
   if(!['canInspect','available','begin','setView','orbit','update','measure','leave','cancel','active','interactive','camera'].every(k=>typeof inspector?.[k]==='function')||
     inspector.active())return null;
   station={name:'科学总馆',labName:'弹簧测力计',stationId:'science-force-meter',door,view,anchor,stationObject:root,
    transactionalTransfer:true,approach:door.approach,pitch:Math.atan2(visualCenterY-world.y,distance(aim,view)),
    benchReach:p=>live()&&point(p)&&distance(p,view)<=radius,
    createStage:()=>live()?visual:null,createSession:()=>live()?session:null,createControls:bind,repaintBench,
    requestBenchAction,cancelBenchAction:()=>clearActions(),invalidatePresentation,markPresented};
   claimedOk=true;
   return freeze({station,inspector,physicalFootprint:mount.physicalFootprint,dispose});
  }catch(e){report(e);return null;}
  finally{
   if(!claimedOk){try{inspector?.cancel?.();}catch(_){}claimed.delete(root);}
  }
 }
 return freeze({link,seat:world,seatRadius:radius});
});
