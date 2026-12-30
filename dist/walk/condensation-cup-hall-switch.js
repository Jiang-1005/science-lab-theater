/* Local same-desk virtual lesson selection. The existing walker owns the one
 * camera/renderer and its frame receipt; original virtual parameters, same-scene near, and explicitly saved modeled comparisons. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCondensationCupHallSwitch=api;})(globalThis,function(){
'use strict';
function install({mount,room,host,document:doc,scope,capture,focus,retireInput,parameters,core,nearAPI,T,camera,region,onLayoutRestore,recordsAPI}={}){
 if(!mount?.verify()||!room||!host?.append||!doc?.createElement||typeof scope!=='function'||typeof capture!=='function'||!parameters?.create||!nearAPI?.create||!recordsAPI?.create)return null;
 const logic=parameters.create(core);if(!logic)return null;let parameterState=logic.initial,intent=null,recordCache=null,recordRevoked=null;const records=recordsAPI.create();
 const toggle=doc.createElement('button');toggle.id='condensation-cup-switch';toggle.type='button';toggle.className='condensation-cup-switch';toggle.hidden=true;toggle.disabled=true;host.append(toggle);
 let cold=false,paintedCold=false,pending=false,retired=false,receipt=null,paintedNear=null,finderIntent=null,directoryResume=null;
 const parameterPanel=parameters.build({doc,host,logic,onAction:parameterAction});if(!parameterPanel){toggle.remove();return null;}
 const near=nearAPI.create({T,mount,camera,region,document:doc,host,parameters:parameterPanel.panel,
   canUse:()=>frameReady(),sectionReveal:()=>changeSectionReveal(),changed:()=>{pending=true;receipt=null;intent=null;paint();},focusRoot:focus,onLayoutRestore});
 if(!near){parameterPanel.dispose();toggle.remove();return null;}
 const recordUI=recordsAPI.build({doc,panel:parameterPanel.panel,actions:parameterPanel.actions,store:records,save:saveRecord,clear:clearRecords,onReview:()=>{recordCache=null;recordRevoked=receipt;paint();}});
 if(!recordUI){near.dispose();parameterPanel.dispose();toggle.remove();return null;}
 const local=()=>!retired&&scope()&&!!room.controls?.element&&room.session?.getState()?.view==='front';
 // A directory may offer this physical seat, but its modal pauses rendering
 // and invalidates the ordinary receipt. Entry receives no model authority
 // until the first exact old-world draw after closing that modal.
 function finderAvailable(){
  return !retired&&!cold&&!pending&&!paintedCold&&!near.active&&!finderIntent&&scope(true)&&room.controls?.element.hidden===false&&
   room.session?.getState()?.view==='front'&&mount.verify()&&!mount.active&&capture()!==null;
 }
 function sameFinder(f,s,after=false){
  return !!f&&!!s&&local()&&!cold&&!pending&&!paintedCold&&!near.active&&room.controls.element.hidden===false&&mount.verify()&&!mount.active&&
   room.session.getState()===f.old&&room.stage?.view()?.solution===f.solution&&s.scene===f.scene&&s.renderer===f.renderer&&s.camera===f.camera&&s.gl===f.gl&&
   s.layout===f.layout&&s.frame===f.frame+(after?1:0)&&s.camera.matrixWorld.equals(f.world)&&s.camera.projectionMatrix.equals(f.lens);
 }
 function queueFinder(){
  if(!finderAvailable()||!local())return false;
  const s=capture(),old=room.session.getState(),solution=room.stage?.view()?.solution;
  if(!s||!solution||solution.paramsExact?.depth!==old.depthExact)return false;
  s.camera.updateMatrixWorld(true);
  finderIntent={...s,old,solution,world:s.camera.matrixWorld.clone(),lens:s.camera.projectionMatrix.clone()};return true;
 }
 function cancelFinder(){const active=!!finderIntent;finderIntent=null;return active;}
 // Browsing is not a new lesson selection. A one-shot continuation owns no
 // control or record authority of its own; it must take the original old-world
 // receipt and finder route, then complete a real new cold-world draw.
 function sameDirectoryResume(b,s,after=false){
  return !!b&&!!s&&!retired&&doc.hasFocus?.()!==false&&scope(b.phase==='browse'||b.phase==='closing')&&
   room.session?.getState()===b.old&&room.stage?.view()?.solution===b.solution&&parameterState===b.parameters&&mount.verify()&&!near.active&&
   s.scene===b.scene&&s.renderer===b.renderer&&s.camera===b.camera&&s.gl===b.gl&&s.layout===b.layout&&s.frame===b.frame+(after?1:0)&&
   s.camera.matrixWorld.equals(b.world)&&s.camera.projectionMatrix.equals(b.lens);
 }
 function releaseDirectoryDraw(b){
  const release=b?.release;if(!release)return false;b.release=null;return release();
 }
 function cancelDirectoryResume(){
  const b=directoryResume;directoryResume=null;if(!b)return false;
  releaseDirectoryDraw(b);if(b.phase==='finder')cancelFinder();if(b.phase==='cold'&&cold)suspend();return true;
 }
 function openDirectory(){
  const s=capture(),old=room.session?.getState(),solution=room.stage?.view()?.solution;
  const b=!retired&&!near.active&&!near.held&&frameReady()&&doc.hasFocus?.()!==false&&s&&solution&&solution.paramsExact?.depth===old.depthExact?
   {...s,old,solution,parameters:parameterState,world:s.camera.matrixWorld.clone(),lens:s.camera.projectionMatrix.clone(),phase:'browse'}:null;
  suspend();if(b)directoryResume=b;return !!b;
 }
 function markDirectoryCancel(){
  const b=directoryResume;if(!b||b.phase!=='browse'||!sameDirectoryResume(b,capture())){cancelDirectoryResume();return false;}
  b.phase='closing';return true;
 }
 function closeDirectoryCancel(){
  const b=directoryResume;if(!b||b.phase!=='closing'||!local()||!sameDirectoryResume(b,capture())){cancelDirectoryResume();return false;}
  b.phase='old';return true;
 }
 function directoryDismissed(){if(directoryResume?.phase==='browse')cancelDirectoryResume();}
 function armDirectoryDraw(t){
  const b=directoryResume;if(!b||!['old','finder','cold'].includes(b.phase))return;
  if(b.prepared||!sameDirectoryResume(b,capture())||t.cold!==(b.phase==='cold')||!t.local||t.old!==b.old){cancelDirectoryResume();return;}
  b.prepared=t;b.ended=0;b.ok=true;
  b.release=borrow(t.scene,'onAfterRender',(original,self,args)=>{
   const v=Reflect.apply(original,self,args),s=capture();
   if(directoryResume!==b||self!==t.scene||args[0]!==t.renderer||args[1]!==t.scene||args[2]!==t.camera||!sameDirectoryResume(b,s,true)||!(s.triangles>0))b.ok=false;
   b.ended++;return v;
  });
  if(!b.release)cancelDirectoryResume();
 }
 function finishDirectoryDraw(b,t,s){
  return !!b&&directoryResume===b&&b.prepared===t&&b.ended===1&&b.ok&&sameDirectoryResume(b,s,true)&&releaseDirectoryDraw(b);
 }
 function controlVisible(v){const c=room.controls;if(c&&c.element.hidden===v){if(v){const state=room.session.getState();c.update({...state,inspectView:state.view==='front'?'original':state.view});}c.setVisible(v);}}
 function matches(t){const s=capture();return !!t&&!!s&&s.scene===t.scene&&s.renderer===t.renderer&&s.camera===t.camera&&s.gl===t.gl&&s.layout===t.layout&&s.frame===t.frame&&
   s.camera.matrixWorld.equals(t.world)&&s.camera.projectionMatrix.equals(t.lens)&&room.session.getState()===t.old;}
 function ready(){return local()&&!cold&&!pending&&!paintedCold&&!!receipt&&!receipt.cold&&matches(receipt)&&room.controls.element.hidden===false&&mount.verify();}
 function currentModel(s){
  if(!mount.active||!parameters.same(mount.solution,s.q))return false;
  if(near.section){const f=near.section,id=f.id,k=id.toLowerCase(),part=mount.apparatus.sectionRoot(id),q=s.q.cups.find(c=>c.id===id),beads=part?.getObjectByName('condensation-cup-section-beads-'+k);
   return !!q&&mount.section===id&&part===f.part&&part.visible&&!!beads&&beads.visible===(s.revealed&&q.state==='droplets')&&['A','B'].every(key=>!mount.apparatus.cupRoot(key)?.visible&&(key===id||mount.apparatus.sectionRoot(key)?.visible!==true));}
  if(mount.section)return false;
  return s.q.cups.every(c=>{const cup=mount.apparatus.cupRoot(c.id),drops=cup?.getObjectByName('condensation-cup-droplets-'+c.id.toLowerCase());return !!cup&&cup.visible===true&&!!drops&&drops.visible===(s.revealed&&c.state==='droplets');});
 }
 function frameReady(){return local()&&cold&&paintedCold&&!pending&&room.controls.element.hidden&&receipt?.cold&&receipt.parameters===parameterState&&receipt.near===near.version&&matches(receipt)&&currentModel(parameterState);}
 function focused(){return near.active&&!near.section&&!!near.pose.focus;}
 function focusCurrent(fresh=false){if(!focused())return true;const d=receipt?.focusEvidence;if(!d||!near.observable||near.surface()?.key!==d.surface)return false;return !fresh||near.sameFocusEvidence(d,near.focusEvidence(d));}
 function currentParameters(fresh=false){return frameReady()&&!near.section&&near.observable&&focusCurrent(fresh);}
 function sectionCurrent(fresh=false){const d=receipt?.sectionEvidence;if(!near.section||!frameReady()||!near.observable||!d)return false;if(!fresh)return true;const v=near.sectionEvidence();return !!v&&v.part===d.part&&v.id===d.id&&v.macro===d.macro&&v.surface===d.surface&&v.glass===d.glass&&v.liquid===d.liquid&&v.bead===d.bead&&v.wet===d.wet;}
 function changeSectionReveal(){if(near.held)return false;if(!sectionCurrent(true)){receipt=null;intent=null;pending=true;paint();return false;}const next=logic.propose(parameterState,'reveal');
  if(!next||!mount.update(parameters.params(next.q),{revealed:next.revealed})||!currentModel(next))return false;
  parameterState=next;pending=true;receipt=null;intent=null;paint();return true;}
 function samePoint(a,b){return a?.id===b?.id&&a?.name===b?.name&&a?.wallDrop===b?.wallDrop&&a?.point?.length===3&&b?.point?.length===3&&a.point.every((v,i)=>Math.abs(v-b.point[i])<1e-6);}
 function pairFrame(s){
  if(!cold||!parameterState.revealed||near.active&&(near.pose.focus||!near.observable)||near.held||records.reason(parameterState)!=='记一组当前模型条件')return null;const layout=near.surface()?.key;if(!layout)return null;
  const k=[layout,near.version,...s.camera.matrixWorld.elements,...s.camera.projectionMatrix.elements].join('|');
  const prior=recordCache?.key===k&&recordCache.state===parameterState?recordCache.evidence:null;
  // Recast even a cached positive point on every actual frame. The cache
  // only chooses the starting ray, never supplies a previous authority.
  recordCache={key:k,state:parameterState,evidence:near.pairEvidence(parameterState.q,prior)};return recordCache.evidence;
 }
 // A comparison row describes the two actual ray-hit source meshes, not
 // merely a new frame of the room. Borrow only this renderer for the one
 // original scene draw and only this GL context while either mesh draws.
 let recordDraw=null;
 const sameDescriptor=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
 function borrow(owner,name,fn){
  const original=owner?.[name],own=Object.getOwnPropertyDescriptor(owner,name);
  if(typeof original!=='function'||own&&!Object.hasOwn(own,'value'))return null;
  const wrapper=function(...args){return fn(original,this,args);};
  const desc=own?{...own,value:wrapper}:{value:wrapper,writable:true,enumerable:false,configurable:true};
  try{Object.defineProperty(owner,name,desc);}catch(_){return null;}
  if(owner[name]!==wrapper)return null;
  return ()=>{try{
   if(!sameDescriptor(desc,Object.getOwnPropertyDescriptor(owner,name)))return false;
   if(own)Object.defineProperty(owner,name,own);else if(!Reflect.deleteProperty(owner,name))return false;
   return owner[name]===original&&sameDescriptor(own,Object.getOwnPropertyDescriptor(owner,name));
  }catch(_){return false;}};
 }
 function closeRecordDraw(){const d=recordDraw;recordDraw=null;if(d?.release){const release=d.release;d.release=null;d.ok=release()&&d.ok;}return d;}
 function recordPart(h){
  const cup=mount.apparatus.cupRoot(h.id),objects=[];
  cup?.traverse(o=>{if(o.name===h.name)objects.push(o);});
  const o=objects.length===1?objects[0]:null,g=o?.geometry,m=o?.material,pos=g?.attributes?.position,index=g?.index,total=index?.count??pos?.count,instances=o?.isInstancedMesh?o.count:1;
  if(!o?.isMesh||o.userData.cupId!==h.id||!!o.userData.wallDrop!==h.wallDrop||!g||!pos||!Number.isSafeInteger(total)||total<=0||total%3||g.drawRange.start!==0||g.drawRange.count<total||
     !Number.isSafeInteger(instances)||instances<1||!m||Array.isArray(m)||m.visible!==true||m.colorWrite!==true||!(m.opacity>0)||m.wireframe)return null;
  o.updateWorldMatrix(true,false);
  const passes=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?[T.BackSide,T.FrontSide]:[m.side];
  return {h,o,g,m,pos,index,total,instances,calls:0,passes,matrix:o.matrixWorld.clone(),side:m.side,opacity:m.opacity,transparent:m.transparent,forceSinglePass:m.forceSinglePass,pv:pos.version,iv:index?.version};
 }
 function sameRecordPart(p,side=p.side){
  const {o,g,m,pos,index}=p;
  for(let a=o;a;a=a.parent)if(!a.visible)return false;
  o.updateWorldMatrix(true,false);
  return o.geometry===g&&o.material===m&&o.userData.cupId===p.h.id&&o.name===p.h.name&&!!o.userData.wallDrop===p.h.wallDrop&&
   g.attributes.position===pos&&g.index===index&&pos.version===p.pv&&index?.version===p.iv&&(index?.count??pos.count)===p.total&&g.drawRange.start===0&&g.drawRange.count>=p.total&&
   (o.isInstancedMesh?o.count:1)===p.instances&&m.visible===true&&m.colorWrite===true&&m.opacity===p.opacity&&m.transparent===p.transparent&&m.forceSinglePass===p.forceSinglePass&&!m.wireframe&&m.side===side&&o.matrixWorld.equals(p.matrix);
 }
 function recordPrimitive(t,p,draw){
  const gl=t.gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,renderer=t.renderer,undo=[];
  let active=true,ok=true,calls=0,completed=0,returned=false,value;
  const name=p.o.isInstancedMesh?(p.index?'drawElementsInstanced':'drawArraysInstanced'):(p.index?'drawElements':'drawArrays');
  function verify(k,self,a){
   calls++;
   try{
    const bytes=p.index?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes],inst=p.o.isInstancedMesh,
     primitive=k===name&&(p.index?a.length===(inst?5:4)&&a[1]===p.total&&type!==undefined&&a[2]===type&&a[3]===0:a.length===(inst?4:3)&&a[1]===0&&a[2]===p.total)&&(!inst||a.at(-1)===p.instances);
    const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),box=gl.isEnabled(gl.SCISSOR_TEST)?gl.getParameter(gl.SCISSOR_BOX):null;
    if(self!==gl||a[0]!==gl.TRIANGLES||!primitive||renderer.getContext?.()!==gl||gl.isContextLost?.()!==false||renderer.getRenderTarget?.()!==null||
      gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||!vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==w||vp[3]!==h||
      !mask||mask.length!==4||!Array.from(mask).every(x=>x===true)||box&&(box.length!==4||box[0]>0||box[1]>0||box[0]+box[2]<w||box[1]+box[3]<h))ok=false;
   }catch(_){ok=false;}
  }
  try{
   for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    if(typeof gl[k]!=='function'){if(k===name||!k.endsWith('Instanced'))ok=false;continue;}
    const release=borrow(gl,k,(original,self,a)=>{
     if(active)verify(k,self,a);let done=false;
     try{const r=Reflect.apply(original,self,a);done=true;return r;}finally{if(active){if(done)completed++;else ok=false;}}
    });
    if(release)undo.push(release);else ok=false;
   }
   value=draw();returned=true;
  }finally{active=false;for(const release of undo.reverse())if(!release())ok=false;}
  return {value,ok:returned&&ok&&calls===1&&completed===1};
 }
 function armRecordDraw(t){
  closeRecordDraw();
  if(!t.evidence)return;
  const renderer=t.renderer,parts=[recordPart(t.evidence.a),recordPart(t.evidence.b)];
  if(parts.some(p=>!p)||parts[0].o===parts[1].o)return;
  const d={t,parts,release:null,ok:true,done:false};recordDraw=d;
  d.release=borrow(renderer,'render',(render,self,args)=>{
   const current=recordDraw===d,release=d.release;d.release=null;
   if(!release?.())d.ok=false;
   if(!current||self!==renderer||args[0]!==t.scene||args[1]!==t.camera||!d.ok)return Reflect.apply(render,self,args);
   const restore=borrow(renderer,'renderBufferDirect',(direct,owner,a)=>{
    const [camera,scene,g,m,o,group]=a,p=parts.find(x=>x.o===o);
    if(!p)return Reflect.apply(direct,owner,a);
    const side=p.passes[p.calls],before=renderer.info?.render?.triangles,valid=owner===renderer&&scene===t.scene&&camera===t.camera&&
      g===p.g&&m===p.m&&group===null&&side!==undefined&&sameRecordPart(p,side)&&renderer.info?.render?.frame===t.frame+1&&Number.isSafeInteger(before);
    const r=recordPrimitive(t,p,()=>Reflect.apply(direct,owner,a));
    if(!valid||!r.ok||renderer.info?.render?.triangles-before!==p.total/3*p.instances||!sameRecordPart(p,side))d.ok=false;
    p.calls++;return r.value;
   });
   if(!restore){d.ok=false;return Reflect.apply(render,self,args);}
   try{const value=Reflect.apply(render,self,args);d.done=true;return value;}
   finally{if(!restore())d.ok=false;}
  });
  if(!d.release){d.ok=false;recordDraw=null;}
 }
 function recordSubmitted(t,s){
  const d=closeRecordDraw();
  return !!(d&&d.t===t&&d.done&&d.ok&&s&&s.frame===t.frame+1&&d.parts.every(p=>p.calls===p.passes.length&&sameRecordPart(p)));
 }
 function eligibleRecord(){return currentParameters()&&!near.held&&parameterState.revealed&&!(near.active&&near.pose.focus)&&!!receipt?.evidence&&receipt!==recordRevoked&&near.surface()?.key===receipt.evidence.surface&&records.reason(parameterState)==='记一组当前模型条件';}
 function saveRecord(){
  if(!eligibleRecord()){recordRevoked=receipt;recordCache=null;paint();return false;}const r=receipt,actual=near.pairEvidence(parameterState.q,r.evidence);
  if(!actual||actual.surface!==r.evidence.surface||!samePoint(actual.a,r.evidence.a)||!samePoint(actual.b,r.evidence.b)||!eligibleRecord()||receipt!==r){recordRevoked=r;recordCache=null;paint();return false;}
  const ok=records.save(parameterState,actual,r.frame);paint();return ok;
 }
 function clearRecords(){if(near.section||!frameReady()||near.held||!parameterState.revealed)return false;const ok=records.clear();paint();return ok;}
 function coalesce(fresh=false){if(near.section||!local()||!cold||!pending||!room.controls.element.hidden||!intent||!matches(intent.lease)||!currentModel(parameterState))return null;
  if(focused()){const d=intent.lease.focusEvidence;if(!d||near.surface()?.key!==d.surface)return null;if(fresh){const v=near.focusEvidence(d);if(!v||d.id!==v.id||d.type!==v.type||d.part!==v.part||d.surface!==v.surface)return null;}}return intent.key;}
 function parameterAction(action,value){
  if(near.held)return false;
  if(near.section)return false;
  const range=parameters.fields.includes(action),fresh=currentParameters(true),key=coalesce(true);
  if(!fresh&&(!range||key!==action)){
   // An actually occluded single object cannot regain the withdrawn read
   // authority simply because a blocker was removed before a new draw.
   if(focused()&&frameReady()&&receipt?.focusEvidence)receipt={...receipt,focusEvidence:null};paint();return false;}
  const next=logic.propose(parameterState,action,value);if(!next)return false;if(next===parameterState)return true;
  if(!mount.update(parameters.params(next.q),{revealed:next.revealed})||!currentModel(next)){suspend();return false;}
  const base=fresh?receipt:intent.lease;parameterState=next;intent=range?{key:action,lease:base}:null;
  pending=true;receipt=null;paint();return true;
 }
 function paint(){
  if(retired)return;
  const v=local(),show=v&&(cold||pending||!room.controls.element.hidden);
  if(!show&&doc.activeElement===toggle)focus?.();
  const disabled=!v||(!cold&&!ready()),label=cold?'返回倒扣杯':'杯壁凝结',aria=cold?'返回同台倒扣杯':'在同一实验台切换到杯壁凝结',pressed=String(cold&&paintedCold&&!pending);
  if(toggle.hidden===show)toggle.hidden=!show;if(toggle.disabled!==disabled)toggle.disabled=disabled;
  if(toggle.textContent!==label)toggle.textContent=label;if(toggle.getAttribute('aria-label')!==aria)toggle.setAttribute('aria-label',aria);
  if(toggle.getAttribute('aria-pressed')!==pressed)toggle.setAttribute('aria-pressed',pressed);
  const current=frameReady(),cut=!!near.section,live=current&&!cut&&near.observable&&focusCurrent(),continued=coalesce(),blocked=current&&!cut&&!live;parameterPanel.paint(parameterState,{shown:v&&cold,ready:live,section:cut,obscured:blocked&&near.pose.focus?.type==='meter'?'测温片正面未完整可读，转回正面':cut?current&&!near.observable:blocked,enabled:near.held?[]:live?parameters.fields:continued?[continued]:[]});near.paint(v&&cold,current);
  if(cut){const reveal=near.ui.querySelector?.('#cold-near-section-reveal');if(reveal){reveal.disabled=!sectionCurrent()||near.held;reveal.textContent=parameterState.revealed?'隐藏结果':'看结果';}}
  const mayRecord=eligibleRecord(),why=records.reason(parameterState),reason=mayRecord?why:!parameterState.revealed?why:near.active&&near.pose.focus?'返回双杯视角再记录':!current?'先呈现同一画面':why!=='记一组当前模型条件'?why:'需双杯可见源证据';
  recordUI.paint({visible:v&&cold&&!cut,revealed:parameterState.revealed,ready:mayRecord,reason,clearReady:current&&!near.held&&parameterState.revealed});
 }
 function suspend(){
  if(retired)return false;
  const b=directoryResume;directoryResume=null;releaseDirectoryDraw(b);
  closeRecordDraw();cancelFinder();receipt=null;intent=null;recordCache=null;recordRevoked=null;near.cancel();if(near.active)near.end(false);
  if(cold){mount.hide();cold=false;pending=true;controlVisible(false);retireInput?.();}
  paint();return true;
 }
 function request(){
  cancelDirectoryResume();cancelFinder();if(retired||!local())return false;
  if(cold){suspend();focus?.();return true;}
  if(!ready()||!mount.show(parameters.params(parameterState.q),{revealed:parameterState.revealed}))return false;
  if(!currentModel(parameterState)){mount.hide();return false;}
  cold=true;pending=true;receipt=null;intent=null;controlVisible(false);retireInput?.();focus?.();paint();return true;
 }
 toggle.addEventListener('click',request);
 function sync(){
  if(retired)return;
  const b=directoryResume;
  if(b&&(!sameDirectoryResume(b,capture())||b.phase==='finder'&&finderIntent!==b.finder||b.phase==='cold'!==cold))cancelDirectoryResume();
  if(finderIntent&&!sameFinder(finderIntent,capture()))cancelFinder();
  if(cold&&(!local()||!currentModel(parameterState)||!capture())){suspend();return;}
  if(cold||pending)controlVisible(false);
  paint();
 }
 function prepare(){
  closeRecordDraw();sync();if(!local()&&!cold&&!pending&&!paintedCold)return null;const s=capture();if(!s||retired)return null;
  if(cold&&!mount.orderForCamera(s.camera)){suspend();}
  s.camera.updateMatrixWorld(true);
  const v=local(),isCold=cold&&mount.active;
  const t={scene:s.scene,renderer:s.renderer,camera:s.camera,gl:s.gl,layout:s.layout,frame:s.frame,cold:isCold,local:v,old:room.session?.getState(),parameters:isCold?parameterState:null,near:isCold?near.version:null,sectionEvidence:isCold&&near.section?near.preparedSectionEvidence:null,focusEvidence:isCold&&focused()?near.preparedFocusEvidence:null,evidence:isCold?pairFrame(s):null,world:s.camera.matrixWorld.clone(),lens:s.camera.projectionMatrix.clone()};
  armRecordDraw(t);armDirectoryDraw(t);return t;
 }
 function present(t){
  if(retired){closeRecordDraw();return false;}
  let f=finderIntent;const b=directoryResume;cancelFinder();
  const s=capture(),resumeOK=finishDirectoryDraw(b,t,s);
  if(b&&!resumeOK){if(b.phase==='finder')f=null;cancelDirectoryResume();}
  const submitted=recordSubmitted(t,s);if(t?.evidence&&!submitted)t={...t,evidence:null};if(!t||!s||s.scene!==t.scene||s.renderer!==t.renderer||s.camera!==t.camera||s.gl!==t.gl||s.layout!==t.layout||s.frame<=t.frame||!(s.triangles>0)||!s.camera.matrixWorld.equals(t.world)||!s.camera.projectionMatrix.equals(t.lens)){
   if(b&&resumeOK)cancelDirectoryResume();receipt=null;paint();return false;
  }
  // A renderer may submit a different world after an external lease breaks.
  // Only the exact prepared mode owns a receipt. Stale old actions stay locked.
  if(t.cold!==cold||t.cold&&(t.near!==near.version||t.parameters!==parameterState||!currentModel(parameterState))){if(b&&resumeOK)cancelDirectoryResume();receipt=null;paint();return false;}
  if(t.cold&&near.section){const v=near.sectionEvidence(),d=t.sectionEvidence;
   if(!d||!v||v.part!==d.part||v.id!==d.id||v.macro!==d.macro||v.surface!==d.surface||v.glass!==d.glass||v.liquid!==d.liquid||v.bead!==d.bead||v.wet!==d.wet)t={...t,sectionEvidence:null};}
  if(t.cold&&focused()){const v=near.focusEvidence(t.focusEvidence);if(s.frame!==t.frame+1||!near.sameFocusEvidence(t.focusEvidence,v))t={...t,focusEvidence:null};}
  const returning=pending||paintedCold;paintedCold=t.cold;paintedNear=t.near;pending=false;intent=null;recordRevoked=null;
  if(returning&&!t.cold&&local()&&t.old===room.session?.getState())controlVisible(true);
  receipt=t.local&&local()&&t.old===room.session?.getState()?{...t,frame:s.frame}:null;
  paint();
  if(resumeOK&&b.phase==='cold'){directoryResume=null;}
  if(f&&!t.cold&&t.frame===f.frame&&t.old===f.old&&sameFinder(f,s,true)&&ready()){
   // request() keeps its original gates and clears ordinary intents. Only
   // this exact browser-cancel chain tracks the resulting first cold draw.
   if(resumeOK&&b.phase==='finder'&&f===b.finder){directoryResume=null;if(request()){b.phase='cold';b.frame=s.frame;b.prepared=null;directoryResume=b;}}
   else request();
  }else if(resumeOK&&b.phase==='finder')cancelDirectoryResume();
  if(resumeOK&&b.phase==='old'){
   if(!t.cold&&ready()&&queueFinder()){b.phase='finder';b.finder=finderIntent;b.frame=s.frame;b.prepared=null;}
   else cancelDirectoryResume();
  }
  return true;
 }
 function prepareNear(){if(!near.active)return null;if(!near.apply()){near.end();return null;}return prepare();}
 function pointerDown(e){cancelDirectoryResume();cancelFinder();const accepted=near.down(e,frameReady()?receipt:null);if(accepted)paint();return accepted;}
 function pointerMove(e){const accepted=near.move(e);if(accepted)paint();return accepted;}
 function pointerUp(e,type){const accepted=near.up(e,frameReady()?receipt:null,type);if(accepted)paint();return accepted;}
 function dispose(){if(retired)return;suspend();retired=true;near.dispose();mount.dispose();toggle.remove();recordUI.dispose();parameterPanel.dispose();receipt=null;intent=null;}
 return Object.freeze({room,toggle,sync,suspend,prepare,present,dispose,request,finderAvailable,queueFinder,cancelFinder,openDirectory,markDirectoryCancel,closeDirectoryCancel,directoryDismissed,cancelDirectoryResume,prepareNear,pointerDown,pointerMove,pointerUp,key:(e,k)=>{cancelDirectoryResume();cancelFinder();return near.key(e,k);},wheel:e=>{cancelDirectoryResume();cancelFinder();return near.wheel(e);},
  localActive:r=>r===room&&(cold||pending)&&local(),
  blocksOld:r=>r===room&&(cold||pending||paintedCold),
  blocksCanvas:()=>cold||pending||paintedCold,
  pendingInput:()=>pending||paintedCold!==cold||paintedNear!==near.version||near.active,
  escape(){if(cancelDirectoryResume()||cancelFinder())return true;if(near.active)return near.end();if(!cold)return false;suspend();focus?.();return true;},
  get near(){return near.active;},
  get label(){return cold&&paintedCold&&!pending?'杯壁凝结':null;},
  get mode(){return cold?'cold':'old';},get presented(){return paintedCold&&!pending;}});
}
return Object.freeze({install});
});
