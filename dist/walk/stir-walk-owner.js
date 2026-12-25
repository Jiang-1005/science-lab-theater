/* One original stirring table, Session and withdrawn-by-default teaching dock.
 * A real scoped draw driver is injected by Walk. This owner neither draws nor
 * calculates time, changes a pose, registers a route or binds pointer input. */
(function(g,make){
 'use strict';const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirWalkOwner=api;
})(globalThis,function(){'use strict';
 const F=Object.freeze,claimed=new WeakSet(),steps=new Set(['stirA','stirB','seek','run','reset']),
  half=.12,id='science-stir-dissolve',title='搅拌与溶解快慢',gradeId='stir-dissolve';
 const method=(o,...keys)=>keys.every(k=>typeof o?.[k]==='function');
 const under=(o,r)=>{if(r)for(let p=o;p;p=p.parent)if(p===r)return true;return false;};
 const shown=o=>{if(o)for(let p=o;p;p=p.parent)if(p.visible===false)return false;return !!o;};
 const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const gap=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
 const within=(a,b)=>gap(a,b)<=half;
 const pristine=(stock,pair,core)=>!!stock&&!!pair&&Object.isFrozen(stock)&&Object.isFrozen(pair)&&
  stock.running===false&&stock.t===0&&pair.q?.ok===true&&pair.frame?.ok===true&&pair.frame.t===0&&pair.sourceTime===0&&
  ['stirA','stirB'].every(k=>Number.isInteger(core.DEFAULTS?.[k])&&stock.params?.[k]===core.DEFAULTS[k]&&pair.q.params?.[k]===core.DEFAULTS[k]);
 const valid=(action,value)=>action==='stirA'||action==='stirB'?
   (typeof value==='string'&&/^[0-3]$/u.test(value)||Number.isInteger(value)&&value>=0&&value<=3):
   action==='seek'?typeof value==='string'&&value.length<=12&&/^[0-9]{1,2}(?:\.[0-9]0*)?$/u.test(value)&&Number(value)<=60:
   value===undefined;
 function bind({T,scene,canvas,renderer,walkerCamera,viewport,cup,mount,mountAPI,modules,view,lesson,pitch,
   host,onBack,onView,onCancel,onExitFocus,statusParent:statusHome=null,driver}={}){
  const rig=mount?.stage?.root,desk=mount?.root,a=mount?.anchor,doc=canvas?.ownerDocument,door=cup?.door;
  if(!T?.Vector3||!scene?.isScene||!rig?.isGroup||!desk?.isGroup||rig!==mount.apparatus?.root||
     rig.parent!==desk||mount.stationObject!==desk||mount.stage.anchor!==a||a?.parent!==desk||
     !under(desk,scene)||!shown(rig)||claimed.has(mount)||!method(mountAPI,'isCertified')||
     !method(mount,'verify')||!method(mount.stage,'getWorldAnchor')||!doc||viewport?.ownerDocument!==doc||
     !viewport.contains?.(canvas)||renderer?.domElement!==canvas||walkerCamera?.isPerspectiveCamera!==true||
     cup?.name!=='科学总馆'||cup.transactionalTransfer!==true||!method(door,'classify','toWorld')||!point(view)||
     !Number.isFinite(pitch)||!Object.is(lesson,modules?.routes?.lesson)||lesson?.id!==gradeId||
     lesson.stationId!==id||lesson.title!==title||!method(modules.core,'sample','solve')||!method(modules.evidence,'reading')||
     !method(modules.session,'create')||!method(modules.controls,'build')||!method(driver,'bind')||
     typeof host!=='function'||typeof onBack!=='function'||typeof onCancel!=='function')return null;
  let session,station,port,binding=null,published=null,epoch=0,dead=false,registered=false,canceling=false,awake=false;
  function live(){
   try{return !dead&&mountAPI.isCertified(mount)===true&&rig.parent===desk&&under(desk,scene)&&
     mount.stage.root===rig&&mount.root===desk&&mount.anchor===a&&renderer.domElement===canvas;}
   catch(_){return false;}
  }
  const connected=(b=binding)=>!!b&&b===binding&&b.ui.element.parentNode===b.parent&&b.ui.element.isConnected===true&&
    b.ui.status.parentNode===b.status&&b.ui.status.isConnected===true;
  function scope(b=null){
   if(!live()||!registered||doc.hidden!==false||doc.visibilityState&&doc.visibilityState!=='visible'||canceling)return false;
   try{
    const situation=host();
    return !!situation&&situation.station===station&&situation.scene===scene&&situation.renderer===renderer&&
     situation.atBench===true&&situation.busy===false&&situation.traveling===false&&situation.menuOpen===false&&
     (!b||connected(b)&&b.entered&&b.ui.element.hidden===false&&situation.dock===b.ui.element);
   }catch(_){return false;}
  }
  function noReading(){
   published=null;
   try{binding?.ui.withdraw();}catch(_){}
  }
  function receipt(r){
   if(!r||!Object.isFrozen(r)||!Number.isFinite(r.timeMs)||r.timeMs<0||!scope(binding)||!binding||
      !shown(rig)||r.state!==session.getState()||r.render!==session.getRenderState())return false;
   const q=r.render;
   if(!Object.isFrozen(q)||q?.q?.ok!==true||q.frame?.ok!==true||r.state.t!==q.frame.t||
      mount.apparatus.solution!==q.q||mount.apparatus.frame!==q.frame||!Object.is(mount.apparatus.sourceTime,q.sourceTime))return false;
   try{return port.getPresented()===r;}catch(_){return false;}
  }
  function onPresent(r){
   let painted=false;
   try{painted=receipt(r)&&binding.ui.paint(r.state)===true;}catch(_){}
   if(!painted){
    noReading();
    // The enclosing real driver must withdraw/reject this receipt, not
    // manufacture an observed state because the button just requested it.
    throw new Error('No current visible stirring dock owns this draw.');
   }
   awake=true;published={r,b:binding,epoch};
  }
  function getPresented(){
   const p=published;
   if(p&&p.b===binding&&p.epoch===epoch&&receipt(p.r))return p.r;
   return null;
  }
  function repaintBench(){
   const proof=getPresented();
   if(!proof){noReading();return false;}
   try{
    if(binding.ui.paint(proof.state)===true)return true;
   }catch(_){}
   noReading();return false;
  }
  function cancel(reason='suspend'){
   // Existing Walk calls cancelBenchAction on consecutive outside-seat
   // RAFs and again when hiding a dock. Do not re-park on every such call.
   if(dead||!registered||canceling||!awake)return false;
   awake=false;canceling=true;epoch++;noReading();
   let ok=true;
   try{
    // Withdraw pointer/optical/scope ownership before the driver's
    // synchronous suspend restores the last genuinely presented pair.
    try{onCancel(station,reason);}catch(_){ok=false;}
    try{port.suspend(reason);}catch(_){ok=false;}
    // Failure to retire a driver is never permission to keep the simulation
    // running. A local pause is not a rendered sample or a clock advance.
    if(session.getState().running){session.dispatch('suspend');ok=false;}
    return ok;
   }finally{canceling=false;}
  }
  function requestBenchAction(action,value,expect){
   if(!binding||!scope(binding)){noReading();return false;}
   if(action==='back'){
    if(value!==undefined)return false;
    try{return onBack(station)===true;}catch(_){return false;}
   }
   if(!steps.has(action)||!valid(action,value))return false;
   const shown=getPresented();
   // The Session state object can be reused across two paused draws or
   // a rebind. The public path needs the whole exact presentation receipt.
   if(!shown||expect!==shown){if(!shown)noReading();return false;}
   const before=shown.state;
   if(action==='reset'&&before.t===0&&!before.running||action==='run'&&before.done)return false;
   let next;
   try{next=session.dispatch(action,value);}catch(_){return false;}
   if(!next||next===before)return false;
   noReading();
   try{if(port.rebase()!==true)cancel('action-rebase-denied');}
   catch(_){cancel('action-rebase-failed');}
   // A visible failure can pause it, but does not roll back an intentional
   // paused seek or a real teacher gear selection.
   return true;
  }
  function release(b,restore=false){
   if(!b)return;
   const focus=restore&&(b.ui.element.contains?.(doc.activeElement)||b.ui.status.contains?.(doc.activeElement));
   try{b.ui.setVisible(false);}catch(_){}
   try{b.ui.element.remove();}catch(_){}
   try{b.ui.status.remove();}catch(_){}
   if(focus)try{onExitFocus?.(station);}catch(_){}
  }
  function enter(b=binding){
   if(!connected(b)||!scope())return false;
   if(b.entered&&b.ui.element.hidden===false)return scope(b);
   epoch++;noReading();
   try{b.ui.setVisible(true);}catch(_){return false;}
   b.entered=b.ui.element.hidden===false;
   if(!scope(b)){
    b.entered=false;
    try{b.ui.setVisible(false);}catch(_){}
    return false;
   }
   awake=true;
   return true;
  }
  function setVisible(b,yes){
   if(!connected(b))return false;
   if(yes===true)return enter(b);
   if(b.entered||b.ui.element.hidden===false)cancel('dock-hidden');
   b.entered=false;
   try{b.ui.setVisible(false);return b.ui.element.hidden===true;}
   catch(_){return false;}
  }
  function createControls(parent){
   if(!scope()||!parent?.ownerDocument?.createElement||parent.ownerDocument!==doc||parent.isConnected!==true||
      statusHome&&(statusHome.ownerDocument!==doc||statusHome.isConnected!==true))return null;
   if(connected()&&binding.parent===parent)return binding.api;
   const stage=doc.createElement('div');let ui,b;
   try{
    ui=modules.controls.build({parent:stage,statusParent:stage,controls:session.controls,
     onView:typeof onView==='function'?(mode)=>{
      if(!b||!connected(b)||!scope(b)||!['front','rear','whole'].includes(mode))return false;
      return onView(mode)===true;
     }:null,
     onAction(action,value,expected){
      if(!b||!connected(b)||!scope(b))return false;
      if(action==='back')return requestBenchAction(action,value);
      const r=getPresented();
      return r&&expected===r.state?requestBenchAction(action,value,r):false;
     }});
    if(!ui?.element||!ui.status||ui.element.parentNode!==stage||ui.status.parentNode!==stage||
       ui.element.hidden!==true||ui.status.hidden!==true||!method(ui,'setVisible','paint','withdraw'))return null;
    // Keep accessibility status in the same measured dock unless Walk
    // supplies its own measured, connected status target.
    const status=statusHome??ui.element;
    parent.append(ui.element);status.append(ui.status);
    b={parent,status,ui,entered:false,api:null};
    b.api=F({element:ui.element,setVisible:yes=>setVisible(b,yes),update:()=>repaintBench()});
    const prev=binding;
    if(prev)cancel('dock-rebind');
    binding=b;epoch++;release(prev,true);return b.api;
   }catch(_){if(ui)release({ui});return null;}
  }
  function destroy(){
   if(dead||!registered)return false;
   // An actual late callback after destruction has no binding left to
   // target. The desk/renderer remain owned by the real Walk installer.
   dead=true;registered=false;epoch++;noReading();
   try{onCancel(station,'dispose');}catch(_){}
   try{port.dispose();}catch(_){}
   const old=binding;binding=null;release(old,true);claimed.delete(mount);
   return true;
  }
  claimed.add(mount);
  try{
   const expected=door.toWorld(modules.routes.seat.x,modules.routes.seat.z);
   if(!live()||!mount.verify()||!point(expected)||view.x!==expected.x||view.z!==expected.z||
      door.classify(view)!=='inside')return null;
   session=modules.session.create(modules.core,modules.evidence);
   if(!method(session,'getState','getRenderState','dispatch','previewTick','commitTick','discardTick')||
      !pristine(session.getState(),session.getRenderState(),modules.core))return null;
   station={name:'科学总馆',labName:title,stationId:id,door,view,pitch,anchor:a,stationObject:desk,transactionalTransfer:true,
    approach:door.approach,benchReach:p=>live()&&within(p,view)&&station.door.classify(p)==='inside',
    createStage:()=>live()?mount.stage:null,createSession:()=>live()?session:null,createControls,
    repaintBench,requestBenchAction,cancelBenchAction:()=>cancel('walk-cancel')};
   port=driver.bind({station,session,mount,mountAPI,scene,onPresent,onWithdraw:noReading});
   if(!method(port,'getPresented','rebase','suspend','dispose')||port.getPresented()!==null||!live())return null;
   registered=true;
   return F({station,session,enter,repaintBench,requestBenchAction,cancel,destroy,dispose:destroy,
    getDock:()=>connected()?binding.ui.element:null,ownerEpoch:()=>epoch,getPresented});
  }catch(_){return null;}
  finally{if(!registered){try{port?.dispose?.();}catch(_){}claimed.delete(mount);}}
 }
 return F({bind});
});
