(() => {
'use strict';
const $=id=>document.getElementById(id);
const root=$('viewport'), canvas=$('view'), directory=$('directory'), lab=$('lab');
const years=['全部年级','一年级','二年级','三年级','四年级','五年级','六年级','七年级','八年级','九年级','高一','高二','高三'];
const kinds={experiment:'实验',workshop:'工作台',demonstration:'互动演示',transfer:'应用练习'};
const labels={primary:'小学',middle:'初中',high:'高中'};
const catalog=window.SciencePlazaCatalog, index=window.ScienceWalkCatalog;
class HeldWalkKeys {
 #owners=new Map();
 get size(){return this.#owners.size;}
 add(key,owner='keyboard'){
  const owners=this.#owners.get(key)||new Set();owners.add(owner);this.#owners.set(key,owners);
 }
 delete(key,owner='keyboard'){
  const owners=this.#owners.get(key);if(!owners)return;
  owners.delete(owner);if(!owners.size)this.#owners.delete(key);
 }
 releasePad(key){
  const owners=this.#owners.get(key);if(!owners)return;
  if(owners.has('keyboard'))this.#owners.set(key,new Set(['keyboard']));else this.#owners.delete(key);
 }
 clear(){this.#owners.clear();}
 has(key){return this.#owners.has(key);}
}
const keys=new HeldWalkKeys();
let hall='',prevFocus=null,currentLab=null,frame=null,renderer=null,camera=null,campus=null,scene=null,landmark=null,mathRadiusVisit=null;
let pos={x:0,z:8},yaw=0,pitch=0,drag=null,near=null,last=null,path=[],routeMark=null,ray=null,ground=null,destination=null;
const roomMap=new Map();
let physicalRoom=null,roomTransit=false,screenDrag=null,lastGrabProbe=0;
let inspectionRoom=null,inspectionCamera=null,inspectionDirty=true,dayShadowBench=null;
let filterObservationCamera=null,thermalArea=null,crystalArea=null,condensationHall=null;
let digestiveRear=null;
const digestiveBolusHeld=()=>digestiveRear?.mode==='bolus'||digestiveRear?.lastBolusFrame===true;
function digestiveRearScope(r){
 return r?.stationId==='science-digestive'&&physicalRoom===r&&r.controls?.element.hidden===false&&
  closeToBench()&&!roomTransit&&!path.length&&!inspectionRoom&&!busy()&&!document.hidden&&!$('destinations').open;
}
// Continuous path demonstration is a teaching clock, not digestion time.
let digestivePlay=null,digestivePlayDraw=null,digestivePlayTrial=null,digestivePlayPageActive=true;
const digestivePlayKey=q=>[q.t,q.organId,q.guess,q.comment,q.running].join('|');
function digestivePlayScope(r){
 return digestivePlayPageActive&&digestiveRearScope(r)&&!digestiveRear&&!drag&&!screenDrag&&
  !r.session.getState().running&&!r.controls.element.querySelector('details')?.open&&!optionallyReduced.matches&&
  document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&lensRecordCanvasVisible()&&
  root.isConnected!==false&&canvas.isConnected!==false&&
  !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
  cubePlayMounted(r.stage.root,scene)&&cubePlayMounted(r.stationObject,scene);
}
function digestivePlayParts(r,eye,origin,next){
 const marker=r.stage.root.getObjectByName('digestive-food-marker'),bead=marker?.getObjectByName('digestive-food-bead'),
  band=marker?.getObjectByName('digestive-food-bead-band'),sample=window.DigestiveRouteCore.sample(window.DigestiveRouteCore.buildModel(),next);
 if(!sample||!marker||marker.userData.t!==next||marker.userData.organId!==sample.organId||
  !marker.position.equals(new window.THREE.Vector3(...sample.point))||bead?.parent!==marker||band?.parent!==marker)return null;
 marker.updateWorldMatrix(true,true);
 for(const m of [bead,band])if(!m?.geometry?.boundingBox)m?.geometry?.computeBoundingBox();
 const parts=[cubePlayPart(bead,eye,origin),cubePlayPart(band,eye,origin)];
 if(parts.some(a=>!a)||!parts.every(a=>cubePlayInside(a,eye)))return null;
 // Existing tissue presentation makes actual foreground tissue translucent.
 // Require a true sightline to the physical marker through the installed
 // bench, without changing any opacity or drawing a substitute food icon.
 const T=window.THREE,center=bead.getWorldPosition(new T.Vector3()),projected=center.clone().project(eye),
  radius=bead.geometry.parameters.radius*bead.getWorldScale(new T.Vector3()).x,
  right=new T.Vector3(1,0,0).applyQuaternion(eye.quaternion),ray=new T.Raycaster(),solids=[];
 r.stationObject.traverseVisible(o=>{
  if(o.isMesh&&o.geometry?.attributes?.position?.count&&eye.layers.test(o.layers)&&
     [].concat(o.material??[]).some(m=>m?.visible!==false&&m?.opacity>=.98&&(m.colorWrite!==false||m.depthWrite)))solids.push(o);
 });
 const full=h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;return m?.visible!==false&&m?.opacity>=.98&&(m.colorWrite!==false||m.depthWrite);};
 for(const j of [0,-.45,.45]){
  const p=center.clone().addScaledVector(right,j*radius).project(eye);
  ray.setFromCamera({x:p.x,y:p.y},eye);ray.near=eye.near;ray.far=ray.ray.origin.distanceTo(center)+2*radius;
  const hit=ray.intersectObjects(solids,false).find(full);
  if(hit?.object===bead||hit?.object===band)return {marker,parts,projected};
 }
 return null;
}
function digestivePlayMatches(r,d=digestivePlayDraw){
 if(!d||d.r!==r||!digestivePlayScope(r)||digestivePlayKey(r.session.getState())!==d.key||
  d.display!==renderer||d.origin!==scene||d.eye!==camera||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix)||
  d.marker.userData.t!==d.next)return false;
 const s=sensorSurface(renderer);return !!s&&s.gl===d.surface.gl&&s.layout===d.surface.layout&&s.frame===d.surface.frame&&
  d.parts.every(a=>cubePlaySamePart(a,camera,scene));
}
function digestivePlayUnhook(d){
 if(!d)return;for(const [m,old,fn]of d.hooks)if(m.onAfterRender===fn)m.onAfterRender=old;d.hooks.length=0;
}
function stopDigestivePlay(retire=true){
 const x=digestivePlay,d=digestivePlayTrial,r=x?.room??d?.r??digestivePlayDraw?.r;
 digestivePlay=null;digestivePlayTrial=null;digestivePlayUnhook(d);
 if(d?.changed&&digestivePlayKey(d.r.session.getState())===d.key){
  d.r.stage.update(d.before);d.r.stage.updateVisibility?.(d.eye);
 }
 if(retire)digestivePlayDraw=null;
 if(r)r.controls?.setPlayback?.(!retire&&digestivePlayMatches(r),false);
}
function toggleDigestivePlay(r){
 if(digestivePlay?.room===r){stopDigestivePlay(false);return true;}
 if(!digestivePlayMatches(r))return false;
 const q=r.session.getState();
 digestivePlay={room:r,key:digestivePlayKey(q),at:performance.now(),credit:0,restart:q.t===1};
 r.controls.setPlayback(true,true);return true;
}
function prepareDigestivePlay(r,display,origin,eye,t){
 // Leave other demonstrations and all ordinary step animations alone.
 const prior=digestivePlayDraw;digestivePlayDraw=null;
 if(!digestivePlayScope(r)||display!==renderer||origin!==scene||eye!==camera){
  if(prior||digestivePlay)stopDigestivePlay();if(r?.stationId==='science-digestive')r.controls?.setPlayback?.(false,false);return null;
 }
 const before=r.session.getState(),key=digestivePlayKey(before),surface=sensorSurface(display),x=digestivePlay;
 if(!surface||!Number.isFinite(t)||x&&(x.room!==r||x.key!==key||!prior||prior.key!==key||
  prior.surface.gl!==surface.gl||prior.surface.layout!==surface.layout||prior.surface.frame!==surface.frame||
  t<x.at||t-x.at>160||!prior.world.equals(eye.matrixWorld)||!prior.lens.equals(eye.projectionMatrix))){
  stopDigestivePlay();r.controls.setPlayback(false,false);return null;
 }
 let next=before.t,credit=0,command=null;
 if(x){
  if(x.restart){next=0;command='0';}
  else{
   const units=before.t*10000+x.credit+(t-x.at)*10000/12000,n=Math.min(10000,Math.floor(units+1e-10));
   if(n/10000>before.t){next=n/10000;command=String(n);credit=Math.max(0,units-n);}
   else credit=x.credit+(t-x.at)*10000/12000;
  }
 }
 const changed=command!==null;
 if(changed){
  if(!r.stage.update({t:next,guess:null})){stopDigestivePlay();return null;}
  r.stage.updateVisibility?.(eye);
 }
 const wanted=digestivePlayParts(r,eye,origin,next);
 if(!wanted){
  if(changed){r.stage.update(before);r.stage.updateVisibility?.(eye);}
  stopDigestivePlay();r.controls.setPlayback(false,false);return null;
 }
 const d={...wanted,r,before,key,next,credit,command,changed,x,display,origin,eye,surface,
  world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),hooks:[],seen:new Set()};
 digestivePlayTrial=d;
 for(const a of d.parts){
  const m=a.m,old=m.onAfterRender,fn=function(renderer,scene,camera,geometry,material,...rest){
   if(this===m&&renderer===display&&scene===origin&&camera===eye&&geometry===a.g&&material===a.mat&&
    cubePlaySamePart(a,eye,origin))d.seen.add(m);
   return old?.call(this,renderer,scene,camera,geometry,material,...rest);
  };d.hooks.push([m,old,fn]);m.onAfterRender=fn;
 }
 return d;
}
function finishDigestivePlay(d,t){
 if(!d)return;digestivePlayUnhook(d);if(digestivePlayTrial!==d)return;
 const {r,x}=d,s=sensorSurface(d.display);
 if(!digestivePlayScope(r)||digestivePlay!==x||digestivePlayKey(r.session.getState())!==d.key||
  d.display!==renderer||d.origin!==scene||d.eye!==camera||!s||s.gl!==d.surface.gl||s.layout!==d.surface.layout||
  s.frame!==d.surface.frame+1||!dayDrawCommitted(d.display,d.origin,s.gl,d.surface.frame)||
  !d.world.equals(d.eye.matrixWorld)||!d.lens.equals(d.eye.projectionMatrix)||
  d.marker.userData.t!==d.next||d.seen.size!==2||d.parts.some(a=>!d.seen.has(a.m)||!cubePlaySamePart(a,d.eye,d.origin))){
  stopDigestivePlay();r.controls.setPlayback(false,false);return;
 }
 digestivePlayTrial=null;let q=d.before;
 if(d.changed){
  q=r.session.dispatch('seek',d.command);
  if(q.t!==d.next){r.stage.update(q);r.stage.updateVisibility?.(d.eye);stopDigestivePlay();r.controls.setPlayback(false,false);return;}
  paintRoom(r,q);
 }
 const key=digestivePlayKey(q);digestivePlayDraw={...d,key,surface:s};
 if(x){x.key=key;x.at=t;x.credit=d.credit;x.restart=false;if(q.t===1)digestivePlay=null;}
 r.controls.setPlayback(true,digestivePlay?.room===r);
}
function digestiveRearBox(r){
 if(!digestiveRearScope(r))return null;
 const v=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect(),bar=document.querySelector('.topbar')?.getBoundingClientRect();
 const vv=window.visualViewport;
 if(!bar||![v.left,v.top,v.width,v.height,bar.bottom,dock.top].every(Number.isFinite)||
    (vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height)))return null;
 const b={left:v.left,origin:v.top,width:v.width,height:v.height,top:Math.max(6,bar.bottom-v.top+8),
    bottom:Math.min(v.height-8,dock.top-v.top-8)};
 if(b.width<280||b.bottom-b.top<112)return null;
 b.key=[b.left,b.origin,b.width,b.height,b.top,b.bottom].join('|');
 return b;
}
function stopDigestiveRear(r=physicalRoom){
 if(digestiveRear?.room!==r)return false;
 digestiveRear.wants=false;digestiveRear.ready=false;
 if(drag?.rear===digestiveRear){
   const id=drag.id;drag=null;
   if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
 }
 const can=!!digestiveRearBox(r);
 r.controls.setRear(can);r.controls.setBolus?.(can);
 return true;
}
function toggleDigestiveRear(r,mode='rear'){
 if(digestiveRear?.wants&&digestiveRear.mode===mode)return stopDigestiveRear(r);
 const box=digestiveRearBox(r);
 if(!box||drag||screenDrag||!stirCanvasContext(renderer)||mode==='bolus'&&!r.bolusPose)return false;
 if(digestiveRear){
   if(!digestiveRear.wants||digestiveRear.room!==r)return false;
   Object.assign(digestiveRear,{mode,ready:false,box:null,draw:null,continuePick:null});
   keys.clear();return true;
 }
 keys.clear();digestiveRear={room:r,mode,wants:true,ready:false,box:null};return true;
}
// Real organ taps share ordinary roam capture, but a newer lesson command
// or a mismatched final button must never turn that old contact into a grade.
function digestivePress(r,e,organ){
 return {room:r,organ,x:e.clientX,y:e.clientY,type:e.pointerType,at:e.timeStamp,
   claimed:e.isPrimary===true&&e.button===0&&e.buttons===1&&Number.isFinite(e.timeStamp),retired:false};
}
function digestiveRelease(p,e){
 return p.claimed&&!p.retired&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
  e.pointerType===p.type&&Number.isFinite(e.timeStamp)&&e.timeStamp>=p.at&&
  root.hasPointerCapture?.(e.pointerId)&&p.room===physicalRoom&&p.room.controls?.element.hidden===false&&
  !document.hidden&&closeToBench()&&!roomTransit&&!busy();
}
function digestiveStateKey(r){
 const q=r.session.getState();
 return [q.t,q.guess,q.organId,q.running].join('|');
}
function digestiveHandoffAfterPick(lease){
 const r=lease.room,organ=lease.continuePick;
 lease.continuePick=null;
 if(!organ||document.activeElement!==root||!document.hasFocus()||
    !root.parentElement?.hasAttribute('data-digestive-large-type')||!digestiveRearScope(r)||
    r.session.getState().guess!==organ)return;
 const slider=r.controls.element.querySelector('input[type="range"]');
 if(!slider?.isConnected||slider.disabled||slider.closest('[hidden],[inert]')||
    !slider.getClientRects().length)return;
 keys.clear();
 slider.focus({preventScroll:true});
}
function digestiveRearInside(lease,e){
 const live=lease.draw,b=digestiveRearBox(lease.room);
 return lease===digestiveRear&&lease.wants&&lease.ready&&b?.key===lease.box?.key&&!!stirCanvasContext(renderer)&&
  live?.eye===camera&&live.scene===scene&&live.renderer===renderer&&live.state===digestiveStateKey(lease.room)&&
  live.pose.every((n,i)=>n===camera.matrixWorld.elements[i])&&live.lens.every((n,i)=>n===camera.projectionMatrix.elements[i])&&
  Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&e.clientX>=b.left+16&&e.clientX<=b.left+b.width-16&&
  e.clientY>=b.origin+b.top&&e.clientY<=b.origin+b.bottom;
}
let dayImageOnCanvas=false,opticalBenchImageOnCanvas=false,titrationImageOnCanvas=false,filterImageOnCanvas=false,cupPaperOnCanvas=false;
const dayInspection=r=>r&&dayShadowBench?.station===r?dayShadowBench.input:null;
let dayPlayback=null;
const dayPlayScope=r=>!!(r&&r===physicalRoom&&r===dayShadowBench?.station&&dayInspection(r)?.active()&&r.controls?.rodReady?.()===true&&
 !optionallyReduced.matches&&!document.hidden&&document.hasFocus?.()!==false&&closeToBench()&&!roomTransit&&!path.length&&!busy()&&!drag&&!screenDrag&&!inspectionRoom);
function stopDayPlayback(r=dayPlayback?.room){
 const x=dayPlayback;if(r!==dayShadowBench?.station&&r!==x?.room)return false;
 if(x&&x.room===r)dayPlayback=null;
 r?.controls?.setPlayback?.({available:false,running:false});
 return !!x&&dayPlayback!==x;
}
function toggleDayPlayback(r){
 if(dayPlayback?.room===r){stopDayPlayback(r);return true;}
 const surface=sensorSurface(renderer),now=performance.now(),before=r.session.getState();
 if(!dayPlayScope(r)||!surface||!Number.isFinite(now)||before.error||!r.controls?.playCanStart?.())return false;
 dayPlayback={room:r,display:renderer,origin:scene,surface,expected:before,last:now,step:now,restart:before.params.minutes===960};
 r.controls.setPlayback({available:true,running:true});return true;
}
function prepareDayPlayback(r,t){
 const p=dayPlayback;if(!p||p.room!==r)return null;
 const before=r.session.getState(),s=sensorSurface(renderer);
 if(!dayPlayScope(r)||p.display!==renderer||p.origin!==scene||p.expected!==before||!s||s.gl!==p.surface.gl||s.layout!==p.surface.layout||
    !Number.isFinite(t)||t<p.last||t-p.last>400){stopDayPlayback(r);return null;}
 p.last=t;let preview=before;
 if(p.restart||t-p.step>=150){
  const minutes=p.restart?480:Math.min(960,Math.floor(before.params.minutes/5)*5+5),solution=window.DayShadowCore.solve({...before.params,minutes});
  if(!solution.ok){stopDayPlayback(r);return null;}
  preview={...before,solution,params:solution.params,timeLabel:solution.timeLabel};
  // Move only the true apparatus pending a successful submitted frame.
  // The original session, journal, controls and readings are not changed.
  if(!r.stage.update(preview)){r.stage.update(before);stopDayPlayback(r);return null;}
 }
 return {p,before,preview};
}
function finishDayPlayback(r,trial,valid,t){
 if(!trial)return;const {p,before,preview}=trial;
 if(!valid||dayPlayback!==p||!dayPlayScope(r)||r.session.getState()!==before){
  if(preview!==before)r.stage.update(r.session.getState());stopDayPlayback(r);return;
 }
 if(preview!==before){
  const accepted=r.session.dispatch('minutes',preview.params.minutes);p.expected=accepted;p.step=t;p.restart=false;
  r.controls.update(accepted);
  if(accepted.params.minutes===960)stopDayPlayback(r);
 }
}
function dayCanvasWitness(display){
 const box=root.getBoundingClientRect();
 if(display?.domElement!==canvas||!(box.width>0&&box.height>0))return null;
 return typeof display.getContext==='function'?stirCanvasContext(display):display;
}
function dayDrawCommitted(display,sceneBefore,gl,frameBefore){
 const stats=display.info?.render;
 return gl&&display===renderer&&sceneBefore===scene&&dayCanvasWitness(display)===gl&&
  (!stats||stats.triangles>0&&(!Number.isFinite(frameBefore)||stats.frame!==frameBefore));
}
function sensorSurface(display){
 if(!display?.domElement||display.domElement!==canvas||!(canvas.width>0&&canvas.height>0))return null;
 const v=root.getBoundingClientRect?.(),c=canvas.getBoundingClientRect?.(),stats=display.info?.render;
 if(!(v?.width>0&&v?.height>0&&c?.width>0&&c?.height>0)||
    ![v.left,v.top,v.width,v.height,c.left,c.top,c.width,c.height].every(Number.isFinite)||
    !Number.isSafeInteger(stats?.frame))return null;
 const gl=dayCanvasWitness(display);
 return gl?{gl,frame:stats.frame,layout:[v.left,v.top,v.width,v.height,c.left,c.top,c.width,c.height,canvas.width,canvas.height].join('/')}:null;
}
function sensorPanelFrame(r,display,origin,eye){
 const ticket=r?.pendingSensorPanel?.();
 if(!ticket||r!==physicalRoom||r.controls?.element.hidden!==false||!eye)return null;
 const surface=sensorSurface(display),stage=r.stage?.view?.(),map=stage?.screen?.material?.map;
 if(!surface||!map||stage.state!==ticket.solution)return null;
 return {r,display,origin,eye,ticket,surface,map,materialVersion:map.version};
}
function presentSensorPanel(draw){
 if(!draw)return;
 const {r,display,origin,eye,ticket,surface,map,materialVersion}=draw,after=sensorSurface(display);
 if(!after||after.gl!==surface.gl||after.frame===surface.frame||after.layout!==surface.layout||
    display!==renderer||origin!==scene||r!==physicalRoom||!closeToBench()||busy()||document.hidden||
    r.controls?.element.hidden!==false||!r.stage.root.visible||r.session.getState().solution!==ticket.solution||
    (r.sensorLooking?inspectionRoom!==r:eye!==camera||!!inspectionRoom)||
    !dayDrawCommitted(display,origin,surface.gl,surface.frame))return;
 const stage=r.stage.view();
 if(stage.state===ticket.solution&&stage.screen.material.map===map&&map.version===materialVersion)
   r.presentSensorPanel(ticket);
}
function cancelDayInspection(r=physicalRoom){stopDayPlayback(r);dayInspection(r)?.cancel();}
let heatViewport=null,heatHallStation=null;
let forceViewport=null,forceHallStation=null,forceTouch=null;
let physicsCircuit=null,circuitInspect=null,circuitInspectPointer=null,transformerDisplay=null,inductionHall=null,circuitCompare=null;
let opticalHall=null,opticalLocalTrip=null,opticalLocalReturn=null,opticalPrismReceipt=null,opticalNearDraw=false,opticalQueuedMode=null,slitOnCanvas=false;
let slitFinderPending=null;
let opticalFinderMenu=null,opticalFinderPending=null;
let galvanicHall=null,galvanicNearOnCanvas=false,weakAcidMount=null,weakAcidHall=null;
let moleculeHall=null,moleculeNearOnCanvas=false,moleculePageActive=true;
let massAdapter=null,massPhysicalSlots=null,massTicket=null,massPending=null,massHandback=false;
let leftPorcelainGate=null,leftPorcelain=null,leftAcetateUI=null,leftRateUI=null,leftRateFocus=null,leftSaltUI=null;
let physicsBuoyancy=null,physicsAccelerationMount=null,physicsAccelerationHall=null,physicsPendulumMount=null,physicsPendulumHall=null,physicsInclineMount=null,physicsInclineHall=null,physicsSoundMount=null,physicsSoundHall=null,physicsCollisionHall=null;
let biologyLeaf=null;
let biologyCell=null,biologyCirculation=null;
let microscopeInspection=null,microscopeNear=null;
let reliabilityMount=null,reliabilityHall=null;
let moonHall=null;
let circuitInspectButton=null,circuitKnifeDraw=null;
const circuitInspectQuery=typeof window==='undefined'?null:window?.location?.search;
const circuitInspectFlag=typeof circuitInspectQuery==='string'&&/(?:^|[?&])circuit-inspection-prototype=1(?:$|&)/.test(circuitInspectQuery);
const circuitOrdinaryHud='.topbar,.statusWidget,.touch-controls,#live-bench-anchor,.keys';
function muteCircuitWalkHud(){
 // Only these screen-attached Walk groups are leased. Do not hide the
 // native scene or change its projection, nor the context-loss banner.
 const leased=[];
 for(const node of root.parentElement?.children??[]){
  if(!node.matches?.(circuitOrdinaryHud))continue;
  const saved=['hidden','inert'].map(a=>[a,node.getAttribute(a)]);
  leased.push([node,saved]);
  for(const [a] of saved)node.setAttribute(a,'');
 }
 return leased;
}
function restoreCircuitWalkHud(leased){
 for(const [node,saved] of leased)for(const [a,value] of saved){
  if(value===null)node.removeAttribute(a);
  else node.setAttribute(a,value);
 }
}
function cancelCircuitInspect(refocus=true,keyboard=false){
 if(!circuitInspect)return false;
 const old=circuitInspect;
 if(!physicsCircuit?.endInspection(old.owner))return false;
 const id=circuitInspectPointer?.id;circuitInspectPointer=null;circuitInspect=null;
 if(id!=null&&root.hasPointerCapture?.(id))root.releasePointerCapture(id);
 restoreCircuitWalkHud(old.hud);
 root.removeAttribute('data-circuit-inspect');root.setAttribute('aria-label',old.label);keys.clear();last=null;
 if(circuitInspectButton){circuitInspectButton.textContent='翻转查看';circuitInspectButton.setAttribute('aria-pressed','false');}
 if(refocus||document.activeElement===circuitInspectButton&&!document.hidden&&!busy()&&document.hasFocus?.()!==false){
   if(keyboard)root.classList.remove('walk-pointer-input');
   root.classList.toggle('walk-keyboard-return',keyboard);root.focus({preventScroll:true});
 }
 return true;
}
function turnCircuitInspect(dx,dy){
 if(!circuitInspect)return;
 const q=circuitInspect;
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 q.yaw=(q.yaw+dx)%(2*Math.PI);q.roll=(q.roll+dy)%(2*Math.PI);
 physicsCircuit.orientInspection(q.owner,q.yaw,q.roll);
}
function drawCircuitInspect(){
 if(!circuitInspect)return false;
 if(!circuitSeated()||!stirCanvasContext(renderer))return !cancelCircuitInspect(false);
 const frame=root.getBoundingClientRect(),w=frame.width,h=frame.height;
 if(w<300||h<320){cancelCircuitInspect(false);return false;}
 const T=window.THREE,q=circuitInspect,eye=q.eye,aim=physicsCircuit.station.anchor.getWorldPosition(new T.Vector3());aim.y=1.65;
 const bottom=h-48,top=158,mid=(top+bottom)*.5,
   metres=Math.max(1.36/(w-24),1.36/(bottom-top),.003);
 eye.left=-w*metres*.5;eye.right=w*metres*.5;eye.top=mid*metres;eye.bottom=(mid-h)*metres;
 eye.position.copy(aim).add(new T.Vector3(1.15,1.25,1.18));eye.lookAt(aim);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
 renderer.render(scene,eye);last=null;return true;
}
const circuitSeatEligible=()=>!!physicsCircuit&&physicalRoom===physicsCircuit.station&&closeToBench()&&!roomTransit&&!path.length&&!document.hidden&&!busy()&&!$('destinations').open;
const circuitOrdinarySeat=()=>circuitSeatEligible()&&!transformerDisplay?.blocks&&!inductionHall?.blocks&&!circuitCompare?.blocksOrdinary;
const circuitSeated=()=>circuitOrdinarySeat()&&!circuitCompare?.blocks;
 // A catalogue modal is the only busy state allowed to offer this local
 // transformer mode; the actual change still waits for the shared draw.
 const circuitFinderSeat=()=>!!physicsCircuit&&physicalRoom===physicsCircuit.station&&closeToBench()&&!roomTransit&&!path.length&&!document.hidden&&!lab.open&&!$('destinations').open&&!circuitCompare?.blocks;
let seedRuntime=null,seedHallStation=null,seedPress=null,seedOrbit=null,seedSpatialImageOnCanvas=false;
let stirStation=null,stirMount=null,stirRoutes=null;
let stirRuntime=null;
const stirViewActive=()=>physicalRoom===stirStation&&stirRuntime?.inspector.active()===true;
const stirMenu=()=>busy()||$('destinations').open===true;
const stirShortViewport=()=>innerWidth>650&&innerHeight<=440&&innerWidth>innerHeight;
const stirSeatFov=61;
const stirWalkKeys=['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'];
function stirHost(x){
 const same=physicalRoom===x.station;
 return {station:physicalRoom,scene,renderer,dock:same?x.owner?.getDock()??null:null,
  atBench:same&&closeToBench(),busy:!!(document.hidden||busy()||drag||screenDrag||inspectionRoom||digestiveRear),
  traveling:!!(roomTransit||path.length),menuOpen:stirMenu()};
}
function stirCanvasContext(r){
 try{
  const gl=r?.getContext?.();
  return r?.domElement===canvas&&gl?.canvas===canvas&&gl.isContextLost?.()===false&&
   (typeof r.getRenderTarget!=='function'||r.getRenderTarget()===null)&&r.getScissorTest?.()!==true?gl:null;
 }catch(_){return null;}
}
function stirSeated(x){
 const q=stirHost(x);
 return q.atBench&&!q.busy&&!q.traveling&&!q.menuOpen&&q.renderer?.domElement===canvas&&q.dock?.hidden===false;
}
function stirLayout(x){
 const dock=x.owner?.getDock();
 return dock?x.layout.measure({viewport:root,canvas,dock}):null;
}
function stirCurrent(x){
 const h=stirHost(x),f=x.frame??x.lastFrame;
 return {...h,camera:f?.camera??camera,inspection:f?.inspection,mode:f?.inspection?.mode??'walk',
  layout:stirSeated(x)?stirLayout(x):null,timeMs:f?.timeMs,ownerEpoch:x.owner?.ownerEpoch(),steady:f?.steady===true&&f.aimPending!==true};
}
function clearStirView(x){
 const was=x.inspector.active();
 x.pointer?.cancel();x.inspector.cancel();x.frame=x.lastFrame=x.returnFocus=null;
 x.gesture={};x.viewTarget=null;
 if(was){keys.clear();last=null;}
}
function cancelStir(reason,r=physicalRoom){
 const x=stirRuntime;
 if(x&&r===x.station&&!x.owner.cancel(reason)&&(x.inspector.active()||x.frame||x.lastFrame||x.returnFocus))clearStirView(x);
}
function retireStir(){
 const x=stirRuntime;if(!x)return;
 x.pointer.dispose();x.owner.destroy();stirRoutes?.restore();stirMount?.dispose();
 stirRuntime=stirRoutes=stirMount=stirStation=null;
}
function createStirRuntime(bindOwner,options){
 const {T,scene,canvas,renderer,walkerCamera,viewport,mount,mountAPI,modules,reduced}=options;
 const inspectionCamera=new T.OrthographicCamera(-1,1,1,-1,.022,35);
 const inspector=modules.inspector.create(T,{mount,mountAPI,walkerCamera,camera:inspectionCamera,reduced});
 if(!inspector)return null;
 const x={mount,inspector,layout:modules.layout,keyboard:modules.keyboard,owner:null,station:null,pointer:null,
  frame:null,lastFrame:null,lensStillShown:false,gesture:{},returnFocus:null,walkCropX:0,walkCropY:0,walkCropMoving:false,walkFitReady:true,ownsViewOffset:false,walkAim:null};
 const driver=modules.driver.create(T,{canvas,viewport,current:()=>stirCurrent(x),
  scopeAPI:modules.scope,drawAPI:modules.sharedDraw,frameHost:modules.frameHost,core:modules.core});
 if(!driver)return null;
 let accepted=false;
 try{
  const owner=bindOwner({...options,driver,host:()=>stirHost(x),onBack:()=>stirBack(x),onView:mode=>stirSwitch(x,mode),onCancel:()=>clearStirView(x)});
  x.owner=owner;
  if(!owner?.station||typeof owner.getDock!=='function'||typeof owner.ownerEpoch!=='function')return null;
  x.station=owner.station;x.port=driver.getPort(x.station);
  if(!x.port)return null;
  x.pointer=modules.pointer.create(T,{canvas,viewport,scene,mount,mountAPI,scope:x.port,pickAPI:modules.picker,
   currentOwner(){
    if(!stirSeated(x)||!x.inspector.active())return null;
    const shown=x.lastFrame,v=shown?.inspection;
    return v?.camera===inspectionCamera?{epoch:x.gesture,mode:v.mode,settled:v.settled===true&&shown.aimPending!==true}:null;
   },
   onOrbit:(yaw,pitch)=>stirAim(x,yaw,pitch),
   onPick(id){
    if(!stirSeated(x)||!x.port.currentFrame())return;
    const p=x.owner.getDock()?.querySelector('select[data-stir-field="stir'+id.toUpperCase()+'"]');
    if(p&&!p.disabled&&p.getAttribute('aria-disabled')!=='true')p.focus({preventScroll:true});
   }});
  if(!x.pointer?.bind())return null;
  accepted=true;return x;
 }finally{
  if(!accepted){x.pointer?.dispose();x.owner?.destroy();}
 }
}
function stirAim(x,yaw,pitch){
 const shown=x.lastFrame,shot=shown?.inspection;
 if(!stirSeated(x)||shot?.mode!=='whole'||shot.phase!=='ready'||!x.inspector.active())return false;
 const yawChanged=yaw!==0&&x.inspector.orbit(yaw),pitchChanged=pitch!==0&&x.inspector.tilt(pitch);
 if((yawChanged||pitchChanged)&&shot.settled&&!shown.aimPending){
  // The rendered matrix is still old until the next shared draw. Revoke
  // it as evidence now, retaining the owner/gesture for continuous drags.
  // Rebase the receipt, not play/pause. The next original draw either
  // proves the new pose or applies its existing unobservable-frame pause.
  shown.aimPending=true;x.port.rebase();
 }
 return true; // a saturated pitch still owns this contact and its reversal
}
function stirSwitch(x,mode){
 if(!stirSeated(x))return false;
 const layout=stirLayout(x);
 if(!layout?.safeRegion||x.inspector.available(layout)[mode]!==true)return false;
 const accepted=x.inspector.active()?x.inspector.request(mode,layout):x.inspector.enter(mode,layout);
 if(!accepted)return false;
 x.viewTarget=mode;x.pointer.cancel();x.port.suspend('view-change');x.gesture={};x.lastFrame=null;x.returnFocus=null;
 keys.clear();last=null;
 return true;
}
function stirBack(x){
 if(!stirSeated(x))return false;
 if(!x.inspector.active())return stirSwitch(x,'whole');
 if(!x.inspector.leave())return false;
 x.viewTarget=null;x.pointer.cancel();x.port.suspend('view-return');x.gesture={};x.lastFrame=null;
 x.returnFocus=document.activeElement;
 keys.clear();last=null;
 return true;
}
function stirKeys(e){
 const x=stirRuntime;
 if(!x||!stirSeated(x))return false;
 const active=x.inspector.active(),dock=x.owner.getDock(),k=e.key?.toLowerCase(),focus=document.activeElement;
 if(!active){
  // A native Stir gear picker keeps Escape even when the browser retargets it.
  if(k==='escape'&&[e.target,focus].some(n=>n?.closest?.('select[data-stir-field]')&&dock.contains(n)))return true;
  if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.defaultPrevented||
     !['f','b'].includes(k)||!root.contains(e.target)||dock.contains(focus)||!stirSwitch(x,k==='f'?'front':'rear'))return false;
  e.preventDefault();return true;
 }
 return x.keyboard.keyDown(e,{owned:true,viewport:root,dock,focused:focus,menuOpen:stirMenu(),
  back:()=>stirBack(x),walkActions:actionKeys,viewKey(key){
   if(key==='f'||key==='b'||key==='home')return stirSwitch(x,key==='f'?'front':key==='b'?'rear':'whole');
   if(key==='arrowleft'||key==='arrowright')return stirAim(x,(key==='arrowleft'?1:-1)*Math.PI/18,0);
   if(key==='arrowup'||key==='arrowdown')return stirAim(x,0,(key==='arrowup'?1:-1)*Math.PI/24);
   return false;
  }});
}
function stirHud(x,measured=null){
 const dock=x.owner.getDock(),button=dock?.querySelector('button[data-stir-action="back"]');
 if(!button||dock.hidden)return;
 const active=x.inspector.active(),availability=stirSeated(x)?x.inspector.available(measured??stirLayout(x)):null;
 const off=!active&&availability?.whole!==true;
 const view=dock.querySelector('select[data-stir-field="view"]');
 if(view){
  const requested=active?(x.viewTarget??''):'';
  // Only on an owner/target change; do not reset native keyboard navigation
  // or move focus each frame while the user is choosing another view.
  if(view.getAttribute('data-stir-requested')!==requested){
   view.setAttribute('data-stir-requested',requested);
   if(view.value!==requested)view.value=requested;
  }
  let enabled=0;
  for(const o of view.options){
   const ok=availability?.[o.value]===true;
   const disabled=!ok;if(o.disabled!==disabled)o.disabled=disabled;
   if(ok)enabled++;
  }
  const unavailable=enabled===0;
  if(view.disabled!==unavailable)view.disabled=unavailable;
 }
 const text=active?'回原位':'环看',label=active?'返回馆内原位':'环看同一台搅拌双杯';
 if(button.textContent!==text)button.textContent=text;
 if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
 if(button.disabled!==off)button.disabled=off;
}
function drawStir(x,timeMs,view,inspection=null){
 // Near and normal share this original renderer callback. Never issue
 // another draw if this driver invocation declined or failed.
 const steady=inspection?inspection.settled===true:
  !x.walkAim&&!x.walkCropMoving&&x.walkFitReady&&!drag&&!stirWalkKeys.some(k=>keys.has(k));
 const f={timeMs,camera:view,inspection,steady};x.frame=f;
 const paperDisplay=renderer,paperOrigin=scene,paperGL=cupPaperOnCanvas&&dayCanvasWitness(paperDisplay),
   paperBefore=paperDisplay.info?.render?.frame;
 try{
  const r=x.port.draw(timeMs,view,(selected,origin,drawOnce)=>selected===view&&origin===scene&&drawOnce());
  // Driver.drawn acknowledges one real same-canvas draw, checking its
  // exact WebGL context both before and after the void Three render.
  if(r.drawn){
   x.lensStillShown=!!inspection;
   if(cupPaperOnCanvas&&Number.isFinite(paperBefore)&&Number.isFinite(paperDisplay.info?.render?.frame)&&
      dayDrawCommitted(paperDisplay,paperOrigin,paperGL,paperBefore))cupPaperOnCanvas=false;
  }
  if(r.drawn&&x.frame===f&&stirRuntime===x){
   x.lastFrame=f;
   if(!inspection&&x.returnFocus){
    const trigger=x.returnFocus;x.returnFocus=null;
    x.keyboard.returnTarget({explicit:true,sameOwner:stirSeated(x),document,viewport:root,dock:x.owner.getDock(),trigger})
     ?.focus({preventScroll:true});
   }
  }else x.lastFrame=null;
 }catch(_){cancelStir('frame-fault');}
 finally{if(x.frame===f)x.frame=null;}
}
function stirWalkAimStep(next,dt,speed=.54){
 const d=next.yaw-yaw,side=Math.atan2(Math.sin(d),Math.cos(d)),up=next.pitch-pitch,len=Math.hypot(side,up);
 const part=!stirShortViewport()||optionallyReduced.matches||len<1e-7?1:Math.min(1,speed*dt/len);
 if(part===1){yaw=next.yaw;pitch=next.pitch;return true;}
 yaw+=side*part;pitch+=up*part;return false;
}
function stirAdvanceSeatAim(x,dt){
 const next=x?.walkAim;if(!next)return;
 if(physicalRoom!==x.station||!closeToBench()||roomTransit||path.length||drag||screenDrag||stirWalkKeys.some(k=>keys.has(k))||
   stirWalkAimStep(next,dt))x.walkAim=null;
}
function stirApplyWalkCrop(x,view,rect){
 if(!x)return;
 if((x.walkCropX||x.walkCropY)&&rect.width>0&&rect.height>0){
  const active=view.view;
  if(!active?.enabled||active.fullWidth!==rect.width||active.fullHeight!==rect.height||
    active.offsetX!==x.walkCropX||active.offsetY!==x.walkCropY){
   view.setViewOffset(rect.width,rect.height,x.walkCropX,x.walkCropY,rect.width,rect.height);
  }
  x.ownsViewOffset=true;
 }else if(x.ownsViewOffset){view.clearViewOffset();x.ownsViewOffset=false;}
}
function stirReleaseWalkCrop(x,view){
 if(!x)return;
 if(x.ownsViewOffset&&view.view?.enabled)view.clearViewOffset();
 x.walkCropX=x.walkCropY=0;x.walkCropMoving=false;x.walkFitReady=true;x.ownsViewOffset=false;
}
function stirWalkCrop(x,view,dt,seated){
 if(!x||(!seated&&!x.walkCropX&&!x.walkCropY&&!x.ownsViewOffset))return null;
 if(!stirShortViewport()){stirReleaseWalkCrop(x,view);return null;}
 let frame=null;
 if(seated&&!stirWalkKeys.some(k=>keys.has(k))){
  const a=x.mount.anchor.getWorldPosition(new window.THREE.Vector3());
  const facing=Math.atan2(pos.x-a.x,pos.z-a.z)+(x.station.yawOffset||0),d=yaw-facing;
  if(x.walkAim||Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.04&&Math.abs(pitch-x.station.pitch)<.04)frame=stirLayout(x);
 }
 const fit=frame?x.inspector.walkCrop(view,frame):null,
   dx=(fit?.x??0)-x.walkCropX,dy=(fit?.y??0)-x.walkCropY,len=Math.hypot(dx,dy),
   step=optionallyReduced.matches?Infinity:Math.min(4.5,dt*280),part=len?Math.min(1,step/len):1;
 if(part===1){x.walkCropX=fit?.x??0;x.walkCropY=fit?.y??0;}
 else{x.walkCropX+=dx*part;x.walkCropY+=dy*part;}
 x.walkCropMoving=part<1;x.walkFitReady=!seated||(!!fit&&view.fov===stirSeatFov);
 stirApplyWalkCrop(x,view,frame?.rect??root.getBoundingClientRect());return frame;
}
function stirNearDraw(t){
 const x=stirRuntime;
 if(!stirViewActive())return false;
 if(!stirSeated(x)){cancelStir('scope-lost');return false;}
 const enter=$('enter-hall');
 if(!enter.hidden&&document.activeElement===enter)root.focus({preventScroll:true});
 enter.hidden=true;
 const dt=last==null?0:Math.max(0,(t-last)/1000);
 const measured=stirLayout(x),c=x.inspector.frame(dt,measured);
 if(!c?.camera){
  keys.clear();last=null;x.lastFrame=null;x.pointer.cancel();stirHud(x);
  return false; // same RAF falls through to the actual unchanged Walker
 }
 last=t;
 positionBenchControls();stirHud(x,measured);
 drawStir(x,t,c.camera,c);return true;
}
function installStirBench(T,cup,day,heat,force,seed,bindOwner=window.ScienceStirWalkOwner?.bind){
 // Walk owns registration and the existing seat/transfer. Nothing can
 // create the optional table until the complete shared draw owner exists.
 if(stirStation||typeof bindOwner!=='function'||!renderer||renderer.domElement!==canvas||
    !scene?.isScene||!campus.scienceBench?.hall||!campus.scienceFloor||!seed||!force||!heat||!day)return null;
 const supports=Object.freeze({
   mount:window.ScienceStirDissolveMount,routes:window.ScienceStirRouting,table:window.ScienceForceMeterTable,
   stage:window.StirDissolveStage,core:window.StirDissolveCore,evidence:window.StirDissolveEvidence,
   session:window.ScienceStirObservationSession,frameHost:window.ScienceStirFrameHost,
   sharedDraw:window.ScienceStirSharedDraw,controls:window.ScienceStirObservationControls,
   inspector:window.ScienceStirDissolveInspector,picker:window.ScienceStirCupPick,
   driver:window.ScienceStirWalkDriver,scope:window.ScienceStirScope,layout:window.ScienceStirWalkLayout,
   pointer:window.ScienceStirObservationPointer,keyboard:window.ScienceStirObservationKeyboard
 });
 const {mount:mountAPI,routes,table,stage,core,evidence}=supports,
  item=catalog?.items?.find(row=>row.id===routes?.lesson?.id),
  has=(obj,...names)=>names.every(key=>typeof obj?.[key]==='function');
 let mount,bound,linked,runtime,accepted=false;
 try{
  if(!has(mountAPI,'mount','isCertified')||!has(routes,'link','matchesCatalog')||!routes.matchesCatalog(item)||
     !Number.isFinite(routes.seat?.x)||!Number.isFinite(routes.seat?.z)||
     !has(table,'build')||!has(stage,'buildApparatus')||!has(core,'solve','sample')||!has(evidence,'reading')||
     !has(supports.controls,'build')||!has(supports.layout,'measure')||!has(supports.keyboard,'keyDown','returnTarget')||
     ![supports.session,supports.frameHost,supports.sharedDraw,supports.inspector,supports.picker,
       supports.driver,supports.scope,supports.pointer].every(api=>has(api,'create'))||
     !has(cup?.door,'classify','toWorld')||!cup.scienceRouting?.has(seed))return null;
  const view=Object.freeze(cup.door.toWorld(routes.seat.x,routes.seat.z));
  if(cup.door.classify(view)!=='inside')return null;
  mount=mountAPI.mount(T,campus.scienceBench.hall,{floor:campus.scienceFloor,table,stirStage:stage,core,
   reading:evidence.reading,document});
  if(!mount||!mountAPI.isCertified(mount))return null;
  const certificate=mount.certificate,anchor=mount.anchor.getWorldPosition(new T.Vector3()),
   pitch=Math.atan2((certificate.donorMinY+certificate.donorMaxY)*.5-1.65,Math.hypot(view.x-anchor.x,view.z-anchor.z));
  runtime=createStirRuntime(bindOwner,{T,scene,canvas,renderer,walkerCamera:camera,viewport:root,
   cup,mount,mountAPI,modules:supports,view,lesson:routes.lesson,pitch,
   reduced:()=>optionallyReduced.matches,onExitFocus:()=>root.focus({preventScroll:true})});
  bound=runtime?.owner;
  if(!has(bound,'dispose'))return null;
  const station=bound.station;
  if(!has(station,'createStage','createSession','createControls','repaintBench','requestBenchAction')||
     station.stationObject!==mount.root||station.anchor!==mount.anchor||!Number.isFinite(station.pitch)||
     station.createStage()?.root!==mount.stage.root||!renderer||renderer.domElement!==canvas)return null;
  const session=station.createSession();
  if(!has(session,'getState','getRenderState','previewTick','commitTick','discardTick','dispatch'))return null;
  const stock=session.getState(),pair=session.getRenderState();
  if(stock?.running!==false||stock.t!==0||!Object.isFrozen(stock)||!Object.isFrozen(pair)||
     pair?.q?.ok!==true||pair.frame?.ok!==true||pair.frame.t!==0||pair.sourceTime!==0||
     !['stirA','stirB'].every(k=>pair.q.params?.[k]===core.DEFAULTS?.[k]&&stock.params?.[k]===core.DEFAULTS?.[k])||
     (mount.apparatus.frame!==null&&(mount.apparatus.frame!==pair.frame||mount.apparatus.solution!==pair.q||
      mount.apparatus.sourceTime!==pair.sourceTime)))return null;
  // Outside the active dock the real renderer may still see this fixed
  // apparatus. Park the exact non-running original pair, never a HUD
  // receipt or a speculative future sample, before exposing the new seat.
  runtime.port.suspend('stock-before-entry');
  if(mount.apparatus.solution!==pair.q||mount.apparatus.frame!==pair.frame||
     mount.apparatus.sourceTime!==pair.sourceTime||runtime.port.getPresented()!==null)return null;
  linked=routes.link({doorAPI:window.ScienceHallDoor,scene,cup,day,heat,force,seed,stir:mount,stirStation:station,
   stirMountAPI:mountAPI,catalogItem:item,enable:true});
  if(!linked||linked.station!==station||!linked.roster?.has(station))return null;
  stirStation=station;stirMount=mount;stirRoutes=linked;stirRuntime=runtime;accepted=true;
  return station;
 }catch(_){return null;}
 finally{
  if(!accepted){
   try{linked?.restore?.();}catch(_){}
   try{runtime?.pointer?.dispose();}catch(_){}
   try{bound?.dispose?.();}catch(_){}
   try{mount?.dispose?.();}catch(_){}
  }
 }
}
const seedActive=()=>seedRuntime?.inspector.active()===true;
function seedCanvasWitness(display){
 const b=canvas.getBoundingClientRect(),gl=dayCanvasWitness(display);
 if(!gl||!(b.width>1&&b.height>1))return null;
 return typeof display.getContext!=='function'||(gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1)?gl:null;
}
function seedOpticalInput(){
 const x=seedRuntime;
 return x?.look!=='spatial'||!!x.spatialDraw&&x.spatialDraw===seedCanvasWitness(renderer);
}
function refreshVisibleSeed(){
 const r=seedRuntime?.station;
 if(r&&r===physicalRoom&&!document.hidden&&!roomTransit&&!path.length&&r.controls?.element.hidden===false)
   r.refreshStorage?.();
}
function seedScope(r=physicalRoom){
 return r&&r===physicalRoom&&r===seedHallStation&&!!renderer&&!document.hidden&&!busy()&&!roomTransit&&!path.length&&
   !drag&&!screenDrag&&!inspectionRoom&&!$('destinations').open&&r.controls?.element.hidden===false&&closeToBench();
}
function seedLayout(r){
 const el=r?.controls?.element;
 return el?window.ScienceForceMeterViewport?.measure(root,el):null;
}
function resetSeedOrbit(){
 const p=seedOrbit;seedOrbit=null;
 if(p&&root.hasPointerCapture?.(p.id))root.releasePointerCapture(p.id);
}
function seedNearPossible(){
 const r=root.getBoundingClientRect(),header=root.parentElement?.querySelector?.('.topbar')?.getBoundingClientRect(),badge=
  root.parentElement?.querySelector?.('.statusWidget')?.getBoundingClientRect();
 const {width:w,height:h}=r,top=header?.height?header.bottom-r.top:0;
 if(!Number.isFinite(w)||!Number.isFinite(h))return false;
 if(w>=660&&w>h&&h<=440)return w-Math.min(312,w-20)-27>=302&&h-9-Math.max(9,top+8)>=170;
 if(w<=650)return w-18>=302&&h-8-66-6-Math.max(9,top+6,64+(badge?.height||0)+6)>=170;
 // If the real safe slab still proves too small, the explicit lens
 // request is rejected without taking the existing walking controls.
 return w-18>=302&&h-66-6-Math.max(9,top+6)>=170;
}
function resetSeedPress(){
 const g=seedPress;seedPress=null;
 if(!g)return false;
 seedRuntime?.picker.cancel(g.ticket);
 if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);
 return true;
}
function cancelSeedView({notify=true}={}){
 if(!seedRuntime)return false;
 const x=seedRuntime,was=x.inspector.active();x.pointerFrame=x.spatialDraw=null;
 resetSeedPress();resetSeedOrbit();x.picker.invalidate();x.inspector.cancel();x.look='front';x.station.controls?.element.removeAttribute('data-seed-optics');
 if(notify&&x.station.getView().inspection)x.station.endInspection();
 x.station.revokeDraw?.();
 if(was){last=null;keys.clear();}
 return was;
}
function installSeedBench(T,cup,day,heat,force){
 const h=campus.scienceBench,mountAPI=window.ScienceSeedMount,bench=window.ScienceSeedObservationBench,
  note=window.ScienceSeedObservationSession,ui=window.ScienceSeedObservationControls,routes=window.ScienceSeedRouting,
  optic=window.ScienceSeedObservationInspector,pick=window.ScienceSeedTrayPick,witness=window.ScienceSeedReadWitness;
 if(!h?.hall||!campus.scienceFloor||!day||!heat||!force||!window.SeedLabCore||!mountAPI?.mount||!bench?.link||
    !note?.create||!ui?.build||!routes?.link||!optic?.create||!pick?.create||!witness?.check)return null;
 const mount=mountAPI.mount(T,h.hall,{floor:campus.scienceFloor,document});
 if(!mount)return null;
 let x,link,roster,accepted=false;
 try{
  const inspector=optic.create(T,{mount,walkerCamera:camera,reduced:()=>optionallyReduced.matches});
  if(!inspector)return null;
  const picker=pick.create(T,{mount,mountAPI,scene,currentFrame:()=>x?.pointerFrame});
  if(!picker)return null;
  link=bench.link({T,scene,cup,mount,mountAPI,createSession:()=>{
    let store;try{store=localStorage;}catch(_){}
    return note.create(window.SeedLabCore,{storage:store,confirmReplace:reason=>confirm(reason==='replace-manual-from-sample'?
     '开始新的实录会替换本浏览器保存的观察记录。确定继续？':'这会替换较早一轮观察记录。确定继续？')});
   },createControls:opts=>ui.build({...opts,spatial:typeof window.ScienceSeedPhysicalOrbit?.create==='function'}),host:{
     canActivate:r=>r===physicalRoom&&!busy()&&closeToBench()&&!document.hidden&&!roomTransit&&!path.length,
     onInspect(r,group){
      if(!seedScope(r)||inspector.active()||!seedNearPossible())return false;
      const el=r.controls.element,go=$('enter-hall'),wasHidden=go.hidden;
      // Only this explicit stable request may reclaim its disabled walking
      // affordance. Measure the proposed real visible layout, not the old one.
      el.setAttribute('data-seed-optics','true');go.hidden=true;
      const layout=seedLayout(r);
      if(!inspector.request({mode:'near',group,side:'front'},layout)){
       el.removeAttribute('data-seed-optics');go.hidden=wasHidden;return false;
      }
      x.look='front';x.pointerFrame=null;resetSeedPress();picker.invalidate();keys.clear();return true;
     },
     inspectionBusy:()=>inspector.active()&&!inspector.interactive(),
     nearPossible:seedNearPossible,look:()=>x?.look??'front',
     onView(r,group,which){
      if(!seedScope(r)||!inspector.interactive()||x.look===which)return false;
      const mode=['whole','spatial'].includes(which)?which:'near',side=which==='back'?'back':'front';
      if(!inspector.request({mode,group,side},seedLayout(r)))return false;
      x.look=which;x.spatialDraw=null;resetSeedOrbit();keys.clear();return true;
     },
     onExitInspect(r){
      if(inspector.active()&&!inspector.leave())inspector.cancel();
      x.pointerFrame=null;resetSeedOrbit();picker.invalidate();keys.clear();last=null;
      if(!inspector.active())r.controls?.element.removeAttribute('data-seed-optics');
     },
     cancelActions(){cancelSeedView({notify:false});},
     onExitFocus:()=>root.focus({preventScroll:true}),
     onCommittedFrame(){x.pointerFrame=null;picker.invalidate();}
   }});
  if(!link)return null;
  const station=link.station;
  roster=routes.link({doorAPI:window.ScienceHallDoor,scene,cup,day,heat,force,seed:mount,
   seedStation:station,seedMountAPI:mountAPI,enable:true});
  if(!roster)return null;
  x={station,mount,mountAPI,inspector,picker,witness,pointerFrame:null,spatialDraw:null,look:'front'};seedRuntime=x;
  accepted=true;return station;
 }finally{if(!accepted){roster?.restore();link?.dispose();mount.dispose();}}
}
function stampSeedWalking(){
 const x=seedRuntime,r=x?.station;
 if(!x||!seedScope(r)||x.inspector.active()){if(x){x.pointerFrame=null;resetSeedPress();x.picker.invalidate();}return;}
 const box=root.getBoundingClientRect();if(!(box.width>0&&box.height>0)){x.pointerFrame=null;return;}
 x.pointerFrame={camera,scene,rect:{left:box.left,top:box.top,width:box.width,height:box.height},
  ticket:r.session.getRenderState(),steady:true};
}
function seedDraw(t){
 const x=seedRuntime,r=x?.station;
 if(!x?.inspector.active())return false;
 if(!seedScope(r)){cancelSeedView();return false;}
 x.pointerFrame=null;
 const l=seedLayout(r),dt=last==null?0:Math.min(.12,Math.max(0,(t-last)/1000)),v=x.inspector.update(dt,l);
 if(!v){cancelSeedView();return false;}
 last=t;
 const go=$('enter-hall');if(!go.hidden&&document.activeElement===go)root.focus({preventScroll:true});go.hidden=true;
 const ticket=r.session.getRenderState(),lens=x.inspector.prepare(),q=x.inspector.measure();
 const receipt=q?.mode==='near'&&q.group?r.prepareDraw(q.group,ticket):null;
 const dir=v.getWorldDirection(new window.THREE.Vector3());
 r.stage?.setViewDirection(dir.y);
 positionBenchControls();
 const output=renderer,world=scene,physical=x.look==='spatial'||seedSpatialImageOnCanvas;
 const screen=()=>{
  if(physical)return seedCanvasWitness(output);
  const b=canvas.getBoundingClientRect();
  if(output.domElement!==canvas||!(b.width>0&&b.height>0))return null;
  return typeof output.getContext==='function'?stirCanvasContext(output):output;
 };
 const gl=screen(),before=output.info?.render?.frame;
 const nearSurface=q?.mode==='near'&&gl?forceReadSurface(output):null;
 let nativeReceipt=false,nativeScope=null;
 try{
  if(receipt&&nearSurface)nativeScope=x.witness.captureSelectedDraw?.(window.THREE,{renderer:output,scene:world,camera:v,
   mount:x.mount,mountAPI:x.mountAPI,group:q.group,side:q.side});
  if(gl)output.render(world,v);
 }catch(error){r.revokeDraw();throw error;}
 finally{nativeReceipt=nativeScope?.finish()===true;}
 const stats=output.info?.render,shown=nearSurface&&forceReadSurface(output);
 const nearDraw=q?.mode!=='near'||(nativeReceipt&&shown&&shown.gl===nearSurface.gl&&shown.layout===nearSurface.layout&&
  shown.frame>nearSurface.frame);
 // The original model can already contain a different observation day
 // while the canvas still contains the previous one. A geometrically
 // readable but skipped/offscreen draw cannot authorize recording.
 const drawn=gl&&output===renderer&&world===scene&&screen()===gl&&nearDraw&&
  (!stats||stats.triangles>0&&(!Number.isFinite(before)||stats.frame>before));
 const visible=x.inspector.confirmDraw(v,lens,{layout:seedLayout(r),verify:e=>
   !!drawn&&!!receipt&&seedScope(r)&&r.session.getRenderState()===ticket&&r.getView().inspection===e.group&&
   x.witness.check(window.THREE,{evidence:e,mount:x.mount,mountAPI:x.mountAPI,scene,opaqueRoots:[campus.root]})?.ok===true});
 if(q?.mode==='spatial'){
  x.spatialDraw=drawn?gl:null;
  if(drawn)seedSpatialImageOnCanvas=true;
  else resetSeedOrbit();
 }
 if(receipt&&visible)r.confirmDraw(receipt,visible.group,{owner:r,tray:visible.group,visible:true,steady:true});
 else r.revokeDraw();
 return true;
}
function seedKeys(e){
 if(!seedActive())return false;
 const x=seedRuntime,r=x.station,k=String(e.key||'').toLowerCase();
 if(k==='escape'){if(e.cancelable)e.preventDefault();r.endInspection();return true;}
 if(!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','f','b','e','shift'].includes(k))return false;
 if(r.controls?.element.contains?.(e.target))return true;
 if((k==='f'||k==='b')&&r.getView().inspection)r.chooseLook(k==='f'?'front':'back');
 else if(['whole','spatial'].includes(x.look)&&['arrowleft','arrowright'].includes(k)&&seedOpticalInput())x.inspector.orbit(k==='arrowleft'?-.24:.24);
 else if(x.look==='spatial'&&['arrowup','arrowdown'].includes(k)&&seedOpticalInput())x.inspector.orbit(0,k==='arrowup'?.24:-.24);
 if(e.cancelable)e.preventDefault();return true;
}
const forceInspection=(r=physicalRoom)=>r&&forceViewport?.station===r?forceViewport.input:null;
function forceGrabRender(r){
 if(r!==physicalRoom||!closeToBench()||busy()||document.hidden||r?.controls?.element.hidden!==false)return null;
 const drawn=forceInspection(r)?.grabFrame();
 return drawn?{...drawn,ticket:r.session.getRenderState()}:null;
}
function forceGrabRay(e,drawn){
 const rr=drawn?.rect,T=window.THREE;
 if(!rr||!T||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const cast=new T.Raycaster();
 cast.setFromCamera({x:(e.clientX-rr.left)*2/rr.width-1,y:1-(e.clientY-rr.top)*2/rr.height},drawn.camera);
 return cast;
}
function cancelForceTouch(finish){
 const g=forceTouch;if(!g)return false;
 forceTouch=null;root.classList.remove('screen-grabbing');
 if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);
 if(g.plan){
  const r=g.station;
  if(finish?.action&&r.session.getRenderState()===g.ticket)r.requestBenchAction(finish.action,undefined,g.ticket);
  // Retire the same dock owner even if the view already replaced its
  // draw receipt. Restore from the current solution, never a stale one.
  r.controls?.update(r.session.getState(),{pending:null});
  const current=r.session.getRenderState();
  if(g.ticket===current||r.stage?.placement?.carried){
   const ticket=g.ticket===current?r.invalidatePresentation?.():current;
   if(ticket&&r.stage?.update(ticket)&&forceViewport?.station===r)forceViewport.applied=ticket;
  }
 }
 return true;
}
// A real hanging or unloading specimen requires the same primary capture
// throughout transport. Merely reaching the true hook is not a valid release.
function forcePayloadOwned(g,e,preview){
 return g.station.session.getRenderState()===g.ticket&&root.hasPointerCapture?.(g.id)&&
  e.isPrimary===true&&e.pointerType===g.pointerType&&Number.isFinite(e.timeStamp)&&e.timeStamp>=g.pointerTime&&
  (preview?e.buttons===1&&(e.button===0||e.button===-1):e.buttons===0&&e.button===0);
}
// Only the actual empty-scale zero grip owns these pointer packets. Validate
// each held sample before it may enter the existing one-frame preview queue.
// Earlier accepted detents remain; a malformed packet only loses its lease.
function forceZeroPacket(g,e,preview){
 const valid=(s,release=false)=>s?.pointerId===g.id&&s.pointerType===g.pointerType&&
  ['mouse','pen','touch'].includes(s.pointerType)&&s.isPrimary===true&&
  Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&Number.isFinite(s.timeStamp)&&
  !s.altKey&&!s.ctrlKey&&!s.metaKey&&!s.shiftKey&&
  (release?s.buttons===0&&s.button===0:s.buttons===1&&(s.button===0||s.button===-1));
 if(!root.hasPointerCapture?.(g.id)||!valid(e,!preview)||e.timeStamp<g.pointerTime)return false;
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 if(!Array.isArray(samples))return false;
 let last=-Infinity;
 for(const s of samples){
  if(!valid(s)||s.timeStamp<last||s.timeStamp>e.timeStamp)return false;
  last=s.timeStamp;
 }
 return true;
}
function sampleForceTouch(g,e,{preview=true}={}){
 if(!g.plan||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 if(g.plan.kind==='forceMeterPayload'){
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return null;
  if(!forcePayloadOwned(g,e,preview)){if(preview)cancelForceTouch();return null;}
  g.pointerTime=e.timeStamp;
 }
 if(!g.dragging){
  if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<(g.plan.kind==='forceZeroTrim'?1.25:5))return null;
  g.dragging=true;
 }
 const render=forceGrabRender(g.station);
 if(g.plan.kind==='forceZeroTrim'&&
    (g.station.session.getRenderState()!==g.ticket||!root.hasPointerCapture?.(g.id)||e.isPrimary!==true||
     e.pointerType!==g.pointerType||!Number.isFinite(e.timeStamp)||e.timeStamp<g.pointerTime||
     (preview?e.buttons!==1||(e.button!==0&&e.button!==-1):e.buttons!==0||e.button!==0)))return null;
 if(!g.plan.acceptsRender(render)){cancelForceTouch();return null;}
 const raycaster=forceGrabRay(e,render);
 const sample=raycaster?g.plan.sample({render,raycaster}):null;
 if(g.plan.kind==='forceZeroTrim'){
   g.pointerTime=e.timeStamp;
   if(!sample){cancelForceTouch();return null;}
   const r=g.station;
   if(sample.trim!==g.ticket.solution.trim){
     const ok=r.requestBenchAction('trim',sample.trim,g.ticket),next=r.session.getRenderState();
     if(!ok||next.solution.trim!==sample.trim||!r.stage.update(next)){cancelForceTouch();return null;}
     g.ticket=next;forceViewport.applied=next;
   }
   return sample;
 }
 if(preview&&sample?.preview){
  const stage=g.station.stage;
  if(stage.update(g.ticket,{carried:true}))stage.preview(g.ticket,sample.preview);
 }else if(preview&&g.station.stage.placement?.carried)g.station.stage.update(g.ticket);
 return sample;
}
function cancelForceInspection(r=physicalRoom){
 cancelForceTouch();
 if(forceInspection(r)?.cancel()){keys.clear();last=null;r.invalidatePresentation?.();}
}
function installForceBench(T,cup,day,heat){
 const c=campus.scienceBench,mountAPI=window.ScienceForceMeterMount,bench=window.ScienceForceMeterBench,
  session=window.ScienceForceMeterSession,dock=window.ScienceForceMeterControls,routes=window.ScienceForceRouting,
  viewport=window.ScienceForceMeterViewport;
 if(!c?.hall||!campus.scienceFloor||!day||!heat||!mountAPI?.mount||!bench?.link||!session?.create||
    !dock?.build||!routes?.link||!viewport?.create)return null;
 const mount=mountAPI.mount(T,c.hall,{floor:campus.scienceFloor,document});
 if(!mount)return null;
 let link,roster,input,installed=false;
 try{
  link=bench.link({T,scene,cup,mount,walkerCamera:camera,forceMountAPI:mountAPI,
   createSession:()=>session.create(window.ForceMeterCore,window.ForceMeterEvidence),
   createControls:(parent,onAction,{options,onLens,onExitFocus})=>dock.build({parent,onAction,onLens,onExitFocus,
    core:window.ForceMeterCore,options}),
   host:{canActivate:r=>r===physicalRoom&&closeToBench()&&!busy(),
    onLens(r,view){
     if(r!==physicalRoom||!input)return false;
     const ok=view==='walk'||view==='return'?input.returnToWalk():input.request(view);
     if(ok){cancelForceTouch();keys.clear();r.invalidatePresentation?.();}return ok;
    },
    cancelActions(){if(!input)return false;const used=cancelForceTouch();return input.cancel()||used;},
    onExitFocus:()=>root.focus({preventScroll:true})},
   reduced:()=>optionallyReduced.matches});
  if(!link)return null;
  const station=link.station;
  roster=routes.link({doorAPI:window.ScienceHallDoor,scene,cup,day,heat,force:mount,forceStation:station,forceMountAPI:mountAPI,enable:true});
  if(!roster)return null;
  input=viewport.create({station,inspector:link.inspector,viewport:root,
   scope:()=>({room:physicalRoom,atBench:closeToBench(),visible:!!renderer&&!document.hidden,busy:busy(),
    menuOpen:$('destinations').open===true,traveling:roomTransit||path.length>0,
    inputBusy:!!(drag||screenDrag||inspectionRoom||dayInspection(physicalRoom)?.active()||heatInspection()?.active()),
    grabbing:!!forceTouch?.plan}),cancelGrab:()=>cancelForceTouch()});
  if(!input)return null;
  forceViewport={station,input,mount,inspector:link.inspector};
  installed=true;
  return station;
 }finally{
  if(!installed){roster?.restore();link?.dispose();mount.dispose();}
 }
}
// A valid optical proof also needs this exact visible renderer delivery.
let forceReadLease=null;
function forceReadSurface(display){
 const gl=stirCanvasContext(display),v=root.getBoundingClientRect?.(),c=canvas.getBoundingClientRect?.(),stats=display?.info?.render;
 if(!gl||![v?.left,v?.top,v?.width,v?.height,c?.left,c?.top,c?.width,c?.height,canvas.width,canvas.height,
    gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||
    v.width<=0||v.height<=0||c.width<=0||c.height<=0||canvas.width<=0||canvas.height<=0||
    gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0||
    c.left!==v.left||c.top!==v.top||c.width!==v.width||c.height!==v.height||!Number.isSafeInteger(stats?.frame))return null;
 return {gl,frame:stats.frame,layout:[v.left,v.top,v.width,v.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('|')};
}
function forceHallReadingPermitted(r){
 const lease=forceReadLease,surface=forceReadSurface(renderer);
 if(lease&&r===physicalRoom&&r===lease.r&&lease.display===renderer&&lease.scene===scene&&
    lease.ticket===r.session.getRenderState()&&surface&&surface.gl===lease.surface.gl&&
    surface.layout===lease.surface.layout&&surface.frame===lease.surface.frame&&forceInspection(r)?.readingPermitted())return true;
 forceReadLease=null;
 if(r?.session.getState().presented)r.invalidatePresentation?.();
 return false;
}
function forceDraw(t){
 forceReadLease=null;
 const r=physicalRoom,v=forceInspection(r);
 if(!v||!r.controls||r.controls.element.hidden){cancelForceTouch();return false;}
 const wasActive=v.active(),dt=last==null?0:Math.min(.12,Math.max(0,(t-last)/1000));
 const prior=r.session.getRenderState(),view=v.frame(dt),gesture=forceTouch;
 // HUD layout/optics can change without the viewport sending the held
 // pointer a move. Retire the real capture before painting another view
 // or replacing the ticket, not only when the pointer eventually lifts.
 if(gesture&&(!view||gesture.station!==r||gesture.plan&&!gesture.plan.acceptsRender(forceGrabRender(r))))cancelForceTouch();
 else if(gesture?.plan&&gesture.event){
  const event=gesture.event;gesture.event=null;sampleForceTouch(gesture,event);
 }
 if(!view){
  if(wasActive){keys.clear();last=null;if(r.session.getRenderState()===prior)r.invalidatePresentation?.();}
  return false;
 }
 const next=$('enter-hall');
 if(!next.hidden&&document.activeElement===next)root.focus({preventScroll:true});
 next.hidden=true;
 last=t;positionBenchControls();
 const optics=v.ticket(),ticket=r.session.getRenderState(),meter=forceViewport.mount;
 if(!forceTouch?.plan&&forceViewport.applied!==ticket){
   const painted=r.stage?.update(ticket)===true;
   forceViewport.applied=painted?ticket:null;
 }
 const display=renderer,origin=scene,before=forceReadSurface(display);
 display.render(origin,view);
 const after=forceReadSurface(display),delivered=()=>{
   const live=forceReadSurface(display);
   return before&&after&&live&&display===renderer&&origin===scene&&after.gl===before.gl&&after.layout===before.layout&&
    after.frame!==before.frame&&after.frame===live.frame&&after.gl===live.gl&&after.layout===live.layout&&display.info.render.triangles>0;
 };
 const witnessed=v.confirmDraw(view,optics,current=>{
   if(!delivered()||forceViewport.applied!==ticket||r.session.getRenderState()!==ticket)return false;
   const witness=window.ScienceForceMeterReadWitness;
   if(typeof witness?.check!=='function')return false;
   const receipt={
    ...forceViewport.inspector.measure(),...current,readingPermitted:true
   };
   // An unchanged camera and a fresh-looking mechanical ticket cannot
   // establish that a new object hasn't covered the engraved scale.
   return witness.check(window.THREE,{apparatus:meter.apparatus,camera:current.camera,
    measure:receipt,solution:ticket.solution,ticket,opaqueRoots:[campus.root]})?.ok===true;
 });
 if(witnessed?.readingPermitted&&v.readingPermitted()&&delivered()&&r.session.getRenderState()===ticket){
   if(!r.session.getState().presented)r.markPresented?.(ticket,{steady:true,readingPermitted:true});
   if(r.session.getState().presented&&r.session.getRenderState()===ticket)
    forceReadLease={r,display,scene:origin,ticket,surface:after};
 }else if(r.session.getState().presented)r.invalidatePresentation?.();
 return true;
}
const heatInspection=(r=physicalRoom)=>r&&heatViewport?.station===r?heatViewport.input:null;
function cancelHeatInspection(r=physicalRoom){if(heatInspection(r)?.cancel()){retireHeatEnds();keys.clear();last=null;}}
// Only a successfully presented, unchanged, original close-view frame may turn
// the thermostat. An already-running or previously heated trial is never cleared here.
let bathDialDraw=null,bathObservationPageActive=true;
// End material selection only opens the actual existing material selector.
// An end observation must be actually submitted; no new scientific authority.
let heatEndsRequest=null,heatEndsDraw=null,heatEndsPage=true;
function retireHeatEnds(){heatEndsRequest=heatEndsDraw=null;}
addEventListener('pagehide',()=>{heatEndsPage=false;retireHeatEnds();});addEventListener('pageshow',()=>{heatEndsPage=true;retireHeatEnds();});
addEventListener('blur',retireHeatEnds);document.addEventListener('visibilitychange',()=>{if(document.hidden)retireHeatEnds();});
function heatEndsScope(r,view){const s=r?.session?.getState(),h=heatInspection(r);return heatEndsPage&&document.hasFocus?.()!==false&&r===heatHallStation&&r===physicalRoom&&closeToBench()&&h?.active()&&h.endAvailable()&&h.endCamera()===view&&view?.isOrthographicCamera&&!!s&&!s.running&&!s.error&&
 r.controls?.element?.hidden===false&&r.controls.element.getAttribute('data-heat-panel')==='closed'&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&!busy()&&!document.hidden&&!$('destinations').open&&worldVisible(r.stage?.root);}
function requestHeatEnds(r){const h=heatInspection(r),view=h?.endCamera();if(h?.endsActive()){retireHeatEnds();return h.toggleEnds(false);}
 const s=forceReadSurface(renderer),layout=heatRecordBoxes(r),state=r.session.getState(),prior=bathDialDraw;
 if(!heatEndsScope(r,view)||heatEndsRequest||!s||!layout||!prior||prior.r!==r||prior.view!==view||prior.state!==state||prior.gl!==s.gl||!prior.cam.equals(view.matrixWorld)||!prior.lens.equals(view.projectionMatrix)||prior.key!==bathDrawKey())return false;
 heatEndsRequest={r,view,s,layout,state,cam:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};return true;}
function heatEndSurface(r,view){const T=window.THREE,root0=r.stage.root,layout=heatRecordBoxes(r),s=forceReadSurface(renderer);if(!T||!layout||!s||scene.getObjectById(root0.id)!==root0)return null;
 const targets=[],groups={},eye=view,fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
 for(const id of ['A','B']){const m=root0.getObjectByName('heat-rail-metal-'+id),label=root0.getObjectByName('heat-rail-letter-'+id),parts=[m,label];
  root0.traverse(n=>{if(new RegExp('^heat-rail-thermal-(?:top|under|side-(?:near|far))-'+id+'$').test(n.name)&&worldVisible(n)&&(!n.frustumCulled||fr.intersectsObject(n)))parts.push(n);});
  if(!m?.isMesh||!label?.isMesh||!worldVisible(m)||!worldVisible(label)||!fr.intersectsObject(m)||!fr.intersectsObject(label))return null;groups[id]={m,label,parts};targets.push(...parts);}
 const {v,boxes}=layout,V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
 const clear=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>v.left+3&&x<v.left+v.width-3&&y>v.top+3&&y<v.top+v.height-3&&!boxes.some(b=>b.width>0&&b.height>0&&x>=b.left&&x<=b.left+b.width&&y>=b.top&&y<=b.top+b.height)&&[canvas,root].includes(document.elementFromPoint?.(x,y));
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&worldVisible(o)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&m?.transparent!==true&&(m?.opacity??0)>=.999;};
 const cast=(x,y)=>{if(!clear(x,y))return [];ray.layers.mask=eye.layers.mask;ray.setFromCamera(new T.Vector2((x-v.left)*2/v.width-1,1-(y-v.top)*2/v.height),eye);ray.near=eye.near;ray.far=eye.far;return ray.intersectObject(scene,true).filter(solid);};
 const project=p=>{const q=p.project(eye);return Math.abs(q.z)<1?[v.left+(q.x+1)*v.width/2,v.top+(1-q.y)*v.height/2]:null;};
 function identity(id,minSize=0){const {label}=groups[id],b=label.geometry.boundingBox||((label.geometry.computeBoundingBox(),label.geometry.boundingBox)),corners=[];
  for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y]){const f=project(label.localToWorld(V(x,y,b.max.z)));if(!f)return false;corners.push(f);}
  const width=Math.max(...corners.map(p=>p[0]))-Math.min(...corners.map(p=>p[0])),height=Math.max(...corners.map(p=>p[1]))-Math.min(...corners.map(p=>p[1]));if(width<minSize||height<minSize)return false;
  return [.5,.26,.74].some(x=>[.5,.26,.74].some(y=>{const p=project(label.localToWorld(V(b.min.x+(b.max.x-b.min.x)*x,b.min.y+(b.max.y-b.min.y)*y,b.max.z)));return p&&cast(...p)[0]?.object===label;}));}
 function owner(x,y){const hits=cast(x,y),first=hits[0]?.object,name=first?.name||'',m=/^heat-rail-(?:metal|thermal-(?:top|under|side-(?:near|far)))-([AB])$/.exec(name);if(!m)return null;const id=m[1],group=groups[id],stock=hits.find(k=>!k.object.name.startsWith('heat-rail-thermal-'));if(!group.parts.includes(first)||stock?.object!==group.m)return null;const q=stock.point.clone().applyMatrix4(group.m.matrixWorld.clone().invert());group.m.geometry.computeBoundingBox();if(q.x<group.m.geometry.boundingBox.max.x-1.5-1e-7)return null;return id;}
 return {targets,identity,owner,layout,s};}
function heatEndPrimitiveWatch(parts,display,origin,eye,s){
 const gl=s.gl,W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,pins=new Map(),world=eye.matrixWorld.clone(),lens=eye.projectionMatrix.clone();
 for(const n of parts){const g=n.geometry,m=n.material,p=g?.attributes?.position,i=g?.index,total=i?.count??p?.count;if(!p||Array.isArray(m)||m?.visible===false||m.colorWrite===false||m.depthTest===false||!Number.isSafeInteger(total)||total<3||total%3||g.drawRange.start!==0||g.drawRange.count<total)return null;
  pins.set(n,{n,g,m,p,i,pa:p.array,ia:i?.array,pv:p.version,iv:i?.version,total,world:n.matrixWorld.clone(),side:m.side,map:m.map,mv:m.map?.version,depthWrite:m.depthWrite,wanted:m.transparent&&m.side===window.THREE.DoubleSide&&!m.forceSinglePass?2:1,seen:[]});}
 let bad=false,closed=false;
 const same=()=>world.equals(eye.matrixWorld)&&lens.equals(eye.projectionMatrix)&&display===renderer&&origin===scene&&display.getContext?.()===gl&&gl.isContextLost?.()===false&&display.getRenderTarget?.()===null&&display.getScissorTest?.()!==true&&
  [...pins.values()].every(p=>worldVisible(p.n)&&p.n.geometry===p.g&&p.n.material===p.m&&p.m.side===p.side&&p.m.map===p.map&&p.m.map?.version===p.mv&&p.m.depthWrite===p.depthWrite&&p.m.visible!==false&&p.m.colorWrite!==false&&p.m.depthTest!==false&&p.g.drawRange.start===0&&p.g.drawRange.count>=p.total&&p.g.attributes.position===p.p&&p.p.array===p.pa&&p.p.version===p.pv&&p.g.index===p.i&&p.i?.array===p.ia&&p.i?.version===p.iv&&p.world.equals(p.n.matrixWorld));
 function borrow(o,k,make){const old=o[k],desc=Object.getOwnPropertyDescriptor(o,k);if(typeof old!=='function')return null;const w=make(old);try{o[k]=w;}catch(_){return null;}if(o[k]!==w)return null;return ()=>{if(o[k]!==w)return false;try{if(desc)Object.defineProperty(o,k,desc);else delete o[k];return o[k]===old;}catch(_){return false;}};}
 function primitive(p,invoke){let calls=0,ends=0,ok=true;const undo=[],side=p.m.side;try{for(const name of ['drawArrays','drawElements']){const b=borrow(gl,name,old=>function(...a){calls++;try{const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[p.i?.array.BYTES_PER_ELEMENT],vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),full=p.i?name==='drawElements'&&a.length===4&&a[1]===p.total&&a[2]===type&&type!==undefined&&a[3]===0:name==='drawArrays'&&a.length===3&&a[1]===0&&a[2]===p.total;
   if(this!==gl||display.getContext?.()!==gl||gl.isContextLost?.()!==false||display.getRenderTarget?.()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)||a[0]!==gl.TRIANGLES||!full||!vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==W||vp[3]!==H||!mask||mask.length!==4||!Array.from(mask).every(x=>x===true))ok=false;
  }catch(_){ok=false;}const v=Reflect.apply(old,this,a);ends++;return v;});if(!b){ok=false;break;}undo.push(b);}
  const before=display.info.render.calls,result=invoke();if(!ok||calls!==1||ends!==1||display.info.render.calls!==before+1)bad=true;else p.seen.push(side);return result;
 }finally{for(const f of undo.reverse())if(!f())bad=true;}}
 const restore=borrow(display,'renderBufferDirect',old=>function(c,o,g,m,n,group){const p=pins.get(n),invoke=()=>Reflect.apply(old,this,[c,o,g,m,n,group]);if(!p)return invoke();if(this!==display||o!==origin||c!==eye||g!==p.g||m!==p.m||group||!p.world.equals(n.matrixWorld)||!world.equals(c.matrixWorld)||!lens.equals(c.projectionMatrix)){bad=true;return invoke();}return primitive(p,invoke);});
 if(!restore)return null;return {finish(drawn){if(closed)return null;closed=true;if(!restore())bad=true;if(!drawn||bad||!same()||display.info.render.frame!==s.frame+1)return null;for(const p of pins.values())if(p.seen.length!==p.wanted||p.wanted===2&&!(p.seen.includes(window.THREE.FrontSide)&&p.seen.includes(window.THREE.BackSide)))return null;return {valid:()=>same()&&display.info.render.frame===s.frame+1,parts:pins.size};}};
}
function prepareHeatEnds(r,view){const h=heatInspection(r),p=heatEndsRequest;heatEndsDraw=null;
 if(!heatEndsScope(r,view)||(!p&&!h.endsActive())){heatEndsRequest=null;return null;}
 const state=r.session.getState(),m=heatEndSurface(r,view);if(!m||p&&(p.r!==r||p.state!==state||p.view!==view||p.s.gl!==m.s.gl||p.s.layout!==m.s.layout||p.layout.key!==m.layout.key||!p.cam.equals(view.matrixWorld)||!p.lens.equals(view.projectionMatrix))){heatEndsRequest=null;return null;}
 let w;try{w=heatEndPrimitiveWatch(m.targets,renderer,scene,view,m.s);}catch(_){}if(!w){heatEndsRequest=null;return null;}return {r,view,m,state,p,w,cam:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};}
function finishHeatEnds(t,drawn){if(!t)return;let w=null;try{w=t.w.finish(drawn);}catch(_){}const s=forceReadSurface(renderer),h=heatInspection(t.r),ok=w&&s&&heatEndsScope(t.r,t.view)&&t.state===t.r.session.getState()&&s.gl===t.m.s.gl&&s.layout===t.m.s.layout&&s.frame===t.m.s.frame+1&&heatRecordBoxes(t.r)?.key===t.m.layout.key&&w.valid();
 if(t.p){const p=heatEndsRequest;heatEndsRequest=null;if(ok&&p===t.p&&t.m.identity('A')&&t.m.identity('B'))h.toggleEnds(true);return;}
 if(ok&&h.endsActive())heatEndsDraw={...t,witness:w,s};}
function prepareEndSelection(station,event,view){const t=heatEndsDraw,id=event.pointerId,type=event.pointerType,px=event.clientX,py=event.clientY,started=event.timeStamp,slop=type==='touch'?8:5;
 const current=()=>{const d=heatEndsDraw,s=forceReadSurface(renderer);return d&&t&&d.r===station&&d.state===t.state&&d.state===station.session.getState()&&d.view===view&&d.cam.equals(t.cam)&&d.lens.equals(t.lens)&&d.m.layout.key===t.m.layout.key&&d.m.layout.key===heatRecordBoxes(station)?.key&&s&&d.s.gl===s.gl&&d.s.layout===s.layout&&d.s.frame===s.frame&&d.witness.valid()&&heatEndsScope(station,view)&&heatInspection(station)?.endsActive()&&root.hasPointerCapture?.(id)?d:null;};
 const d=current(),lane=d?.m.owner(px,py);if(!lane||!d.m.identity(lane,18)||!d.m.identity(lane==='A'?'B':'A',18)||!Number.isFinite(started))return null;
 let live=true,last=started;function cancel(){live=false;}
 function point(e,release){if(!live||!current()||e.pointerId!==id||e.pointerType!==type||e.isPrimary!==true||e.buttons!==(release?0:1)||(release?e.button!==0:e.button!==-1&&e.button!==0)||!Number.isFinite(e.timeStamp)||e.timeStamp<last||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)){cancel();return false;}last=e.timeStamp;
  if(Math.hypot(e.clientX-px,e.clientY-py)>slop){cancel();return release?false:'orbit';}if(last-started>450){cancel();return false;}return true;}
 function path(e,release){let rows;try{rows=e.getCoalescedEvents?.()??[];}catch(_){cancel();return false;}if(!Array.isArray(rows)){cancel();return false;}for(const p of rows){const z=point(p,false);if(z!==true)return z;}return point(e,release);}
 return {exclusive:true,endSelect:true,at:()=>last,move:e=>path(e,false),finish(e){const ok=path(e,true),d=current();cancel();if(ok===true&&d?.m.owner(e.clientX,e.clientY)===lane&&d.m.identity(lane,18)&&station===physicalRoom){retireHeatEnds();heatInspection(station)?.toggleEnds(false);station.controls.openMaterial?.(lane);}},cancel};}

// A paused warm reading never gets a new observation ticket between
// pagehide and the next pageshow plus actual committed heat view.
addEventListener('pagehide',()=>{bathObservationPageActive=false;if(bathDialDraw?.write===false)bathDialDraw=null;});
addEventListener('pageshow',()=>{bathObservationPageActive=true;if(bathDialDraw?.write===false)bathDialDraw=null;});
// Only the original paused, ordinary in-scene heat trial may yield a record.
let heatRecordDraw=null,heatRepeatDraw=null,heatRepeatView=null,heatRepeatAt=null;
function heatRecordScope(r,repeating=false){
 return !!r&&r===heatHallStation&&r===physicalRoom&&closeToBench()&&
  r.controls?.element?.hidden===false&&r.controls.recordFieldsApplied?.()===true&&
  !!r.heatRecords&&(repeating?r.session.repeating()&&document.hasFocus?.()!==false:!r.session.repeating()&&!r.session.getState().running)&&!r.session.getState().error&&!heatInspection(r)?.active()&&
  scene?.getObjectById(r.stage.root.id)===r.stage.root&&worldVisible(r.stage.root)&&
  !inspectionRoom&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!busy()&&!document.hidden&&!$('destinations').open;
}
function heatRecordBoxes(r){
 const v=root.getBoundingClientRect(),dock=r?.controls?.element;
 if(!dock)return null;
 const nodes=[dock,...['.topbar','.statusWidget','.movement','#enter-hall','#stop-travel','.keys'].map(s=>root.parentElement?.querySelector(s))],
  boxes=nodes.filter(n=>n&&!n.hidden&&!n.closest?.('[hidden]')).map(n=>n.getBoundingClientRect());
 if(![v,...boxes].every(b=>[b?.left,b?.top,b?.width,b?.height].every(Number.isFinite))||
    !(v.width>0&&v.height>0&&boxes[0]?.width>0&&boxes[0]?.height>0))return null;
 return {v,boxes,key:JSON.stringify([v,...boxes].map(b=>[b.left,b.top,b.width,b.height]))};
}
function heatRecordGeometry(d,cast=false){
 const T=window.THREE,{eye,witness,layout}=d,{v,boxes}=layout,ray=cast?new T.Raycaster():null;
 function solid(k){const o=k.object,m=Array.isArray(o.material)?o.material[k.face?.materialIndex]:o.material;
  return o.isMesh&&worldVisible(o)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&m?.transparent!==true&&(m?.opacity??0)>=.999;}
 return ['A','B'].every(k=>{
  const gauge=witness.probes[k].gauge;gauge.geometry.computeBoundingBox();const b=gauge.geometry.boundingBox;
  return [.5,.25,.75].some(x=>[.5,.25,.75].some(y=>{
   const p=gauge.localToWorld(new T.Vector3(b.min.x+(b.max.x-b.min.x)*x,b.min.y+(b.max.y-b.min.y)*y,b.max.z)),q=p.project(eye);
   const sx=v.left+(q.x+1)*v.width/2,sy=v.top+(1-q.y)*v.height/2;
   if(Math.abs(q.z)>=1||sx<v.left+3||sx>v.left+v.width-3||sy<v.top+3||sy>v.top+v.height-3||
      boxes.some(b=>b.width>0&&b.height>0&&sx>=b.left&&sx<=b.left+b.width&&sy>=b.top&&sy<=b.top+b.height))return false;
   if(!cast)return true;
   ray.layers.mask=eye.layers.mask;ray.setFromCamera(new T.Vector2(q.x,q.y),eye);ray.far=Infinity;
   const own=ray.intersectObject(gauge,false)[0];if(!own)return false;
   ray.far=own.distance-.00008;const blocked=ray.intersectObject(scene,true).some(solid);ray.far=Infinity;return !blocked;
  }));
 });
}
function heatRecordHud(r,state){
 return r.controls.recordFieldsApplied?.()===true&&r.controls.recordHudMatches?.(state)===true;
}
function prepareHeatRecord(r,display,origin,eye){
 heatRecordDraw=null;
 const repeating=r===heatHallStation&&r?.session?.repeating?.();
 if(eye!==camera||!heatRecordScope(r,repeating))return null;
 const surface=forceReadSurface(display),layout=heatRecordBoxes(r),state=r.session.getState();
 if(!surface||!layout||!microscopeObjectiveRect()||!heatRecordHud(r,state))return null;
 const witness=window.ScienceHeatRailRecords.capture(r.stage,state,window.HeatRailEvidence);
 if(!witness)return null;
 const q={r,display,origin,eye,surface,layout,state,witness,world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),repeating};
 if(!repeating)return q;
 if(heatRepeatView&&(heatRepeatView.gl!==surface.gl||heatRepeatView.layout!==surface.layout||
    heatRepeatView.box!==layout.key||!heatRepeatView.world.equals(q.world)||!heatRepeatView.lens.equals(q.lens)))return null;
 // Only this transaction requires a fresh native draw of both original LCDs.
 // Restore the existing callbacks on completion, rejection or a render throw.
 const marks=new Set(),restore=[];
 for(const k of ['A','B']){
  const o=witness.probes[k].gauge,old=o.onAfterRender,geo=o.geometry,mat=o.material;
  const draw=function(renderer,scene,camera,geometry,material,group){
   old?.apply(this,arguments);
   const count=geo.index?.count??geo.attributes.position?.count;
   if(renderer===display&&scene===origin&&camera===eye&&geometry===geo&&material===mat&&
      mat.visible!==false&&mat.depthTest!==false&&mat.colorWrite!==false&&geo.drawRange.start===0&&
      geo.drawRange.count>=count&&Number.isFinite(count)&&count>=3&&group==null)marks.add(k);
  };
  o.onAfterRender=draw;restore.push(()=>{if(o.onAfterRender===draw)o.onAfterRender=old;});
 }
 q.marks=marks;q.release=()=>restore.forEach(f=>f());heatRepeatDraw=q;
 return q;
}
function heatRecordMatches(d,after,changed=false){
 return d&&after&&heatRecordScope(d.r,d.repeating===true)&&d.display===renderer&&d.origin===scene&&d.eye===camera&&
   d.state===d.r.session.getState()&&d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix)&&
   d.surface.gl===after.gl&&d.surface.layout===after.layout&&(changed?after.frame>d.surface.frame:after.frame===d.surface.frame)&&
   !!microscopeObjectiveRect()&&d.layout.key===heatRecordBoxes(d.r)?.key&&heatRecordHud(d.r,d.state)&&
   window.ScienceHeatRailRecords.sameWitness(d.witness,d.r.stage,d.state,window.HeatRailEvidence);
}
function currentHeatRecord(r){
 const d=heatRecordDraw,ok=d?.r===r&&heatRecordMatches(d,forceReadSurface(renderer));
 if(!ok&&d?.r===r)heatRecordDraw=null;
 return ok?d:null;
}
function syncHeatRecords(r,d=currentHeatRecord(r)){
 if(r?.heatRecords&&r.session)r.controls?.setRecordStatus?.(r.heatRecords.status(r.session.getState(),d));
}
function retireHeatRecords(r){
 if(r?.heatRecords){heatRecordDraw=null;syncHeatRecords(r,null);}
}
function releaseHeatRepeatDraw(){
 heatRepeatDraw?.release();heatRepeatDraw=null;
}
function cancelHeatRepeat(r=heatHallStation){
 if(!r?.session?.repeating?.())return false;
 releaseHeatRepeatDraw();heatRepeatAt=heatRepeatView=null;
 const stopped=r.session.cancelRepeat();
 if(stopped)paintRoom(r,stopped);
 return !!stopped;
}
function startHeatRepeat(r,id){
 if(!heatRecordScope(r)||!Number.isSafeInteger(id))return false;
 const row=r.heatRecords.getRows().find(x=>x.id===id);
 if(!row)return false;
 const next=r.session.beginRepeat(row.timeSec);
 if(!next)return false;
 heatRepeatAt=heatRepeatView=null;paintRoom(r,next);return true;
}
function presentHeatRecord(d,r,t){
 const s=d&&forceReadSurface(d.display);
 if(r===heatHallStation&&r?.session?.repeating?.()){
  const accepted=d?.repeating&&d===heatRepeatDraw&&d.marks.size===2&&
   heatRecordMatches(d,s,true)&&dayDrawCommitted(d.display,d.origin,d.surface.gl,d.surface.frame)&&heatRecordGeometry(d,true);
  releaseHeatRepeatDraw();
  if(!accepted){cancelHeatRepeat(r);return;}
  heatRepeatAt=t;heatRepeatView={gl:s.gl,layout:s.layout,box:d.layout.key,world:d.world,lens:d.lens};
  const next=r.session.confirmRepeat(d.state);
  if(!next){cancelHeatRepeat(r);return;}
  if(!r.session.repeating()){heatRepeatAt=heatRepeatView=null;paintRoom(r,next);}
  return;
 }
 releaseHeatRepeatDraw();
 if(heatRecordMatches(d,s,true)&&dayDrawCommitted(d.display,d.origin,d.surface.gl,d.surface.frame)&&heatRecordGeometry(d))
  heatRecordDraw={...d,surface:s,renderFrame:s.frame};
 if(r?.heatRecords)syncHeatRecords(r);
}
function saveHeatRecord(r){
 if(!r?.heatRecords||r!==physicalRoom)return false;
 if(!heatRecordScope(r)){retireHeatRecords(r);return false;}
 const d=currentHeatRecord(r),valid=d&&heatRecordGeometry(d,true);
 if(d&&!valid)heatRecordDraw=null;
 const ok=r.heatRecords.save(r.session.getState(),valid?d:null);syncHeatRecords(r,valid?d:null);return ok;
}
function clearHeatRecords(r){
 if(!r?.heatRecords||r!==physicalRoom||!closeToBench()||!r.controls?.recordHistoryOpen?.()||
    r.session.getState().running||heatInspection(r)?.active()||inspectionRoom||roomTransit||path.length||drag||screenDrag||busy()||document.hidden)return false;
 r.heatRecords.clear();retireHeatRecords(r);return true;
}
function bathDrawKey(){
 const v=root.getBoundingClientRect?.(),b=canvas.getBoundingClientRect?.();
 if(!v||!b||v.width<=0||v.height<=0||['left','top','width','height'].some(k=>!Number.isFinite(v[k])||v[k]!==b[k]))return null;
 return [v.left,v.top,v.width,v.height].join('|');
}
function bathDrawn(r,view,prior,seq,gl){
 const state=r?.session?.getState(),key=bathDrawKey();
 if(!state||!Number.isFinite(state.t)||state.t<0||state.running||
    (state.t!==0&&!bathObservationPageActive)||!view?.isOrthographicCamera||!key||r!==physicalRoom||
    !heatInspection(r)?.active()||r.controls?.element?.getAttribute('data-heat-panel')!=='closed'||
    !dayDrawCommitted(renderer,scene,gl,seq))return;
 bathDialDraw=prior&&prior.r===r&&prior.view===view&&prior.gl===gl&&prior.key===key&&prior.state===state&&
  prior.cam.equals(view.matrixWorld)&&prior.lens.equals(view.projectionMatrix)?prior:
  {r,view,gl,key,state,write:state.t===0,cam:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
}
function prepareBathDial(station,mount,event,view,at,start){
 const plan=window.ScienceHeatRailProbeGrab?.planBathDial?.(window.THREE,{stage:mount.apparatus,raycaster:start,scene});
 if(!plan)return null;
 const token=bathDialDraw,api=plan.dial,id=event.pointerId,type=event.pointerType;
 let prior=plan.angle,lastTime=event.timeStamp,setting=token?.state.params.bathC,lease=null,done=false,traveled=false;
 const originX=event.clientX,originY=event.clientY,startedAt=event.timeStamp,slop=type==='touch'?8:4;
 const owned=()=>!done&&token&&token===bathDialDraw&&token.r===station&&token.view===view&&token.gl===dayCanvasWitness(renderer)&&
  station===physicalRoom&&token.state===station.session.getState()&&!token.state.running&&
  (token.write?token.state.t===0:token.state.t>0&&bathObservationPageActive)&&
  root.hasPointerCapture?.(id)&&station.controls?.element?.getAttribute('data-heat-panel')==='closed'&&
  token.key===bathDrawKey()&&token.cam.equals(view.matrixWorld)&&token.lens.equals(view.projectionMatrix)&&
  api.physicalSetting===token.state.params.bathC&&!document.hidden&&!busy()&&!roomTransit&&!path.length;
 function cancel(){if(!done){done=true;if(lease)api.close(lease);}}
 const inert={exclusive:true,at:()=>lastTime,move(){},finish(){},cancel(){}};
 if(!owned()||!Number.isFinite(prior)||!Number.isFinite(lastTime)||event.isPrimary!==true||event.buttons!==1)return inert;
 // Only a cold trial may preview/change the thermostat. In a paused warm
 // trial the identical real knob can own a short observation point, but
 // never starts the write lease or moves the physical setpoint.
 if(!token.write){
  function tapPoint(e,release){
   if(!e||!owned()||api.wheel?.userData.displayC!==token.state.params.bathC||
       e.pointerId!==id||e.pointerType!==type||e.isPrimary!==true||
       !Number.isFinite(e.timeStamp)||e.timeStamp<lastTime||e.timeStamp-startedAt>450||
       e.buttons!==(release?0:1)||(release?e.button!==0:e.button!==-1&&e.button!==0)||
       !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
       Math.hypot(e.clientX-originX,e.clientY-originY)>slop){cancel();return false;}
   const ray=at(e.clientX,e.clientY)?.ray,a=ray&&plan.sample(ray,release);
   if(!Number.isFinite(a)||Math.abs(Math.atan2(Math.sin(a-prior),Math.cos(a-prior)))>1.68){cancel();return false;}
   lastTime=e.timeStamp;prior=a;return true;
  }
  function tap(e,release){
   // Do not let a grouped excursion which returned to the down point
   // become a short observation. Each coalesced move is a held contact.
   let path;
   try{path=e.getCoalescedEvents?.()??[];}catch(_){cancel();return false;}
   if(!Array.isArray(path)){cancel();return false;}
   for(const point of path)if(!tapPoint(point,false))return false;
   return tapPoint(e,release);
  }
  return {exclusive:true,at:()=>lastTime,move(e){tap(e,false);},finish(e){
   const ok=tap(e,true);cancel();
   if(ok&&heatInspection(station)?.toggleDial(view))bathDialDraw=null;
  },cancel};
 }
 lease=api.start();
 function sample(e,release){
  if(!owned()||!api.owns(lease)||e.pointerId!==id||e.pointerType!==type||e.isPrimary!==true||
      !Number.isFinite(e.timeStamp)||e.timeStamp<lastTime||e.buttons!==(release?0:1)||
      (release?e.button!==0:e.button!==-1&&e.button!==0)){cancel();return false;}
  if(Math.hypot(e.clientX-originX,e.clientY-originY)>slop)traveled=true;
  const ray=at(e.clientX,e.clientY)?.ray,a=ray&&plan.sample(ray,release);
  if(!Number.isFinite(a)){cancel();return false;}
  const delta=Math.atan2(Math.sin(a-prior),Math.cos(a-prior));
  if(Math.abs(delta)>1.68){cancel();return false;}
  lastTime=e.timeStamp;prior=a;setting=Math.max(40,Math.min(80,setting+delta*30/Math.PI));
  return api.aim(lease,Math.round(setting));
 }
 return {exclusive:true,at:()=>lastTime,move(e){sample(e,false);},finish(e){
   const ok=sample(e,true),value=Math.round(setting);cancel();
   if(ok&&value!==token.state.params.bathC)paintRoom(station,station.session.dispatch('bathC',value));
   else if(ok&&!traveled&&e.timeStamp-startedAt<=450&&heatInspection(station)?.toggleDial(view))bathDialDraw=null;
  },cancel};
}
function installHeatViewport(link,prepareProbe){
 if(heatViewport||!link?.station||!link.inspector)return null;
 const station=link.station;
 let trialRevision=0;
 // A newer accepted run, pause or reset owns this trial even when the
 // original Core retains the same setup object. A RAF is not a command.
 let exclusive=null;
 function prepareOwnedProbe(opts){
  const revision=trialRevision,probe=prepareProbe(opts);
  if(!probe)return null;
  const wrapped={exclusive:probe.exclusive===true,endSelect:probe.endSelect===true,at:probe.at,
   move(e){if(revision===trialRevision)return probe.move(e);else wrapped.cancel();},
   finish(e){if(exclusive===wrapped)exclusive=null;if(revision===trialRevision)probe.finish(e);else probe.cancel();},
   cancel(){if(exclusive===wrapped)exclusive=null;probe.cancel();}};
  if(wrapped.exclusive)exclusive=wrapped;
  return wrapped;
 }
 const input=window.ScienceHeatRailViewport?.create({station,inspector:link.inspector,viewport:root,prepareProbe:prepareOwnedProbe,
   scope:()=>({room:physicalRoom,atBench:closeToBench(),visible:!!renderer&&!document.hidden,busy:busy(),
     menuOpen:$('destinations').open===true,traveling:roomTransit||path.length>0,
     inputBusy:!!(drag||screenDrag||inspectionRoom||dayInspection(physicalRoom)?.active())})});
 if(!input)return null;
 station.retirePendingHeatProbe=()=>{trialRevision++;exclusive?.cancel();};
 heatViewport={station,input};return input;
}
// Preview gesture only until clean pointerup: short taps and changes that
// invalidated the captured projection do not alter either original trial.
function prepareHeatProbe(station,mount,{event,camera:drawCamera,rect}){
 const T=window.THREE,state=station.session?.getState();
 if(!state?.params||physicalRoom!==station||!closeToBench())return null;
 if(heatInspection(station)?.endsActive())return prepareEndSelection(station,event,drawCamera);
 const pointer=new T.Raycaster();
 const px=event.clientX,py=event.clientY,slop=event.pointerType==='touch'?8:5;
 const at=(x,y)=>{
  const u=(x-rect.left)*2/rect.width-1,v=1-(y-rect.top)*2/rect.height;
  if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>1||Math.abs(v)>1)return null;
  pointer.setFromCamera(new T.Vector2(u,v),drawCamera);return pointer;
 };
 const start=at(px,py);
 if(!start)return null;
 const bath=prepareBathDial(station,mount,event,drawCamera,at,start);if(bath)return bath;
 const plan=window.ScienceHeatRailProbeGrab?.plan(T,{stage:mount.apparatus,raycaster:start,
  camera:drawCamera,rect,core:window.HeatRailCore,params:state.params,opaqueRoots:[campus.root]});
 if(!plan)return null;
 const probeId=event.pointerId,probeType=event.pointerType;
 let lastTime=event.timeStamp,aimed=false,live=event.isPrimary===true&&event.button===0&&event.buttons===1&&
  Number.isFinite(lastTime)&&root.hasPointerCapture?.(probeId)===true;
 function track(e,release){
  // A mounted probe, like the bath dial, may change the existing trial
  // only through its own still-held primary press and a clean release.
  if(!live||physicalRoom!==station||station.session.getState().params!==state.params||
     e.pointerId!==probeId||e.pointerType!==probeType||e.isPrimary!==true||!root.hasPointerCapture?.(probeId)||
     !Number.isFinite(e.timeStamp)||e.timeStamp<lastTime||e.buttons!==(release?0:1)||
     (release?e.button!==0:e.button!==-1&&e.button!==0)){live=false;return null;}
  lastTime=e.timeStamp;
  const dx=e.clientX-px,dy=e.clientY-py,len=Math.hypot(dx,dy);
  if(!Number.isFinite(len)||len<=slop)return aimed?plan.origin:null;
  aimed=true;
  const k=(len-slop)/len,cast=at(px+dx*k,py+dy*k);
  return cast?plan.sample(cast.ray):null;
 }
 return {exclusive:true,at:()=>lastTime,move(e){track(e,false);},finish(e){
  const value=track(e,true);live=false;
  if(Number.isFinite(value)&&value!==plan.origin)paintRoom(station,station.session.dispatch(plan.field,value));
 },cancel(){live=false;}};
}
function installHeatBench(T,cup,mounted,day){
 const c=campus.scienceBench,place=window.ScienceHeatRailMount,session=window.ScienceHeatRailSession,
  controls=window.ScienceHeatRailControls,bench=window.ScienceHeatRailBench,routes=window.ScienceHeatRouting;
 if(!c?.hall||!campus.scienceFloor||!day||!place?.mount||!session?.create||
    !controls?.build||!bench?.link||!routes?.link||!window.ScienceHeatRailViewport?.create)return null;
 const specimen=place.mount(T,c.hall,{floor:campus.scienceFloor,document});
 if(!specimen)return null;
 let link,roster,installed=false;
 try{
  link=bench.link({T,scene,cup,mount:specimen,walkerCamera:camera,
   createSession:()=>session.create(window.HeatRailCore,window.HeatRailEvidence),
   createControls:(parent,onAction,{onExitFocus})=>controls.build({parent,onAction,onExitFocus,core:window.HeatRailCore}),
   host:{canActivate:r=>r===physicalRoom&&closeToBench()&&!busy(),
    cancelProbe:r=>heatInspection(r)?.cancel()===true,onExitFocus:()=>root.focus({preventScroll:true})},
   reduced:()=>optionallyReduced.matches});
  if(!link)return null;
  const station=link.station;
  station.labName='热传导';
  station.heatRecords=window.ScienceHeatRailRecords?.create(window.HeatRailEvidence);
  roster=routes.link({doorAPI:window.ScienceHallDoor,scene,cup,dig:mounted.station,day,
   digFootprint:mounted.footprint,heat:specimen,heatStation:station,enable:true});
  if(!roster||!installHeatViewport(link,opts=>prepareHeatProbe(station,specimen,opts)))return null;
  installed=true;
  return station;
 }finally{
  if(!installed){roster?.restore();link?.dispose();specimen.dispose();}
 }
}
function tickHeatView(r,elapsed){
 const old=r?.session?.getState();
 if(!old?.running||!r.session.tick)return;
 if(r===heatHallStation&&r.session.repeating()&&(!heatRecordScope(r,true)||elapsed>.160)){cancelHeatRepeat(r);return;}
 const next=r.session.tick(elapsed);
 if(next&&next!==old)paintRoom(r,next);
}

const inspectionSeats=Object.freeze({sealed:[-.392,2.44,-.12],open:[.668,2.44,-.12]});
function filterCompactReadView(T,r,rig,view,box,hud){
 const w=box.width,h=box.height,rect=s=>document.querySelector?.(s)?.getBoundingClientRect?.(),
   bar=rect('.topbar'),status=rect('.statusWidget'),keysBox=rect('.keys'),steps=rect('.movement'),buttons=rect('.touch-controls');
 if(![box.left,box.top,w,h,hud.left,hud.right,hud.top,bar?.bottom].every(Number.isFinite)||
    !view?.out?.top?.visible||!view.samples?.filter?.length||!r.door?.classify)return null;
 const rim=rig.getObjectByName('rounded thick upper glass lip'),grains=view.samples.filter.filter(o=>o.visible);
 if(!rim?.geometry?.parameters?.radius||!grains.length)return null;
 const top=bar.bottom-box.top+10,actionEdge=w<=650?117:127,dock=hud.top-box.top-8,
   short=w>=320&&w<=650&&h>=380&&h<=600&&innerWidth>=320&&innerWidth<=650&&innerHeight>=380&&innerHeight<=600,
   placed=root.parentElement?.hasAttribute?.('data-filter-paper-detail')===true;
 if(placed&&!short)return null;
 // Keep the world view in an existing clear zone. The compact right
 // pocket also reserves the existing switch even before it is visible.
 function safe({l,r,t,b,compare,lowered=false}){
  for(const e of lowered?[status,keysBox]:[status,keysBox,steps,buttons]){
   if(!(e?.width>0&&e?.height>0)||e.left-box.left>=r||e.right-box.left<=l)continue;
   const y=e.top-box.top,stop=e.bottom-box.top;
   if(y<h*.40)t=Math.max(t,stop+7);
   else b=Math.min(b,y-7);
  }
  return {l,r,t,b,compare,lowered};
 }
 const left=safe({l:16,r:hud.left-box.left-10,t:top,b:h-17,compare:true}),
   right=safe({l:hud.right-box.left+10,r:w-16,t:Math.max(top,actionEdge),b:h-17,compare:true});
 const viable=[left,right].filter(b=>b.r-b.l>=175&&b.b-b.t>=180).sort((a,b)=>(b.r-b.l)*(b.b-b.t)-(a.r-a.l)*(a.b-a.t));
 const storyFoot=short&&!placed?h-12-hud.height-8:dock;
 const detail=safe({l:15,r:w-15,t:Math.max(top,actionEdge),b:storyFoot,compare:false,lowered:short});
 if(detail.r-detail.l>=130&&detail.b-detail.t>=90)viable.push(detail);
 if(!viable.length)return null;
 const pool=view.out.top;
 const waterState=viable.some(a=>a.compare)?[pool.position.y,pool.scale.x]:[];
 const key=[w,h,...viable.flatMap(b=>[b.l,b.r,b.t,b.b,b.lowered]),
   ...waterState,...grains.map(o=>o.id)].join('|');
 if(r.filterCompactFit?.key===key)return r.filterCompactFit.view;
 const cache=view=>{r.filterCompactFit={key,view};return view;};
 const a=view.funnel.position, v=()=>new T.Vector3(),V=(x,y,z)=>new T.Vector3(x,y,z);
 const c=r.filterCompactCamera??=new T.PerspectiveCamera(52,w/h,.055,120),ray=new T.Raycaster(),q=new T.Box3(),at=v();
 const grainSites=grains.map(o=>({o,points:[
   [.0049,0,0],[-.0049,0,0],[0,.0049,0],[0,-.0049,0],[0,0,.0049],[0,0,-.0049]
 ].map(p=>o.localToWorld(V(...p)))}));
 const opaque=m=>m?.visible!==false&&!m?.transparent&&m?.opacity>0&&m?.depthWrite!==false;
 const solids=[],paperCandidates=[];
 rig.traverseVisible(o=>{
  if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(opaque)){
   if(o.name==='seated dry pleated-paper cone with physical thickness')paperCandidates.push(o);
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   solids.push({o,box:new T.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)});
  }
 });
 const bounds=points=>{
  let lx=Infinity,ly=Infinity,hx=-Infinity,hy=-Infinity;
  for(const pt of points){
   const value=at.copy(pt).applyMatrix4(c.matrixWorldInverse);
   if(value.z>=-.066)return null;
   const x=-value.x/value.z,y=-value.y/value.z;
   lx=Math.min(lx,x);hx=Math.max(hx,x);ly=Math.min(ly,y);hy=Math.max(hy,y);
  }
  return [lx,ly,hx,hy];
 };
 const reachable=(p,o)=>{
  const d=at.copy(p).sub(c.position),length=d.length();
  ray.set(c.position,d.normalize());ray.near=c.near;ray.far=length+.0008;
  const hit=ray.intersectObject(o,false)[0];if(!hit)return false;
  ray.far=hit.distance-.00005;
  for(const b of solids){
   if(b.o===o)continue;
   const edge=ray.ray.intersectBox(b.box,dummy);
   if(edge&&edge.distanceToSquared(c.position)<hit.distance*hit.distance&&ray.intersectObject(b.o,false).length)return false;
  }
  return true;
 };
 const dummy=v(),spin=Math.PI/12;
 const liquid=Array.from({length:24},(_,i)=>pool.localToWorld(V(.84*Math.cos(i*spin),.84*Math.sin(i*spin),0)));
 const lipR=rim.geometry.parameters.radius;
 const lip=Array.from({length:24},(_,i)=>rim.localToWorld(V(lipR*Math.cos(i*spin),lipR*Math.sin(i*spin),0)));
 const aperture=rig.localToWorld(V(a.x,view.mouth+.002,a.z));
 const targets=grainSites.flatMap(x=>x.points);
 const paper=paperCandidates.find(o=>o.getWorldPosition(v()).distanceTo(view.funnel.getWorldPosition(v()))<.002);
 const paperContext=[];
 if(paper?.geometry?.parameters?.points?.length){
  const {points,segments}=paper.geometry.parameters,p=points[3],q=points[4],width=(p.x+q.x)*.5,height=(p.y+q.y)*.5;
  if(Number.isFinite(width)&&Number.isFinite(height))for(let i=0;i<segments;i+=Math.max(1,Math.floor(segments/16))){
   const r=i*2*Math.PI/segments;
   paperContext.push(paper.localToWorld(V(width*Math.sin(r),height,width*Math.cos(r))));
  }
 }
 function pose(y,dist,angle,compare){
  const rad=angle*Math.PI/180;
  c.position.copy(rig.localToWorld(V(a.x+Math.sin(rad)*dist,y,a.z+Math.cos(rad)*dist)));
  if(r.door.classify(c.position)!=='inside')return false;
  // These bounded views position the eye above the actual lip, clear
  // of every opaque stand/paper surface in its near field.
  q.setFromPoints([c.position]).expandByScalar(.055);
  if(solids.some(x=>x.box.intersectsBox(q)))return false;
  c.aspect=w/h;c.clearViewOffset();c.lookAt(rig.localToWorld(V(a.x,compare?1.32:1.53,a.z)));c.updateMatrixWorld(true);
  return grainSites.every(mark=>mark.points.every(pt=>reachable(pt,mark.o)));
 }
 function fit(area,points,minGrain){
   const b=bounds(points);if(!b)return false;
   const [lx,ly,hx,hy]=b,fx=(area.r-area.l-16)/(hx-lx),fy=(area.b-area.t-16)/(hy-ly),
     focal=Math.min(fx,fy,h*(area.compare?2.15:1.60)),fov=Math.atan(h*.5/focal)*360/Math.PI;
   if(!Number.isFinite(fov)||fov<24||fov>80)return false;
   for(const mark of grainSites){
    const [x,y,X,Y]=bounds(mark.points);
    if(Math.min((X-x)*focal,(Y-y)*focal)<minGrain)return false;
   }
   c.fov=fov;
   c.setViewOffset(w,h,focal*(lx+hx)*.5+w*.5-(area.l+area.r)*.5,
     h*.5-focal*(ly+hy)*.5-(area.t+area.b)*.5,w,h);
   // 'Look at the paper' still shows the paper inside the actual glass.
   // Compact mode can crop the receiving cup out; it cannot float bare
   // particles on a backdrop or erase any actual part of the apparatus.
   const present=p=>{const v=p.clone().project(c),x=(v.x+1)*w*.5,y=(1-v.y)*h*.5;
    return Math.abs(v.z)<1&&x>area.l&&x<area.r&&y>area.t&&y<area.b;};
   if(lip.filter(present).length>=(area.compare?2:3))return true;
   return !area.compare&&paperContext.filter(p=>present(p)&&reachable(p,paper)).length>=4;
 }
 for(const area of viable){
  const trials=area.compare?
    [[2.47,.40,-75],[2.33,.40,-75],[2.17,.31,-75],[2.47,.40,75]]:
    [[2.17,.12,-75],[2.17,.30,-75],[2.06,.22,-29],[2.13,.14,75],[2.09,.20,22]];
  for(const args of trials){
   if(!pose(...args,area.compare))continue;
   const poolVisible=area.compare?liquid.filter(p=>reachable(p,pool)):[];
   if(area.compare&&poolVisible.length<8)continue;
   const full=area.compare?[...targets,...poolVisible,aperture]:targets;
   if(fit(area,full,area.compare?6:8)){
    c.userData.filterPaperLoweredDock=area.lowered;
    return cache(c);
   }
  }
 }
 return cache(null);
}
function filterLookView(r,state=r?.session?.getState()){
 if(r!==physicalRoom||r?.labName!=='过滤'||!closeToBench()||r.controls?.element.hidden!==false||
    state?.running!==false||!(state.filter?.mineral>0))return null;
 const T=window.THREE,stage=r.stage, rig=stage?.root, view=stage?.view?.();
 const box=root.getBoundingClientRect?.(),hud=r.controls.element.getBoundingClientRect?.();
 if(!T?.PerspectiveCamera||!rig||!view?.funnel||!camera||!(box?.width>=320&&box.height>=380&&hud?.height>0))return null;
 const w=box.width,h=box.height,top=w<680?110:84,bottom=Math.min(h-12,hud.top-box.top-8);
 rig.updateWorldMatrix(true,true);
 if(box.height<440||bottom-top<150||root.parentElement?.hasAttribute?.('data-filter-paper-detail'))
  return filterCompactReadView(T,r,rig,view,box,hud);
 const a=view.funnel.position, v=new T.Vector3();
 // This eye sees real marks through the open mouth while preserving the
 // aperture and receiving glass. It replaces only the same scene's camera.
 const eye=rig.localToWorld(new T.Vector3(a.x-.23,2.20,a.z+.46*Math.cos(Math.PI/6)));
 const c=filterObservationCamera??=new T.PerspectiveCamera(62,w/h,camera.near,camera.far);
 function project(p){p.project(c);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z];}
 function fits([x,y,z],pad=0){return x>12+pad&&x<w-12-pad&&y>top+pad&&y<bottom-pad&&Math.abs(z)<1;}
 for(const [fov,y] of [[62,1.32],[66,1.32],[70,1.32],[66,1.36],[70,1.36]]){
  c.position.copy(eye);c.aspect=w/h;c.fov=fov;c.updateProjectionMatrix();
  c.lookAt(rig.localToWorld(new T.Vector3(a.x,y,a.z)));c.updateMatrixWorld(true);
  if(!view.samples.filter.every(mark=>{
   const p=mark.geometry.getAttribute('position');let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
   for(let i=0;i<p.count;i++){
    const P=project(mark.localToWorld(v.fromBufferAttribute(p,i)));
    if(!fits(P,2))return false;
    xmin=Math.min(xmin,P[0]);xmax=Math.max(xmax,P[0]);ymin=Math.min(ymin,P[1]);ymax=Math.max(ymax,P[1]);
   }
   return Math.min(xmax-xmin,ymax-ymin)>=4.4;
  }))continue;
  if(!fits(project(rig.localToWorld(v.set(a.x,view.mouth+.002,a.z)))))continue;
  const water=view.out.top;
  let count=0;
  for(let i=0;i<8;i++){
   const q=(i+.3)*Math.PI/4;
   if(fits(project(water.localToWorld(v.set(.62*Math.cos(q),.62*Math.sin(q),0))),2))count++;
  }
  if(count>=2)return c;
 }
 return filterCompactReadView(T,r,rig,view,box,hud);
}
function filterLookLayout(r){
 const nodes=[r.controls.element,...['.topbar','.statusWidget','.keys','.movement','.touch-controls'].map(s=>document.querySelector(s))];
 return nodes.map(n=>{const b=n?.getBoundingClientRect?.();return b?[b.left,b.top,b.width,b.height].join('/'):''}).join('|');
}
function filterLookPresented(r,s=forceReadSurface(renderer),layout=filterLookLayout(r)){
 const d=r.filterLookDraw;
 return !!(d&&inspectionRoom===r&&r.filterLooking===true&&s&&d.display===renderer&&d.origin===scene&&d.stage===r.stage.root&&scene.getObjectById(d.stage.id)===d.stage&&worldVisible(d.stage)&&renderer.info?.render?.triangles>0&&d.state===r.session.getState()&&s.gl===d.gl&&s.frame===d.frame&&s.layout===d.surface&&layout===d.layout&&d.world.equals(d.eye.matrixWorld)&&d.lens.equals(d.eye.projectionMatrix));
}
function refreshFilterLook(r,state){
 if(r?.labName==='过滤'&&typeof r.controls?.setFilterLook==='function'){
   const view=filterLookView(r,state);r.controls.setFilterLook(!!view,!!view&&filterLookPresented(r));
 }
}
function toggleFilterLook(r){
 if(inspectionRoom===r&&r.filterLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||roomTransit||path.length||drag||screenDrag||busy()||document.hidden||$('destinations').open||!forceReadSurface(renderer))return false;
 const view=filterLookView(r);if(!view)return false;
 keys.clear();last=null;inspectionRoom=r;r.filterLooking=true;r.filterLookDraw=null;inspectionDirty=true;
 if(view.userData?.filterPaperLoweredDock===true)root.parentElement?.setAttribute?.('data-filter-paper-detail','');
 refreshFilterLook(r);return true;
}
// Model record, only for the actual ordinary lens bench after one real
// renderer frame. Do not borrow the near-screen proof or original solver.
let lensRecordLease=null,lensRecordPending=null,lensRecordHost=null;
const lensRecordHooks=new Map();
function retireLensRecord(r=lensRecordHost){
 const old=lensRecordHost;lensRecordLease=lensRecordPending=lensRecordHost=null;
 for(const [mesh,original] of lensRecordHooks)mesh.onAfterRender=original;
 lensRecordHooks.clear();
 if(old?.stationId==='physics-lens')old.controls?.setRecordStatus?.(false,old.lensRecords??lensRecordEmpty);
 if(r!==old&&r?.stationId==='physics-lens')r.controls?.setRecordStatus?.(false,r.lensRecords??lensRecordEmpty);
}
const lensRecordEmpty=Object.freeze([]);
function lensRecordScope(r){return r?.stationId==='physics-lens'&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
 !inspectionRoom&&!opticalBenchImageOnCanvas&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!busy()&&!document.hidden&&document.visibilityState!=='hidden'&&
 document.hasFocus?.()!==false&&!$('destinations').open&&root.isConnected!==false&&canvas.isConnected!==false&&
 r.stage?.root&&worldVisible(r.stage.root)&&scene.getObjectById(r.stage.root.id)===r.stage.root&&lensRecordCanvasVisible();}
function lensRecordCanvasVisible(){
 for(let e=canvas;e&&e!==document;e=e.parentElement){const style=window.getComputedStyle?.(e);
  if(e.hidden||!style||style.display==='none'||['hidden','collapse'].includes(style.visibility)||Number(style.opacity)<.98)return false;}
 return true;
}
function lensRecordKey(r){const s=r.session.getState(),p=r.stage.parts;if(!p||r.stage.recordState?.()!==s||!s.light||s.error)return null;
 if(p.lamp.position.x!==-s.params.u||p.screen.position.x!==s.params.s||p.lens.userData.focalLength!==s.params.f)return null;
 r.stage.root.updateWorldMatrix(true,true);const vals=[];
 for(const g of [p.lamp,p.lens,p.screen,p.film,p.rays]){if(!g)return null;g.traverse(o=>{const m=[o.material].flat().filter(Boolean);vals.push([o.id,o.visible,...o.matrixWorld.elements,o.geometry?.id,o.geometry?.attributes?.position?.version,o.geometry?.drawRange?.count,...m.flatMap(x=>[x.id,x.visible,x.opacity,x.map?.version,x.depthWrite,x.transparent])]);});}
 return JSON.stringify(vals);}
// The complete renderer may have drawn the hall while the original optical
// apparatus was not submitted. Own the actual meshes' callbacks, not just the
// frame counter, and keep the authored callbacks untouched after departure.
function lensRecordPartVisible(o,eye){return !!(o&&o.geometry?.attributes?.position?.count&&(o.isMesh||o.isLine)&&
 worldVisible(o)&&eye.layers.test(o.layers)&&[].concat(o.material??[]).some(m=>m?.visible!==false&&m?.colorWrite!==false&&m?.opacity>0));}
function lensRecordSubmission(o,geometry,material){return {o,geometry,material,position:geometry?.attributes?.position,index:geometry?.index,
 pv:geometry?.attributes?.position?.version,iv:geometry?.index?.version,texture:material?.map,tv:material?.map?.version,image:material?.map?.image,
 matrix:o.matrixWorld.clone()};}
function lensRecordSubmissionCurrent(t,o,expected=null){
 const set=t.submitted.get(o);if(!set||!lensRecordPartVisible(o,t.eye))return false;
 o.updateWorldMatrix(true,false);
 // A multi-material mesh may submit different groups. The material of the
 // actual foreground ray hit must itself have been rendered.
 return [...set.values()].some(x=>(!expected||expected===x.material)&&o.geometry===x.geometry&&o.geometry?.attributes?.position===x.position&&o.geometry?.index===x.index&&
  x.position?.version===x.pv&&x.index?.version===x.iv&&[].concat(o.material??[]).includes(x.material)&&x.material?.visible!==false&&
  x.material?.colorWrite!==false&&x.material?.opacity>0&&x.material?.map===x.texture&&x.texture?.version===x.tv&&x.texture?.image===x.image&&x.matrix.equals(o.matrixWorld));
}
function lensRecordOwnCanvas(display){return display===renderer&&display?.domElement===canvas&&display.getRenderTarget?.()==null&&display.getScissorTest?.()!==true;}
function bindLensRecord(r,t){
 const p=r.stage.parts,live=new Set();
 for(const part of [p.lamp,p.lens,p.screen,p.rays])part.traverse(o=>{
  if(!(o.isMesh||o.isLine)||!o.geometry?.attributes?.position?.count)return;
  live.add(o);if(lensRecordHooks.has(o))return;
  const old=o.onAfterRender;lensRecordHooks.set(o,old);
  o.onAfterRender=function(display,origin,eye,geometry,material,...args){
   old?.call(this,display,origin,eye,geometry,material,...args);
   const pending=lensRecordPending;
   if(!pending||pending.r!==r||pending.display!==display||pending.origin!==origin||pending.eye!==eye||!lensRecordOwnCanvas(display)||
    pending.q!==r.stage.recordState?.()||geometry!==o.geometry||!([].concat(o.material??[]).includes(material))||
    material?.visible===false||material?.colorWrite===false||!(material?.opacity>0)||!lensRecordPartVisible(o,eye))return;
   let materials=pending.submitted.get(o);if(!materials){materials=new Map();pending.submitted.set(o,materials);}materials.set(material,lensRecordSubmission(o,geometry,material));
  };
 });
 for(const [o,old] of lensRecordHooks)if(!live.has(o)){o.onAfterRender=old;lensRecordHooks.delete(o);}
}
function lensRecordSourceComplete(t){
 const p=t.r.stage.parts,lamp=p.lamp.getObjectByName('object-letter'),optic=p.lens.getObjectByName('clear-optic'),film=p.film;
 // The existing letter, original transparent optic and receiving face must
 // truly be submitted. Additionally require at least one authored ray; a
 // decorative table/shell elsewhere is not a substitute for this experiment.
 if(![lamp,optic,film].every(o=>lensRecordSubmissionCurrent(t,o)))return false;
 let lightPath=false;p.rays.traverse(o=>{if(/^incoming-|^outgoing-/.test(o.name)&&lensRecordSubmissionCurrent(t,o))lightPath=true;});
 return lightPath;
}
function prepareLensRecord(r,display,origin,eye){
 const previous=lensRecordLease;lensRecordLease=lensRecordPending=null;
 if(!lensRecordScope(r)||eye!==camera||!lensRecordOwnCanvas(display)||origin!==scene){retireLensRecord(r);return null;}
 const surface=forceReadSurface(display),q=r.session.getState(),key=surface&&lensRecordKey(r);
 if(!surface||!key){retireLensRecord(r);return null;}eye.updateWorldMatrix(true,false);
 if(lensRecordHost!==r){retireLensRecord();lensRecordHost=r;}
 const t={r,q,key,display,origin,eye,stage:r.stage.root,surface,world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),submitted:new Map(),previous};
 lensRecordPending=t;bindLensRecord(r,t);return t;
}
function lensRecordMatch(t,s,after=false){return !!(t&&s&&lensRecordScope(t.r)&&lensRecordOwnCanvas(t.display)&&t.origin===scene&&t.eye===camera&&t.stage===t.r.stage.root&&
 t.q===t.r.session.getState()&&t.key===lensRecordKey(t.r)&&t.surface.gl===s.gl&&t.surface.layout===s.layout&&
 s.frame===t.surface.frame+(after?1:0)&&t.world.equals(camera.matrixWorld)&&t.lens.equals(camera.projectionMatrix));}
function presentLensRecord(t,r){
 const s=t&&forceReadSurface(t.display),own=!!t&&t===lensRecordPending;lensRecordPending=null;
 if(own&&lensRecordMatch(t,s,true)&&lensRecordSourceComplete(t)){
  const before=t.previous,same=before&&before.r===t.r&&before.q===t.q&&before.key===t.key&&before.stage===t.stage&&
    before.surface.gl===t.surface.gl&&before.surface.layout===t.surface.layout&&before.surface.frame===t.surface.frame&&
    before.world.equals(t.world)&&before.lens.equals(t.lens);
  lensRecordLease={...t,previous:null,surface:s,authority:same?before.authority:Object.freeze({})};
 }
 if(r?.stationId==='physics-lens')r.controls?.setRecordStatus?.(!!lensRecordLease,r.lensRecords??lensRecordEmpty,lensRecordLease?.authority);
}
function lensRecordSights(r,t){const T=window.THREE,ray=new T.Raycaster(),rect=canvas.getBoundingClientRect(),meshes=[];
 if(!rect||!rect.width||!rect.height)return false;scene.updateMatrixWorld(true);
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return worldVisible(o)&&m?.visible!==false&&m?.opacity>0&&(!m.transparent||m.opacity>=.8)&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;};
 scene.traverseVisible(o=>{if(!o.isMesh||!camera.layers.test(o.layers))return;
 const m=[o.material].flat();if(!m.some(x=>x?.visible!==false&&x?.opacity>0&&(!x.transparent||x.opacity>=.8)&&x.depthWrite!==false&&x.depthTest!==false&&x.colorWrite!==false))return;
 // AABB rejection only; do not substitute a bound hit for a real triangle.
 // Unsupported/deforming bounding types always take the original exact ray.
 let bounds=null;if(!o.isSkinnedMesh){const g=o.isInstancedMesh?o:o.geometry;if(o.isInstancedMesh){o.geometry?.computeBoundingBox?.();o.computeBoundingBox();}else g?.computeBoundingBox?.();if(g?.boundingBox&&!g.boundingBox.isEmpty())bounds=g.boundingBox.clone().applyMatrix4(o.matrixWorld);}
 meshes.push({o,bounds});});
 function owner(o,g){for(let n=o;n;n=n.parent)if(n===g)return true;return false;}
 for(const g of [r.stage.parts.lamp,r.stage.parts.lens,r.stage.parts.screen]){let found=false;const samples=[];
 g.traverseVisible(o=>{if(!o.isMesh||!o.geometry||!camera.layers.test(o.layers))return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(!b||b.isEmpty())return;
 for(const u of [.3,.5,.7])for(const v of [.3,.5,.7])samples.push(new T.Vector3(b.min.x+(b.max.x-b.min.x)*u,b.min.y+(b.max.y-b.min.y)*v,(b.min.z+b.max.z)/2).applyMatrix4(o.matrixWorld));});
 for(const p of samples){const z=p.project(camera);if(z.z<=-1||z.z>=1||Math.abs(z.x)>.96||Math.abs(z.y)>.96)continue;
 const x=rect.left+(z.x+1)*rect.width/2,y=rect.top+(1-z.y)*rect.height/2,hit=document.elementFromPoint?.(x,y);
 if(hit!==canvas&&hit!==root)continue;ray.setFromCamera({x:z.x,y:z.y},camera);ray.near=camera.near;ray.far=camera.far;const first=ray.intersectObjects(meshes.filter(x=>!x.bounds||ray.ray.intersectsBox(x.bounds)).map(x=>x.o),false).find(solid);
 if(first&&owner(first.object,g)){const m=Array.isArray(first.object.material)?first.object.material[first.face?.materialIndex??0]:first.object.material;if(m&&m.transparent!==true&&!(m.alphaTest>0)&&lensRecordSubmissionCurrent(t,first.object,m)){found=true;break;}}}
 if(!found)return false;}
 return true;}
function recordLensModel(r,authority){const t=lensRecordLease,s=forceReadSurface(renderer),fail=message=>({ok:false,message});
 if(t?.r!==r||!authority||authority!==t.authority||!r.controls?.recordEligible?.())return fail('当前光具座尚未完整呈现。');
 if(!lensRecordMatch(t,s)||!lensRecordSourceComplete(t)||!lensRecordSights(r,t)){retireLensRecord(r);return fail('当前光具座尚未完整呈现。');}
 const q=t.q,rows=r.lensRecords??lensRecordEmpty,key=JSON.stringify([q.params.u,q.params.s,q.params.f,q.params.h,q.theory.kind,q.theory.reach,q.receiver.status,q.receiver.placement,q.theory.positionCm]);
 if(rows.some(x=>x.key===key))return fail('这组条件已记录。');if(rows.length>=12)return fail('已满12组，请先明确清空。');
 const row=Object.freeze({key,...q.params,img:q.theory.imageHeightCm,v:q.theory.positionCm,kind:q.theory.kind,reach:q.theory.reach,position:q.theory.positionText,
 property:q.theory.kind==='real'?'倒立实像 '+q.theory.magnificationText:q.theory.kind==='virtual'?'正立虚像 '+q.theory.magnificationText:'无有限像',seen:q.receiver.label,near:q.receiver.status==='near-image-plane',frame:s.frame,model:'thin-lens'});
 r.lensRecords=Object.freeze([...rows,row]);r.controls.setRecordStatus(true,r.lensRecords,t.authority);return {ok:true,message:'已记录一组模型计算示意。'};}
function lensScreenView(r,state=r?.session?.getState()){
 if(r?.stationId!=='physics-lens'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    !state?.light||!(state.receiver?.exactPlane||['near-image-plane','out-of-focus'].includes(state.receiver?.status))||roomTransit||path.length||busy()||document.hidden||
    $('destinations').open||!dayCanvasWitness(renderer)||(!state.receiver.exactPlane&&!lensRecordCanvasVisible()))return null;
 const v=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect?.(),
   bar=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),vv=window.visualViewport;
 if(![v?.left,v?.top,v?.width,v?.height,dock?.top,dock?.height,bar?.bottom].every(Number.isFinite)||dock.height<=0||
    (vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height)))return null;
 const camera=r.stage?.screenObservation?.(state,{width:v.width,height:v.height,
   top:Math.max(8,bar.bottom-v.top+8),bottom:Math.min(v.height-8,dock.top-v.top-8)});
 return camera&&r.door.classify(camera.position)==='inside'?camera:null;
}
function refreshLensScreenView(r,state){
 const active=inspectionRoom===r&&r.lensLooking===true;
 r.controls?.setScreenObservation?.(!!lensScreenView(r,state),active);
}
function toggleLensScreenView(r){
 if(inspectionRoom===r&&r.lensLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||drag||screenDrag||!lensScreenView(r))return false;
 retireLensRecord(r);keys.clear();last=null;inspectionRoom=r;r.lensLooking=true;inspectionDirty=true;
 refreshLensScreenView(r);return true;
}
function prismReceiverView(r,state=r?.session?.getState()){
 if(r?.labName!=='三棱镜色散'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||busy()||document.hidden||$('destinations').open||!dayCanvasWitness(renderer))return null;
 const v=root.getBoundingClientRect(),rect=s=>document.querySelector?.(s)?.getBoundingClientRect?.(),
  dock=r.controls.element.getBoundingClientRect?.(),header=rect('.topbar'),vv=window.visualViewport;
 const {left,top,width:w,height:h}=v;
 if(![left,top,w,h,header?.bottom,dock?.left,dock?.right,dock?.top].every(Number.isFinite)||
   !(w>=320&&w<=980&&h>=380&&h<=620&&dock.height>0)||
   vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<w||vv.height+1<h))return null;
 function zone(x0,x1,y0,y1){
  for(const part of [rect('.statusWidget'),rect('.keys'),rect('.touch-controls')]){
   if(!(part?.width>0&&part?.height>0)||part.left-left>=x1||part.right-left<=x0)continue;
   const y=part.top-top,e=part.bottom-top;
   if(y<h*.4)y0=Math.max(y0,e+7);else y1=Math.min(y1,y-7);
  }
  return {x0,x1,y0,y1};
 }
 const head=header.bottom-top+8,foot=dock.top-top-9;
 const zones=[zone(16,dock.left-left-12,head,h-16),zone(dock.right-left+12,w-16,head,h-16),
   zone(15,w-15,head,foot)].filter(z=>z.x1-z.x0>=125&&z.y1-z.y0>=100);
 // Don't offer a new layout when the existing data row itself is too
 // compact to host the action and both real numeric readings at this font.
 const type=Number.parseFloat(window.getComputedStyle?.(r.controls.element)?.fontSize);
 if(Number.isFinite(type)&&type>0&&dock.width-44-26-66<type*8.5+8)return null;
 return r.stage?.detectorObservation?.(state,{w,h,zones,walkCamera:camera,
  inside:p=>r.door.classify(p)==='inside',active:inspectionRoom===r&&r.prismLooking===true})??null;
}
function refreshPrismReceiver(r,state){
 r.controls?.setReceiverObservation?.(!!prismReceiverView(r,state),inspectionRoom===r&&r.prismLooking===true);
}
function togglePrismReceiver(r){
 if(inspectionRoom===r&&r.prismLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||drag||screenDrag||!prismReceiverView(r))return false;
 if(typeof invalidatePrismSourceFrame==='function')invalidatePrismSourceFrame();
 keys.clear();last=null;inspectionRoom=r;r.prismLooking=true;inspectionDirty=true;
 refreshPrismReceiver(r);return true;
}
function titrationLevelView(r,state=r?.session?.getState()){
 if(r!==physicalRoom||r?.labName!=='酸碱滴定'||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||busy()||document.hidden||$('destinations').open||!dayCanvasWitness(renderer))return null;
 const v=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect?.(),
   bar=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),vv=window.visualViewport;
 if(![v?.top,v?.width,v?.height,dock?.top,dock?.height,bar?.bottom].every(Number.isFinite)||dock.height<=0||
    (vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height)))return null;
 const top=Math.max(8,bar.bottom-v.top+8),area={width:v.width,height:v.height,top,bottom:Math.min(v.height-8,dock.top-v.top-8)};
 const fit=box=>{
   const eye=r.stage?.meniscusEye?.(state,box);
   return eye&&r.door.classify(eye.position)==='inside'?eye:null;
 };
 const above=fit(area);if(above)return above;
 // A short side rail covers only its own column, not the whole room.
 // Use a measured free column between the original header and floor
 // controls. The actual glass/engraving, horizontal eye and optical
 // rejection remain the same; only the image center is off axis.
 const footer=document.querySelector?.('.touch-controls')?.getBoundingClientRect?.(),
   exclusions=[document.querySelector?.('.statusWidget')?.getBoundingClientRect?.(),
     document.querySelector?.('.topbar')?.querySelector?.('.tools')?.getBoundingClientRect?.()];
 if(![v.left,dock.left,dock.right,footer?.top,footer?.bottom,footer?.height].every(Number.isFinite)||
    !(dock.right>dock.left&&footer.height>0&&footer.top>bar.bottom&&footer.bottom<=v.top+v.height+1))return null;
 const bottom=Math.min(v.height-8,footer.top-v.top-8);
 const spaces=[[8,Math.min(v.width-8,dock.left-v.left-8)],[Math.max(8,dock.right-v.left+8),v.width-8]];
 spaces.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));
 for(const [left,right] of spaces){
   if(right-left<110)continue;
   let clear=[[top,bottom]];
   for(const rect of exclusions){
     if(![rect?.left,rect?.right,rect?.top,rect?.bottom].every(Number.isFinite)||
        !(rect.bottom>rect.top&&rect.right>rect.left&&rect.left<v.left+right&&rect.right>v.left+left))continue;
     const begin=rect.top-v.top-8,end=rect.bottom-v.top+8;
     clear=clear.flatMap(([a,b])=>begin>=b||end<=a?[[a,b]]:[[a,Math.min(b,begin)],[Math.max(a,end),b]])
       .filter(([a,b])=>b-a>=105);
   }
   for(const [first,last] of clear.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))){
     const eye=fit({...area,left,right,top:first,bottom:last});if(eye)return eye;
   }
 }
 return null;
}
function refreshTitrationLevel(r,view=titrationLevelView(r)){
 const active=inspectionRoom===r&&r.titrationReading===true;
 r.controls?.setMeniscus?.(!!view,active&&r.titrationDraw!=null);
}
function toggleTitrationLevel(r){
 if(inspectionRoom===r&&r.titrationReading)return endBenchInspection();
 if(inspectionRoom||titrationImageOnCanvas||opticalBenchImageOnCanvas||drag||screenDrag||!titrationLevelView(r))return false;
 keys.clear();last=null;inspectionRoom=r;r.titrationReading=true;inspectionDirty=true;return true;
}
function frontRulerView(r,state=r?.session?.getState(),section=false){
 if(r?.labName!=='冷锋与抬升'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||busy()||document.hidden||$('destinations').open||
    typeof root.getBoundingClientRect!=='function'||typeof innerHeight!=='number'||!forceReadSurface(renderer))return null;
 const v=root.getBoundingClientRect(),h=v.height,w=v.width,dock=r.controls.element.getBoundingClientRect?.(),
   head=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),
   status=document.querySelector?.('.statusWidget')?.getBoundingClientRect?.(),vv=window.visualViewport;
 if(![v.left,v.top,w,h,dock?.top,dock?.height,head?.bottom].every(Number.isFinite)||
    !(w>=320&&w<=1600&&h>=380&&h<=1100&&innerWidth>=320&&innerWidth<=1600&&innerHeight>=380&&innerHeight<=1100)||
    vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<w||vv.height+1<h))return null;
 const type=Number.parseFloat(window.getComputedStyle?.(r.controls.element)?.fontSize);
 if(Number.isFinite(type)&&type>17&&dock.width<310)return null;
 const lowered=root.parentElement?.hasAttribute?.('data-front-ruler-near')===true,
   expected=lowered?dock.top-v.top:h-12-dock.height;
 const top=Math.max(head.bottom-v.top+8,Number.isFinite(status?.bottom)&&status.top-v.top<h*.4?status.bottom-v.top+8:0);
 // The section fit follows the front normally. During a genuine front grip,
 // hold exactly the already presented camera so the real tooth cannot move
 // under a retargeted ray. Release restores the normal fit and new authority.
 const g=screenDrag;
 if(section&&r.frontSectionLooking&&g?.station===r&&g.plan?.parameter==='front'){
  const d=g.plan.draw,s=forceReadSurface(renderer);
  if(!s||d.rect.key!==microscopeObjectiveRect()?.key||s.gl!==d.gl||s.layout!==d.surface.layout||
     !d.view.matrixWorld.equals(d.world)||!d.view.projectionMatrix.equals(d.lens))return null;
  return d.view;
 }
 return (section?r.stage?.sectionView:r.stage?.rulerView)?.(state,{w,h,area:[14,w-14,top,expected-8],inside:p=>r.door.classify(p)==='inside'})??null;
}
// Record witnesses are derived only after the existing strict rendered-frame
// lease, from the same physical theatre scene. No projected label or solver
// value alone is treated as an observation of an actual specimen.
function frontRecordWitness(r,fresh=false){
 const d=frontLiftDraw,mode=r.frontSectionLooking?'section':'ruler',state=r.session.getState();
 if(!r.frontRecords||!frontNearPresented(r)||document.hidden||!r.controls?.recordInputsApplied?.()||state.feedback)return null;
 const view=frontRulerView(r,state,mode==='section'),stage=r.stage,model=stage.model?.group;
 if(!view||!model||d.state!==state||!view.matrixWorld.equals(d.world)||!view.projectionMatrix.equals(d.lens)||
    scene.getObjectById(model.id)!==model||!worldVisible(model)||model.userData.section!=='half'||
    model.userData.frontKm!==state.solution.params.front||model.userData.liftM!==state.solution.params.lift)return null;
 const cached=r.frontRecordProof;if(!fresh&&cached?.ticket===d&&cached.mode===mode)return cached;
 const T=window.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cam=d.view,cast=new T.Raycaster(),
  box=d.rect.v,dock=r.controls.element.getBoundingClientRect(),head=document.querySelector?.('.topbar')?.getBoundingClientRect?.();
 if(![dock?.top,head?.bottom].every(Number.isFinite))return null;
 function solid(k){const m=Array.isArray(k.object.material)?k.object.material[k.face?.materialIndex]:k.object.material;
  return k.object.isMesh&&worldVisible(k.object)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&m?.transparent!==true&&(m?.opacity??0)>=.999;}
 function sight(o,p){
  if(!o?.isMesh||!worldVisible(o))return false;
  const ndc=p.clone().project(cam),sx=box.left+(ndc.x+1)*box.width/2,sy=box.top+(1-ndc.y)*box.height/2;
  if(Math.abs(ndc.z)>=1||sx<box.left+14||sx>box.left+box.width-14||sy<head.bottom+8||sy>dock.top-8)return false;
  cast.layers.mask=cam.layers.mask;cast.setFromCamera(new T.Vector2(ndc.x,ndc.y),cam);cast.far=Infinity;
  const own=cast.intersectObject(o,false).find(k=>{const m=Array.isArray(o.material)?o.material[k.face?.materialIndex]:o.material;return m?.visible!==false;});
  if(!own)return false;cast.far=own.distance-.00008;const blocked=cast.intersectObject(scene,true).some(solid);cast.far=Infinity;return !blocked;
 }
 const q=state.solution,flags=[],span=.252*(3.38-.18);
 if(mode==='ruler'){
  for(const k of ['a','lift','b']){
   const o=stage.root.getObjectByName('cold-front-height-'+k),expected=k==='lift'||q.groups[k].lclInView;
   if(!o||o.visible!==expected)return null;
   if(!expected){flags.push(k+':outside-scale');continue;}
   const value=k==='lift'?q.params.lift:q.groups[k].lcl;
   if(Math.abs(o.position.y-span*value/2000)>1e-9||!sight(o,o.getWorldPosition(V())))return null;
   flags.push(k+':physical');
  }
 }else{
  const sheet=model.getObjectByName('front-inclined-sheet'),parcel=model.getObjectByName('warm-parcel-witness'),
   cold=model.getObjectByName('cold-air-solid'),warm=model.getObjectByName('warm-air-solid'),a=sheet?.geometry?.attributes?.position;
  if(!a||a.count!==6||!parcel||!cold||!warm)return null;
  const mid=V(-4.8+.16*(q.params.front-3.8),(.18+3.38)/2,0),
   left=model.localToWorld(mid.clone().add(V(-.52))),right=model.localToWorld(mid.clone().add(V(.52)));
  const vertices=Array.from({length:a.count},(_,i)=>V().fromBufferAttribute(a,i).applyMatrix4(sheet.matrixWorld)),bary=[];
  for(let i=0;i<vertices.length;i+=3)bary.push(vertices[i].clone().add(vertices[i+1]).add(vertices[i+2]).multiplyScalar(1/3));
  if(!sight(parcel,parcel.getWorldPosition(V()))||!bary.some(p=>sight(sheet,p))||!sight(cold,left)||!sight(warm,right))return null;
  flags.push('parcel','front-sheet','cold-air','warm-air');
 }
 const proof=Object.freeze({state,mode,ticket:d,frame:d.surface.frame,layout:d.surface.layout,gl:d.gl,flags:Object.freeze(flags)});
 r.frontRecordProof=proof;return proof;
}
function retireFrontRecordSurface(r){
 if(!r?.frontRecords)return;
 r.frontRecords.revoke();r.frontRecordProof=null;
 if(inspectionRoom===r&&r.frontLooking){
  frontLiftDraw=null;r.opticalScreenDraw=null;r.frontSwitchPresented=false;inspectionDirty=true;
 }
}
function syncFrontRecords(r,active){
 const book=r.frontRecords;if(!book)return;
 const state=r.session.getState(),mode=r.frontSectionLooking?'section':'ruler',
  liveSurface=active&&!document.hidden&&forceReadSurface(renderer);
 if(!active||!liveSurface)retireFrontRecordSurface(r);
 book.sync(state);const proof=liveSurface?frontRecordWitness(r):null;
 if(proof)book.note(state,mode,proof);
 r.controls?.setRecordStatus?.(book.status(state,mode,proof));
}
function saveFrontRecord(r){
 if(!r.frontRecords||r!==physicalRoom||!r.controls?.recordInputsApplied?.())return false;
 const state=r.session.getState(),mode=r.frontSectionLooking?'section':'ruler',proof=frontRecordWitness(r,true);
 if(proof)r.frontRecords.note(state,mode,proof);
 const accepted=r.frontRecords.save(state,mode,proof);
 syncFrontRecords(r,inspectionRoom===r&&r.frontLooking===true);return accepted;
}
function clearFrontRecords(r){
 if(r!==physicalRoom||!closeToBench()||inspectionRoom||roomTransit||path.length||busy()||drag||screenDrag||
    document.hidden||!r.controls?.recordHistoryOpen?.()||!r.frontRecords)return false;
 r.frontRecords.clear();r.frontRecordProof=null;syncFrontRecords(r,false);return true;
}
function recallFrontRecord(r,row){
 if(!r?.frontRecords||r!==physicalRoom||!closeToBench()||inspectionRoom||roomTransit||path.length||busy()||drag||screenDrag||
    document.hidden||document.hasFocus?.()===false||opticalBenchImageOnCanvas||!r.controls?.recordRecallAllowed?.(row)||
    !r.frontRecords.getRows().includes(row)||typeof r.session?.restoreRecord!=='function')return false;
 // This is the ordinary installed bench's existing current-frame authority,
 // not a fresh near-view or a new authorization to record the old data.
 const d=frontLiftDraw,s=forceReadSurface(renderer),before=r.session.getState();
 if(!d||d.recall?.shown!==true||!s||d.r!==r||d.near||d.view!==camera||d.state!==before||!frontLiftScope(r,false)||
    d.display!==renderer||d.origin!==scene||d.gl!==s.gl||d.surface.layout!==s.layout||d.surface.frame!==s.frame||
    d.rect.key!==microscopeObjectiveRect()?.key||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix)||
    scene.getObjectById(r.stage.root.id)!==r.stage.root||!worldVisible(r.stage.root))return false;
 const next=r.session.restoreRecord(row.inputs);
 if(!next?.solution?.ok||next.feedback||!Object.keys(window.ColdFrontCore.defaults).every(k=>String(next.inputs[k])===row.inputs[k]))return false;
 frontLiftDraw=null;retireFrontRecordSurface(r);paintRoom(r,next);return true;
}
function refreshFrontRuler(r,state){
 const active=inspectionRoom===r&&r.frontLooking===true,section=active&&r.frontSectionLooking===true,
  ruler=!!frontRulerView(r,state),canSwitch=active&&!!(section?ruler:frontRulerView(r,state,true));
 const presented=active&&frontNearPresented(r);r.frontSwitchPresented=presented;
 r.controls?.setRulerObservation?.(ruler,active,canSwitch,section,presented);
 syncFrontRecords(r,active);
}
function toggleFrontRuler(r){
 if(inspectionRoom===r&&r.frontLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||drag||screenDrag||!frontRulerView(r))return false;
 keys.clear();last=null;r.frontRecords?.revoke();r.frontRecordProof=null;inspectionRoom=r;r.frontLooking=true;r.frontSectionLooking=false;r.opticalScreenDraw=null;inspectionDirty=true;
 root.parentElement?.setAttribute?.('data-front-ruler-near','');
 refreshFrontRuler(r);return true;
}
function frontNearPresented(r){
 const d=frontLiftDraw,surface=forceReadSurface(renderer);
 return !!(inspectionRoom===r&&r.frontLooking&&!screenDrag&&!drag&&r.opticalScreenDraw&&d&&surface&&
    d.r===r&&d.near&&d.state===r.session.getState()&&d.display===renderer&&d.origin===scene&&
    d.gl===surface.gl&&d.surface.layout===surface.layout&&d.surface.frame===surface.frame&&
    d.rect.key===microscopeObjectiveRect()?.key&&d.world.equals(d.view.matrixWorld)&&d.lens.equals(d.view.projectionMatrix));
}
function toggleFrontSection(r){
 if(!frontNearPresented(r))return false;
 const section=!r.frontSectionLooking;if(!frontRulerView(r,r.session.getState(),section))return false;
 clearScreenDrag();keys.clear();last=null;r.frontSectionLooking=section;r.opticalScreenDraw=null;frontLiftDraw=null;inspectionDirty=true;
 refreshFrontRuler(r);return true;
}
function earthPairView(r,state=r?.session?.getState()){
 if(r?.labName!=='地球自转与昼夜'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||busy()||document.hidden||$('destinations').open||
    typeof canvas==='undefined'||!canvas||renderer?.domElement!==canvas||
    typeof dayCanvasWitness!=='function'||!dayCanvasWitness(renderer)||
    typeof root.getBoundingClientRect!=='function')return null;
 const pane=r.controls.element,v=root.getBoundingClientRect(),dock=pane.getBoundingClientRect?.(),
  bar=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),vv=window.visualViewport;
 if(![v?.left,v?.top,v?.width,v?.height,dock?.top,dock?.right,dock?.width,dock?.height,bar?.bottom].every(Number.isFinite)||
    !(v.width>=320&&v.width<=1600&&v.height>=380&&v.height<=1000&&dock.width>=265&&dock.height>=44)||
    pane.hasAttribute?.('data-earth-compact')||pane.hasAttribute?.('data-earth-compact-fit')||
    vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height))return null;
 const size=Number.parseFloat(window.getComputedStyle?.(pane)?.fontSize);
 if(Number.isFinite(size)&&size>13.5)return null; // let the original large-text console keep its full width
 const active=root.parentElement?.hasAttribute?.('data-earth-pair-near')===true,
  side=v.width>=720&&v.width<=1050&&v.height>=380&&v.height<=540&&v.width/v.height>=1.6;
 const head=Math.max(16,bar.bottom-v.top+8);
 const sideInset=16,tail=active?dock.top-v.top:v.height-12-dock.height,
  area=side?[Math.max(14,(active?dock.right-v.left:sideInset+dock.width)+12),v.width-14,head,v.height-14]
           :[14,v.width-14,head,tail-8];
 return r.stage?.readingView?.(state,{w:v.width,h:v.height,area,inside:p=>r.door.classify(p)==='inside'})??null;
}
function refreshEarthPair(r,state,known){
 if(!r.controls?.setPairObservation)return;
 const showing=inspectionRoom===r&&r.earthPairLooking===true&&!!r.opticalScreenDraw;
 r.controls.setPairObservation(!!(known??earthPairView(r,state)),showing);
}
function toggleEarthPair(r){
 cancelEarthPlace(r);
 if(inspectionRoom===r&&r.earthPairLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||titrationImageOnCanvas||drag||screenDrag||!earthPairView(r))return false;
 keys.clear();last=null;inspectionRoom=r;r.earthPairLooking=true;inspectionDirty=true;
 root.parentElement?.setAttribute?.('data-earth-pair-near','');return true;
}
function sensorReaderView(r){
 if(r?.labName!=='传感数据采样与传输'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||busy()||document.hidden||$('destinations').open||
    typeof root.getBoundingClientRect!=='function'||!dayCanvasWitness(renderer))return null;
 const v=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect?.(),
  rect=s=>document.querySelector?.(s)?.getBoundingClientRect?.(),head=rect('.topbar'),vv=window.visualViewport;
 if(![v.left,v.top,v.width,v.height,head?.bottom,dock?.left,dock?.right,dock?.top,dock?.height].every(Number.isFinite)||
    !(v.width>=320&&v.height>=380&&dock.height>0&&dock.right>dock.left)||
    (vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height)))return null;
 const w=v.width,h=v.height,top=Math.max(12,head.bottom-v.top+9),end=dock.top-v.top-9;
 // The explicit fixed camera temporarily suppresses ordinary location
 // and motion hints. The real receipt/actions and top-level controls stay.
 const clean=(left,right,top,bottom)=>({left,right,top,bottom});
 const zones=[clean(Math.max(14,dock.right-v.left+12),w-14,top,h-14),
              clean(14,Math.min(w-14,dock.left-v.left-12),top,h-14),
              clean(14,w-14,top,end)];
 return r.stage?.receiverReading?.({w,h,zones,opaqueRoot:campus.root,
  inside:p=>r.door.classify(p)==='inside'})??null;
}
function refreshSensorReader(r,view){
 if(!r?.controls?.setReaderView)return;
 r.controls.setReaderView(!!(view??sensorReaderView(r)),inspectionRoom===r&&!!r.sensorLooking&&!!r.sensorReadDraw);
}
function toggleSensorReader(r){
 if(inspectionRoom===r&&r.sensorLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||titrationImageOnCanvas||drag||screenDrag||!sensorReaderView(r))return false;
 keys.clear();last=null;inspectionRoom=r;r.sensorLooking=true;r.sensorReadDraw=false;inspectionDirty=true;
 root.parentElement?.setAttribute?.('data-sensor-reader','');
 return true;
}
function waterProbeView(r){
 if(r?.labName!=='双水箱'||r!==physicalRoom||!closeToBench()||r.controls?.element.hidden!==false||
    r.controls.recordHistoryOpen?.()||roomTransit||path.length||busy()||document.hidden||$('destinations').open||
    !r.stage?.root||!worldVisible(r.stage.root)||scene?.getObjectById(r.stage.root.id)!==r.stage.root||
    !dayCanvasWitness(renderer)||typeof root.getBoundingClientRect!=='function')return null;
 const v=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect?.(),
  topbar=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),vv=window.visualViewport;
 if(![v.left,v.top,v.width,v.height,topbar?.bottom,dock?.left,dock?.right,dock?.top,dock?.height].every(Number.isFinite)||
    !(v.width>=320&&v.height>=380&&dock.height>0&&dock.right>dock.left)||
    vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<v.width||vv.height+1<v.height))return null;
 const w=v.width,h=v.height,top=Math.max(12,topbar.bottom-v.top+9),end=dock.top-v.top-9;
 const zones=[{left:Math.max(14,dock.right-v.left+12),right:w-14,top,bottom:h-14},
              {left:14,right:Math.min(w-14,dock.left-v.left-12),top,bottom:h-14},
              {left:14,right:w-14,top,bottom:end}];
 return r.stage?.readerView?.({w,h,zones,opaqueRoot:campus.root,inside:p=>r.door.classify(p)==='inside'})??null;
}
// This optional setup is not a measurement receipt. Require the actual
// current zero-second close view and its genuine LCD submission.
function waterFaultSetupReady(r,view=waterProbeView(r)){
 const p=r?.waterFaultSetup,face=r?.stage?.readerFace,s=sensorSurface(renderer),q=r?.session?.getState();
 face?.updateWorldMatrix(true,false);
 return !!(p&&view&&s&&r===physicalRoom&&inspectionRoom===r&&r.waterProbeLooking&&r.waterProbeDraw&&
  !drag&&!screenDrag&&document.hasFocus?.()!==false&&q===p.state&&q.t===0&&!q.running&&
  p.display===renderer&&p.scene===scene&&p.view===view&&p.gl===s.gl&&p.frame===s.frame&&p.layout===s.layout&&
  face===p.face&&worldVisible(face)&&scene.getObjectById(face.id)===face&&face.geometry===p.geometry&&face.material===p.material&&
  face.material.map===p.map&&face.material.visible!==false&&face.material.colorWrite!==false&&face.material.depthWrite!==false&&
  face.material.depthTest!==false&&face.material.transparent!==true&&(face.material.opacity??1)>=.999&&
  face.geometry.attributes.position===p.position&&face.geometry.index===p.index&&face.geometry.attributes.position.version===p.pv&&
  face.geometry.index?.version===p.iv&&face.geometry.drawRange.start===p.start&&face.geometry.drawRange.count===p.count&&
  face.matrixWorld.equals(p.faceWorld)&&view.matrixWorld.equals(p.world)&&view.projectionMatrix.equals(p.lens));
}
function refreshWaterProbe(r,view){
 if(!r?.controls?.setSampleReader)return;
 const v=view??waterProbeView(r);
 r.controls.setSampleReader(!!v,inspectionRoom===r&&!!r.waterProbeLooking&&!!r.waterProbeDraw,waterFaultSetupReady(r,v));
}
function toggleWaterProbe(r){
 if(inspectionRoom===r&&r.waterProbeLooking)return endBenchInspection();
 if(inspectionRoom||opticalBenchImageOnCanvas||titrationImageOnCanvas||drag||screenDrag||!waterProbeView(r))return false;
 keys.clear();last=null;waterRecordDraw=null;syncWaterRecords(r,null);inspectionRoom=r;r.waterProbeLooking=true;r.waterProbeDraw=false;inspectionDirty=true;
 root.parentElement?.setAttribute?.('data-water-probe-reader','');return true;
}
function galvanicSeated(r,near=false){
 return r===galvanicHall?.station&&r===physicalRoom&&sharedChemTargetMounted(r)&&galvanicHall.router.has(r)&&closeToBench()&&r.controls?.element.hidden===false&&
  !roomTransit&&!path.length&&!busy()&&!document.hidden&&!$('destinations').open&&
  (near?inspectionRoom===r&&r.galvLooking===true:!inspectionRoom);
}
function galvanicReceipt(){
 const r=galvanicHall?.station,near=inspectionRoom===r&&r?.galvLooking===true;
 if(!r||!galvanicSeated(r,near)||galvanicNearOnCanvas&&!near)return null;
 return galvanicHall.receipt(forceReadSurface(renderer),renderer,scene,near);
}
function galvanicRequest(r,k,v){
 const near=inspectionRoom===r&&r.galvLooking===true;
 if(k==='return'&&near){endBenchInspection();root.focus({preventScroll:true});return true;}
 if(!galvanicSeated(r,near))return false;
 if(k==='history'||k==='history-close'){if(near||(k==='history')===r.controls.historyOpen())return false;if(screenDrag?.plan.kind==='galvanicTap')clearScreenDrag();const changed=r.controls.toggleHistory();if(changed)galvanicHall.revoke();return changed;}
 if(k==='clear-arm')return r.controls.armClear();
 if(k==='clear-cancel')return r.controls.cancelClear();
 if(k==='clear-confirm')return galvanicHall.clearRecords();
 if(r.controls.historyOpen())return false;
 if(k==='record'){if(near||screenDrag||drag)return false;const observed=galvanicReceipt();return observed?galvanicHall.recordObserved(observed):false;}
 if(screenDrag?.plan.kind==='galvanicTap')clearScreenDrag();
 if(k!=='draft'&&!galvanicReceipt())return false;
 const old=r.session.getState(),next=r.session.dispatch(k,v);
 if(next===old)return false;
 galvanicHall.revoke();
 if(k==='meter'&&next.probe){keys.clear();last=null;inspectionRoom=r;r.galvLooking=true;inspectionDirty=true;r.controls.setNear(true);root.parentElement?.setAttribute?.('data-galvanic-near','');}
 return true;
}
function galvanicFrame(r,display,origin,eye,t,near){
 if(!galvanicSeated(r,near)){if(r===galvanicHall?.station)galvanicHall.revoke();return null;}
 const surface=forceReadSurface(display),rect=root.getBoundingClientRect();
 if(!surface){galvanicHall.revoke();return null;}
 return galvanicHall.prepare(t,eye,rect,surface,display,origin);
}
function galvanicAccept(frame){
 if(!frame)return false;
 const surface=forceReadSurface(renderer),ok=renderer.info?.render?.triangles>0&&galvanicSeated(galvanicHall.station,!!frame.s.probe);
 return galvanicHall.accept(frame,ok?surface:null,renderer,scene);
}
function drawGalvanicNear(t,r){
 if(!galvanicSeated(r,true))return false;
 const surface=forceReadSurface(renderer);if(!surface){galvanicHall.revoke();return true;}
 const rect=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect(),head=document.querySelector('.topbar')?.getBoundingClientRect();
 if(!head||!dock||dock.height<=0)return false;
 const held=screenDrag?.plan.kind==='galvanicTap'?screenDrag.plan:null;
 const view=held&&held.layout===surface.layout?held.eye:galvanicHall.nearView(rect,Math.max(12,head.bottom-rect.top+8),dock.top-rect.top-8);
 if(!view)return false;
 const frame=galvanicFrame(r,renderer,scene,view,t,true);if(!frame)return true;
 try{galvanicNearOnCanvas=true;renderer.render(scene,view);if(galvanicAccept(frame)){inspectionDirty=false;const b=$('enter-hall');if(!b.hidden&&document.activeElement===b)root.focus({preventScroll:true});b.hidden=true;}}
 catch(_){galvanicHall.revoke();}last=t;return true;
}
// Two original molecule models in the same chemistry scene and renderer.
function moleculeSeated(r,near){
 return moleculePageActive&&r===moleculeHall?.station&&r===physicalRoom&&sharedChemTargetMounted(r)&&galvanicHall?.router.has(r)&&closeToBench()&&r.controls?.element.hidden===false&&
 !roomTransit&&!path.length&&!busy()&&!document.hidden&&!$('destinations').open&&
 (near?inspectionRoom===r&&r.moleculeLooking===true:!inspectionRoom);
}
function moleculeReceipt(r,near){
 if(!moleculeSeated(r,near)||moleculeNearOnCanvas&&!near)return null;
 return moleculeHall.receipt(forceReadSurface(renderer),renderer,scene,near);
}

// Original weak-acid rear porcelain: one actual interchangeable virtual slot.
// No alternate room, renderer, routes or physical chemical readings.
function leftPorcelainScope(){
 return {room:physicalRoom,door:weakAcidHall?.station?.door,position:pos,yaw,pitch,renderer,scene,camera,canvas,
  inRoom:inRoom()===true,atSeat:closeToBench()===true,focused:document.hasFocus?.()!==false,
  hidden:!!document.hidden||document.visibilityState==='hidden'||!moleculePageActive,traveling:!!roomTransit||path.length>0,moving:stirWalkKeys.some(k=>keys.has(k)),
  drag:!!drag,screenDrag:!!screenDrag,inspection:!!inspectionRoom,otherOverlay:!!(massBlocked()||moleculeNearOnCanvas||galvanicNearOnCanvas||inductionHall?.blocks||transformerDisplay?.blocks||crystalArea?.claimed()||thermalArea?.claimed()),
  labOpen:lab.open===true,destinationsOpen:$('destinations').open===true,directoryOpen:directory.open===true,busy:busy()||$('destinations').open===true};
}
function leftPorcelainInputOwned(){const p=leftPorcelain?.snapshot().phase;return p==='active'||p==='pending'||p==='directory'||p==='opening'||p==='closing'||p==='handback';}
function leftPorcelainSlot(item){return item?.id==='solution-buffer'&&item.href==='/chemistry/index.html'?'acetate':item?.id==='reaction-rate'&&item.href==='/chemistry/reaction-rate-lab.html'?'rate':item?.id==='solution-prepare'&&item.href==='/chemistry/salt-lab.html'?'salt':null;}
function leftPorcelainSeat(menu=true){
 const r=weakAcidHall?.station,q=leftPorcelainScope(),cancel=$('weak-acid-model-cancel');
 return !!leftPorcelain&&leftPorcelain.snapshot().phase==='idle'&&!leftPorcelain.blocksOld()&&!!r&&r===physicalRoom&&q.inRoom&&q.atSeat&&q.focused&&!q.hidden&&!q.traveling&&!q.moving&&!q.drag&&!q.screenDrag&&!q.inspection&&!q.otherOverlay&&!q.labOpen&&!q.destinationsOpen&&
  (!q.busy||menu&&q.directoryOpen)&&!weakAcidHall.blocked&&!weakAcidMount.awaiting&&cancel?.disabled===true&&weakAcidMount.healthy()===true&&finderInstalled(r)&&
  Math.hypot(pos.x-weakAcidMount.view.x,pos.z-weakAcidMount.view.z)<.065&&!!forceReadSurface(renderer)&&weakAcidHall.panel.hidden===false;
}
function leftPorcelainChoice(item){const id=leftPorcelainSlot(item);if(!id||!leftPorcelainSeat())return null;
 return {station:weakAcidHall.station,label:id==='acetate'?'酸碱平衡':id==='rate'?'反应速率':'盐水配制',here:true,leftPorcelain:id,ariaLabel:id==='acetate'?'在当前化学馆原弱酸瓷台切换酸碱平衡虚拟模型':id==='rate'?'在当前化学馆原弱酸瓷台切换反应速率虚拟模型':'在当前化学馆原弱酸瓷台切换盐水配制虚拟模型'};}
function leftPorcelainUI(){const slot=leftPorcelain?.snapshot().slot;return slot==='rate'?leftRateUI:slot==='acetate'?leftAcetateUI:slot==='salt'?leftSaltUI:null;}
function leftPorcelainOwns(target){return leftPorcelainUI()?.ownsTarget(target)===true;}
function leftPorcelainPark(){leftAcetateUI?.park();leftRateUI?.park();leftSaltUI?.park();leftRateFocus?.park?.();root.removeAttribute('data-left-porcelain-slot');}
function leftPorcelainStop(reason='return'){
 if(!leftPorcelain)return false;const s=leftPorcelain.snapshot();if(s.phase==='idle'||s.phase==='blocked')return false;
 const r=leftPorcelain.interrupt(reason);leftPorcelainPark();keys.clear();last=null;if(!document.hidden&&document.hasFocus?.()!==false&&root.isConnected!==false)root.focus({preventScroll:true});return r?.ok===true;
}
function leftPorcelainAfterClient(result){
 if(leftPorcelain?.snapshot().phase!=='active'){leftPorcelainPark();keys.clear();last=null;}
 return result;
}
function leftPorcelainDraw(){
 if(leftPorcelain?.snapshot().phase!=='active'){if(root.hasAttribute('data-left-porcelain-slot'))leftPorcelainPark();return false;}
 const activeSlot=leftPorcelain.snapshot().slot,ui=leftPorcelainUI();root.setAttribute('data-left-porcelain-slot',activeSlot);if(ui?.element.hidden)ui.paint(null,null);
 const token=leftPorcelain.beforeDraw();if(leftPorcelain.snapshot().phase!=='active'){leftPorcelainPark();last=null;return false;}
 try{const near=activeSlot==='rate'?leftRateFocus?.prepare():null;renderer.render(scene,camera);leftPorcelain.afterDraw(token);if(activeSlot==='rate')leftRateFocus?.present(near);}catch(error){leftPorcelainStop('render-throw');throw error;}
 if(leftPorcelain.snapshot().phase==='active'){
   root.setAttribute('data-left-porcelain-slot',leftPorcelain.snapshot().slot);$('enter-hall').hidden=true;
   const r=leftPorcelain.read();if(leftPorcelain.snapshot().phase==='active')ui?.paint(r,activeSlot==='rate'?leftRateFocus?.read():null);else leftPorcelainPark();
 }else leftPorcelainPark();last=null;return true;
}
function leftPorcelainDispose(){leftPorcelainStop('dispose');leftPorcelain?.dispose();leftAcetateUI?.dispose();leftRateUI?.dispose();leftSaltUI?.dispose();leftRateFocus?.dispose?.();leftPorcelain=null;leftPorcelainGate=null;leftAcetateUI=null;leftRateUI=null;leftRateFocus=null;leftSaltUI=null;root.removeAttribute('data-left-porcelain-slot');}
function leftPorcelainInstall(T,wet){
 if(!leftPorcelainGate||!weakAcidMount||!weakAcidHall||!window.ScienceLeftPorcelainHost||!window.ScienceAcetatePorcelainUI||!window.ScienceReactionRateUI||!window.ScienceReactionRateCamera||!window.ScienceSaltPorcelainUI||!window.ScienceSaltPorcelain||!window.SaltStage?.buildInHall)return false;
 const rear=wet.getObjectByName('Wet Lab rear sink and storage'),station=weakAcidHall.station,door=station.door;
 const pointVisible=(x,y,target=canvas)=>document.elementFromPoint?.(x,y)===target;
 leftRateFocus=window.ScienceReactionRateCamera.create({T,scene,renderer,canvas,camera,motion,bounds:campus.bounds,radius:playerRadius,oldView:weakAcidMount.view,oldClose:weakAcidMount.closeView,
   scope:()=>({...leftPorcelainScope(),station}),pointVisible});if(!leftRateFocus)return false;
 const apis={owner:window.SciencePhysicalSlotOwner,support:window.SciencePorcelainSupportProof,flow:window.SciencePorcelainHostFlow,
  acetate:{adapter:window.ScienceAcetateSlotAdapter,source:window.PhBenchStage,core:window.AcetateFreeCore,fit:window.ScienceAcetatePhysicalFit,control:window.ScienceAcetateLocalControl},
  rate:{adapter:window.ScienceReactionRateSlotAdapter,source:window.ReactionRateStage,core:window.ReactionRateCore,clock:window.ReactionRateClock,evidence:window.ReactionRateEvidence,visit:window.ScienceReactionRateHallVisit},salt:{adapter:window.ScienceSaltPorcelain,source:window.SaltStage,core:window.SaltCore}};
 leftPorcelain=window.ScienceLeftPorcelainHost.create({T,scene,renderer,canvas,camera,document,wet,rear,door,mount:weakAcidMount,visit:weakAcidHall,gate:leftPorcelainGate,api:apis,scope:leftPorcelainScope,
   authorizeChoice:(slot,x,s)=>s.directoryOpen===true&&leftPorcelainSlot(x?.item)===slot&&catalog?.items?.find(q=>q.id===x.item.id)===x.item&&x.trigger?.isConnected===true&&!x.trigger.hidden&&$('entries').contains(x.trigger)&&x.trigger.dataset.scienceFinder===x.item.id&&leftPorcelainSeat(true),
   closeDirectory:()=>{if(!directory.open||lab.open)return false;prevFocus=root;directory.close();root.focus({preventScroll:true});keys.clear();last=null;return !directory.open&&!busy();},
   restoreWalker:p=>{if(physicalRoom!==p.room||pos.x!==p.position.x||pos.z!==p.position.z)return false;yaw=p.yaw;pitch=p.pitch;keys.clear();last=null;return true;},
   placeDonor:(slot,x)=>{if(slot==='rate')return leftRateFocus.place('compare',x);if(x.geometry.parent!==rear)return false;if(slot==='salt')return true;
      const b=new T.Box3().setFromObject(x.geometry,true);if(b.isEmpty())return false;camera.lookAt(b.getCenter(new T.Vector3()));const viewport=canvas.getBoundingClientRect();if(viewport.width<600){const w=Math.round(viewport.width),h=Math.round(viewport.height);camera.setViewOffset(w,h,0,Math.round(Math.min(h*.13,50)),w,h);}camera.updateMatrixWorld(true);return true;},
   placeRateView:(mode,x)=>leftRateFocus.place(mode,x),pointVisible});
 if(!leftPorcelain){leftRateFocus.dispose();leftRateFocus=null;return false;}
 const client=Object.freeze({...leftPorcelain,read:()=>leftPorcelainAfterClient(leftPorcelain.read()),action:(...args)=>leftPorcelainAfterClient(leftPorcelain.action(...args)),rateInterval:(...args)=>leftPorcelainAfterClient(leftPorcelain.rateInterval(...args)),interrupt:(reason)=>leftPorcelainAfterClient(leftPorcelain.interrupt(reason))});
 const returnFocus=()=>{keys.clear();root.focus({preventScroll:true});};
 leftAcetateUI=window.ScienceAcetatePorcelainUI.create({document,root,canvas,client,core:window.AcetateFreeCore,returnFocus});
 leftRateUI=window.ScienceReactionRateUI.create({document,root,client,core:window.ReactionRateCore,returnFocus,onExit:()=>leftPorcelainStop('return-rate')});
 leftSaltUI=window.ScienceSaltPorcelainUI.create({document,root,client,core:window.SaltCore,returnFocus});
 if(!leftAcetateUI||!leftRateUI||!leftSaltUI){leftPorcelainDispose();return false;}return true;
}

// Same actual chemistry/molecule bench: one reversible physical slot.
function massScope(){
 return {room:physicalRoom,scene,renderer,inRoom:inRoom()===true,atBench:closeToBench()===true,
  hidden:!!document.hidden||document.visibilityState==='hidden'||!moleculePageActive,focused:document.hasFocus?.()!==false,
  traveling:!!roomTransit||path.length>0,busy:!!busy()||$('destinations').open===true,moving:stirWalkKeys.some(k=>keys.has(k)),
  drag:!!drag,screenDrag:!!screenDrag,inspection:!!inspectionRoom||!!moleculeNearOnCanvas||!!weakAcidHall?.blocked};
}
function massSeat(menu=false){
 const r=moleculeHall?.station,q=massScope();
 return !!window.ScienceMassSlotAdapter&&!!window.SciencePhysicalSlotOwner&&!!window.ScienceMassHallVisit&&!!window.ScienceMassTableTrial&&!!window.MassCore&&!!window.MassStage&&
  !!r&&r===physicalRoom&&q.inRoom&&q.atBench&&q.focused&&!q.hidden&&!q.traveling&&!q.moving&&!q.drag&&!q.screenDrag&&!q.inspection&&
  (!q.busy||menu&&directory.open&&!lab.open&&!$('destinations').open)&&!massTicket&&!massHandback&&!massPhysicalSlots?.blocked()&&
  r.controls?.element.hidden===false&&r.controls.configOpen()===false&&r.controls.historyOpen()===false&&moleculeHall.holding()===false&&
  !!forceReadSurface(renderer)&&finderInstalled(r)&&sharedChemTargetMounted(r)&&r.scienceRouting?.has(r)&&
  scene?.getObjectById(moleculeHall.table.id)===moleculeHall.table&&moleculeHall.model.parent===moleculeHall.table&&
  !transformerDisplay?.blocks&&!inductionHall?.blocks&&!weakAcidHall?.blocked;
}
function massChoice(item){
 if(item.id!=='mass-conservation'||item.href!=='/chemistry/mass-lab.html'||massPending||!massSeat(true))return null;
 return {station:moleculeHall.station,label:'质量守恒',here:true,massMode:true,ariaLabel:'在当前化学馆原分子木台切换虚拟双秤质量守恒模型'};
}
function massCancelPending(){massPending=null;}
function massBlocked(){return !!(massPending||massTicket||massHandback||massPhysicalSlots?.blocked());}
function massRestored(){
 massTicket=null;massPending=null;massHandback=physicalRoom===moleculeHall?.station;
 keys.clear();last=null;root.focus({preventScroll:true});
}
function massStop(reason='return'){
 massCancelPending();
 if(!massTicket)return false;
 const ticket=massTicket,ok=massPhysicalSlots?.close(ticket,reason)===true;
 if(massTicket===ticket)massTicket=null;
 keys.clear();last=null;return ok;
}
// Retain a teacher's explicit, visible topbar request through the existing
// mass-slot handback only. Never start a route through the active balance.
function massTopbarAfterReturn(event,kind){
 const button=kind==='finder'?'open-directory':kind==='reset'?'reset':null,trigger=event.currentTarget,
   adapter=massAdapter,visit=adapter?.visit,ticket=massTicket,owner=moleculeHall,room=physicalRoom,q=massScope(),header=document.querySelector('.topbar');
 if(!button||trigger!==$(button)||!trigger.isConnected||trigger.hidden||trigger.disabled||!header?.contains(trigger)||header.hidden||header.getAttribute('inert')!==null||
    !ticket||!visit?.active||!visit.actual()||!massPhysicalSlots?.current(ticket)||!owner||room!==owner.station||!q.inRoom||!q.atBench||
    q.hidden||!q.focused||q.traveling||q.busy||q.moving||q.drag||q.screenDrag||q.inspection)return false;
 const display=renderer,world=scene,eye=camera,seat={...pos},az=yaw,el=pitch,selection=hall,surface=forceReadSurface(display),door=room.door,
   table=owner.table,model=owner.model,oldState=owner.state(),oldRows=owner.records(),settings=visit.settings,rows=visit.rows;
 if(!surface)return false;
 const perform=()=>{if(kind==='finder')openHall(selection,trigger);else{reset();root.focus({preventScroll:true});}};
 // Preserve the exact existing first action, including its own retirement.
 perform();
 if(adapter!==massAdapter||visit.active||massTicket||!massHandback||physicalRoom!==room)return true;
 // One temporary observational witness only for this navigation handback,
 // not the existing molecule scientific/read/record gate. At least one
 // genuinely submitted visible body per physical model and the real scene
 // completion must occur in the same ordinary renderer/camera/frame.
 const apps=owner.apps,bodySeen=new Set(),hooks=[];
 let cancelled=false,sceneDraws=0,wrongDraw=false,restored=false;
 const restoreHooks=()=>{
   if(restored)return;restored=true;
   for(const {o,prior,hook} of hooks){
     if(o.onAfterRender!==hook){cancelled=true;continue;}
     if(prior)Object.defineProperty(o,'onAfterRender',prior);else delete o.onAfterRender;
   }
 };
 function observe(o,seen){
   const prior=Object.getOwnPropertyDescriptor(o,'onAfterRender'),before=o.onAfterRender;
   const hook=function(...args){before?.apply(this,args);seen(this,...args);};
   o.onAfterRender=hook;if(o.onAfterRender!==hook)throw Error('observation hook unavailable');hooks.push({o,prior,hook});
 }
 try{
   if(apps.length!==2||apps.some(app=>!app.bodies?.length)||new Set(apps.flatMap(app=>app.bodies)).size!==apps[0].bodies.length+apps[1].bodies.length)return true;
   apps.forEach((app,side)=>app.bodies.forEach(o=>observe(o,(self,d,origin,cam,g,m)=>{
     if(self!==o||d!==display||origin!==world||cam!==eye||d.info?.render?.frame!==surface.frame+1){wrongDraw=true;return;}
     if(o.geometry===g&&[].concat(o.material??[]).includes(m)&&m.visible!==false&&m.colorWrite!==false&&worldVisible(o)&&world.getObjectById(o.id)===o)bodySeen.add(side);
   })));
   observe(world,(self,d,origin,cam)=>{
     if(self!==world||d!==display||origin!==world||cam!==eye||d.info?.render?.frame!==surface.frame+1){wrongDraw=true;return;}
     sceneDraws++;
   });
 }catch(_){restoreHooks();return true;}
 const inputs=['pointerdown','keydown','click','wheel','input','change','visibilitychange'],destinations=$('destinations');
 let released=false;
 const release=()=>{
   if(released)return;released=true;
   for(const type of inputs)document.removeEventListener(type,cancel,true);
   destinations.removeEventListener('toggle',cancel);
   for(const type of ['blur','pagehide','resize'])removeEventListener(type,cancel);
   restoreHooks();
 };
 const cancel=e=>{if(e!==event){cancelled=true;release();}};
 for(const type of inputs)document.addEventListener(type,cancel,true);
 destinations.addEventListener('toggle',cancel);
 for(const type of ['blur','pagehide','resize'])addEventListener(type,cancel);
 requestAnimationFrame(()=>{
   release();
   const actual=forceReadSurface(display),here=massScope();
   if(cancelled||wrongDraw||sceneDraws!==1||bodySeen.size!==2||adapter!==massAdapter||visit.active||massBlocked()||owner!==moleculeHall||room!==owner.station||physicalRoom!==room||room.door!==door||owner.table!==table||owner.model!==model||
      display!==renderer||world!==scene||eye!==camera||!actual||actual.gl!==surface.gl||actual.layout!==surface.layout||actual.frame!==surface.frame+1||
      !here.inRoom||!here.atBench||here.hidden||!here.focused||here.traveling||here.busy||here.moving||here.drag||here.screenDrag||here.inspection||
      pos.x!==seat.x||pos.z!==seat.z||yaw!==az||pitch!==el||hall!==selection||document.activeElement!==root||
      trigger!==$(button)||!trigger.isConnected||trigger.hidden||trigger.disabled||!header.contains(trigger)||header.hidden||header.getAttribute('inert')!==null||
      owner.state()!==oldState||owner.records()!==oldRows||visit.settings!==settings||visit.rows!==rows)return;
   const old=moleculeReceipt(room,false);
   if(!old||old.eye!==eye||old.s!==oldState||old.surface.frame!==actual.frame||old.surface.gl!==actual.gl||old.surface.layout!==actual.layout)return;
   perform();
 });
 return true;
}
function massDispose(){
 massStop('dispose');massAdapter?.destroy();massAdapter=null;massPhysicalSlots=null;massHandback=false;
}
function massQueue(){
 if(!massSeat(false)||massPending)return false;const surface=forceReadSurface(renderer),r=physicalRoom;
 massPending={r,owner:moleculeHall,state:moleculeHall.state(),rows:moleculeHall.records(),door:r.door,rects:r.door.rects,scene,renderer,gl:surface.gl,layout:surface.layout,position:{...pos},yaw,pitch,attempts:0};
 keys.clear();last=null;return true;
}
function massPendingValid(){
 const x=massPending,s=forceReadSurface(renderer);
 return !!x&&massSeat(false)&&x.r===physicalRoom&&x.owner===moleculeHall&&x.state===moleculeHall.state()&&x.rows===moleculeHall.records()&&
  x.door===physicalRoom.door&&x.rects===physicalRoom.door.rects&&x.scene===scene&&x.renderer===renderer&&s?.gl===x.gl&&s.layout===x.layout&&
  finderSamePoint(pos,x.position)&&yaw===x.yaw&&pitch===x.pitch;
}
function massTakeOrdinary(frame){
 if(!massPendingValid()||!frame||frame.eye!==camera||frame.near!==false)return false;
 const r=physicalRoom,receipt=moleculeReceipt(r,false);
 if(!receipt||receipt.s!==massPending.state||receipt.surface.frame!==frame.surface.frame+1)return false;
 if(!massAdapter){
  try{
    massAdapter=window.ScienceMassSlotAdapter.install({visitModule:window.ScienceMassHallVisit,T:window.THREE,scene,renderer,camera,canvas,viewport:root,
     controlsHost:$('live-bench-anchor'),document,owner:moleculeHall,core:window.MassCore,donor:window.MassStage,tableTrial:window.ScienceMassTableTrial,
     scope:massScope,oldReceipt:()=>moleculeReceipt(moleculeHall.station,false),requestClose:reason=>massStop(reason),onRestored:massRestored});
    if(massAdapter)massPhysicalSlots=window.SciencePhysicalSlotOwner.create({'mass-conservation':massAdapter.adapter});
  }catch(_){massAdapter?.destroy();massAdapter=null;massPhysicalSlots=null;}
 }
 massPending=null;
 const intent=massAdapter?.claim();
 if(!intent||!massPhysicalSlots)return false;
 massTicket=massPhysicalSlots.open('mass-conservation',intent);
 if(!massTicket)return false;
 keys.clear();last=null;$('enter-hall').hidden=true;return true;
}
function massDraw(){
 if(!massTicket)return false;
 const v=massAdapter?.visit;
 if(!v||!forceReadSurface(renderer)||!massPhysicalSlots?.current(massTicket)){massStop('lost-physical-lease');return true;}
 try{
  const p=v.prepare(renderer,scene);
  if(p){renderer.render(scene,camera);v.present(p,renderer,scene);}
  if(!v.active||massAdapter.needsRestore()||!massPhysicalSlots.current(massTicket))massStop('invalid-frame');
 }catch(error){massStop('render-failure');throw error;}
 $('enter-hall').hidden=true;last=null;return true;
}

function moleculeRequest(r,k,v){
 if(massBlocked())return false;
 const near=inspectionRoom===r&&r.moleculeLooking===true;
 if(k==='return'&&near){endBenchInspection();root.focus({preventScroll:true});return true;}
 if(!moleculeSeated(r,near))return false;
 // Layout controls must permit closing an over-tall responsive setup
 // without granting a scientific action to an unsubmitted canvas.
 if(k==='settings'){moleculeHall.cancelPointer();r.controls.toggleSettings();moleculeHall.retryBadges();moleculeHall.revoke();inspectionDirty=true;return true;}
 if(k==='history'){moleculeHall.cancelPointer();r.controls.toggleHistory();moleculeHall.revoke();inspectionDirty=true;return true;}
 // Clearing is an explicit current-history confirmation. It is not an
 // observed measurement, so it must remain available when a canvas fails.
 if(k==='clear-arm')return r.controls.armClear();
 if(k==='clear-cancel')return r.controls.cancelClear();
 if(k==='clear-confirm'){moleculeHall.cancelPointer();return moleculeHall.clearRecords();}
 const observed=moleculeReceipt(r,near);
 if(!observed)return false;
 if(k==='axis-probe'){if(!near||moleculeHall.holding()||r.controls.configOpen()||r.controls.historyOpen())return false;const changed=moleculeHall.toggleAngleProbe(observed,moleculeGripScope());if(changed)inspectionDirty=true;return changed;}
 if(k==='record'){
   if(!near||moleculeHall.holding()||r.controls.configOpen()||r.controls.historyOpen())return false;
   return moleculeHall.recordObserved(observed,moleculeGripScope());
 }
 if(k==='near'&&!near){keys.clear();last=null;inspectionRoom=r;r.moleculeLooking=true;inspectionDirty=true;r.controls.setNear(true);moleculeHall.revoke();root.parentElement?.setAttribute?.('data-molecule-near','');return true;}
 const rotate=['left','right','up','down','face'].includes(k),science=['select','showPairs','showAngle','showDomains','showDipole','filled','preset-water','preset-tetra','reset','quiz'].includes(k),answer=['choice-2','choice-3','choice-4','exit-quiz'].includes(k);
 if(rotate&&(!near||r.controls.configOpen()||r.controls.historyOpen())||science&&!r.controls.configOpen()||answer&&(r.controls.configOpen()||r.controls.historyOpen()||!r.session.getState().q.quiz)||!rotate&&!science&&!answer)return false;
 moleculeHall.cancelPointer();
 const old=r.session.getState(),next=r.session.dispatch(k,v);
 if(next===old){if(moleculeReceipt(r,near))moleculeHall.publishControls();else moleculeHall.revoke();return false;}
 if(next.q!==old.q)moleculeHall.clearNotice();
 if(k==='quiz'&&next.q.quiz)r.controls.hideSettings();
 moleculeHall.revoke();inspectionDirty=true;return true;
}
function moleculeFrame(r,display,origin,eye,near){
 if(!moleculeSeated(r,near)){moleculeHall?.revoke();return null;}
 const surface=forceReadSurface(display),rect=root.getBoundingClientRect();
 if(!surface){moleculeHall.revoke();return null;}
 return moleculeHall.prepare(eye,rect,surface,display,origin,near);
}
function moleculeAccept(frame){
 if(!frame)return false;
 const surface=forceReadSurface(renderer),ok=renderer.info?.render?.triangles>0&&moleculeSeated(moleculeHall.station,frame.near);
 return moleculeHall.accept(frame,ok?surface:null,renderer,scene);
}
function moleculeSuspend(){moleculeHall?.cancelPointer();if(inspectionRoom?.moleculeLooking)endBenchInspection();moleculeHall?.revoke();}
function moleculeGripScope(){
 const r=moleculeHall?.station;if(!r||!moleculeSeated(r,true))return null;
 const surface=forceReadSurface(renderer),dock=r.controls.element.getBoundingClientRect?.(),head=document.querySelector('.topbar')?.getBoundingClientRect?.();
 if(!surface||![dock?.left,dock?.top,dock?.width,dock?.height,head?.left,head?.top,head?.width,head?.height].every(Number.isFinite)||dock.height<=0||head.height<=0)return null;
 const rect=root.getBoundingClientRect();
 return {root,surface,layout:[surface.layout,dock.left,dock.top,dock.width,dock.height,head.left,head.top,head.width,head.height,r.controls.configOpen(),r.controls.historyOpen()].join('|'),
  observation:{left:rect.left,right:rect.left+rect.width,top:Math.max(rect.top,head.top+head.height+8),bottom:Math.min(rect.top+rect.height,dock.top-8)}};
}
function moleculePointerDown(e){
 const r=moleculeHall?.station,scope=moleculeGripScope();if(!scope||drag||screenDrag)return false;
 const el=document.elementFromPoint?.(e.clientX,e.clientY);if(el&&el!==root&&el!==canvas)return false;
 const rec=moleculeReceipt(r,true);
 if(!moleculeHall.startPointer(e,rec,scope))return false;
 keys.clear();root.focus({preventScroll:true});e.preventDefault();return true;
}
function moleculePointerMove(e){const held=moleculeHall?.holding();if(!held)return false;const before=moleculeHall.state();moleculeHall.movePointer(e,moleculeGripScope());if(moleculeHall.state()!==before)inspectionDirty=true;e.preventDefault();return true;}
function moleculePointerEnd(e,type){if(!moleculeHall?.holding())return false;moleculeHall.endPointer(e,type,moleculeGripScope());e.preventDefault();return true;}
function drawMoleculeNear(t,r){
 if(!moleculeSeated(r,true)){moleculeSuspend();return true;}
 const surface=forceReadSurface(renderer);if(!surface){moleculeHall.cancelPointer();moleculeHall.revoke();return true;}
 const rect=root.getBoundingClientRect(),dock=r.controls.element.getBoundingClientRect(),head=document.querySelector('.topbar')?.getBoundingClientRect();
 if(!head||!dock||dock.height<=0){moleculeHall.cancelPointer();moleculeHall.revoke();return true;}
 const view=moleculeHall.nearView(rect,Math.max(12,head.bottom-rect.top+8),dock.top-rect.top-8);
 if(!view){moleculeHall.cancelPointer();moleculeHall.revoke();return true;}
 const frame=moleculeFrame(r,renderer,scene,view,true);if(!frame){moleculeHall.cancelPointer();moleculeHall.revoke();return true;}
 try{moleculeNearOnCanvas=true;renderer.render(scene,view);if(moleculeAccept(frame)){inspectionDirty=false;const b=$('enter-hall');if(!b.hidden&&document.activeElement===b)root.focus({preventScroll:true});b.hidden=true;}else moleculeHall.cancelPointer();}
 catch(_){moleculeHall.cancelPointer();moleculeHall.revoke();}last=t;return true;
}
function galvanicTravelled(g,e){
 const slop=g.plan.type==='touch'?5:3;
 const moved=p=>!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY)||Math.hypot(p.clientX-g.x,p.clientY-g.y)>=slop;
 return moved(e)||(typeof e.getCoalescedEvents==='function'&&e.getCoalescedEvents().some(moved));
}
function claimGalvanic(e){
 const r=galvanicHall?.station,near=inspectionRoom===r&&r?.galvLooking===true;
 if(!r||!galvanicSeated(r,near)||r.controls?.historyOpen()||screenDrag||drag)return false;
 const d=galvanicReceipt(),el=document.elementFromPoint?.(e.clientX,e.clientY);
 if(el&&el!==root&&el!==canvas)return near?(e.preventDefault(),true):false;
 const target=d&&galvanicHall.pick(d,e.clientX,e.clientY);
 if(!target||e.isPrimary!==true||e.button!==0||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||!Number.isFinite(e.timeStamp))return near?(e.preventDefault(),true):false;
 try{root.setPointerCapture(e.pointerId);}catch(_){e.preventDefault();return true;}
 if(!root.hasPointerCapture?.(e.pointerId)){e.preventDefault();return true;}
 screenDrag={id:e.pointerId,x:e.clientX,y:e.clientY,station:r,pointerTime:e.timeStamp,plan:{kind:'galvanicTap',target,type:e.pointerType,at:e.timeStamp,state:d.s,layout:d.surface.layout,gl:d.surface.gl,world:d.world.clone(),projection:d.projection.clone(),eye:d.eye}};
 if(target==='load-less'||target==='load-more')galvanicHall.native.showKeyPress(target);
 keys.clear();root.focus({preventScroll:true});e.preventDefault();return true;
}
function moveGalvanic(e){
 const g=screenDrag;if(g?.plan.kind!=='galvanicTap')return false;
 if(g.id!==e.pointerId)return true;
 e.preventDefault();if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.pointerTime)return true;
 if(e.buttons!==1||e.pointerType!==g.plan.type||!e.isPrimary||!root.hasPointerCapture?.(g.id)||galvanicTravelled(g,e)){clearScreenDrag();return true;}
 g.pointerTime=e.timeStamp;return true;
}
function finishGalvanic(g,e,type){
 if(e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
 const p=g.plan,d=type==='pointerup'&&e.isPrimary===true&&e.button===0&&e.buttons===0&&Number.isFinite(e.timeStamp)&&e.pointerType===p.type&&root.hasPointerCapture?.(g.id)&&!galvanicTravelled(g,e)?galvanicReceipt():null;
 const el=document.elementFromPoint?.(e.clientX,e.clientY),yes=d&&(!el||el===root||el===canvas)&&d.s===p.state&&d.surface.gl===p.gl&&d.surface.layout===p.layout&&d.world.equals(p.world)&&d.projection.equals(p.projection)&&galvanicHall.pick(d,e.clientX,e.clientY)===p.target;
 clearScreenDrag();if(yes)galvanicRequest(g.station,p.target);e.preventDefault();
}
function endBenchInspection(){
 const room=inspectionRoom;
 if(!room)return false;
 if(placeValueOwns(room))return closePlaceValue(room);
 if(room.stationId==='math'&&cubeNearOwns(room))return cancelCubeNear();
 if(fractionView?.room===room)return closeFractionView();
 if(circleView?.room===room)return closeCircleView();
 inspectionRoom=null;keys.clear();last=null;
 if(room.throughJointLooking){cancelJointLookTap();const hint=room.throughJointLookOrigin?.place;if(hint!==undefined)$('place').textContent=hint;room.throughJointLooking=false;room.throughJointMode=null;room.throughJointLookDraw=room.throughJointLookOrigin=null;retireThroughJointLookOffer();throughJointLookButton(null);$('enter-hall').hidden=true;return true;}
 if(room===moleculeHall?.station&&room.moleculeLooking){moleculeHall.cancelPointer();room.moleculeLooking=false;room.controls?.setNear(false);root.parentElement?.removeAttribute?.('data-molecule-near');moleculeHall.revoke();return true;}
 if(room===galvanicHall?.station&&room.galvLooking){clearScreenDrag();room.galvLooking=false;room.session.dispatch('return');room.controls?.setNear(false);root.parentElement?.removeAttribute?.('data-galvanic-near');galvanicHall.revoke();return true;}
 if(room.cockNear){stopTitrationPress();room.cockNear=false;titrationValveReceipt=null;room.controls?.setValve?.(false,false);refreshTitrationLevel(room);return true;}
 if(room.waterProbeLooking){
  room.waterProbeLooking=false;room.waterProbeDraw=false;
  root.parentElement?.removeAttribute?.('data-water-probe-reader');
  refreshWaterProbe(room);return true;
 }
 if(room.sensorLooking){
  room.sensorLooking=false;room.sensorReadDraw=false;
  root.parentElement?.removeAttribute?.('data-sensor-reader');
  refreshSensorReader(room);return true;
 }
 if(room.lensLooking){room.lensLooking=false;room.opticalScreenDraw=null;refreshLensScreenView(room);return true;}
 if(room.prismLooking){room.prismLooking=false;room.opticalScreenDraw=null;refreshPrismReceiver(room);return true;}
 if(room.earthPairLooking){
  room.earthPairLooking=false;room.opticalScreenDraw=null;root.parentElement?.removeAttribute?.('data-earth-pair-near');
  refreshEarthPair(room);return true;
 }
 if(room.frontLooking){
  clearScreenDrag();room.frontRecords?.revoke();room.frontRecordProof=null;room.frontLooking=false;room.frontSectionLooking=false;room.opticalScreenDraw=null;root.parentElement?.removeAttribute?.('data-front-ruler-near');
  refreshFrontRuler(room);return true;
 }
 if(room.titrationReading){room.titrationReading=false;room.titrationDraw=null;refreshTitrationLevel(room);return true;}
 if(room.filterLooking){
  room.filterLooking=false;room.filterLookDraw=null;root.parentElement?.removeAttribute?.('data-filter-paper-detail');
  refreshFilterLook(room);return true;
 }
 const state=room.session.dispatch('view','front');
 paintRoom(room,state);return true;
}
function frameInspectionPaper(r,paper,view,T){
 // Preserve the existing seat and optical axis. Move only the projected
 // paper, and only when the real bench panel would cover its lower edge.
 const frame=root.getBoundingClientRect(),panel=r.controls?.element?.getBoundingClientRect?.(),
   pos=paper.geometry?.getAttribute?.('position');
 if(!(frame.width>0&&frame.height>0&&pos?.count&&panel?.height>0))return;
 const panelTop=panel.top-frame.top;
 if(!(panelTop>0&&panelTop<frame.height))return;
 const v=new T.Vector3();let top=Infinity,bottom=-Infinity;
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(paper.matrixWorld).project(view);
  const y=(1-v.y)*frame.height*.5;
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const wanted=Math.ceil(bottom+12-panelTop);
 if(!(wanted>0))return;
 const topbar=document.querySelector?.('.topbar')?.getBoundingClientRect?.();
 const safeTop=Math.max(0,(topbar?.bottom??frame.top)-frame.top)+8;
 const shift=Math.min(wanted,Math.floor(top-safeTop));
 if(shift>0)view.setViewOffset(frame.width,frame.height,0,shift,frame.width,frame.height);
}
function fitInspectionPaperLens(r,paper,view,T){
 // The existing 48-degree seat resolves the holder, not its tiny print.
 // Magnify only this real paper during explicit inspection, keeping the
 // same eye point and optical axis. Estimate one printed character from
 // the authored three-character ink band on the original square plane.
 const frame=root.getBoundingClientRect(),w=frame.width,h=frame.height;
 if(!(w>0&&h>0))return;
 const project=(x,y)=>{
   const v=new T.Vector3(x,y,0).applyMatrix4(paper.matrixWorld).project(view);
   return new T.Vector2((v.x+1)*w*.5,(1-v.y)*h*.5);
 };
 const textUnit=Math.min(.20*project(-.5,0).distanceTo(project(.5,0)),
   .36*project(0,-.5).distanceTo(project(0,.5)));
 const points=[project(-.5,-.5),project(-.5,.5),project(.5,-.5),project(.5,.5)];
 const width=Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)),
   height=Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y));
 if(!(textUnit>0&&width>0&&height>0))return;
 const panel=r.controls?.element?.getBoundingClientRect?.(),
   topbar=document.querySelector?.('.topbar')?.getBoundingClientRect?.(),
   top=Math.max(0,(topbar?.bottom??frame.top)-frame.top)+8,
   bottom=panel?.height>0&&panel.top>frame.top&&panel.top<frame.bottom?
     panel.top-frame.top-12:h-12;
 const available=bottom-top;
 if(!(available>0&&w>24))return;
 const gain=Math.max(1,Math.min(6,12/textUnit,(w-24)/width,available/height));
 if(gain>1&&Number.isFinite(gain)){
   view.fov=2*Math.atan(Math.tan(48*Math.PI/360)/gain)*180/Math.PI;
   view.updateProjectionMatrix();
 }
}
function updateBenchInspection(r,mode){
 const seat=inspectionSeats[mode], paper=r.stage?.view()?.models?.[mode]?.paper;
 const T=window.THREE;
 if(!seat||!paper?.getWorldPosition||!T?.PerspectiveCamera||!camera)return false;
 if(!inspectionCamera)inspectionCamera=new T.PerspectiveCamera(48,camera.aspect,camera.near,camera.far);
 if(inspectionCamera.view?.enabled)inspectionCamera.clearViewOffset();
 if(inspectionCamera.aspect!==camera.aspect||inspectionCamera.fov!==48){inspectionCamera.aspect=camera.aspect;inspectionCamera.fov=48;inspectionCamera.updateProjectionMatrix();}
 const p=r.door.toWorld(seat[0],seat[2]);
 inspectionCamera.position.set(p.x,seat[1],p.z);
 const aim=paper.getWorldPosition(new T.Vector3());
 if(![aim.x,aim.y,aim.z].every(Number.isFinite)||aim.distanceToSquared(inspectionCamera.position)<.04)return false;
 inspectionCamera.lookAt(aim);inspectionCamera.updateMatrixWorld();
 fitInspectionPaperLens(r,paper,inspectionCamera,T);
 frameInspectionPaper(r,paper,inspectionCamera,T);return true;
}
function requestBenchInspection(r,requested){
 const mode=requested==='original'?'front':requested;
 if(!r?.inspectBench||r!==physicalRoom||!r.session||!closeToBench()||busy()||!r.controls?.element||r.controls.element.hidden)return false;
 if(mode==='front'){endBenchInspection();return true;}
 if(!Object.hasOwn(inspectionSeats,mode)||!updateBenchInspection(r,mode))return false;
 stopRoute();
 if(typeof invalidateCupLiftFrame==='function')invalidateCupLiftFrame();
 inspectionRoom=r;last=null;
 paintRoom(r,r.session.dispatch('view',mode));return true;
}
function clearScreenDrag(){
 const id=screenDrag?.id,g=screenDrag;
 if(g?.plan.kind==='prismScreen'){
   const r=g.station,stage=g.plan.draw.stage;prismScreenDraw=null;stage.retireReceiver();
   if(g.seen&&g.live!==g.seen&&r.stage===stage&&r.session?.getState()===g.live&&stage.view().solution===g.live.solution){
     const restored=r.session.dispatch('screen',g.seen.screenShift);if(restored!==g.live)paintRoom(r,restored);
   }
 }
 if(g?.plan.kind==='microscopeSample'&&g.carry)g.station.sampleWitness?.cancelCarry?.();
 if(g?.plan.kind==='microscopeTraverse'){
   const r=g.station,axis=g.plan.axis;
   microscopeTraverseDraw=null;r.stage?.retireTraverse?.();
   if(g.seen&&g.live!==g.seen&&r.session?.getState()===g.live&&r.stage?.view().state===g.live.solution){
     const restored=r.session.dispatch(axis,g.seen[axis]);if(restored!==g.live)paintRoom(r,restored);
   }
 }
 if(g?.plan.kind==='waterTarget')waterTargetDraw=null;
 if(g?.plan.kind==='earthPlace')g.station.earthPlaceDraw=null;
 if(g?.plan.kind==='galvanicTap')galvanicHall?.native.showKeyPress(null);
 if(g?.plan.kind==='cubeLayout'){g.station.stage?.clearWorkshopPreview?.();if(g.plan.swap)g.station.controls?.cancelSwap?.();}
 if(g?.plan.kind==='frontLift'&&g.plan.parameter==='front'){
   const r=g.station;r.frontRecords?.revoke();r.frontRecordProof=null;r.opticalScreenDraw=null;frontLiftDraw=null;inspectionDirty=true;
 }
 if(g?.plan.kind==='cubeFace'&&!g.completed&&g.live!==g.seen&&g.seen&&physicalRoom===g.station&&g.station.session?.getState()===g.live)
   paintRoom(g.station,g.station.session.dispatch('angle',g.seen.angleDegrees));
 if(id!=null)keys.clear();
 screenDrag=null;
 root.classList.remove('screen-grabbing','screen-can-grab','slide-can-grab');
 if(id!=null&&root.hasPointerCapture?.(id))root.releasePointerCapture(id);
}
function screenRay(e){
 const box=root.getBoundingClientRect();
 if(!ray||!camera||!box.width||!box.height)return null;
 ray.setFromCamera({x:(e.clientX-box.left)*2/box.width-1,y:1-(e.clientY-box.top)*2/box.height},camera);
 return ray;
}
// The native microscope's direct controls use the actual presented
// viewport, not their drawn labels or a parallel session.
let microscopeObjectiveDraw=null,microscopeTraverseDraw=null;
// A real tap on the mounted brass key brings the same instrument nearer.
// In close view the valve is momentary. Only displayed simulation time
// enters the existing exact-dose lesson; no hidden dosing, overlay or refill.
let titrationValveReceipt=null,titrationPress=null,titrationSerial=0;
function valveSeated(r){
 return !!r?.stage?.valveView&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
  !roomTransit&&!path.length&&!busy()&&!document.hidden&&!$('destinations').open;
}
function valveFrame(r,view,near){
 const s=forceReadSurface(renderer),rect=root.getBoundingClientRect();
 if(!s||!valveSeated(r)||!view||near&&inspectionRoom!==r||!near&&inspectionRoom)return null;
 return {r,near,view,s,scene,rect,before:r.session.getState(),world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
}
function valveDrawGood(d){
 if(!d||!valveSeated(d.r)||d.scene!==scene||!dayDrawCommitted(renderer,scene,d.s.gl,d.s.frame)||
   !d.world.equals(d.view.matrixWorld)||!d.lens.equals(d.view.projectionMatrix))return null;
 const s=forceReadSurface(renderer);return s&&s.gl===d.s.gl&&s.layout===d.s.layout&&s.frame>d.s.frame?s:null;
}
function valveMark(d,s,state){
 if(!s||d.r.session.getState()!==state)return;
 d.state=state;d.after=s;titrationValveReceipt=d;d.r.controls.setValve?.(true,d.near);
}
function valveReceipt(e){
 const d=titrationValveReceipt,s=d&&forceReadSurface(renderer);
 if(!s||s.gl!==d.after.gl||s.layout!==d.after.layout||s.frame!==d.after.frame||
   d.scene!==scene||!valveSeated(d.r)||d.state!==d.r.session.getState()||
   (d.near?inspectionRoom!==d.r||!d.r.cockNear:!!inspectionRoom)||
   !d.world.equals(d.view.matrixWorld)||!d.lens.equals(d.view.projectionMatrix))return null;
 if(e){const el=document.elementFromPoint?.(e.clientX,e.clientY);
  if((el&&el!==root&&el!==canvas)||!d.r.stage.valveHit(d.scene,d.view,d.rect,e.clientX,e.clientY))return null;}
 return d;
}
function stopTitrationPress(){
 const p=titrationPress;titrationPress=null;if(!p)return;
 if(p.id!==null&&root.hasPointerCapture?.(p.id))try{root.releasePointerCapture(p.id);}catch(_){}
 if(p.flow&&p.r?.stage){p.r.stage.held(p.r.session.getState().solution,false,0,p.epoch);inspectionDirty=true;}
}
function nearValve(r){
 if(inspectionRoom===r&&r.cockNear)return endBenchInspection();
 if(!valveSeated(r)||inspectionRoom||opticalBenchImageOnCanvas||titrationImageOnCanvas||drag||screenDrag||
   !r.stage.valveView(root.clientWidth||root.getBoundingClientRect().width,root.clientHeight||root.getBoundingClientRect().height)||!forceReadSurface(renderer))return false;
 stopTitrationPress();keys.clear();last=null;inspectionRoom=r;r.cockNear=true;titrationValveReceipt=null;inspectionDirty=true;root.focus({preventScroll:true});return true;
}
function valveAuthority(p,d){
 const surface=d?.after??d?.s;
 return !!(surface&&d.r===p.r&&d.scene===p.scene&&surface.gl===p.gl&&surface.layout===p.layout&&p.world.equals(d.world)&&p.lens.equals(d.lens));
}
// Keep the original valve excursion limits, including intermediate samples
// hidden inside a pointermove (or the final tap). The keyboard has no packet.
function titrationPointerPacket(e,id,type,previous,x,y,limit,phase){
 let path;try{path=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 const packet={pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,
   button:e.button,buttons:e.buttons,altKey:e.altKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,
   clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp,getCoalescedEvents:()=>path};
 if(!lensRailPacket(packet,id,type,previous,phase)||!Number.isFinite(x)||!Number.isFinite(y))return false;
 const within=p=>Math.hypot(p.clientX-x,p.clientY-y)<=limit;
 return within(e)&&path.every(within);
}
function holdValve(d,e){
 if(!d||titrationPress||d.near&&d.state.solution.addedVolumeExact==='60')return false;
 const id=e?e.pointerId:null;if(e){
  if(!titrationPointerPacket(e,id,e.pointerType,e.timeStamp,e.clientX,e.clientY,d.near?38:5,'down'))return false;
  try{root.setPointerCapture(id);if(root.hasPointerCapture?.(id)!==true)return false;}catch(_){return false;}
 }
 const p=titrationPress={r:d.r,flow:d.near,id,type:e?.pointerType,at:e?.timeStamp??0,x:e?.clientX,y:e?.clientY,
  start:d.state.solution.addedVolumeExact,owned:d.state,epoch:++titrationSerial,total:0,stamp:null,
  scene:d.scene,gl:d.after.gl,layout:d.after.layout,world:d.world.clone(),lens:d.lens.clone()};
 keys.clear();root.focus({preventScroll:true});return true;
}
function finishValve(e,type){
 const p=titrationPress;if(!p||p.id===null||p.id!==e.pointerId)return false;
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.at||type==='lostpointercapture'&&root.hasPointerCapture?.(p.id))return true;
 const d=!p.flow&&type==='pointerup'&&root.hasPointerCapture?.(p.id)&&
  titrationPointerPacket(e,p.id,p.type,p.at,p.x,p.y,5,'up')&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5?valveReceipt(e):null;
 const enter=valveAuthority(p,d);
 stopTitrationPress();if(enter)nearValve(p.r);return true;
}
function drawTitrationValve(r,t){
 const box=root.getBoundingClientRect(),eye=r.stage.valveView(box.width,box.height),d=valveFrame(r,eye,true);
 if(!d){stopTitrationPress();titrationValveReceipt=null;return false;}let p=titrationPress;
 if(p&&(!p.flow||!valveAuthority(p,d)||p.owned!==r.session.getState()||p.id!==null&&root.hasPointerCapture?.(p.id)!==true)){stopTitrationPress();p=null;}
 let q=d.before.solution,total=p?.total||0;
 if(p&&p.stamp!==null){
  const step=t-p.stamp;
  // Never repay a hidden, stalled or backward time interval.
  if(!Number.isFinite(step)||step<0||step>250){stopTitrationPress();p=null;}
  else{total+=step;q=r.session.heldDose(p.start,Math.round(total*1000))||q;}
 }
 if(!r.stage.held(q,!!p,total,p?.epoch??0))return false;
 try{renderer.render(scene,eye);}
 catch(_){r.stage.held(d.before.solution,false,0,0);stopTitrationPress();return false;}
 const s=valveDrawGood(d);
 if(!s||d.before!==r.session.getState()||titrationPress!==p){r.stage.held(r.session.getState().solution,false,0,0);stopTitrationPress();return false;}
 let state=d.before;
 if(p&&q.addedVolumeExact!==state.solution.addedVolumeExact){
  state=r.session.dispatch('dose',q.addedVolumeExact);r.controls.update(state);
 }
 if(p){p.owned=state;p.stamp=t;p.total=total;if(q.addedVolumeExact==='60')stopTitrationPress();}
 valveMark(d,s,state);titrationImageOnCanvas=true;inspectionDirty=false;return true;
}

function flowerPresented(r,display=renderer,world=scene,eye=camera){
 if(r?.stationId!=='biology-brassica'||r!==physicalRoom||!r.stage||!r.session||!closeToBench()||r.controls?.element.hidden!==false||
    roomTransit||path.length||inspectionRoom||busy()||document.hidden||$('destinations').open||
    display!==renderer||world!==scene||eye!==camera||!r.stage.root.visible||
    (typeof display?.getRenderTarget==='function'&&display.getRenderTarget()!==null)||
    display?.getScissorTest?.()===true)return null;
 const box=microscopeObjectiveRect(),gl=box&&dayCanvasWitness(display);
 return gl?{renderer:display,scene:world,camera:eye,gl,key:box.key,box:box.v}:null;
}
// A petal is selected only by the original sub-four-pixel tap, even when
// the delivered outer mouse/touch point returned from an intermediate drag.
function flowerPetalTravel(e,id,type,previous,x,y,phase){
 let path;try{path=e.getCoalescedEvents?.()??[];}catch(_){return null;}
 const packet={pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,
   button:e.button,buttons:e.buttons,altKey:e.altKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,
   clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp,getCoalescedEvents:()=>path};
 if(!lensRailPacket(packet,id,type,previous,phase)||!Number.isFinite(x)||!Number.isFinite(y))return null;
 let maximum=Math.hypot(e.clientX-x,e.clientY-y);
 for(const p of path)maximum=Math.max(maximum,Math.hypot(p.clientX-x,p.clientY-y));
 return maximum;
}
function flowerPetalPick(r,e,prior){
 const shown=flowerPresented(r);if(!shown||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const b=shown.box;
 if(e.clientX<b.left||e.clientX>=b.left+b.width||e.clientY<b.top||e.clientY>=b.top+b.height)return null;
 // Pointer capture still delivers an up from beneath an opened native dock.
 // The actual front hit layer, not a retargeted event, must remain the scene.
 const hitLayer=document.elementFromPoint?.(e.clientX,e.clientY);
 if(!hitLayer||!root.contains(hitLayer))return null;
 return r.stage.touch(screenRay(e),e,shown,prior);
}
// Let a teacher operate the original moving S1 metal/grip in the room.
 // The ceramic base, sockets and worktop are solid but are not switches.
function circuitBoardHit(e){
 if(!circuitSeated()||circuitInspect||!scene||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const whole=physicsCircuit.root,box=root.getBoundingClientRect(),px=e.clientX,py=e.clientY;
 if(!whole?.visible||px<box.left||py<box.top||px>=box.left+box.width||py>=box.top+box.height)return null;
 const top=document.elementFromPoint?.(px,py);
 if(top&&!root.contains(top))return null;
 const cast=screenRay(e);if(!cast)return null;
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
  return o.isMesh&&worldVisible(o)&&m?.visible&&m.depthTest&&m.depthWrite&&m.colorWrite&&!m.transparent;
 };
 const hit=cast.intersectObject(whole,true).find(solid);
 if(!hit)return null;
 const far=cast.far;
 try{cast.far=Math.min(far,hit.distance+.000001);
  const near=cast.intersectObject(scene,true).find(solid);
  if(!near||near.object!==hit.object)return null;
  return {actuator:near.object.userData.knifeActuator===true&&near.object.userData.circuitTarget?.id==='S1'};
 }finally{cast.far=far;}
}
function circuitPresentedKnife(){
 const d=circuitKnifeDraw;if(!d||!circuitSeated()||circuitInspect||!physicsCircuit.state())return null;
 const s=sensorSurface(renderer);
 return s&&s.gl===d.gl&&s.frame===d.seq&&s.layout===d.layout&&scene===d.scene&&camera===d.eye&&
  camera.matrixWorld.equals(d.world)&&camera.projectionMatrix.equals(d.proj)?d:null;
}
function claimCircuitSurface(e){
 const hit=circuitBoardHit(e);
 if(!hit)return false;
 e.preventDefault();
 if(e.buttons!==1||!Number.isFinite(e.timeStamp))return true;
 const draw=hit.actuator?circuitPresentedKnife():null;
 try{root.setPointerCapture(e.pointerId);}catch(_){return true;}
 screenDrag={id:e.pointerId,x:e.clientX,y:e.clientY,station:physicalRoom,
  plan:{kind:'circuitKnife',draw,type:e.pointerType,at:e.timeStamp},pointerTime:e.timeStamp};
 keys.clear();root.focus({preventScroll:true});return true;
}
// Current-visit ocular observations use the actual two displays. This is
// the original simulated slide, not a new measurement or a second model.
function microscopeVisitJournal(r,ctl,shot,sample,specimen,label,observed,measured){
 const main=shot.parentElement,menu=element('div'),panel=element('section'),list=element('div'),title=element('strong'),clearNav=element('div'),status=element('output');
 menu.id='micro-ocular-journal-menu';menu.hidden=true;menu.setAttribute('aria-label','目镜观察记录');
 panel.id='micro-ocular-journal';panel.hidden=true;panel.setAttribute('aria-label','本次参观目镜对照');
 list.className='micro-ocular-journal-list';clearNav.className='micro-ocular-journal-clear';status.setAttribute('role','status');status.className='micro-ocular-journal-status';
 function button(parent,id,text,fn){const b=element('button',text);b.type='button';b.id=id;b.addEventListener('click',()=>{if(!b.disabled)fn();});parent.append(b);return b;}
 let rows=Object.freeze([]),paint=null,lease=null,pending=null,pageActive=true,historyOpen=false,armed=false,notice='';
 const limit=6,save=button(menu,'micro-ocular-record','记一次',record),history=button(menu,'micro-ocular-history','对照0',toggleHistory);
 const close=button(clearNav,'micro-ocular-history-close','返回',closeHistory),arm=button(clearNav,'micro-ocular-clear','清空记录',()=>{if(historyOpen&&seated()&&rows.length){armed=true;refresh();}}),
   confirm=button(clearNav,'micro-ocular-clear-confirm','确认清空',clear),cancel=button(clearNav,'micro-ocular-clear-cancel','取消',()=>{armed=false;refresh();});
 history.setAttribute('aria-controls',panel.id);panel.append(title,clearNav,list,status);main.append(menu,panel);
 // The original fixed reference bar is a DOM overlay, never baked into the
 // specimen image or copied into the original 140px observation thumbnail.
 const scaleBar=element('div'),scaleLine=element('i'),scaleLabel=element('b');
 scaleBar.id='micro-ocular-scale';scaleBar.className='micro-ocular-scale';scaleBar.hidden=true;scaleBar.setAttribute('role','img');
 scaleLine.setAttribute('aria-hidden','true');scaleLabel.setAttribute('aria-hidden','true');scaleBar.append(scaleLine,scaleLabel);shot.append(scaleBar);
 let scaleShown=null,reticle=null;
 function seated(){return pageActive&&!document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&
   microscopeObjectiveScope(r)&&!shot.hidden&&shot.isConnected!==false;}
 function scope(){return seated()&&!historyOpen&&!drag&&!screenDrag&&!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k));}
 function surface(){
   const b=sample.getBoundingClientRect(),v=root.getBoundingClientRect(),w=sample.width,h=sample.height;
   if(sample.isConnected===false||![b.left,b.top,b.width,b.height,v.left,v.top,v.width,v.height,w,h].every(Number.isFinite)||
      b.width<=1||b.height<=1||w<=1||h<=1||b.left<v.left-1||b.top<v.top-1||b.right>v.right+1||b.bottom>v.bottom+1)return null;
   const ctx=sample.getContext('2d');
   return ctx&&!ctx.isContextLost?.()?{ctx,owner:ctx.canvas??ctx,w,h,key:[b.left,b.top,b.width,b.height,w,h].join('/')}:null;
 }
 function matches(p,s){return !!(p&&s&&p.owner===s.owner&&p.key===s.key);}
 function hideScale(){
   scaleShown=null;scaleBar.hidden=true;scaleBar.removeAttribute('data-scale-frame');
   scaleBar.removeAttribute('data-scale-um');scaleBar.removeAttribute('aria-label');
 }
 function invalidate(retireScale=true){lease=null;pending=null;reticle?.retire(retireScale);if(retireScale)hideScale();}
 function scaleGeometry(s){
   if(!s||s.w<=1||s.h<=1)return null;
   const b=sample.getBoundingClientRect(),f=shot.getBoundingClientRect(),css=getComputedStyle(sample);
   const px=x=>typeof x==='string'&&/^(?:\d+(?:\.\d+)?|\.\d+)px$/.test(x)?Number.parseFloat(x):NaN;
   const [w,h,bl,br,bt,bb,pl,pr,pt,pb]=[css.width,css.height,css.borderLeftWidth,css.borderRightWidth,css.borderTopWidth,css.borderBottomWidth,
     css.paddingLeft,css.paddingRight,css.paddingTop,css.paddingBottom].map(px);
   if(![w,h,bl,br,bt,bb,pl,pr,pt,pb,b.width,b.height,f.left,f.top].every(Number.isFinite))return null;
   const bx=bl+br+pl+pr,by=bt+bb+pt+pb,border=css.boxSizing==='border-box',outerW=border?w:w+bx,outerH=border?h:h+by;
   if(!(outerW>bx&&outerH>by&&b.width>1&&b.height>1))return null;
   const rx=b.width/outerW,ry=b.height/outerH,
     sx=(outerW-bx)*rx/s.w,sy=(outerH-by)*ry/s.h,d=Math.min(s.w,s.h),
     ox=b.left+(bl+pl)*rx+Math.floor((s.w-d)/2)*sx,oy=b.top+(bt+pt)*ry+Math.floor((s.h-d)/2)*sy,
     dx=d*sx,dy=d*sy,cx=ox+dx/2,cy=oy+dy/2;
   if(![ox,oy,dx,dy,cx,cy].every(Number.isFinite)||dx<=1||dy<=1)return null;
   return {dx,dy,cx,cy,left:cx-f.left,top:cy+.20*dy-f.top,key:[s.key,ox,oy,dx,dy,f.left,f.top].join('/')};
 }
 function scaleInside(b,g){
   if(!b||![b.left,b.right,b.top,b.bottom,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return false;
   // The legacy raster maps the object's full FOV to d pixels; its round
   // pupil edge is at .49d. Keep the whole label and white stroke inside.
   return [b.left,b.right].every(x=>[b.top,b.bottom].every(y=>
     ((x-g.cx)/(.49*g.dx))**2+((y-g.cy)/(.49*g.dy))**2<=1));
 }
 function showScale(t,s){
   try{
     const q=t?.q,g=scaleGeometry(s);
     // Exact original fixed reference: 1 mm, 500 um and 100 um. Express
     // all spans in um here; original light<=8 rule still hides the bar.
     const u=q?.objective===4?1000:q?.objective===10?500:q?.objective===40?100:0;
     const length=g&&u/q.fovUm*g.dx;
     if(!t||t!==lease||!g||q.light<=8||!u||!Number.isFinite(length)||length<4){hideScale();return;}
     const text=u+' μm',key=[g.key,u,length].join('|');
     if(scaleShown?.key!==key||scaleBar.hidden){
       scaleBar.style.left=g.left+'px';scaleBar.style.top=g.top+'px';scaleLine.style.width=length+'px';
       scaleLabel.textContent=text;scaleBar.setAttribute('aria-label','模拟物方比例尺 '+text);scaleBar.hidden=false;
     }
     // Check the rendered DOM stroke, not a hoped-for width in its style.
     // This allows native subpixel layout rounding but never a clipped or
     // fabricated length. Fail closed if layout is not actually available.
     const line=scaleLine.getBoundingClientRect(),label=scaleLabel.getBoundingClientRect(),whole=scaleBar.getBoundingClientRect();
     const visible=[scaleBar,scaleLine,scaleLabel].every(o=>{const x=getComputedStyle(o);return x.display!=='none'&&x.visibility!=='hidden'&&x.visibility!=='collapse'&&Number(x.opacity)!==0;});
     if(!visible||!scaleInside(line,g)||!scaleInside(label,g)||!scaleInside(whole,g)||
        Math.abs(line.width-length)>.15||Math.abs((line.left+line.right)/2-g.cx)>.25||
        Math.abs(whole.top-(g.cy+.20*g.dy))>.25||scaleLabel.textContent!==text){hideScale();return;}
     scaleShown={key,q,geometry:g};
     scaleBar.setAttribute('data-scale-um',String(u));scaleBar.setAttribute('data-scale-frame',String(t.surface.frame));
   }catch(_){hideScale();}
 }
 function sampleInfo(state=r.session.getState()){
   const s=r.samples?.sample(state.sampleId);
   return {id:s?.id??'onion',kind:s?.kind??'virtual-onion-ocular-observation',label:s?.label??'洋葱表皮示意',
     short:s?.id==='cheek'?'口腔':s?.id==='blank'?'空片':'洋葱',name:s&&s.id!=='onion'?s.label+'的实时模拟目镜视野':specimen};
 }
 function setIdentity(s){
   if(label.textContent!==s.label)label.textContent=s.label;
   if(label.dataset.short!==s.short)label.dataset.short=s.short;
 }
 function unavailable(){
   paint=null;invalidate();shot.setAttribute('data-ocular-unavailable','true');
   const spec=sampleInfo();setIdentity(spec);
   if(measured.textContent!=='视野暂不可用')measured.textContent='视野暂不可用';
   const name=spec.name+'。视野暂不可用。';if(sample.getAttribute('aria-label')!==name)sample.setAttribute('aria-label',name);
   if(observed.textContent)observed.textContent='';observed.hidden=true;
 }
 function caption(state){
   const spec=sampleInfo(state),q=state.solution,field=(q.fovUm/1000).toFixed(2)+' mm',off=state.lightStatus==='off'?'照明已关闭':'';
   const reading=off||q.magnification+'× · '+field;
   const name=spec.name+'。'+(off?off+'。':'')+'总放大 '+q.magnification+' 倍；视野直径 '+field+'。';
   const mood=off?'':({blur:'未调清',sharp:'清晰',dim:'偏暗',glare:'偏亮',blank:'无细胞'}[state.observation]||'');
   return {reading,name,mood,spec};
 }
 function shownText(c){return c&&measured.textContent===c.reading&&sample.getAttribute('aria-label')===c.name&&
   observed.textContent===c.mood&&observed.hidden===!c.mood&&label.textContent===c.spec.label&&label.dataset.short===c.spec.short;}
 function draw(){
   paint=null;invalidate();
   if(shot.hidden){refresh();return;}
   try{
     const state=r.session.getState(),q=state.solution,before=surface();
     if(!before||r.stage.view().state!==q||r.samples&&!r.stage.sampleMounted?.(state.sampleId)||r.stage.drawOcular(sample)!==true)throw Error('unshown ocular');
     const after=surface();
     if(!matches(before,after)||r.session.getState().solution!==q||r.stage.view().state!==q)throw Error('changed ocular');
     const image=after.ctx.getImageData(0,0,after.w,after.h);
     if(!image||image.width!==after.w||image.height!==after.h||image.data.length!==after.w*after.h*4||after.ctx.isContextLost?.())throw Error('unshown pixels');
     const text=caption(state);setIdentity(text.spec);
     if(measured.textContent!==text.reading)measured.textContent=text.reading;
     if(sample.getAttribute('aria-label')!==text.name)sample.setAttribute('aria-label',text.name);
     if(observed.textContent!==text.mood)observed.textContent=text.mood;
     observed.hidden=!text.mood;shot.removeAttribute('data-ocular-unavailable');
     paint={q,observation:state.observation,lightStatus:state.lightStatus,owner:after.owner,key:after.key,w:after.w,h:after.h,pixels:image.data,text};
   }catch(_){unavailable();}
   refresh();
 }
 const instrument=r.stage.root;
 // Keep the original microscope geometry, materials and callbacks. An
 // ordinary room draw is not a microscope draw unless its actual opaque
 // support, turret and movable sample stage have all submitted a mesh.
 for(const [name,bit] of [['microscope-body',1],['nosepiece',2],['focus-stage',4]]){
   instrument.getObjectByName(name)?.traverse(o=>{
     if(!o.isMesh||!o.geometry?.attributes?.position?.count||Array.isArray(o.material)||o.material?.transparent||!o.material?.depthWrite||!o.material?.colorWrite)return;
     const original=o.onAfterRender;
     o.onAfterRender=function(display,world,eye,...args){
       original?.call(this,display,world,eye,...args);
       const t=pending;
       if(t&&t.display===display&&t.scene===world&&t.camera===eye&&worldVisible(o)&&o.material?.visible!==false&&o.material?.depthWrite&&o.material?.colorWrite&&!o.material?.transparent)t.mask|=bit;
     };
   });
 }
 function mounted(){return instrument.parent===r.anchor&&scene?.getObjectById(instrument.id)===instrument&&worldVisible(instrument);}
 function visiblePupil(){
   const a=getComputedStyle(sample),b=getComputedStyle(shot);
   return [a,b].every(x=>x.display!=='none'&&x.visibility!=='hidden'&&x.visibility!=='collapse'&&Number(x.opacity)!==0);
 }
 function pose(){
   const v=r.stage.view(),objects=[instrument,v.nose,v.focus,v.carriage,v.ocular,v.illumination];
   return objects.map(o=>{o.updateWorldMatrix(true,false);return o.matrixWorld.clone();});
 }
 function samePose(p){const now=pose();return now.every((m,i)=>m.equals(p[i]));}
 function paintGood(s,q){return matches(paint,s)&&paint.q===q&&shownText(paint.text)&&visiblePupil()&&
   r.stage.view().state===q&&(!r.samples||r.stage.sampleMounted?.(r.session.getState().sampleId)&&paint.text.spec.id===r.session.getState().sampleId)&&shot.getAttribute('data-ocular-unavailable')!== 'true';}
 function prepare(display,world,eye){
   invalidate(false);
   if(!scope()||!mounted()){hideScale();refresh();return null;}
   let s;try{s=surface();}catch(_){}
   const q=r.session.getState().solution;
   if(!paintGood(s,q)){draw();try{s=surface();}catch(_){s=null;}}
   const f=forceReadSurface(display);
   if(!scope()||!paintGood(s,q)||!mounted()||!f||display!==renderer||world!==scene||eye!==camera){hideScale();refresh();return null;}
   return pending={display,scene:world,camera:eye,q,paint,surface:f,box:microscopeObjectiveRect()?.key,mask:0};
 }
 function present(t){
   if(!t||pending!==t){invalidate();refresh();return;}
   pending=null;
   const f=forceReadSurface(t.display);let s;try{s=surface();}catch(_){}
   if(t.mask===7&&t.box&&f&&f.gl===t.surface.gl&&f.layout===t.surface.layout&&f.frame>t.surface.frame&&
      dayDrawCommitted(t.display,t.scene,t.surface.gl,t.surface.frame)&&t.camera===camera&&t.paint===paint&&
      scope()&&mounted()&&paintGood(s,t.q)&&r.session.getState().solution===t.q)
      lease={...t,surface:f,world:camera.matrixWorld.clone(),projection:camera.projectionMatrix.clone(),pose:pose()};
   if(lease){
     const vertical=reticle?.present(lease,s,scaleGeometry(s))===true;
     if(vertical)hideScale();else showScale(lease,s);
   }else{reticle?.retire();hideScale();}
   refresh();
 }
 function current(){
   if(!lease||!scope())return null;
   const t=lease,f=forceReadSurface(renderer);let s;try{s=surface();}catch(_){}
   return t&&f&&t.display===renderer&&t.scene===scene&&t.camera===camera&&f.gl===t.surface.gl&&f.layout===t.surface.layout&&
    f.frame===t.surface.frame&&microscopeObjectiveRect()?.key===t.box&&t.world.equals(camera.matrixWorld)&&t.projection.equals(camera.projectionMatrix)&&
    scope()&&mounted()&&t.paint===paint&&paintGood(s,t.q)&&t.q===r.session.getState().solution&&samePose(t.pose)?{t,s}:null;
 }
 function record(){
   if(rows.length>=limit){notice='已满6张，明确清空后再记。';refresh();return false;}
   const a=current();
   if(!a){notice='等待当前目镜与仪器画面显示后再记录。';refresh();return false;}
   try{
     const {t,s}=a,live=s.ctx.getImageData(0,0,s.w,s.h),measure=reticle?.open?reticle.snapshot(t,scaleGeometry(s)):{ready:true,reticle:null};
     if(!measure.ready){notice='等待当前刻线显示后再记录。';refresh();return false;}
     if(live.data.length!==paint.pixels.length||live.data.some((v,i)=>v!==paint.pixels[i])){unavailable();throw Error('ocular changed');}
     const preview=element('canvas');preview.width=preview.height=140;preview.setAttribute('aria-label','记录时模拟目镜图像');
     const pc=preview.getContext('2d');if(!pc||pc.isContextLost?.())throw Error('preview unavailable');
     pc.drawImage(sample,0,0,140,140);
     const pixels=pc.getImageData(0,0,140,140);
     if(pixels.data.length!==140*140*4||pc.isContextLost?.()||current()?.t!==t)throw Error('record not current');
     if(reticle?.open){const same=reticle.snapshot(t,scaleGeometry(surface()));if(!same.ready||same.reticle!==measure.reticle)throw Error('reticle not current');}
     const q=t.q,p=t.paint,row=Object.freeze({sequence:rows.length+1,kind:p.text.spec.kind,measured:false,q,...(p.text.spec.id==='onion'?{}:{sampleId:p.text.spec.id}),
       observation:p.observation,lightStatus:p.lightStatus,hostFrame:t.surface.frame,
       sourceWidth:p.w,sourceHeight:p.h,thumbnailWidth:140,thumbnailHeight:140,...(measure.reticle?{reticle:measure.reticle}:{})});
     const figure=element('figure'),cap=element('figcaption'),signed=n=>(n>0?'+':'')+n+' μm';
     cap.append(element('strong','第 '+row.sequence+' 张 · '+p.text.spec.short+' · '+q.magnification+'× · '+(q.fovUm/1000).toFixed(2)+' mm'),
      element('span',p.lightStatus==='off'?'照明已关闭':p.text.mood),
      element('span','左右 '+signed(q.x)+' · 前后 '+signed(q.y)),element('span','调焦 '+signed(q.z)+' · 照明 '+q.light+'%'));
     figure.append(preview,cap);if(row.reticle)reticle?.appendRecord(figure,cap,preview,row.reticle);list.append(figure);rows=Object.freeze([...rows,row]);
     notice='已记第 '+row.sequence+' 张模拟视野'+(rows.length===limit?' · 已满6张':'');refresh();return true;
   }catch(_){notice='当前目镜无法记录，请等有效画面恢复。';invalidate();refresh();return false;}
 }
 function closeHistory(toWalk=false){const focus=panel.contains(document.activeElement);historyOpen=false;armed=false;panel.hidden=true;invalidate();refresh();if(toWalk)root.focus({preventScroll:true});else if(focus){if(!menu.hidden)history.focus({preventScroll:true});else root.focus({preventScroll:true});}}
 function toggleHistory(){if(historyOpen){closeHistory();return;}if(!seated())return;historyOpen=true;armed=false;invalidate();refresh();close.focus({preventScroll:true});}
 function clear(){if(!historyOpen||!armed||!seated()||!rows.length)return;rows=Object.freeze([]);reticle?.clearRecords();list.replaceChildren();armed=false;notice='已明确清空本次参观的对照记录。';refresh();close.focus({preventScroll:true});}
 function refresh(){
   const visible=seated();menu.hidden=!visible;
   if(!visible){historyOpen=false;armed=false;}
   panel.hidden=!historyOpen;history.setAttribute('aria-expanded',String(historyOpen));reticle?.setVisible(visible&&!historyOpen);if(historyOpen)reticle?.refreshRecords();
   const set=(o,v)=>{if(o.textContent!==v)o.textContent=v;};
   set(history,'对照'+rows.length);history.setAttribute('aria-label','查看对照 '+rows.length+'/'+limit+' 张');
   const live=current(),ready=live&&(!reticle?.open||reticle.snapshot(live.t,scaleGeometry(live.s)).ready);
   save.disabled=rows.length>=limit||!ready;set(save,rows.length>=limit?'已满':'记一次');
   set(title,'模拟标本视野 '+rows.length+'/'+limit+' 张'+(rows.length>=limit?'（已满）':''));
   arm.hidden=armed;arm.disabled=!rows.length||!historyOpen;confirm.hidden=!armed;confirm.disabled=!armed||!historyOpen;cancel.hidden=!armed;cancel.disabled=!armed;
   set(confirm,'确认清空 '+rows.length+' 张');set(status,notice);
 }
 function park(){invalidate();paint=null;historyOpen=false;armed=false;refresh();}
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&historyOpen){e.preventDefault();e.stopPropagation();closeHistory(true);}});
 addEventListener('pagehide',()=>{pageActive=false;park();});
 addEventListener('pageshow',()=>{pageActive=true;park();});
 document.addEventListener('visibilitychange',park);addEventListener('blur',park);addEventListener('resize',park);
 sample.addEventListener('contextlost',()=>{unavailable();refresh();});
 sample.addEventListener('contextrestored',()=>{invalidate();paint=null;refresh();});
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
   const shown=scaleShown?.geometry??reticle?.geometry;if(!shown)return;
   try{const g=scaleGeometry(surface());if(g&&g.key===shown.key)return;}catch(_){}
   invalidate();paint=null;refresh();
 }).observe(sample);
 // Assigning a canvas backing size, even to its existing value, retires
 // the previous pixels without a CSS resize; wait for a new real paint.
 if(typeof MutationObserver==='function')new MutationObserver(()=>{invalidate();paint=null;refresh();}).observe(sample,{attributes:true,attributeFilter:['width','height']});
 canvas.addEventListener('webglcontextlost',()=>{invalidate();refresh();});
 function blocks(e){const top=document.elementFromPoint?.(e.clientX,e.clientY);return !!top&&[menu,panel].some(o=>!o.hidden&&(o===top||o.contains(top)))||reticle?.blocks(e)===true;}
 reticle=window.ScienceMicroscopeReticle?.install({ctl,shot,sample,main,root,change:refresh})??null;
 refresh();
 return {draw,prepare,present,park,blocks,rows:()=>rows};
}

function microscopeObjectiveScope(r){
 return r?.labName==='植物细胞显微镜'&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
   typeof r.stage?.pickObjective==='function'&&r.stage.root.visible&&!roomTransit&&!path.length&&
   !inspectionRoom&&!microscopeInspection?.blocks()&&!busy()&&!document.hidden&&!$('destinations').open;
}
function microscopeObjectiveRect(){
 const v=root.getBoundingClientRect(),w=window.visualViewport;
 if(![v.left,v.top,v.width,v.height,canvas.width,canvas.height].every(Number.isFinite)||
   !(v.width>0&&v.height>0&&canvas.width>0&&canvas.height>0)||
   (w&&(w.scale!==1||w.offsetLeft||w.offsetTop||w.width+1<v.width||w.height+1<v.height)))return null;
 return {v,key:[v.left,v.top,v.width,v.height,canvas.width,canvas.height].join('/')};
}
function microscopePresentedInput(r,e,expected){
 const draw=microscopeObjectiveDraw;
 if(!draw||draw.r!==r||!microscopeObjectiveScope(r))return null;
 const rect=microscopeObjectiveRect();
 if(rect?.key!==draw.box||draw.gl!==dayCanvasWitness(renderer)||
   draw.scene!==scene||draw.camera!==camera||!camera.matrixWorld.equals(draw.world)||!camera.projectionMatrix.equals(draw.lens)||
   !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const {left,top,width,height}=rect.v;
 if(e.clientX<left||e.clientX>=left+width||e.clientY<top||e.clientY>=top+height||
   expected&&expected!==draw)return null;
 // The actual ocular cutout deliberately ignores DOM pointer events.
 // Its visible area must not route through to obscured instruments.
 const ocular=$('ocular-view'),cover=ocular&&!ocular.hidden?ocular.getBoundingClientRect():null;
 if(cover?.width>0&&cover?.height>0&&e.clientX>=cover.left&&e.clientX<cover.right&&
    e.clientY>=cover.top&&e.clientY<cover.bottom)return null;
 if(r.ocularJournal?.blocks(e))return null;
 return draw;
}
function microscopeSampleScope(r){
 return !!(r?.sampleWitness&&microscopeObjectiveScope(r)&&!microscopeNear?.owns(r)&&
   document.hasFocus?.()!==false&&document.visibilityState!=='hidden'&&!drag&&
   (!screenDrag||screenDrag.station===r&&screenDrag.plan.kind==='microscopeSample')&&
   !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
   $('micro-ocular-journal')?.hidden!==false);
}
function stopMicroscopeSample(){
 if(screenDrag?.plan.kind==='microscopeSample')clearScreenDrag();
 roomMap.get('biology')?.sampleWitness?.retire();
}
function microscopeSamplePick(r,e,expected){
 if(!microscopeSampleScope(r)||!microscopeTraverseCanvas(e))return null;
 const draw=microscopePresentedInput(r,e,expected);
 if(!draw||draw.solution!==r.session.getState().solution)return null;
 const s=forceReadSurface(renderer),cast=s&&screenRay(e),pick=cast&&r.sampleWitness.pick(cast,camera,s);
 return pick?{pick,draw,surface:s}:null;
}
// A real prepared slide can be held only by the original low-power
// sample gesture, with the original camera, scene and current specimen.
// Its physical path and true destination are owned by the same stock
// witness; no synthetic receiving plane authorizes a science operation.
function microscopeSampleHeldContext(g){
 const r=g?.station,p=g?.plan,a=p?.draw,rect=microscopeObjectiveRect(),s=forceReadSurface(renderer);
 if(!r||p.kind!=='microscopeSample'||p.pick.q.objective!==4||!microscopeSampleScope(r)||
    !root.hasPointerCapture?.(g.id)||!s||!rect||rect.key!==a?.box||s.gl!==a?.gl||
    a.scene!==scene||a.camera!==camera||!a.world.equals(camera.matrixWorld)||!a.lens.equals(camera.projectionMatrix)||
    r.session.getState().solution!==p.pick.q||r.session.getState().sampleId!==p.pick.from||r.stage.view().state!==p.pick.q)return null;
 const allowed=(x,y)=>{const e={clientX:x,clientY:y};return microscopeTraverseCanvas(e)&&!!microscopePresentedInput(r,e,a);};
 return {r,p,s,rect:rect.v,allowed};
}
function drawMicroscopeSampleHeld(g){
 const h=microscopeSampleHeldContext(g);if(!h){clearScreenDrag();return false;}
 const witness=h.r.sampleWitness,token=witness.prepare(camera,h.s,h.p.pick.q,h.p.pick.from);
 if(!token){clearScreenDrag();return false;}
 try{renderer.render(scene,camera);}catch(_){witness.retire();clearScreenDrag();return false;}
 const drawn=forceReadSurface(renderer);
 if(screenDrag!==g||!dayDrawCommitted(renderer,scene,h.s.gl,h.s.frame)||!witness.present(token,drawn)||
    !(g.carry?witness.validCarry(g.carry,camera,drawn,h.rect,h.allowed):witness.validHold(h.p.pick,camera,drawn))){
   witness.retire();clearScreenDrag();return false;
 }
 return true;
}
function moveMicroscopeSampleHeld(g,e,previous){
 const h=microscopeSampleHeldContext(g);
 if(!h){clearScreenDrag();return false;}
 if(!g.carry){
   if(!h.r.sampleWitness.validHold(h.p.pick,camera,h.s)){clearScreenDrag();return false;}
   g.carry=h.r.sampleWitness.beginCarry?.(h.p.pick,camera,h.s,h.rect);
   if(!g.carry){clearScreenDrag();return false;}
 }else if(!h.r.sampleWitness.validCarry(g.carry,camera,h.s,h.rect,h.allowed)){clearScreenDrag();return false;}
 let points;try{points=e.getCoalescedEvents?.()??[];}catch(_){clearScreenDrag();return false;}
 if(!Array.isArray(points)||flowerPetalTravel(e,g.id,g.pointerType,previous,g.x,g.y,'move')===null){clearScreenDrag();return false;}
 // Captured movement may cross native HUD without acting on it. This
 // is not a new pick or release; those still require the real clear canvas
 // and an actual submitted physical target. The held glass's own visible
 // surface proof also continues to exclude every HUD occlusion.
 for(const sample of [...points,e]){
   const {clientX:x,clientY:y}=sample,b=h.rect;
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<b.left||x>=b.left+b.width||y<b.top||y>=b.top+b.height||!g.carry.move(x,y)){
     clearScreenDrag();return false;
   }
 }
 return drawMicroscopeSampleHeld(g);
}
function completeMicroscopeSampleHeld(g,e,travel){
 const h=microscopeSampleHeldContext(g);
 if(!h||travel===null||!g.carry.moved||!h.allowed(e.clientX,e.clientY)){clearScreenDrag();return;}
 const witness=h.r.sampleWitness,ray=screenRay(e);
 if(!witness.dropAt(g.carry,ray,camera,h.s,h.rect,h.allowed)||!g.carry.finish()||!drawMicroscopeSampleHeld(g)){
   if(screenDrag===g)clearScreenDrag();return;
 }
 const final=microscopeSampleHeldContext(g),fresh=screenRay(e);
 if(!final||!g.carry.atHover||!witness.dropAt(g.carry,fresh,camera,final.s,final.rect,final.allowed)){
   clearScreenDrag();return;
 }
 const r=h.r,id=g.carry.id,before=r.session.getState();
 clearScreenDrag(); // restore the original unmounted glass to its own slot
 // Commit the established low-power prepared-slide exchange, only after
 // both the carried glass and the genuine occupied holder were presented.
 if(r.session.getState()!==before||before.objective!==4)return;
 const next=r.session.dispatch('specimen',id);
 if(next!==before){if(next.sampleId!==before.sampleId){stopMicroscopeTraverse();microscopeObjectiveDraw=null;}paintRoom(r,next);}
}
function microscopeObjectivePick(r,e,expected){
 const draw=microscopePresentedInput(r,e,expected);
 if(!draw||draw.solution!==r.session.getState().solution)return null;
 const cast=screenRay(e),power=cast&&r.stage.pickObjective(cast,scene);
 return [4,10,40].includes(power)?{power,draw}:null;
}
function microscopeLightPlan(r,e){
 if(typeof r?.stage?.planIllumination!=='function'||!Number.isFinite(e.timeStamp)||
    (e.type==='pointerdown'&&e.buttons!==1))return null;
 const draw=microscopePresentedInput(r,e);
 if(!draw||draw.solution!==r.session.getState().solution)return null;
 const cast=screenRay(e),plan=cast&&r.stage.planIllumination(cast,scene);
 return plan?.origin===draw.solution.light?{...plan,kind:'microscopeLight',draw,at:e.timeStamp,type:e.pointerType}:null;
}
function microscopeFocusPlan(r,e){
 if(typeof r?.stage?.planFocus!=='function'||!Number.isFinite(e.timeStamp)||
    (e.type==='pointerdown'&&e.buttons!==1))return null;
 const draw=microscopePresentedInput(r,e);
 if(!draw||draw.solution!==r.session.getState().solution)return null;
 const cast=screenRay(e),plan=cast&&r.stage.planFocus(cast,scene);
 return plan?.origin===draw.solution.z?{...plan,kind:'microscopeFocus',draw,at:e.timeStamp,type:e.pointerType}:null;
}
function microscopeTraverseCanvas(e){
 if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;
 const top=document.elementFromPoint?.(e.clientX,e.clientY);
 return top===canvas||top===root;
}
function stopMicroscopeTraverse(){
 stopMicroscopeSample();
 if(screenDrag?.plan.kind==='microscopeTraverse')clearScreenDrag();
 microscopeTraverseDraw?.r.stage?.retireTraverse?.();microscopeTraverseDraw=null;
}
function microscopeTraverseScope(r){
 return (!microscopeNear?.owns(r)||microscopeNear.pageActive)&&microscopeObjectiveScope(r)&&document.hasFocus?.()!==false&&document.visibilityState!=='hidden'&&
   root.isConnected!==false&&canvas.isConnected!==false&&lensRecordCanvasVisible()&&inRoom()&&
   r.anchor&&scene?.getObjectById(r.anchor.id)===r.anchor&&scene?.getObjectById(r.stage.root.id)===r.stage.root&&worldVisible(r.anchor)&&worldVisible(r.stage.root)&&
   (!screenDrag||screenDrag.plan.kind==='microscopeTraverse'&&screenDrag.station===r)&&
   !drag&&typeof r.stage?.prepareTraverse==='function';
}
function prepareMicroscopeTraverse(r,display,origin,view){
 microscopeTraverseDraw=null;r?.stage?.retireTraverse?.();
 if(!microscopeTraverseScope(r)||display!==renderer||origin!==scene||view!==camera)return null;
 const rect=microscopeObjectiveRect(),surface=rect&&forceReadSurface(display);
 if(!surface)return null;
 const q=r.session.getState().solution;
 if(q!==r.stage.view().state)return null;
 const token=r.stage.prepareTraverse(display,origin,view,surface);
 return token?{r,stage:r.stage,display,origin,view,rect,surface,q,token}:null;
}
function presentMicroscopeTraverse(p){
 if(!p||p.display!==renderer||p.origin!==scene||p.stage!==p.r.stage||!microscopeTraverseScope(p.r)||p.q!==p.r.session.getState().solution||
   p.q!==p.r.stage.view().state||p.rect.key!==microscopeObjectiveRect()?.key){
   p?.r.stage?.retireTraverse?.();microscopeTraverseDraw=null;return null;
 }
 const shown=forceReadSurface(p.display),proof=p.r.stage.presentTraverse(p.token,shown);
 return microscopeTraverseDraw=proof?{...p,surface:shown,proof}:null;
}
function microscopeTraverseReceipt(r,mesh){
 const p=microscopeTraverseDraw,now=p&&forceReadSurface(renderer),rect=microscopeObjectiveRect();
 if(!p||p.r!==r||p.stage!==r.stage||p.display!==renderer||p.origin!==scene||!microscopeTraverseScope(r)||!now||now.frame!==p.surface.frame||now.gl!==p.surface.gl||
    now.layout!==p.surface.layout||rect?.key!==p.rect.key||p.q!==r.session.getState().solution||
    p.q!==r.stage.view().state||p.view!==camera||!r.stage.validTraverse(p.proof,mesh))return null;
 return p;
}
function microscopeTraversePlan(r,e){
 if(!Number.isFinite(e.timeStamp)||(e.type==='pointerdown'&&e.buttons!==1)||!microscopeTraverseCanvas(e)||
   !microscopePresentedInput(r,e))return null;
 const p=microscopeTraverseReceipt(r),cast=p&&screenRay(e);
 if(!cast)return null;
 const plan=r.stage.planTraverse(cast,scene,camera,p.rect.v,e,p.proof);
 return plan&&['x','y'].includes(plan.axis)&&plan.origin===p.q[plan.axis]?
   {...plan,kind:'microscopeTraverse',draw:p,at:e.timeStamp,type:e.pointerType}:null;
}
function microscopeTraverseSameHost(g){
 const r=g.station,p=g.plan.draw,now=forceReadSurface(renderer),rect=microscopeObjectiveRect();
 return p.stage===r.stage&&p.display===renderer&&p.origin===scene&&microscopeTraverseScope(r)&&(!microscopeNear?.owns(r)||microscopeNear.ready(r))&&now&&now.gl===p.surface.gl&&now.layout===p.surface.layout&&rect?.key===p.rect.key&&
   p.view===camera&&p.proof.world.equals(camera.matrixWorld)&&p.proof.projection.equals(camera.projectionMatrix)&&
   p.proof.parent===r.stage.root.parent&&p.proof.model.equals(r.stage.root.matrixWorld)&&
   r.session.getState()===g.live&&r.stage.view().state===g.live.solution;
}
function microscopeTraverseEvent(g,e,up){
 return e.isPrimary===true&&(up?e.button===0:e.button===0||e.button===-1)&&e.buttons===(up?0:1)&&
   e.pointerType===g.plan.type&&Number.isFinite(e.timeStamp)&&e.timeStamp>=g.lastPointerTime&&
   root.hasPointerCapture?.(g.id)&&microscopeTraverseCanvas(e)&&microscopeTraverseSameHost(g)&&(!microscopeNear?.owns(g.station)||microscopeNear.ready(g.station,e))&&
   // Original ocular/journal overlays remain blocking even in held mode.
   microscopePresentedInput(g.station,e);
}
function commitMicroscopeTraverseDrag(g,e,up){
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.lastPointerTime)return;
 if(!microscopeTraverseEvent(g,e,up)){clearScreenDrag();return;}
 const r=g.station,p=microscopeTraverseReceipt(r,g.plan.mesh);
 g.lastPointerTime=e.timeStamp;
 // If our last change has not actually appeared on the same wheel, retain
 // at most the latest live move. Never let release/cancel finish unseen q.
 if(!p||p.q!==g.live.solution){if(up)clearScreenDrag();else if(g.live!==g.seen)g.traversePending={pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,button:e.button,buttons:e.buttons,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY};else clearScreenDrag();return;}
 g.traversePending=null;
 if(!g.active){
   const length=Math.hypot(e.clientX-g.x,e.clientY-g.y);if(length<3)return;
   const k=3/length,edge={clientX:g.x+(e.clientX-g.x)*k,clientY:g.y+(e.clientY-g.y)*k};
   if(!microscopeTraverseCanvas(edge)||!microscopePresentedInput(r,edge)||(microscopeNear?.owns(r)&&!microscopeNear.ready(r,edge))){clearScreenDrag();return;}
   const ray=screenRay(edge),v=ray&&g.plan.sample(ray.ray,edge.clientX,edge.clientY);
   if(!Number.isFinite(v)){clearScreenDrag();return;}g.traverseBaseline=v;g.active=true;
 }
 // The shared screenRay reuses a Raycaster; take the endpoint only
 // after sampling the original 3 CSS px dead-zone boundary.
 const cast=screenRay(e),travel=cast&&g.plan.sample(cast.ray,e.clientX,e.clientY);
 if(!Number.isFinite(travel)||!Number.isFinite(g.traverseBaseline)){clearScreenDrag();return;}
 const before=g.live,axis=g.plan.axis,limit=window.MicroscopeCore.limits[axis],
   value=Math.max(-limit,Math.min(limit,Math.round((g.plan.origin+travel-g.traverseBaseline)/10)*10))||0;
 if(value===before[axis])return;
 // Only the touched axis is snapped: do not snap the historical other axis.
 g.live=r.session.dispatch(axis,value);
 if(g.live!==before){microscopeTraverseDraw=null;r.stage.retireTraverse();paintRoom(r,g.live);}
}
function drawMicroscopeTraverseHeld(g){
 const r=g.station;
 if(!root.hasPointerCapture?.(g.id)){clearScreenDrag();return;}
 const fail=()=>{clearScreenDrag();if(microscopeNear?.owns(r))microscopeNear.park('held-frame-failure');};
 if(!microscopeTraverseSameHost(g)){fail();return;}
 const frame=prepareMicroscopeTraverse(r,renderer,scene,camera);
 if(!frame){fail();return;}
 try{renderer.render(scene,camera);}catch(_){fail();return;}
 const p=presentMicroscopeTraverse(frame);
 if(!p||!r.stage.validTraverse(p.proof,g.plan.mesh)){fail();return;}
 g.seen=g.live;
 const next=g.traversePending;g.traversePending=null;
 if(next&&screenDrag===g)commitMicroscopeTraverseDrag(g,next,false);
}
function commitMicroscopeLightDrag(g,e,up){
 if(e.isPrimary!==true||(e.button!==0&&(up||e.button!==-1))||e.buttons!==(up?0:1)||
    e.pointerType!==g.plan.type||!Number.isFinite(e.timeStamp)||e.timeStamp<g.lastPointerTime||
    !root.hasPointerCapture?.(g.id))return;
 const r=g.station,d=microscopePresentedInput(r,e),a=g.plan.draw;
 if(!d||d.r!==a.r||d.scene!==a.scene||d.camera!==a.camera||d.gl!==a.gl||d.box!==a.box||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live||r.stage.view().state!==g.live.solution){
   clearScreenDrag();return;
 }
 g.lastPointerTime=e.timeStamp;
 if(!g.active&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<1.25)return;
 const cast=screenRay(e),value=cast&&g.plan.sample(cast.ray);g.active=true;
 if(!Number.isFinite(value)){clearScreenDrag();return;}
 if(g.plan.kind==='microscopeFocus'){
   // Reuse the original physical focus buttons, preserving their 40x
   // coarse interlock. At the travel stop the last button may clamp.
   const step=g.plan.step,initial=g.live;
   if(g.plan.focusKind==='coarse'&&g.live.objective===40)return;
   for(let i=0;i<201&&g.live.z!==value;i++){
     const before=g.live;g.live=r.session.dispatch('focusBy',Math.sign(value-g.live.z)*step);
     if(g.live===before)break;
   }
   if(g.live.z!==value){clearScreenDrag();return;}
   if(g.live!==initial)paintRoom(r,g.live);
 }else if(Number.isInteger(value)&&value!==g.live.light){
   g.live=r.session.dispatch('light',value);paintRoom(r,g.live);
 }
}
let frontLiftDraw=null;
function frontLiftScope(r,near){
 return r?.labName==='冷锋与抬升'&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
   typeof r.stage?.planLift==='function'&&r.stage.root.visible&&!roomTransit&&!path.length&&!busy()&&!document.hidden&&
   !$('destinations').open&&(near?inspectionRoom===r&&r.frontLooking===true:!inspectionRoom);
}
function frontLiftFrame(r,view,near,display,origin){
 frontLiftDraw=null;
 if(!frontLiftScope(r,near)||typeof canvas==='undefined'||display?.domElement!==canvas)return null;
 const surface=forceReadSurface(display),rect=surface&&microscopeObjectiveRect();
 if(!rect)return null;
 const t={r,view,near,display,origin,rect,gl:surface.gl,state:r.session.getState(),frame:surface.frame,surface};
 // Recall is a new teacher action, and only the open history needs this
 // submission witness. Ordinary measurement and all grips keep their old lease.
 if(!near&&r.controls?.recordHistoryOpen?.()){
  const sheet=r.stage.root.getObjectByName('front-inclined-sheet'),geometry=sheet?.geometry,material=sheet?.material,
   total=geometry?.index?.count??geometry?.attributes?.position?.count;
  if(sheet?.isMesh&&geometry&&material&&!Array.isArray(material)&&Number.isInteger(total)&&total>=3){
   const prior=sheet.onAfterRender,previousScene=origin.onAfterRender;
   let primitive=false,sceneShown=false;
   const token=t.recall={shown:false,finish(){
    if(sheet.onAfterRender===after)sheet.onAfterRender=prior;
    if(origin.onAfterRender===afterScene)origin.onAfterRender=previousScene;
    token.shown=primitive&&sceneShown&&display.info?.render?.frame===t.frame+1;
   }};
   const after=function(rr,ss,cc,gg,mm,group){
    prior.apply(this,arguments);
    if(rr===display&&ss===origin&&cc===view&&gg===geometry&&mm===material&&group==null&&
       geometry===sheet.geometry&&material===sheet.material&&geometry.drawRange.start===0&&geometry.drawRange.count>=total&&
       material.visible!==false&&material.colorWrite!==false&&(material.opacity??1)>0&&worldVisible(sheet)&&
       origin.getObjectById(sheet.id)===sheet)primitive=true;
   };
   const afterScene=function(rr,ss,cc){previousScene.apply(this,arguments);if(rr===display&&ss===origin&&cc===view)sceneShown=true;};
   sheet.onAfterRender=after;origin.onAfterRender=afterScene;
  }
 }
 return t;
}
function presentFrontLift(t){
 const surface=t&&forceReadSurface(t.display);
 if(surface&&t.state===t.r.session.getState()&&surface.gl===t.gl&&surface.layout===t.surface.layout&&surface.frame>t.frame&&
    microscopeObjectiveRect()?.key===t.rect.key&&frontLiftScope(t.r,t.near)&&dayDrawCommitted(t.display,t.origin,t.gl,t.frame))
  frontLiftDraw={...t,surface,world:t.view.matrixWorld.clone(),lens:t.view.projectionMatrix.clone()};
}
function currentFrontLift(r,e){
 const d=frontLiftDraw,near=!!inspectionRoom?.frontLooking,surface=forceReadSurface(renderer);
 if(!d||!surface||d.r!==r||d.near!==near||(!near&&opticalBenchImageOnCanvas)||!frontLiftScope(r,near)||
    !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||d.rect.key!==microscopeObjectiveRect()?.key||
    d.display!==renderer||d.origin!==scene||d.gl!==surface.gl||d.surface.layout!==surface.layout||d.surface.frame!==surface.frame||
    !d.view.matrixWorld.equals(d.world)||!d.view.projectionMatrix.equals(d.lens))return null;
 const {left,top,width,height}=d.rect.v;
 return e.clientX>=left&&e.clientX<left+width&&e.clientY>=top&&e.clientY<top+height?d:null;
}
function frontLiftPlan(e,r=physicalRoom){
 if(r?.labName!=='冷锋与抬升')return null;
 const d=currentFrontLift(r,e);
 if(!d||d.state!==r.session.getState()||r.controls?.liftInputsApplied?.()===false)return null;
 const args={camera:d.view,rect:d.rect.v,scene:d.origin,x:e.clientX,y:e.clientY};
 const p=r.stage.planLift(d.state,args);
 if(p)return {...p,kind:'frontLift',draw:d,at:e.timeStamp,type:e.pointerType};
 if(!d.near||!r.frontSectionLooking||d.state.feedback||!r.controls?.recordInputsApplied?.()||
    document.hasFocus?.()===false||document.elementFromPoint?.(e.clientX,e.clientY)!==canvas)return null;
 const front=r.stage.planFront?.(d.state,args);
 return front?{...front,kind:'frontLift',draw:d,at:e.timeStamp,type:e.pointerType}:null;
}
function commitFrontPosition(g,e,up){
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<(g.frontTime??g.plan.at))return;
 const r=g.station,a=g.plan.draw;
 if(!Number.isFinite(e.timeStamp)||e.isPrimary!==true||(e.button!==0&&(up||e.button!==-1))||
    e.buttons!==(up?0:1)||e.pointerType!==g.plan.type||!root.hasPointerCapture?.(g.id)||
    document.hasFocus?.()===false){clearScreenDrag();return;}
 if(!up){
  let samples=[];try{samples=e.getCoalescedEvents?.()||[];}catch(_){clearScreenDrag();return;}
  if(samples.some(p=>p.pointerId!==g.id||p.isPrimary!==true||p.buttons!==1||p.pointerType!==g.plan.type)){clearScreenDrag();return;}
 }
 g.frontTime=e.timeStamp;
 const d=currentFrontLift(r,e);
 if(!d||!d.near||!r.frontSectionLooking||d.view!==a.view||d.rect.key!==a.rect.key||d.gl!==a.gl||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live||
    g.live.feedback||!r.controls?.recordInputsApplied?.()||document.elementFromPoint?.(e.clientX,e.clientY)!==canvas){clearScreenDrag();return;}
 // Several hardware moves may precede the next draw. Never apply a second
 // source from the older frame; wait until the current source is presented.
 if(d.state!==g.live)return;
 const contact=g.plan.visiblePoint(g.live);
 if(!contact||document.elementFromPoint?.(contact.x,contact.y)!==canvas){clearScreenDrag();return;}
 const value=g.plan.sample(e.clientX,e.clientY,g.active);
 if(value===null)return;
 g.active=true;if(value===String(g.live.inputs.front))return;
 r.frontRecords?.revoke();r.frontRecordProof=null;
 g.live=r.session.dispatch('front',value);paintRoom(r,g.live);
}
function commitFrontLift(g,e,up){
 if(g.plan.parameter==='front')return commitFrontPosition(g,e,up);
 if(e.isPrimary!==true||(e.button!==0&&(up||e.button!==-1))||e.buttons!==(up?0:1)||
    e.pointerType!==g.plan.type||!(Number.isFinite(e.timeStamp)&&e.timeStamp>=g.plan.at)||
    !root.hasPointerCapture?.(g.id))return;
 const r=g.station,d=currentFrontLift(r,e),a=g.plan.draw;
 if(r.controls?.liftInputsApplied?.()===false||!d||d.near!==a.near||d.view.isPerspectiveCamera!==true||d.rect.key!==a.rect.key||d.gl!==a.gl||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live){
   clearScreenDrag();return;
 }
 const lift=g.plan.sampleExact?.(e.clientX,e.clientY,g.active);
 if(lift===null||lift===undefined)return;
 g.active=true;if(lift===String(g.live.inputs.lift))return;
 g.live=r.session.dispatch('lift',lift);paintRoom(r,g.live);
}
let cupLiftDraw=null;
let cupHeightPending=null,cupHeightSeen=null,cupHeightPageActive=true;
function cupHeightPanelKey(r){const b=r?.controls?.element?.getBoundingClientRect?.(),a=document.querySelector?.('.topbar')?.getBoundingClientRect?.();return b&&a&&[b.left,b.top,b.width,b.height,a.left,a.top,a.width,a.height].every(Number.isFinite)?[b.left,b.top,b.width,b.height,a.left,a.top,a.width,a.height].join('|'):null;}
function cupHeightExact(r,q){const p=r.stage?.view()?.solution?.paramsExact,other=q?.paramsExact;return !!p&&!!other&&Object.keys(other).every(k=>p[k]===other[k]);}
function cupHeightScope(r){return cupHeightPageActive&&document.hasFocus?.()!==false&&cupLiftScope(r)&&r.controls?.heightOpen?.()===true&&!screenDrag&&!drag&&!cupPaperOnCanvas&&
 !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k));}
function cupHeightCancel(r=null){
 const p=cupHeightPending;if(p&&(!r||p.r===r)){cupHeightPending=null;p.r.session?.discardHeight();if(p.applied){cupLiftDraw=null;try{if(p.r.stage?.update(p.before)!==true)cupLiftDraw=null;}catch(_){cupLiftDraw=null;}}p.r.controls?.heightState(false,false,'换杯未完成');}
 if(!r||cupHeightSeen?.r===r){const old=cupHeightSeen;cupHeightSeen=null;if(!p)(r??old?.r)?.controls?.heightState(false,false);}
}
function cupHeightRequest(r,value){
 const t=cupHeightSeen,s=forceReadSurface(renderer);if(cupHeightPending||!cupHeightScope(r)||!t||t.r!==r||t.state!==r.session.getState()||!s||s.gl!==t.surface.gl||s.layout!==t.surface.layout||s.frame!==t.surface.frame||!t.panel||t.panel!==cupHeightPanelKey(r)||!cupHeightExact(r,t.state.solution)||!t.witness.valid())return false;
 const ticket=r.session.previewHeight(value);if(!ticket)return false;
 cupHeightPending={r,ticket,before:t.state,layout:s.layout,gl:s.gl,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),applied:false};cupHeightSeen=null;cupLiftDraw=null;r.controls.heightState(false,true,'换杯中');return true;
}
function cupHeightFrame(r,display,origin,view){
 const p=cupHeightPending;cupHeightSeen=null;
 if(!cupHeightScope(r)||display!==renderer||origin!==scene||view!==camera){if(p)cupHeightCancel();else r?.controls?.heightState?.(false,false);return null;}
 const s=forceReadSurface(display),state=r.session.getState(),panel=cupHeightPanelKey(r);
 if(!s||!panel||!cupHeightExact(r,state.solution)||p&&(p.r!==r||p.before!==state||s.layout!==p.layout||s.gl!==p.gl||!p.world.equals(view.matrixWorld)||!p.lens.equals(view.projectionMatrix))){if(p)cupHeightCancel();else r.controls.heightState(false,false);return null;}
 let watch=null;try{if(p){p.applied=true;if(r.stage.update(p.ticket.next)!==true){cupHeightCancel();return null;}}
 watch=r.stage.watchHeightFrame(display,origin,view,canvas,root.getBoundingClientRect(),r.controls.element.getBoundingClientRect(),document.querySelector('.topbar')?.getBoundingClientRect());}catch(_){if(p)cupHeightCancel();else r.controls.heightState(false,false);return null;}
 if(!watch){if(p)cupHeightCancel();else r.controls.heightState(false,false);return null;}
 return {r,s,state,p,watch,panel};
}
function finishCupHeight(t,drawn){
 if(!t)return;const {r,s,state,p,watch,panel}=t;let w=null;try{w=watch.finish(drawn);}catch(_){}const current=forceReadSurface(renderer);
 const ok=!!w&&cupHeightScope(r)&&state===r.session.getState()&&current&&current.gl===s.gl&&current.layout===s.layout&&current.frame===s.frame+1&&panel===cupHeightPanelKey(r)&&w.valid()&&cupHeightExact(r,p?p.ticket.next:state.solution);
 if(!ok){if(p&&p===cupHeightPending)cupHeightCancel();else r.controls.heightState(false,false);return;}
 if(p){if(p!==cupHeightPending){r.stage.update(state);return;}if(!Object.keys(p.ticket.next.paramsExact).every(k=>p.ticket.next.paramsExact[k]===w.solution.paramsExact[k])){cupHeightCancel();return;}cupHeightPending=null;const next=r.session.commitHeight(p.ticket);if(next===state){r.stage.update(state);r.controls.heightState(false,false,'换杯未完成');return;}
   paintRoom(r,next);r.controls.heightState(true,false,'');cupHeightSeen={r,state:next,surface:current,witness:w,panel};return;}
 cupHeightSeen={r,state,surface:current,witness:w,panel};r.controls.heightState(true,false);
}
function invalidateCupLiftFrame(){cupLiftDraw=null;cupHeightCancel();}
function cupLiftScope(r){
 return r?.labName==='倒扣杯'&&r===physicalRoom&&!condensationHall?.blocksOld(r)&&typeof r.stage?.planCupLift==='function'&&
   typeof canvas!=='undefined'&&r.controls?.element.hidden===false&&closeToBench()&&!roomTransit&&!path.length&&
   !inspectionRoom&&!opticalBenchImageOnCanvas&&!titrationImageOnCanvas&&!dayImageOnCanvas&&!seedSpatialImageOnCanvas&&
   !busy()&&!document.hidden&&!$('destinations').open&&r.session?.getState().view==='front';
}
function cupLiftFrame(r,display,origin,view){
 const previous=cupLiftDraw;cupLiftDraw=null;
 if(cupHeightPending?.r===r||!cupLiftScope(r)||display?.domElement!==canvas||view!==camera)return null;
 const gl=dayCanvasWitness(display),rect=gl&&microscopeObjectiveRect();
 if(!rect)return null;
 return {r,display,origin,view,rect,gl,state:r.session.getState(),frame:display.info?.render?.frame,previous};
}
function presentCupLift(t){
 if(!t||t.state!==t.r.session.getState()||t.r.stage.view().solution?.paramsExact?.depth!==t.state.depthExact||
    !cupLiftScope(t.r)||microscopeObjectiveRect()?.key!==t.rect.key||
    !dayDrawCommitted(t.display,t.origin,t.gl,t.frame))return;
 const {previous,...next}=t;
 cupLiftDraw=previous?.r===next.r&&previous.state===next.state&&previous.display===next.display&&
  previous.origin===next.origin&&previous.view===next.view&&previous.gl===next.gl&&previous.rect.key===next.rect.key&&
  previous.world.equals(next.view.matrixWorld)&&previous.lens.equals(next.view.projectionMatrix)?previous:
  {...next,world:next.view.matrixWorld.clone(),lens:next.view.projectionMatrix.clone()};
}
function currentCupLift(r,e){
 const d=cupLiftDraw;
 if(!d||d.r!==r||!cupLiftScope(r)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
    d.rect.key!==microscopeObjectiveRect()?.key||d.display!==renderer||d.origin!==scene||d.view!==camera||
    d.gl!==dayCanvasWitness(renderer)||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix))return null;
 const {left,top,width,height}=d.rect.v;
 return e.clientX>=left&&e.clientX<left+width&&e.clientY>=top&&e.clientY<top+height?d:null;
}
function cupLiftPlan(r,e){
 if(typeof r.stage?.planCupLift!=='function'||!Number.isFinite(e.timeStamp)||
    (e.type==='pointerdown'&&e.buttons!==1))return null;
 const draw=currentCupLift(r,e);
 if(!draw||draw.state!==r.session.getState())return null;
 const plan=r.stage.planCupLift(draw.state,{camera:draw.view,rect:draw.rect.v,scene:draw.origin,x:e.clientX,y:e.clientY});
 return plan?{...plan,draw,kind:'cupLift',at:e.timeStamp,type:e.pointerType}:null;
}
function commitCupLift(g,e,up){
 if(e.isPrimary!==true||(e.button!==0&&(up||e.button!==-1))||e.buttons!==(up?0:1)||
    e.pointerType!==g.plan.type||!Number.isFinite(e.timeStamp)||e.timeStamp<g.lastPointerTime||
    !root.hasPointerCapture?.(g.id))return;
 const r=g.station,d=currentCupLift(r,e),a=g.plan.draw;
 if(!d||d.r!==a.r||d.origin!==a.origin||d.view!==a.view||d.gl!==a.gl||d.rect.key!==a.rect.key||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live||
    r.stage.view().solution?.paramsExact?.depth!==g.live.depthExact){
   clearScreenDrag();return;
 }
 g.lastPointerTime=e.timeStamp;
 if(!g.active){
  const dx=e.clientX-g.x,dy=e.clientY-g.y,along=dx*g.plan.axisX+dy*g.plan.axisY,
   across=dy*g.plan.axisX-dx*g.plan.axisY;
  if(Math.hypot(dx,dy)<3.2)return;
  // A side swipe still turns the square. It must not move the common
  // cup depth merely because it began on a piece of transparent glass.
  if(Math.abs(along)<.72*Math.abs(across))return up?null:'look';
 }
 const depth=g.plan.sample(e.clientX,e.clientY);g.active=true;
 if(!Number.isFinite(depth)){clearScreenDrag();return;}
 if(depth!==g.live.depth){g.live=r.session.dispatch('depth',depth);paintRoom(r,g.live);}
}
let prismSourceDraw=null;
function invalidatePrismSourceFrame(){prismSourceDraw=null;}
 // Actual same-screen input owner. A pending slider value is not a
 // committed physical screen position until its own receiver is drawn.
 let prismScreenDraw=null,prismScreenPageActive=true;
 function stopPrismScreen(){
   if(screenDrag?.plan.kind==='prismScreen')clearScreenDrag();
   prismScreenDraw?.stage.retireReceiver?.();prismScreenDraw=null;
 }
 function prismScreenCanvas(e){
   if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;
   const top=document.elementFromPoint?.(e.clientX,e.clientY);
   return top===canvas||top===root;
 }
 function prismScreenScope(r){
   return !!(prismScreenPageActive&&r&&r===physicalRoom&&r===opticalHall?.room&&r.labName==='三棱镜色散'&&r.session&&
     typeof r.stage?.prepareReceiver==='function'&&r.controls?.element.hidden===false&&!tableOwns(r)&&
     !opticalLocalTrip&&!opticalLocalReturn&&!opticalQueuedMode&&!inspectionRoom&&!opticalBenchImageOnCanvas&&!opticalNearDraw&&!slitOnCanvas&&
     !roomTransit&&!path.length&&!busy()&&!document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&!$('destinations').open&&
     closeToBench()&&inRoom()&&slitFinderSurface()&&r.anchor&&scene?.getObjectById(r.anchor.id)===r.anchor&&worldVisible(r.anchor)&&
     scene?.getObjectById(r.stage.root.id)===r.stage.root&&worldVisible(r.stage.root)&&!drag&&
     (!screenDrag||screenDrag.plan.kind==='prismScreen'&&screenDrag.station===r));
 }
 function preparePrismScreen(r,display,origin,view){
   prismScreenDraw=null;r?.stage?.retireReceiver?.();
   if(!prismScreenScope(r)||display!==renderer||origin!==scene||view!==camera)return null;
   const rect=microscopeObjectiveRect(),surface=rect&&forceReadSurface(display),q=r.session.getState();
   if(!surface||q.solution!==r.stage.view().solution)return null;
   const token=r.stage.prepareReceiver(display,origin,view,surface);
   return token?{r,stage:r.stage,display,origin,view,rect,surface,q,token}:null;
 }
 function presentPrismScreen(p){
   if(!p||p.stage!==p.r.stage||p.display!==renderer||p.origin!==scene||p.view!==camera||!prismScreenScope(p.r)||
      p.q!==p.r.session.getState()||p.q.solution!==p.stage.view().solution||p.rect.key!==microscopeObjectiveRect()?.key){
     p?.stage.retireReceiver?.();prismScreenDraw=null;return null;
   }
   const shown=forceReadSurface(p.display),proof=p.stage.presentReceiver(p.token,shown);
   return prismScreenDraw=proof?{...p,surface:shown,proof}:null;
 }
 function prismScreenReceipt(r,mesh,material){
   const p=prismScreenDraw,now=p&&forceReadSurface(renderer),rect=microscopeObjectiveRect();
   if(!p||p.r!==r||p.stage!==r.stage||p.display!==renderer||p.origin!==scene||p.view!==camera||!prismScreenScope(r)||!now||
      now.frame!==p.surface.frame||now.gl!==p.surface.gl||now.layout!==p.surface.layout||rect?.key!==p.rect.key||
      p.q!==r.session.getState()||p.q.solution!==r.stage.view().solution||!p.stage.validReceiver(p.proof,mesh,material))return null;
   return p;
 }
 function prismScreenPlan(r,e){
   if(!Number.isFinite(e.timeStamp)||!prismScreenCanvas(e)||!opticalOldReady()||
      e.type==='pointerdown'&&(e.button!==0||e.buttons!==1||e.isPrimary!==true||typeof e.pointerType!=='string'||!e.pointerType))return null;
   const p=prismScreenReceipt(r),cast=p&&screenRay(e);
   if(!cast)return null;
   const plan=window.SciencePrismScreenGrab?.plan(window.THREE,{stage:r.stage,raycaster:cast,opaqueRoots:[campus.root],initial:p.q.screenShift});
   return plan&&prismScreenReceipt(r,plan.mesh,plan.material)?{...plan,kind:'prismScreen',draw:p,at:e.timeStamp,type:e.pointerType}:null;
 }
 function prismScreenNearest(r,e){
   if(r?.labName!=='三棱镜色散'||r!==physicalRoom||tableOwns(r)||!closeToBench()||r.controls?.element.hidden!==false||
      !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;
   const cast=screenRay(e);
   return !!(cast&&window.SciencePrismScreenGrab?.receiverHit({stage:r.stage,raycaster:cast,opaqueRoots:[campus.root]}));
 }
 function prismScreenSameHost(g){
   const r=g.station,p=g.plan.draw,now=forceReadSurface(renderer),rect=microscopeObjectiveRect();
   if(p.stage!==r.stage||p.display!==renderer||p.origin!==scene||p.view!==camera)return false;
   r.stage.root.updateWorldMatrix(true,false);camera.updateMatrixWorld(true);
   return !!(p.stage===r.stage&&p.display===renderer&&p.origin===scene&&p.view===camera&&prismScreenScope(r)&&now&&now.gl===p.surface.gl&&
      now.layout===p.surface.layout&&rect?.key===p.rect.key&&p.proof.world.equals(camera.matrixWorld)&&p.proof.projection.equals(camera.projectionMatrix)&&
      p.proof.parent===r.stage.root.parent&&p.proof.model.equals(r.stage.root.matrixWorld)&&r.session.getState()===g.live&&
      r.stage.view().solution===g.live.solution);
 }
 function prismScreenEvent(g,e,up){
   return e.isPrimary===true&&(up?e.button===0:e.button===0||e.button===-1)&&e.buttons===(up?0:1)&&e.pointerType===g.plan.type&&
      e.pointerId===g.id&&Number.isFinite(e.timeStamp)&&e.timeStamp>=g.lastPointerTime&&root.hasPointerCapture?.(g.id)&&
      prismScreenCanvas(e)&&prismScreenSameHost(g);
 }
 function applyPrismScreenSample(g,e){
   // Preserve original 5px activation gate AND its un-subtracted endpoint.
   if(!g.active&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<5)return true;
   const offset=screenDragOffset(g,e);
   if(!Number.isInteger(offset))return false;
   if(offset===g.live.screenShift)return true;
   const before=g.live;
   g.live=g.station.session.dispatch('screen',offset);g.last=g.live.screenShift;
   if(g.live!==before){prismScreenDraw=null;g.plan.draw.stage.retireReceiver();paintRoom(g.station,g.live);}
   return true;
 }
 function commitPrismScreenMove(g,e){
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.lastPointerTime)return;
   if(!prismScreenEvent(g,e,false)){clearScreenDrag();return;}
   g.lastPointerTime=e.timeStamp;
   if(!prismScreenReceipt(g.station,g.plan.mesh,g.plan.material)){
     if(g.live===g.seen){clearScreenDrag();return;}
     g.prismScreenPending={pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,button:e.button,buttons:e.buttons,
       timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY};return;
   }
   g.prismScreenPending=null;
   if(!applyPrismScreenSample(g,e))clearScreenDrag();
 }
 function submitPrismScreenFrame(g){
   if(!root.hasPointerCapture?.(g.id)||!prismScreenSameHost(g))return false;
   const p=preparePrismScreen(g.station,renderer,scene,camera);if(!p)return false;
   try{renderer.render(scene,camera);}catch(_){p.stage.retireReceiver();prismScreenDraw=null;return false;}
   const seen=presentPrismScreen(p);
   if(!seen||!seen.stage.validReceiver(seen.proof,g.plan.mesh,g.plan.material)||!root.hasPointerCapture?.(g.id)||!prismScreenSameHost(g))return false;
   g.seen=g.live;return true;
 }
 function drawPrismScreenHeld(g){
   if(!submitPrismScreenFrame(g)){clearScreenDrag();return;}
   const next=g.prismScreenPending;g.prismScreenPending=null;
   if(next&&screenDrag===g)commitPrismScreenMove(g,next);
 }

function prismSourceScope(r){
 return r?.labName==='三棱镜色散'&&r===physicalRoom&&typeof r.stage?.planPrismSource==='function'&&
  typeof canvas!=='undefined'&&r.controls?.element.hidden===false&&closeToBench()&&!roomTransit&&!path.length&&
  !inspectionRoom&&!opticalBenchImageOnCanvas&&!busy()&&!document.hidden&&!$('destinations').open;
}
function prismSourceFrame(r,display,origin,view){
 const previous=prismSourceDraw;prismSourceDraw=null;
 if(!prismSourceScope(r)||display?.domElement!==canvas||view!==camera)return null;
 const gl=dayCanvasWitness(display),rect=gl&&microscopeObjectiveRect();
 return rect?{r,display,origin,view,rect,gl,state:r.session.getState(),frame:display.info?.render?.frame,previous}:null;
}
function presentPrismSource(t){
 if(!t||t.state!==t.r.session.getState()||t.r.stage.view().solution!==t.state.solution||
    !prismSourceScope(t.r)||microscopeObjectiveRect()?.key!==t.rect.key||
    !dayDrawCommitted(t.display,t.origin,t.gl,t.frame))return;
 const {previous,...next}=t;
 prismSourceDraw=previous?.r===next.r&&previous.state===next.state&&previous.display===next.display&&
  previous.origin===next.origin&&previous.view===next.view&&previous.gl===next.gl&&previous.rect.key===next.rect.key&&
  previous.world.equals(next.view.matrixWorld)&&previous.lens.equals(next.view.projectionMatrix)?previous:
  {...next,world:next.view.matrixWorld.clone(),lens:next.view.projectionMatrix.clone()};
}
function currentPrismSource(r,e){
 const d=prismSourceDraw;
 if(!d||d.r!==r||!prismSourceScope(r)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
    d.rect.key!==microscopeObjectiveRect()?.key||d.display!==renderer||d.origin!==scene||d.view!==camera||
    d.gl!==dayCanvasWitness(renderer)||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix))return null;
 const {left,top,width,height}=d.rect.v;
 return e.clientX>=left&&e.clientX<left+width&&e.clientY>=top&&e.clientY<top+height?d:null;
}
function prismSourcePlan(r,e){
 if(typeof r.stage?.planPrismSource!=='function'||!Number.isFinite(e.timeStamp)||
    (e.type==='pointerdown'&&e.buttons!==1))return null;
 const draw=currentPrismSource(r,e),range=r.controls.element.querySelector('input[aria-label="入射角"]');
 if(!draw||draw.state!==r.session.getState()||!range||+range.step!==1||+range.value!==draw.state.incidence)return null;
 const plan=r.stage.planPrismSource(draw.state,{camera:draw.view,rect:draw.rect.v,scene:draw.origin,
  x:e.clientX,y:e.clientY,min:Number(range.min),max:Number(range.max)});
 return plan?{...plan,draw,kind:'prismSource',at:e.timeStamp,type:e.pointerType}:null;
}
function commitPrismSource(g,e,up){
 if(e.isPrimary!==true||(e.button!==0&&(up||e.button!==-1))||e.buttons!==(up?0:1)||
    e.pointerType!==g.plan.type||!Number.isFinite(e.timeStamp)||e.timeStamp<g.lastPointerTime||
    !root.hasPointerCapture?.(g.id))return;
 const r=g.station,d=currentPrismSource(r,e),a=g.plan.draw;
 if(!d||d.r!==a.r||d.origin!==a.origin||d.view!==a.view||d.gl!==a.gl||d.rect.key!==a.rect.key||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live||
    r.stage.view().solution!==g.live.solution){
   clearScreenDrag();return;
 }
 g.lastPointerTime=e.timeStamp;
 if(!g.active){
  const dx=e.clientX-g.x,dy=e.clientY-g.y,along=dx*g.plan.axisX+dy*g.plan.axisY,
    across=dy*g.plan.axisX-dx*g.plan.axisY;
  if(Math.hypot(dx,dy)<3.2)return;
  if(Math.abs(along)<.70*Math.abs(across))return up?null:'look';
 }
 const angle=g.plan.sample(e.clientX,e.clientY);g.active=true;
 if(!Number.isInteger(angle)){clearScreenDrag();return;}
 if(angle!==g.live.incidence){g.live=r.session.dispatch('incidence',angle);paintRoom(r,g.live);}
}
function earthWheelImage(r,e){
 const d=r.clockWheelDraw;
 if(!d||!Number.isFinite(e.timeStamp)||(e.type==='pointerdown'&&e.buttons!==1)||
    r!==physicalRoom||r.controls?.element.hidden!==false||roomTransit||path.length||busy()||document.hidden||
    opticalBenchImageOnCanvas||d.s!==r.session.getState().solution||d.origin!==scene||d.display!==renderer||
    d.gl!==dayCanvasWitness(renderer)||d.seq!==renderer.info?.render?.frame||
    d.key!==microscopeObjectiveRect()?.key||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix))return null;
 return d;
}
function earthWheelGesture(g,e){
 const d=g.plan.draw,r=g.station,isUp=e.type==='pointerup';
 return r===physicalRoom&&r.controls?.element.hidden===false&&closeToBench()&&!roomTransit&&!busy()&&!document.hidden&&
   !opticalBenchImageOnCanvas&&r.session.getState().referenceHour===g.last&&root.hasPointerCapture?.(g.id)&&
   e.isPrimary===true&&e.pointerType===g.plan.type&&Number.isFinite(e.timeStamp)&&e.timeStamp>=g.pointerTime&&
   (isUp?e.button===0&&e.buttons===0:(e.button===0||e.button===-1)&&e.buttons===1)&&
   d.origin===scene&&d.display===renderer&&d.gl===dayCanvasWitness(renderer)&&
   d.key===microscopeObjectiveRect()?.key&&d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix);
}
// The selected A/B location belongs to the existing physical globe, not to
// a new camera or a background hit proxy. Only a current submitted surface
// (or actual existing pin) may provide a screen-to-coordinate tap.
function earthPlaceBase(r){
 return !!(r?.labName==='地球自转与昼夜'&&r===physicalRoom&&closeToBench()&&inRoom()&&
   r.controls?.element.hidden===false&&r.stage?.view?.().active&&r.stage.view().state===r.session?.getState().solution&&
   r.stage.root&&scene?.getObjectById(r.stage.root.id)===r.stage.root&&worldVisible(r.stage.root)&&
   !roomTransit&&!path.length&&!inspectionRoom&&!opticalBenchImageOnCanvas&&!busy()&&!$('destinations').open&&
   !document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&!drag&&
   (!screenDrag||screenDrag.plan.kind==='earthPlace'&&screenDrag.station===r)&&dayCanvasWitness(renderer));
}
function cancelEarthPlace(r=physicalRoom,focus=false){
 if(r?.labName!=='地球自转与昼夜')return false;
 if(screenDrag?.plan.kind==='earthPlace'&&screenDrag.station===r)clearScreenDrag();
 r.earthPlaceDraw=null;return r.controls?.cancelPlace?.(focus)===true;
}
function earthPlaceScope(r){
 const select=r?.controls?.placeSelection?.();
 return select&&earthPlaceBase(r)&&select.state===r.session.getState()?select:null;
}
function validEarthPlacePart(p){
 return fullWaterPart(p)&&p.position===p.geometry.attributes.position&&p.position.version===p.posVersion&&
  p.source.version===p.sourceVersion&&p.world.equals(p.mesh.matrixWorld);
}
function prepareEarthPlaceFrame(r,display,origin,view){
 if(r?.labName!=='地球自转与昼夜')return null;
 r.earthPlaceDraw=null;
 const selection=earthPlaceScope(r);
 if(!selection||display!==renderer||origin!==scene||view!==camera)return null;
 const rect=microscopeObjectiveRect(),surface=rect&&forceReadSurface(display),stage=r.stage;
 if(!surface)return null;
 stage.root.updateWorldMatrix(true,true);view.updateMatrixWorld(true);
 const T=window.THREE,fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
 const packed=[];
 const add=(mesh,site=null)=>{
  if(!mesh?.isMesh||!worldVisible(mesh)||!mesh.layers.test(view.layers)||mesh.frustumCulled&&!fr.intersectsObject(mesh))return;
  const geometry=mesh.geometry,source=geometry.index??geometry.attributes.position,position=geometry.attributes.position;
  const p={mesh,site,parent:mesh.parent,geometry,material:mesh.material,source,count:source?.count,position,posVersion:position?.version,
   sourceVersion:source?.version,world:mesh.matrixWorld.clone()};
  if(validEarthPlacePart(p))packed.push(p);
 };
 for(const mesh of stage.pickables)add(mesh);
 for(const [site,pin] of Object.entries(stage.view().pins))if(worldVisible(pin))
  for(const mesh of pin.children)if(mesh.isMesh&&!mesh.material.transparent)add(mesh,site);
 if(!packed.some(p=>!p.site))return null;
 return {r,stage,selection,display,origin,view,rect,surface,parts:packed,world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone(),
   model:stage.root.matrixWorld.clone(),finish:watchWaterClip(display,origin,view,packed)};
}
function presentEarthPlaceFrame(p,frame){
 if(!p)return;
 const s=forceReadSurface(p.display);
 if(frame!==s?.frame||!Number.isSafeInteger(frame)||frame!==p.surface.frame+1||
    s.gl!==p.surface.gl||s.layout!==p.surface.layout||!dayDrawCommitted(p.display,p.origin,s.gl,p.surface.frame)||
    p.display!==renderer||p.origin!==scene||p.view!==camera||p.stage!==p.r.stage||earthPlaceScope(p.r)!==p.selection||
    p.rect.key!==microscopeObjectiveRect()?.key||!p.world.equals(camera.matrixWorld)||!p.lens.equals(camera.projectionMatrix)||
    !p.model.equals(p.stage.root.matrixWorld)||!p.parts.every(validEarthPlacePart))return;
 p.r.earthPlaceDraw={...p,surface:s};
}
function earthPlacePresented(r,e){
 const p=r?.earthPlaceDraw,s=p&&forceReadSurface(renderer),rect=microscopeObjectiveRect();
 if(!p||!s||earthPlaceScope(r)!==p.selection||p.display!==renderer||p.origin!==scene||p.view!==camera||p.stage!==r.stage||
    p.surface.frame!==s.frame||p.surface.gl!==s.gl||p.surface.layout!==s.layout||rect?.key!==p.rect.key||
    !p.world.equals(camera.matrixWorld)||!p.lens.equals(camera.projectionMatrix)||!p.model.equals(p.stage.root.matrixWorld)||
    !p.parts.every(validEarthPlacePart)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const {left,top,width,height}=rect.v,layer=document.elementFromPoint?.(e.clientX,e.clientY);
 return e.clientX>=left&&e.clientY>=top&&e.clientX<left+width&&e.clientY<top+height&&(layer===canvas||layer===root)?p:null;
}
function earthPlaceContact(p,e){
 const cast=screenRay(e);
 if(!cast)return null;
 const hit=window.ScienceLiveEarthGrab?.placeContact(window.THREE,{stage:p.stage,raycaster:cast,parts:p.parts,scene:p.origin,state:p.selection.state,site:p.selection.site});
 return hit?{...hit,owner:p.parts.find(part=>part.mesh===hit.mesh)?.site??'surface'}:null;
}
function commitEarthPlace(r,value,focus=false){
 const selected=earthPlaceScope(r);
 if(screenDrag||!selected||selected.state!==value?.expected||selected.site!==value.site)return false;
 const point={longitude:value.longitude,latitude:value.latitude};
 const solution=window.EarthRotationCore.solve({...selected.state.solution.paramsExact,[selected.site]:point});
 if(!solution.ok)return false;
 const next=r.session.dispatch('place',{site:selected.site,...solution.paramsExact[selected.site]});
 if(next.solution.paramsExact[selected.site].longitude!==solution.paramsExact[selected.site].longitude||
    next.solution.paramsExact[selected.site].latitude!==solution.paramsExact[selected.site].latitude)return false;
 cancelEarthPlace(r,focus);
 if(next!==selected.state)paintRoom(r,next);
 return true;
}
function startEarthPlace(e){
 const r=physicalRoom,selection=r?.controls?.placeSelection?.();
 if(!selection||r.labName!=='地球自转与昼夜')return false;
 e.preventDefault();
 if(!lensRailPacket(e,e.pointerId,e.pointerType,e.timeStamp,'down')||drag||screenDrag)return true;
 const p=earthPlacePresented(r,e),hit=p&&earthPlaceContact(p,e);
 if(!hit)return true;
 keys.clear();last=null;
 try{root.setPointerCapture(e.pointerId);}catch(_){return true;}
 if(!root.hasPointerCapture?.(e.pointerId))return true;
 screenDrag={id:e.pointerId,x:e.clientX,y:e.clientY,pointerTime:e.timeStamp,station:r,plan:{kind:'earthPlace',type:e.pointerType,draw:p,owner:hit.owner}};
 root.classList.add('screen-grabbing');root.focus({preventScroll:true});return true;
}
function earthPlaceMove(g,e,up){
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return;
 const travel=root.hasPointerCapture?.(g.id)?flowerPetalTravel(e,g.id,g.plan.type,g.pointerTime,g.x,g.y,up?'up':'move'):null;
 const p=travel!==null&&travel<4?earthPlacePresented(g.station,e):null,old=g.plan.draw;
 const fresh=p&&p.selection===old.selection&&p.origin===old.origin&&p.view===old.view&&p.display===old.display&&
   p.surface.gl===old.surface.gl&&p.surface.layout===old.surface.layout&&p.world.equals(old.world)&&p.lens.equals(old.lens)&&p.model.equals(old.model);
 if(!fresh){clearScreenDrag();return;}
 g.pointerTime=e.timeStamp;
 if(!up)return;
 const hit=earthPlaceContact(p,e);
 clearScreenDrag();
 if(hit&&hit.owner===g.plan.owner)commitEarthPlace(g.station,{site:p.selection.site,longitude:hit.longitude,latitude:hit.latitude,expected:p.selection.state});
}
function drawEarthPlaceHeld(g){
 const token=prepareEarthPlaceFrame(g.station,renderer,scene,camera);
 if(!token){clearScreenDrag();return;}
 let frame,done=false;
 try{renderer.render(scene,camera);done=true;}finally{frame=token.finish();if(!done)clearScreenDrag();}
 if(done)presentEarthPlaceFrame(token,frame);
 if(!g.station.earthPlaceDraw)clearScreenDrag();
}
addEventListener('blur',()=>cancelEarthPlace());
addEventListener('resize',()=>cancelEarthPlace());
addEventListener('pagehide',()=>cancelEarthPlace());
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelEarthPlace();});
root.addEventListener('wheel',()=>cancelEarthPlace(),{passive:true});
root.addEventListener('scroll',()=>cancelEarthPlace(),true);
canvas.addEventListener('webglcontextlost',()=>cancelEarthPlace());
// The two-tank classroom is only the original idealized software model.
// Keep a separate actual ordinary draw receipt for observations; the target
// clip receipt is intentionally limited to the zero-second adjustment.
let waterRecordDraw=null;
function waterRecordScope(r){
 return r?.labName==='双水箱'&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
  !!r.waterRecords&&!r.controls.recordHistoryOpen?.()&&typeof r.session?.solutionFor==='function'&&
  r.stage?.root&&scene?.getObjectById(r.stage.root.id)===r.stage.root&&worldVisible(r.stage.root)&&
  !roomTransit&&!path.length&&!inspectionRoom&&!busy()&&!document.hidden&&!$('destinations').open&&!drag&&!screenDrag;
}
function waterRecordGeometry(d,rayCheck=false){
 const {r,solution:q,snapshot:snap,state:s,eye,rect}=d,T=window.THREE,rootModel=r.stage.root;
 const dock=r.controls.element.getBoundingClientRect?.(),head=document.querySelector?.('.topbar')?.getBoundingClientRect?.();
 if(![dock?.left,dock?.right,dock?.top,dock?.bottom,head?.bottom].every(Number.isFinite))return false;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cast=rayCheck?new T.Raycaster():null;
 function solid(k){const o=k.object,m=Array.isArray(o.material)?o.material[k.face?.materialIndex]:o.material;
  return o.isMesh&&worldVisible(o)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&m?.transparent!==true&&(m?.opacity??0)>=.999;}
 function visible(o,p){
  const ndc=p.clone().project(eye),screenX=rect.v.left+(ndc.x+1)*rect.v.width/2,screenY=rect.v.top+(1-ndc.y)*rect.v.height/2;
  if(Math.abs(ndc.z)>=1||screenX<rect.v.left+5||screenX>rect.v.left+rect.v.width-5||
     screenY<head.bottom+4||screenY>=rect.v.top+rect.v.height-5||
     screenX>=dock.left-3&&screenX<=dock.right+3&&screenY>=dock.top-3&&screenY<=dock.bottom+3)return false;
  if(!rayCheck)return true;
  cast.layers.mask=eye.layers.mask;cast.setFromCamera(new T.Vector2(ndc.x,ndc.y),eye);cast.far=Infinity;
  const own=cast.intersectObject(o,false).find(k=>{const m=Array.isArray(o.material)?o.material[k.face?.materialIndex]:o.material;return m?.visible!==false;});
  if(!own)return false;cast.far=own.distance-.00008;const blocked=cast.intersectObject(scene,true).some(solid);cast.far=Infinity;return !blocked;
 }
 // A fault-condition entry must also agree with the original held sensor
 // actually authored by this same stage, including the absence of a readout.
 if(q.params.sensorFaultAt!==null){
  const held=r.stage.sampleReaderSnapshot(),wanted=q.groups.feedback.sensor;
  if(!held||!wanted||held.status!==wanted.status||held.height!==wanted.height||held.sampledAt!==wanted.sampledAt)return false;
 }
 const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8;
 for(const [id,k] of [['timer','open'],['feedback','feedback']]){
  const g=q.groups[k],p=snap[id],o=rootModel.getObjectByName(id+' equal static water body'),
   stream=rootModel.getObjectByName(id+' physical inlet water column');
  if(!o?.geometry||!stream||!g||!p||g.height!==p.heightCm||o.visible!==(g.height>0)||stream.visible!==p.inflowOn||
     p.inflowRate!==(s.t===0&&!s.running&&typeof r.stage.pickDuration==='function'?0:g.inflowRate)||p.inflowOn!==(g.pumpOn&&p.inflowRate>0))return false;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
  if(!close(p.liquidY,p.bottomY+(p.brimY-p.bottomY)*g.height/80))return false;
  if(g.height>0&&(!close(o.position.y+b.min.y*o.scale.y,p.bottomY)||!close(o.position.y+b.max.y*o.scale.y,p.liquidY)))return false;
  const target=g.height>0?o:rootModel.getObjectByName(id+' thick glass floor');if(!target?.geometry||!worldVisible(target))return false;
  if(!target.geometry.boundingBox)target.geometry.computeBoundingBox();const bb=target.geometry.boundingBox;
  const mid=(l,h,f)=>l+(h-l)*f;
  // Use actual upper liquid-edge points (or the real floor at 0 cm) only.
  // Transparent glass isn't an invented occluding or solid proxy.
  const pts=[.5,.3,.7].flatMap(x=>[.998,.002,.5].map(z=>target.localToWorld(V(mid(bb.min.x,bb.max.x,x),bb.max.y,mid(bb.min.z,bb.max.z,z)))));
  if(!pts.some(v=>visible(target,v)))return false;
 }
 return true;
}
function prepareWaterRecord(r,display,origin,eye){
 waterRecordDraw=null;
 if(!waterRecordScope(r))return null;
 const surface=forceReadSurface(display),rect=surface&&microscopeObjectiveRect(),state=r.session.getState(),
  solution=r.session.solutionFor(state),snapshot=r.stage.snapshot();
 return rect&&solution?.ok&&snapshot?{r,display,origin,eye,surface,rect,state,solution,snapshot,
  world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone()}:null;
}
function currentWaterRecord(r){
 const d=waterRecordDraw,surface=d&&forceReadSurface(renderer);
 const valid=d&&surface&&d.r===r&&waterRecordScope(r)&&d.display===renderer&&d.origin===scene&&d.eye===camera&&
  d.state===r.session.getState()&&d.solution===r.session.solutionFor(d.state)&&d.snapshot===r.stage.snapshot()&&
  surface.gl===d.surface.gl&&surface.frame===d.surface.frame&&surface.layout===d.surface.layout&&
  microscopeObjectiveRect()?.key===d.rect.key&&d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix);
 // An observed loss, changed scope/surface or stale source must never
 // resurrect the old receipt after the same GL resumes.
 if(!valid&&d?.r===r)waterRecordDraw=null;
 return valid?d:null;
}
function syncWaterRecords(r,draw=currentWaterRecord(r)){
 if(!r?.waterRecords||!r.session)return;
 const state=r.session.getState();r.controls?.setRecordStatus?.(r.waterRecords.status(state,draw),state);
}
function presentWaterRecord(d,r){
 const after=d&&forceReadSurface(d.display);
 if(after&&waterRecordScope(d.r)&&d.display===renderer&&d.origin===scene&&d.eye===camera&&
    d.state===r.session.getState()&&d.solution===r.session.solutionFor(d.state)&&d.snapshot===r.stage.snapshot()&&
    after.gl===d.surface.gl&&after.layout===d.surface.layout&&after.frame>d.surface.frame&&
    microscopeObjectiveRect()?.key===d.rect.key&&d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix)&&
    dayDrawCommitted(d.display,d.origin,d.surface.gl,d.surface.frame)&&waterRecordGeometry(d))
  waterRecordDraw={...d,surface:after,frame:after.frame};
 if(r?.waterRecords)syncWaterRecords(r);
}
function saveWaterRecord(r){
 if(!r?.waterRecords||r!==physicalRoom||!r.controls?.recordInputsApplied?.())return false;
 const state=r.session.getState(),d=currentWaterRecord(r),valid=d&&waterRecordGeometry(d,true);
 if(d&&!valid)waterRecordDraw=null;const accepted=r.waterRecords.save(state,valid?d:null);syncWaterRecords(r,valid?d:null);return accepted;
}
function clearWaterRecords(r){
 if(!r?.waterRecords||r!==physicalRoom||!closeToBench()||!r.controls?.recordHistoryOpen?.()||
    r.session.getState().running||inspectionRoom||roomTransit||path.length||busy()||drag||screenDrag||document.hidden)return false;
 r.waterRecords.clear();waterRecordDraw=null;syncWaterRecords(r,null);return true;
}
let waterTargetDraw=null,waterTargetPageActive=true;
function stopWaterTarget(){
 waterTargetDraw=null;
 if(screenDrag?.plan.kind==='waterTarget')clearScreenDrag();
}
addEventListener('pagehide',()=>{waterTargetPageActive=false;stopWaterTarget();});
addEventListener('pageshow',()=>{waterTargetPageActive=true;stopWaterTarget();});
addEventListener('resize',stopWaterTarget);
addEventListener('blur',stopWaterTarget);
document.addEventListener('visibilitychange',stopWaterTarget);
canvas.addEventListener('webglcontextlost',stopWaterTarget);
root.addEventListener('wheel',()=>{if(screenDrag?.plan.kind==='waterTarget')stopWaterTarget();},{passive:true});
addEventListener('scroll',()=>{if(screenDrag?.plan.kind==='waterTarget')stopWaterTarget();},true);
function waterTargetScope(r){
 return waterTargetPageActive&&r?.labName==='双水箱'&&r===physicalRoom&&closeToBench()&&r.controls?.element.hidden===false&&
   typeof r.stage?.planTarget==='function'&&r.stage.root.visible&&r.session.getState().durationAdjustmentAllowed===true&&
   !roomTransit&&!path.length&&!inspectionRoom&&!busy()&&!document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&!$('destinations').open;
}
function waterTargetPresented(r,e){
 const d=waterTargetDraw,rect=microscopeObjectiveRect(),surface=d&&forceReadSurface(renderer);
 if(!d||d.r!==r||!waterTargetScope(r)||!d.parts.every(part=>fullWaterPart(part))||rect?.key!==d.box||!surface||
    surface.gl!==d.gl||surface.frame!==d.surface.frame||surface.layout!==d.surface.layout||
    d.scene!==scene||d.camera!==camera||!camera.matrixWorld.equals(d.world)||!camera.projectionMatrix.equals(d.lens)||
    !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const {left,top,width,height}=rect.v;
 return e.clientX>=left&&e.clientX<left+width&&e.clientY>=top&&e.clientY<top+height?d:null;
}
function waterTargetPlan(r,e){
 if(!Number.isFinite(e.timeStamp)||(e.type==='pointerdown'&&(e.button!==0||e.buttons!==1||e.isPrimary!==true||!e.pointerType)))return null;
 const draw=waterTargetPresented(r,e);
 if(!draw||draw.state!==r.session.getState())return null;
 const cast=screenRay(e),stage=r.stage,plan=cast&&stage.planTarget(cast,scene,draw.state,window.WaterFeedbackCore.limits.target);
 const clip=stage.root.getObjectByName('physical feedback reference clip');
 if(plan?.origin!==draw.state.target||!clip?.parent||draw.parts[0].mesh!==clip)return null;
 const hit=cast.intersectObject(clip,true).find(h=>{
   const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
   return o.isMesh&&worldVisible(o)&&m?.visible&&m.depthWrite!==false&&m.colorWrite!==false&&m.depthTest!==false&&!m.transparent;
 });
 if(!hit)return null;
 const mount=clip.parent,picked=hit.object,geometry=picked.geometry,material=picked.material,parent=picked.parent;
 mount.updateWorldMatrix(true,false);
 return {...plan,kind:'waterTarget',draw,at:e.timeStamp,type:e.pointerType,display:renderer,stage,clip,mount,picked,geometry,material,parent,mountWorld:mount.matrixWorld.clone()};
}
function waterTargetSameHost(g,surface=forceReadSurface(renderer),rect=microscopeObjectiveRect()){
 const r=g.station,p=g.plan,a=p.draw;
 if(screenDrag!==g||!root.hasPointerCapture?.(g.id)||!waterTargetScope(r)||p.stage!==r.stage||
    p.display!==renderer||a.scene!==scene||a.camera!==camera||!surface||surface.gl!==a.gl||
    surface.layout!==a.surface.layout||rect?.key!==a.box||r.session.getState()!==g.live||
    p.clip.parent!==p.mount||p.clip.userData.targetCm!==g.live.target||
    scene.getObjectById(p.clip.id)!==p.clip||scene.getObjectById(p.stage.root.id)!==p.stage.root||
    !worldVisible(p.clip)||!worldVisible(p.picked)||scene.getObjectById(p.picked.id)!==p.picked||
    p.picked.parent!==p.parent||p.picked.geometry!==p.geometry||p.picked.material!==p.material)return false;
 p.mount.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
 return p.mountWorld.equals(p.mount.matrixWorld)&&a.world.equals(camera.matrixWorld)&&a.lens.equals(camera.projectionMatrix);
}
// The solid web and both box jaws each have a single material. The web
// uses vertices, the jaws use indices. Retain their actual submitted spans.
function waterClipParts(r){
 const clip=r.stage.root.getObjectByName('physical feedback reference clip');
 if(!clip?.isMesh||clip.children.length!==2)return null;
 return [clip,...clip.children].map(mesh=>{
   const geometry=mesh.geometry,source=geometry?.index??geometry?.attributes?.position;
   return {mesh,parent:mesh.parent,geometry,material:mesh.material,source,count:source?.count};
 });
}
function fullWaterPart(part,group){
 const {mesh,parent,geometry:g,material:m,source,count}=part;
 return mesh.isMesh&&mesh.parent===parent&&mesh.geometry===g&&mesh.material===m&&worldVisible(mesh)&&
   source&&source===(g.index??g.attributes.position)&&source.count===count&&count>0&&
   g.drawRange.start===0&&g.drawRange.count>=count&&(!group||group.start===0&&group.count>=count)&&
   m?.visible&&m.colorWrite&&m.depthWrite&&m.depthTest&&!m.transparent&&!m.wireframe;
}
// One scene and all three clamp parts, submitted in the same frame.
function watchWaterClip(display,origin,view,parts){
 const restores=[],frames=[],direct=[],info=display.info,gl=display.getContext();
 let sceneFrame=null,good=true;
 function witness(o,observe,key='onAfterRender',undo=restores){
   const before=Object.getOwnPropertyDescriptor(o,key),original=o[key];
   if(typeof original!=='function'||before&&!Object.hasOwn(before,'value'))return false;
   const wrap=function(...args){try{observe(this,args);}catch(_){good=false;}return original.apply(this,args);};
   const desc=before?{...before,value:wrap}:{value:wrap,writable:true,configurable:true,enumerable:false};
   try{Object.defineProperty(o,key,desc);}catch(_){return false;}
   undo.push(()=>{const current=Object.getOwnPropertyDescriptor(o,key);
     if(!current||current.value!==wrap||current.writable!==desc.writable||current.configurable!==desc.configurable||current.enumerable!==desc.enumerable)return false;
     try{if(before)Object.defineProperty(o,key,before);else delete o[key];}catch(_){return false;}
     return o[key]===original;});
   return o[key]===wrap;
 }
 try{
   good=witness(origin,(self,args)=>{
     if(self!==origin||args[0]!==display||args[1]!==origin||args[2]!==view||sceneFrame!==null||display.getRenderTarget?.()!==null)good=false;
     else sceneFrame=display.info?.render?.frame;
   });
   for(const part of parts){
     if(!good)break;
     let submitted=null;
     const matches=(self,args)=>self===part.mesh&&args[0]===display&&args[1]===origin&&args[2]===view&&
       args[3]===part.geometry&&args[4]===part.material&&fullWaterPart(part,args[5])&&display.getRenderTarget?.()===null;
     good=witness(part.mesh,(self,args)=>{
       if(!good||direct.length||submitted!==null||!matches(self,args)){good=false;return;}
       const frame=info.render.frame;
       // This Three build calls info.update immediately after drawArrays or
       // drawElements, before renderBufferDirect can restore transient state.
       // Observe only the current part, never replace the renderer or GL calls.
       good=witness(info,(counter,[count,mode,instances])=>{
         const mask=gl.getParameter(gl.COLOR_WRITEMASK);
         if(counter!==info||submitted!==null||frame!==info.render.frame||mode!==gl.TRIANGLES||
            count!==part.count||instances!==1||!matches(self,args)||mask?.length!==4||!mask.every(Boolean)||
            gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null)good=false;
         else submitted=frame;
       },'update',direct);
     },'onBeforeRender')&&witness(part.mesh,(self,args)=>{
       const restore=direct.pop();
       if(!restore?.()||submitted!==info.render.frame||!matches(self,args))good=false;
       else frames.push(submitted);
     });
   }
 }catch(_){good=false;}
 return ()=>{
   // An exception or a missing after callback must not leak the local probe.
   for(const restore of direct)restore();
   for(const restore of restores.reverse())if(!restore())good=false;
   return good&&!direct.length&&frames.length===parts.length&&frames.every(f=>f===sceneFrame)?sceneFrame:null;
 };
}
// A held water clip does not run through the ordinary walking pass. Renew
// only its real, completed draw, retaining the exact capture and original
// target, scene, camera, scale, and applied state. A frame counter alone
// must not borrow a submission from another scene or omit the held clip.
function drawWaterTargetHeld(g){
 const r=g.station,p=g.plan,a=p.draw,display=renderer,origin=scene,view=camera,rect=microscopeObjectiveRect(),
   surface=forceReadSurface(display),prior=waterTargetDraw,q=g.live;
 waterTargetDraw=null;
 if(!waterTargetSameHost(g,surface,rect)||!prior||prior.state!==g.seen||
    prior.surface.frame!==surface.frame||prior.gl!==surface.gl||prior.surface.layout!==surface.layout||
    prior.scene!==origin||prior.camera!==view||prior.box!==rect.key){stopWaterTarget();return;}
 const finish=watchWaterClip(display,origin,view,a.parts);
 let frame;
 try{display.render(origin,view);}catch(_){stopWaterTarget();return;}
 finally{frame=finish();}
 const shown=forceReadSurface(display);
 if(!shown||shown.frame<=surface.frame||shown.frame!==frame||q!==g.live||
    !waterTargetSameHost(g,shown,microscopeObjectiveRect())||
    !dayDrawCommitted(display,origin,surface.gl,surface.frame)){stopWaterTarget();return;}
 waterTargetDraw={r,parts:a.parts,scene:origin,camera:view,gl:shown.gl,surface:shown,box:rect.key,state:q,
   world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
 g.seen=q;
}
function commitWaterTarget(g,e,up){
 if(e.pointerId!==g.id||e.pointerType!==g.plan.type||!Number.isFinite(e.timeStamp)||e.timeStamp<g.lastPointerTime)return;
 // A second mouse button is reported as a move. Revoke immediately:
 // its later left-button release cannot finish the cancelled gesture.
 const held=p=>p.buttons===1&&(p.button===-1||p.button===0);
 if(e.isPrimary!==true||!root.hasPointerCapture?.(g.id)||(up?e.button!==0||e.buttons!==0:!held(e))){stopWaterTarget();return;}
 try{
   for(const p of e.getCoalescedEvents?.()??[]){
     if(p?.pointerId===g.id&&p.pointerType===g.plan.type&&p.isPrimary===true&&Number.isFinite(p.timeStamp)&&
        p.timeStamp>=g.lastPointerTime&&p.timeStamp<=e.timeStamp&&!held(p)){stopWaterTarget();return;}
   }
 }catch(_){stopWaterTarget();return;}
 const r=g.station,d=waterTargetPresented(r,e),a=g.plan.draw;
 if(!d||!waterTargetSameHost(g)||d.state!==g.seen||d.scene!==a.scene||d.camera!==a.camera||d.gl!==a.gl||d.box!==a.box||
    !d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live){
   stopWaterTarget();return;
 }
 g.lastPointerTime=e.timeStamp;
 if(!g.active&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<1.25)return;
 const cast=screenRay(e),value=cast&&g.plan.sample(cast.ray);g.active=true;
 if(!Number.isInteger(value)){stopWaterTarget();return;}
 if(value!==g.live.target){g.live=r.session.dispatch('target',value);paintRoom(r,g.live);}
}
// The single room lesson owns every angle. The ticket below only proves
// which real face, scene, camera and frame the teacher actually saw.
let cubeFoldDraw=null;
let cubeNear=null,cubeNearOnCanvas=false;
function cubeView(r){return cubeNear?.room===r&&inspectionRoom===r?cubeNear.driver.eye:camera;}
function cubeNearOwns(r){return !!cubeNear&&cubeNear.room===r&&inspectionRoom===r&&r.cubeLooking===true;}
function cubeFoldScope(r){
 const near=cubeNearOwns(r);
 return r?.mathTool!=='fraction'&&r?.stationId==='math'&&physicalRoom===r&&!!r.stage?.planFold&&r.stage.active.visible&&
   closeToBench()&&r.controls?.element.hidden===false&&!roomTransit&&!path.length&&(!inspectionRoom||near&&cubeNear.driver.ready())&&
   (!cubeNearOnCanvas||near)&&!opticalBenchImageOnCanvas&&!busy()&&!document.hidden&&!$('destinations').open;
}
// Automatic demonstration owns only the fixed original six faces, never
// the editable workshop or its check/save authority. Preview the next exact
// integer angle; the original session advances only after that same draw.
let cubePlayback=null,cubePlayDraw=null,cubePlayTrial=null,cubePlayPageActive=true;
const cubePlayTarget=r=>r.session.getState().angleDegrees===90?0:r.session.getState().angleDegrees===0?90:r.cubePlayTarget===0?0:90;
function cubePlayScope(r){
 return cubePlayPageActive&&r?.mathTool==='cube'&&cubeFoldScope(r)&&
  r.session.getState().mode!=='workshop'&&!inspectionRoom&&!drag&&!screenDrag&&
  !optionallyReduced.matches&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&
  root.isConnected!==false&&canvas.isConnected!==false&&lensRecordCanvasVisible()&&
  !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
  cubePlayMounted(r.stage.active,scene);
}
function cubePlayMounted(node,origin){
 for(let p=node;p;p=p.parent)if(p===origin)return true;return false;
}
function cubePlayPart(m,eye,origin){
 const g=m?.geometry,p=g?.attributes?.position,i=g?.index,mat=m?.material;
 if(!m?.isMesh||!p?.count||!mat||Array.isArray(mat)||!worldVisible(m)||!eye.layers.test(m.layers)||
  !cubePlayMounted(m,origin)||mat.visible===false||mat.colorWrite===false||mat.transparent||!(mat.opacity>=.98)||
  g.drawRange.start!==0||g.drawRange.count<(i?.count??p.count))return null;
 return {m,g,p,i,mat,pv:p.version,iv:i?.version,count:i?.count??p.count,matrix:m.matrixWorld.clone()};
}
function cubePlaySamePart(a,eye,origin){
 const b=cubePlayPart(a.m,eye,origin);
 return !!b&&b.g===a.g&&b.p===a.p&&b.i===a.i&&b.mat===a.mat&&b.pv===a.pv&&b.iv===a.iv&&
  b.count===a.count&&b.matrix.equals(a.matrix);
}
function cubePlayInside(a,eye){
 const box=a.g.boundingBox,T=window.THREE;if(!box||box.isEmpty())return false;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const p=new T.Vector3(x,y,z).applyMatrix4(a.matrix).project(eye);
  if(![p.x,p.y,p.z].every(Number.isFinite)||Math.abs(p.x)>=1||Math.abs(p.y)>=1||Math.abs(p.z)>=1)return false;
 }
 return true;
}
function cubePlayReceipt(r,d=cubePlayDraw){
 if(!d||d.r!==r||!cubePlayScope(r)||d.state!==r.session.getState()||r.stage.view()?.angle!==d.state.angleDegrees||
  d.display!==renderer||d.origin!==scene||d.eye!==camera||!d.world.equals(camera.matrixWorld)||!d.lens.equals(camera.projectionMatrix))return false;
 const s=sensorSurface(renderer);return !!s&&s.gl===d.surface.gl&&s.layout===d.surface.layout&&s.frame===d.surface.frame&&
  d.parts.every(p=>cubePlaySamePart(p,camera,scene));
}
function cubePlayUnhook(d){
 if(!d)return;
 for(const [m,old,fn] of d.hooks)if(m.onAfterRender===fn)m.onAfterRender=old;
 d.hooks.length=0;
}
function stopCubePlayback(retire=true){
 const x=cubePlayback,d=cubePlayTrial,r=x?.room??d?.r??cubePlayDraw?.r;
 cubePlayback=null;cubePlayTrial=null;
 cubePlayUnhook(d);
 // A dropped preview never becomes a session angle. If an explicit manual
 // action has already applied a different state, leave that action alone.
 if(d?.changed&&d.r.session.getState()===d.state)d.r.stage.update(d.state);
 if(retire)cubePlayDraw=null;
 if(r)r.controls?.setPlayback?.(!retire&&cubePlayReceipt(r),false,cubePlayTarget(r));
}
function toggleCubePlayback(r){
 if(cubePlayback?.room===r){stopCubePlayback(false);return true;}
 if(!cubePlayReceipt(r))return false;
 const target=cubePlayTarget(r),state=r.session.getState();
 if(target===state.angleDegrees)return false;
 r.cubePlayTarget=target;cubePlayback={room:r,state,target,at:performance.now(),credit:0};
 r.controls?.setPlayback?.(true,true,target);return true;
}
function prepareCubePlayback(r,display,origin,eye,t,fold){
 const prior=cubePlayDraw;cubePlayDraw=null;
 if(!fold||fold.r!==r||!cubePlayScope(r)||display!==renderer||origin!==scene||eye!==camera){
  if(cubePlayback||prior)stopCubePlayback();if(r?.mathTool==='cube')r.controls?.setPlayback?.(false,false);return null;
 }
 const surface=sensorSurface(display),state=r.session.getState(),x=cubePlayback;
 if(!surface||surface.frame!==fold.before||!Number.isFinite(t)||
  x&&(x.room!==r||x.state!==state||!prior||prior.state!==state||prior.surface.gl!==surface.gl||
   prior.surface.layout!==surface.layout||prior.surface.frame!==surface.frame||
   t<x.at||t-x.at>160||!prior.world.equals(eye.matrixWorld)||!prior.lens.equals(eye.projectionMatrix))){
  stopCubePlayback();r.controls.setPlayback(false,false);return null;
 }
 let angle=state.angleDegrees,credit=0;
 if(x){
  credit=x.credit+(t-x.at)*.045;const steps=Math.floor(credit);
  angle+=Math.sign(x.target-angle)*Math.min(steps,Math.abs(x.target-angle));credit-=steps;
 }
 const changed=angle!==state.angleDegrees;
 if(changed&&!r.stage.update(angle)){stopCubePlayback();return null;}
 const v=r.stage.view();
 if(v.angle!==angle||v.pose?.angleDeg!==angle||v.faces?.length!==6||
  new Set(v.faces.map(m=>m.userData.faceId)).size!==6){
  if(changed)r.stage.update(state);stopCubePlayback();return null;
 }
 r.stage.active.updateWorldMatrix(true,true);
 const parts=v.faces.map(m=>cubePlayPart(m,eye,origin));
 if(parts.some(a=>!a||!cubePlayInside(a,eye))){
  if(changed)r.stage.update(state);stopCubePlayback();r.controls.setPlayback(false,false);return null;
 }
 const d={r,state,changed,angle,credit,x,display,origin,eye,surface,
  world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),parts,hooks:[],seen:new Set()};
 cubePlayTrial=d;
 for(const a of parts){
  const m=a.m,old=m.onAfterRender,fn=function(renderer,scene,camera,geometry,material,...rest){
   if(this===m&&renderer===display&&scene===origin&&camera===eye&&geometry===a.g&&material===a.mat&&
    cubePlaySamePart(a,eye,origin))d.seen.add(m);
   return old?.call(this,renderer,scene,camera,geometry,material,...rest);
  };
  d.hooks.push([m,old,fn]);m.onAfterRender=fn;
 }
 return d;
}
function finishCubePlayback(d,fold,t){
 if(!d)return;
 cubePlayUnhook(d);
 if(cubePlayTrial!==d){if(d.changed)fold.state=null;return;}
 const {r,x}=d,s=sensorSurface(d.display),v=r.stage.view();
 if(!cubePlayScope(r)||cubePlayback!==x||d.state!==r.session.getState()||
  d.display!==renderer||d.origin!==scene||d.eye!==camera||!s||s.gl!==d.surface.gl||s.layout!==d.surface.layout||
  s.frame!==d.surface.frame+1||!dayDrawCommitted(d.display,d.origin,s.gl,d.surface.frame)||
  !d.world.equals(d.eye.matrixWorld)||!d.lens.equals(d.eye.projectionMatrix)||
  v.angle!==d.angle||v.faces?.length!==6||d.seen.size!==6||
  d.parts.some(a=>!d.seen.has(a.m)||!v.faces.includes(a.m)||!cubePlaySamePart(a,d.eye,d.origin))){
  if(d.changed)fold.state=null;stopCubePlayback();r.controls.setPlayback(false,false);return;
 }
 cubePlayTrial=null;
 let state=d.state;
 if(d.changed){
  state=r.session.dispatch('angle',d.angle);
  if(state.angleDegrees!==d.angle){fold.state=null;r.stage.update(state);stopCubePlayback();r.controls.setPlayback(false,false);return;}
  paintRoom(r,state);fold.state=state;
 }
 cubePlayDraw={...d,state,surface:s};
 if(x){x.state=state;x.at=t;x.credit=d.credit;if(state.angleDegrees===x.target)cubePlayback=null;}
 r.controls.setPlayback(true,cubePlayback?.room===r,cubePlayTarget(r));
}
let cubeSwapTrial=null;
function cubeSwapUnhook(p=cubeSwapTrial){
 if(!p)return;
 if(p.display.renderBufferDirect===p.directHook)p.display.renderBufferDirect=p.directOld;
 for(const [m,old,hook] of p.hooks)if(m.onAfterRender===hook)m.onAfterRender=old;
 if(p.origin.onAfterRender===p.sceneHook)p.origin.onAfterRender=p.sceneOld;
 if(cubeSwapTrial===p)cubeSwapTrial=null;
}
function retireCubeSwap(r){
 if(r?.stationId!=='math')return false;
 if(cubeSwapTrial?.r===r)cubeSwapUnhook();
 const armed=r.controls?.cancelSwap?.()===true;
 if(screenDrag?.station===r&&screenDrag.plan.kind==='cubeLayout'&&screenDrag.plan.swap)clearScreenDrag();
 return armed;
}
function cubeSwapSame(a,p){
 return a?.m.userData.faceId===a.id&&a.m.material.depthTest!==false&&a.m.material.depthWrite!==false&&
  p.r.stage.view()?.faces?.includes(a.m)&&cubePlaySamePart(a,p.view,p.origin);
}
function cubeSwapCapture(d,physical){
 const r=d.r,from=r.controls?.swapIntent?.();if(!from)return;
 r.stage.active.updateWorldMatrix(true,true);
 const parts=(physical?.faces??[]).map(m=>{const a=cubePlayPart(m,d.view,d.origin);
   return a&&m.material.depthTest!==false&&m.material.depthWrite!==false?{...a,id:m.userData.faceId}:null;}).filter(Boolean);
 if(parts.length!==6||new Set(parts.map(a=>a.id)).size!==6||!parts.some(a=>a.id===from)||typeof d.display.renderBufferDirect!=='function'){
   retireCubeSwap(r);return;
 }
 const p={r,from,view:d.view,origin:d.origin,display:d.display,frame:d.before+1,parts,
  byId:new Map(parts.map(a=>[a.id,a])),byObject:new Map(parts.map(a=>[a.m,a])),
  seen:new Set(),direct:new Set(),hooks:[],sceneOld:d.origin.onAfterRender,directOld:d.display.renderBufferDirect,sceneEnded:false};
 cubeSwapTrial=p;d.swapProof=p;
 const current=()=>cubeSwapTrial===p&&p.display.info.render.frame===p.frame;
 p.directHook=function(c,s,g,m,o,group){
  const a=p.byObject.get(o),before=p.display.info.render.triangles,valid=current()&&a&&this===p.display&&c===p.view&&s===p.origin&&g===a.g&&m===a.mat&&cubeSwapSame(a,p);
  const result=p.directOld.apply(this,arguments);
  if(valid&&current()&&Number.isFinite(before)&&p.display.info.render.triangles>before&&cubeSwapSame(a,p))p.direct.add(o);
  return result;
 };
 p.display.renderBufferDirect=p.directHook;
 for(const a of parts){const m=a.m,old=m.onAfterRender,hook=function(renderer,scene,camera,geometry,material,...rest){
   old?.call(this,renderer,scene,camera,geometry,material,...rest);
   if(current()&&renderer===p.display&&scene===p.origin&&camera===p.view&&geometry===a.g&&material===a.mat&&p.direct.has(m)&&cubeSwapSame(a,p))p.seen.add(m);
  };p.hooks.push([m,old,hook]);m.onAfterRender=hook;
 }
 p.sceneHook=function(renderer,scene,camera,...rest){p.sceneOld?.call(this,renderer,scene,camera,...rest);if(current()&&renderer===p.display&&scene===p.origin&&camera===p.view)p.sceneEnded=true;};
 p.origin.onAfterRender=p.sceneHook;
}
function cubeSwapPartPresented(p,id){
 const a=p.byId.get(id);return !!a&&p.direct.has(a.m)&&p.seen.has(a.m)&&cubeSwapSame(a,p);
}
function cubeSwapPresented(r,from,to){
 const d=cubeFoldDraw,p=d?.swapProof;
 return !!p&&p.r===r&&p.from===from&&r.controls?.swapIntent?.()===from&&p.sceneEnded&&p.frame===d.seq&&
   cubeWorkshopPresented(r)&&cubeSwapPartPresented(p,from)&&cubeSwapPartPresented(p,to);
}
function cubeSwapSurfaceTop(e){const top=document.elementFromPoint?.(e.clientX,e.clientY);return top===root||top===renderer?.domElement;}
function cubeFoldFrame(r,view,display,origin){
 if(cubeSwapTrial)retireCubeSwap(cubeSwapTrial.r);
 cubeFoldDraw=null;if(!cubeFoldScope(r)||view!==cubeView(r)||display!==renderer||origin!==scene){retireCubeSwap(r);return null;}
 const state=r.session.getState(),physical=r.stage.view?.();
 if(state.mode==='workshop'&&(physical?.mode!=='workshop'||physical.pose!==state.pose||!physical.workshop?.visible)){retireCubeSwap(r);return null;}
 const s=sensorSurface(display),rect=s&&microscopeObjectiveRect();if(!rect){retireCubeSwap(r);return null;}
 const d={r,view,display,origin,gl:s.gl,layout:s.layout,before:s.frame,rect:rect.v,state,
   world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
 cubeSwapCapture(d,physical);return d;
}
function presentCubeFold(d){
 const proof=d?.swapProof;if(proof)cubeSwapUnhook(proof);
 if(!d||!cubeFoldScope(d.r)||d.state!==d.r.session.getState()||!dayDrawCommitted(d.display,d.origin,d.gl,d.before)){retireCubeSwap(d?.r??physicalRoom);return;}
 const s=sensorSurface(d.display);
 if(!s||s.gl!==d.gl||s.layout!==d.layout||s.frame===d.before||!d.world.equals(d.view.matrixWorld)||!d.lens.equals(d.view.projectionMatrix)){retireCubeSwap(d.r);return;}
 if(proof&&(!proof.sceneEnded||proof.frame!==s.frame||!cubeSwapPartPresented(proof,proof.from))){d.swapProof=null;retireCubeSwap(d.r);}
 d.seq=s.frame;cubeFoldDraw=d;
 if(screenDrag?.plan.kind==='cubeFace'&&screenDrag.station===d.r&&screenDrag.live===d.state)screenDrag.seen=d.state;
}
function actualCubeFold(r,e){
 const d=cubeFoldDraw,view=cubeView(r);if(!d||!cubeFoldScope(r)||d.r!==r||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
   d.view!==view||d.display!==renderer||d.origin!==scene||!d.world.equals(view.matrixWorld)||!d.lens.equals(view.projectionMatrix))return null;
 const s=sensorSurface(renderer),top=document.elementFromPoint?.(e.clientX,e.clientY),v=d.rect;
 return s&&s.gl===d.gl&&s.layout===d.layout&&s.frame===d.seq&&e.clientX>=v.left&&e.clientY>=v.top&&
   e.clientX<v.left+v.width&&e.clientY<v.top+v.height&&(!top||root.contains(top))?d:null;
}
function cubeFoldPlan(r,e){
 const d=actualCubeFold(r,e);if(!d||d.state!==r.session.getState()){if(e.type==='pointerdown')retireCubeSwap(r);return null;}
 const probeOnly=e.type!=='pointerdown';
 if(!probeOnly&&(e.button!==0||e.buttons!==1||!e.isPrimary||!Number.isFinite(e.timeStamp)))return null;
 if(d.state.mode==='workshop'){
   const hit=r.stage.pickWorkshop(d.state,{camera:d.view,scene:d.origin,rect:d.rect,x:e.clientX,y:e.clientY}),swap=r.controls?.swapIntent?.();
   if(swap&&!probeOnly){
     const move=flowerPetalTravel(e,e.pointerId,e.pointerType,e.timeStamp,e.clientX,e.clientY,'down');
     if(!hit||!cubeSwapSurfaceTop(e)||document.hasFocus?.()===false||move===null||move>=5||
        hit.kind==='tile'&&hit.id!=='A'&&hit.id!==swap&&!cubeSwapPresented(r,swap,hit.id)){retireCubeSwap(r);return null;}
   }
   return hit?{kind:'cubeLayout',draw:d,hit,type:e.pointerType,at:e.timeStamp,...(swap?{swap}:{})}:null;
 }
 const p=r.stage.planFold(d.state,{camera:d.view,scene:d.origin,rect:d.rect,x:e.clientX,y:e.clientY,probeOnly});
 return p?{...p,kind:'cubeFace',draw:d,type:e.pointerType,at:e.timeStamp}:null;
}
function cubeWorkshopPresented(r){
 const d=cubeFoldDraw,view=cubeView(r);
 if(!d||!cubeFoldScope(r)||d.r!==r||d.state!==r.session.getState()||
   d.view!==view||d.display!==renderer||d.origin!==scene||!d.world.equals(view.matrixWorld)||!d.lens.equals(view.projectionMatrix))return false;
 const s=sensorSurface(renderer);
 return !!s&&s.gl===d.gl&&s.layout===d.layout&&s.frame===d.seq;
}
// Near observation has its own capture and draw authority. It shares the
// actual native stage and scene, never the original Walker's coordinates.
function clearCubeNearPress(){
 const p=cubeNear?.press;if(!p)return;
 cubeNear.press=null;root.classList.remove('screen-grabbing');
 if(root.hasPointerCapture?.(p.id))root.releasePointerCapture(p.id);
}
function cancelCubeNear(){
 const x=cubeNear;if(!x)return false;
 clearCubeNearPress();cubeNear=null;cubeFoldDraw=null;x.driver.cancel();x.room.cubeLooking=false;
 if(inspectionRoom===x.room)inspectionRoom=null;
 x.room.controls?.setObservation(false,false);keys.clear();last=null;return true;
}
function requestCubeNearReturn(){
 if(!cubeNear)return false;
 clearCubeNearPress();cubeFoldDraw=null;
 const ok=cubeNear.driver.requestReturn();if(ok)cubeNear.room.controls?.setObservation(true,false);
 return ok;
}
function toggleCubeNear(r){
 if(cubeNearOwns(r))return requestCubeNearReturn();
 if(cubeNear||inspectionRoom||drag||screenDrag||!cubeFoldScope(r)||!cubeWorkshopPresented(r))return false;
 const q=r.session.getState();
 if(q.mode!=='workshop'||q.edit!=='mark'||!q.analysis.valid||q.angleDegrees!==90)return false;
 const driver=r.stage.createObservation?.(camera);if(!driver)return false;
 keys.clear();last=null;cubeFoldDraw=null;cubeNear={room:r,driver,press:null};
 inspectionRoom=r;r.cubeLooking=true;r.controls.setObservation(true,false);root.focus({preventScroll:true});return true;
}
function drawCubeNear(r,dt){
 const x=cubeNear,rect=root.getBoundingClientRect(),gl=dayCanvasWitness(renderer);
 if(!cubeNearOwns(r)||!gl||!(rect.width>0&&rect.height>0)||!r.stage.active.visible||
    r.session.getState().angleDegrees!==90||r.session.getState().mode!=='workshop'){cancelCubeNear();return false;}
 const frame=x.driver.frame(Math.min(.12,dt),rect);
 if(frame.done){cancelCubeNear();return false;}
 const view=frame.view,display=renderer,origin=scene,d=frame.ready?cubeFoldFrame(r,view,display,origin):null,before=display.info?.render?.frame;
 try{display.render(origin,view);}
 catch(_){cancelCubeNear();return false;}
 if(!dayDrawCommitted(display,origin,gl,before)){cancelCubeNear();return false;}
 cubeNearOnCanvas=true;
 if(d)presentCubeFold(d);
 r.controls.setObservation(true,frame.ready&&cubeWorkshopPresented(r));return true;
}
function startCubeNear(e){
 const x=cubeNear;if(!x)return false;e.preventDefault();
 if(x.press||!x.driver.ready()||!e.isPrimary||e.button!==0||e.buttons!==1||!Number.isFinite(e.timeStamp))return true;
 const d=actualCubeFold(x.room,e),state=x.room.session.getState();
 if(!d||d.state!==state)return true;
 const hit=x.room.stage.pickWorkshop(state,{camera:d.view,rect:d.rect,scene:d.origin,x:e.clientX,y:e.clientY});
 try{root.setPointerCapture(e.pointerId);}catch(_){return true;}
 x.press={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,hit,state,moved:false};
 root.classList.add('screen-grabbing');root.focus({preventScroll:true});return true;
}
function moveCubeNear(e){
 const x=cubeNear;if(!x)return false;e.preventDefault();const p=x.press;
 if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time)return true;
 if(!e.isPrimary||p.type!==e.pointerType||e.buttons!==1||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
    !root.hasPointerCapture?.(p.id)){clearCubeNearPress();return true;}
 const dx=e.clientX-p.x,dy=e.clientY-p.y;p.time=e.timeStamp;
 if(!p.moved&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<5)return true;
 p.moved=true;p.x=e.clientX;p.y=e.clientY;cubeFoldDraw=null;
 x.driver.rotate(-dx*Math.PI/180,dy*Math.PI/180);return true;
}
function endCubeNear(e,type){
 const x=cubeNear;if(!x)return false;e.preventDefault();const p=x.press;
 if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time||type==='lostpointercapture'&&root.hasPointerCapture?.(p.id))return true;
 const state=x.room.session.getState(),d=type==='pointerup'&&!p.moved&&e.isPrimary&&e.pointerType===p.type&&e.button===0&&e.buttons===0&&
   Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<5&&root.hasPointerCapture?.(p.id)&&state===p.state?actualCubeFold(x.room,e):null;
 const hit=d&&d.state===state?x.room.stage.pickWorkshop(state,{camera:d.view,rect:d.rect,scene:d.origin,x:e.clientX,y:e.clientY}):null;
 clearCubeNearPress();if(hit?.kind==='tile'&&p.hit?.kind==='tile'&&hit.id===p.hit.id&&state.edit==='mark')
   paintRoom(x.room,x.room.session.dispatch('mark',hit.id));
 return true;
}
function cubeNearKey(e,k){
 const x=cubeNear;if(!x)return false;
 if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return true;
 if(k==='escape'){e.preventDefault();requestCubeNearReturn();root.focus({preventScroll:true});return true;}
 if(e.target?.matches('input,select,textarea,button,[contenteditable]'))return true;
 const axis={arrowleft:[-.16,0],arrowright:[.16,0],arrowup:[0,.16],arrowdown:[0,-.16]}[k];
 if(axis){e.preventDefault();clearCubeNearPress();cubeFoldDraw=null;x.driver.rotate(...axis);}
 else if(actionKeys.has(k))e.preventDefault();return true;
}
function moveCubeLayout(g,e,up){
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.pointerTime||!e.isPrimary||e.pointerType!==g.plan.type||
   !root.hasPointerCapture?.(g.id)||(up?e.button!==0||e.buttons!==0:e.buttons!==1))return false;
 const r=g.station,a=g.plan.draw,d=actualCubeFold(r,e),state=r.session.getState();
 if(!d||d.state!==a.state||state!==a.state||a.gl!==d.gl||a.layout!==d.layout||
   !d.world.equals(a.world)||!d.lens.equals(a.lens))return false;
 const start=g.plan.hit,hit=r.stage.pickWorkshop(state,{camera:d.view,scene:d.origin,rect:d.rect,x:e.clientX,y:e.clientY});
 if(g.plan.swap){
   const travel=flowerPetalTravel(e,g.id,g.plan.type,g.pointerTime,g.x,g.y,up?'up':'move'),from=g.plan.swap;
   if(travel===null||travel>=5||!cubeSwapSurfaceTop(e)||document.hasFocus?.()===false||r.controls?.swapIntent?.()!==from||
      hit?.kind!=='tile'||start.kind!=='tile'||hit.id!==start.id||
      hit.id!=='A'&&hit.id!==from&&!cubeSwapPresented(r,from,hit.id))return false;
   g.pointerTime=e.timeStamp;
   if(!up)return true;
   if(hit?.kind==='tile'&&start.kind==='tile'&&hit.id===start.id&&hit.id!=='A'&&hit.id!==from){
     const next=r.session.dispatch('swap',{from,to:hit.id});if(next!==state)paintRoom(r,next);
   }
   return true;
 }
 g.pointerTime=e.timeStamp;
 if(!up){r.stage.previewWorkshop(start,hit);return true;}
 r.stage.clearWorkshopPreview();
 if(!hit)return false;
 const tap=Math.hypot(e.clientX-g.x,e.clientY-g.y)<5;
 let next=state;
 if(state.edit==='mark'&&tap&&start.kind==='tile'&&hit.kind==='tile'&&hit.id===start.id)
   next=r.session.dispatch('mark',hit.id);
 else if(state.edit==='place'&&state.angleDegrees===0){
   if(start.kind==='tile'&&start.id!=='A'&&hit.kind==='cell')
     next=r.session.dispatch('move',{id:start.id,x:hit.x,y:hit.y});
   else if(tap&&start.kind==='tile'&&hit.kind==='tile'&&start.id===hit.id&&hit.id!=='A')
     next=r.session.dispatch('tile',hit.id);
   else if(tap&&start.kind==='cell'&&hit.kind==='cell'&&start.x===hit.x&&start.y===hit.y&&state.tile)
     next=r.session.dispatch('move',{id:state.tile,x:hit.x,y:hit.y});
 }
 if(next!==state)paintRoom(r,next);
 return true;
}
function moveCubeFold(g,e,up){
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.pointerTime)return false;
 if(!e.isPrimary||e.pointerType!==g.plan.type||!root.hasPointerCapture?.(g.id)||
   (up?e.button!==0||e.buttons!==0:e.buttons!==1))return false;
 const r=g.station,a=g.plan.draw,d=actualCubeFold(r,e);
 if(!d||a.gl!==d.gl||a.layout!==d.layout||!d.world.equals(a.world)||!d.lens.equals(a.lens)||r.session.getState()!==g.live)return false;
 g.pointerTime=e.timeStamp;
 // Browsers may coalesce a whole drag between two paints. Continue only
 // under the SAME last-presented pose; independent writes cannot claim the
 // ticket. On cancellation roll back to that pose, not an unseen preview.
 if(d.state!==g.seen)return false;
 const angle=g.plan.sample(e.clientX,e.clientY,g.live.angleDegrees);
 if(angle===null)return false;
 if(angle!==g.live.angleDegrees){g.live=r.session.dispatch('angle',angle);paintRoom(r,g.live);}
 return true;
}
function getScreenGrab(e){
 if(tableOwns(physicalRoom))return null;
 const r=physicalRoom;
 if(!r||!closeToBench()||!r.controls||r.controls.element.hidden||!r.session)return null;
 if(microscopeNear?.owns(r))return microscopeNear.ready(r,e)?microscopeTraversePlan(r,e):null;
 if(r.stationId==='math')return cubeFoldPlan(r,e);
 if(r.labName==='双水箱')return waterTargetPlan(r,e);
 if(r.labName==='倒扣杯')return typeof r.stage?.planCupLift==='function'&&typeof cupLiftPlan==='function'?cupLiftPlan(r,e):null;
 if(r.stationId==='physics-lens'){
   const pointer=screenRay(e);if(!pointer)return null;
   return window.ScienceLensRailGrab?.plan(window.THREE,{stage:r.stage,raycaster:pointer,rules:window.ImagingParameters,
     params:r.session.getState().params,opaqueRoots:[campus.root]})??null;
 }
 if(r.labName!=='三棱镜色散'&&r.labName!=='植物细胞显微镜'&&r.labName!=='地球自转与昼夜')return null;
 const pointer=screenRay(e);if(!pointer)return null;
 if(r.labName==='地球自转与昼夜'){
   const initialHour=r.session.getState().referenceHour;
   if(!Number.isFinite(initialHour))return null;
   const draw=r.stage.clockWheel&&earthWheelImage(r,e);
   const plan=window.ScienceLiveEarthGrab?.plan(window.THREE,{stage:r.stage,raycaster:pointer,opaqueRoots:[campus.root],initialHour,allowWheel:!!draw,warmWheel:e.type==='pointerdown'});
   if(plan?.kind!=='earthHour'||plan.origin!==initialHour||typeof plan.sample!=='function')return null;
   return plan.wheel===true?{...plan,draw,at:e.timeStamp,type:e.pointerType}:plan;
 }
 if(r.labName==='植物细胞显微镜'){
   const sample=microscopeSamplePick(r,e);
   if(sample)return {kind:'microscopeSample',...sample,at:e.timeStamp,type:e.pointerType};
   const light=microscopeLightPlan(r,e);
   if(light)return light;
   const focus=microscopeFocusPlan(r,e);if(focus)return focus;
   const traverse=microscopeTraversePlan(r,e);if(traverse)return traverse;
   if(r.stage.isTraverseNearest?.(pointer,scene))return null;
   const plan=window.ScienceMicroscopeSlideGrab?.plan(window.THREE,{stage:r.stage,core:window.MicroscopeCore,raycaster:pointer,opaqueRoots:[campus.root]});
   if(!plan)return null;
   const state=r.session.getState();
   return {kind:'slide',origin:{x:state.x,y:state.y},sample:plan.sample};
 }
 const source=typeof prismSourcePlan==='function'&&prismSourcePlan(r,e);
 return source||prismScreenPlan(r,e)||null;
}
const filterPaperTap=window.ScienceFilterPaperTap;
// Only the dry-filter-paper scene tap uses this ordered, complete packet.
// Other actions sharing ScienceFilterPaperTap retain their original contract.
function dryPaperPacket(ticket,e,phase){
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){filterPaperTap.cancel(ticket);return false;}
 const packet={pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,
   button:e.button,buttons:e.buttons,altKey:e.altKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,
   clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp,getCoalescedEvents:()=>samples};
 if(!lensRailPacket(packet,ticket.id,ticket.type,ticket.at,phase)){filterPaperTap.cancel(ticket);return false;}
 // Preserve the original cumulative four-pixel limit even when the outer
 // sample is back where it started. Validate the whole packet first.
 for(const p of samples)filterPaperTap.move(ticket,p);
 filterPaperTap.move(ticket,e);ticket.at=e.timeStamp;
 return true;
}
// A native data card owns one real primary short-touch path, not just
// the last coordinates reported by a coalesced pointer event. Its existing
// modifier behavior and the other FilterPaperTap actions are unchanged.
function sensorCardInput(ticket,e,phase){
 const rect=root.getBoundingClientRect();
 const plain=p=>p&&p.pointerId===ticket.id&&p.pointerType===ticket.type&&p.isPrimary===true&&
   [p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)&&p.clientX>=rect.left&&p.clientX<rect.left+rect.width&&
   p.clientY>=rect.top&&p.clientY<rect.top+rect.height;
 const held=p=>plain(p)&&(p.button===-1||p.button===0)&&p.buttons===1;
 if(!['mouse','pen','touch'].includes(ticket.type)||!Number.isFinite(ticket.at)||
    !(rect.width>0&&rect.height>0)||!plain(e)||e.timeStamp<ticket.at||
    (phase==='down'?(e.button!==0||e.buttons!==1):phase==='up'?(e.button!==0||e.buttons!==0):!held(e)))return false;
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 if(!Array.isArray(samples))return false;
 let t=ticket.at;
 for(const p of samples){if(!held(p)||p.timeStamp<t||p.timeStamp>e.timeStamp)return false;t=p.timeStamp;}
 if(phase!=='move'){
  const layer=document.elementFromPoint?.(e.clientX,e.clientY);
  if(layer!==root&&layer!==canvas)return false;
 }
 // Validate all samples before mutating the original cumulative slop.
 for(const p of samples)filterPaperTap.move(ticket,p);
 filterPaperTap.move(ticket,e);ticket.at=e.timeStamp;
 return true;
}
function paperTarget(e,r,state){
 if(!r||r.labName!=='过滤'||!closeToBench()||!r.controls||r.controls.element.hidden||
    state?.paperExchangeAllowed!==true)return null;
 const box=root.getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>=box.left+box.width||e.clientY<box.top||e.clientY>=box.top+box.height)return null;
 const raycaster=screenRay(e);if(!raycaster)return null;
 return r.stage?.pickPaper?.(raycaster,{opaqueRoots:[campus.root],state})??null;
}
function throughJointTarget(e,r){
 const joint=typeof campus!=='undefined'&&campus?.waterBench?.joint;
 if(jointLiftNeedsSeatFrame||!joint||$('destinations').open||r?.labName!=='双水箱'||r!==physicalRoom||roomTransit||path.length||busy()||
   document.hidden||!inRoom()||!Number.isFinite(e?.clientX)||!Number.isFinite(e?.clientY))return null;
 const b=root.getBoundingClientRect();
 if(e.clientX<b.left||e.clientY<b.top||e.clientX>=b.left+b.width||e.clientY>=b.top+b.height)return null;
 const cast=screenRay(e);return cast?joint.hit(cast,scene):null;
}

// Direct observation of the actual workshop beam, constrained to its existing vertical release path.
// Keep the old short click and the old free-view drag when the first movement is not upward.
let jointLiftReceipt=null,jointLiftNeedsSeatFrame=false;
const jointLiftTop=(x,y)=>{const q=root.ownerDocument.elementFromPoint?.(x,y);return q===root||q===canvas;};
function jointLiftScope(r,p=null){
 const j=campus?.waterBench?.joint,b=j?.beam;
 if(!j?.liftSpan||!j.liftIdentity?.()||r?.labName!=='双水箱'||r!==physicalRoom||!inRoom()||closeToBench()||r.session?.getState().running||
    busy()||$('destinations').open||document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||
    roomTransit||path.length||screenDrag||inspectionRoom||opticalBenchImageOnCanvas||!b?.isMesh||!worldVisible(b)||scene?.getObjectById(b.id)!==b||!forceReadSurface(renderer))return null;
 const c=b.getWorldPosition(new window.THREE.Vector3());if(Math.hypot(pos.x-c.x,pos.z-c.z)>1.10)return null;
 if(p){
  if(p.r!==r||p.j!==j||p.eye!==camera||!root.hasPointerCapture?.(p.id)||p.player[0]!==pos.x||p.player[1]!==pos.z||
     p.layout!==forceReadSurface(renderer)?.layout||!p.world.equals(camera.matrixWorld)||!p.lens.equals(camera.projectionMatrix)||!jointLiftTop(p.x,p.y))return null;
  if(p.ticket)return j.liftTicket()===p.ticket&&document.activeElement===root?j:null;
  if(p.mode==='orbit'||p.mode==='blocked'||j.action()!==p.expect)return null;
 }else if(drag||!j.liftSpan(j.action())&&!j.liftReturning())return null;
 return j;
}
function watchJointLift(j,display,origin,eye,surface){
 const beam=j.beam,g=beam.geometry,index=g.index,posAttr=g.attributes.position,groups=g.groups,materials=beam.material,gl=surface.gl,stats=display.info?.render,undo=[];
 if(!index||!posAttr||!Array.isArray(materials)||groups.length!==2||groups.reduce((n,q)=>n+q.count,0)!==index.count||g.drawRange.start!==0||g.drawRange.count<index.count)return null;
 const pose=beam.matrixWorld.clone(),pv=posAttr.version,iv=index.version,parts=groups.map(q=>({q,m:materials[q.materialIndex],map:materials[q.materialIndex]?.map,count:q.count,start:null,calls:0,done:false}));let active=null,good=true;
 const exact=()=>beam.geometry===g&&beam.material===materials&&g.index===index&&g.attributes.position===posAttr&&index.version===iv&&posAttr.version===pv&&
  g.drawRange.start===0&&g.drawRange.count>=index.count&&beam.matrixWorld.equals(pose)&&worldVisible(beam)&&beam.layers.test(eye.layers);
 const safe=()=>{try{const mask=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);return display.getContext?.()===gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
  display.getRenderTarget?.()===null&&mask?.length===4&&mask.every(Boolean)&&v?.length===4&&v[0]===0&&v[1]===0&&v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight&&
  gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.SCISSOR_TEST)===false&&canvas.width===gl.drawingBufferWidth&&canvas.height===gl.drawingBufferHeight;}catch(_){return false;}};
 const match=a=>{const r=parts.find(x=>x.q===a[5]);return r&&a[0]===display&&a[1]===origin&&a[2]===eye&&a[3]===g&&a[4]===r.m&&
  materials[r.q.materialIndex]===r.m&&r.m.map===r.map&&r.m.visible!==false&&r.m.colorWrite!==false&&r.m.depthWrite!==false&&r.m.depthTest!==false&&exact()?r:null;};
 function wrap(o,k,f){const old=Object.getOwnPropertyDescriptor(o,k),previous=o[k];if(typeof previous!=='function'||old&&!Object.hasOwn(old,'value'))return false;
  const fn=function(...a){return f(this,a,()=>previous.apply(this,a));};try{Object.defineProperty(o,k,old?{...old,value:fn}:{value:fn,writable:true,configurable:true});}catch(_){return false;}
  undo.push(()=>{try{if(o[k]!==fn)return false;if(old)Object.defineProperty(o,k,old);else delete o[k];return o[k]===previous;}catch(_){return false;}});return true;}
 const finish=()=>{for(const f of undo.reverse())if(!f())good=false;undo.length=0;return good&&!active&&exact()&&stats.frame===surface.frame+1&&parts.every(r=>r.done&&r.calls===1);};
 good=wrap(gl,'drawElements',(self,a,run)=>{if(active){const r=active;
  if(self!==gl||r.calls!==0||a[0]!==gl.TRIANGLES||a[1]!==r.count||a[2]!==(index.array.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT)||a[3]!==r.q.start*index.array.BYTES_PER_ELEMENT||!safe()||!exact())good=false;
  r.calls++;}return run();});
 good=wrap(beam,'onBeforeRender',(self,a,run)=>{const v=run(),r=match(a);if(r){if(self!==beam||active||r.start!==null||stats.frame!==surface.frame+1)good=false;active=r;r.start=stats.triangles;}return v;})&&good;
 good=wrap(beam,'onAfterRender',(self,a,run)=>{const r=match(a);if(r){if(self!==beam||active!==r||r.done||r.calls!==1||stats.triangles-r.start!==r.count/3)good=false;r.done=true;active=null;}else if(active)good=false;return run();})&&good;
 if(!good){finish();return null;}return finish;
}
// Only a previously hand-moved beam needs this recovery gate; ordinary taps before a trial are unchanged.
// Recovery can be certified by a real view from anywhere in the original room, not a synthetic near seat.
function jointLiftRecoveryScope(r){
 const j=campus?.waterBench?.joint,b=j?.beam;
 return jointLiftNeedsSeatFrame&&r===physicalRoom&&r?.labName==='双水箱'&&inRoom()&&!busy()&&!$('destinations').open&&!document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&
  !roomTransit&&!path.length&&!inspectionRoom&&!opticalBenchImageOnCanvas&&j?.liftSpan(j.action())&&worldVisible(b)&&scene?.getObjectById(b.id)===b&&forceReadSurface(renderer)?j:null;
}
function prepareJointLiftFrame(r,display,origin,eye){
 jointLiftReceipt=null;const p=drag?.paper?.jointLift??null,j=jointLiftScope(r,p)||jointLiftRecoveryScope(r),surface=j&&forceReadSurface(display);
 if(!surface||origin!==scene||eye!==camera)return null;
 const finish=watchJointLift(j,display,origin,eye,surface);
 return finish?{r,j,display,origin,eye,surface,world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),beam:j.beam.matrixWorld.clone(),
   geometry:j.beam.geometry,materials:j.beam.material,expect:j.action(),ticket:j.liftTicket(),player:[pos.x,pos.z],finish}:null;
}
function presentJointLiftFrame(t,drawn){
 const p=drag?.paper?.jointLift??null,s=t&&forceReadSurface(t.display);
 if(t&&drawn&&s&&s.frame===t.surface.frame+1&&s.gl===t.surface.gl&&s.layout===t.surface.layout&&dayDrawCommitted(t.display,t.origin,s.gl,t.surface.frame)&&
    (jointLiftScope(t.r,p)||jointLiftRecoveryScope(t.r))===t.j&&t.world.equals(camera.matrixWorld)&&t.lens.equals(camera.projectionMatrix)&&t.beam.equals(t.j.beam.matrixWorld)&&t.ticket===t.j.liftTicket()&&t.expect===t.j.action()){
  jointLiftReceipt={...t,surface:s};if(t.ticket===null&&t.expect&&!t.j.liftReturning())jointLiftNeedsSeatFrame=false;return;
 }
 jointLiftReceipt=null;if(p?.ticket)abortPaperDrag();else campus?.waterBench?.joint?.cancelLiftReturn?.();
}
function jointLiftCurrent(r,p=null){
 const d=jointLiftReceipt,s=forceReadSurface(renderer);if(!d||!s||jointLiftScope(r,p)!==d.j)return null;
 d.j.beam.updateWorldMatrix(true,false);camera.updateMatrixWorld(true);
 const g=d.j.beam.geometry;
 return d.r===r&&d.origin===scene&&d.display===renderer&&d.eye===camera&&d.surface.frame===s.frame&&d.surface.gl===s.gl&&d.surface.layout===s.layout&&
  d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix)&&d.beam.equals(d.j.beam.matrixWorld)&&d.geometry===g&&d.materials===d.j.beam.material&&
  g.drawRange.start===0&&g.drawRange.count>=g.index.count&&d.j.beam.material.every(m=>m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false)&&
  d.ticket===d.j.liftTicket()&&d.expect===d.j.action()&&d.player[0]===pos.x&&d.player[1]===pos.z?d:null;
}
function jointLiftPlan(r,e,expect){
 const d=jointLiftCurrent(r),j=d?.j,span=j?.liftSpan(expect);
 if(!span||!jointLookPlain(e)||e.button!==0||!jointLiftTop(e.clientX,e.clientY)||throughJointTarget(e,r)!==expect)return null;
 const cast=screenRay(e),hit=cast?.intersectObject(j.beam,false).find(h=>h.object===j.beam);
 if(!hit)return null;
 const T=window.THREE,a=hit.point.clone(),b=a.clone().add(new T.Vector3(0,span.height,0)),box=root.getBoundingClientRect(),
  screen=q=>{const x=q.clone().project(camera);return {x:box.left+(x.x+1)*box.width/2,y:box.top+(1-x.y)*box.height/2,z:x.z};},u=screen(a),v=screen(b),dx=v.x-u.x,dy=v.y-u.y,len=Math.hypot(dx,dy);
 if(!(len>=28&&dy<0&&u.z>-1&&u.z<1&&v.z>-1&&v.z<1&&v.x>=box.left&&v.x<box.right&&v.y>=box.top&&v.y<box.bottom))return null;
 return {r,j,expect,span,a,b,ux:dx/len,uy:dy/len,id:e.pointerId,type:e.pointerType,t:e.timeStamp,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,travel:0,
  world:d.world,lens:d.lens,eye:d.eye,layout:d.surface.layout,player:d.player,mode:'pending',ticket:null};
}
function jointLiftSamples(p,e,up=false){
 if(!p||e.pointerId!==p.id||!Number.isFinite(e.timeStamp)||e.timeStamp<p.t||!root.hasPointerCapture?.(p.id))return null;
 let list;try{list=e.getCoalescedEvents?.()??[];}catch(_){return null;}if(!Array.isArray(list))return null;
 let t=p.t;const rows=[];
 const packet=[...list,e];for(const [i,q] of packet.entries()){const final=i===packet.length-1&&up;if(!jointLookPlain(q,final)||q.pointerId!==p.id||q.pointerType!==p.type||q.timeStamp<t||q.timeStamp>e.timeStamp||!jointLiftTop(q.clientX,q.clientY))return null;
  rows.push(q);t=q.timeStamp;}
 return rows;
}
function moveJointLift(paper,e){
 const p=paper.jointLift;if(!p||p.mode==='orbit'||p.mode==='blocked')return false;
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.t)return true;
 const rows=jointLiftSamples(p,e);
 if(!rows||jointLiftScope(p.r,p)!==p.j){if(p.ticket){abortPaperDrag();return true;}p.mode='blocked';return false;}
 let mode=p.mode,x=p.x,y=p.y,travel=p.travel;
 for(const q of rows){
  travel+=Math.hypot(q.clientX-x,q.clientY-y);x=q.clientX;y=q.clientY;
  if(mode==='pending'&&travel>=4){const a=x-p.x0,b=y-p.y0,len=Math.hypot(a,b);
   mode=len>=4&&a*p.ux+b*p.uy>=.84*len?'lift':'orbit';}
 }
 if(mode==='orbit'){p.mode=mode;return false;}
 if(mode==='pending'){p.x=x;p.y=y;p.t=e.timeStamp;p.travel=travel;return false;}
 if(!p.ticket){
  if(!jointLiftCurrent(p.r,p)||throughJointTarget({clientX:p.x0,clientY:p.y0},p.r)!==p.expect){p.mode='blocked';return false;}
  p.ticket=p.j.beginLift(p.expect);if(!p.ticket){p.mode='blocked';return false;}jointLiftNeedsSeatFrame=true;filterPaperTap.cancel(paper);
 }
 p.mode='lift';p.x=x;p.y=y;p.t=e.timeStamp;p.travel=travel;
 const cast=screenRay({clientX:x,clientY:y}),onSegment=new window.THREE.Vector3();
 if(!cast){abortPaperDrag();return true;}cast.ray.distanceSqToSegment(p.a,p.b,undefined,onSegment);
 if(!p.j.previewLift(p.ticket,onSegment.y-p.a.y)){abortPaperDrag();return true;}
 drag.total=Math.max(4,travel);return true;
}
function endJointLift(paper,e,type){
 const p=paper?.jointLift;if(!p?.ticket)return false;
 if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.t||type==='lostpointercapture'&&root.hasPointerCapture(p.id))return true;
 const normal=type==='pointerup'&&!!jointLiftSamples(p,e,true)&&jointLiftScope(p.r,p)===p.j&&!!jointLiftCurrent(p.r,p);
 if(normal){p.j.endLift(p.ticket,!optionallyReduced.matches);p.ticket=null;}
 abortPaperDrag();return true;
}
function stopJointLiftLifecycle(){jointLiftReceipt=null;if(drag?.paper?.jointLift?.ticket)abortPaperDrag();campus?.waterBench?.joint?.cancelLiftReturn?.();}
addEventListener('blur',stopJointLiftLifecycle);addEventListener('pagehide',stopJointLiftLifecycle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopJointLiftLifecycle();});
root.addEventListener('blur',stopJointLiftLifecycle);
addEventListener('pointerdown',()=>{if(campus?.waterBench?.joint?.liftReturning?.())campus.waterBench.joint.cancelLiftReturn();},true);
// True detached mortise observation: a separate optical station, never a
// moved walker or a new model. The existing timber click/E remain assembly.
let throughJointLookReceipt=null,throughJointLookPageActive=true,throughJointPlanEye=null,jointLookTap=null;
function throughJointLookScope(r,active=false){
 const joint=campus?.waterBench?.joint,beam=joint?.beam;
 if(!throughJointLookPageActive||r?.labName!=='双水箱'||r!==physicalRoom||!inRoom()||closeToBench()||r.session?.getState().running||
    busy()||$('destinations').open||document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||
    roomTransit||path.length||drag||screenDrag||!beam?.isMesh||joint.action()!=='reseat'||!worldVisible(beam)||
    scene?.getObjectById(beam.id)!==beam||!forceReadSurface(renderer)||
    (active?(inspectionRoom!==r||!r.throughJointLooking):!!inspectionRoom||opticalBenchImageOnCanvas))return null;
 const b=beam.getWorldPosition(new window.THREE.Vector3());
 return Math.hypot(pos.x-b.x,pos.z-b.z)<=1.10?joint:null;
}
function throughJointLookVisible(j,view){
 const T=window.THREE,beam=j.beam,g=beam.geometry;g.computeBoundingBox();
 const b=g.boundingBox,ray=new T.Raycaster();
 view.updateMatrixWorld(true);beam.updateWorldMatrix(true,false);
 for(const x of [-.24,-.13,0,.13,.24])for(const z of [-.085,.085]){
  const pt=beam.localToWorld(new T.Vector3(x,b.max.y,z)),q=pt.project(view);
  if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.93)continue;
  ray.setFromCamera(new T.Vector2(q.x,q.y),view);
  if(j.hit(ray,scene)==='reseat')return true;
 }return false;
}
function throughJointLookButton(which){
 const b=$('enter-hall');if(!which&&b.getAttribute('data-joint-look')===null)return;const k=b.querySelector('kbd');
 if(!which){b.removeAttribute('data-joint-look');if(b.hasAttribute('data-joint-hint')){b.removeAttribute('data-joint-hint');b.removeAttribute('title');b.removeAttribute('aria-description');}if(k)k.textContent='E';return;}
 b.setAttribute('data-joint-look',which);b.hidden=false;
 const label=which==='return'?'返回原位':'看榫眼';
 if($('enter-text').textContent!==label)$('enter-text').textContent=label;
 if(which==='return'){b.setAttribute('data-joint-hint','true');const hint='轻点木件或按 I 切换榫头榫眼同尺度俯视；Esc 返回原位';b.setAttribute('title',hint);b.setAttribute('aria-description',hint);}
 if(k)k.textContent=which==='return'?'Esc':'I';
}
function retireThroughJointLookOffer(){
 throughJointLookReceipt=null;const b=$('enter-hall');
 if(b.getAttribute('data-joint-look')==='look'){throughJointLookButton(null);b.hidden=true;}
}
// Guard the actual two material groups of the real mortise, not a draw
// count borrowed from the rest of the pavilion. The original callback
// identities are restored even on failed rendering.
function watchThroughJointLook(j,display,origin,eye){
 const beam=j.beam,g=beam.geometry,count=g.index?.count??g.attributes.position?.count,groups=g.groups;
 if(!count||groups.length!==2||groups.reduce((n,p)=>n+p.count,0)!==count||
    g.drawRange.start!==0||g.drawRange.count<count)return null;
 const oldBefore=beam.onBeforeRender,oldAfter=beam.onAfterRender,started=new Map(),done=new Set();
 const check=(d,s,c,geo,m,q)=>d===display&&s===origin&&c===eye&&geo===g&&groups.includes(q)&&
   m===beam.material[q.materialIndex]&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&m.depthTest!==false&&
   g.drawRange.start===0&&g.drawRange.count>=count&&Number.isFinite(display.info?.render?.triangles);
 const before=function(d,s,c,geo,m,q){oldBefore.apply(this,arguments);if(check(d,s,c,geo,m,q))started.set(q,d.info.render.triangles);};
 const after=function(d,s,c,geo,m,q){
   const gl=stirCanvasContext(d),mask=gl&&Number.isFinite(gl.COLOR_WRITEMASK)?gl.getParameter?.(gl.COLOR_WRITEMASK):null;
   if(check(d,s,c,geo,m,q)&&started.has(q)&&d.info.render.triangles-started.get(q)===q.count/3&&gl&&(!mask||Array.from(mask).every(Boolean)))done.add(q);
   oldAfter.apply(this,arguments);
 };
 beam.onBeforeRender=before;beam.onAfterRender=after;
 return ()=>{if(beam.onBeforeRender===before)beam.onBeforeRender=oldBefore;if(beam.onAfterRender===after)beam.onAfterRender=oldAfter;return groups.every(q=>done.has(q));};
}
function prepareThroughJointLookOffer(r,display,origin,eye){
 throughJointLookReceipt=null;
 const j=throughJointLookScope(r),surface=j&&forceReadSurface(display);
 if(!surface||origin!==scene||eye!==camera||!throughJointLookVisible(j,eye))return null;
 const finish=watchThroughJointLook(j,display,origin,eye);
 return finish?{r,j,display,origin,eye,surface,world:eye.matrixWorld.clone(),lens:eye.projectionMatrix.clone(),beam:j.beam.matrixWorld.clone(),player:[pos.x,pos.z],finish}:null;
}
function throughJointLookAvailable(r){
 const t=throughJointLookReceipt;if(!t)return false;const s=forceReadSurface(renderer);camera.updateMatrixWorld(true);t.j.beam.updateWorldMatrix(true,false);
 return !!(s&&t.player[0]===pos.x&&t.player[1]===pos.z&&t.r===r&&throughJointLookScope(r)===t.j&&t.origin===scene&&t.display===renderer&&t.eye===camera&&
  t.surface.frame===s.frame&&t.surface.gl===s.gl&&t.surface.layout===s.layout&&t.world.equals(camera.matrixWorld)&&t.lens.equals(camera.projectionMatrix)&&t.beam.equals(t.j.beam.matrixWorld));
}
function presentThroughJointLookOffer(t,drawn){
 const s=t&&forceReadSurface(t.display);
 if(t&&drawn&&s&&s.frame===t.surface.frame+1&&s.gl===t.surface.gl&&s.layout===t.surface.layout&&
    dayDrawCommitted(t.display,t.origin,s.gl,t.surface.frame)&&throughJointLookScope(t.r)===t.j&&
    t.world.equals(camera.matrixWorld)&&t.lens.equals(camera.projectionMatrix)&&t.beam.equals(t.j.beam.matrixWorld)){
   throughJointLookReceipt={...t,surface:s};throughJointLookButton('look');return;
 }retireThroughJointLookOffer();
}
function throughJointLookView(j){
 const T=window.THREE,beam=j.beam,g=beam.geometry,a=g.attributes.position,box=root.getBoundingClientRect();
 if(!(box.width>=320&&box.height>=380)||!a?.count)return null;
 g.computeBoundingBox();const b=g.boundingBox;let hx=Infinity,hz=Infinity;
 for(let i=0;i<a.count;i++){hx=Math.min(hx,Math.abs(a.getX(i))||Infinity);hz=Math.min(hz,Math.abs(a.getZ(i))||Infinity);}
 if(!(hx>.04&&hx<.1&&hz>.03&&hz<.08&&b.max.y-b.min.y>.18))return null;
 if(!inspectionCamera)inspectionCamera=new T.PerspectiveCamera(44,camera.aspect,camera.near,camera.far);
 const eye=inspectionCamera;eye.clearViewOffset();eye.fov=44;eye.aspect=box.width/box.height;eye.near=camera.near;eye.far=camera.far;eye.up.set(0,1,0);eye.updateProjectionMatrix();
 const at=(x,y,z)=>beam.localToWorld(new T.Vector3(x,y,z));
 eye.position.copy(at(hx*.65,b.max.y+.55,hz*1.34));eye.lookAt(at(0,(b.min.y+b.max.y)/2,0));eye.updateMatrixWorld(true);
 // The optical eye is above the true bench, never inside the timber;
 // its path from the fixed walker eye must be unobstructed in world space.
 const ray=new T.Raycaster(),opaque=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
  return o.isMesh&&worldVisible(o)&&m&&m.visible!==false&&!m.transparent&&m.colorWrite!==false&&m.depthWrite!==false;};
 const delta=eye.position.clone().sub(camera.position);ray.set(camera.position,delta.clone().normalize());ray.camera=camera;ray.near=.005;ray.far=Math.max(.005,delta.length()-.005);
 if(ray.intersectObject(scene,true).some(opaque))return null;
 // Fit only the real top and lower rim, preserving the same eye.
 // A portrait view needs more vertical FOV to retain all diagonal edges.
 const rim=[];for(const x of [-hx,hx])for(const y of [b.min.y,b.max.y])for(const z of [-hz,hz])rim.push(at(x,y,z));
 let scale=1;for(const p of rim){const q=p.clone().project(eye);if(Math.abs(q.z)>=1)return null;scale=Math.max(scale,Math.abs(q.x)/.80,Math.abs(q.y)/.68);}
 if(scale>1){
  eye.fov=2*Math.atan(Math.tan(44*Math.PI/360)*scale)*180/Math.PI;
  if(eye.fov>72)return null;eye.updateProjectionMatrix();
 }
 if(rim.some(p=>{const q=p.clone().project(eye);return Math.abs(q.x)>.84||Math.abs(q.y)>.72||Math.abs(q.z)>=1;}))return null;
 const first=(p,extra=.001)=>{const v=p.clone().sub(eye.position),distance=v.length();ray.set(eye.position,v.normalize());ray.camera=eye;ray.near=0;ray.far=distance+extra;
  return {h:ray.intersectObject(scene,true).find(opaque),distance};};
 let through=0;
 for(const x of [-hx*.4,0,hx*.4])for(const z of [-hz*.4,0,hz*.4]){
  const q=first(at(x,b.min.y-.0001,z),.045);if(q.h&&q.h.distance>q.distance+.008)through++;
 }
 if(through<3)return null;
 for(const p of [at(-hx,b.min.y+.025,0),at(0,b.min.y+.025,-hz)]){
  const q=first(p);if(q.h?.object!==beam||Math.abs(q.h.distance-q.distance)>.001)return null;
 }return eye;
}
// The original detached timber has real matched male/female dimensions.
// Orthographic plan mode is an additional optical observation of those
// same installed objects; nothing is cloned, scaled, moved or recolored.
function throughJointComparisonView(j){
 const T=window.THREE,b=root.getBoundingClientRect(),beam=j?.beam,base=j?.root;
 if(!(b.width>=320&&b.height>=380)||!base?.isGroup||!beam?.isMesh||beam.parent!==base||
    j.action()!=='reseat'||scene.getObjectById(base.id)!==base||
    Math.abs(beam.position.x)>1e-7||Math.abs(beam.position.y-.8825)>1e-7||Math.abs(beam.position.z-.227)>1e-7||
    Math.max(...[beam.rotation.x,beam.rotation.y,beam.rotation.z].map(Math.abs))>1e-7)return null;
 base.updateWorldMatrix(true,true);
 const scale=base.getWorldScale(new T.Vector3());
 if(![scale.x,scale.y,scale.z].every(n=>Math.abs(n-1)<1e-6))return null;
 const hole=throughJointLookView(j);if(!hole)return null;
 const at=(x,y,z)=>base.localToWorld(new T.Vector3(x,y,z)),around=(x,y,z)=>beam.localToWorld(new T.Vector3(x,y,z));
 const ray=new T.Raycaster(),solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   return o.isMesh&&worldVisible(o)&&m&&m.visible!==false&&!m.transparent&&m.colorWrite!==false&&m.depthWrite!==false;};
 const eyePosition=at(0,2.05,.227/2),aim=at(0,1.1,.227/2),up=at(0,0,-1).sub(at(0,0,0)).normalize();
 function safe(from){const delta=eyePosition.clone().sub(from),len=delta.length();ray.set(from,delta.normalize());ray.camera=camera;ray.near=.005;ray.far=Math.max(.005,len-.005);
   const ok=!ray.intersectObject(scene,true).some(solid);ray.far=Infinity;return ok;}
 if(!safe(camera.position)||!safe(hole.position))return null;
 // Fit both actual features clear of the existing header and Walk controls.
 // No new panel, no hidden/transparent physical occluder. A viewport which
 // cannot show the comparison retains the original detailed mortise view.
 let top=b.top+8,bottom=b.bottom-8;
 const bounds=n=>{
   if(!n||n.hidden)return null;const s=typeof getComputedStyle==='function'?getComputedStyle(n):null;
   if(s?.display==='none'||s?.visibility==='hidden')return null;
   const q=n.getBoundingClientRect?.();
   return q&&[q.left,q.right,q.top,q.bottom].every(Number.isFinite)&&q.right>q.left&&q.bottom>q.top?q:null;
 };
 const head=bounds(document.querySelector('.topbar'));if(head)top=Math.max(top,head.bottom+8);
 for(const n of [document.querySelector('.movement'),document.querySelector('.keys'),$('enter-hall'),document.querySelector('.statusWidget')]){
   const q=bounds(n);if(q&&q.top>b.top+b.height*.45&&q.top<b.bottom)bottom=Math.min(bottom,q.top-8);
 }
 const span=bottom-top;if(span<150)return null;
 const h=Math.max(.52,.37*b.height/span);
 if(h>.72||.004*b.height/h<2.5)return null;
 const w=h*b.width/b.height,cy=((top+bottom)/2-(b.top+b.bottom)/2)*h/b.height;
 const eye=throughJointPlanEye??(throughJointPlanEye=new T.OrthographicCamera());
 eye.left=-w/2;eye.right=w/2;eye.top=cy+h/2;eye.bottom=cy-h/2;eye.near=.005;eye.far=30;eye.zoom=1;eye.clearViewOffset();
 eye.position.copy(eyePosition);eye.up.copy(up);eye.lookAt(aim);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
 function inside(p){const v=p.clone().project(eye),x=b.left+(1+v.x)*b.width/2,y=b.top+(1-v.y)*b.height/2;
   return Math.abs(v.z)<1&&x>=b.left+8&&x<=b.right-8&&y>=top&&y<=bottom;}
 function first(p,extra=.005){const q=p.clone().project(eye);ray.setFromCamera(new T.Vector2(q.x,q.y),eye);
   const d=p.clone().sub(ray.ray.origin).dot(ray.ray.direction);ray.near=.0001;ray.far=d+extra;
   const h=ray.intersectObject(scene,true).find(solid);ray.far=Infinity;return {h,d};}
 // The actual integral tongue is the original final 24 vertices in the
 // three-material fixed timber mesh. Witness true upper surface, never a
 // generated box or a nearby copy. The bevel is not the narrow throat.
 let male=null;
 const tongueHit=h=>h?.face&&[h.face.a,h.face.b,h.face.c].every(i=>Number.isInteger(i)&&i>=48&&i<72);
 for(const x of [-.075,.075])for(const z of [-.052,.052])if(!inside(at(x,1.4195,z)))return null;
 for(const x of [-.058,-.026,0,.026,.058])for(const z of [-.040,-.02,0,.02,.040]){
   const p=at(x,1.4195,z),v=first(p);
   if(!inside(p)||!tongueHit(v.h)||Math.abs(v.h.distance-v.d)>.0008)return null;
   if(!male)male=v.h.object;else if(male!==v.h.object)return null;
 }
 const mg=male?.geometry,groups=mg?.groups??[];
 if(!male?.isMesh||male.parent!==base||scene.getObjectById(male.id)!==male||
    mg.attributes.position.count!==72||mg.index?.count!==108||
    groups.length!==6||groups.some((q,i)=>q.start!==[0,36,48,60,84,96][i]||
     q.count!==[36,12,12,24,12,12][i]||q.materialIndex!==[0,1,2,1,2,1][i]))return null;
 const bg=beam.geometry;bg.computeBoundingBox();const bb=bg.boundingBox;
 for(const x of [-.0802,.0802])for(const z of [-.0572,.0572])if(!inside(around(x,bb.max.y,z)))return null;
 for(const x of [-.03,0,.03])for(const z of [-.02,0,.02]){
   const p=around(x,bb.min.y-.0001,z),v=first(p,.045);if(!inside(p)||!v.h||v.h.distance-v.d<=.008)return null;
 }
 return {eye,male,tongueHit};
}
function watchThroughJointPlanMale(plan,display,origin){
 const {male,eye}=plan,g=male.geometry,groups=g.groups,count=g.index?.count;
 if(!count||groups.reduce((n,q)=>n+q.count,0)!==count||g.drawRange.start!==0||g.drawRange.count<count)return null;
 const oldBefore=male.onBeforeRender,oldAfter=male.onAfterRender,started=new Map(),done=new Set();
 const check=(d,s,c,geo,m,q)=>d===display&&s===origin&&c===eye&&geo===g&&groups.includes(q)&&
  m===male.material[q.materialIndex]&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&m.depthTest!==false&&
  g.drawRange.start===0&&g.drawRange.count>=count&&Number.isFinite(d.info?.render?.triangles);
 const before=function(d,s,c,geo,m,q){oldBefore.apply(this,arguments);if(this===male&&check(d,s,c,geo,m,q))started.set(q,d.info.render.triangles);};
 const after=function(d,s,c,geo,m,q){const gl=stirCanvasContext(d),mask=gl&&Number.isFinite(gl.COLOR_WRITEMASK)?gl.getParameter?.(gl.COLOR_WRITEMASK):null;
   if(this===male&&check(d,s,c,geo,m,q)&&started.has(q)&&d.info.render.triangles-started.get(q)===q.count/3&&gl&&(!mask||Array.from(mask).every(Boolean)))done.add(q);oldAfter.apply(this,arguments);};
 male.onBeforeRender=before;male.onAfterRender=after;
 return ()=>{if(male.onBeforeRender===before)male.onBeforeRender=oldBefore;if(male.onAfterRender===after)male.onAfterRender=oldAfter;return groups.every(q=>done.has(q));};
}
function startThroughJointLook(r){
 if(!throughJointLookAvailable(r)||!throughJointLookVisible(throughJointLookReceipt.j,camera)||!throughJointLookView(throughJointLookReceipt.j))return false;
 retireThroughJointLookOffer();keys.clear();last=null;waterRecordDraw=null;syncWaterRecords(r,null);
 inspectionRoom=r;r.throughJointLooking=true;r.throughJointMode='hole';r.throughJointLookDraw=null;r.throughJointLookOrigin={player:[pos.x,pos.z],world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),place:$('place').textContent};
 inspectionDirty=true;opticalBenchImageOnCanvas=true;throughJointLookButton('return');return true;
}
// A paused non-measuring specimen needs no repaint of an unchanged canvas.
// Keep the actual committed frame only while its scene, geometry/material
// submission state, exact model, eye and ordinary walker remain the same.
function jointValuesSame(a,b){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))return false;return true;}
const jointMaterialFields=['version','visible','side','opacity','transparent','colorWrite','depthWrite','depthTest','alphaTest','roughness','metalness','wireframe','vertexColors','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','emissiveIntensity'];
const jointTextureFields=['map','alphaMap','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','lightMap','envMap'];
const jointColorState=c=>c?{c,r:c.r,g:c.g,b:c.b}:null,
 jointColorSame=(q,c)=>q?q.c===c&&q.r===c.r&&q.g===c.g&&q.b===c.b:!c;
function jointAttributeState(a){return a?{a,array:a.array,version:a.version,count:a.count,itemSize:a.itemSize,normalized:a.normalized}:null;}
function jointAttributeSame(s,a){return s?s.a===a&&s.array===a.array&&s.version===a.version&&s.count===a.count&&s.itemSize===a.itemSize&&s.normalized===a.normalized:!a;}
function jointUniformState(u){const v=u?.value;return {u,v,x:v?.x,y:v?.y,z:v?.z,w:v?.w,r:v?.r,g:v?.g,b:v?.b};}
function jointUniformSame(q,u){const v=u?.value;return q.u===u&&Object.is(q.v,v)&&Object.is(q.x,v?.x)&&Object.is(q.y,v?.y)&&Object.is(q.z,v?.z)&&Object.is(q.w,v?.w)&&Object.is(q.r,v?.r)&&Object.is(q.g,v?.g)&&Object.is(q.b,v?.b);}
function jointCameraConfig(eye){const v=eye.view;return [eye.fov,eye.aspect,eye.near,eye.far,eye.zoom,eye.left,eye.right,eye.top,eye.bottom,eye.layers.mask,v?.enabled,v?.fullWidth,v?.fullHeight,v?.offsetX,v?.offsetY,v?.width,v?.height];}
function throughJointSceneState(origin,j,male=null){
 const nodes=[],geometries=new Map(),materials=new Map(),textures=new Map();
 const saveTexture=t=>{if(t&&!textures.has(t))textures.set(t,{version:t.version,source:t.source,sourceVersion:t.source?.version,image:t.image});};
 const saveMaterial=m=>{
  if(!m||materials.has(m))return;
  const ts=jointTextureFields.map(k=>m[k]);for(const t of ts)saveTexture(t);
  materials.set(m,{fields:jointMaterialFields.map(k=>m[k]),color:jointColorState(m.color),emissive:jointColorState(m.emissive),ts,
   uniforms:m.uniforms,uk:Object.keys(m.uniforms??{}),uv:Object.values(m.uniforms??{}).map(jointUniformState)});
 };
 origin.traverse(o=>{
  const g=o.geometry,ml=Array.isArray(o.material)?o.material.slice():o.material?[o.material]:[];
  nodes.push({o,parent:o.parent,children:o.children.slice(),visible:o.visible,mask:o.layers.mask,order:o.renderOrder,culled:o.frustumCulled,
   before:o.onBeforeRender,after:o.onAfterRender,auto:o.matrixAutoUpdate,worldAuto:o.matrixWorldAutoUpdate,
   p:o.position.clone(),q:o.quaternion.clone(),scale:o.scale.clone(),local:o.matrix.clone(),world:o.matrixWorld.clone(),
   g,material:o.material,ml,count:o.isInstancedMesh?o.count:null,instance:jointAttributeState(o.instanceMatrix),instanceColor:jointAttributeState(o.instanceColor),
   light:o.isLight?{color:jointColorState(o.color),intensity:o.intensity,target:o.target,targetP:o.target?.position?.clone(),cast:o.castShadow}:null});
  if(g&&!geometries.has(g)){
   const keys=Object.keys(g.attributes),attrs=keys.map(k=>jointAttributeState(g.attributes[k]));
   geometries.set(g,{index:jointAttributeState(g.index),range:[g.drawRange.start,g.drawRange.count],keys,attrs,
     groups:g.groups.map(q=>({q,start:q.start,count:q.count,mat:q.materialIndex}))});
  }
  for(const m of ml)saveMaterial(m);
 });
 saveTexture(origin.environment);const raw=j.beam.geometry;
 return {origin,nodes,geometries,materials,textures,background:origin.background,environment:origin.environment,fog:origin.fog,backgroundColor:jointColorState(origin.background?.isColor?origin.background:null),fogColor:jointColorState(origin.fog?.color),
  fogSpec:[origin.fog?.near,origin.fog?.far,origin.fog?.density],raw:[raw,...(male?[male.geometry]:[])].flatMap(g=>[g.index,...Object.values(g.attributes)]).map(a=>({a,array:a?.array?.slice()})),
  renderSpec:[renderer.outputColorSpace,renderer.toneMapping,renderer.toneMappingExposure,renderer.shadowMap?.enabled]};
}
function sameThroughJointScene(s,origin,j){
 if(s.origin!==origin||s.background!==origin.background||s.environment!==origin.environment||s.fog!==origin.fog||
    !jointColorSame(s.backgroundColor,origin.background?.isColor?origin.background:null)||!jointColorSame(s.fogColor,origin.fog?.color)||
    !jointValuesSame(s.fogSpec,[origin.fog?.near,origin.fog?.far,origin.fog?.density])||
    !jointValuesSame(s.renderSpec,[renderer.outputColorSpace,renderer.toneMapping,renderer.toneMappingExposure,renderer.shadowMap?.enabled]))return false;
 // Check the saved object tree directly; a new/replaced child necessarily
 // changes one recorded parent. Do not allocate/copy the scene every RAF.
 for(const n of s.nodes){
  const o=n.o;
  if(o.parent!==n.parent||!jointValuesSame(n.children,o.children)||o.visible!==n.visible||o.layers.mask!==n.mask||o.renderOrder!==n.order||o.frustumCulled!==n.culled||
    o.onBeforeRender!==n.before||o.onAfterRender!==n.after||o.matrixAutoUpdate!==n.auto||o.matrixWorldAutoUpdate!==n.worldAuto||
    !n.p.equals(o.position)||!n.q.equals(o.quaternion)||!n.scale.equals(o.scale)||!n.local.equals(o.matrix)||!n.world.equals(o.matrixWorld)||
    o.geometry!==n.g||o.material!==n.material||Array.isArray(o.material)&&!jointValuesSame(n.ml,o.material)||
    (o.isInstancedMesh?o.count:null)!==n.count||!jointAttributeSame(n.instance,o.instanceMatrix)||!jointAttributeSame(n.instanceColor,o.instanceColor))return false;
  const l=n.light;if(l&&(!jointColorSame(l.color,o.color)||l.intensity!==o.intensity||l.target!==o.target||l.cast!==o.castShadow||l.targetP&&!l.targetP.equals(o.target.position)))return false;
 }
 for(const [g,q]of s.geometries){
  if(!jointAttributeSame(q.index,g.index)||g.drawRange.start!==q.range[0]||g.drawRange.count!==q.range[1]||g.groups.length!==q.groups.length||
    Object.keys(g.attributes).length!==q.keys.length)return false;
  for(let i=0;i<q.keys.length;i++)if(!jointAttributeSame(q.attrs[i],g.attributes[q.keys[i]]))return false;
  for(let i=0;i<q.groups.length;i++){const r=q.groups[i],z=g.groups[i];if(r.q!==z||r.start!==z.start||r.count!==z.count||r.mat!==z.materialIndex)return false;}
 }
 for(const [m,q]of s.materials){
  for(let i=0;i<jointMaterialFields.length;i++)if(!Object.is(q.fields[i],m[jointMaterialFields[i]]))return false;
  for(let i=0;i<jointTextureFields.length;i++)if(q.ts[i]!==m[jointTextureFields[i]])return false;
  if(!jointColorSame(q.color,m.color)||!jointColorSame(q.emissive,m.emissive)||q.uniforms!==m.uniforms||Object.keys(m.uniforms??{}).length!==q.uk.length)return false;
  for(let i=0;i<q.uk.length;i++)if(!jointUniformSame(q.uv[i],m.uniforms[q.uk[i]]))return false;
 }
 for(const [t,q]of s.textures)if(t.version!==q.version||t.source!==q.source||t.source?.version!==q.sourceVersion||t.image!==q.image)return false;
 for(const q of s.raw)if(q.a?.array&&!jointValuesSame(q.array,q.a.array))return false;
 return true;
}
function drawThroughJointLook(r){
 const j=throughJointLookScope(r,true),display=renderer,origin=scene,s=j&&forceReadSurface(display),saved=r.throughJointLookOrigin;
 if(!s||!saved||saved.player[0]!==pos.x||saved.player[1]!==pos.z)return false;
 camera.updateMatrixWorld(true);j.beam.updateWorldMatrix(true,false);
 if(!saved.world.equals(camera.matrixWorld)||!saved.lens.equals(camera.projectionMatrix))return false;
 const mode=r.throughJointMode??'hole',currentEye=mode==='compare'?throughJointPlanEye:inspectionCamera,prior=r.throughJointLookDraw;currentEye?.updateMatrixWorld(true);
 if(!inspectionDirty&&prior&&prior.mode===mode&&prior.j===j&&prior.origin===origin&&prior.display===display&&prior.eye===currentEye&&
    prior.surface.frame===s.frame&&prior.surface.gl===s.gl&&prior.surface.layout===s.layout&&display.info.render.triangles>0&&
    prior.world.equals(currentEye.matrixWorld)&&prior.lens.equals(currentEye.projectionMatrix)&&jointValuesSame(prior.eyeConfig,jointCameraConfig(currentEye))&&prior.beam.equals(j.beam.matrixWorld)&&
    prior.subject===r.session.getState()&&sameThroughJointScene(prior.sceneState,origin,j))return true;
 r.throughJointLookDraw=null;
 const plan=mode==='compare'?throughJointComparisonView(j):null,eye=mode==='compare'?plan?.eye:throughJointLookView(j),finish=eye&&watchThroughJointLook(j,display,origin,eye);
 if(!finish)return false;
 const maleFinish=plan&&watchThroughJointPlanMale(plan,display,origin);
 if(plan&&!maleFinish){finish();return false;}
 const world=eye.matrixWorld.clone(),lens=eye.projectionMatrix.clone(),beam=j.beam.matrixWorld.clone();
 let drawn=false;opticalBenchImageOnCanvas=true;
 try{display.render(origin,eye);drawn=true;}catch(_){}finally{const beamOK=finish(),maleOK=!plan||maleFinish();drawn=beamOK&&maleOK&&drawn;}
 const after=forceReadSurface(display);
 if(!drawn||!after||after.frame!==s.frame+1||after.layout!==s.layout||after.gl!==s.gl||
    !dayDrawCommitted(display,origin,s.gl,s.frame)||throughJointLookScope(r,true)!==j||!world.equals(eye.matrixWorld)||!lens.equals(eye.projectionMatrix)||!beam.equals(j.beam.matrixWorld))return false;
 r.throughJointLookDraw={j,origin,display,eye,mode,plan,surface:after,world,lens,eyeConfig:jointCameraConfig(eye),beam,subject:r.session.getState(),sceneState:throughJointSceneState(origin,j,plan?.male)};
 const hint=mode==='compare'?'轻点榫头或榫眼：近看榫眼':'轻点榫眼木件：同尺度俯视';if($('place').textContent!==hint)$('place').textContent=hint;
 throughJointLookButton('return');inspectionDirty=false;return true;
}
// A short real timber contact changes only the optical view. It cannot
// reach the ordinary unseat/reseat dispatcher or the water lesson.
function currentJointLook(r=inspectionRoom){
 const d=r?.throughJointLookDraw,j=d&&throughJointLookScope(r,true),s=j&&forceReadSurface(renderer),old=r?.throughJointLookOrigin,mode=r?.throughJointMode??'hole';
 if(!s||!j||!old||old.player[0]!==pos.x||old.player[1]!==pos.z||d.j!==j||d.origin!==scene||d.display!==renderer||d.mode!==mode||
    d.eye!==(mode==='compare'?throughJointPlanEye:inspectionCamera)||d.surface.frame!==s.frame||!(renderer.info.render.triangles>0)||d.surface.gl!==s.gl||d.surface.layout!==s.layout||
    d.subject!==r.session.getState()||!old.world.equals(camera.matrixWorld)||!old.lens.equals(camera.projectionMatrix)||
    !d.world.equals(d.eye.matrixWorld)||!d.lens.equals(d.eye.projectionMatrix)||!jointValuesSame(d.eyeConfig,jointCameraConfig(d.eye))||
    !d.beam.equals(j.beam.matrixWorld)||!sameThroughJointScene(d.sceneState,scene,j)){if(d&&r?.throughJointLooking){r.throughJointLookDraw=null;inspectionDirty=true;}return null;}
 return d;
}
function pickJointLook(e,d){
 const b=root.getBoundingClientRect();
 if(!d||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||e.clientX<b.left||e.clientX>=b.right||e.clientY<b.top||e.clientY>=b.bottom)return null;
 const T=window.THREE,ray=new T.Raycaster();ray.setFromCamera({x:(e.clientX-b.left)*2/b.width-1,y:1-(e.clientY-b.top)*2/b.height},d.eye);
 const hit=ray.intersectObject(scene,true).find(h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   return o.isMesh&&worldVisible(o)&&m&&m.visible!==false&&!m.transparent&&m.colorWrite!==false&&m.depthWrite!==false;});
 if(hit?.object===d.j.beam)return hit.object;
 if(d.plan&&hit?.object===d.plan.male&&d.plan.tongueHit(hit))return hit.object;
 return null;
}
function switchJointLook(r=inspectionRoom){
 const d=currentJointLook(r);if(!d)return false;
 const mode=d.mode==='compare'?'hole':'compare';
 // Preflight from the actual original objects before retiring their current
 // frame. A too-small viewport or obstructed route keeps the old view.
 if(mode==='compare'?!throughJointComparisonView(d.j):!throughJointLookView(d.j))return false;
 cancelJointLookTap();r.throughJointMode=mode;r.throughJointLookDraw=null;inspectionDirty=true;return true;
}
function cancelJointLookTap(){
 const g=jointLookTap;if(!g)return false;jointLookTap=null;
 try{if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);}catch(_){}
 return true;
}
const jointLookPlain=(e,up=false)=>!!e&&e.isPrimary===true&&['mouse','touch','pen'].includes(e.pointerType)&&
 !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&Number.isInteger(e.pointerId)&&Number.isFinite(e.timeStamp)&&
 Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&(up?e.button===0&&e.buttons===0:[-1,0].includes(e.button)&&e.buttons===1);
function jointLookDown(e){
 if(!inspectionRoom?.throughJointLooking||e.target!==root&&e.target!==canvas)return false;
 e.preventDefault();if(jointLookTap){cancelJointLookTap();return true;}
 if(!jointLookPlain(e)||e.button!==0)return true;
 const d=currentJointLook(),object=pickJointLook(e,d);if(!object)return true;
 const g={id:e.pointerId,type:e.pointerType,mode:d.mode,r:inspectionRoom,eye:d.eye,world:d.world.clone(),lens:d.lens.clone(),
   subject:d.subject,object,pose:object.matrixWorld.clone(),x:e.clientX,y:e.clientY,t:e.timeStamp,travel:0};
 jointLookTap=g;try{root.setPointerCapture(g.id);}catch(_){cancelJointLookTap();return true;}
 if(!root.hasPointerCapture?.(g.id)){cancelJointLookTap();return true;}root.focus({preventScroll:true});return true;
}
function jointLookPacket(g,e,up=false){
 if(e.pointerId!==g.id||e.timeStamp<g.t||!root.hasPointerCapture?.(g.id))return false;
 let list;try{list=e.getCoalescedEvents?.()??[];}catch(_){return false;}if(!Array.isArray(list))return false;
 let t=g.t,x=g.x,y=g.y,travel=g.travel;
 const take=(p,last=false)=>{if(!jointLookPlain(p,last)||p.pointerId!==g.id||p.pointerType!==g.type||p.timeStamp<t||p.timeStamp>e.timeStamp)return false;
   travel+=Math.hypot(p.clientX-x,p.clientY-y);x=p.clientX;y=p.clientY;t=p.timeStamp;return travel<4;};
 for(const p of list)if(!take(p))return false;if(!take(e,up))return false;
 g.t=t;g.x=x;g.y=y;g.travel=travel;return true;
}
function jointLookMove(e){
 if(!inspectionRoom?.throughJointLooking&&!jointLookTap)return false;
 if(!jointLookTap&&e.target!==root&&e.target!==canvas)return false;
 e.preventDefault();const g=jointLookTap;if(g&&e.pointerId===g.id&&(!Number.isFinite(e.timeStamp)||e.timeStamp>=g.t&&!jointLookPacket(g,e)))cancelJointLookTap();
 return true;
}
function jointLookEnd(e,type){
 if(!inspectionRoom?.throughJointLooking&&!jointLookTap)return false;
 const g=jointLookTap;if(!g&&e.target!==root&&e.target!==canvas)return false;e.preventDefault();
 if(!g||e.pointerId!==g.id||Number.isFinite(e.timeStamp)&&e.timeStamp<g.t)return true;
 if(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return true;
 const d=type==='pointerup'&&jointLookPacket(g,e,true)?currentJointLook(g.r):null;
 const ok=d&&d.mode===g.mode&&d.eye===g.eye&&d.subject===g.subject&&g.world.equals(d.world)&&g.lens.equals(d.lens)&&
  g.pose.equals(g.object.matrixWorld)&&pickJointLook(e,d)===g.object;
 cancelJointLookTap();if(ok)switchJointLook(g.r);return true;
}
addEventListener('pointerdown',e=>{if(jointLookTap&&e.pointerId!==jointLookTap.id)cancelJointLookTap();},true);
addEventListener('blur',cancelJointLookTap);addEventListener('pagehide',cancelJointLookTap);addEventListener('resize',cancelJointLookTap);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelJointLookTap();});
function jointLookActionClick(b){
 const mode=b.getAttribute('data-joint-look');
 if(mode==='return'){if(inspectionRoom?.throughJointLooking)endBenchInspection();root.focus({preventScroll:true});return true;}
 if(mode==='look'){startThroughJointLook(physicalRoom);root.focus({preventScroll:true});return true;}
 return false;
}
addEventListener('blur',retireThroughJointLookOffer);
addEventListener('resize',()=>{if(inspectionRoom?.throughJointLooking)endBenchInspection();retireThroughJointLookOffer();});
addEventListener('pagehide',()=>{throughJointLookPageActive=false;if(inspectionRoom?.throughJointLooking)endBenchInspection();retireThroughJointLookOffer();});
addEventListener('pageshow',()=>{throughJointLookPageActive=true;retireThroughJointLookOffer();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)retireThroughJointLookOffer();});
function durationTarget(e,r,state){
 if(!r||r.labName!=='双水箱'||!closeToBench()||!r.controls||r.controls.element.hidden||
    state?.durationAdjustmentAllowed!==true)return null;
 const shown=waterTargetPresented(r,e);
 if(!shown||shown.state!==state)return null;
 const box=root.getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>=box.left+box.width||e.clientY<box.top||e.clientY>=box.top+box.height)return null;
 const raycaster=screenRay(e);if(!raycaster)return null;
 return r.stage?.pickDuration?.(raycaster,{opaqueRoots:[campus.root],state})??null;
}
function packetTarget(e,r){
 if(!r||r.labName!=='传感数据采样与传输'||!closeToBench()||!r.controls||r.controls.element.hidden||
    typeof r.requestBenchAction!=='function')return null;
 const box=root.getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>=box.left+box.width||e.clientY<box.top||e.clientY>=box.top+box.height)return null;
 const raycaster=screenRay(e);if(!raycaster)return null;
 return r.stage?.pickPacket?.(raycaster,{opaqueRoots:[campus.root]})??null;
}
function abortPaperDrag(){
 if(!drag?.paper)return;
 const {id}=drag,p=drag.paper.jointLift;if(p?.ticket)p.j.endLift(p.ticket,false);if(p)jointLiftReceipt=null;filterPaperTap.cancel(drag.paper);drag=null;root.classList.remove('rotating');
 if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
}
const playerRadius=.38;
const motionColliders=()=>{const rects=physicalRoom?.door.rects||campus.colliders;return opticalOwns(physicalRoom)?opticalHall.lab.activeColliders(rects,physicalRoom.door.bench):rects;};
const inRoom=()=>physicalRoom?.door.classify(pos)==='inside';
const roomReach=(r,p)=>r?.door.classify(p)==='inside'&&(r.globeReach?r.globeReach(p):r.benchReach?r.benchReach(p):Math.hypot(p.x-r.view.x,p.z-r.view.z)<1.16);
const closeToBench=()=>roomReach(physicalRoom,pos);
// A local physical-table mode, not a new hall, roomMap entry or iframe.
const opticalOwns=r=>!!opticalHall&&r===opticalHall.room&&opticalHall.lab.active();
const slitOwns=r=>!!opticalHall?.slit&&r===opticalHall.room&&opticalHall.slit.active();
const tableOwns=r=>opticalOwns(r)||slitOwns(r);
const slitScope=()=>slitOwns(physicalRoom)&&closeToBench()&&!roomTransit&&!path.length&&!document.hidden&&!busy()&&!$('destinations').open;
const slitHeldView=()=>slitOwns(physicalRoom)&&(opticalHall.slit.isHeld()||opticalHall.slit.view()!=='walk');
const opticalScope=()=>opticalOwns(physicalRoom)&&closeToBench()&&!roomTransit&&!path.length&&!document.hidden&&!busy()&&!$('destinations').open;
function opticalFrameInput(view=opticalHall?.lab.nearId()!==null?inspectionCamera:camera){
 const rect=root.getBoundingClientRect(),gl=dayCanvasWitness(renderer),frame=renderer?.info?.render?.frame;
 return gl&&Number.isSafeInteger(frame)&&rect.width>0&&rect.height>0?{renderer,scene,camera:view,rect,gl,canvas,frame}:null;
}
function opticalOldReady(){
 const r=opticalHall?.room,d=opticalPrismReceipt,w=opticalFrameInput(camera);
 return !!(r&&physicalRoom===r&&!tableOwns(r)&&!roomTransit&&!path.length&&closeToBench()&&!busy()&&!document.hidden&&r.controls?.element.hidden===false&&d&&w&&d.room===r&&d.state===r.session?.getState()&&d.renderer===w.renderer&&d.gl===w.gl&&d.frame===w.frame&&d.world.equals(camera.matrixWorld)&&d.lens.equals(camera.projectionMatrix)&&d.rect===`${w.rect.left}|${w.rect.top}|${w.rect.width}|${w.rect.height}`);
}
// The catalogue may offer the existing double-slit instrument only at the original
// prism bench. The modal is not a rendered observation: a one-shot native
// request is consumed only by a fresh, submitted original-table frame.
function slitFinderRect(w){return w&&`${w.rect.left}|${w.rect.top}|${w.rect.width}|${w.rect.height}|${canvas.width}|${canvas.height}`;}
function slitFinderHull(r){return JSON.stringify(r.door.rects.map(x=>[x.minX,x.maxX,x.minZ,x.maxZ]));}
function slitFinderParts(r){const root=r?.stage?.root;
 return [root?.getObjectByName('continuous stone worktop'),root?.getObjectByName('exact-plane transparent equilateral prism')];}
function slitFinderLive(o){return !!o&&scene?.getObjectById(o.id)===o&&worldVisible(o);}
function slitFinderSurface(){
 for(let e=canvas;e&&e!==document;e=e.parentElement){
  const style=window.getComputedStyle?.(e);if(e.hidden||!style||style.display==='none'||['hidden','collapse'].includes(style.visibility)||Number(style.opacity)<.98)return false;
 }
 return root.isConnected!==false&&canvas.isConnected!==false&&canvas.width>0&&canvas.height>0;
}
function slitFinderScope(r,modal){
 const x=opticalHall;
 return !!(!opticalFinderPending&&x?.slit&&r===x.room&&r===physicalRoom&&r===roomMap.get('physics')&&
  r.session&&r.controls?.element.hidden===false&&slitFinderLive(r.anchor)&&slitFinderLive(r.stage?.root)&&
  slitFinderParts(r).every(slitFinderLive)&&!x.lab.active()&&!x.slit.active()&&!opticalLocalTrip&&!opticalLocalReturn&&!opticalQueuedMode&&
  !opticalNearDraw&&!inspectionRoom&&!drag&&!screenDrag&&!roomTransit&&!path.length&&closeToBench()&&inRoom()&&
  !document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&(modal===null||directory.open===modal)&&!lab.open&&
  !$('destinations').open&&!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
  !!stirCanvasContext(renderer)&&slitFinderSurface()&&Array.isArray(r.door.rects));
}
function retireSlitFinder(){
 const q=slitFinderPending;slitFinderPending=null;
 for(const x of q?.hooks??[])if(x.o.onAfterRender===x.wrapped)x.o.onAfterRender=x.old;
}
function queueSlitFinder(r){
 retireSlitFinder();const w=opticalFrameInput(camera);
 if(!slitFinderScope(r,true)||!w)return false;
 cancelOpticalFinder();
 slitFinderPending={r,root:r.stage.root,anchor:r.anchor,parts:slitFinderParts(r),door:r.door,rects:r.door.rects,hull:slitFinderHull(r),
  session:r.session,q:r.session.getState(),pos:{...pos},yaw,pitch,renderer,scene,camera,gl:w.gl,layout:slitFinderRect(w),initialFrame:w.frame,hooks:[]};
 return true;
}
function slitFinderCurrent(t,w){
 return !!(t&&w&&slitFinderScope(t.r,false)&&t.root===t.r.stage.root&&t.anchor===t.r.anchor&&t.parts.every((o,i)=>slitFinderParts(t.r)[i]===o)&&
  t.door===t.r.door&&t.rects===t.r.door.rects&&t.hull===slitFinderHull(t.r)&&t.session===t.r.session&&t.q===t.r.session.getState()&&
  finderSamePoint(t.pos,pos)&&t.yaw===yaw&&t.pitch===pitch&&t.renderer===renderer&&t.scene===scene&&t.camera===camera&&t.gl===w.gl&&
  t.layout===slitFinderRect(w));
}
function prepareSlitFinderFrame(r,display,origin,view){
 const t=slitFinderPending;if(!t)return null;const w=opticalFrameInput(view);
 if(t.r!==r||display!==renderer||origin!==scene||view!==camera||!slitFinderCurrent(t,w)){retireSlitFinder();return null;}
 t.before=w.frame;t.world=view.matrixWorld.clone();t.projection=view.projectionMatrix.clone();t.seen=new Set();
 for(const o of t.parts){
  const old=o.onAfterRender,geometry=o.geometry;
  const wrapped=function(d,s,c,g,m,...args){
   old?.call(this,d,s,c,g,m,...args);
   if(slitFinderPending!==t||d!==display||s!==origin||c!==view||g!==geometry||o.geometry!==geometry||
     ![].concat(o.material??[]).includes(m)||m?.visible===false||m?.colorWrite===false||!(m?.opacity>0)||
     !slitFinderLive(o)||!view.layers.test(o.layers)||stirCanvasContext(d)!==t.gl)return;
   t.seen.add(o);
  };
  t.hooks.push({o,old,wrapped});o.onAfterRender=wrapped;
 }
 return t;
}
function presentSlitFinder(w){
 const t=slitFinderPending,ok=slitFinderCurrent(t,w)&&t.seen?.size===t.parts.length&&t.seen&&
  t.parts.every(o=>t.seen.has(o))&&w.frame===t.before+1&&w.frame>t.initialFrame&&
  t.world?.equals(camera.matrixWorld)&&t.projection?.equals(camera.projectionMatrix)&&opticalOldReady();
 retireSlitFinder();
 if(ok)requestOpticalMode('slit');
}
// A native directory choice is a one-shot request for the first fresh ordinary
// submission from the very same physical prism station. No menu/near frame,
// stale prism receipt, independent lesson or opticalMode queue can authorize it.
const opticalFinderCatalog=item=>item?.id==='optics-workshop'&&item.href==='/optical/index.html';
function cancelOpticalFinder(){opticalFinderMenu=null;opticalFinderPending=null;}
function opticalFinderScope(mode){
 const x=opticalHall,r=x?.room;
 return !!(!slitFinderPending&&r&&physicalRoom===r&&inRoom()&&closeToBench()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&!document.hidden&&document.visibilityState!=='hidden'&&document.hasFocus?.()!==false&&slitFinderSurface()&&
   !lab.open&&!$('destinations').open&&!keys.size&&!opticalLocalTrip&&!opticalLocalReturn&&!opticalQueuedMode&&!slitOwns(r)&&!slitOnCanvas&&!opticalNearDraw&&
   !leftPorcelainInputOwned()&&!massBlocked()&&!crystalArea?.claimed()&&!thermalArea?.claimed()&&!circuitInspect&&!transformerDisplay?.blocks&&!inductionHall?.blocks&&
   !weakAcidHall?.near&&!weakAcidHall?.blocked&&!reliabilityHall?.near&&!reliabilityHall?.handback&&!condensationHall?.near&&!condensationHall?.pendingInput()&&
   !seedActive()&&!stirViewActive()&&!physicsSoundHall?.blocksCanvas()&&!physicsInclineHall?.blocksCanvas()&&!physicsPendulumHall?.blocksCanvas()&&!physicsAccelerationHall?.blocksCanvas()&&
   !physicsBuoyancy?.near&&!physicsBuoyancy?.holding&&!physicsBuoyancy?.image&&!biologyLeaf?.near&&!biologyLeaf?.holding&&!biologyLeaf?.image&&!biologyCell?.near&&!biologyCell?.holding&&!biologyCell?.image&&
   !opticalBenchImageOnCanvas&&!titrationImageOnCanvas&&!fractionOnCanvas&&!circleOnCanvas&&!cubeNearOnCanvas&&!galvanicNearOnCanvas&&!moleculeNearOnCanvas&&!cupPaperOnCanvas&&!filterImageOnCanvas&&!dayImageOnCanvas&&!seedSpatialImageOnCanvas&&
   !x.lab.isHeld()&&x.lab.nearId()===null&&x.lab.active()===(mode==='workbench')&&r.session&&r.controls&&r.stage&&finderInstalled(r));
}
function opticalFinderSnapshot(mode){
 if(!opticalFinderScope(mode))return null;
 const x=opticalHall,r=x.room,a=x.lab,surface=forceReadSurface(renderer),physicalRoot=r.stage.root,stone=physicalRoot.getObjectByName('continuous stone worktop');
 if(!surface||!stone||!worldVisible(physicalRoot)||!worldVisible(stone)||!r.anchor||!worldVisible(r.anchor)||!a.holder||!a.support?.root||!a.stage?.root()||!r.door?.bench||!r.door.rects.some(q=>q===r.door.bench)||
    (mode==='workbench'?(!worldVisible(a.stage.root())||!worldVisible(a.support.root)):r.controls.element.hidden!==false))return null;
 const screen=mode==='prism'?r.stage.view()?.screen:null;
 const nodes=[physicalRoot,stone,r.anchor,a.holder,a.support.root,a.stage.root(),...(mode==='prism'?[screen]:[])];
 if(nodes.some(n=>!n||scene.getObjectById(n.id)!==n)||mode==='prism'&&(!worldVisible(screen)||!screen.geometry||screen.material?.visible===false)||stone.material?.visible===false)return null;
 physicalRoot.updateWorldMatrix(true,true);r.anchor.updateWorldMatrix(true,false);
 const q=a.state;
 return {mode,x,r,stage:r.stage,session:r.session,source:r.session.getState(),controls:r.controls,door:r.door,rects:r.door.rects,bench:r.door.bench,rectStamp:JSON.stringify([r.door.releaseZ,r.door.rects.map(o=>[o.minX,o.maxX,o.minZ,o.maxZ]),a.support.rect]),
   nodes:nodes.map(n=>({n,parent:n.parent,visible:worldVisible(n),matrix:n.matrixWorld.clone(),geometry:n.geometry,gv:n.geometry?.attributes.position?.version,material:n.material,materialVisible:n.material?.visible,materialOpacity:n.material?.opacity})),
   renderer,scene,camera,canvas,surface,pose:[pos.x,pos.z,yaw,pitch],world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),model:mode==='workbench'?JSON.stringify([q.model,q.preset,q.selected,q.history]):null,result:mode==='workbench'?q.result:null};
}
function opticalFinderMatches(q,frame){
 if(!q||!Number.isSafeInteger(frame))return false;
 const n=opticalFinderSnapshot(q.mode);
 return !!(n&&n.x===q.x&&n.r===q.r&&n.stage===q.stage&&n.session===q.session&&n.source===q.source&&n.controls===q.controls&&n.door===q.door&&n.rects===q.rects&&n.bench===q.bench&&n.rectStamp===q.rectStamp&&
   n.renderer===q.renderer&&n.scene===q.scene&&n.camera===q.camera&&n.canvas===q.canvas&&n.surface.gl===q.surface.gl&&n.surface.frame===frame&&n.surface.layout===q.surface.layout&&
   n.pose.every((v,i)=>v===q.pose[i])&&n.world.equals(q.world)&&n.lens.equals(q.lens)&&n.model===q.model&&n.result===q.result&&n.nodes.length===q.nodes.length&&
   n.nodes.every((v,i)=>{const z=q.nodes[i];return v.n===z.n&&v.parent===z.parent&&v.visible===z.visible&&v.matrix.equals(z.matrix)&&v.geometry===z.geometry&&v.gv===z.gv&&v.material===z.material&&v.materialVisible===z.materialVisible&&v.materialOpacity===z.materialOpacity;}));
}
function captureOpticalFinder(){
 cancelOpticalFinder();
 const x=opticalHall,r=x?.room;if(!r||physicalRoom!==r||busy())return;
 const mode=opticalOwns(r)?'workbench':'prism';
 // Near/held/slit are checked before the old open-directory behavior retires
 // them. Editing a paused directory cannot turn such a visit into admission.
 if(!opticalFinderScope(mode)||(mode==='workbench'?!x.lab.actual(opticalFrameInput(camera)):!opticalOldReady()))return;
 opticalFinderMenu=opticalFinderSnapshot(mode);
}
function opticalFinderChoice(item){
 const q=opticalFinderMenu;
 if(!opticalFinderCatalog(item)||!q||!opticalFinderMatches(q,q.surface.frame))return null;
 return {station:q.r,here:true,label:'光路工坊',opticalFinderMode:q.mode,nativeLabel:'馆内光路工坊',ariaLabel:'在当前物理馆原三棱镜实验台操作光路工坊；完整独立教具仍可单独打开'};
}
function requestOpticalFinder(item,trigger,standalone,mode){
 const q=opticalFinderMenu,original=finderOriginalActions.get(standalone);
 if(!directory.open||!q||q.mode!==mode||!opticalFinderCatalog(item)||original?.id!==item.id||original.href!==item.href||trigger.dataset.scienceFinder!==item.id||trigger.hidden||trigger.disabled||!trigger.isConnected||!standalone.isConnected||!$('entries').contains(trigger)||!$('entries').contains(standalone)||!opticalFinderMatches(q,q.surface.frame))return false;
 retireSlitFinder();opticalFinderMenu=null;opticalFinderPending=q;opticalPrismReceipt=null;
 if(q.mode==='workbench')q.x.lab.invalidate();
 prevFocus=root;directory.close();root.focus({preventScroll:true});return true;
}
function opticalFinderPrepare(r,display,origin,view,gl,before){
 const q=opticalFinderPending;if(!q)return null;
 if(!q.attempted||busy()||document.activeElement!==root||r!==q.r||display!==q.renderer||origin!==q.scene||view!==q.camera||gl!==q.surface.gl||before!==q.surface.frame||!opticalFinderMatches(q,before)){opticalFinderPending=null;return null;}
 return q;
}
function takeOpticalFinder(q,r,display,origin,view,gl,before){
 const p=opticalFinderPending;opticalFinderPending=null;
 return q&&q===p&&r===q.r&&display===q.renderer&&origin===q.scene&&view===q.camera&&gl===q.surface.gl&&before===q.surface.frame&&
   display.info?.render?.frame===before+1&&!busy()&&document.activeElement===root&&dayDrawCommitted(display,origin,gl,before)&&opticalFinderMatches(q,before+1)?q:null;
}
function opticalWalkRoute(from,to,room){
 if(!room||room.door.classify(from)!=='inside'||room.door.classify(to)!=='inside')return null;
 const rects=room.door.rects,points=[from,to,...[[1.24,2.4],[1.24,1.34],[1.24,.75],[0,2.55],[0,1.34],[.94,.19045],[1.24,-.39],[3.95,2.5],[3.95,.2]].map(p=>room.door.toWorld(...p))],radius=.42;
 const safe=p=>room.door.classify(p)==='inside'&&!rects.some(q=>p.x>q.minX-radius&&p.x<q.maxX+radius&&p.z>q.minZ-radius&&p.z<q.maxZ+radius);
 const pass=(a,b)=>{if(!safe(a)||!safe(b))return false;const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.08));let p=a;for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};p=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},rects,campus.bounds,radius);if(Math.hypot(q.x-p.x,q.z-p.z)>2e-6)return false;}return true;};
 const prev=new Map([[0,-1]]),queue=[0];for(let i=0;i<queue.length&&!prev.has(1);i++){const a=queue[i];for(let b=1;b<points.length;b++)if(!prev.has(b)&&pass(points[a],points[b])&&pass(points[b],points[a])){prev.set(b,a);queue.push(b);}}
 if(!prev.has(1))return null;const route=[];for(let i=1;i!==0;i=prev.get(i))route.unshift(points[i]);return route;
}
function opticalRetireHost(){
 if(inspectionRoom===opticalHall?.room)endBenchInspection();clearScreenDrag();invalidatePrismSourceFrame();
 if(drag){const id=drag.id;drag=null;root.classList.remove('rotating');if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);}
 keys.clear();last=null;
}
function installOpticalRoomControls(r){
 if(!opticalHall||r!==opticalHall.room||!r.controls)return false;
 if(!opticalHall.button){const button=document.createElement('button');button.type='button';button.className='optical-hall-entry';button.textContent='光路工坊';button.setAttribute('aria-label','在同一物理台切换到光路工坊');button.addEventListener('click',()=>requestOpticalMode('workbench'));(r.controls.toolsHost??r.controls.element).append(button);opticalHall.button=button;
  const work=opticalHall.lab.mountControls($('live-bench-anchor'),requestOpticalMode,()=>opticalFrameInput());
  if(opticalHall.slit){const slit=document.createElement('button');slit.type='button';slit.className='optical-hall-entry';slit.textContent='双缝干涉';slit.setAttribute('aria-label','在同一物理台切换到双缝干涉');slit.addEventListener('click',()=>requestOpticalMode('slit'));(r.controls.toolsHost??r.controls.element).append(slit);
   const row=work?.element?.querySelector('.optical-hall-row');if(row){const b=document.createElement('button');b.type='button';b.textContent='双缝干涉';b.addEventListener('click',()=>requestOpticalMode('slit'));row.append(b);}}
 }
 return true;
}
function deployOptical(){
 const x=opticalHall;if(!x||!opticalOldReady()||!x.lab.safe(pos,x.room.door))return false;
 if(!x.lab.begin({walker:pos,door:x.room.door}))return false;opticalPrismReceipt=null;opticalLocalTrip=null;keys.clear();$('live-bench-anchor').style.setProperty('--bench-x','50%');root.focus({preventScroll:true});
 const a=x.lab.holder.getWorldPosition(new window.THREE.Vector3());yaw=Math.atan2(pos.x-a.x,pos.z-a.z);pitch=Math.max(-1.1,Math.min(.92,Math.atan2(a.y-1.65,Math.hypot(pos.x-a.x,pos.z-a.z))));last=null;return true;
}
function requestOpticalMode(mode){
 retireSlitFinder();opticalFinderPending=null;
 const x=opticalHall,r=x?.room;if(!x||physicalRoom!==r||busy()||roomTransit||path.length||document.hidden||!closeToBench())return false;
 if(mode==='slit'&&x.slit){
  if(x.lab.active()){
   if(x.lab.isHeld()||x.lab.nearId()!==null)return false;
   if(!requestOpticalMode('prism'))return false;opticalQueuedMode='slit';return true;
  }
  if(x.slit.active()||!opticalOldReady()||drag||screenDrag||inspectionRoom||opticalLocalTrip||opticalLocalReturn)return false;
  if(!x.slit.begin())return false;opticalPrismReceipt=null;keys.clear();$('live-bench-anchor').style.setProperty('--bench-x','50%');root.focus({preventScroll:true});last=null;return true;
 }
 if(x.slit?.active()&&(mode==='prism'||mode==='workbench')){
  if(x.slit.isHeld()||x.slit.view()!=='walk')return false;
  opticalRetireHost();x.slit.end({restoreControls:true});opticalPrismReceipt=null;refreshPrismReceiver(r);root.focus({preventScroll:true});
  if(mode==='workbench')opticalQueuedMode='workbench';return true;
 }
 if(mode==='workbench'){
  if(!opticalOldReady()||x.lab.active()||drag||screenDrag||inspectionRoom||opticalLocalTrip)return false;
  x.departure={p:{x:pos.x,z:pos.z},yaw,pitch};
  if(x.lab.safe(pos,r.door))return deployOptical();
  const target=r.door.toWorld(1.24,2.4),route=opticalWalkRoute(pos,target,r);
  if(!route?.length||!x.lab.safe(target,r.door)){x.departure=null;return false;}
  opticalRetireHost();path=route;roomTransit=true;opticalLocalTrip={route,target};return true;
 }
 if(mode==='prism'&&x.lab.active()){
  const saved=x.departure;opticalRetireHost();x.lab.end({restoreControls:true});x.departure=null;refreshPrismReceiver(r);root.focus({preventScroll:true});
  if(saved){if(Math.hypot(pos.x-saved.p.x,pos.z-saved.p.z)<.061){yaw=saved.yaw;pitch=saved.pitch;}else{const route=opticalWalkRoute(pos,saved.p,r);if(route?.length){path=route;roomTransit=true;opticalLocalReturn={route,target:saved.p,yaw:saved.yaw,pitch:saved.pitch};}}}
  return true;
 }
 return false;
}
function opticalDeparture(r){
 if(r===opticalHall?.room)stopPrismScreen();
 retireSlitFinder();opticalFinderPending=null;
 if(!opticalHall||r!==opticalHall.room)return;cancelOpticalFinder();opticalPrismReceipt=null;
 if(!opticalLocalReturn||opticalLocalReturn.route!==path)opticalQueuedMode=null;
 if(slitOwns(r)){opticalRetireHost();opticalHall.slit.end({restoreControls:false});r.stage?.deactivate();return;}
 if(opticalLocalTrip&&opticalLocalTrip.route!==path){opticalLocalTrip=null;opticalHall.departure=null;}
 if(!opticalOwns(r))return;
 opticalRetireHost();opticalHall.lab.end({restoreControls:false});opticalHall.departure=null;r.stage?.deactivate();
}
function opticalWalkMonitor(){
 if(opticalLocalTrip){const q=opticalLocalTrip;if(q.route!==path||physicalRoom!==opticalHall?.room){opticalLocalTrip=null;if(opticalHall)opticalHall.departure=null;}
 else if(!path.length&&!roomTransit){if(Math.hypot(pos.x-q.target.x,pos.z-q.target.z)<.061&&opticalHall.lab.safe(pos,opticalHall.room.door))q.arrived=true;else{opticalLocalTrip=null;opticalHall.departure=null;}}}
 if(opticalLocalReturn){const q=opticalLocalReturn;if(q.route!==path||physicalRoom!==opticalHall?.room)opticalLocalReturn=null;else if(!path.length&&!roomTransit){if(Math.hypot(pos.x-q.target.x,pos.z-q.target.z)<.061){yaw=q.yaw;pitch=q.pitch;}opticalLocalReturn=null;}}
}
function opticalOrdinaryReceipt(r,display,origin,view,gl,before,finderPrepared){
 // No two directory intents may own one physical prism frame. A corrupt
 // simultaneous claim retires both; manual and original old-mode paths remain.
 if(opticalFinderPending&&slitFinderPending){cancelOpticalFinder();retireSlitFinder();}
 const finder=takeOpticalFinder(finderPrepared,r,display,origin,view,gl,before);
 if(!opticalHall||r!==opticalHall.room||!gl||!Number.isSafeInteger(before)||!Number.isSafeInteger(display?.info?.render?.frame)||!dayDrawCommitted(display,origin,gl,before)){if(opticalHall?.lab.active())opticalHall.lab.invalidate();opticalPrismReceipt=null;retireSlitFinder();return;}
 opticalNearDraw=false;if(slitOwns(r))return;const w=opticalFrameInput(view);if(!w)return;
 if(opticalOwns(r)){if(opticalHall.lab.nearId()!==null)opticalHall.lab.leaveNear();opticalHall.lab.present(w);return;}
 if(!roomTransit&&!path.length&&closeToBench()&&!busy()&&!document.hidden&&r.controls?.element.hidden===false){opticalPrismReceipt={room:r,state:r.session.getState(),renderer:display,gl,frame:w.frame,world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone(),rect:`${w.rect.left}|${w.rect.top}|${w.rect.width}|${w.rect.height}`};
  if(opticalLocalTrip?.arrived){if(!deployOptical()){opticalLocalTrip=null;opticalHall.departure=null;}}
  else if(opticalQueuedMode&&!opticalLocalReturn){const next=opticalQueuedMode;opticalQueuedMode=null;requestOpticalMode(next);}
  else if(slitFinderPending)presentSlitFinder(w);
  else if(finder?.mode==='prism'&&opticalOldReady())requestOpticalMode('workbench');}
 else{opticalPrismReceipt=null;retireSlitFinder();}
}
function opticalNearFrame(t){
 if(!opticalScope()){if(opticalHall?.lab.active())opticalHall.lab.leaveNear();return false;}if(opticalHall.lab.nearId()===null)return false;
 physicsBuoyancy?.updateNav();biologyLeaf?.updateNav();biologyCell?.updateNav();
 const display=renderer,origin=scene,rect=root.getBoundingClientRect(),p=opticalHall.lab.closeView({camera,rect,scene}),gl=dayCanvasWitness(display),before=display?.info?.render?.frame;
 if(!p||!gl||!Number.isSafeInteger(before)){opticalHall.lab.leaveNear();return false;}
 if(!inspectionCamera)inspectionCamera=new window.THREE.PerspectiveCamera(48,camera.aspect,camera.near,camera.far);
 const view=inspectionCamera;view.position.fromArray(p.position);view.up.fromArray(p.up);view.fov=p.fov;view.aspect=rect.width/rect.height;view.near=p.near;view.far=p.far;view.clearViewOffset();view.lookAt(new window.THREE.Vector3(...p.target));view.updateMatrixWorld(true);view.updateProjectionMatrix();
 try{display.render(origin,view);}catch(_){opticalHall.lab.leaveNear();return false;}
 if(!Number.isSafeInteger(display.info?.render?.frame)||!dayDrawCommitted(display,origin,gl,before)){opticalHall.lab.leaveNear();return false;}
 opticalNearDraw=true;last=t;opticalHall.lab.present(opticalFrameInput(view));return true;
}
function invalidateOpticalHall(){stopPrismScreen();retireSlitFinder();opticalFinderPending=null;opticalPrismReceipt=null;opticalQueuedMode=null;if(opticalHall?.slit?.active())opticalHall.slit.invalidate();if(opticalHall?.lab.active())opticalHall.lab.invalidate();if(opticalLocalTrip){opticalLocalTrip=null;opticalHall.departure=null;}}
function slitFrame(t){
 if(!slitOwns(physicalRoom))return false;
 if(!slitScope()){opticalHall.slit.invalidate();last=t;return true;}
 physicsBuoyancy?.updateNav();biologyLeaf?.updateNav();biologyCell?.updateNav();const before=renderer.info?.render?.frame;
 opticalHall.slit.frame(camera);
 if(renderer.info?.render?.frame>before)slitOnCanvas=true;
 $('place').textContent=physicalRoom.name+' · 双缝干涉';last=t;return true;
}

const resumesMountedControls=r=>r?.resumeMountedControls===true&&r.controls?.element.hidden===true;
function releaseSharedTripPress(from){
 // Its captured floor press cannot rotate or click after this trip ends.
 if(from?.earthTrip?.hull&&drag?.sharedPressOwner===from){
   const id=drag.id;drag=null;root.classList.remove('rotating');
   if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
 }
}
function abandonEarthTrip(reopen,restoreDepartureView=false){
 const from=physicalRoom,trip=from?.earthTrip;
 if(!trip)return;
 releaseSharedTripPress(from);
 delete from.earthTrip;roomTransit=false;
 const saved=reopen&&restoreDepartureView&&trip.departureView;
 if(saved&&inRoom()&&(!closeToBench()||Math.hypot(pos.x-saved.x,pos.z-saved.z)>.85)){
   // Keep the last station, but do not suggest that its controls belong
   // to this corridor view. A separate explicit return can guide us back.
   from.chemistryReturnToSeat=true;
   return;
 }
 if(reopen&&closeToBench()){
   if(saved){
     // A deliberately stopped short chemistry handoff returns the original
     // framing relative to the same apparatus. Keep the reached floor point.
     const x=pos.x-saved.anchor.x,z=pos.z-saved.anchor.z,
       heading=Math.atan2(x,z),rise=Math.atan2(saved.anchor.y-1.65,Math.hypot(x,z));
     yaw=heading+saved.yawOffset;
     pitch=Math.max(-1.1,Math.min(.92,rise+saved.pitchOffset));
   }
   activateRoom();
 }
}
function stopRoute(reopenEarth=false,{pauseEntry=false}={}){
 cancelEarthPlace();
 crystalPlazaArrival=null;
 retireSlitFinder();opticalFinderPending=null;
 inductionHall?.cancelFinder();
 // Retire the rear press while it still owns drag and the viewport capture.
 retireLensFixedPress();
 if(physicalRoom?.stationId==='science-digestive'&&digestiveRear?.wants)stopDigestiveRear(physicalRoom);
 const ordinaryEntry=Object.prototype.hasOwnProperty.call(path,'ordinaryRoomEntry');
 const keepEntry=pauseEntry&&ordinaryEntry&&roomTransit&&path.length>0&&!!physicalRoom&&!physicalRoom.earthTrip;
 cancelStir('route');
 if(physicalRoom?.exitGuidance)delete physicalRoom.exitGuidance;
 cancelSeedView();endBenchInspection();cancelDayInspection();cancelHeatInspection();cancelForceInspection();physicalRoom?.cancelBenchAction?.();abortPaperDrag();clearScreenDrag();keys.clear();
 if(!keepEntry){
   if(ordinaryEntry)roomTransit=false;
   path=[];destination=null;if(routeMark)routeMark.visible=false;
 }
 drag=null;root.classList.remove('rotating');
 if(physicalRoom?.earthTrip)abandonEarthTrip(reopenEarth);
}
// One physical math table, two independent apparatus states. The
// fraction eye shares the existing scene and original walker coordinates.
// All operations are authorized by a submitted frame of the current model.
let fractionView=null,fractionDraw=null,fractionOnCanvas=false;
// Use the original strict physical surface contract, not a merely
// positive canvas: root-to-projection correspondence is required for
// both real piece picking and the evidence a teacher can actually see.
function fractionSurface(display){return microscopeObjectiveRect()?forceReadSurface(display):null;}
function fractionMounted(r){
 return !!r&&r===roomMap.get('math')&&r.mathTool==='fraction'&&campus?.mathToolDisplay?.choice()==='fraction'&&
   r.stage===campus.mathFractionBench&&r.stage.active.visible&&scene?.getObjectById(r.stage.root.id)===r.stage.root&&
   worldVisible(r.stage.root);
}
function fractionScope(r){
 return fractionMounted(r)&&r===physicalRoom&&fractionView?.room===r&&inspectionRoom===r&&
   r.controls?.element.hidden===false&&closeToBench()&&!roomTransit&&!path.length&&!busy()&&!document.hidden&&!$('destinations').open;
}
function releaseFractionPress(){
 const x=fractionView,p=x?.press;if(!x||!p)return false;
 x.press=null;x.room.stage.clearPreview();x.room.controls?.setGesture(false);
 root.classList.remove('screen-grabbing');if(root.hasPointerCapture?.(p.id))root.releasePointerCapture(p.id);
 return true;
}
// Keyboard trial owns only the existing physical ghost. It never mutates
// the FractionCore session until an explicit, currently presented commit.
function fractionTrialMessage(r,text){
 // Use the original dock status/ARIA live line. The bundled controls and
 // source stay unchanged, and ordinary controls still own normal messages.
 const n=r.controls.element.querySelector('.fraction-native-status'),value=text??r.session.getState().message??'';
 if(n&&n.textContent!==value)n.textContent=value;
}
function clearFractionTrial(message=null){
 const x=fractionView;if(!x?.trial)return false;
 x.trial=null;x.room.stage.clearPreview();x.room.controls.setGesture(false);
 fractionTrialMessage(x.room,message);return true;
}
function invalidateFraction(){
 releaseFractionPress();clearFractionTrial();fractionDraw=null;fractionView?.room.controls?.setPresented(false);
}
function closeFractionView(){
 const x=fractionView;if(!x)return false;
 invalidateFraction();fractionView=null;if(inspectionRoom===x.room)inspectionRoom=null;
 root.parentElement?.removeAttribute('data-fraction-view');
 x.room.controls.setVisible(false);keys.clear();last=null;return true;
}
function fractionPresent(r){
 const d=fractionDraw,s=d&&fractionSurface(renderer);
 return !!(d&&fractionScope(r)&&d.r===r&&d.state===r.session.getState()&&r.stage.view().snapshot===d.state&&
   d.origin===scene&&d.display===renderer&&s&&s.gl===d.gl&&s.layout===d.layout&&s.frame===d.seq&&
   d.world.equals(d.view.matrixWorld)&&d.lens.equals(d.view.projectionMatrix));
}
function fractionFrame(r,e){
 if(!fractionPresent(r)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 const d=fractionDraw,v=d.rect,top=document.elementFromPoint?.(e.clientX,e.clientY);
 if(e.clientX<v.left||e.clientX>=v.left+v.width||e.clientY<v.top||e.clientY>=v.top+v.height||top&&!root.contains(top))return null;
 return {camera:d.view,scene:d.origin,rect:v,x:e.clientX,y:e.clientY};
}
function drawFraction(r,t){
 if(!fractionScope(r)){closeFractionView();return false;}
 const x=fractionView,box=root.getBoundingClientRect(),display=renderer,origin=scene,s=fractionSurface(display),q=r.session.getState();
 const plan=s&&r.stage.makeView(camera,{...x.options,width:box.width,height:box.height});
 if(!plan||r.stage.view().snapshot!==q){invalidateFraction();return true;}
 const view=plan.camera,v={left:box.left,top:box.top,width:box.width,height:box.height};
 const previous=fractionDraw;
 if(x.trial&&(x.trial.snapshot!==q||document.activeElement!==root||x.trial.layout!==s.layout||x.trial.gl!==s.gl||
   !x.trial.world.equals(view.matrixWorld)||!x.trial.lens.equals(view.projectionMatrix)))clearFractionTrial();
 if(previous&&(previous.gl!==s.gl||previous.layout!==s.layout||previous.state!==q||
   !previous.world.equals(view.matrixWorld)||!previous.lens.equals(view.projectionMatrix)))invalidateFraction();
 fractionDraw=null;
 const trial=x.trial,layer=r.stage.view(),ghost=trial?.valid&&layer.preview.visible&&layer.previewId===trial.id?
   layer.preview.children.find(o=>o.isMesh):null;
 let returned=false,submittedGhost=false;const original=ghost?.onAfterRender;
 if(ghost)ghost.onAfterRender=function(display2,scene2,eye,...args){
   original?.call(this,display2,scene2,eye,...args);
   if(display2===display&&scene2===origin&&eye===view)submittedGhost=true;
 };
 try{display.render(origin,view);returned=true;}catch(_){}finally{if(ghost)ghost.onAfterRender=original;}
 const after=returned&&fractionSurface(display);
 if(!after||after.gl!==s.gl||after.layout!==s.layout||after.frame===s.frame||
   !dayDrawCommitted(display,origin,s.gl,s.frame)||!fractionScope(r)||r.session.getState()!==q){
   invalidateFraction();return true;
 }
 fractionOnCanvas=true;circleOnCanvas=false;
 x.options={mode:plan.mode,track:plan.track||x.options.track,cell:plan.cell,row:plan.row};
 const same=previous&&previous.state===q&&previous.origin===origin&&previous.display===display&&previous.gl===s.gl&&
   previous.layout===s.layout&&previous.sceneCount===origin.children.length&&previous.world.equals(view.matrixWorld)&&previous.lens.equals(view.projectionMatrix);
 const proof={camera:view,scene:origin,rect:v,slots:plan.slots};
 // Same static seated frame and exact model need not repeat dozens of
 // scene raycasts each animation tick. Explicit checks always re-evaluate.
 const whole={a:same&&previous.whole.a===true||r.stage.wholeVisible(q,proof,'a'),
   b:same&&previous.whole.b===true||r.stage.wholeVisible(q,proof,'b')};
 r.controls.setView(plan);fractionDraw={r,display,origin,view,gl:s.gl,layout:s.layout,seq:after.frame,rect:v,slots:plan.slots,state:q,whole,sceneCount:origin.children.length,
   world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone(),
   trial:submittedGhost&&x.trial===trial&&ghost?.parent?.visible?{trial,ghost,world:ghost.matrixWorld.clone()}:null};
 r.controls.setPresented(true,whole);last=t;return true;
}
function fractionAction(r,action,value){
 if(r!==physicalRoom||!fractionMounted(r)||fractionView?.room!==r)return false;
 if(action==='exit-view'){closeFractionView();root.focus({preventScroll:true});return true;}
 if(!fractionScope(r)||!fractionSurface(renderer))return false;
 if(action==='draft'){invalidateFraction();return true;}
 if(action==='read-view'){
   if(!fractionPresent(r)||r.controls.isDraft())return false;
   invalidateFraction();fractionView.options={...fractionView.options,...value};return true;
 }
 if(action==='check'){
   const d=fractionDraw;
   if(!fractionPresent(r)||r.controls.isDraft()||fractionView.press||fractionView.trial||!d.whole[value])return false;
   if(!r.stage.wholeVisible(d.state,{camera:d.view,scene:d.origin,rect:d.rect,slots:d.slots},value)){
     d.whole={...d.whole,[value]:false};r.controls.setPresented(true,d.whole);return false;
   }
 }
 // A newer explicit widget action retires the held preview, even if
 // the model rejects the input or the resulting value is unchanged.
 invalidateFraction();
 const q=r.session.dispatch(action,value);
 paintRoom(r,q);return q;
}
function beginFractionView(r){
 if(!fractionMounted(r)||r!==physicalRoom||!closeToBench()||roomTransit||path.length||busy()||
    document.hidden||!fractionSurface(renderer))return false;
 if(fractionView?.room===r)return true;
 if(inspectionRoom||drag||screenDrag)return false;
 const b=root.getBoundingClientRect(),options={mode:'overview',track:'a',cell:3,row:0};
 r.stage.update(r.session.getState());
 if(!r.stage.makeView(camera,{...options,width:b.width,height:b.height}))return false;
 fractionDraw=null;fractionView={room:r,options,press:null,trial:null};inspectionRoom=r;
 r.controls.update(r.session.getState());r.controls.setVisible(true);r.controls.setPresented(false);
 root.parentElement?.setAttribute('data-fraction-view','overview');
 keys.clear();last=null;$('place').textContent='数学馆 · 分数条';$('enter-hall').hidden=true;root.focus({preventScroll:true});return true;
}
// The third mathematical tool uses the same mounted table and native
// renderer. This initial phase grants camera observation, not unreviewed
// scientific mutations or records.
let circleView=null,circleDraw=null,circleOnCanvas=false;
function circleMounted(r){
 const st=campus?.mathToolDisplay?.circle?.();
 return !!(r&&r===roomMap.get('math')&&r.mathTool==='circle'&&campus.mathToolDisplay.choice()==='circle'&&st&&r.stage===st&&
   st.root.visible&&scene?.getObjectById(st.root.id)===st.root&&worldVisible(st.root));
}
function circleScope(r){return circleMounted(r)&&r===physicalRoom&&circleView?.room===r&&inspectionRoom===r&&
 r.controls?.element.hidden===false&&closeToBench()&&!roomTransit&&!path.length&&!busy()&&!document.hidden&&!$('destinations').open;}
function releaseCirclePress(commit=false){
 const x=circleView,p=x?.press;if(!p)return false;x.press=null;root.classList.remove('screen-grabbing');
 try{if(root.hasPointerCapture?.(p.id))root.releasePointerCapture(p.id);}catch(_){}
 if(p.grip){
   // The original independent wheel rolls back an uncommitted grab to
   // its actual pre-grab state, not to a fictitious whole turn.
   if(!commit){x.pending=null;x.room.session.commit(p.base);x.room.stage.update(p.base);x.room.controls.update(p.base);}
   circleDraw=null;x.room.controls.setPresented(false);
 }
 return true;
}
function retireCircleForAction(r){
 const grip=circleView?.press?.grip;releaseCirclePress();
 if(grip){drawCircle(r,performance.now());return circlePresent(r);}
 return true;
}
function cancelCirclePending(x){if(x?.pending){x.room.stage.update(x.room.session.getState());x.pending=null;}}
function stopCircleRun(x){if(x)x.run=null;}
function invalidateCircle(){const x=circleView;releaseCirclePress();cancelCirclePending(x);stopCircleRun(x);circleDraw=null;if(x){x.room.controls.update(x.room.session.getState());x.room.controls.setPresented(false);}}
function closeCircleView(){
 const x=circleView;if(!x)return false;invalidateCircle();circleView=null;if(inspectionRoom===x.room)inspectionRoom=null;
 root.parentElement?.removeAttribute('data-circle-view');x.room.controls.setVisible(false);keys.clear();last=null;return true;
}
function circlePresent(r){const d=circleDraw,s=d&&fractionSurface(renderer);
 return !!(d&&circleScope(r)&&d.r===r&&d.state===r.session.getState()&&r.stage.view().snapshot===d.state&&
 d.origin===scene&&d.display===renderer&&d.actual===true&&s&&s.gl===d.gl&&s.layout===d.layout&&s.frame===d.seq&&
 d.world.equals(d.view.matrixWorld)&&d.lens.equals(d.view.projectionMatrix));}
function submitCircleState(r,next,now=performance.now()){
 const x=circleView,before=r.session.getState();
 if(!x||!next?.q?.ok||!circlePresent(r))return false;
 if(next===before)return true;
 if(!r.stage.update(next))return false;
 x.pending={before,next};circleDraw=null;r.controls.setPresented(false);
 drawCircle(r,now);
 return r.session.getState()===next;
}
function circleAction(r,action,value){
 if(r!==physicalRoom||circleView?.room!==r||!circleMounted(r))return false;
 if(action==='exit'){closeCircleView();root.focus({preventScroll:true});return true;}
 if(!circleScope(r)||!fractionSurface(renderer))return false;
 const x=circleView,o=x.options,V=window.ScienceCircleHallView;
 if(action==='run'){
   if(x.run){stopCircleRun(x);r.controls.setPresented(circlePresent(r),{keep:circleDraw?.keep});return true;}
   const q=r.session.getState().q;if(!circlePresent(r)||q.angleDeg>=720)return false;
   if(!retireCircleForAction(r))return false;if(o.mode==='saved'){x.options={...o,mode:'wheel'};circleDraw=null;drawCircle(r,performance.now());if(!circlePresent(r))return false;}
   x.run={goal:(Math.floor(q.angleDeg/360)+1)*360,last:null};
   r.controls.setPresented(true,{running:true});return true;
 }
 if(action==='model'){
   if(!circlePresent(r)||!value||!['diameterCm','mode','angleDeg','reset'].includes(value.key))return false;
   if(!retireCircleForAction(r))return false;stopCircleRun(x);
   const next=r.session.propose(value.key,value.value);if(!next)return false;
   if(next===r.session.getState()){r.controls.update(next);r.controls.setPresented(true,{keep:circleDraw?.keep});return true;}
   // A different physical wheel or motion mode is visible on the wheel,
   // never silently changed while the old retained comparison is on screen.
   if(o.mode==='saved'||o.mode==='live'&&['diameterCm','mode'].includes(value.key))x.options={...o,mode:'wheel'};
   return submitCircleState(r,next);
 }
 if(action==='keep'){
   if(!circlePresent(r)||x.run||x.press)return false;
   const current=r.session.getState();
   if(!current.reference&&!V.readable(window.THREE,r.stage,current,circleDraw,root,document))return false;
   const next=r.session.propose('keep');return !!next&&submitCircleState(r,next);
 }
 invalidateCircle();
 if(action==='view'&&['wheel','overview','live','saved'].includes(value)){x.options={...o,mode:value};}
 else if(action==='fixed'&&['front','top','bottom'].includes(value)&&!['live','saved'].includes(o.mode)){
   x.options={...o,yaw:V.DEFAULT.yaw,pitch:value==='front'?V.DEFAULT.pitch:value==='top'?Math.PI/2:-Math.PI/2};
 }else if(action==='zoom'&&Number.isFinite(value)&&!['live','saved'].includes(o.mode)){
   x.options={...o,zoom:Math.max(.75,Math.min(1.6,Math.round((o.zoom+value)*100)/100))};
 }else return false;
 r.controls.setView(x.options);return true;
}
function drawCircle(r,t){
 if(!circleScope(r)){closeCircleView();return false;}
 const x=circleView,box=root.getBoundingClientRect(),display=renderer,origin=scene,s=fractionSurface(display),V=window.ScienceCircleHallView;
 if(!s){invalidateCircle();return true;}
 const pp=x.press;
 if(pp?.grip&&(!root.hasPointerCapture?.(pp.id)||pp.layout!==s.layout||pp.gl!==s.gl||!pp.grip.model.matrixWorld.equals(pp.grip.world)))releaseCirclePress();
 if(x.press?.grip&&x.press.carry&&!x.pending){
   const p=x.press,a=p.carry,before=r.session.getState();
   if(t>a.last){
     const next=V.carryWheel(window.THREE,p.grip,p.lastX,p.lastY,a.pressure,t-a.last,a.goal);a.last=t;
     if(!next||next.deg===null){invalidateCircle();return true;}
     const to=r.session.propose('angleDeg',next.deg);
     if(!to||!r.stage.update(to)){invalidateCircle();return true;}
     if(to!==before)x.pending={before,next:to};if(next.done)p.carry=null;
   }
 }
 if(x.run&&!x.pending){
   const a=x.run,before=r.session.getState();
   const dt=a.last===null?0:Math.max(0,Math.min(80,t-a.last));a.last=t;
   if(dt>0){
     const value=Math.min(a.goal,before.q.angleDeg+360*dt/1700),next=r.session.propose('angleDeg',value);
     if(!next||!r.stage.update(next)){invalidateCircle();return true;}
     if(next!==before)x.pending={before,next};
   }
 }
 const pending=x.pending,q=pending?.next??r.session.getState(),plan=x.press?.grip?V.gripView(window.THREE,x.press.grip,x.options.mode):V.makeView(window.THREE,r.stage,q,box.width,box.height,x.options);
 if(!plan||r.stage.view().snapshot!==q){invalidateCircle();return true;}
 if(x.press&&(x.press.layout!==s.layout||x.press.gl!==s.gl||!root.hasPointerCapture?.(x.press.id)))releaseCirclePress();
 const previous=circleDraw;circleDraw=null;let returned=false;
 const arm=V.arm(r.stage,display,origin,plan.camera);
 try{display.render(origin,plan.camera);returned=true;}catch(_){}finally{arm.finish();}
 const after=returned&&fractionSurface(display),actual=V.actualSubmission(plan.mode,arm.submitted);
 if(!after||after.gl!==s.gl||after.layout!==s.layout||after.frame===s.frame||!actual||
   !dayDrawCommitted(display,origin,s.gl,s.frame)||!circleScope(r)||x.pending!==pending||r.session.getState()!==(pending?.before??q)){
   invalidateCircle();return true;
 }
 if(pending){
   if(!r.session.commit(q)){invalidateCircle();return true;}x.pending=null;
   if(x.run&&q.q.angleDeg>=x.run.goal)stopCircleRun(x);
 }
 circleOnCanvas=true;fractionOnCanvas=false;x.options={...x.options,mode:plan.mode};
 const v={left:box.left,top:box.top,width:box.width,height:box.height};
 circleDraw={r,display,origin,view:plan.camera,gl:s.gl,layout:s.layout,seq:after.frame,rect:v,slots:plan.slots,state:q,mode:plan.mode,actual,submitted:arm.submitted,
 world:plan.camera.matrixWorld.clone(),lens:plan.camera.projectionMatrix.clone()};
 // The same stationary exact view need not recast a full campus every
 // animation tick. A new observation record still rechecks live rays.
 const same=previous&&previous.state===q&&previous.mode===plan.mode&&previous.gl===s.gl&&previous.layout===s.layout&&previous.world.equals(circleDraw.world)&&previous.lens.equals(circleDraw.lens);
 circleDraw.keep=!x.run&&!x.press?.grip&&(same&&previous.keep===true||V.readable(window.THREE,r.stage,q,circleDraw,root,document));
 if(pending)r.controls.update(q);
 r.controls.setView(x.options);r.controls.setPresented(true,{keep:circleDraw.keep,running:!!x.run,holding:!!x.press?.grip});last=t;return true;
}
function beginCircleView(r){
 if(!circleMounted(r)||r!==physicalRoom||!closeToBench()||roomTransit||path.length||busy()||document.hidden||!fractionSurface(renderer))return false;
 if(circleView?.room===r)return true;
 if(inspectionRoom||drag||screenDrag)return false;
 const b=root.getBoundingClientRect(),V=window.ScienceCircleHallView,options={...V.DEFAULT};
 r.stage.update(r.session.getState());
 if(!V.makeView(window.THREE,r.stage,r.session.getState(),b.width,b.height,options))return false;
 circleDraw=null;circleView={room:r,options,press:null,pending:null,run:null};inspectionRoom=r;
 r.controls.update(r.session.getState());r.controls.setView(options);r.controls.setVisible(true);r.controls.setPresented(false);
 root.parentElement?.setAttribute('data-circle-view','wheel');keys.clear();last=null;
 $('place').textContent='数学馆 · 车轮滚动';$('enter-hall').hidden=true;root.focus({preventScroll:true});return true;
}
function selectMathCircle(r){
 const V=window.ScienceCircleHallView,display=campus?.mathToolDisplay;
 if(!V||!display?.canCircle?.()||!fractionSurface(renderer))return false;
 const stage=display.circle(),session=r.mathTools.circle?.session??window.ScienceLiveCircle.session(window.CircleRollCore,window.CircleRollEvidence);
 const b=root.getBoundingClientRect();
 if(!stage||!stage.update(session.getState())||!V.makeView(window.THREE,stage,session.getState(),b.width,b.height,V.DEFAULT))return false;
 const controls=r.mathTools.circle?.controls??V.build({parent:$('live-bench-anchor'),E:window.CircleRollEvidence,onAction:(a,v)=>circleAction(r,a,v),onExitFocus:()=>root.focus({preventScroll:true})});
 if(!controls)return false;
 r.mathTools.circle={stage,session,controls,anchor:stage.anchor};
 const previous=r.mathTool;
 if(previous!=='cube'&&!restoreMathCube(r))return false;
 if(cubeNearOwns(r))cancelCubeNear();clearScreenDrag();cubeFoldDraw=null;
 r.mathTools.cube={stage:r.stage,session:r.session,controls:r.controls,anchor:r.anchor};
 r.controls?.setVisible(false);
 if(!display.select('circle')){activateRoom();return false;}
 Object.assign(r,r.mathTools.circle,{mathTool:'circle',labName:'车轮滚动'});
 if(beginCircleView(r))return true;
 restoreMathCube(r);if(previous==='fraction')selectMathTool(r,'fraction');else activateRoom();return false;
}
// The real axle/rim grab owns only a complete primary pointer packet.
 // Validate every coalesced held sample before applying the original endpoint.
 // A repeated valid prefix is harmless; a mixed-key or foreign sample cancels
 // the whole grab via its existing pre-grab rollback, without another draw.
function circleGripPacket(e,p,up=false){
 const valid=(s,release=false)=>s?.pointerId===p.id&&s.pointerType===p.type&&s.isPrimary===true&&
  Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&Number.isFinite(s.timeStamp)&&
  !s.altKey&&!s.ctrlKey&&!s.metaKey&&!s.shiftKey&&
  (release?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===-1||s.button===0));
 if(!valid(e,up)||e.timeStamp<p.time)return false;
 let path;try{path=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 if(!Array.isArray(path))return false;
 let last=-Infinity;
 for(const s of path){
  if(!valid(s)||s.timeStamp<last||s.timeStamp>e.timeStamp)return false;
  last=s.timeStamp;
 }
 return true;
}
function startCirclePress(e){
 if(!circleView)return false;e.preventDefault();const x=circleView,r=x.room,d=circleDraw;
 if(x.press||['live','saved'].includes(x.options.mode)||!circlePresent(r)||e.isPrimary!==true||e.button!==0||e.buttons!==1||!Number.isFinite(e.timeStamp)||!['mouse','pen','touch'].includes(e.pointerType))return true;
 const v=d.rect;if(e.clientX<v.left||e.clientX>=v.left+v.width||e.clientY<v.top||e.clientY>=v.top+v.height)return true;
 const base=r.session.getState(),grip=!x.run&&window.ScienceCircleHallView.actualGrip(window.THREE,r.stage,base,d,e.clientX,e.clientY,e.pointerType);
 if(grip&&!circleGripPacket(e,{id:e.pointerId,type:e.pointerType,time:e.timeStamp}))return true;
 try{root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
 stopCircleRun(x);x.press={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,options:{...x.options},gl:d.gl,layout:d.layout,base,grip:grip||null,moved:false,carry:null};
 if(grip)r.controls.setPresented(true,{holding:true});
 root.classList.add('screen-grabbing');root.focus({preventScroll:true});return true;
}
function circleGripSample(e,p,up=false){
 const x=circleView,V=window.ScienceCircleHallView,s=fractionSurface(renderer);
 if(!x||x.press!==p||!p.grip||!s||s.gl!==p.gl||s.layout!==p.layout||!root.hasPointerCapture?.(p.id)||!circleScope(x.room)||
    !circleGripPacket(e,p,up))return false;
 if(!circlePresent(x.room))return false;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(!p.moved&&Math.hypot(dx,dy)<4)return true;
 if(!V.gripBounds(p.grip,e.clientX,e.clientY)&&!p.grip.spin){p.carry=null;return true;}
 const value=V.gripAngle(window.THREE,p.grip,e.clientX,e.clientY);
 if(value===null)return false;
 p.moved=true;p.lastX=e.clientX;p.lastY=e.clientY;
 const r=x.room,current=r.session.getState();
 if(value!==current.q.angleDeg){const next=r.session.propose('angleDeg',value);if(!next||!submitCircleState(r,next))return false;}
 if(x.press!==p)return false;
 if(up){p.carry=null;return true;}
 const pressure=V.edgePressure(p.grip,p.lastX,p.lastY),dir=Math.sign(pressure);
 if(!dir){p.carry=null;return true;}
 if(p.carry?.dir===dir){p.carry.pressure=pressure;return true;}
 const angle=r.session.getState().q.angleDeg,goal=(dir>0?Math.ceil(angle/360):Math.floor(angle/360))*360;
 p.carry=goal===angle?null:{dir,pressure,goal,last:performance.now()+180};return true;
}
function moveCirclePress(e){
 if(!circleView)return false;e.preventDefault();const x=circleView,p=x.press;
 if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time||e.pointerType!==p.type)return true;
 const s=fractionSurface(renderer);
 if(e.isPrimary!==true||e.buttons!==1||!root.hasPointerCapture?.(p.id)||!circleScope(x.room)||s?.layout!==p.layout||s?.gl!==p.gl){releaseCirclePress();return true;}
 p.time=e.timeStamp;
 if(p.grip){if(!circleGripSample(e,p))releaseCirclePress();return true;}
 const V=window.ScienceCircleHallView,dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return true;
 x.options={...p.options,yaw:V.wrap(p.options.yaw-dx*Math.PI/300),pitch:V.wrap(p.options.pitch+dy*Math.PI/300)};
 circleDraw=null;x.room.controls.setPresented(false);return true;
}
function endCirclePress(e,type){
 if(!circleView)return false;e.preventDefault();const x=circleView,p=x.press;if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time||type==='lostpointercapture'&&root.hasPointerCapture?.(p.id))return true;
 if(type==='pointerup'&&e.pointerType!==p.type)return true;
 if(p.grip){
   const valid=type==='pointerup'&&circleGripSample(e,p,true);
   if(x.press===p)releaseCirclePress(valid===true);
   if(circleView===x)drawCircle(x.room,performance.now());
   return true;
 }
 releaseCirclePress();return true;
}
function circleKey(e,k){
 if(!circleView)return false;if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return true;
 if(k==='escape'){e.preventDefault();if(!releaseCirclePress())closeCircleView();root.focus({preventScroll:true});return true;}
 if(e.target?.matches('input,select,textarea,button,[contenteditable]'))return false;
 const x=circleView,V=window.ScienceCircleHallView,step={arrowleft:[-.20,0],arrowright:[.20,0],arrowup:[0,.20],arrowdown:[0,-.20]}[k];
 if(step){e.preventDefault();if(!['live','saved'].includes(x.options.mode)){invalidateCircle();x.options={...x.options,yaw:V.wrap(x.options.yaw+step[0]),pitch:V.wrap(x.options.pitch+step[1])};}return true;}
 if(k==='home'){e.preventDefault();if(['live','saved'].includes(x.options.mode))circleAction(x.room,'view','wheel');else circleAction(x.room,'fixed','front');return true;}
 if(actionKeys.has(k)){e.preventDefault();return true;}return false;
}


let placeValueVisit=null,placeValueRoom=null;
function placeValueTable(r){
 const table=campus?.mathCubeBench?.root;
 return r?.mathTools&&r===roomMap.get('math')&&table?.getObjectByName('matte wood stage top')&&scene?.getObjectById(table.id)===table&&worldVisible(table)&&
   window.PlaceValueCore&&window.PlaceValueEvidence&&window.PlaceValueStage?.createApparatus&&window.SciencePlaceValueHall?.build&&window.SciencePlaceValueHallVisit?.create?table:null;
}
function placeValueFits(){const b=root.getBoundingClientRect();return b.width>=680?b.width>=424&&b.height>=177:b.width>=124&&b.height>=284;}
function placeValueAvailable(r){return !!placeValueTable(r)&&placeValueFits()&&!!fractionSurface(renderer);}
function placeValueOwns(r){return placeValueRoom===r&&placeValueVisit?.active()===true;}
function closePlaceValue(r=placeValueRoom,resume=false){
 if(!placeValueOwns(r))return false;
 const ok=placeValueVisit.leave();if(inspectionRoom===r)inspectionRoom=null;keys.clear();last=null;
 if(physicalRoom===r)$('place').textContent='数学馆 · '+r.labName;
 if(resume&&ok&&physicalRoom===r&&!document.hidden&&!busy()&&!roomTransit&&!path.length&&closeToBench())activateRoom();
 return ok;
}
function beginPlaceValue(r){
 if(!placeValueAvailable(r)||r!==physicalRoom||!closeToBench()||roomTransit||path.length||busy()||document.hidden||document.hasFocus?.()===false||drag||screenDrag||inspectionRoom||!r.session||!r.controls)return false;
 if(cubePlayback?.room===r||cubePlayDraw?.r===r)stopCubePlayback();
 const table=placeValueTable(r);if(placeValueVisit&&placeValueRoom!==r){placeValueVisit.dispose();placeValueVisit=null;}
 if(!placeValueVisit){
   placeValueVisit=window.SciencePlaceValueHallVisit.create({T:window.THREE,table,dock:$('live-bench-anchor'),viewport:root,
     read:()=>({room:r,table,scene,renderer,camera,tool:r.mathTool,session:r.session,controls:r.controls,
       active:physicalRoom===r&&inspectionRoom===r&&!document.hidden&&document.hasFocus?.()!==false&&!busy()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&closeToBench()&&!!fractionSurface(renderer)}),
     exit:()=>{closePlaceValue(r,true);root.focus({preventScroll:true});}});
   if(!placeValueVisit)return false;placeValueRoom=r;
 }
 keys.clear();inspectionRoom=r;last=null;
 if(!placeValueVisit.enter()){inspectionRoom=null;return false;}
 $('place').textContent='数学馆 · 小棒位值';$('enter-hall').hidden=true;root.focus({preventScroll:true});return true;
}

function selectMathTool(r,next){
 if(!r?.mathTools||r!==physicalRoom||!closeToBench()||roomTransit||path.length||busy())return false;
 if(next==='place-value')return placeValueOwns(r)||beginPlaceValue(r);
 if(placeValueOwns(r)&&!closePlaceValue(r))return false;
 if(next===r.mathTool)return next==='fraction'?beginFractionView(r):next==='circle'?beginCircleView(r):true;
 if(cubePlayback?.room===r||cubePlayDraw?.r===r)stopCubePlayback();
 if(next==='circle')return selectMathCircle(r);
 if(next==='fraction'&&r.mathTool==='circle'&&!restoreMathCube(r))return false;
 if(next==='fraction'){
   if(!campus.mathFractionBench||!campus.mathToolDisplay||!window.ScienceLiveFractionSession||!window.ScienceFractionControls||
      !window.FractionCore||!window.FractionEvidence||!fractionSurface(renderer))return false;
   const stage=campus.mathFractionBench,session=r.mathTools.fraction?.session??
     window.ScienceLiveFractionSession.create(window.FractionCore,window.FractionEvidence);
   stage.update(session.getState());const b=root.getBoundingClientRect();
   if(!stage.makeView(camera,{width:b.width,height:b.height,mode:'overview'}))return false;
   const controls=r.mathTools.fraction?.controls??window.ScienceFractionControls.build({parent:$('live-bench-anchor'),
     onAction:(a,v)=>fractionAction(r,a,v),onExitFocus:()=>{closeFractionView();root.focus({preventScroll:true});}});
   r.mathTools.fraction={stage,session,controls,anchor:stage.anchor};
   if(cubeNearOwns(r))cancelCubeNear();
   clearScreenDrag();cubeFoldDraw=null;
   r.mathTools.cube={stage:r.stage,session:r.session,controls:r.controls,anchor:r.anchor};
   r.controls?.setVisible(false);campus.mathToolDisplay.select('fraction');
   Object.assign(r,r.mathTools.fraction,{mathTool:'fraction',labName:'分数条'});
   if(beginFractionView(r))return true;
   restoreMathCube(r);activateRoom();return false;
 }
 if(next==='cube'){restoreMathCube(r);return activateRoom();}
 return false;
}
function restoreMathCube(r){
 if(!['fraction','circle'].includes(r?.mathTool)||!r.mathTools?.cube)return false;
 if(fractionView?.room===r)closeFractionView();if(circleView?.room===r)closeCircleView();
 r.controls?.setVisible(false);r.stage.clearPreview?.();campus.mathToolDisplay.select('cube');
 Object.assign(r,r.mathTools.cube,{mathTool:'cube',labName:'立方体折叠'});return true;
}
function startFractionPress(e){
 if(!fractionView)return false;
 e.preventDefault();const x=fractionView,r=x.room;
 // A genuine new pointer owns the old preview, without changing the
 // original pick/drag/release path or its frame authority.
 clearFractionTrial();
 if(x.press||!e.isPrimary||e.button!==0||e.buttons!==1||!Number.isFinite(e.timeStamp)||!r.controls.canGrab())return true;
 const frame=fractionFrame(r,e),q=r.session.getState(),plan=frame&&r.stage.beginPlacement(q,frame);
 if(!plan)return true;
 try{root.setPointerCapture(e.pointerId);}catch(_){return true;}
 x.press={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,plan,moved:false};
 r.controls.setGesture(true);root.classList.add('screen-grabbing');root.focus({preventScroll:true});return true;
}
function moveFractionPress(e){
 if(!fractionView)return false;
 e.preventDefault();const x=fractionView,p=x.press,r=x.room;if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time)return true;
 if(!e.isPrimary||e.pointerType!==p.type||e.buttons!==1||(e.button!==-1&&e.button!==0)||!root.hasPointerCapture?.(p.id)){
   releaseFractionPress();return true;
 }
 p.time=e.timeStamp;
 const f=fractionFrame(r,e);if(!f||r.session.getState()!==p.plan.snapshot){releaseFractionPress();return true;}
 if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5)return true;
 p.moved=true;r.stage.previewPlacement(p.plan,r.stage.samplePlacement(p.plan,f));return true;
}
function endFractionPress(e,type){
 if(!fractionView)return false;
 e.preventDefault();const x=fractionView,p=x.press,r=x.room;if(!p||p.id!==e.pointerId)return true;
 if(!Number.isFinite(e.timeStamp)||e.timeStamp<p.time||type==='lostpointercapture'&&root.hasPointerCapture?.(p.id))return true;
 const f=type==='pointerup'&&e.isPrimary&&e.pointerType===p.type&&e.button===0&&e.buttons===0&&root.hasPointerCapture?.(p.id)&&
   r.session.getState()===p.plan.snapshot?fractionFrame(r,e):null;
 let a=null,v=null;
 if(f){
   if(p.moved||Math.hypot(e.clientX-p.x,e.clientY-p.y)>=5){
     const target=r.stage.samplePlacement(p.plan,f);
     if(target){a='move';v={id:target.id,track:target.track,start:target.start};}
   }else if(r.stage.pick(p.plan.snapshot,f)?.id===p.plan.id){a='select';v=p.plan.id;}
 }
 releaseFractionPress();if(a)fractionAction(r,a,v);return true;
}
const fractionTrialKeys=new Set(['arrowup','arrowdown','arrowleft','arrowright','home']);
function fractionTrialSeen(x,d){
 // A keyboard confirmation must refer to the actual ghost newly drawn
 // by the current board/camera, not to the previous committed frame.
 const t=x.trial,c=d?.trial,g=c?.ghost,v=d?.rect,scene=d?.origin,eye=d?.view,T=window.THREE;
 if(!t?.valid||!c||c.trial!==t||!g?.isMesh||!g.visible||!g.parent?.visible||
   !g.matrixWorld.equals(c.world)||!v||!scene||!eye)return false;
 const b=g.geometry.boundingBox??(g.geometry.computeBoundingBox(),g.geometry.boundingBox),slots=d.slots;
 const screen=p=>{
   const n=g.localToWorld(p).project(eye),sx=(n.x+1)*v.width*.5,sy=(1-n.y)*v.height*.5;
   if(![sx,sy,n.z].every(Number.isFinite)||Math.abs(n.z)>=1||sx<slots[0]||sx>slots[2]||sy<slots[1]||sy>slots[3])return null;
   return n;
 };
 for(const a of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
   if(!screen(new T.Vector3(a,y,z)))return false;
 // Check actual transparent ghost face visibility independently of the
 // previously submitted whole ruler. Do not use the ghost as a pick target.
 const p=screen(new T.Vector3((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,b.max.z));
 if(!p)return false;
 const top=document.elementFromPoint?.(v.left+(p.x+1)*v.width*.5,v.top+(1-p.y)*v.height*.5);
 if(top&&!root.contains(top))return false;
 const ray=new T.Raycaster();ray.layers.mask=eye.layers.mask;ray.setFromCamera({x:p.x,y:p.y},eye);
 const hit=ray.intersectObject(g,false)[0];if(!hit)return false;ray.far=Math.max(0,hit.distance-1e-7);
 function blocked(o){
   if(!o.visible)return false;
   if(o!==g&&o.isMesh&&ray.layers.test(o.layers)){
     const materials=Array.isArray(o.material)?o.material:[o.material],solid=m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;
     if(materials.some(solid)&&ray.intersectObject(o,false).some(h=>solid(materials[h.face?.materialIndex??0])))return true;
   }
   return o.children.some(blocked);
 }
 return !blocked(scene);
}
function fractionKeyboardTrial(r,k){
 const x=fractionView,s=r.session.getState(),q=s.board.pieces.find(o=>o.id===s.selection),d=fractionDraw;
 if(x.press||!q||r.controls.isDraft())return false;
 if(!fractionPresent(r)||x.options.mode!=='overview'){
   if(x.trial)clearFractionTrial('画面已变化，请重新试摆。');
   else if(x.options.mode!=='overview')fractionTrialMessage(r,'先切全板再试摆。');
   return true;
 }
 const old=x.trial,base=old&&old.snapshot===s&&old.id===q.id?old:(q.track==='bank'?{track:'a',start:0}:q);
 let track=base.track,start=base.start;
 if(k==='arrowup')track='a';else if(k==='arrowdown')track='b';
 else if(k==='arrowleft')start--;else if(k==='arrowright'){if(q.track!=='bank'||old)start++;}
 else if(k==='home')start=0;else return false;
 const plan={id:q.id,snapshot:s},target={id:q.id,track,start};
 const valid=r.stage.previewPlacement(plan,target);
 x.trial={...target,snapshot:s,valid,gl:d.gl,layout:d.layout,world:d.world.clone(),lens:d.lens.clone()};
 r.controls.setGesture(true);fractionTrialMessage(r,valid?(track==='a'?'甲':'乙')+'左端 '+start+' 格，试摆未放下。回车放下。':'这处放不下，仍保留上一位置。');
 return true;
}
function fractionKey(e,k){
 const x=fractionView;if(!x)return false;
 if(e.defaultPrevented||e.isComposing||e.keyCode===229)return true;
 if(k==='tab'){clearFractionTrial();return false;}
 const focused=e.target===root&&document.activeElement===root;
 if(!focused&&x.trial)clearFractionTrial();
 const modified=e.altKey||e.ctrlKey||e.metaKey||e.shiftKey;
 if(k==='escape'){
   e.preventDefault();if(!clearFractionTrial('试摆已取消，原位置不变。')&&!releaseFractionPress())closeFractionView();
   root.focus({preventScroll:true});return true;
 }
 if(focused&&!modified&&!x.press&&fractionTrialKeys.has(k)&&fractionKeyboardTrial(x.room,k)){
   e.preventDefault();return true;
 }
 if(focused&&!modified&&!x.press&&(k==='enter'||k===' ')&&x.trial){
   e.preventDefault();const t=x.trial,r=x.room,d=fractionDraw;
   if(!t.valid){clearFractionTrial('这个试摆位置越界，原位置不变。');return true;}
   if(!fractionPresent(r)||r.controls.isDraft()||!fractionTrialSeen(x,d)){
     clearFractionTrial('未看清这次试摆，原位置不变。');return true;
   }
   const target={id:t.id,track:t.track,start:t.start};
   clearFractionTrial();fractionAction(r,'move',target);return true;
 }
 if(actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return true;}
 return false;
}
function deactivateRoom(leave=false,distanceOnly=false){
 circuitCompare?.close("离开原台");
 if(leftPorcelainInputOwned())leftPorcelainStop('departure');
 if(massTicket||massPending)massStop('departure');if(leave)massHandback=false;
 const r=physicalRoom;if(!r)return;
 if(moonHall?.owns(r)){moonHall.depart();if(leave){delete r.earthTrip;physicalRoom=null;roomTransit=false;}return;}
 if(biologyCirculation?.owns(r)){biologyCirculation.depart();if(leave){delete r.earthTrip;physicalRoom=null;roomTransit=false;}return;}
 if(digestivePlay?.room===r||digestivePlayDraw?.r===r)stopDigestivePlay();
 if(cubePlayback?.room===r||cubePlayDraw?.r===r)stopCubePlayback();
 if(r===roomMap.get('biology')){microscopeNear?.depart();stopMicroscopeTraverse();microscopeInspection?.depart();}
 if(r.stationId==='physics-lens')retireLensRecord(r);
 if(r.waterRecords){waterRecordDraw=null;syncWaterRecords(r,null);}
 if(condensationHall?.room===r)condensationHall.suspend();
 transformerDisplay?.suspend();inductionHall?.deactivate();
 opticalDeparture(r);
 if(placeValueOwns(r))closePlaceValue(r);
 if(r.mathTool==='fraction'){if(fractionView?.room===r)closeFractionView();if(leave)restoreMathCube(r);else return;}
 if(r.mathTool==='circle'){if(circleView?.room===r)closeCircleView();if(leave)restoreMathCube(r);else return;}
 const departingControls=r.controls?.element;
 if(r.heatRecords){cancelHeatRepeat(r);retireHeatRecords(r);}
 if(departingControls&&!departingControls.hidden&&departingControls.getAttribute?.('data-earth-compact'))
   $('enter-hall')?.removeAttribute?.('data-earth-next');
 stopDigestiveRear(r);
 if(inspectionRoom===r)endBenchInspection();
 if(r===stirStation)cancelStir(leave?'leave':'deactivate',r);
 if(r===seedHallStation)cancelSeedView();cancelDayInspection(r);cancelHeatInspection(r);cancelForceInspection(r);
 r.cancelBenchAction?.();
 if(drag?.paper?.room===r){
   const t=drag.paper;
   // The timber specimen is a separate real object in the same room.
   // Losing water-panel reach alone is not losing a still-owned timber
   // tap: keep only the live first-hit, same action, same captured contact.
   // Explicit room deactivation, cancellation or a different/hidden
   // surface continues to retire it exactly as any other bench contact.
   const ownJoint=distanceOnly&&!leave&&t.action==='throughJoint'&&!t.invalid&&!t.done&&
     root.hasPointerCapture?.(t.id)===true&&throughJointTarget({clientX:t.x,clientY:t.y},r)===t.preset;
   const ownLift=distanceOnly&&!leave&&t.action==='throughJoint'&&t.jointLift?.ticket&&jointLiftScope(r,t.jointLift)===t.jointLift.j;
   if(!ownJoint&&!ownLift)abortPaperDrag();
 }
 if(drag?.lensFixed&&r.stationId==='physics-lens')retireLensFixedPress();
 if(screenDrag||r.labName==='三棱镜色散')clearScreenDrag();
 if(r!==stirStation&&r.session?.getState().running){r.session.dispatch('toggle');paintRoom(r,r.session.getState());}
 if(r.controls&&!r.controls.element.hidden){
   const restore=r.controls.element.contains(document.activeElement);
   r.controls.setVisible(false);
   if(restore)root.focus({preventScroll:true});
   if(r.labName==='三棱镜色散'||r.deactivateBenchOnLeave)r.stage?.deactivate();
 }
 r.closeOcular?.();
 if(leave){
   delete r.chemistryReturnToSeat;
   delete r.exitGuidance;
   if(r.hideStageOnExit&&r.stage){r.stage.root.visible=false;r.restoreProps?.();}
   if(r.earthTrip)delete r.earthTrip;
   physicalRoom=null;roomTransit=false;
 }
}
function steerRoom(r){
 if(leftPorcelainInputOwned()){leftPorcelainStop('new-room');return false;}
 if(!r)return false;
 r.prepareNearby?.();
 deactivateRoom(false);stopRoute();physicalRoom=r;roomTransit=true;
 const a=r.door.toWorld(0,4.30),b=r.door.toWorld(0,2.55);
 path=inRoom()?[r.view]:[a,b,...r.approach,r.view];
 // Brand only the doorway-to-bench route; replacing the array drops this capability.
 Object.defineProperty(path,'ordinaryRoomEntry',{value:true});
 return true;
}
function digestiveDayTarget(r){
 const day=dayShadowBench?.station;
 if(!day||r?.stationId!=='science-digestive'||r!==physicalRoom||!closeToBench()||
   roomTransit||path.length||busy()||r.controls?.element.hidden!==false)return null;
 return r.scienceRouting?.plan(r,day,pos,roomReach)?day:null;
}
function activateRoom(){
 const r=physicalRoom;
 if(!r||r.earthTrip||!closeToBench())return false;
 if(moonHall?.owns(r))return moonHall.activate();
 if(tableOwns(r))return true;
 if(r.chemistryReturnToSeat){
   if(Math.hypot(pos.x-r.view.x,pos.z-r.view.z)>.061)return false;
   const a=r.anchor.getWorldPosition(new window.THREE.Vector3());
   yaw=Math.atan2(pos.x-a.x,pos.z-a.z)+(r.yawOffset||0);pitch=r.pitch;
   delete r.chemistryReturnToSeat;
 }
 if(r===physicsCircuit?.station)return true;
 if(placeValueOwns(r))return true;
 if(r.mathTool==='fraction')return beginFractionView(r);
 if(r.mathTool==='circle')return beginCircleView(r);
 if(r===weakAcidHall?.station)return !leftPorcelainGate?.blocked()&&weakAcidHall.activate();
 if(r===reliabilityHall?.station)return reliabilityHall.activate();
 if(r===physicsSoundHall?.station)return physicsSoundHall.activate();
 if(r===physicsInclineHall?.station)return physicsInclineHall.activate();
 if(r===physicsPendulumHall?.station)return physicsPendulumHall.activate();
 if(r===physicsAccelerationHall?.station)return physicsAccelerationHall.activate();
 if(r===physicsCollisionHall?.station)return physicsCollisionHall.activate();
 if(r===physicsBuoyancy?.station)return physicsBuoyancy.activate();
 if(r===biologyLeaf?.station)return biologyLeaf.activate();
 if(r===biologyCell?.station)return biologyCell.activate();
 if(biologyCirculation?.owns(r))return biologyCirculation.activate();
 if(condensationHall?.localActive(r))return true;
 if(!r.controls){
   r.stage=r.createStage();r.session=r.createSession();
   if(!r.stage||!r.session)return false;
   r.controls=r.createControls($('live-bench-anchor'),(action,value)=>{
    if(r===opticalHall?.room&&screenDrag?.plan.kind==='prismScreen'&&['incidence','screen','reset','mode'].includes(action))stopPrismScreen();
    if(r===roomMap.get('biology')&&microscopeInspection?.blocks())return false;
    if(condensationHall?.blocksOld(r))return false;
    if(r.labName==='倒扣杯'){if(action==='cup-height')return cupHeightRequest(r,value);if(action==='cup-height-open'){if(value!==true)cupHeightCancel(r);return true;}cupHeightCancel(r);}
    if(tableOwns(r))return false;
    if(placeValueOwns(r)||r.mathTool==='fraction'||r.mathTool==='circle')return false;
    if(action==='sensor-read-lcd'&&r.labName==='传感数据采样与传输')return toggleSensorReader(r);
    if(action==='filter-look')return toggleFilterLook(r);
    if(r.stationId==='math'){
      if(action==='fold-play')return toggleCubePlayback(r);
      if(cubePlayback?.room===r||cubePlayDraw?.r===r)stopCubePlayback();
      if(action==='angle')r.cubePlayTarget=null;
    }
    if(action==='cube-near'&&r.stationId==='math')return toggleCubeNear(r);
    if(r.stationId==='math'&&cubeNearOwns(r)){
      if(!cubeNear.driver.ready()||!['pair','mark','prediction','check','save','clear-history'].includes(action))return false;
      clearCubeNearPress();
    }
    if(action==='titration-valve'&&r.labName==='酸碱滴定')return nearValve(r);
    if(action==='titration-meniscus'&&r.labName==='酸碱滴定')return toggleTitrationLevel(r);
    if(r.labName==='酸碱滴定'&&(action==='dose'||action==='reset')){stopTitrationPress();titrationValveReceipt=null;}
    if(action==='lens-record'&&r.stationId==='physics-lens')return recordLensModel(r,value);
    if(action==='lens-clear-records'&&r.stationId==='physics-lens'&&lensRecordScope(r)&&r.controls?.clearEligible?.()){r.lensRecords=lensRecordEmpty;retireLensRecord(r);return true;}
    if(action==='lens-screen-view'&&r.stationId==='physics-lens')return toggleLensScreenView(r);
    if(action==='prism-receiver'&&r.labName==='三棱镜色散')return togglePrismReceiver(r);
    if(r.labName==='地球自转与昼夜'&&action==='earth-place-arm')return earthPlaceBase(r)&&!screenDrag&&['a','b'].includes(value);
    if(r.labName==='地球自转与昼夜'&&action==='earth-place-commit')return commitEarthPlace(r,value,true);
    if(action==='earth-pair'&&r.labName==='地球自转与昼夜')return toggleEarthPair(r);
    if(action==='front-ruler'&&r.labName==='冷锋与抬升')return toggleFrontRuler(r);
    if(action==='front-section'&&r.labName==='冷锋与抬升')return toggleFrontSection(r);
    if(action==='water-read-probe'&&r.labName==='双水箱')return toggleWaterProbe(r);
    if(action==='sensor-fault'&&r.labName==='双水箱'&&(!['normal','8'].includes(value)||!waterFaultSetupReady(r)))return false;
    if(action==='water-record-save'&&r.labName==='双水箱')return saveWaterRecord(r);
    if(action==='water-record-clear'&&r.labName==='双水箱')return clearWaterRecords(r);
    if(action==='water-record-review'&&r.labName==='双水箱'){waterRecordDraw=null;syncWaterRecords(r,null);return true;}
    if(action==='front-record-save'&&r.labName==='冷锋与抬升')return saveFrontRecord(r);
    if(action==='front-record-refresh'&&r.labName==='冷锋与抬升'){syncFrontRecords(r,inspectionRoom===r&&r.frontLooking===true);return true;}
    if(action==='front-record-clear'&&r.labName==='冷锋与抬升')return clearFrontRecords(r);
    if(action==='front-record-recall'&&r.labName==='冷锋与抬升')return recallFrontRecord(r,value);
    if(action==='lens-stop-screen'&&r.lensLooking&&r===inspectionRoom)return endBenchInspection();
    if(r.filterLooking&&(action==='toggle'||action==='reset'))endBenchInspection();
    if(r.stationId==='science-digestive'){
      if(action==='digestive-play')return toggleDigestivePlay(r);
      if(digestivePlay?.room===r||digestivePlayDraw?.r===r)stopDigestivePlay();
    }
    if(action==='digestive-rear')return r.rearPose?toggleDigestiveRear(r):false;
    if(action==='digestive-bolus')return r.bolusPose?toggleDigestiveRear(r,'bolus'):false;
    if(r===dayShadowBench?.station){
      if(action==='play')return toggleDayPlayback(r);
      if(action==='play-stop'){stopDayPlayback(r);return true;}
      if(action==='record'&&(dayPlayback?.room===r||!r.controls?.journalSaveable?.()))return false;
      if(action==='clear-records'&&!r.controls?.journalClearable?.())return false;
      if(dayPlayback?.room===r)stopDayPlayback(r);
    }
    if(action==='go-day-shadow'){
      if(drag||screenDrag||inspectionRoom||digestiveBolusHeld())return false;
      const target=digestiveDayTarget(r);
      return !!target&&switchGeo(target,true);
    }
    if(screenDrag)clearScreenDrag();
    if(r===heatHallStation){
      if(action==='heat-end-view')return requestHeatEnds(r);
      retireHeatEnds();
      if(action==='heat-record-save')return saveHeatRecord(r);
      if(action==='heat-record-clear')return clearHeatRecords(r);
      if(action==='heat-record-repeat')return startHeatRepeat(r,value);
      if(action==='heat-record-refresh'){cancelHeatRepeat(r);retireHeatRecords(r);return true;}
      if(action==='inspect')cancelHeatRepeat(r);
      retireHeatRecords(r);
    }
    if(action==='inspect'){
      const heat=heatInspection(r);
      if(heat){const accepted=heat.request(value===true);if(accepted)keys.clear();return accepted;}
      const day=dayInspection(r);
      if(day){const accepted=day.request(value===true);if(accepted){keys.clear();last=null;}return accepted;}
      return requestBenchInspection(r,value);
    }
    if(r.requestBenchAction){
      if(r===forceHallStation&&['check-reading','reveal'].includes(action)&&!forceHallReadingPermitted(r))return false;
      return r.requestBenchAction(action,value);
    }
    const before=r.session.getState();
    if(r.stationId==='math'&&action==='swap'&&(!value||r.controls?.swapIntent?.()!==value.from||
      !cubeSwapPresented(r,value.from,value.to)||document.hasFocus?.()===false||screenDrag)){retireCubeSwap(r);return false;}
    if(r.stationId==='math'&&before.mode==='workshop'&&(action==='check'||action==='save')&&!cubeWorkshopPresented(r)){
      r.controls?.showMessage?.('先让当前布局显示完整，再检查或保存。');return false;
    }
    // A deliberate new slide, step, reset or organ choice owns the lesson.
    // Never retire ordinary view gestures or normal advancement of an animation.
    const pendingDigest=drag?.digestive;
    if(pendingDigest?.room===r&&pendingDigest.organ&&(
       action==='reset'||action==='seek'&&typeof value==='string'&&/^\d{1,5}$/.test(value)&&Number(value)<=10000||
       action==='step'&&(value===1||value===-1)||
       action==='pick'&&['mouth','esophagus','stomach','small','large','rectum','liver','pancreas'].includes(value)))
      pendingDigest.retired=true;
    let state=r.session.dispatch(action,value);
    if(r.retirePendingHeatProbe&&(action==='toggle'||action==='reset')&&
       (state.running!==before.running||state.frame!==before.frame))r.retirePendingHeatProbe();
    // A newer accepted water dock command supersedes a still-held physical
    // timer tap, even if the trial later returns to the same zero-second view.
    if(r.labName==='双水箱'&&state!==before&&drag?.paper?.room===r&&drag.paper.action==='duration')abortPaperDrag();
    // Returning to a dry filter state does not resurrect an older spare-paper tap.
    if(state!==before&&drag?.paper?.room===r&&r.labName==='过滤'&&drag.paper.action==='paper')abortPaperDrag();
    if(action==='progress'&&value===0&&r.stage?.keepMountedPaperAfterScrub&&state?.paperExchangeAllowed===true)
      state=r.stage.keepMountedPaperAfterScrub(r.session,state);
    if(action==='toggle'&&before.progressExact==='100'&&state.progressExact==='0'&&state.running)r.stage?.beginPaperTrial?.(state);
    paintRoom(r,state);
   });
 }
 if(!r.controls)return false;
 installOpticalRoomControls(r);
 if(r.hideStageOnExit){r.stage.root.visible=true;r.hideProps?.();}
 if(r.repaintBench)r.repaintBench();else paintRoom(r,r.session.getState());
 r.controls.setVisible(true);
 if(r.controls.setReaderView)refreshSensorReader(r);
 if(r.controls.setSampleReader)refreshWaterProbe(r);
 if(r.controls.setFilterLook)refreshFilterLook(r);
 if(r.controls.setScreenObservation)refreshLensScreenView(r);
 if(r.controls.setReceiverObservation)refreshPrismReceiver(r);
 if(r.controls.setPairObservation)refreshEarthPair(r);
 if(r.controls.setRulerObservation)refreshFrontRuler(r);
 if(r.labName==='酸碱滴定')refreshTitrationLevel(r);
 return true;
}
function paintRoom(r,state){
 if(r?.labName==='双水箱'&&r.waterRecords){waterRecordDraw=null;syncWaterRecords(r,null);}
 if(r?.stationId==='physics-lens')retireLensRecord(r);
 if(tableOwns(r))return;
 if(r===inspectionRoom)inspectionDirty=true;
 const paper=r.stage?.syncPaper?.(state);
 r.stage?.update(state);r.controls?.update(r.inspectBench?{...state,inspectView:state.view==='front'?'original':state.view}:state,paper);r.drawOcular?.();
 if(r.heatRecords)retireHeatRecords(r);
 if(r.controls?.setFilterLook)refreshFilterLook(r,state);
 if(r.controls?.setScreenObservation)refreshLensScreenView(r,state);
 if(r.controls?.setReceiverObservation)refreshPrismReceiver(r,state);
 if(r.controls?.setPairObservation)refreshEarthPair(r,state);
 if(r.controls?.setRulerObservation)refreshFrontRuler(r,state);
 if(r.labName==='酸碱滴定')refreshTitrationLevel(r,titrationLevelView(r,state));
}
function positionBenchControls(){
 const r=physicalRoom;
 if(!r?.controls||r.controls.element.hidden)return;
 const a=r.stage.getWorldAnchor().project(inspectionRoom===r&&!r.filterLooking&&!r.lensLooking&&!r.titrationReading&&!r.sensorLooking&&!r.waterProbeLooking?inspectionCamera:camera);
 const el=$('live-bench-anchor'),box=root.getBoundingClientRect(),maxW=Math.min(312,box.width-20);
 const left=Math.max(maxW/2+10,Math.min(box.width-maxW/2-10,(a.x+1)*box.width/2));
 el.style.setProperty('--bench-x',Math.round(left)+'px');
}
function nearOtherGeo(){
 if(!inRoom()||roomTransit)return null;
 const moonPeer=moonHall?.nearPeer(physicalRoom,pos);if(moonPeer||moonHall?.owns(physicalRoom))return moonPeer??null;
 const collision=physicsCollisionHall?.nearPeer(physicalRoom,pos);if(collision||physicalRoom===physicsCollisionHall?.station)return collision??null;
 const reliabilityPeer=reliabilityHall?.nearPeer(physicalRoom,pos);if(reliabilityPeer||physicalRoom===reliabilityHall?.station)return reliabilityPeer??null;
 const sound=physicsSoundHall?.nearPeer(physicalRoom,pos);if(sound||physicalRoom===physicsSoundHall?.station)return sound??null;
 const incline=physicsInclineHall?.nearPeer(physicalRoom,pos);if(incline||physicalRoom===physicsInclineHall?.station)return incline??null;
 const circuit=physicsCircuit?.near(physicalRoom,pos);
 if(circuit)return circuit;
 const pend=physicsPendulumHall?.nearPeer(physicalRoom,pos);if(pend||physicalRoom===physicsPendulumHall?.station)return pend??null;
 const cart=physicsAccelerationHall?.nearPeer(physicalRoom,pos);if(cart||physicalRoom===physicsAccelerationHall?.station)return cart??null;
 const buoy=physicsBuoyancy?.nearPeer(physicalRoom,pos);if(buoy)return buoy;
 const heart=biologyCirculation?.nearPeer(physicalRoom,pos);if(heart||biologyCirculation?.owns(physicalRoom))return heart??null;
 const cell=biologyCell?.nearPeer(physicalRoom,pos);if(cell||physicalRoom===biologyCell?.station)return cell??null;
 const leaf=biologyLeaf?.nearPeer(physicalRoom,pos);if(leaf||physicalRoom===biologyLeaf?.station)return leaf??null;
 const routing=physicalRoom?.scienceRouting;
 if(routing){
   const other=routing.near(physicalRoom,pos,roomReach);
   if(other)return other;
   const heat=heatHallStation;
   // A visitor merely walking here remains in their current station: the
   // existing E / action button is the explicit handoff, never a modal.
   const force=forceHallStation;
   if(closeToBench())return null;
   if(heat&&heat!==physicalRoom&&routing.isNear(physicalRoom,heat,pos,roomReach))return heat;
   return force&&force!==physicalRoom&&routing.isNear(physicalRoom,force,pos,roomReach)?force:null;
 }
 const other=physicalRoom?.otherStation;
 if(!other)return null;
 const usual=Math.hypot(pos.x-other.view.x,pos.z-other.view.z)<.82;
 // Coming from the other geography bench, discover Earth along its working
 // arc. While its neighbor is still in reach, keep the usual station priority.
 return (other.globeReach?(usual||!closeToBench())&&other.globeReach(pos):usual)?other:null;
}
function nextBench(r){
 const routing=r?.scienceRouting;
 return routing?routing.next(r,pos,roomReach):r?.otherStation;
}
function circuitApproach(fresh=false){
 if(!circuitInspectFlag||!inRoom()||roomTransit||path.length||busy()||!stirCanvasContext(renderer))return null;
 return physicsCircuit?.approach(physicalRoom,pos,yaw,motion,campus.bounds,playerRadius,fresh)??null;
}
function sharedChemTargetMounted(r){
 if(moonHall?.owns(r))return moonHall.healthy(r);
 if(biologyCirculation?.owns(r))return biologyCirculation.healthy(r);
 if(r?.name!=='化学馆')return true;
 const anchor=r.anchor,mount=r.stationObject,model=r.stage?.root;
 const live=o=>!!o&&scene?.getObjectById(o.id)===o&&worldVisible(o);
 if(!r.transactionalTransfer||!live(anchor)||!live(mount)||(model&&!live(model)))return false;
 // The authored station anchor belongs to the same installed apparatus,
 // not just a separate point that happens to survive in the scene.
 for(let p=anchor;p;p=p.parent)if(p===mount)return true;
 return false;
}
// Exact fluid catalogue requests reuse the original shared-table approach.
// The reciprocal buoyancy choice also requires its mounted donor identity.
function pressurePeerFinderSeat(r,mode=true){
 const from=physicalRoom,p=roomMap.get('physics');
 return r===physicsBuoyancy?.station&&!!p&&!!from&&
   (mode===true||mode==='buoyancy'&&buoyancyPeerDonor(physicsBuoyancy))&&
   [p,p.otherStation,physicsCircuit?.station].includes(from)&&
   !!window.PressureCore&&typeof window.PressureStage?.buildApparatus==='function'&&
   !lab.open&&!$('destinations').open&&!document.hidden&&document.hasFocus?.()!==false&&
   inRoom()&&closeToBench()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&
   !circuitInspect&&!slitHeldView()&&!opticalNearDraw&&!transformerDisplay?.blocks&&!inductionHall?.blocks&&!physicsBuoyancy.holding&&
   !physicsBuoyancy.near&&!physicsBuoyancy.image&&!physicsInclineHall?.blocksCanvas()&&
   !physicsPendulumHall?.blocksCanvas()&&!physicsAccelerationHall?.blocksCanvas()&&
   !weakAcidHall?.blocked&&!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
   !!stirCanvasContext(renderer)&&physicsBuoyancy.healthy(from,r);
}
function retirePressurePeerTrip(){
 if(physicalRoom?.earthTrip?.pressureFinder)delete physicalRoom.earthTrip.pressureFinder;
}
// Leaf-light already has its own authored workbench and shared physical hull.
// This local offer is not a general finderInstalled exemption or a science receipt.
function leafFinderCatalog(item){return item.id==='leaf-light'&&item.href==='/biology/leaf-light-lab.html';}
function leafFinderSeat(to){
 const from=physicalRoom,base=roomMap.get('biology'),leaf=biologyLeaf,cell=biologyCell;
 if(!leaf||to!==leaf.station||!base||!from||![base,base.otherStation,to,cell?.station].includes(from)||from.door!==to.door||
    document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||lab.open||$('destinations').open||
    !inRoom()||!closeToBench()||roomTransit||path.length||drag||screenDrag||inspectionRoom||circuitInspect||opticalNearDraw||
    leaf.near||leaf.holding||leaf.image||cell?.near||cell?.holding||cell?.image||
    ['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))||
    !forceReadSurface(renderer)||!lensRecordCanvasVisible()||!from.session||from.controls?.element.hidden!==false||
    !from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root)||!leaf.mounted(to))return false;
 const owner=from===cell?.station?cell:leaf;
 return from===to||owner.healthy(from,to);
}
function leafFinderChoice(item){
 if(!leafFinderCatalog(item))return null;
 const to=biologyLeaf?.station;if(!leafFinderSeat(to))return null;
 const label='叶片遮光对照',from=physicalRoom;
 return from===to?{station:to,label,here:true}:planGeoSwitch(to,true,true,false,true)?{station:to,label,leafPeer:true}:null;
}
function cancelLeafFinderTrip(){
 if(!physicalRoom?.earthTrip?.leafFinder)return;
 if(!cancelTravel())abandonEarthTrip(true);
}
function planGeoSwitch(r,walk=false,fromFinder=false,pressurePeer=false,leafPeer=false){
 if(circuitCompare?.active)return false;
 if(leftPorcelainInputOwned())return false;
 if(leafPeer&&(!fromFinder||!walk||pressurePeer||!leafFinderSeat(r)||r===physicalRoom))return false;
 if(pressurePeer&&(!fromFinder||!walk||!pressurePeerFinderSeat(r,pressurePeer)))return false;
 if(transformerDisplay?.blocks||inductionHall?.blocks)return false;
 if(slitHeldView()||slitOnCanvas&&!slitOwns(physicalRoom))return false;
 if(opticalOwns(physicalRoom)&&(opticalHall.lab.isHeld()||opticalHall.lab.nearId()!==null||opticalNearDraw))return false;
 const current=physicalRoom,routing=current?.scienceRouting,circuitPeer=physicsCircuit?.connected(current,r);
 if(physicsCollisionHall?.connected(current,r)){
   if(!inRoom()||roomTransit||path.length||(fromFinder?lab.open:busy())||physicsCollisionHall.blocksCanvas()||!physicsCollisionHall.healthy(current,r)||inspectionRoom||drag||screenDrag||circuitInspect||opticalNearDraw||slitHeldView()||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image)return false;
   if(!walk){if(physicsCollisionHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   if(!closeToBench())return false;
   const next=physicsCollisionHall.plan(current,r,pos);if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(moonHall?.connected(current,r)){
   if(!inRoom()||roomTransit||path.length||drag||screenDrag||inspectionRoom||(fromFinder?lab.open:busy())||!moonHall.canRoute()||!moonHall.healthy(current,r))return false;
   const adjacent=moonHall.nearPeer(current,pos)===r;
   if(!walk)return adjacent&&roomReach(r,pos)?{current,sharedSwitch:true,next:null}:false;
   if(!closeToBench()&&!adjacent)return false;
   const next=moonHall.plan(current,r,pos);return next?.length&&roomReach(r,next.at(-1))?{current,sharedSwitch:true,next}:false;
 }
 if(weakAcidHall?.connected(current,r)){
   if(!walk||!inRoom()||roomTransit||path.length||!weakAcidHall.canRoute(fromFinder)||!weakAcidHall.healthy(current,r))return false;
   const next=weakAcidHall.plan(current,r,pos);if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(reliabilityHall?.connected(current,r)){
   if(fromFinder||!inRoom()||roomTransit||busy()||path.length||!reliabilityHall.canRoute()||!reliabilityHall.healthy(current,r))return false;
   if(!walk){if(reliabilityHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=reliabilityHall.plan(current,r,pos);
   if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(physicsSoundHall?.connected(current,r)){
   if(!inRoom()||roomTransit||(fromFinder?lab.open:busy())||path.length||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||!physicsSoundHall.canRoute(fromFinder)||!physicsSoundHall.healthy(current,r))return false;
   if(!walk){if(physicsSoundHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=physicsSoundHall.plan(current,r,pos);if(!next?.length||!roomReach(r,next.at(-1)))return false;return {current,sharedSwitch:true,next};
 }
 if(physicsInclineHall?.connected(current,r)){
   if(!inRoom()||roomTransit||(fromFinder?lab.open:busy())||path.length||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||(fromFinder&&physicsSoundHall?.blocksCanvas())||!physicsInclineHall.canRoute(fromFinder)||!physicsInclineHall.healthy(current,r))return false;
   if(!walk){if(physicsInclineHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=physicsInclineHall.plan(current,r,pos);if(!next?.length||!roomReach(r,next.at(-1)))return false;return {current,sharedSwitch:true,next};
 }
 if(physicsPendulumHall?.connected(current,r)){
   if(!inRoom()||roomTransit||(fromFinder?lab.open:busy())||path.length||physicsPendulumHall.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||
     (fromFinder&&(!walk||r!==physicsPendulumHall.station||!closeToBench()||!physicsPendulumHall.canRoute(true)||
       physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||transformerDisplay?.blocks||inductionHall?.blocks||
       leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()))||
     !physicsPendulumHall.healthy(current,r))return false;
   if(!walk){if(physicsPendulumHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=physicsPendulumHall.plan(current,r,pos);if(!next?.length||!roomReach(r,next.at(-1)))return false;return {current,sharedSwitch:true,next};
 }
 if(physicsAccelerationHall?.connected(current,r)){
   if(fromFinder&&(!walk||!cartFinderSeat(r))||!inRoom()||roomTransit||(fromFinder?lab.open:busy())||path.length||physicsAccelerationHall.blocksCanvas()||!physicsAccelerationHall.healthy(current,r))return false;
   if(!walk){if(physicsAccelerationHall.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=physicsAccelerationHall.plan(current,r,pos);
   if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(biologyCirculation?.connected(current,r)){
   const h=biologyCirculation;
   if(!inRoom()||roomTransit||path.length||drag||screenDrag||inspectionRoom||(fromFinder?lab.open:busy())||!h.canRoute(fromFinder)||!h.healthy(current,r))return false;
   const adjacent=h.nearPeer(current,pos)===r;
   if(!walk)return adjacent&&roomReach(r,pos)?{current,sharedSwitch:true,next:null}:false;
   if(!closeToBench()&&!adjacent)return false;
   const next=h.plan(current,r,pos);return next?.length&&roomReach(r,next.at(-1))?{current,sharedSwitch:true,next}:false;
 }
 if(biologyCell?.connected(current,r)){
   if(fromFinder&&!leafPeer||!inRoom()||roomTransit||(leafPeer?lab.open:busy())||path.length||!biologyCell.healthy(current,r))return false;
   if(!walk){if(biologyCell.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=biologyCell.plan(current,r,pos);
   if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(biologyLeaf?.connected(current,r)){
   if(fromFinder&&!leafPeer||!inRoom()||roomTransit||(leafPeer?lab.open:busy())||path.length||!biologyLeaf.healthy(current,r))return false;
   if(!walk){if(biologyLeaf.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=biologyLeaf.plan(current,r,pos);
   if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 if(physicsBuoyancy?.connected(current,r)){
   if(fromFinder&&!pressurePeer||!inRoom()||roomTransit||(pressurePeer?lab.open:busy())||path.length||!physicsBuoyancy.healthy(current,r))return false;
   if(!walk){if(physicsBuoyancy.nearPeer(current,pos)!==r||!roomReach(r,pos))return false;return {current,sharedSwitch:true,next:null};}
   const next=physicsBuoyancy.plan(current,r,pos);
   if(!next?.length||!roomReach(r,next.at(-1)))return false;
   return {current,sharedSwitch:true,next};
 }
 const guidedCircuit=walk&&!fromFinder&&r===physicsCircuit?.station?circuitApproach(true):null;
 if(!r||!inRoom()||roomTransit||(fromFinder?lab.open:busy())||(circuitPeer&&walk&&!guidedCircuit)||
   (routing?!routing.connected(current,r):r!==current?.otherStation&&!circuitPeer))return false;
 const sharedSwitch=current.transactionalTransfer===true||r.transactionalTransfer===true;
 if(sharedSwitch&&(current.transactionalTransfer!==true||r.transactionalTransfer!==true||
     current.door!==r.door||!Array.isArray(current.door.rects)||!sharedChemTargetMounted(r)))return false;
 const nearTarget=()=>routing?routing.isNear(current,r,pos,roomReach):nearOtherGeo()===r;
 if(walk&&!guidedCircuit&&!closeToBench()&&!nearTarget())return false;
 if(sharedSwitch&&!walk&&(!nearTarget()||!roomReach(r,pos)))return false;
 const next=walk?(guidedCircuit?[...guidedCircuit]:(routing?routing.plan(current,r,pos,roomReach):
   current.globeTransfer?current.globeTransfer(pos,r):[...(current.depart||[]),r.transfer,...(r.arrive||[]),r.view])):null;
 if(walk&&!next?.length)return false;
 if(sharedSwitch&&walk&&(!Array.isArray(next)||[...next].some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.z))||
     !roomReach(r,next.at(-1))))return false;
 return {current,sharedSwitch,next};
}
function switchGeo(r,walk=false,fromFinder=false,pressurePeer=false,leafPeer=false){
 if(leftPorcelainInputOwned()){leftPorcelainStop('peer-route');return false;}
 if(massBlocked())return false;
 if(fromFinder&&(!walk||!directory.open))return false;
 const route=planGeoSwitch(r,walk,fromFinder,pressurePeer,leafPeer);
 if(!route)return false;
 const {current,sharedSwitch,next}=route;
 weakAcidHall?.onTransfer(current,r);
 physicsSoundHall?.onTransfer(current,r);physicsInclineHall?.onTransfer(current,r);physicsPendulumHall?.onTransfer(current,r);physicsAccelerationHall?.onTransfer(current,r);
 let departureView=null;
 if(sharedSwitch&&walk&&current.returnAimOnEarlyAbort&&r.returnAimOnEarlyAbort&&closeToBench()){
   const anchor=current.anchor.getWorldPosition(new window.THREE.Vector3());
   const x=pos.x-anchor.x,z=pos.z-anchor.z,delta=yaw-Math.atan2(x,z);
   departureView={x:pos.x,z:pos.z,anchor,yawOffset:Math.atan2(Math.sin(delta),Math.cos(delta)),
     pitchOffset:pitch-Math.atan2(anchor.y-1.65,Math.hypot(x,z))};
 }
 deactivateRoom(false);stopRoute();
 // Reuse Earth's delayed handoff for an explicitly opted-in pair in one physical room.
 // Until the last waypoint arrives, the departure station and shared hull still own the visitor.
 if(walk&&current.door===r.door&&(sharedSwitch||current.globeReach||r.globeReach)){
   current.earthTrip={to:r,route:next,goal:next.at(-1)};
   if(sharedSwitch)current.earthTrip.hull={door:current.door,rects:current.door.rects};
   if(pressurePeer)current.earthTrip.pressureFinder={renderer,scene,gl:stirCanvasContext(renderer),door:current.door,rects:current.door.rects,mode:pressurePeer==='buoyancy'?'buoyancy':'pressure'};
   if(leafPeer)current.earthTrip.leafFinder={renderer,scene,gl:stirCanvasContext(renderer),door:current.door,rects:current.door.rects};
   if(fromFinder&&r===physicsAccelerationHall?.station)current.earthTrip.cartFinder={renderer,scene,gl:stirCanvasContext(renderer),door:current.door,rects:current.door.rects};
   if(departureView)current.earthTrip.departureView=departureView;
   roomTransit=true;path=next;return true;
 }
 physicalRoom=r;
 if(walk){roomTransit=true;path=next;return true;}
 const point=r.anchor.getWorldPosition(new window.THREE.Vector3());
 yaw=Math.atan2(pos.x-point.x,pos.z-point.z)+(r.yawOffset||0);pitch=r.pitch;
 activateRoom();return true;
}
function cancelTravel(){
 crystalPlazaArrival=null;
 retireSlitFinder();opticalFinderPending=null;
 if(!path.length)return false;
 path=[];destination=null;roomTransit=false;if(routeMark)routeMark.visible=false;
 keys.clear();
 if(physicalRoom?.earthTrip)abandonEarthTrip(true,true);
 // Keep the active hall's collision footprint until the player actually leaves.
 return true;
}
// Retire only the new heart visit's actual journey. Existing routes do
// not lose their own tab/visibility policy.
function cancelCirculationTravel(){
 const t=physicalRoom?.earthTrip,j=path.finderJourney?.journey;
 if(j?.itemId!=='circulation'&&!(t&&biologyCirculation?.connected(physicalRoom,t.to)))return false;
 return cancelTravel();
}
const chemistryReturnPending=()=>!!physicalRoom?.chemistryReturnToSeat&&inRoom()&&!roomTransit&&!path.length&&!busy();
let chemistryReturnMemo=null;
function chemistryReturnRoute(){
 const r=physicalRoom;if(!chemistryReturnPending())return null;
 const home=r.view,via=r.transfer,arrival=r.arrive??[],door=r.door;
 if(Math.hypot(pos.x-home.x,pos.z-home.z)<=.061)return [];
 const memo=chemistryReturnMemo;
 if(memo?.room===r&&memo.x===pos.x&&memo.z===pos.z&&memo.goalX===home.x&&memo.goalZ===home.z)return memo.route;
 const westRear=door.toWorld(-3.97,-2.08),westFront=door.toWorld(-3.97,2.20);
 // The left aisle is narrower than a coarse plaza grid cell. Test an
 // actual interior passage around the west end of the titration bench.
 const options=[[home],[via,...arrival,home],[...(r.otherStation?.depart??[]),via,...arrival,home],
   [westFront,via,...arrival,home],[westRear,westFront,via,...arrival,home]];
 const clear=route=>{
   let start=pos;
   for(const q of route){
     if(!q||r.door.classify(q)!=='inside')return false;
     const a=start,n=Math.max(1,Math.ceil(Math.hypot(q.x-a.x,q.z-a.z)/.10));
     for(let i=1;i<=n;i++){
       const x=a.x+(q.x-a.x)*i/n,z=a.z+(q.z-a.z)*i/n;
       const step=motion.step(start,{dx:x-start.x,dz:z-start.z},r.door.rects,campus.bounds,playerRadius);
       if(Math.hypot(step.x-x,step.z-z)>1e-6||r.door.classify(step)!=='inside')return false;
       start=step;
     }
   }
   return true;
 };
 const route=options.find(clear)??(r===weakAcidHall?.station?weakAcidHall.recover(pos):null)??r.scienceRouting?.recover?.(r,pos)??null;
 chemistryReturnMemo={room:r,x:pos.x,z:pos.z,goalX:home.x,goalZ:home.z,route};
 return route;
}
function returnToChemistrySeat(){
 const route=chemistryReturnRoute();
 if(!route)return false;
 if(!route.length){if(!activateRoom())return false;root.focus({preventScroll:true});return true;}
 stopRoute();roomTransit=true;path=route.slice();
 Object.defineProperty(path,'ordinaryRoomEntry',{value:true});
 root.focus({preventScroll:true});return true;
}
function interact(trigger){
 if(biologyCirculation?.blocks())return;
 if(biologyCirculation?.owns(physicalRoom)&&closeToBench()&&!roomTransit&&!path.length){biologyCirculation.requestNear();return;}
 if(physicsCollisionHall?.blocksCanvas())return;
 if(moonHall?.blocks())return;
 if(moonHall?.owns(physicalRoom)&&closeToBench()&&!roomTransit&&!path.length){moonHall.requestNear();return;}
 const moonPeer=moonHall?.nearPeer(physicalRoom,pos);
 if(moonPeer&&moonHall.connected(physicalRoom,moonPeer)&&switchGeo(moonPeer,!roomReach(moonPeer,pos)))return;
 if(circuitCompare?.active)return;
 if(leftPorcelainInputOwned())return;
 if(massBlocked())return;
 if(weakAcidHall?.blocked)return;
 if(moleculeNearOnCanvas||inspectionRoom?.moleculeLooking)return;
 if(condensationHall?.pendingInput())return;
 if(crystalArea?.claimed()){crystalArea.back();return;}
 if(thermalArea?.claimed()){thermalArea.back();return;}
 if(physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas())return;
 if(transformerDisplay?.blocks||inductionHall?.blocks)return;
 if(slitHeldView()||slitOnCanvas&&!slitOwns(physicalRoom))return;
 if(opticalOwns(physicalRoom)&&(opticalHall.lab.isHeld()||opticalHall.lab.nearId()!==null||opticalNearDraw))return;
 if(physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||biologyLeaf?.near||biologyLeaf?.holding||biologyLeaf?.image||biologyCell?.near||biologyCell?.holding||biologyCell?.image)return;
 if(chemistryReturnPending()&&returnToChemistrySeat())return;
 if(switchGeo(nearOtherGeo()))return;
 if(circuitApproach()&&switchGeo(physicsCircuit.station,true))return;
 if(circuitSeated()){
   transformerDisplay?.cancelFinder();inductionHall?.cancelFinder();if(stirCanvasContext(renderer))physicsCircuit.action();else physicsCircuit.suspend();
   return;
 }
 // An ordinary entry owns the doorway until it settles or is canceled.
 if(roomTransit&&path.length&&path.ordinaryRoomEntry)return;
 if(closeToBench()&&(physicalRoom?.globeReach||physicalRoom?.transactionalTransfer||resumesMountedControls(physicalRoom))&&!tableOwns(physicalRoom)&&!condensationHall?.localActive(physicalRoom)&&(!physicalRoom.controls||physicalRoom.controls.element.hidden)){activateRoom();return;}
 if(closeToBench()&&switchGeo(nextBench(physicalRoom),true))return;
 if(closeToBench()){activateRoom();return;}
 if(near&&roomMap.has(near.id)){
   const entered=near.id;
   if(steerRoom(roomMap.get(entered)))Object.defineProperty(path,'entryFinderHall',{value:entered,configurable:true});
   root.focus({preventScroll:true});return;
 }
 if(near)openHall(near.id,trigger);
}
const optionallyReduced=matchMedia('(prefers-reduced-motion: reduce)');
optionallyReduced.addEventListener?.('change',()=>stopDayPlayback());
const element=(name,text)=>{let e=document.createElement(name);if(text!=null)e.textContent=text;return e;};
let scienceHereDraw=null;
function retireScienceHereDraw(){
 scienceHereDraw=null;
 for(const b of $('entries').querySelectorAll('[data-science-here]')){
   const alternate=b.parentElement?.querySelector('.science-finder-standalone');
   if(document.activeElement===b&&directory.open&&!lab.open&&alternate?.isConnected)alternate.focus({preventScroll:true});
   b.hidden=true;
 }
}
function scienceHereCatalog(item,r=physicalRoom){
 return !!r&&((item.id==='day-shadow'&&item.href==='/primary/day-shadow-lab.html'&&r===dayShadowBench?.station)||
   (item.id==='heat-rail'&&item.href==='/thermal/heat-rail-lab.html'&&r===heatHallStation));
}
function scienceHereReady(item,r){
 const d=scienceHereDraw,b=root.getBoundingClientRect();
 return !!d&&d.r===r&&scienceHereCatalog(item,r)&&!document.hidden&&!lab.open&&!roomTransit&&!path.length&&
   r===physicalRoom&&inRoom()&&closeToBench()&&r.controls?.element.hidden===false&&finderInstalled(r)&&
   r.session?.getState()===d.state&&r.stage?.root===d.root&&scene?.getObjectById(d.root.id)===d.root&&worldVisible(d.root)&&
   renderer===d.renderer&&scene===d.scene&&dayCanvasWitness(renderer)===d.gl&&renderer.info?.render?.frame===d.seq&&
   pos.x===d.x&&pos.z===d.z&&yaw===d.yaw&&pitch===d.pitch&&b.width===d.width&&b.height===d.height;
}
function scienceFinderChoice(item){
 const cup=roomMap.get('science'),from=physicalRoom;
 if(seedActive()||!renderer||!cup||!from?.scienceRouting||from.door!==cup.door||path.length||
    drag||screenDrag||inspectionRoom||dayInspection(from)?.active())return null;
 // Catalog placement alone does not certify a mounted apparatus.
 const choice=item.id==='trapped-air'?{station:cup,label:'倒扣杯'}:
    item.id==='digestive-route'?{station:cup.otherStation,label:'消化台'}:
    item.id==='day-shadow'?{station:dayShadowBench?.station,label:'日影台'}:
    item.id==='heat-rail'?{station:heatHallStation,label:'热传导'}:
    item.id==='spring-force-read'?{station:forceHallStation,label:'弹簧测力计'}:
    item.id==='seed-water'?{station:seedHallStation,label:'种子萌发对照'}:
    item.id==='stir-dissolve'&&stirStation&&stirMount&&stirRoutes?.station===stirStation?stirRoutes.choice(item,from,pos,roomReach):null;
 const to=choice?.station;
 if(!to||to.door!==cup.door||to.scienceRouting!==from.scienceRouting)return null;
 if(item.id==='stir-dissolve'&&!finderStirTarget({itemId:item.id,base:cup,station:to}))return null;
 if(item.id==='spring-force-read'&&(item.href!=='/primary/force-meter.html'||!finderForceTarget({itemId:item.id,base:cup,station:to})))return null;
 if(item.id==='heat-rail'&&(item.href!=='/thermal/heat-rail-lab.html'||!finderHeatTarget({itemId:item.id,base:cup,station:to})))return null;
 if(to===from)return scienceHereReady(item,to)?{...choice,here:true}:null;
 return planGeoSwitch(to,true,true)?choice:null;
}
// One original walk-only model. It is not an independent catalogue HTML
// entry, and the grade is the documented school stage, not a year claim.
const flowerFinderItem=Object.freeze({id:'brassica-hall-native',title:'十字花结构（芸薹花）',
 kind:'demonstration',subject:'biology',stage:'middle',isIndependent:false,
 boundary:'仅馆内虚拟花瓣拆装和结构观察，不替代实物解剖',
 reference:Object.freeze({title:'《中小学实验教学基本目录（2023年版）》初中生物学第19项（书页42）',
  url:'https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=45'})});
const flowerFinderWords=new Set(['十字花','十字花结构','十字花结构（芸薹花）','芸薹','芸薹花','油菜花',
 '花瓣','花的结构','花的结构模型','花结构','观察花的结构','解剖花的结构','解剖和观察花的结构','萼片','花萼','雄蕊','雌蕊']);
function flowerFinderSearch(subject,grade,query){
 if(subject&&subject!=='biology'||grade!==0&&(!Number.isInteger(grade)||grade<7||grade>9))return false;
 const topic=String(query??'').trim().replace(/\s+/gu,' ');
 if(!topic)return false;
 if(flowerFinderWords.has(topic))return true;
 // A strictly recognized school/subject qualifier is optional; a conflicting
 // subject, an unknown word, a grade outside the documented stage cannot match.
 const years=new Map([['初一',7],['七年级',7],['7年级',7],['初二',8],['八年级',8],['8年级',8],['初三',9],['九年级',9],['9年级',9]]);
 const quals=new Set(['初中','生物','生物学','初中生物','初中生物学',...years.keys()]);
 const tokens=topic.split(' ');
 if(tokens.length===1){
  const one=[...quals].sort((a,b)=>b.length-a.length).find(q=>topic.startsWith(q)&&flowerFinderWords.has(topic.slice(q.length)));
  if(one)tokens.splice(0,1,one,topic.slice(one.length));
 }
 const wanted=tokens.filter(w=>years.has(w)).map(w=>years.get(w));
 return new Set(wanted).size<=1&&(!grade||wanted.every(n=>n===grade))&&
   tokens.some(w=>flowerFinderWords.has(w))&&tokens.every(w=>quals.has(w)||flowerFinderWords.has(w));
}
function finderFlowerMounted(target){
 const base=roomMap.get('biology'),r=base?.otherStation,m=r?.stationObject;
 if(target?.itemId!==flowerFinderItem.id||target.base!==base||target.station!==r||
   r?.stationId!=='biology-brassica'||r.otherStation!==base||r.door!==base.door||
   target.flowerScene!==scene||target.flowerRenderer!==renderer||target.flowerDoor!==r.door||target.flowerRects!==r.door.rects||
   target.flowerModel?.root!==m||r.stage&&r.stage!==target.flowerModel||
   !r.transactionalTransfer||!base.transactionalTransfer||!finderInstalled(r)||!finderInstalled(base)||
   !m||m.name!=='native brassica flower model'||m.parent!==campus?.greenhouse||r.anchor.parent!==m.parent||
   scene?.getObjectById(m.id)!==m||!worldVisible(m)||!worldVisible(r.anchor)||r.stage&&r.stage.root!==m)return false;
 const petals=[];m.traverseVisible(o=>{if(o.isMesh&&Number.isInteger(o.userData.flowerPetal)&&
   o.geometry?.attributes?.position?.count>0&&o.geometry.drawRange.count>0&&o.material?.visible!==false&&o.material?.colorWrite!==false)petals.push(o.userData.flowerPetal);});
 return petals.length===4&&[0,1,2,3].every(k=>petals.includes(k));
}
function flowerFinderTarget(item,prepare=false){
 if(item!==flowerFinderItem||!renderer||!stirCanvasContext(renderer)||document.hidden||document.hasFocus?.()===false)return null;
 const base=roomMap.get('biology'),station=base?.otherStation;
 if(station?.stationId!=='biology-brassica'||!finderInstalled(station)||!finderInstalled(base)||station.door!==base.door)return null;
 if(prepare&&!station.stationObject){
   // This is the existing lazy flower mount (not a lesson state, clone or
   // a new renderer). Merely finding a locator is never a mounted model.
   try{station.prepareNearby?.();}catch(_){return null;}
 }
 if(!station.stationObject)return null;
 let original;try{original=station.createStage();}catch(_){return null;}
 const target={station,base,label:'十字花结构',hallId:'biology',itemId:item.id,
   flowerModel:original,flowerScene:scene,flowerRenderer:renderer,flowerDoor:station.door,flowerRects:station.door.rects};
 return finderFlowerMounted(target)?target:null;
}
function finderTarget(item){
 if(item===flowerFinderItem)return flowerFinderTarget(item);
 if(item.id==='boiling-water'&&item.href==='/thermal/boiling-water-lab.html'&&thermalArea?.routeWitness())
   return {itemId:item.id,label:'室外热学台',outdoorThermal:thermalArea};
 if(item.id==='crystal-sharing'&&item.href==='/exhibits/crystals.html'&&crystalArea?.island)
   return {itemId:item.id,label:'晶胞岛',outdoorCrystal:crystalArea};
 if(item.id==='mass-conservation'&&item.href==='/chemistry/mass-lab.html'){
   const target={itemId:item.id,massGuide:true,label:'原分子木台',station:moleculeHall?.station,base:roomMap.get('chemistry'),hallId:'chemistry'};
   return finderMassGuideTarget(target)?target:null;
 }
 const porcelainGuide=leftPorcelainSlot(item);
 if(porcelainGuide){
   const target={itemId:item.id,porcelainGuide,label:'原弱酸瓷台',station:weakAcidHall?.station,base:roomMap.get('chemistry'),hallId:'chemistry'};
   return finderPorcelainTarget(target)?target:null;
 }
 const science=roomMap.get('science'),math=roomMap.get('math'),geography=roomMap.get('geography'),
   physics=roomMap.get('physics'),technology=roomMap.get('technology'),chemistry=roomMap.get('chemistry'),
   biology=roomMap.get('biology'),information=roomMap.get('information');
 // A catalogue placement is not itself a mounted native apparatus.
 const routes={
   'trapped-air':[science,'/primary/trapped-air-lab.html','倒扣杯','science'],
   'condensation-cup':[condensationHall?.room,'/primary/condensation-cup-lab.html','杯壁凝结','science'],
   'digestive-route':[science?.otherStation,'/primary/digestive-route-lab.html','消化台','science'],
   'day-shadow':[dayShadowBench?.station,'/primary/day-shadow-lab.html','日影台','science'],
   'seed-water':[seedHallStation,'/primary/seed-lab.html','种子萌发对照','science'],
   'stir-dissolve':[stirStation,'/primary/stir-dissolve-lab.html','搅拌与溶解快慢','science'],
   'spring-force-read':[forceHallStation,'/primary/force-meter.html','弹簧测力计','science'],
   'heat-rail':[heatHallStation,'/thermal/heat-rail-lab.html','热传导','science'],
   'place-value':[math,'/primary/place-value-lab.html','小棒位值','math'],
   'cube-net-fold':[math,'/primary/cube-net-lab.html','立方体折叠','math'],
   'fraction-whole':[math,'/primary/fraction-lab.html','分数条','math'],
   'circle-roll':[math,'/primary/circle-roll-lab.html','车轮滚动','math'],
   'earth-rotation':[geography,'/geography/earth-rotation-lab.html','地球仪','geography'],
   'cold-front-lift':[geography?.otherStation,'/geography/cold-front-lab.html','冷锋台','geography'],
   'moon-phase':[moonHall?.healthy()?moonHall.station:null,'/astronomy/moon-phase-lab.html','月相台','geography'],
   'dispersion':[physics,'/exhibits/optics.html','三棱镜','physics'],
   'double-slit':[opticalHall?.room,'/optical/double-slit-lab.html','双缝干涉','physics'],
   'lens-image':[physics?.otherStation,'/optical/imaging.html','凸透镜','physics'],
   'transformer-turns':[physicsCircuit?.station,'/electromagnetism/transformer-turns-lab.html','原串联台','physics'],
   'induction-direction':[physicsCircuit?.station,'/electromagnetism/induction-lab.html','原串联台','physics'],
   'liquid-pressure':[physicsBuoyancy?.station,'/fluids/pressure-lab.html','静水压强','physics'],
   'buoyancy-measure':[physicsBuoyancy?.station,'/fluids/buoyancy-lab.html','浮力','physics'],
   'pendulum-period':[physicsPendulumHall?.station,'/motion/pendulum-period-lab.html','双摆周期台','physics'],
   'friction-observe':[physicsInclineHall?.station,'/exhibits/incline.html','斜面木箱实验台','physics'],
   'sound-wave':[physicsSoundHall?.station,'/acoustics/sound-wave-lab.html','声波数字模型台','physics'],
   'newton-acceleration':[physicsAccelerationHall?.station,'/motion/acceleration-lab.html','单车对照实验台','physics'],
   'cart-collision':[physicsCollisionHall?.station,'/motion/cart-collision-lab.html','双车碰撞实验台','physics'],
   'water-feedback':[technology,'/technology/water-feedback-lab.html','双水箱','technology'],
   'selective-filtration':[chemistry,'/chemistry/filtration-lab.html','过滤台','chemistry'],
   'acid-base-titration':[chemistry?.otherStation,'/chemistry/acid-base-titration-lab.html','滴定台','chemistry'],
   'weak-acid-dilution':[weakAcidHall?.station,'/chemistry/weak-acid-lab.html','弱酸稀释对照台','chemistry'],
   'galvanic-cell':[galvanicHall?.station,'/chemistry/galvanic-cell-lab.html','原电池台','chemistry'],
   'molecule-shape':[moleculeHall?.station,'/exhibits/molecules.html','分子双模型观察','chemistry'],
   'microscope-plant':[biology,'/biology/microscope-lab.html','显微镜','biology'],
   'leaf-light':[biologyLeaf?.station,'/biology/leaf-light-lab.html','叶片遮光对照台','biology'],
   'plant-cell-model':[biologyCell?.station,'/biology/cell-model.html','植物细胞构建台','biology'],
   'circulation':[biologyCirculation?.healthy()?biologyCirculation.station:null,'/biology/circulation-lab.html','心脏与血液循环台','biology'],
   'sensor-sample':[information,'/information/sensor-sample-lab.html','取样台','information'],
   'ai-reliability':[reliabilityHall?.station,'/information/ai-reliability-lab.html','AI 图签核对台','information']
 };
 const route=Object.hasOwn(routes,item.id)?routes[item.id]:null;
 const [station,href,label,hallId]=route||[],base=roomMap.get(hallId);
 if(!station||item.href!==href||!base||station.door!==base.door)return null;
 if(item.id==='stir-dissolve'&&window.ScienceStirRouting?.matchesCatalog(item)!==true)return null;
 const mathTool=item.id==='fraction-whole'?'fraction':item.id==='circle-roll'?'circle':item.id==='place-value'?'place-value':null;
 if(mathTool){
   if(!station.mathTools)return null;
   if(mathTool==='place-value'){if(!placeValueAvailable(station))return null;}
   else if(mathTool==='fraction'){
     const f=campus?.mathFractionBench;
     if(!f||!window.ScienceFractionControls||scene?.getObjectById(f.root.id)!==f.root)return null;
   }else{
     const c=campus?.mathToolDisplay?.canCircle?.()&&campus.mathToolDisplay.circle?.();
     if(!c||!window.ScienceCircleHallView||scene?.getObjectById(c.root.id)!==c.root)return null;
   }
 }
 return {station,label,base,hallId,itemId:item.id,...(mathTool?{mathTool}:{})};
}
function finderInstalled(station){
 if(biologyCirculation?.owns(station))return biologyCirculation.healthy(station);
 if(moonHall?.owns(station))return moonHall.healthy(station);
 return !!station?.anchor&&scene?.getObjectById(station.anchor.id)===station.anchor&&
    typeof station.createStage==='function'&&typeof station.createSession==='function'&&
    typeof station.createControls==='function';
}
let finderFailure=null,crystalPlazaArrival=null;
const finderSamePoint=(a,b,epsilon=1e-6)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<=epsilon;
function finderFree(point,rects){
 return !!point&&Number.isFinite(point.x)&&Number.isFinite(point.z)&&
    !rects.some(r=>point.x>r.minX-playerRadius+1e-8&&point.x<r.maxX+playerRadius-1e-8&&
       point.z>r.minZ-playerRadius+1e-8&&point.z<r.maxZ+playerRadius-1e-8);
}
function finishFinderProof(work){let r;do{r=work.next();}while(!r.done);return r.value;}
function finderRouteCheck(start,waypoints,rects){return finishFinderProof(finderRouteProof(start,waypoints,rects));}
function* finderRouteProof(start,waypoints,rects){
 let batch=0;
 if(!Array.isArray(waypoints)||!Array.isArray(rects)||!finderFree(start,rects))return null;
 let p={...start};
 for(const goal of waypoints){
   if(!goal||!Number.isFinite(goal.x)||!Number.isFinite(goal.z))return null;
   const a=p,n=Math.max(1,Math.ceil(Math.hypot(goal.x-a.x,goal.z-a.z)/.08));
   for(let i=1;i<=n;i++){
     const q={x:a.x+(goal.x-a.x)*i/n,z:a.z+(goal.z-a.z)*i/n};
     const next=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},rects,campus.bounds,playerRadius);
     if(!finderSamePoint(q,next)||!finderFree(q,rects))return null;
     p=next;
     if(++batch>=48){batch=0;yield;}
   }
 }
 return p;
}
function finderClearOfRoom(room,point){
 return room.door.toLocal(point).z>(room.door.releaseZ||5)+.06&&
   room.door.classify(point)==='outside'&&finderFree(point,campus.colliders);
}
function finderExteriorPlan(target,start){return finishFinderProof(finderExteriorProof(target,start));}
function* finderExteriorProof(target,start){
 const portal=target.portal,arrival=portal.id==='biology'?
   {x:portal.x+portal.normalX*1.62,z:portal.z+portal.normalZ*1.62}:portal;
 const route=window.ScienceWalkRoutes.route(start,arrival,campus.colliders,campus.bounds);
 yield;
 const end=yield* finderRouteProof(start,route,campus.colliders);
 return end&&motion.portalAt(end,campus.portals,2.05)===portal?{route,end}:null;
}
function finderEntryPlan(target,start){return finishFinderProof(finderEntryProof(target,start));}
function* finderEntryProof(target,start){
 const base=target.base,door=base.door;
 if(door.classify(start)==='inside')return null;
 const route=[door.toWorld(0,4.30),door.toWorld(0,2.55),...base.approach,base.view];
 const end=yield* finderRouteProof(start,route,door.rects);
 return end&&roomReach(base,end)?{route,end}:null;
}
function finderPendulumTarget(target){
 const hall=physicsPendulumHall;
 return !!(target?.itemId==='pendulum-period'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('physics')&&target.station.door===target.base.door&&
    hall.connected(target.base,target.station)&&hall.healthy(target.base,target.station));
}
function finderInclineTarget(target){
 const hall=physicsInclineHall;
 return !!(target?.itemId==='friction-observe'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('physics')&&target.station.door===target.base.door&&
    hall.connected(target.base,target.station)&&hall.healthy(target.base,target.station));
}
function finderSoundTarget(target){
 const hall=physicsSoundHall;
 return !!(target?.itemId==='sound-wave'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('physics')&&target.station.door===target.base.door&&
    hall.connected(target.base,target.station)&&hall.healthy(target.base,target.station));
}
function finderCartTarget(target){
 const hall=physicsAccelerationHall;
 return !!(target?.itemId==='newton-acceleration'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('physics')&&target.station.door===target.base.door&&
    hall.mounted(target.station)&&hall.connected(target.base,target.station)&&hall.healthy(target.base,target.station));
}
function finderCollisionTarget(target){
 const h=physicsCollisionHall,base=roomMap.get('physics');
 return !!(target?.itemId==='cart-collision'&&h&&target.station===h.station&&target.base===base&&target.station.door===base?.door&&h.mounted(target.station)&&h.connected(base,target.station)&&h.healthy(base,target.station));
}
function finderLeafTarget(target){
 const hall=biologyLeaf;
 return !!(target?.itemId==='leaf-light'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('biology')&&target.station.door===target.base.door&&
    hall.mounted(target.station)&&hall.connected(target.base,target.station)&&hall.healthy(target.base,target.station));
}
function finderCellTarget(target){
 const hall=biologyCell;
 return !!(target?.itemId==='plant-cell-model'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('biology')&&target.station.door===target.base.door&&
    hall.mounted(target.base)&&hall.mounted(target.station)&&hall.healthy(target.base,target.station));
}
function finderReliabilityTarget(target){
 const hall=reliabilityHall;
 return !!(target?.itemId==='ai-reliability'&&hall&&target.station===hall.station&&
    target.base===roomMap.get('information')&&target.station.door===target.base.door&&
    hall.mounted(target.base)&&hall.mounted(target.station)&&hall.healthy(target.base,target.station));
}
function finderSeedTarget(target){
 const from=target?.base,to=target?.station,routing=from?.scienceRouting;
 return !!(target?.itemId==='seed-water'&&to&&to===seedHallStation&&seedRuntime?.station===to&&
   from===roomMap.get('science')&&from.door===to.door&&routing&&routing===to.scienceRouting&&
   routing.has(from)&&routing.has(to)&&routing.connected(from,to)&&finderInstalled(to));
}
function finderHeatTarget(target){
 const from=target?.base,to=target?.station,routing=from?.scienceRouting;
 if(!(target?.itemId==='heat-rail'&&to&&to===heatHallStation&&from===roomMap.get('science')&&
   from.door===to.door&&routing&&routing===to.scienceRouting&&routing.has(from)&&routing.has(to)&&
   routing.connected(from,to)&&finderInstalled(to)))return false;
 const root=to.stationObject,model=to.createStage()?.root;
 return !!root&&!!model&&model.parent===root&&scene?.getObjectById(root.id)===root&&
   scene.getObjectById(model.id)===model&&worldVisible(root)&&worldVisible(model)&&(!to.stage||to.stage.root===model);
}
function finderForceTarget(target){
 const from=target?.base,to=target?.station,routing=from?.scienceRouting,mount=forceViewport?.mount;
 if(!(target?.itemId==='spring-force-read'&&to&&to===forceHallStation&&forceViewport?.station===to&&
   from===roomMap.get('science')&&from.door===to.door&&routing&&routing===to.scienceRouting&&
   routing.has(from)&&routing.has(to)&&routing.connected(from,to)&&finderInstalled(to)&&
   mount&&window.ScienceForceMeterMount?.isCertified(mount)===true&&to.stationObject===mount.root&&
   to.anchor===mount.anchor))return false;
 const root=mount.root,model=mount.stage?.root;
 return !!root&&!!model&&model.parent===root&&to.createStage()?.root===model&&
   scene?.getObjectById(root.id)===root&&scene.getObjectById(model.id)===model&&
   worldVisible(root)&&worldVisible(model)&&(!to.stage||to.stage.root===model);
}
function finderStirTarget(target){
 const from=target?.base,to=target?.station,routing=from?.scienceRouting,x=stirRuntime,m=stirMount;
 if(!(target?.itemId==='stir-dissolve'&&to&&to===stirStation&&x?.station===to&&x.mount===m&&
   x.owner?.station===to&&typeof x.port?.getPresented==='function'&&
   m&&window.ScienceStirDissolveMount?.isCertified(m)===true&&stirRoutes?.station===to&&
   stirRoutes.lesson===window.ScienceStirRouting?.lesson&&stirRoutes.roster===routing&&
   from===roomMap.get('science')&&from.door===to.door&&routing&&routing===to.scienceRouting&&
   routing.has(from)&&routing.has(to)&&routing.connected(from,to)&&finderInstalled(to)&&
   to.stationObject===m.root&&to.anchor===m.anchor))return false;
 const root=m.root,model=m.stage?.root;
 return !!root&&!!model&&model.parent===root&&to.createStage()?.root===model&&
   scene?.getObjectById(root.id)===root&&scene.getObjectById(model.id)===model&&
   worldVisible(root)&&worldVisible(model)&&(!to.stage||to.stage.root===model);
}
function finderSlitTarget(target){
 const r=target?.station,x=opticalHall,s=x?.slit,h=s?.holder,m=s?.stage?.root,ui=s?.controls?.()?.element;
 return !!(target?.itemId==='double-slit'&&r&&r===target.base&&r===roomMap.get('physics')&&r===x?.room&&
   finderInstalled(r)&&s&&!s.active()&&!x.lab.active()&&h?.isGroup&&h.parent===null&&h.visible===false&&
   m?.isGroup&&m.parent===h&&ui?.isConnected&&scene?.getObjectById(r.stage?.root?.id)===r.stage?.root&&
   slitFinderLive(r.anchor)&&slitFinderLive(r.stage?.root)&&slitFinderParts(r).every(slitFinderLive));
}
function buoyancyPeerDonor(h){
 return !!(h&&h.core===window.BuoyancyCore&&typeof window.BuoyancyStage?.buildApparatus==='function'&&
   h.carrier?.parent===h.root&&h.model?.root?.parent===h.carrier&&
   scene?.getObjectById(h.model.root.id)===h.model.root&&typeof h.requestBuoyancyFinder==='function');
}
function finderPressureTarget(target){
 const from=target?.base,to=target?.station,h=physicsBuoyancy,root=h?.root;
 return !!((target?.itemId==='liquid-pressure'||target?.itemId==='buoyancy-measure'&&buoyancyPeerDonor(h))&&h&&to===h.station&&from===roomMap.get('physics')&&
   from.door===to.door&&window.PressureCore&&typeof window.PressureStage?.buildApparatus==='function'&&
   finderInstalled(from)&&h.mounted(to)&&h.healthy(from,to)&&to.controls?.element?.isConnected&&root&&to.stage?.root===root&&
   scene?.getObjectById(root.id)===root&&worldVisible(root));
}
// This is only the original porcelain seat, never authority to activate
// either alternate model. The existing local catalogue action owns that.
function finderPorcelainTarget(target){
 const base=roomMap.get('chemistry'),to=weakAcidHall?.station;
 return !!target&&((target.itemId==='solution-buffer'&&target.porcelainGuide==='acetate')||
   (target.itemId==='reaction-rate'&&target.porcelainGuide==='rate')||(target.itemId==='solution-prepare'&&target.porcelainGuide==='salt'))&&
   !!base&&!!to&&target.base===base&&target.station===to&&target.hallId==='chemistry'&&
   !!leftPorcelain&&leftPorcelain.snapshot().phase==='idle'&&!leftPorcelain.blocksOld()&&
   weakAcidMount?.healthy()===true&&weakAcidHall.connected(base,to)&&weakAcidHall.healthy(base,to)&&
   finderInstalled(to)&&sharedChemTargetMounted(to);
}
// These two existing modes share the original series station, not another installed room.
const circuitGuideId=id=>id==='transformer-turns'||id==='induction-direction';
function finderTransformerTarget(target){
 const r=target?.station,base=target?.base,c=physicsCircuit,model=c?.root,induction=target?.itemId==='induction-direction',entry=$(induction?'induction-hall-entry':'transformer-display-entry');
 if(!(circuitGuideId(target?.itemId)&&base===roomMap.get('physics')&&r===c?.station&&model&&
   (induction?inductionHall:transformerDisplay)&&entry?.isConnected&&!transformerDisplay?.blocks&&!inductionHall?.blocks&&
   r.door===base.door&&c.connected(base,r)&&r.stationObject===model&&r.stage?.root===model&&
   r.anchor?.parent===model&&scene?.getObjectById(model.id)===model&&worldVisible(model)&&finderInstalled(base)))return false;
 const parts=['Original series board coordinate scale','Inset nonconductive board','S1 | original blade switch'];
 return parts.every(name=>{const p=model.getObjectByName(name);return !!p&&scene.getObjectById(p.id)===p&&worldVisible(p);});
}
function transformerGuideRoute(target,from,at){
 const to=target?.station;
 if(!finderTransformerTarget(target)||!from||from===to||!physicsCircuit.connected(from,to)||from.door!==to.door||
   !roomReach(from,at)||!roomReach(to,to.view)||from.door.classify(at)!=='inside'||from.door.classify(to.view)!=='inside')return null;
 return [{...to.view}];
}
function canStartTransformerGuide(target,from,menu=false){
 return from===physicalRoom&&!!transformerGuideRoute(target,from,pos)&&!document.hidden&&document.hasFocus?.()!==false&&
   !lab.open&&(!busy()||menu&&directory.open)&&!$('destinations').open&&inRoom()&&!roomTransit&&!path.length&&
   !drag&&!screenDrag&&!inspectionRoom&&!circuitInspect&&!circuitCompare?.blocks&&!slitHeldView()&&!opticalNearDraw&&
   !(opticalOwns(from)&&(opticalHall.lab.isHeld()||opticalHall.lab.nearId()!==null))&&
   !leftPorcelainInputOwned()&&!massBlocked()&&!crystalArea?.claimed()&&!thermalArea?.claimed()&&!!stirCanvasContext(renderer);
}
function startTransformerGuide(target,from,menu=false){
 if(!canStartTransformerGuide(target,from,menu))return false;
 const route=transformerGuideRoute(target,from,pos);
 if(!route||!finderRouteCheck(pos,route,from.door.rects))return false;
 deactivateRoom(false);stopRoute();roomTransit=true;
 // This is purely a checked walk, still owned by the original optical room.
 // Only the original near-peer conversion may seat the visitor at the series table.
 return markFinderLeg(route,{...target,guideFrom:from},'transformer-seat');
}
function cancelTransformerGuide(){
 if(circuitGuideId(path.finderJourney?.journey.itemId))cancelTravel();
}
addEventListener('blur',cancelTransformerGuide);
addEventListener('pagehide',cancelTransformerGuide);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTransformerGuide();});
// Guide to the existing molecule bench only; the original massChoice and
// fresh physical slot own any change of apparatus after deliberate selection.
function finderMassGuideTarget(target){
 const base=roomMap.get('chemistry'),h=moleculeHall,r=h?.station,router=r?.scienceRouting;
 return !!(target?.massGuide&&target.itemId==='mass-conservation'&&base&&r&&target.base===base&&target.station===r&&target.hallId==='chemistry'&&
   !!window.ScienceMassSlotAdapter&&!!window.SciencePhysicalSlotOwner&&!!window.ScienceMassHallVisit&&!!window.ScienceMassTableTrial&&!!window.MassCore&&!!window.MassStage&&
   !massBlocked()&&!leftPorcelainInputOwned()&&!h.holding()&&!document.hidden&&document.hasFocus?.()!==false&&stirCanvasContext(renderer)&&
   router&&base.scienceRouting===router&&r.scienceRouting===router&&router.has(base)&&router.has(r)&&router.connected(base,r)&&
   finderInstalled(base)&&finderInstalled(r)&&sharedChemTargetMounted(r)&&h.table&&h.model?.parent===h.table&&
   scene?.getObjectById(h.table.id)===h.table&&scene?.getObjectById(h.model.id)===h.model&&worldVisible(h.model));
}
function finderTargetMounted(target){
 if(target?.itemId==='circulation')return biologyCirculation?.target(target)===true;
 if(target?.itemId==='cart-collision')return finderCollisionTarget(target);
 if(target?.itemId==='moon-phase')return moonHall?.target(target)===true;
 if(target?.massGuide)return finderMassGuideTarget(target);
 if(circuitGuideId(target?.itemId))return finderTransformerTarget(target);
 if(target?.itemId===flowerFinderItem.id)return finderFlowerMounted(target);
 if(target?.porcelainGuide)return finderPorcelainTarget(target);
 if(target?.itemId==='liquid-pressure'||target?.itemId==='buoyancy-measure')return finderPressureTarget(target);
 if(target?.itemId==='double-slit')return finderSlitTarget(target);
 if(target?.itemId==='stir-dissolve')return finderStirTarget(target);
 if(target?.itemId==='spring-force-read')return finderForceTarget(target);
 if(target?.itemId==='heat-rail')return finderHeatTarget(target);
 if(target?.itemId==='seed-water')return finderSeedTarget(target);
 return finderPendulumTarget(target)||finderInclineTarget(target)||finderSoundTarget(target)||finderCartTarget(target)||
    finderLeafTarget(target)||finderCellTarget(target)||finderReliabilityTarget(target)||finderInstalled(target?.station);
}
function* finderPeerProof(target,at){
 if(target?.itemId==='circulation'){
   if(!biologyCirculation?.target(target)||!roomReach(target.base,at))return false;
   const route=biologyCirculation.plan(target.base,target.station,at),end=route?.length&&(yield* finderRouteProof(at,route,target.base.door.rects));
   return !!end&&roomReach(target.station,end);
 }
 if(target?.itemId==='cart-collision'){
   if(!finderCollisionTarget(target)||!roomReach(target.base,at))return false;
   const route=physicsCollisionHall.plan(target.base,target.station,at);
   const end=route?.length&&(yield* finderRouteProof(at,route,target.base.door.rects));
   return !!end&&roomReach(target.station,end);
 }
 if(target.itemId==='moon-phase'){
   if(!moonHall?.target(target)||!roomReach(target.base,at))return false;
   const route=moonHall.plan(target.base,target.station,at),end=route?.length&&(yield* finderRouteProof(at,route,target.base.door.rects));
   return !!end&&roomReach(target.station,end);
 }
 if(circuitGuideId(target.itemId)){
   const route=transformerGuideRoute(target,target.base,at);
   const end=route&&(yield* finderRouteProof(at,route,target.base.door.rects));
   return !!end&&roomReach(target.station,end);
 }
 if(target.station===target.base)return true;
 const from=target.base,to=target.station;
 const weak=(target.itemId==='weak-acid-dilution'||finderPorcelainTarget(target))&&to===weakAcidHall?.station&&
    weakAcidHall.connected(from,to)&&weakAcidHall.healthy(from,to);
 const router=galvanicHall?.router;
 const chemicalPeer=((target.itemId==='galvanic-cell'&&to===galvanicHall?.station)||
    ((target.itemId==='molecule-shape'||finderMassGuideTarget(target))&&to===moleculeHall?.station))&&router&&
    from.scienceRouting===router&&to.scienceRouting===router&&router.has(from)&&router.has(to)&&router.connected(from,to);
 const sciencePeer=(target.itemId==='day-shadow'&&to===dayShadowBench?.station&&from.scienceRouting&&from.scienceRouting===to.scienceRouting)||finderSeedTarget(target)||finderStirTarget(target)||finderForceTarget(target)||finderHeatTarget(target);
 const pressure=finderPressureTarget(target);
 const pendulum=finderPendulumTarget(target),incline=finderInclineTarget(target),sound=finderSoundTarget(target),cart=finderCartTarget(target),
   leaf=finderLeafTarget(target),cell=finderCellTarget(target),reliability=finderReliabilityTarget(target);
 if((!weak&&!chemicalPeer&&!sciencePeer&&!pressure&&!pendulum&&!incline&&!sound&&!cart&&!leaf&&!cell&&!reliability&&from.otherStation!==to)||from.door!==to.door||!roomReach(from,at))return false;
 const route=weak?weakAcidHall.plan(from,to,at):chemicalPeer?router.plan(from,to,at,roomReach):sciencePeer?from.scienceRouting.plan(from,to,at,roomReach):
    pressure?physicsBuoyancy.plan(from,to,at):pendulum?physicsPendulumHall.plan(from,to,at):incline?physicsInclineHall.plan(from,to,at):
    sound?physicsSoundHall.plan(from,to,at):cart?physicsAccelerationHall.plan(from,to,at):
    leaf?biologyLeaf.plan(from,to,at):cell?biologyCell.plan(from,to,at):reliability?reliabilityHall.plan(from,to,at):from.globeTransfer?from.globeTransfer(at,to):
    [...(from.depart||[]),to.transfer,...(to.arrive||[]),to.view];
 const end=route?.length&&(yield* finderRouteProof(at,route,from.door.rects));
 return !!end&&roomReach(to,end);
}
// The mounted outdoor island is not a room or campus portal.
function finderCrystalTarget(target){
 const area=target?.outdoorCrystal,h=area?.island,site=window.ScienceCrystalIsland?.site,
  m=h?.model?.root,plate=h?.label,ink=h?.furniture?.getObjectByName('Inlaid identification ink');
 if(!(target?.itemId==='crystal-sharing'&&area&&area===crystalArea&&h&&site&&h.root?.parent===scene&&
   h.root.position.x===site.x&&h.root.position.z===site.z&&m&&plate&&ink&&
   [h.root,m,plate,ink].every(o=>scene?.getObjectById(o.id)===o&&worldVisible(o))&&h.bounds()))return false;
 const b=h.collisionBounds(),rects=campus?.colliders;
 return !!b&&Array.isArray(rects)&&rects.some(r=>['minX','maxX','minZ','maxZ'].every(k=>r[k]===b[k]));
}
function* finderCrystalExteriorProof(target,start){
 if(!finderCrystalTarget(target))return null;
 const site=window.ScienceCrystalIsland.site,goal={x:site.x-1.5,z:site.z+2.2};
 const coarse=window.ScienceWalkRoutes.route(start,goal,campus.colliders,campus.bounds);
 yield;
 const route=Array.isArray(coarse)&&coarse.length?[...coarse,goal]:[goal];
 const end=yield* finderRouteProof(start,route,campus.colliders);
 return end&&finderSamePoint(end,goal)&&!finderSamePoint(start,goal,.061)?{route,end}:null;
}
function finderThermalTarget(target){
 const area=target?.outdoorThermal;
 return target?.itemId==='boiling-water'&&area&&area===thermalArea&&area.routeWitness();
}
function* finderThermalExteriorProof(target,start){
 const witness=finderThermalTarget(target);
 if(!witness)return null;
 const goal=witness.goal,coarse=window.ScienceWalkRoutes.route(start,goal,campus.colliders,campus.bounds);
 yield;
 const route=Array.isArray(coarse)&&coarse.length?[...coarse,goal]:[goal];
 const end=yield* finderRouteProof(start,route,campus.colliders);
 return end&&finderSamePoint(end,goal)&&!finderSamePoint(start,goal,.061)?{route,end}:null;
}
function finderJourneyEligible(target){
 if(biologyCirculation?.blocks())return null;
 if(target?.itemId==='circulation'&&(document.hasFocus?.()===false||!biologyCirculation?.target(target)))return null;
 if(moonHall?.blocks())return null;
 if(target?.itemId==='moon-phase'&&(document.hasFocus?.()===false||!moonHall?.target(target)))return null;
 if(target?.itemId===flowerFinderItem.id&&(!finderFlowerMounted(target)||document.hasFocus?.()===false||
    lab.open||$('destinations').open||massBlocked()||leftPorcelainInputOwned()||crystalArea?.claimed()||thermalArea?.claimed()))return null;
 const outdoor=target?.outdoorCrystal||target?.outdoorThermal;
 if(outdoor){
   if(!(target.outdoorCrystal?finderCrystalTarget(target):finderThermalTarget(target))||!campus||!renderer||!stirCanvasContext(renderer)||document.hidden||document.hasFocus?.()===false||
      roomTransit||path.length||drag||screenDrag||inspectionRoom||seedActive()||lab.open||$('destinations').open||
      massBlocked()||leftPorcelainInputOwned()||crystalArea.claimed()||thermalArea?.claimed()||
      (finderFailure?.itemId===target.itemId&&finderFailure.from===physicalRoom&&finderSamePoint(finderFailure.pos,pos)))return null;
   return outdoor;
 }
 if(!target||!campus||!renderer||!stirCanvasContext(renderer)||document.hidden||
    roomTransit||path.length||drag||screenDrag||inspectionRoom||seedActive()||
    !finderInstalled(target.base)||!finderTargetMounted(target)||
    !sharedChemTargetMounted(target.base)||!sharedChemTargetMounted(target.station)||
    physicalRoom?.door===target.base.door||
    (finderFailure?.itemId===target.itemId&&finderFailure.from===physicalRoom&&
      finderSamePoint(finderFailure.pos,pos)))return null;
 return campus.portals.find(p=>p.id===target.hallId&&p.accessible!==false&&p.enabled!==false&&p.disabled!==true)??null;
}
function finderJourneyPlan(target,cache){return finishFinderProof(finderJourneyProof(target,cache));}
function* finderJourneyProof(target,cache){
 const offer=finderJourneyEligible(target),outdoor=target?.outdoorCrystal||target?.outdoorThermal,portal=outdoor?null:offer;
 if(!offer)return null;
 const cacheKey=outdoor?outdoor:target.hallId;
 let plan=cache?.get(cacheKey);
 if(plan===undefined){
   let egress=cache?.egress;
   if(!egress){
     const from=physicalRoom,start={...pos};
     let exit=[],end=start,proved=true,via=null;
     if(from&&!finderClearOfRoom(from,start)){
       const goal=from.door.toWorld(0,(from.door.releaseZ||5)+.9);
       exit=window.ScienceWalkRoutes.route(start,goal,from.door.rects,campus.bounds);
       yield;
       end=exit?.length&&(yield* finderRouteProof(start,exit,from.door.rects));
       proved=!!end&&finderClearOfRoom(from,end);
       // A grid snap at the cart bench can put the first waypoint across a rail.
       // Reuse the mounted cart-to-prism aisle without activating the prism.
       if(!proved&&from===physicsCollisionHall?.station){
         const prism=roomMap.get('physics');
         const link=prism&&from.otherStation===prism&&from.door===prism.door&&finderInstalled(prism)&&
           physicsCollisionHall.connected(from,prism)&&planGeoSwitch(prism,true,true)?.next;
         if(link?.length){
           yield;
           const tail=window.ScienceWalkRoutes.route(link.at(-1),goal,from.door.rects,campus.bounds);
           yield;
           if(tail?.length){
             exit=[...link,...tail];
             end=yield* finderRouteProof(start,exit,from.door.rects);
             proved=!!end&&finderClearOfRoom(from,end);
             if(proved)via={prism,hull:from.door.rects};
           }
         }
       }
     }
     egress={from,start,exit,end,proved,via};
     if(cache)cache.egress=egress;
   }
   const {from,start,exit,end,proved,via}=egress;
   const outer=proved&&(outdoor?(target.outdoorThermal?(yield* finderThermalExteriorProof(target,end)):(yield* finderCrystalExteriorProof(target,end))):(yield* finderExteriorProof({portal},end)));
   const entrance=!outdoor&&outer&&(yield* finderEntryProof(target,outer.end));
   plan=outdoor?(outer?{from,start,exit,via,outer}:null):entrance?{from,start,portal,exit,via,outer,entrance}:null;
   cache?.set(cacheKey,plan);
 }
 if(!plan||!outdoor&&!(yield* finderPeerProof(target,plan.entrance.end)))return null;
 return {...target,...plan};
}
function markFinderLeg(route,journey,phase){
 path=route.slice();
 if(path.length){
   Object.defineProperty(path,'finderJourney',{value:{journey,phase,goal:{...path.at(-1)}},configurable:true});
   const end=path.at(-1);routeMark.position.x=end.x;routeMark.position.z=end.z;routeMark.visible=true;
 }
 return path.length>0;
}
function startFinderEntrance(journey){
 if(physicalRoom||motion.portalAt(pos,campus.portals,2.05)!==journey.portal||
    !finderInstalled(journey.base)||!finderEntryPlan(journey,pos))return false;
 if(!steerRoom(journey.base)||!path.length||!finderRouteCheck(pos,path,journey.base.door.rects))return false;
 Object.defineProperty(path,'finderJourney',{value:{journey,phase:'entry',goal:{...path.at(-1)}},configurable:true});
 return true;
}
function startFinderExterior(journey){
 if(physicalRoom||!stirCanvasContext(renderer)||document.hidden)return false;
 if(journey.outdoorCrystal||journey.outdoorThermal){
   const thermal=!!journey.outdoorThermal,next=finishFinderProof(thermal?finderThermalExteriorProof(journey,pos):finderCrystalExteriorProof(journey,pos));
   if(!next?.route.length)return false;
   roomTransit=false;destination=null;
   return markFinderLeg(next.route,journey,thermal?'thermal-court':'crystal-island');
 }
 const next=finderExteriorPlan(journey,pos);
 if(!next)return false;
 if(!next.route.length)return startFinderEntrance(journey);
 roomTransit=false;destination=journey.portal;
 return markFinderLeg(next.route,journey,'outside');
}
function startFinderJourney(journey){
 if(!journey||journey.from!==physicalRoom||!finderSamePoint(journey.start,pos))return false;
 finderFailure=null;
 // A new explicit trip owns the walk; the original room retains collision
 // ownership until this checked exit reaches its real release face.
 if(physicalRoom)deactivateRoom(false);
 stopRoute();
 if(journey.exit.length){
   roomTransit=true;destination=null;return markFinderLeg(journey.exit,journey,'exit');
 }
 if(physicalRoom){
   if(!finderClearOfRoom(physicalRoom,pos))return false;
   deactivateRoom(true);
 }
 return startFinderExterior(journey);
}
function haltFinderJourney(journey){
 if(path.length)cancelTravel();
 else{roomTransit=false;path=[];destination=null;if(routeMark)routeMark.visible=false;if(physicalRoom?.earthTrip)abandonEarthTrip(true,true);}
 finderFailure={itemId:journey.itemId,from:physicalRoom,pos:{...pos}};
 if(renderer&&!document.hidden&&!busy())openHall(hall,root);
}
function advanceFinderJourney(leg,t){
 const j=leg.journey;
 if(!finderSamePoint(pos,leg.goal,.061)||!stirCanvasContext(renderer)||document.hidden)return false;
 if(leg.phase==='exit'){
   if(physicalRoom!==j.from||!finderClearOfRoom(physicalRoom,pos))return false;
   deactivateRoom(true);return startFinderExterior(j);
 }
 if(leg.phase==='outside')return startFinderEntrance(j);
 if(leg.phase==='crystal-island')return queueCrystalPlazaArrival(j,t);
 if(leg.phase==='transformer-seat'){
   if(physicalRoom!==j.guideFrom||!finderTransformerTarget(j)||!roomTransit||busy()||document.hasFocus?.()===false||
      !roomReach(j.station,pos)||physicsCircuit.near(physicalRoom,pos)!==j.station)return false;
   roomTransit=false;
   // Do not activate or queue a transformer mode here. The teacher now uses
   // the original local entry button/finder, with its original draw authority.
   return switchGeo(j.station);
 }
 if(leg.phase==='thermal-court'){
   const witness=finderThermalTarget(j);
   if(!witness||physicalRoom||roomTransit||path.length||busy()||document.hasFocus?.()===false||thermalArea.claimed()||
      !finderSamePoint(pos,witness.goal,.061))return false;
   const center=witness.aim,dx=pos.x-center.x,dz=pos.z-center.z;
   if(Math.hypot(dx,dz)<.1)return false;
   // Only aim the original walking eye. The ordinary thermal frame must
   // itself expose a legitimate current readout before any near/record action.
   yaw=Math.atan2(dx,dz);pitch=Math.atan2(center.y-1.65,Math.hypot(dx,dz));
   return true;
 }
 return false;
}
// The catalogue intent ends at the real near point. An ordinary current
// walker draw must then produce the existing island receipt. No nearby
// fake click or scene mode is substituted for that original first ray.
function queueCrystalPlazaArrival(j,t){
 if(!finderCrystalTarget(j)||physicalRoom||roomTransit||path.length||busy()||document.hasFocus?.()===false||document.hidden||!Number.isFinite(t))return false;
 const center=j.outdoorCrystal.island.bounds().getCenter(new window.THREE.Vector3()),
  dx=pos.x-center.x,dz=pos.z-center.z,gl=stirCanvasContext(renderer),frame=renderer?.info?.render?.frame;
 if(!gl||!Number.isSafeInteger(frame)||!Number.isFinite(center.y)||Math.hypot(dx,dz)<.1)return false;
 yaw=Math.atan2(dx,dz);pitch=Math.atan2(center.y-1.65,Math.hypot(dx,dz));
 crystalPlazaArrival={j,t,renderer,scene,gl,frame,pos:{...pos},yaw,pitch};
 return true;
}
// One short-lived observation of an actual crystal body primitive in this
// original ordinary renderer call. A frame counter, a callback without a
// draw, or a different object's triangles cannot supply the arrival.
function watchCrystalPlazaArrival(a,display,origin,eye){
 const gl=a?.gl,model=a?.j?.outdoorCrystal?.island?.model?.root,
   w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight;
 if(!a||!gl||display!==a.renderer||origin!==a.scene||eye!==camera||!model||!w||!h)return null;
 let witnessed=false,closed=false,result=false;
 // Temporarily observe the native primitive without retaining or replacing a
 // foreign owner, and always restore the exact original property descriptor.
 function borrow(owner,key,call){
   const before=Object.getOwnPropertyDescriptor(owner,key),original=owner[key];
   if(typeof original!=='function'||before&&!Object.hasOwn(before,'value'))return null;
   const wrap=function(...args){return call(original,this,args);};
   const desc=before?{...before,value:wrap}:{value:wrap,writable:true,configurable:true,enumerable:false};
   try{Object.defineProperty(owner,key,desc);}catch(_){return null;}
   return ()=>{
     const d=Object.getOwnPropertyDescriptor(owner,key);
     if(!d||d.value!==wrap||d.writable!==desc.writable||d.configurable!==desc.configurable||d.enumerable!==desc.enumerable)return false;
     try{if(before)Object.defineProperty(owner,key,before);else delete owner[key];}catch(_){return false;}
     return owner[key]===original;
   };
 }
 function member(o){for(let n=o;n&&n!==origin;n=n.parent)if(n===model)return true;return false;}
 function material(m){return m&&!Array.isArray(m)&&m.visible===true&&m.colorWrite===true&&m.depthWrite===true&&m.depthTest===true&&
   m.opacity>0&&(!m.transparent||m.opacity>=.8)&&!m.wireframe;}
 const restore=borrow(display,'renderBufferDirect',(direct,self,args)=>{
   const [c,s,g,m,o,group]=args;
   if(witnessed||self!==display||c!==eye||s!==origin||group!=null||!o?.isMesh||o.isInstancedMesh||
     !['atom-shell','atom-cut-faces','coordination-center','coordination-neighbor'].includes(o.name)||
     !member(o)||origin.getObjectById(o.id)!==o||!worldVisible(o)||o.geometry!==g||o.material!==m||!material(m))return Reflect.apply(direct,self,args);
   const source=g.index??g.attributes?.position,total=source?.count,version=source?.version,
     index=g.index,part=g.attributes?.position,partVersion=part?.version,world=o.matrixWorld.clone(),
     oldTriangles=display.info?.render?.triangles;
   if(!Number.isSafeInteger(total)||total<=0||total%3||!part||g.drawRange.start!==0||g.drawRange.count<total||
      !Number.isSafeInteger(oldTriangles)||display.info?.render?.frame!==a.frame+1)return Reflect.apply(direct,self,args);
   let calls=0,completed=0,valid=true,returned=false,value;
   const key=index?'drawElements':'drawArrays';
   const release=borrow(gl,key,(draw,owner,p)=>{
     calls++;
     try{
       const bytes=index?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes],
        vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
       if(owner!==gl||p[0]!==gl.TRIANGLES||
         (index?!(p.length===4&&p[1]===total&&type!==undefined&&p[2]===type&&p[3]===0):!(p.length===3&&p[1]===0&&p[2]===total))||
         display.getContext?.()!==gl||gl.isContextLost?.()!==false||display.getRenderTarget?.()!==null||
         gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)||
         !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==w||vp[3]!==h||
         !mask||mask.length!==4||!Array.from(mask).every(x=>x===true))valid=false;
     }catch(_){valid=false;}
     try{const r=Reflect.apply(draw,owner,p);completed++;return r;}catch(e){valid=false;throw e;}
   });
   if(!release)return Reflect.apply(direct,self,args);
   try{value=Reflect.apply(direct,self,args);returned=true;}
   finally{if(!release())valid=false;}
   if(returned&&valid&&calls===1&&completed===1&&display.info?.render?.frame===a.frame+1&&
      display.info.render.triangles-oldTriangles===total/3&&o.geometry===g&&o.material===m&&material(m)&&
      source===(g.index??g.attributes.position)&&source.count===total&&source.version===version&&
      g.index===index&&g.attributes.position===part&&part.version===partVersion&&g.drawRange.start===0&&g.drawRange.count>=total&&
      worldVisible(o)&&member(o)&&origin.getObjectById(o.id)===o&&o.matrixWorld.equals(world))witnessed=true;
   return value;
 });
 if(!restore)return null;
 return ()=>{if(!closed){closed=true;result=restore()&&witnessed;}return result;};
}
function finishCrystalPlazaArrival(t,before,display,origin,eye,submitted){
 const a=crystalPlazaArrival;crystalPlazaArrival=null;
 if(!a||submitted!==true||a.t!==t||a.frame!==before||display!==a.renderer||origin!==a.scene||eye!==camera||
   renderer!==a.renderer||scene!==a.scene||stirCanvasContext(renderer)!==a.gl||
   renderer.info?.render?.frame!==before+1||!(renderer.info?.render?.triangles>0)||!finderCrystalTarget(a.j)||physicalRoom||roomTransit||path.length||
   document.hidden||document.hasFocus?.()===false||busy()||$('destinations').open||drag||screenDrag||inspectionRoom||keys.size||
   !finderSamePoint(pos,a.pos)||yaw!==a.yaw||pitch!==a.pitch)return;
 if(!crystalArea.finderAvailable()||!crystalArea.requestFinder())haltFinderJourney(a.j);
}
// Selecting the mounted math tool enters its dedicated view. Do that only
// after the ordinary arrival frame, not inside the walker render path.
let mathFinderArrival=null;
function queueMathFinderArrival(j,r){
 if(!j.mathTool||r!==physicalRoom||!r.stage?.root||!r.session)return false;
 const owner={room:r,tool:j.mathTool,stage:r.stage,session:r.session,state:r.session.getState(),
   from:r.mathTool,scene,renderer,gl:stirCanvasContext(renderer),pos:{...pos},yaw,pitch,
   frame:renderer?.info?.render?.frame};
 if(!owner.gl||!Number.isSafeInteger(owner.frame))return false;
 mathFinderArrival=owner;
 requestAnimationFrame(()=>{
   if(mathFinderArrival!==owner)return;
   mathFinderArrival=null;
   if(document.hidden||directory.open||lab.open||roomTransit||path.length||drag||screenDrag||inspectionRoom||
      keys.size||physicalRoom!==r||!closeToBench()||r.stage!==owner.stage||r.session!==owner.session||
      r.session.getState()!==owner.state||r.mathTool!==owner.from||renderer!==owner.renderer||scene!==owner.scene||
      stirCanvasContext(renderer)!==owner.gl||!finderSamePoint(pos,owner.pos)||yaw!==owner.yaw||pitch!==owner.pitch||
      !Number.isSafeInteger(renderer.info?.render?.frame)||renderer.info.render.frame<=owner.frame||!finderInstalled(r)||!worldVisible(r.stage.root))return;
   if(!selectMathTool(r,owner.tool))openHall('math',root);
 });
 return true;
}
// Use the already mounted cell finder receipt after the exterior walk;
 // the ordinary base hall has to present a real source frame first.
let cellPlazaArrival=null;
function queueCellPlazaArrival(j,r){
 if(!finderCellTarget(j)||r!==physicalRoom||!r.stage?.root||!r.session)return false;
 const surface=forceReadSurface(renderer),owner={r,j,scene,renderer,gl:surface?.gl,frame:surface?.frame,
   source:r.stage.root,session:r.session,state:r.session.getState(),pos:{...pos},yaw,pitch};
 if(!owner.gl||!Number.isSafeInteger(owner.frame))return false;
 cellPlazaArrival=owner;
 requestAnimationFrame(()=>{
   if(cellPlazaArrival!==owner)return;
   cellPlazaArrival=null;
   const s=forceReadSurface(renderer);
   if(document.hidden||busy()||roomTransit||path.length||drag||screenDrag||inspectionRoom||keys.size||
      physicalRoom!==r||r.stage?.root!==owner.source||r.session!==owner.session||
      r.session.getState()!==owner.state||scene!==owner.scene||renderer!==owner.renderer||
      s?.gl!==owner.gl||!Number.isSafeInteger(s?.frame)||s.frame<=owner.frame||
      !finderSamePoint(pos,owner.pos)||yaw!==owner.yaw||pitch!==owner.pitch||
      !finderCellTarget(j)||!cellFinderSeat())return;
   if(!cellFinderQueue())openHall('biology',root);
 });
 return true;
}
// A plaza arrival uses the original mounted reliability finder receipt
// only after the source station has completed an ordinary frame.
let reliabilityPlazaArrival=null;
function queueReliabilityPlazaArrival(j,r){
 if(!finderReliabilityTarget(j)||r!==physicalRoom||!r.stage?.root||!r.session)return false;
 const surface=forceReadSurface(renderer),owner={r,j,scene,renderer,gl:surface?.gl,frame:surface?.frame,
   source:r.stage.root,session:r.session,state:r.session.getState(),pos:{...pos},yaw,pitch};
 if(!owner.gl||!Number.isSafeInteger(owner.frame))return false;
 reliabilityPlazaArrival=owner;
 requestAnimationFrame(()=>{
   if(reliabilityPlazaArrival!==owner)return;
   reliabilityPlazaArrival=null;
   const s=forceReadSurface(renderer);
   if(document.hidden||busy()||roomTransit||path.length||drag||screenDrag||inspectionRoom||keys.size||
      physicalRoom!==r||r.stage?.root!==owner.source||r.session!==owner.session||
      r.session.getState()!==owner.state||scene!==owner.scene||renderer!==owner.renderer||
      s?.gl!==owner.gl||!Number.isSafeInteger(s?.frame)||s.frame<=owner.frame||
      !finderSamePoint(pos,owner.pos)||yaw!==owner.yaw||pitch!==owner.pitch||
      !finderReliabilityTarget(j)||!reliabilityFinderSeat())return;
   if(!reliabilityFinderQueue(j.station))openHall('information',root);
 });
 return true;
}
// The cold-cup model is the existing mutually exclusive science desk.
// Honor its old-mode finder receipt after ordinary arrival, never bypass it.
let condensationPlazaArrival=null;
function queueCondensationPlazaArrival(j,r){
 const h=condensationHall;
 if(j.itemId!=='condensation-cup'||!h||h.room!==r||r!==physicalRoom||!r.stage?.root||!r.session)return false;
 const surface=forceReadSurface(renderer),owner={r,h,scene,renderer,gl:surface?.gl,frame:surface?.frame,
   source:r.stage.root,session:r.session,state:r.session.getState(),pos:{...pos},yaw,pitch};
 if(!owner.gl||!Number.isSafeInteger(owner.frame))return false;
 condensationPlazaArrival=owner;
 requestAnimationFrame(()=>{
   if(condensationPlazaArrival!==owner)return;
   condensationPlazaArrival=null;
   const s=forceReadSurface(renderer);
   if(document.hidden||busy()||roomTransit||path.length||drag||screenDrag||inspectionRoom||keys.size||
      physicalRoom!==r||h!==condensationHall||h.room!==r||r.stage?.root!==owner.source||r.session!==owner.session||
      r.session.getState()!==owner.state||scene!==owner.scene||renderer!==owner.renderer||
      s?.gl!==owner.gl||!Number.isSafeInteger(s?.frame)||s.frame<=owner.frame||
      !finderSamePoint(pos,owner.pos)||yaw!==owner.yaw||pitch!==owner.pitch)return;
   if(h.mode==='cold'&&h.presented)return;
   if(!h.finderAvailable()||!h.queueFinder())openHall('science',root);
 });
 return true;
}
function completeFinderJourney(leg,room){
 const j=leg.journey;
 if(!finderSamePoint(pos,leg.goal,.061)||!(room===j.station?finderTargetMounted(j):finderInstalled(room))||!roomReach(room,pos))return false;
 if(leg.phase==='peer')return room===j.station;
 if(leg.phase!=='entry'||room!==j.base)return false;
 if(circuitGuideId(j.itemId))return startTransformerGuide(j,room);
 if(j.station===room&&j.itemId==='double-slit'){
   // Guide only: the teacher must explicitly select the original seated
   // catalogue action. Its fresh two-part frame lease remains unchanged.
   if(!finderSlitTarget(j)||!slitFinderScope(room,false))return false;
   openHall('physics',root);
   if(!directory.open||lab.open)return false;
   $('query').value='双缝干涉与波长';refreshMenu();
   return true;
 }
 if(j.station===room)return j.mathTool?queueMathFinderArrival(j,room):j.itemId==='condensation-cup'?queueCondensationPlazaArrival(j,room):true;
 if(j.itemId==='plant-cell-model')return queueCellPlazaArrival(j,room);
 if(j.itemId==='ai-reliability')return queueReliabilityPlazaArrival(j,room);
 const pressure=j.itemId==='liquid-pressure'||j.itemId==='buoyancy-measure',
    fluidMode=j.itemId==='buoyancy-measure'?'buoyancy':true;
 // Continue the explicit catalogue intent only from the established
 // physical prism seat, through the same checked pressure-peer route.
 if(pressure&&(!finderPressureTarget(j)||!pressurePeerFinderSeat(j.station,fluidMode)))return false;
 const next=planGeoSwitch(j.station,true);
 if(!next||!finderRouteCheck(pos,next.next,room.door.rects)||!switchGeo(j.station,true))return false;
 if(pressure){
   const trip=room.earthTrip;
   if(!trip||trip.to!==j.station||trip.route!==path||trip.hull?.door!==room.door||trip.hull?.rects!==room.door.rects)return false;
   // Original local shared-table arrival owns the requested donor.
   trip.pressureFinder={renderer,scene,gl:stirCanvasContext(renderer),door:room.door,rects:room.door.rects,mode:fluidMode==='buoyancy'?'buoyancy':'pressure'};
 }
 Object.defineProperty(path,'finderJourney',{value:{journey:j,phase:'peer',goal:{...path.at(-1)}},configurable:true});
 return true;
}
function mathLocalChoice(item){
 const r=roomMap.get('math');
 const which=item.id==='place-value'&&item.href==='/primary/place-value-lab.html'?'place-value':
   item.id==='fraction-whole'&&item.href==='/primary/fraction-lab.html'?'fraction':
   item.id==='cube-net-fold'&&item.href==='/primary/cube-net-lab.html'?'cube':
   item.id==='circle-roll'&&item.href==='/primary/circle-roll-lab.html'?'circle':null;
 if(!which||!r?.mathTools||r!==physicalRoom||!inRoom()||!closeToBench()||document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||
   !stirCanvasContext(renderer)||!r.session||!r.stage?.root||scene?.getObjectById(r.stage.root.id)!==r.stage.root||!worldVisible(r.stage.root))return null;
 if(which==='place-value'&&!placeValueAvailable(r))return null;
 if(which==='cube'&&r.mathTool==='cube')return null; // original fixed route
 const stage=campus.mathFractionBench;
 if(which==='fraction'&&(!stage||!window.ScienceFractionControls||scene?.getObjectById(stage.root.id)!==stage.root))return null;
 if(which==='circle'){const cb=campus.mathToolDisplay?.canCircle?.()&&campus.mathToolDisplay.circle?.();if(!window.ScienceCircleHallView||!cb||scene?.getObjectById(cb.root.id)!==cb.root)return null;}
 return {station:r,label:which==='place-value'?'小棒位值':which==='fraction'?'分数条':which==='circle'?'车轮滚动':'立方体折叠',here:true,mathTool:which};
}
function chemistryGalvanicChoice(item){
 const r=galvanicHall?.station,from=physicalRoom;
 if(item.id!=='galvanic-cell'||item.href!=='/chemistry/galvanic-cell-lab.html'||!r||!from||from.door!==r.door||document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||!inRoom()||!closeToBench()||!stirCanvasContext(renderer)||from.controls?.element.hidden!==false||!from.session||!from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root)||!finderInstalled(r)||!r.scienceRouting?.has(r))return null;
 return from===r?{station:r,label:'原电池台',here:true}:planGeoSwitch(r,true,true)?{station:r,label:'原电池台'}:null;
}
function chemistryMoleculeChoice(item){
 const r=moleculeHall?.station,from=physicalRoom;
 if(item.id!=='molecule-shape'||item.href!=='/exhibits/molecules.html'||!r||!from||from.door!==r.door||document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||!inRoom()||!closeToBench()||!stirCanvasContext(renderer)||from.controls?.element.hidden!==false||!from.session||!from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root)||!finderInstalled(r)||!r.scienceRouting?.has(r))return null;
 const choice={station:r,label:'分子双模型观察',ariaLabel:'化学馆内观察 H₂O 与 CO₂（完整构型设置仍可打开独立教具）'};
 return from===r?{...choice,here:true}:planGeoSwitch(r,true,true)?choice:null;
}
function chemistryWeakAcidChoice(item){
 const r=weakAcidHall?.station,from=physicalRoom;
 if(item.id!=='weak-acid-dilution'||item.href!=='/chemistry/weak-acid-lab.html'||!r||!from||from.door!==r.door||!weakAcidHall.canRoute(true)||!finderInstalled(r))return null;
 const v={station:r,label:'弱酸稀释对照',ariaLabel:'在同一化学馆近观原虚拟 pH 与体积刻度；完整参数仍可打开独立教具'};
 return from===r?{...v,here:true}:planGeoSwitch(r,true,true)?v:null;
}
function physicsSoundChoice(item){
 const to=physicsSoundHall?.station,from=physicalRoom;
 if(item.id!=='sound-wave'||item.href!=='/acoustics/sound-wave-lab.html'||!to||!from||from.door!==to.door||document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||!inRoom()||!closeToBench()||!stirCanvasContext(renderer)||!physicsSoundHall.canRoute(true))return null;
 const label='声波数字模型';
 return from===to?{station:to,label,here:true}:physicsSoundHall.healthy(from,to)&&planGeoSwitch(to,true,true)?{station:to,label}:null;
}
function physicsPendulumChoice(item){
 const hall=physicsPendulumHall,to=hall?.station,from=physicalRoom;
 if(item.id!=='pendulum-period'||item.href!=='/motion/pendulum-period-lab.html'||!to||!from||from.door!==to.door||
    document.hidden||document.hasFocus?.()===false||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    !inRoom()||!closeToBench()||!stirCanvasContext(renderer)||leftPorcelainInputOwned()||massBlocked()||
    physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||
    transformerDisplay?.blocks||inductionHall?.blocks||crystalArea?.claimed()||thermalArea?.claimed()||!hall.canRoute(true))return null;
 const choice={station:to,label:'单摆周期',ariaLabel:'在物理馆原双摆实验台操作单摆周期模型；可另打开独立教具'};
 if(from===to)return to.controls?.element.hidden===false?{...choice,here:true}:null;
 return hall.healthy(from,to)&&planGeoSwitch(to,true,true)?{...choice,ariaLabel:'沿物理馆原路线前往双摆周期实验台'}:null;
}
function physicsInclineChoice(item){
 const hall=physicsInclineHall,to=hall?.station,from=physicalRoom;
 if(item.id!=='friction-observe'||item.href!=='/exhibits/incline.html'||!to||!from||from.door!==to.door||document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||!inRoom()||!closeToBench()||!stirCanvasContext(renderer)||leftPorcelainInputOwned()||massBlocked()||physicsSoundHall?.blocksCanvas()||crystalArea?.claimed()||thermalArea?.claimed()||!hall.canRoute(true))return null;
 const choice={station:to,label:'斜面木箱',ariaLabel:'在物理馆原斜面实验台操作木箱模型'};
 if(from===to)return to.controls?.element.hidden===false?{...choice,here:true}:null;
 return hall.healthy(from,to)&&planGeoSwitch(to,true,true)?{...choice,ariaLabel:'沿物理馆原路线前往斜面木箱实验台'}:null;
}
let reliabilityFinderPending=null;
function reliabilityFinderCancel(){reliabilityFinderPending=null;}
function reliabilityFinderSeat(menu=false){
 const h=reliabilityHall,m=reliabilityMount,r=physicalRoom;
 if(!h||!m||!r||!h.mounted(r)||!h.canRoute(menu)||!h.healthy()||!inRoom()||!closeToBench()||
    document.hidden||document.hasFocus?.()===false||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()||
    (busy()&&!(menu&&directory.open&&!lab.open))||$('destinations').open||
    !forceReadSurface(renderer)||r.controls?.element.hidden!==false||!r.stage?.root||
    scene?.getObjectById(r.stage.root.id)!==r.stage.root||!worldVisible(r.stage.root)||
    !worldVisible(m.model.root)||m.awaiting)return false;
 if(r===h.room&&(!r.session||r.canTapPacket?.()===false||!h.plan(r,h.station,pos)?.length))return false;
 return r===h.room||r===h.station;
}
function reliabilityFinderTarget(to,menu=false){
 const h=reliabilityHall,r=physicalRoom;
 if(!h||!reliabilityFinderSeat(menu))return false;
 if(to===h.station)return true;
 // A native return is only the exact already-mounted source bench. Never
 // promote an independent catalogue entry or bypass the shared doorway.
 if(to!==h.room||r!==h.station||!to.session||to.canTapPacket?.()===false||!to.stage?.root||
    scene?.getObjectById(to.stage.root.id)!==to.stage.root||!worldVisible(to.stage.root))return false;
 const next=h.plan(r,to,pos);
 return !!next?.length&&roomReach(to,next.at(-1));
}
function reliabilityFinderChoice(item){
 const h=reliabilityHall;
 if(!h||reliabilityFinderPending)return null;
 if(item.id==='sensor-sample'&&item.href==='/information/sensor-sample-lab.html'&&reliabilityFinderTarget(h.room,true))
   return {station:h.room,label:'取样台',reliabilityMode:true,
    ariaLabel:'回到当前信息科技馆的真实取样台，保留原采样与收据；可另打开独立教具'};
 if(item.id!=='ai-reliability'||item.href!=='/information/ai-reliability-lab.html'||!reliabilityFinderTarget(h.station,true))return null;
 return {station:h.station,label:'AI 图签核对台',here:physicalRoom===h.station,reliabilityMode:true,
   ariaLabel:'在当前信息科技馆使用真实图签核对台；可另打开独立教具'};
}
function reliabilityFinderQueue(to){
 if(reliabilityFinderPending||!reliabilityFinderTarget(to))return false;
 const h=reliabilityHall,r=physicalRoom,m=reliabilityMount,s=forceReadSurface(renderer);
 reliabilityFinderPending={h,r,m,to,targetRoot:to===h.room?to.stage.root:null,source:r.stage.root,model:m.model.root,modelState:m.state,sensor:h.room.session.getState(),
   rows:JSON.stringify(h.rows),door:r.door,rects:r.door.rects,geometry:finderGeometryStamp(),position:{...pos},yaw,pitch,
   scene,renderer,camera,gl:s.gl,layout:s.layout,frame:s.frame,armed:false};
 return true;
}
function reliabilityFinderValid(){
 const f=reliabilityFinderPending,s=forceReadSurface(renderer);
 return !!f&&reliabilityFinderTarget(f.to)&&f.h===reliabilityHall&&f.m===reliabilityMount&&f.r===physicalRoom&&document.activeElement===root&&
   (!f.targetRoot||f.to.stage.root===f.targetRoot)&&
   f.source===physicalRoom.stage.root&&f.model===f.m.model.root&&f.modelState===f.m.state&&
   f.sensor===f.h.room.session.getState()&&f.rows===JSON.stringify(f.h.rows)&&f.door===physicalRoom.door&&
   f.rects===physicalRoom.door.rects&&f.geometry===finderGeometryStamp()&&finderSamePoint(pos,f.position)&&
   yaw===f.yaw&&pitch===f.pitch&&f.scene===scene&&f.renderer===renderer&&f.camera===camera&&s?.gl===f.gl&&s.layout===f.layout;
}
function reliabilityFinderFrame(){
 const f=reliabilityFinderPending;if(!f)return;
 if(f.armed||!reliabilityFinderValid()||forceReadSurface(renderer)?.frame!==f.frame){reliabilityFinderCancel();return;}
 f.armed=true;
}
function reliabilityFinderPrepare(eye,display,origin){
 const f=reliabilityFinderPending;if(!f)return null;
 if(!f.armed||!reliabilityFinderValid()||eye!==camera||display!==renderer||origin!==scene||forceReadSurface(display)?.frame!==f.frame){reliabilityFinderCancel();return null;}
 eye.updateWorldMatrix(true,false);
 return {f,pose:[...eye.matrixWorld.elements,...eye.projectionMatrix.elements]};
}
function reliabilityFinderVisible(source,eye){
 const T=window.THREE,box=new T.Box3().setFromObject(source),r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
 if(box.isEmpty()||!worldVisible(source))return false;
 const center=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3());
 const owned=o=>{for(let n=o;n;n=n.parent)if(n===source)return true;return false;};
 const opaque=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
   return o.isMesh&&worldVisible(o)&&m?.visible!==false&&m?.transparent!==true&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false;};
 for(const [dx,dy,dz] of [[0,0,0],[-.24,0,0],[.24,0,0],[0,.24,0],[0,-.24,0],[0,0,.24],[0,0,-.24]]){
   const q=center.clone().add(new T.Vector3(dx*span.x,dy*span.y,dz*span.z)).project(eye);
   if(![q.x,q.y,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.985)continue;
   const top=document.elementFromPoint?.(r.left+(q.x+1)*r.width/2,r.top+(1-q.y)*r.height/2);
   if(top&&top!==root&&top!==canvas)continue;
   ray.setFromCamera({x:q.x,y:q.y},eye);
   // First opaque source surface, not a bounding-box-only hit or hidden proxy.
   const first=ray.intersectObject(source,true).find(opaque);if(!first)continue;
   ray.far=first.distance+.0001;
   const front=ray.intersectObject(scene,true).find(opaque);ray.far=Infinity;
   if(front&&owned(front.object))return true;
 }
 return false;
}
function reliabilityFinderPresent(ticket,eye,display,origin){
 if(!ticket)return false;
 const f=ticket.f,s=forceReadSurface(display),stats=display?.info?.render;
 const ok=f===reliabilityFinderPending&&reliabilityFinderValid()&&eye===camera&&display===renderer&&origin===scene&&
   s?.frame===f.frame+1&&stats?.triangles>0&&[...eye.matrixWorld.elements,...eye.projectionMatrix.elements].every((n,i)=>n===ticket.pose[i])&&
   reliabilityFinderVisible(f.source,eye)&&
   (f.r!==f.h.station||f.h.overview?.draw===f.m.submission&&!!f.m.submission);
 reliabilityFinderCancel();
 if(!ok)return false;
 return f.r===f.to||switchGeo(f.to,true);
}
function cartFinderCatalog(item){return item.id==='newton-acceleration'&&item.href==='/motion/acceleration-lab.html';}
function cartFinderSeat(to){
 const a=physicsAccelerationHall,from=physicalRoom,prism=roomMap.get('physics');
 if(!a||to!==a.station||!prism||!from||![prism,prism.otherStation,physicsCircuit?.station,physicsBuoyancy?.station,to].includes(from)||from.door!==to.door||
    document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||lab.open||$('destinations').open||
    !inRoom()||!closeToBench()||roomTransit||path.length||drag||screenDrag||inspectionRoom||circuitInspect||opticalNearDraw||slitHeldView()||
    physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||transformerDisplay?.blocks||inductionHall?.blocks||
    leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()||!forceReadSurface(renderer)||!lensRecordCanvasVisible()||
    !from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root)||!a.canRoute(true)||!a.mounted(to))return false;
 return from===to?to.controls?.element.hidden===false:a.healthy(from,to);
}
function physicsAccelerationChoice(item){
 if(!cartFinderCatalog(item))return null;
 const to=physicsAccelerationHall?.station,from=physicalRoom;
 if(!cartFinderSeat(to))return null;
 const choice={station:to,label:'单车模型',cartModel:true,ariaLabel:'在原物理馆用同一小车演示、记录模型计算值，可顺序 A/B 对照、曲线取点和回看'};
 return from===to?{...choice,here:true}:planGeoSwitch(to,true,true)?choice:null;
}
function cancelCartFinderTrip(){
 if(!physicalRoom?.earthTrip?.cartFinder)return;
 if(!cancelTravel())abandonEarthTrip(true);
}
let cellFinderPending=null;
function cellFinderCancel(){cellFinderPending=null;}
function cancelCellFinderTrip(){
 cellFinderCancel();
 if(!physicalRoom?.earthTrip?.cellFinder)return;
 if(!cancelTravel())abandonEarthTrip(true);
}
function cellFinderCatalog(item){return item.id==='plant-cell-model'&&item.href==='/biology/cell-model.html';}
function cellFinderSeat(menu=false){
 const from=physicalRoom,base=roomMap.get('biology'),leaf=biologyLeaf,cell=biologyCell,to=cell?.station;
 if(!base||!leaf||!to||!from||![base,base.otherStation,leaf.station,to].includes(from)||from.door!==to.door||
    document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||lab.open||$('destinations').open||
    (directory.open&&!menu)||!inRoom()||!closeToBench()||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    circuitInspect||opticalNearDraw||leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()||
    leaf.near||leaf.holding||leaf.image||cell.near||cell.holding||cell.image||
    ['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))||
    !forceReadSurface(renderer)||!lensRecordCanvasVisible()||!from.session||from.controls?.element.hidden!==false||
    !from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root)||
    !cell.mounted(from)||!cell.mounted(to)||!cell.healthy(from,to)||!worldVisible(cell.model.root))return false;
 return from===to||!!cell.plan(from,to,pos)?.length;
}
function cellFinderChoice(item){
 if(!cellFinderCatalog(item)||cellFinderPending||!cellFinderSeat(true))return null;
 const to=biologyCell.station;
 return {station:to,label:'植物细胞构建台',here:physicalRoom===to,cellMode:true,
   ariaLabel:'在当前生物馆原细胞装置操作植物细胞；也可另打开独立教具'};
}
function cellFinderQueue(){
 if(cellFinderPending||!cellFinderSeat())return false;
 const cell=biologyCell,r=physicalRoom,b=roomMap.get('biology'),s=forceReadSurface(renderer),seats=[b,b.otherStation,biologyLeaf.station,cell.station];
 cellFinderPending={cell,r,source:r.stage.root,model:cell.model.root,states:seats.filter(room=>room.session?.getState).map(room=>[room,room.session,room.session.getState()]),
   door:r.door,rects:r.door.rects,geometry:finderGeometryStamp(),position:{...pos},yaw,pitch,scene,renderer,camera,
   gl:s.gl,layout:s.layout,frame:s.frame,armed:false};
 return true;
}
function cellFinderValid(){
 const f=cellFinderPending,s=forceReadSurface(renderer);
 return !!f&&cellFinderSeat()&&f.cell===biologyCell&&f.r===physicalRoom&&document.activeElement===root&&
   f.source===physicalRoom.stage.root&&f.model===f.cell.model.root&&f.states.every(([room,session,state])=>room.session===session&&session.getState()===state)&&
   f.door===physicalRoom.door&&f.rects===physicalRoom.door.rects&&f.geometry===finderGeometryStamp()&&
   finderSamePoint(pos,f.position)&&yaw===f.yaw&&pitch===f.pitch&&f.scene===scene&&f.renderer===renderer&&f.camera===camera&&
   s?.gl===f.gl&&s.layout===f.layout;
}
function cellFinderFrame(){
 const f=cellFinderPending;if(!f)return;
 if(f.armed||!cellFinderValid()||forceReadSurface(renderer)?.frame!==f.frame){cellFinderCancel();return;}
 f.armed=true;
}
function cellFinderPrepare(eye,display,origin){
 const f=cellFinderPending;if(!f)return null;
 if(!f.armed||!cellFinderValid()||eye!==camera||display!==renderer||origin!==scene||forceReadSurface(display)?.frame!==f.frame){cellFinderCancel();return null;}
 eye.updateWorldMatrix(true,false);
 return {f,pose:[...eye.matrixWorld.elements,...eye.projectionMatrix.elements]};
}
function cellFinderVisible(source,eye,ownNavigationPanel=null){
 const T=window.THREE,box=new T.Box3().setFromObject(source),r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
 if(box.isEmpty()||!worldVisible(source))return false;
 const center=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3());
 const owned=o=>{for(let n=o;n;n=n.parent)if(n===source)return true;return false;};
 const opaque=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
   return o.isMesh&&worldVisible(o)&&!!m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;};
 const points=[[0,0,0],[-.24,0,0],[.24,0,0],[0,.24,0],[0,-.24,0],[0,0,.24],[0,0,-.24]].map(([dx,dy,dz])=>center.clone().add(new T.Vector3(dx*span.x,dy*span.y,dz*span.z)));
 // A slender leaf or inverted microscope part may occupy none of a broad
 // bounding volume's centre rays. Include actual visible mesh centres and
 // face-interior points, without accepting the bounds themselves.
 const meshes=[];
 source.traverseVisible(o=>{const geo=o.isMesh&&o.geometry,mat=[].concat(o.material??[]);
   if(!geo?.attributes?.position?.count||!mat.some(m=>m?.visible!==false&&m&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false))return;
   if(!geo.boundingBox)geo.computeBoundingBox();const b=geo.boundingBox;if(!b||b.isEmpty())return;
   const c=b.getCenter(new T.Vector3()),scale=b.getSize(new T.Vector3());
   const p=o.localToWorld(c.clone()).project(eye);
   if(![p.x,p.y,p.z].every(Number.isFinite)||Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=.985)return;
   meshes.push({o,c,scale,rank:p.x*p.x+p.y*p.y});
 });
 meshes.sort((a,b)=>a.rank-b.rank);
 for(const {o,c,scale} of meshes.slice(0,44))
   for(const [x,y,z] of [[0,0,0],[.26,0,0],[-.26,0,0],[0,.26,0],[0,-.26,0]])
     points.push(o.localToWorld(c.clone().add(new T.Vector3(x*scale.x,y*scale.y,z*scale.z))));
 for(const point of points){
   const q=point.clone().project(eye);
   if(![q.x,q.y,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.985)continue;
   const top=document.elementFromPoint?.(r.left+(q.x+1)*r.width/2,r.top+(1-q.y)*r.height/2);
   // This is an exact station-to-station walk, not a claim that a
   // pupil observed A/B. Only the current leaf's own native dock may sit
   // over a genuine submitted leaf source; a foreign overlay never owns it.
   if(top&&top!==root&&top!==canvas&&!(ownNavigationPanel&&ownNavigationPanel.contains(top)))continue;
   ray.setFromCamera({x:q.x,y:q.y},eye);
   const first=ray.intersectObject(source,true).find(opaque);if(!first)continue;
   ray.far=first.distance+.0001;
   const front=ray.intersectObject(scene,true).find(opaque);ray.far=Infinity;
   if(front&&owned(front.object))return true;
 }
 return false;
}
function cellFinderPresent(ticket,eye,display,origin,cellAccepted,leafAccepted){
 if(!ticket)return false;
 const f=ticket.f,s=forceReadSurface(display),stats=display?.info?.render;
 const ok=f===cellFinderPending&&cellFinderValid()&&eye===camera&&display===renderer&&origin===scene&&
   s?.frame===f.frame+1&&stats?.triangles>0&&[...eye.matrixWorld.elements,...eye.projectionMatrix.elements].every((n,i)=>n===ticket.pose[i])&&
   (f.r!==biologyLeaf?.station||leafAccepted===true)&&
   cellFinderVisible(f.source,eye,f.r===biologyLeaf?.station&&leafAccepted===true?f.r.controls.element:null)&&
   (f.r!==f.cell.station||cellAccepted===true);
 cellFinderCancel();
 if(!ok)return false;
 if(f.r===f.cell.station)return true;
 if(!switchGeo(f.cell.station,true))return false;
 const trip=f.r.earthTrip;
 if(trip?.to===f.cell.station)trip.cellFinder={cell:f.cell,renderer,scene,gl:f.gl,door:f.door,rects:f.rects,geometry:f.geometry};
 return true;
}
function dcSeriesFinderChoice(item){
 const api=physicsCircuit,r=api?.station,model=api?.root;
 if(item.id!=='circuit-workshop'||item.href!=='/circuits/index.html'||!r||!model||
    !circuitFinderSeat()||lab.open||!inRoom()||
    document.hasFocus?.()===false||drag||screenDrag||inspectionRoom||circuitInspect||circuitInspectPointer||
    transformerDisplay?.blocks||transformerDisplay?.finderPending||inductionHall?.blocks||inductionHall?.finderPending||
    leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()||!forceReadSurface(renderer)||
    r.stage?.root!==model||r.anchor?.parent!==model||scene?.getObjectById(model.id)!==model||!worldVisible(model))return null;
 const names=['Original series board coordinate scale','E1 | original component','S1 | original blade switch'];
 for(const name of names){
   const obj=model.getObjectByName(name);
   if(!obj||scene.getObjectById(obj.id)!==obj||!worldVisible(obj))return null;
   const point=obj.getWorldPosition(new window.THREE.Vector3()).project(camera);
   if(![point.x,point.y,point.z].every(Number.isFinite)||Math.abs(point.x)>=.98||Math.abs(point.y)>=.97||Math.abs(point.z)>=1)return null;
 }
 return {station:r,label:'馆内串联演示',here:true,dcSeriesMode:true,ariaLabel:'返回原串联台演示；完整串并联和自由接线请打开独立教具'};
}
function hallFinderChoice(item,cache,allowJourney=true){
 const heart=biologyCirculation;
 if(heart?.peer(physicalRoom)&&heart.canRoute(true)&&inRoom()&&closeToBench()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom){
   const target=finderTarget(item);
   if(target&&heart.peer(target.station)&&(heart.owns(physicalRoom)||heart.owns(target.station))){
     if(target.station===physicalRoom)return {station:physicalRoom,label:target.label,here:true};
     if(heart.connected(physicalRoom,target.station)&&planGeoSwitch(target.station,true,true))return {station:target.station,label:target.label};
   }
 }
 if(moonHall?.owns(physicalRoom)&&!moonHall.blocks()&&moonHall.canRoute()&&inRoom()&&closeToBench()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom){
   const target=finderTarget(item);
   if(target&&moonHall.peers(target.station)){
     if(target.station===physicalRoom)return {station:physicalRoom,label:'月相台',here:true};
     if(moonHall.connected(physicalRoom,target.station)&&planGeoSwitch(target.station,true,true))return {station:target.station,label:target.label};
   }
 }
 if(item.id==='double-slit'&&item.href==='/optical/double-slit-lab.html'&&
    finderSlitTarget({itemId:item.id,station:opticalHall?.room,base:roomMap.get('physics')})&&slitFinderScope(opticalHall?.room,null))
   return {station:opticalHall.room,label:'双缝干涉',here:true,slitMode:true,ariaLabel:'在当前物理馆原三棱镜实验台切换并操作双缝干涉'};
 const reliability=reliabilityFinderChoice(item);if(reliability)return reliability;
 const optical=opticalFinderChoice(item);if(optical)return optical;
 const cell=cellFinderChoice(item);if(cell)return cell;
 const left=leftPorcelainChoice(item);if(left)return left;
 const mass=massChoice(item);if(mass)return mass;
 if(item.id==='boiling-water'&&item.href==='/thermal/boiling-water-lab.html'){
   const offer=thermalArea?.finderOffer();if(offer)return {station:null,label:'室外热学台',here:true,thermalMode:offer,ariaLabel:'在眼前室外热学实验台近看实际水的沸腾模型数牌'};
 }
 if(item.id==='condensation-cup'&&item.href==='/primary/condensation-cup-lab.html'&&condensationHall?.finderAvailable())
   return {station:condensationHall.room,label:'杯壁凝结',here:true,condensationMode:true,ariaLabel:'在当前科学总馆原倒扣杯实验台切换杯壁凝结'};
 if(item.id==='crystal-sharing'&&item.href==='/exhibits/crystals.html'&&crystalArea?.finderAvailable())
   return {station:null,label:'晶胞岛',here:true,crystalMode:true,ariaLabel:'在眼前晶胞岛原场景近看并操作晶胞'};
 const sound=physicsSoundChoice(item);if(sound)return sound;
 const incline=physicsInclineChoice(item);if(incline)return incline;
 const pendulum=physicsPendulumChoice(item);if(pendulum)return pendulum;
 const leaf=leafFinderChoice(item);if(leaf)return leaf;
 const cart=physicsAccelerationChoice(item);if(cart)return cart;
 if(item.id==='cart-collision'&&item.href==='/motion/cart-collision-lab.html'){
   const target=finderTarget(item),from=physicalRoom,to=target?.station;
   if(to&&from?.door===to.door){
     if(!finderCollisionTarget(target)||!inRoom()||!closeToBench()||roomTransit||path.length||drag||screenDrag||inspectionRoom||document.hidden||physicsCollisionHall.blocksCanvas()||!stirCanvasContext(renderer))return null;
     if(from===to)return {station:to,label:'双车碰撞实验台',here:true};
     return planGeoSwitch(to,true,true)?{station:to,label:'双车碰撞实验台'}:null;
   }
 }
 const dc=dcSeriesFinderChoice(item);if(dc)return dc;
 if(item.id==='transformer-turns'&&item.href==='/electromagnetism/transformer-turns-lab.html'&&transformerDisplay?.finderAvailable())
   return {station:physicsCircuit.station,label:'变压器',here:true,transformerMode:true,ariaLabel:'在当前物理馆原电路实验台观察变压器'};
 if(item.id==='transformer-turns'&&item.href==='/electromagnetism/transformer-turns-lab.html'){
   const guide=finderTarget(item),from=physicalRoom;
   if(canStartTransformerGuide(guide,from,true)&&finderRouteCheck(pos,transformerGuideRoute(guide,from,pos),from.door.rects))
     return {station:guide.station,label:'原串联台',transformerGuide:guide};
 }
 if(item.id==='induction-direction'&&item.href==='/electromagnetism/induction-lab.html'&&inductionHall?.finderAvailable())
   return {station:physicsCircuit.station,label:'磁铁与线圈',here:true,inductionMode:true,ariaLabel:'在当前物理馆原电路实验台操作磁铁和线圈'};
 if(item.id==='induction-direction'&&item.href==='/electromagnetism/induction-lab.html'){
   const guide=finderTarget(item),from=physicalRoom;
   if(from===guide?.station)return null;
   if(canStartTransformerGuide(guide,from,true)&&finderRouteCheck(pos,transformerGuideRoute(guide,from,pos),from.door.rects))
     return {station:guide.station,label:'原串联台',transformerGuide:guide};
 }
 if(item.id==='buoyancy-measure'&&item.href==='/fluids/buoyancy-lab.html'&&physicsBuoyancy?.buoyancyFinderAvailable())
   return {station:physicsBuoyancy.station,label:'浮力',here:true,buoyancyMode:true,ariaLabel:'在当前物理馆同一实验台操作测力计探究浮力'};
 if(item.id==='buoyancy-measure'&&item.href==='/fluids/buoyancy-lab.html'&&physicsBuoyancy?.station&&
    planGeoSwitch(physicsBuoyancy.station,true,true,'buoyancy'))
   return {station:physicsBuoyancy.station,label:'浮力',pressurePeer:'buoyancy',ariaLabel:'沿馆内原路线前往同一实验台并在到达后使用测力计探究浮力'};
 if(item.id==='liquid-pressure'&&item.href==='/fluids/pressure-lab.html'&&physicsBuoyancy?.pressureFinderAvailable())
   return {station:physicsBuoyancy.station,label:'静水压强',here:true,pressureMode:true,ariaLabel:'在当前物理馆浮力实验台切换静水压强装置'};
 if(item.id==='liquid-pressure'&&item.href==='/fluids/pressure-lab.html'&&physicsBuoyancy?.station&&
    planGeoSwitch(physicsBuoyancy.station,true,true,true))
   return {station:physicsBuoyancy.station,label:'静水压强',pressurePeer:true,ariaLabel:'沿馆内原路线前往同一实验台并在到达后切换静水压强装置'};
 const localMath=mathLocalChoice(item);if(localMath)return localMath;
 const established=scienceFinderChoice(item)||chemistryGalvanicChoice(item)||chemistryMoleculeChoice(item)||chemistryWeakAcidChoice(item);
 if(established)return established;
 const target=finderTarget(item);
 if(!target)return null;
 if(target.outdoorCrystal||target.outdoorThermal){
   if(!allowJourney)return null;
   const journey=finderJourneyPlan(target,cache);
   return journey?{station:null,label:target.label,journey}:null;
 }
 const from=physicalRoom;
 if(target.massGuide&&from?.door===target.station.door){
   if(from===target.station||!finderMassGuideTarget(target)||roomTransit||path.length||drag||screenDrag||inspectionRoom||!inRoom()||!closeToBench()||
      from.controls?.element.hidden!==false||!from.session||!from.stage?.root||scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root))return null;
   return planGeoSwitch(target.station,true,true)?{station:target.station,label:target.label,massGuide:true}:null;
 }
 // Local porcelain actions still require their original seated guard.
 // A different physical seat may only guide toward that existing bench.
 if(target.porcelainGuide&&from?.door===target.station.door){
   if(from===target.station||!finderPorcelainTarget(target)||!weakAcidHall.canRoute(true))return null;
   return planGeoSwitch(target.station,true,true)?{station:target.station,label:target.label,porcelainGuide:target.porcelainGuide}:null;
 }
 // A local math mode must qualify through its dedicated native control.
 if((target.mathTool||item.id==='liquid-pressure'||item.id==='buoyancy-measure'||item.id==='double-slit'||item.id==='stir-dissolve'||item.id==='spring-force-read'||item.id==='heat-rail'||item.id==='pendulum-period'||item.id==='friction-observe'||item.id==='sound-wave'||cartFinderCatalog(item)||leafFinderCatalog(item)||cellFinderCatalog(item))&&from?.door===target.station.door)return null;
 if(!from||from.door!==target.station.door){
   if(!allowJourney)return null;
   const journey=finderJourneyPlan(target,cache);
   return journey?{station:target.station,label:target.label,journey}:null;
 }
 if(document.hidden||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    !inRoom()||!closeToBench()||!stirCanvasContext(renderer)||
    from.controls?.element.hidden!==false||!from.session||!from.stage?.root||
    scene?.getObjectById(from.stage.root.id)!==from.stage.root||!worldVisible(from.stage.root))return null;
 if(target.station===from)return {station:from,label:target.label,here:true};
 if(!finderInstalled(target.station))return null;
 return planGeoSwitch(target.station,true,true)?{station:target.station,label:target.label}:null;
}
function finderNativeButton(item,choice,standalone){
 const flower=item===flowerFinderItem;
 if(biologyCirculation?.matches(item))choice={...choice,nativeLabel:choice.here?'返回心脏台':'前往心脏台，到台操作',ariaLabel:'沿真实馆内路径到血液循环实体台，到达后主动近看观察'};
 if(moonHall?.matches(item))choice={...choice,nativeLabel:choice.here?'返回月相台':'前往月相台',ariaLabel:choice.here?'返回当前地理馆月相台，实际观察后再近读':'沿已核真实路线前往地理馆月相台，到台后选择观察月相'};
 if(item.id==='cart-collision'&&item.href==='/motion/cart-collision-lab.html')choice={...choice,nativeLabel:choice.here?'返回双车实验台':'前往双车实验台，到台操作',ariaLabel:'沿真实馆内路径到双车实体实验台，到达后主动近看操作'};
 if(choice.massGuide||choice.journey?.massGuide)choice={...choice,nativeLabel:'前往原分子木台，到台再选',ariaLabel:'沿原路线前往化学馆分子木台，到达后再选择质量守恒的本地操作'};
 const porcelainGuide=choice.porcelainGuide||choice.journey?.porcelainGuide;
 if(porcelainGuide)choice={...choice,nativeLabel:'走到原瓷台，到台再选',
   ariaLabel:'沿原路线前往化学馆弱酸瓷台，到达后再选择'+(porcelainGuide==='acetate'?'酸碱平衡':porcelainGuide==='rate'?'反应速率':'盐水配制')+'的本地操作'};
 const slitGuide=choice.journey&&item.id==='double-slit'&&item.href==='/optical/double-slit-lab.html';
 const crystalTrip=choice.journey?.outdoorCrystal&&item.id==='crystal-sharing'&&item.href==='/exhibits/crystals.html';
 const thermalTrip=choice.journey?.outdoorThermal&&item.id==='boiling-water'&&item.href==='/thermal/boiling-water-lab.html';
 const transformerGuide=item.id==='transformer-turns'&&item.href==='/electromagnetism/transformer-turns-lab.html'&&
   (choice.transformerGuide||choice.journey);
 const inductionGuide=item.id==='induction-direction'&&item.href==='/electromagnetism/induction-lab.html'&&
   (choice.transformerGuide||choice.journey);
 if(inductionGuide)choice={...choice,nativeLabel:'前往串联台，到台选电磁感应',ariaLabel:'前往原物理馆串联台，到达后再选择磁铁与线圈'};
 const go=element('button',flower?(choice.here?'返回花台':'前往花台'):choice.nativeLabel??(transformerGuide?'前往串联台，到台选变压器':thermalTrip?'走到室外热学台':crystalTrip?'前往晶胞岛':slitGuide?'前往物理馆，到台选双缝':choice.dcSeriesMode?'馆内串联演示':choice.cartModel?(choice.here?'馆内单车对照':'前往馆内对照'):(choice.crystalMode||choice.thermalMode)?'就地近看':choice.here?'馆内操作':choice.journey?'前往'+choice.journey.portal.label:'前往馆内'+choice.label));
 go.type='button';go.dataset.scienceFinder=item.id;
 if(choice.here&&scienceHereCatalog(item,choice.station))go.setAttribute('data-science-here','true');
 go.setAttribute('aria-label',flower?(choice.here?'返回当前实际芸薹花模型':'沿已核原步行路线前往生物馆芸薹花模型'):choice.ariaLabel??(transformerGuide?'前往原物理馆串联台，到达后再选择观察变压器':thermalTrip?'走到原室外热学台，实际到达后可近看水的沸腾模型':crystalTrip?'前往原室外晶胞岛，实际到达后近观模型':slitGuide?'前往物理馆原三棱镜台，到达后再选择双缝馆内操作':choice.journey&&item.id==='molecule-shape'?
   '前往化学馆观察 H₂O 与 CO₂（完整构型仍可打开独立教具）':choice.journey&&cartFinderCatalog(item)?
   '前往物理馆原单车对照实验台（完整实验可打开独立教具）':go.textContent+'：'+item.title));
 go.addEventListener('click',()=>requestScienceFinderWalk(item,go,standalone));
 return go;
}
let finderPreview=null;
function finderGeometryStamp(){
 const rects=items=>(items??[]).map(r=>[r.minX,r.maxX,r.minZ,r.maxZ]);
 const point=p=>p?[p.x,p.z]:null;
 const points=items=>(items??[]).map(point);
 const room=r=>r?[point(r.view),points(r.approach),points(r.depart),point(r.transfer),points(r.arrive)]:null;
 return JSON.stringify([campus?.bounds,rects(campus?.colliders),rects(physicalRoom?.door.rects),
   (campus?.portals??[]).map(p=>[p.id,p.label,p.x,p.z,p.normalX,p.normalZ,p.accessible,p.enabled,p.disabled]),
   [...roomMap.values()].map(r=>[r.door.releaseZ,rects(r.door.rects),room(r),room(r.otherStation)]),moonHall?.stamp()??null,biologyCirculation?.stamp()??null]);
}
function finderPreviewScope(){
 return {renderer,scene,campus,gl:stirCanvasContext(renderer),geometry:finderGeometryStamp(),from:physicalRoom,hull:physicalRoom?.door.rects,outer:campus?.colliders,bounds:campus?.bounds,
   pos:{...pos},width:innerWidth,height:innerHeight,hall,subject:$('subject').value,grade:$('grade').value,query:$('query').value};
}
function finderPreviewValid(job){
 const s=job.scope;
 return finderPreview===job&&job.active&&directory.open&&!lab.open&&!document.hidden&&
   renderer===s.renderer&&scene===s.scene&&campus===s.campus&&!!s.gl&&stirCanvasContext(renderer)===s.gl&&
   physicalRoom===s.from&&physicalRoom?.door.rects===s.hull&&campus?.colliders===s.outer&&campus?.bounds===s.bounds&&
   finderSamePoint(pos,s.pos)&&innerWidth===s.width&&innerHeight===s.height&&
   !roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&!seedActive()&&
   hall===s.hall&&$('subject').value===s.subject&&$('grade').value===s.grade&&$('query').value===s.query&&
   finderGeometryStamp()===s.geometry;
}
function retireFinderPreview(drop=true){
 const job=finderPreview;if(!job)return;
 job.active=false;job.ticket=null;
 if(job.raf!=null)cancelAnimationFrame(job.raf);
 if(job.timer!=null)clearTimeout(job.timer);
 job.raf=job.timer=null;job.work=null;job.index=0;job.cache=null;
 for(const row of job.rows){
   if(row.go){
     if(document.activeElement===row.go&&directory.open&&!lab.open&&row.btn.isConnected)
       row.btn.focus({preventScroll:true});
     row.go.remove();row.go=null;
   }
   if(row.nativeOnly)flowerFinderStatus(row);else row.slot.setAttribute('aria-hidden','true');
 }
 if(drop)finderPreview=null;
}
function finderPreviewStep(job,ticket){
 if(finderPreview!==job||job.ticket!==ticket)return;
 job.timer=null;
 if(!finderPreviewValid(job)){retireFinderPreview(false);return;}
 const row=job.rows[job.index];
 if(!row)return;
 if(!row.slot.isConnected||!$('entries').contains(row.slot)||!row.btn.isConnected){
   retireFinderPreview(false);return;
 }
 if(!job.work){
   const target=finderTarget(row.item),offer=finderJourneyEligible(target);
   const label=target?.outdoorCrystal||target?.outdoorThermal?target.label:offer?.label;
   if(!offer||label!==row.portalLabel){if(row.nativeOnly)flowerFinderStatus(row);job.index++;}
   else job.work=finderJourneyProof(target,job.cache);
 }
 if(job.work){
   const result=job.work.next();
   if(!finderPreviewValid(job)){retireFinderPreview(false);return;}
   if(result.done){
     const journey=result.value;
     if(journey&&finderJourneyEligible(journey)===(journey.outdoorCrystal||journey.outdoorThermal||journey.portal)&&row.slot.isConnected&&row.btn.isConnected){
       row.go=finderNativeButton(row.item,{station:journey.station,label:journey.label,journey},row.btn);
       row.slot.removeAttribute('aria-hidden');if(row.nativeOnly)row.slot.replaceChildren(row.go);else row.slot.append(row.go);
     }else if(row.nativeOnly)flowerFinderStatus(row);
     job.work=null;job.index++;
   }
 }
 if(job.index<job.rows.length)job.timer=setTimeout(()=>finderPreviewStep(job,ticket),0);
}
function beginFinderPreview(job){
 job.scope=finderPreviewScope();job.ticket={};job.active=true;job.cache=new Map();job.index=0;job.work=null;
 const ticket=job.ticket;
 // Render the independent choices before starting any expensive path proof.
 // Each timer advances one search or at most 48 original collision samples.
 job.raf=requestAnimationFrame(()=>{
   if(finderPreview!==job||job.ticket!==ticket)return;
   job.raf=null;
   if(!finderPreviewValid(job)){retireFinderPreview(false);return;}
   job.timer=setTimeout(()=>finderPreviewStep(job,ticket),0);
 });
}
function restartFinderPreview(){
 const job=finderPreview;if(!job)return;
 retireFinderPreview(false);
 if(directory.open&&!lab.open&&!document.hidden&&renderer)beginFinderPreview(job);
}
function scheduleFinderPreview(rows){
 if(!rows.length)return;
 const job={rows,active:false,raf:null,timer:null,ticket:null};finderPreview=job;beginFinderPreview(job);
}
function requestScienceFinderWalk(item,trigger,standalone){
 if(!directory.open||lab.open||!trigger.isConnected||!$('entries').contains(trigger))return;
 condensationHall?.cancelDirectoryResume();
 if(item===flowerFinderItem&&(trigger.hidden||trigger.disabled||trigger.dataset.scienceFinder!==item.id||
    !flowerFinderSearch(hall,Number($('grade').value),$('query').value)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))){
   const p=trigger.parentElement;if(p&&!trigger.hidden){trigger.remove();p.append(element('small','当前无法前往'));}
   standalone.focus({preventScroll:true});return;
 }
 // Re-check the exact mounted apparatus or collision route before closing.
 const choice=hallFinderChoice(item);
 if(choice?.transformerGuide){
   if(!startTransformerGuide(choice.transformerGuide,physicalRoom,true)){trigger.hidden=true;standalone.focus({preventScroll:true});return;}
   prevFocus=root;directory.close();root.focus({preventScroll:true});return;
 }
 if(!choice||(!choice.cellMode&&!choice.reliabilityMode&&!choice.here&&!(choice.journey?startFinderJourney(choice.journey):switchGeo(choice.station,true,true,choice.pressurePeer==='buoyancy'?'buoyancy':choice.pressurePeer===true,choice.leafPeer===true)))){
   if(item===flowerFinderItem){
     const p=trigger.parentElement;if(p){trigger.remove();p.append(element('small','当前无法前往'));}
   }else trigger.hidden=true;
   standalone.focus({preventScroll:true});return;
 }
 if(choice.massGuide&&!choice.here&&!choice.journey){
   const target=finderTarget(item),from=physicalRoom;
   if(!target||!path.length||from?.earthTrip?.to!==target.station){
     if(path.length)cancelTravel();trigger.hidden=true;standalone.focus({preventScroll:true});return;
   }
   Object.defineProperty(path,'finderJourney',{value:{journey:target,phase:'peer',goal:{...path.at(-1)}},configurable:true});
 }
 if((moonHall?.matches(item)||biologyCirculation?.matches(item))&&!choice.here&&!choice.journey){
   const target=finderTarget(item),from=physicalRoom;
   if(!target||!path.length||from?.earthTrip?.to!==target.station){
     if(path.length)cancelTravel();trigger.hidden=true;standalone.focus({preventScroll:true});return;
   }
   Object.defineProperty(path,'finderJourney',{value:{journey:target,phase:'peer',goal:{...path.at(-1)}},configurable:true});
 }
 if(item===flowerFinderItem&&!choice.here&&!choice.journey){
   // Retain the original local route array and its handoff/collision owner.
   // Only brand it for the same mounted-target check and peer-arrival proof.
   const target=flowerFinderTarget(item),from=physicalRoom;
   if(!target||!path.length||from?.earthTrip?.to!==target.station){
     if(path.length)cancelTravel();trigger.hidden=true;standalone.focus({preventScroll:true});return;
   }
   Object.defineProperty(path,'finderJourney',{value:{journey:target,phase:'peer',goal:{...path.at(-1)}},configurable:true});
 }
 if(choice.slitMode){
   if(!queueSlitFinder(choice.station)){trigger.hidden=true;standalone.focus({preventScroll:true});return;}
   prevFocus=root;directory.close();root.focus({preventScroll:true});return;
 }
 if(choice.opticalFinderMode){if(!requestOpticalFinder(item,trigger,standalone,choice.opticalFinderMode)){trigger.hidden=true;standalone.focus({preventScroll:true});}return;}
 if(choice.leftPorcelain){const r=leftPorcelain?.request(choice.leftPorcelain,Object.freeze({item,trigger,standalone}));if(!r?.ok){trigger.hidden=true;standalone.focus({preventScroll:true});}return;}
 prevFocus=root;directory.close();
 if(choice.mathTool&&!selectMathTool(choice.station,choice.mathTool)){openHall('math',root);return;}
 root.focus({preventScroll:true});
 if(choice.pressureMode&&!physicsBuoyancy?.requestPressureFinder())openHall('physics',root);
 if(choice.buoyancyMode&&!physicsBuoyancy?.requestBuoyancyFinder())openHall('physics',root);
 if(choice.transformerMode&&!transformerDisplay?.requestFinder())openHall('physics',root);
 if(choice.inductionMode&&!inductionHall?.requestFinder())openHall('physics',root);
 if(choice.massMode&&!massQueue())openHall('chemistry',root);
 if(choice.crystalMode&&!crystalArea?.requestFinder())openHall('chemistry',root);
 if(choice.condensationMode&&!condensationHall?.queueFinder())openHall('science',root);
 if(choice.thermalMode&&!thermalArea?.requestFinder(choice.thermalMode))openHall(hall,root);
 if(choice.reliabilityMode&&!reliabilityFinderQueue(choice.station))openHall('information',root);
 if(choice.cellMode&&!cellFinderQueue())openHall('biology',root);
}
let clearQueryOffer=null,queryComposing=false;
const finderOriginalActions=new WeakMap();
let currentLabOrigin=null;
function setClearQueryOffer(offer){
 clearQueryOffer=offer;
 const clear=$('clear-query');
 if(!clear)return false;
 if(!offer&&directory.open&&!lab.open&&document.activeElement===clear)$('query').focus({preventScroll:true});
 clear.hidden=!offer;
 return !!offer;
}
function flowerFinderStatus(row,message='当前无法前往'){
 row.slot.replaceChildren(element('small',message));row.slot.removeAttribute('aria-hidden');
}
function appendFlowerFinderRow(body,finderRows,target){
 const item=flowerFinderItem,tile=element('article'),left=element('div'),title=element('strong',item.title);
 tile.className='entry';tile.setAttribute('data-native-flower','true');title.tabIndex=-1;
 title.setAttribute('aria-label',item.title+'，'+item.boundary);title.title=item.boundary;
 left.append(title,element('small','初中生物 · 馆内观察（花瓣拆装）'));
 const actions=element('div');actions.className='science-finder-actions';
 const choice=target&&hallFinderChoice(item,null,false),preview=choice?null:finderJourneyEligible(target);
 if(choice)actions.append(finderNativeButton(item,choice,title));
 else{
  const slot=element('span');slot.className='science-finder-route-slot';
  const row={item,slot,btn:title,portalLabel:preview?.label,go:null,nativeOnly:true};
  flowerFinderStatus(row,preview?'核验馆内路线…':'当前无法前往');actions.append(slot);
  if(preview)finderRows.push(row);
 }
 tile.append(left,actions);body.append(tile);
}
function refreshMenu(){
 retireFinderPreview();
 if(!catalog||!index){setClearQueryOffer(null);$('count').textContent='目录暂未载入，请从原广场打开。';return;}
 const query=$('query').value,grade=$('grade').value;
 const args=[catalog,hall,Number(grade),query];
 const rows=index.findWithPlacements?index.findWithPlacements(...args):index.find(...args).map(item=>{
   // An older cached index does not prove which of multiple placements matched.
   const scoped=(item.placements?.length?item.placements:[item]).filter(p=>!hall||p.subject===hall);
   return {item,placement:scoped.length===1?scoped[0]:null};
 });
 const nativeFlower=!queryComposing&&flowerFinderSearch(hall,Number(grade),query);
 const nativeFlowerTarget=nativeFlower?flowerFinderTarget(flowerFinderItem,true):null;
 $('hall-title').textContent=hall?((catalog.subjects.find(s=>s.id===hall)?.label||'学科')+'馆'):'全部教具';
 const count=nativeFlower?(rows.length?rows.length+' 个独立教具 · ':'')+'1 个馆内条目':rows.length+' 个可操作教具';
 if($('count').textContent!==count)$('count').textContent=count;
 const body=document.createDocumentFragment(),finderRows=[];
 const canClear=setClearQueryOffer(!nativeFlower&&!queryComposing&&!rows.length&&query.trim()?{query,grade,hall}:null);
 if(!rows.length&&!nativeFlower){
   const text=canClear||queryComposing?'没有匹配的教具。':query.trim()?'没有匹配的教具。换个年级或清空搜索试试。':'没有匹配的教具。试试调整学科或年级。';
   const msg=element('p',text);msg.className='empty';body.append(msg);
 }
 for(const {item,placement} of rows){
   const tile=element('article');tile.className='entry';
   const left=element('div');left.append(element('strong',item.title));
   const meta=[placement?.gradeLabel||labels[placement?.stage],kinds[item.kind]].filter(Boolean).join(' · ');
   if(meta)left.append(element('small',meta));
   const target=finderTarget(item),choice=hallFinderChoice(item,null,false);
   const preview=choice?null:finderJourneyEligible(target);
   const explicitStandalone=!!choice||!!target||scienceHereCatalog(item)||leafFinderCatalog(item)||item.id==='acid-base-titration'||item.id==='galvanic-cell'||item.id==='double-slit'&&item.href==='/optical/double-slit-lab.html'||item.id==='pendulum-period'&&item.href==='/motion/pendulum-period-lab.html'||item.id==='circuit-workshop'&&item.href==='/circuits/index.html';
   const cartIndependent=cartFinderCatalog(item);
   const btn=element('button',cartIndependent||explicitStandalone?'打开独立教具':'进入');
   btn.type='button';btn.setAttribute('aria-label',(cartIndependent||explicitStandalone?'打开独立教具：':'进入')+item.title);
   if(typeof item.id==='string'&&item.id&&typeof item.href==='string'&&item.href)
    finderOriginalActions.set(btn,{id:item.id,href:item.href,placement,label:btn.getAttribute('aria-label')});
   btn.addEventListener('click',()=>openLab(item,btn));
   if(choice||preview){
     const actions=element('div');actions.className='science-finder-actions';
     btn.className='science-finder-standalone';
     if(choice)actions.append(finderNativeButton(item,choice,btn));
     else{
       const previewLabel=target?.outdoorCrystal||target?.outdoorThermal?target.label:preview.label,slot=element('span'),ghost=element('span',(target?.outdoorThermal?'走到':'前往')+previewLabel);
       slot.className='science-finder-route-slot';ghost.className='science-finder-route-ghost';
       slot.setAttribute('aria-hidden','true');ghost.setAttribute('aria-hidden','true');slot.append(ghost);actions.append(slot);
       finderRows.push({item,slot,btn,portalLabel:previewLabel,go:null});
     }
     actions.append(btn);tile.append(left,actions);
   }else tile.append(left,btn);
   body.append(tile);
 }
 if(nativeFlower)appendFlowerFinderRow(body,finderRows,nativeFlowerTarget);
 $('entries').replaceChildren(body);scheduleFinderPreview(finderRows);
}
function openHall(id,trigger){
 cupHeightCancel();retireHeatEnds();stopMicroscopeSample();
 if(biologyCirculation?.blocks()){biologyCirculation.depart();return;}
 if(physicsCollisionHall?.blocksCanvas()){physicsCollisionHall.leave();return;}
 if(moonHall?.active())moonHall.depart();
 if(microscopeNear?.owns(physicalRoom))microscopeNear.park('directory');
 if(microscopeInspection?.blocks())microscopeInspection.park('directory');
 if(circuitCompare?.active){circuitCompare.close("返回原台",true);return;}
 retireSlitFinder();opticalFinderPending=null;
 reliabilityFinderCancel();
 cellFinderCancel();
 if(leftPorcelainInputOwned()){leftPorcelainStop('open-directory');return;}
 if(massBlocked()){massStop('open-directory');return;}
 if(crystalArea?.claimed()){crystalArea.back();return;}
 if(thermalArea?.claimed()){thermalArea.back();return;}
 if(directory.open||lab.open)return;
 captureOpticalFinder();
 if(physicalRoom?.stationId==='physics-lens')retireLensRecord(physicalRoom);
 condensationHall?.openDirectory();inductionHall?.deactivate();
 if(slitOwns(physicalRoom)){opticalRetireHost();opticalHall.slit.end({restoreControls:true});opticalPrismReceipt=null;}
 // An explicitly opened finder on the way consumes the pending entry menu.
 // Its retained ordinary walking route can resume without a second modal.
 if(path.entryFinderHall)delete path.entryFinderHall;
 if(path.finderJourney)cancelTravel();
 // The modal itself pauses simulation, including this ordinary room entry.
 stopRoute(true,{pauseEntry:true});prevFocus=trigger?.isConnected?trigger:root;
 if(hall!==(id||'')){$('grade').value='0';$('query').value='';}
 hall=id||'';$('subject').value=hall;refreshMenu();directory.showModal();$('close-directory').focus({preventScroll:true});
}
const cleanPath=path=>path.replace(/\/+$/,'').replace(/\/index(?:\.html)?$/,'').replace(/\.html$/,'')||'/';
function sameLab(a,b){return a.origin===b.origin&&cleanPath(a.pathname)===cleanPath(b.pathname)&&a.search===b.search;}
function openLab(item,trigger){
 condensationHall?.cancelDirectoryResume();
 cancelOpticalFinder();retireSlitFinder();
 if(leftPorcelainInputOwned()){leftPorcelainStop('independent-lesson');return;}
 const href=index?.urlFor(item);if(!href)return;
 retireFinderPreview(false);
 cancelStir('independent-lesson');
 currentLab=trigger;currentLabOrigin=finderOriginalActions.get(trigger)??null;
 $('lab-title').textContent=item.title;$('open-original').href=href;
 const expected=new URL(href,location.origin);
 let reuse=frame?.dataset.lab===item.id;
 if(reuse){
   try{const actual=new URL(frame.contentWindow.location.href);reuse=actual.href==='about:blank'||sameLab(actual,expected);}
   catch(_){reuse=false;}
 }
 if(!reuse){
   const fresh=element('iframe');fresh.title=item.title;fresh.src=href;fresh.allow='fullscreen';fresh.dataset.lab=item.id;fresh.referrerPolicy='same-origin';
   fresh.addEventListener('load',()=>{
     if(frame!==fresh)return;
     let doc;try{doc=fresh.contentDocument;}catch(_){return;}if(!doc)return;
     if(fresh.dataset.lab==='earth-rotation')doc.addEventListener('keydown',event=>{
       // Leave fullscreen, native selection and claimed/composing keys to the lesson first.
       if(event.key!=='Escape'||event.defaultPrevented||event.repeat||event.isComposing||event.keyCode===229||
          event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
          doc.fullscreenElement||document.fullscreenElement||event.target?.closest?.('select')||
          document.activeElement!==fresh||finderEarthDocument(fresh)!==doc)return;
       event.preventDefault();
       returnToFinder();
     });
     doc.addEventListener('click',event=>{
       if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
       const link=event.target?.closest?.('a[href]');
       if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
       let target,here;try{target=new URL(link.href);here=new URL(doc.URL);}catch(_){return;}
       if(!['http:','https:'].includes(target.protocol)||sameLab(target,here))return;
       const next=target.origin===location.origin&&(catalog?.items||[]).find(it=>{
          const route=index.urlFor(it);return route&&sameLab(target,new URL(route,location.origin));
       });
       if(next){event.preventDefault();openLab(next,currentLab);}
       else{link.target='_blank';link.rel='noopener noreferrer';}
     });
   });
   frame=fresh;$('frame').replaceChildren(frame);
 }
 if(!lab.open)lab.showModal();$('back-lab').focus({preventScroll:true});
}
function cancelDirectoryBrowse(){
 const resume=condensationHall?.markDirectoryCancel();directory.close();
 if(resume&&!directory.open)condensationHall?.closeDirectoryCancel();
}
$('close-directory').onclick=cancelDirectoryBrowse;
// Only an actual cancel may resume the experiment. Native actions and
// independent lessons revoke this ticket, even when their selection fails.
directory.addEventListener('cancel',e=>{if(!e.defaultPrevented&&directory.open&&!lab.open&&condensationHall?.markDirectoryCancel()){
 e.preventDefault();directory.close();if(!directory.open)condensationHall.closeDirectoryCancel();
}});
directory.addEventListener('close',()=>{if(directory.open)return;condensationHall?.directoryDismissed();opticalFinderMenu=null;retireFinderPreview();queryComposing=false;setClearQueryOffer(null);if(!lab.open)(prevFocus?.isConnected&&!prevFocus.hidden?prevFocus:root).focus({preventScroll:true});});
function finderEarthDocument(candidate){
 if(!lab.open||candidate!==frame||candidate?.dataset.lab!=='earth-rotation')return null;
 try{
   const actual=new URL(candidate.contentWindow.location.href),earth=new URL('/geography/earth-rotation-lab.html',location.origin);
   return sameLab(actual,earth)?candidate.contentDocument:null;
 }catch(_){return null;}
}
function suspendFinderEarth(){finderEarthDocument(frame)?.dispatchEvent(new Event('science-walk-earth-hide'));}
function returnToFinder(){suspendFinderEarth();lab.close();}
$('back-lab').onclick=returnToFinder;
lab.addEventListener('cancel',e=>{if(!e.defaultPrevented)suspendFinderEarth();});
function finderLabReturnFocus(){
 const origin=currentLabOrigin,host=$('entries');
 if(!origin)return null;
 const equivalent=btn=>{
   if(!btn?.isConnected||btn.hidden||btn.disabled||!host.contains(btn)||btn.closest('[hidden]'))return false;
   const action=finderOriginalActions.get(btn);
   return action?.id===origin.id&&action.href===origin.href&&action.placement===origin.placement&&action.label===origin.label;
 };
 if(equivalent(currentLab))return currentLab;
 // A late native edit can replace the row while its original iframe is open.
 // Re-anchor only to the unique same lesson, placement and independent action.
 let match=null;
 for(const btn of host.querySelectorAll('button'))if(equivalent(btn)){
   if(match)return null;
   match=btn;
 }
 return match;
}
lab.addEventListener('close',()=>{
 if(lab.open)return;
 try{if(frame?.contentWindow.location.pathname.indexOf('/acoustics/sound-wave-lab')===0){const b=frame.contentDocument.getElementById('sw-stop');if(b&&!b.disabled)b.click();}}catch(_){}
 if(directory.open){(finderLabReturnFocus()??$('close-directory')).focus({preventScroll:true});restartFinderPreview();}
});
$('grade').replaceChildren(...years.map((v,i)=>new Option(v,String(i))));
$('subject').replaceChildren(new Option('全部学科',''),...(catalog?.subjects||[]).filter(s=>s.interactiveCount>0).map(s=>new Option(s.label,s.id)));
$('subject').onchange=e=>{hall=e.target.value;refreshMenu();};$('grade').onchange=refreshMenu;
const queryInput=$('query');
// Searching a native IME draft is unchanged, but it must not offer a second
// control that could wipe the field before the outstanding commit is applied.
queryInput.addEventListener('compositionstart',()=>{
 if(!directory.open||lab.open)return;
 queryComposing=true;setClearQueryOffer(null);
});
queryInput.addEventListener('compositionend',()=>{
 queryComposing=false;
 if(directory.open&&!lab.open)refreshMenu();
});
queryInput.oninput=e=>{
 if(e?.isComposing&&directory.open&&!lab.open)queryComposing=true;
 refreshMenu();
};
const clearQuery=$('clear-query');
if(clearQuery)clearQuery.onclick=()=>{
 const q=$('query'),offer=clearQueryOffer;
 if(!directory.open||lab.open||queryComposing||clearQuery.hidden||!clearQuery.isConnected||!directory.contains(clearQuery)||!offer||
    offer.query!==q.value||offer.grade!==$('grade').value||offer.hall!==hall||offer.hall!==$('subject').value)return;
 q.value='';q.focus({preventScroll:true});refreshMenu();
};
// Complete the teacher's explicit topbar intent only after the heart's own
// ordinary-scene handback, without routing through the close-up or its receipt.
function circulationTopbarAfterReturn(event,kind){
 const owner=biologyCirculation,trigger=event.currentTarget,button=kind==='finder'?'open-directory':kind==='reset'?'reset':null;
 if(!button||trigger!==$(button)||!trigger.isConnected||trigger.hidden||trigger.disabled||
    !owner?.active()||!owner.runtime.current()||!owner.healthy()||physicalRoom!==owner.station||!closeToBench()||
    busy()||$('destinations').open||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false)return false;
 const display=renderer,world=scene,eye=camera,room=physicalRoom,seat={...pos},az=yaw,el=pitch,selection=hall,
   surface=sensorSurface(display),previous=owner.runtime.snapshot.state;
 if(!surface)return false;
 if(!owner.depart())return true;
 let cancelled=false;
 const cancel=e=>{if(e!==event)cancelled=true;};
 const inputs=['pointerdown','keydown','click','wheel','input','change','visibilitychange'];
 for(const type of inputs)document.addEventListener(type,cancel,true);
 const destinations=$('destinations');destinations.addEventListener('toggle',cancel);
 for(const type of ['blur','pagehide','resize'])addEventListener(type,cancel);
 requestAnimationFrame(()=>{
   for(const type of inputs)document.removeEventListener(type,cancel,true);
   destinations.removeEventListener('toggle',cancel);
   for(const type of ['blur','pagehide','resize'])removeEventListener(type,cancel);
   const actual=sensorSurface(display);
   if(cancelled||owner!==biologyCirculation||owner.active()||owner.blocks()||!owner.healthy()||!owner.runtime.current()||
      display!==renderer||world!==scene||eye!==camera||!actual||actual.gl!==surface.gl||actual.layout!==surface.layout||actual.frame!==surface.frame+1||
      physicalRoom!==room||room!==owner.station||!closeToBench()||pos.x!==seat.x||pos.z!==seat.z||yaw!==az||pitch!==el||
      hall!==selection||busy()||destinations.open||roomTransit||path.length||drag||screenDrag||inspectionRoom||
      document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||document.activeElement!==root||
      trigger!==$(button)||!trigger.isConnected||trigger.hidden||trigger.disabled)return;
   const next=owner.runtime.snapshot.state;
   if(next.q!==previous.q||next.start!==previous.start||next.draft!==previous.draft||next.play.progress!==previous.play.progress||next.play.running)return;
   if(kind==='finder')openHall(selection,trigger);
   else{reset();root.focus({preventScroll:true});}
 });
 return true;
}
// The general finder resumes its current scope, unlike an explicit hall entry.
$('open-directory').onclick=e=>{
 if(circulationTopbarAfterReturn(e,'finder'))return;
 if(massTopbarAfterReturn(e,'finder'))return;
 const trigger=e.currentTarget,owner=physicsCollisionHall;
 // A teacher explicitly asking for the next lesson while the real
 // collision close-up is on-screen should not have to repeat the click.
 // Retain its existing fresh ordinary handback, never open through it.
 if(!owner?.near||!owner.image||physicalRoom!==owner.station||busy()||
    $('destinations').open||roomTransit||path.length||drag||screenDrag||inspectionRoom||
    document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false){openHall(hall,trigger);return;}
 const selection=hall,display=renderer,world=scene,eye=camera,frame=display?.info?.render?.frame;
 if(!Number.isFinite(frame)){openHall(selection,trigger);return;}
 if(!owner.leave())return;
 const room=physicalRoom,seat={...pos},az=yaw,el=pitch;
 let cancelled=false;
 const cancel=event=>{if(event!==e)cancelled=true;};
 const inputs=['pointerdown','keydown','click','visibilitychange'];
 for(const type of inputs)document.addEventListener(type,cancel,true);
 const destinations=$('destinations');destinations.addEventListener('toggle',cancel);
 addEventListener('blur',cancel);addEventListener('pagehide',cancel);
 requestAnimationFrame(()=>{
   for(const type of inputs)document.removeEventListener(type,cancel,true);
   destinations.removeEventListener('toggle',cancel);
   removeEventListener('blur',cancel);removeEventListener('pagehide',cancel);
   if(cancelled||owner!==physicsCollisionHall||owner.blocksCanvas()||
      display!==renderer||world!==scene||eye!==camera||display.info?.render?.frame!==frame+1||
      physicalRoom!==room||room!==owner.station||pos.x!==seat.x||pos.z!==seat.z||yaw!==az||pitch!==el||
      hall!==selection||busy()||$('destinations').open||roomTransit||path.length||drag||screenDrag||inspectionRoom||
      document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false||document.activeElement!==root||
      trigger!==$('open-directory')||!trigger.isConnected||trigger.hidden||trigger.disabled)return;
   openHall(selection,trigger);
 });
};
$('destinations').addEventListener('focusout',e=>{
 const menu=e.currentTarget;
 // A null target can precede a real pointer click, not a Tab exit.
 if(menu.open&&e.relatedTarget&&!menu.contains(e.relatedTarget))menu.open=false;
});
$('destinations').addEventListener('toggle',()=>{if($('destinations').open){stopMicroscopeSample();if(biologyCirculation?.blocks()){biologyCirculation.depart();$('destinations').open=false;return;}if(physicsCollisionHall?.blocksCanvas()){physicsCollisionHall.leave();$('destinations').open=false;return;}if(microscopeNear?.owns(physicalRoom))microscopeNear.park('destinations');microscopeInspection?.park('destinations');if(circuitCompare?.active){circuitCompare.close('返回原台');$('destinations').open=false;return;}retireSlitFinder();cancelOpticalFinder();if(physicalRoom?.stationId==='physics-lens')retireLensRecord(physicalRoom);if(leftPorcelainInputOwned()){leftPorcelainStop('destinations');$('destinations').open=false;return;}if(massBlocked())massStop('destinations');cancelStir('destinations');inductionHall?.deactivate();if(crystalArea?.claimed()){$('destinations').open=false;crystalArea.back();}}});
$('enter-hall').onclick=e=>{if(jointLookActionClick(e.currentTarget))return;if(microscopeNear?.blocksCanvas(physicalRoom)){microscopeNear.park('interact');return;}if(!path.length&&!seedActive()&&!stirViewActive()&&!heatInspection()?.active()&&!forceInspection()?.active()&&!inspectionRoom?.titrationReading&&!titrationImageOnCanvas&&!(physicalRoom?.labName==='过滤'&&(inspectionRoom?.filterLooking||opticalBenchImageOnCanvas))&&!digestiveBolusHeld())interact(e.currentTarget);};
$('stop-travel').onclick=()=>{if(mathRadiusVisit?.active()){mathRadiusVisit.close();return;}if(crystalArea?.claimed()){crystalArea.back();root.focus({preventScroll:true});return;}if(thermalArea?.claimed()){thermalArea.back();root.focus({preventScroll:true});return;}if(cancelTravel())root.focus({preventScroll:true});};
function reset(){
 mathRadiusVisit?.close(false);
 if(biologyCirculation?.blocks()){biologyCirculation.depart();return;}
 if(physicsCollisionHall?.blocksCanvas()){physicsCollisionHall.leave();return;}
 reliabilityFinderCancel();
 cancelCellFinderTrip();
 if(leftPorcelainInputOwned()){leftPorcelainStop('reset');return;}
 if(massBlocked()){massStop('reset');if(massHandback||massPhysicalSlots?.blocked())return;}
 if(crystalArea?.claimed()){crystalArea.back();return;}
 if(thermalArea?.claimed()){thermalArea.back();return;}
 if(!campus)return;
 opticalLocalTrip=opticalLocalReturn=null;invalidateOpticalHall();
 deactivateRoom(true);
 pos={x:campus.start.x,z:campus.start.z};let look=campus.look;
 yaw=Math.atan2(pos.x-look.x,pos.z-look.z);pitch=-.025;keys.clear();path=[];destination=null;if(routeMark)routeMark.visible=false;near=null;
 $('place').textContent='科学广场 · 南入口';
}
$('reset').onclick=e=>{if(circulationTopbarAfterReturn(e,'reset')||massTopbarAfterReturn(e,'reset'))return;reset();root.focus({preventScroll:true});};
const motion=window.ScienceWalkMotion, greenhouseArrivalFov=86;
const actionKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','home']);
// A deliberate destination-menu choice may leave an ordinary base bench
// through its real doorway, then walk only as far as the other hall's door.
// The finder retains its independent experiment-entry authority.
function hallDoorTripScope(t){
 const p=t.portal;
 return !!(renderer&&scene&&campus&&t.renderer===renderer&&t.scene===scene&&t.campus===campus&&t.outer===campus.colliders&&t.bounds===campus.bounds&&
  t.gl&&t.gl===stirCanvasContext(renderer)&&campus.portals.includes(p)&&p.accessible!==false&&p.enabled!==false&&p.disabled!==true&&
  !document.hidden&&document.hasFocus?.()!==false&&document.activeElement===root&&!busy()&&!$('destinations').open&&!drag&&!screenDrag&&!inspectionRoom&&
  !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&
  !biologyCirculation?.blocks()&&!moonHall?.blocks()&&!physicsCollisionHall?.blocksCanvas()&&!circuitCompare?.active&&
  !microscopeNear?.blocksCanvas(physicalRoom)&&!microscopeInspection?.blocks()&&!leftPorcelainInputOwned()&&!massBlocked()&&
  !crystalArea?.claimed()&&!thermalArea?.claimed()&&!seedActive()&&!stirViewActive()&&!opticalOwns(physicalRoom)&&!slitOwns(physicalRoom)&&
  !condensationHall?.pendingInput()&&!physicsSoundHall?.blocksCanvas()&&!physicsInclineHall?.blocksCanvas()&&
  !physicsPendulumHall?.blocksCanvas()&&!physicsAccelerationHall?.blocksCanvas()&&!transformerDisplay?.blocks&&!inductionHall?.blocks&&
  !physicsBuoyancy?.near&&!physicsBuoyancy?.holding&&!physicsBuoyancy?.image&&!biologyLeaf?.near&&!biologyLeaf?.holding&&!biologyLeaf?.image&&
  !biologyCell?.near&&!biologyCell?.holding&&!biologyCell?.image&&!circuitInspect&&!opticalNearDraw&&!slitOnCanvas&&
  !opticalBenchImageOnCanvas&&!titrationImageOnCanvas&&!fractionOnCanvas&&!circleOnCanvas&&!cubeNearOnCanvas&&!galvanicNearOnCanvas&&
  !moleculeNearOnCanvas&&!cupPaperOnCanvas&&!filterImageOnCanvas&&!dayImageOnCanvas&&!seedSpatialImageOnCanvas&&
  (t.phase==='exit'?physicalRoom===t.room&&roomMap.get(t.fromId)===t.room&&t.room.door===t.door&&t.door.rects===t.hull&&!t.room.earthTrip:!physicalRoom));
}
function setHallDoorLeg(route,t,phase){
 if(!route.length)return false;
 const end=route.at(-1);path=route.slice();
 Object.defineProperty(path,'hallDoorTrip',{value:{...t,phase,goal:{...end}},configurable:true});
 roomTransit=phase==='exit';destination=phase==='outside'?t.portal:null;
 routeMark.position.x=end.x;routeMark.position.z=end.z;routeMark.visible=true;return true;
}
function beginHallDoorTrip(portal){
 const room=physicalRoom,from=[...roomMap].find(([,r])=>r===room);
 if(!from||portal.id===from[0]||roomTransit||path.length||!inRoom()||!closeToBench()||!finderInstalled(room))return false;
 const t={phase:'exit',room,door:room.door,hull:room.door.rects,fromId:from[0],portal,renderer,scene,campus,gl:stirCanvasContext(renderer),outer:campus.colliders,bounds:campus.bounds};
 if(!hallDoorTripScope(t))return false;
 const goal=t.door.toWorld(0,(t.door.releaseZ||5)+.9),exit=window.ScienceWalkRoutes.route(pos,goal,t.hull,t.bounds);
 const end=exit.length&&finderRouteCheck(pos,exit,t.hull);
 if(!end||!finderClearOfRoom(room,end)||!finderExteriorPlan({portal},end)?.route.length)return false;
 // A new proved destination supersedes a queued experiment arrival, even
 // if the teacher immediately stops walking before that old callback runs.
 mathFinderArrival=cellPlazaArrival=reliabilityPlazaArrival=condensationPlazaArrival=null;
 deactivateRoom(false);stopRoute();
 if(!hallDoorTripScope(t)||!finderRouteCheck(pos,exit,t.hull))return false;
 return setHallDoorLeg(exit,t,'exit');
}
function finishHallDoorTrip(t){
 roomTransit=false;destination=null;
 if(!hallDoorTripScope(t)||!finderSamePoint(pos,t.goal))return false;
 if(t.phase==='exit'){
   if(!finderClearOfRoom(t.room,pos))return false;
   deactivateRoom(true);
   const outside={...t,phase:'outside'};
   if(!hallDoorTripScope(outside))return false;
   const next=finderExteriorPlan({portal:t.portal},pos);
   return !!next&&setHallDoorLeg(next.route,outside,'outside');
 }
 if(motion.portalAt(pos,campus.portals,2.05)!==t.portal)return false;
 destination=t.portal;yaw=Math.atan2(pos.x-destination.doorX,pos.z-destination.doorZ);pitch=destination.id==='biology'?.24:0;
 return true;
}
function cancelHallDoorTrip(){if(path.hallDoorTrip)cancelTravel();}
for(const type of ['pointerdown','keydown','wheel','blur','pagehide'])addEventListener(type,cancelHallDoorTrip,true);
function plan(goal,portal=null,explicitDestination=false){
 if(biologyCirculation?.blocks()){biologyCirculation.depart();return;}
 if(physicsCollisionHall?.blocksCanvas()){physicsCollisionHall.leave();return;}
 if(microscopeNear?.blocksCanvas(physicalRoom)){microscopeNear.park('travel');return;}
 if(microscopeInspection?.blocks()){microscopeInspection.park('travel');return;}
 if(leftPorcelainInputOwned()){leftPorcelainStop('plan');return;}
 if(massBlocked()){massStop('plan');return;}
 if(crystalArea?.claimed()){crystalArea.back();return;}
 if(thermalArea?.claimed()){thermalArea.back();return;}
 if(slitOwns(physicalRoom)){opticalRetireHost();opticalHall.slit.end({restoreControls:true});opticalPrismReceipt=null;}
 if(path.finderJourney||path.hallDoorTrip)cancelTravel();
 cancelSeedView();endBenchInspection();cancelHeatInspection();cancelForceInspection();
 if(screenDrag)return;
 if(!renderer||!campus||!window.ScienceWalkRoutes)return;
 if(physicalRoom&&physicalRoom.door.toLocal(pos).z<=(physicalRoom.door.releaseZ||4.05)){
   // Don't reinstate the solid exterior routing footprint while the camera
   // capsule still touches the physical door or lies behind its facade.
   if(portal){if(explicitDestination&&beginHallDoorTrip(portal))return;physicalRoom.exitGuidance=true;}
   else if(goal&&Math.hypot(goal.x-pos.x,goal.z-pos.z)<5){
     cancelStir('floor-route');
     roomTransit=false;path=[{x:goal.x,z:goal.z}];destination=null;
   }
   return;
 }
 if(physicalRoom){deactivateRoom(true);stopRoute();}
 destination=portal;
 // A conservatory has a taller curved crown. Stop just inside the original entry radius
 // at a usable viewing distance rather than walking up against its glazing.
 const arrival=portal?.id==='biology'?{x:portal.x+portal.normalX*1.62,z:portal.z+portal.normalZ*1.62}:goal;
 path=window.ScienceWalkRoutes.route(pos,arrival,campus.colliders,campus.bounds);
 if(path.length){const end=path[path.length-1];routeMark.position.x=end.x;routeMark.position.z=end.z;routeMark.visible=true;}
 else{routeMark.visible=false;if(roomMap.has(portal?.id)&&Math.hypot(goal.x-pos.x,goal.z-pos.z)<2.05)steerRoom(roomMap.get(portal.id));else if(portal&&Math.hypot(goal.x-pos.x,goal.z-pos.z)<2.05)openHall(portal.id,root);}
}
function busy(){return directory.open||lab.open;}
addEventListener('keydown',e=>{
 // Native top dialog owns Escape, including during deferred scene handback.
 // Do not let a parked experiment's retained image suppress its cancel.
 if(e.key==='Escape'){
  const modal=lab.open?lab:directory.open?directory:null;
  if(modal&&e.target?.ownerDocument===document&&modal.contains(e.target)&&modal.contains(document.activeElement))return;
 }
 if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!busy()&&physicalRoom?.controls?.swapIntent?.()){
   retireCubeSwap(physicalRoom);e.preventDefault();return;
 }
 if(e.key==='Escape'&&!e.defaultPrevented&&!busy()&&physicalRoom?.controls?.placeSelection?.()){
   cancelEarthPlace(physicalRoom,true);e.preventDefault();return;
 }
 if(physicsCollisionHall?.blocksCanvas()){
   if(e.key==='Escape'){physicsCollisionHall.leave();e.preventDefault();return;}
   if(physicsCollisionHall.runtime.panel.contains(e.target)&&e.target?.matches('input,button,select,textarea,summary,a'))return;
   if(actionKeys.has(e.key.toLowerCase())||e.key===' ')e.preventDefault();return;
 }
 if(!busy()&&biologyCirculation?.key(e,e.key.toLowerCase()))return;
 if(!busy()&&moonHall?.key(e,e.key.toLowerCase()))return;
 if(circuitCompare?.key(e))return;
 retireSlitFinder();
 if(!e.defaultPrevented&&!e.isComposing)crystalArea?.cancelFinder();
 let k=e.key.toLowerCase();
 if(mathRadiusVisit?.key(e,k))return;
 if(microscopeInspection?.key(e,k))return;
 if(microscopeNear?.key(e,k))return;
 if(leftPorcelainInputOwned()){
  if(e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey)return;
  if(leftPorcelainUI()?.key(e,k))return;
  if(k==='escape'){e.preventDefault();leftPorcelainStop('escape');return;}
  if(leftPorcelainOwns(e.target)&&e.target?.matches('input,button,select,textarea,a'))return;
  if(actionKeys.has(k)||k===' '){e.preventDefault();if(leftPorcelain.snapshot().phase==='pending')leftPorcelainStop('pending-key');}
  return;
 }
 if(massBlocked()){
  const panel=massAdapter?.visit.element;
  if(k==='escape'){e.preventDefault();massStop('escape');return;}
  if(massTicket&&panel?.contains(e.target)&&e.target?.matches('input,button,select,textarea,a'))return;
  if(actionKeys.has(k)||k===' '){e.preventDefault();if(massPending)massCancelPending();}
  return;
 }
 if(crystalArea?.claimed()){if(crystalArea.allowControlKey(e))return;if(k==='escape'){e.preventDefault();crystalArea.back();return;}if(k===' '&&e.target===$('stop-travel')&&!e.target.disabled&&!e.target.hidden&&e.target.getClientRects().length)return;if(actionKeys.has(k)||k===' '){crystalArea.interrupt();e.preventDefault();}return;}
 if(reliabilityFinderPending&&(!e.isComposing&&(actionKeys.has(k)||k==='escape'||k===' ')))reliabilityFinderCancel();
 if(cellFinderPending&&(!e.isComposing&&(actionKeys.has(k)||k==='escape'||k===' ')))cellFinderCancel();
 if(weakAcidHall?.key(e,k))return;
 if(reliabilityHall?.key(e,k))return;
 if(k==='escape'&&reliabilityHall?.cancelPointer()){e.preventDefault();return;}
 if(reliabilityHall?.panel?.contains(e.target)&&e.target?.matches('input,select,button,summary,a'))return;
 if(thermalArea?.claimed()){if(thermalArea.keyboard?.(e)){e.preventDefault();return;}if(k==='escape'){e.preventDefault();thermalArea.back();return;}
  // Native teaching buttons own Space when truly visible and enabled; no walk input escapes.
  if(k===' '&&e.target?.tagName==='BUTTON'&&!e.target.disabled&&!e.target.hidden&&e.target.getClientRects().length&&
    [ $('thermal-observe'),$('thermal-new-trial'),$('stop-travel') ].includes(e.target))return;
  if(actionKeys.has(k)||k===' ')e.preventDefault();return;}
 if(inductionHall?.key(e))return;
 if(transformerDisplay?.key(e))return;
 if(slitOwns(physicalRoom)){
  const a=opticalHall.slit;if(a.controls()?.element.contains(e.target))return;
  if(a.key(e,k)){e.preventDefault();return;}
  if(a.view()!=='walk'||a.isHeld()){if(actionKeys.has(k))e.preventDefault();return;}
  if(['w','a','s','d'].includes(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){requestOpticalMode('prism');e.preventDefault();return;}
 }
 if(slitOnCanvas&&!slitOwns(physicalRoom)&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return;}
 if(opticalOwns(physicalRoom)){const a=opticalHall.lab;if(a.nearId()!==null||a.isHeld()){if(k==='escape'){a.leaveNear();a.retirePointer(true);root.focus({preventScroll:true});}e.preventDefault();return;}const panel=a.controls()?.element;if(panel?.contains(e.target)){if(k==='escape'){e.preventDefault();root.focus({preventScroll:true});}return;}}
 if(opticalNearDraw&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return;}
 if(circuitInspect&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
  if(k==='escape'){e.preventDefault();cancelCircuitInspect(true,true);return;}
  const axis={arrowleft:[-.12,0],arrowright:[.12,0],arrowup:[0,.12],arrowdown:[0,-.12]}[k];
  if(axis){e.preventDefault();turnCircuitInspect(...axis);return;}
  if(actionKeys.has(k)||k===' '&&e.target===root){e.preventDefault();return;}
  return;
 }
 if(!renderer||busy()||e.altKey||e.metaKey||e.ctrlKey)return;
 if(placeValueVisit?.canvasShown()&&!placeValueVisit.active()&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return;}
 if(k==='escape'&&condensationHall?.escape()){e.preventDefault();return;}
 if(condensationHall?.key(e,k))return;
 if(condensationHall?.pendingInput()&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return;}
 if(k==='e'&&$('destinations').open&&$('destinations').contains(e.target)){e.preventDefault();return;}
 if(physicsSoundHall?.key(e,k)||physicsInclineHall?.key(e,k)||physicsPendulumHall?.key(e,k)||physicsAccelerationHall?.key(e,k)||placeValueVisit?.key(e,k)||fractionKey(e,k)||circleKey(e,k)||physicsBuoyancy?.key(e)||biologyLeaf?.key(e)||biologyCell?.key(e)||stirKeys(e)||seedKeys(e)||forceInspection()?.keyDown(e)||heatInspection()?.keyDown(e))return;
 if(digestivePlay?.room===physicalRoom&&!e.defaultPrevented&&!e.isComposing&&
   (k==='escape'||!e.target?.matches('input,select,textarea,button,[contenteditable]')&&actionKeys.has(k)))stopDigestivePlay();
 if(cubePlayback?.room===physicalRoom&&!e.defaultPrevented&&!e.isComposing&&
   (k==='escape'||!e.target?.matches('input,select,textarea,button,[contenteditable]')&&actionKeys.has(k)))stopCubePlayback();
 const day=dayInspection(physicalRoom);
 if(dayPlayback?.room===physicalRoom&&day?.active()&&['escape','w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown'].includes(k))stopDayPlayback(physicalRoom);
 if(day?.keyDown(e))return;
 if(day?.active()&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){
   e.preventDefault();return;
 }
 if(digestiveRear?.wants||digestiveBolusHeld()){
   if(k==='escape'){e.preventDefault();stopDigestiveRear();root.focus({preventScroll:true});return;}
   if(actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){e.preventDefault();return;}
 }
 if(inspectionRoom?.moleculeLooking){
   if(e.defaultPrevented||e.isComposing||e.keyCode===229)return;
   if(k==='escape'){if(e.shiftKey)return;e.preventDefault();if(!moleculeHall.cancelPointer()){endBenchInspection();root.focus({preventScroll:true});}return;}
   const turn={arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down',home:'face'}[k];
   if(turn&&e.target===root){e.preventDefault();moleculeHall.cancelPointer();moleculeRequest(inspectionRoom,turn);}
   return;
 }
 if(inspectionRoom?.throughJointLooking&&k==='i'&&e.target===root&&!e.repeat&&!e.isComposing&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();if(!jointLookTap)switchJointLook();return;}
 if(inspectionRoom){
   if(inspectionRoom.stationId==='math'&&cubeNearOwns(inspectionRoom)&&cubeNearKey(e,k))return;
   if(inspectionRoom.cockNear&&k===' '&&e.target===root){e.preventDefault();if(!e.repeat)holdValve(valveReceipt(null),null);return;}
   if(k==='escape'){e.preventDefault();endBenchInspection();root.focus({preventScroll:true});}
   else if(k==='home'&&!inspectionRoom.controls?.element.contains(e.target)){e.preventDefault();reset();root.focus({preventScroll:true});}
   return;
 }
 if((opticalBenchImageOnCanvas||titrationImageOnCanvas||seedSpatialImageOnCanvas||cubeNearOnCanvas||fractionOnCanvas||circleOnCanvas||galvanicNearOnCanvas||moleculeNearOnCanvas||cupPaperOnCanvas)&&actionKeys.has(k)&&!e.target?.matches('input,select,textarea,button,[contenteditable]')){
   e.preventDefault();return;
 }
 if(screenDrag){if(k==='escape'){e.preventDefault();clearScreenDrag();}return;}
 const panel=physicalRoom?.controls?.element;
 if(panel&&!panel.hidden&&panel.contains(e.target)){
   if(k==='escape'){e.preventDefault();root.focus({preventScroll:true});return;}
   // Home/End/arrow keys belong to the HTML controls while they own focus.
   if(k==='e'||k==='home')return;
 }
 if(k==='escape'&&circuitSeated()&&e.target===$('enter-hall')&&document.activeElement===e.target&&
    e.target.getAttribute('data-circuit-control')==='series'){
   e.preventDefault();root.classList.add('walk-keyboard-return');root.focus({preventScroll:true});return;
 }
 if(k==='escape'&&path.length&&!e.target?.matches('input,select,textarea,[contenteditable]')){e.preventDefault();cancelTravel();return;}
 if(k==='i'&&e.target===root&&!e.repeat&&!e.shiftKey&&throughJointLookAvailable(physicalRoom)){e.preventDefault();startThroughJointLook(physicalRoom);return;}
 if(!actionKeys.has(k))return;
 if(e.target?.matches('input,select,textarea,[contenteditable]'))return;
 if(e.target?.matches('button,a')&&!['e','home'].includes(k))return;
 if(k==='e'){
   if(e.repeat)return;
   if(mathRadiusVisit?.openCenter(e)){e.preventDefault();return;}
   // The existing interaction key also works on the real timber, but only
   // when it is the unobstructed centre of the teacher's ordinary view.
   if(typeof throughJointTarget==='function'&&physicalRoom?.labName==='双水箱'&&e.target===root&&!drag&&!screenDrag&&!roomTransit&&!path.length){
     const b=root.getBoundingClientRect(),pick=throughJointTarget({clientX:b.left+b.width/2,clientY:b.top+b.height/2},physicalRoom);
     if(pick){e.preventDefault();keys.clear();campus.waterBench.joint.operate(pick,optionallyReduced.matches);return;}
   }
   const inReach=closeToBench();
   if(!near&&!inReach&&!nearOtherGeo()&&!(typeof chemistryReturnRoute==='function'&&chemistryReturnRoute())&&!circuitApproach())return;
   e.preventDefault();
   // Arrival and pointer interaction keep roam focus. A new E at the live
   // folding bench hands the same slider to the teacher without moving the scene.
   const slider=physicalRoom?.stationId==='math'&&inReach&&panel&&!panel.hidden&&!roomTransit&&!path.length&&!drag
     ? panel.querySelector('input[type="range"]'):null;
   if(slider){keys.clear();slider.focus({preventScroll:true});}
   else interact(root);
   return;
 }
 if(k==='home'){e.preventDefault();reset();return;}
 e.preventDefault();keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>{if(microscopeNear?.owns(physicalRoom))microscopeNear.park('blur');microscopeInspection?.park('blur');if(physicalRoom?.stationId==='physics-lens'){physicalRoom.controls?.cancelClear?.();retireLensRecord(physicalRoom);}leftPorcelainStop('window-blur');massStop('window-blur');crystalArea?.retire();thermalArea?.retire();transformerDisplay?.suspend();inductionHall?.deactivate();stopDigestiveRear();cancelStir('blur');cancelSeedView();endBenchInspection();cancelDayInspection();cancelHeatInspection();cancelForceInspection();physicalRoom?.cancelBenchAction?.();abortPaperDrag();clearScreenDrag();retireLensFixedPress();keys.clear();drag=null;root.classList.remove('rotating');});
addEventListener('storage',e=>{
 const key=window.ScienceSeedObservationSession?.storageKey;
 if(!key||e.key!==key&&e.key!==null)return;
 let area;try{area=localStorage;}catch(_){return;}
 // Never use the event's supplied data as the notebook; read the local
 // store again so a queued event cannot roll a newer edit backwards.
 if(area&&e.storageArea===area)refreshVisibleSeed();
});
addEventListener('focus',refreshVisibleSeed);
addEventListener('blur',retirePressurePeerTrip);
addEventListener('blur',reliabilityFinderCancel);
addEventListener('pagehide',()=>{cancelCirculationTravel();biologyCirculation?.park();});
 addEventListener('pageshow',()=>biologyCirculation?.resume());
 addEventListener('blur',()=>{cancelCirculationTravel();biologyCirculation?.depart();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelCirculationTravel();biologyCirculation?.depart();}});
 canvas.addEventListener('webglcontextlost',()=>{cancelCirculationTravel();biologyCirculation?.depart();});
 addEventListener('pagehide',()=>moonHall?.park());
 addEventListener('pageshow',()=>moonHall?.resume());
 addEventListener('blur',()=>moonHall?.depart());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)moonHall?.depart();});
 canvas.addEventListener('webglcontextlost',()=>moonHall?.depart());
 addEventListener('pagehide',retirePressurePeerTrip);
addEventListener('pagehide',reliabilityFinderCancel);
document.addEventListener('visibilitychange',()=>{if(document.hidden)retirePressurePeerTrip();});
canvas.addEventListener('webglcontextlost',retirePressurePeerTrip);
addEventListener('blur',cancelOpticalFinder);
addEventListener('pagehide',cancelOpticalFinder);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelOpticalFinder();});
canvas.addEventListener('webglcontextlost',cancelOpticalFinder);
// New local input retires an unconsumed native selection, not the original model.
addEventListener('pointerdown',()=>{opticalFinderPending=null;},true);
addEventListener('keydown',()=>{opticalFinderPending=null;},true);
root.addEventListener('wheel',()=>{opticalFinderPending=null;},{passive:true});
addEventListener('blur',cancelLeafFinderTrip);
addEventListener('blur',cancelCellFinderTrip);
addEventListener('pagehide',cancelLeafFinderTrip);
addEventListener('pagehide',cancelCellFinderTrip);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelLeafFinderTrip();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelCellFinderTrip();});
canvas.addEventListener('webglcontextlost',cancelLeafFinderTrip);
addEventListener('blur',cancelCartFinderTrip);
addEventListener('pagehide',cancelCartFinderTrip);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelCartFinderTrip();});
canvas.addEventListener('webglcontextlost',cancelCartFinderTrip);
canvas.addEventListener('webglcontextlost',cancelCellFinderTrip);
canvas.addEventListener('webglcontextlost',retireSlitFinder);
canvas.addEventListener('webglcontextlost',()=>cupHeightCancel());
addEventListener('blur',()=>cupHeightCancel());
addEventListener('pagehide',()=>{cupHeightPageActive=false;cupHeightCancel();});
addEventListener('pageshow',()=>{cupHeightPageActive=true;});
canvas.addEventListener('webglcontextlost',retireHeatEnds);
canvas.addEventListener('webglcontextlost',reliabilityFinderCancel);
canvas.addEventListener('webglcontextlost',()=>condensationHall?.cancelDirectoryResume());
canvas.addEventListener('webglcontextlost',()=>{if(physicalRoom?.stationId==='physics-lens')retireLensRecord(physicalRoom);});
canvas.addEventListener('webglcontextlost',()=>{if(microscopeNear?.owns(physicalRoom))microscopeNear.park('contextlost');stopPrismScreen();stopMicroscopeTraverse();microscopeInspection?.park('contextlost');circuitCompare?.close('画布失效');leftPorcelainStop('contextlost');massStop('contextlost');});
addEventListener('blur',()=>circuitCompare?.close('窗口失焦'));
addEventListener('pagehide',()=>circuitCompare?.close('离开页面'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)circuitCompare?.close('页面隐藏');});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(microscopeNear?.owns(physicalRoom))microscopeNear.park('hidden');stopMicroscopeTraverse();microscopeInspection?.park('hidden');}
 if(document.hidden){leftPorcelainStop('hidden');massStop('hidden');}
 if(document.hidden&&physicalRoom?.stationId==='physics-lens'){physicalRoom.controls?.cancelClear?.();retireLensRecord(physicalRoom);}
 if(document.hidden)weakAcidHall?.suspend();weakAcidMount?.revoke();
 if(document.hidden){reliabilityFinderCancel();reliabilityHall?.suspend();}reliabilityMount?.revoke();
 if(document.hidden){physicsSoundHall?.suspend();physicsInclineHall?.suspend();condensationHall?.suspend();}
 if(document.hidden){crystalArea?.retire();thermalArea?.retire();}
 if(document.hidden){transformerDisplay?.suspend();inductionHall?.deactivate();}
 invalidateOpticalHall();if(document.hidden)opticalHall?.lab.leaveNear();
 if(document.hidden){retireScienceHereDraw();retireFinderPreview(false);stopDigestiveRear();retireLensFixedPress();}
 if(!document.hidden)refreshVisibleSeed();
 if(document.hidden){cancelStir('hidden');cancelSeedView();endBenchInspection();cancelDayInspection();cancelHeatInspection();cancelForceInspection();}abortPaperDrag();clearScreenDrag();keys.clear();last=null;
 const r=physicalRoom;
 if(document.hidden&&r?.waterRecords){waterRecordDraw=null;syncWaterRecords(r,null);}
 if(document.hidden&&path.length)cancelTravel();
 if(document.hidden)r?.cancelBenchAction?.();
 if(document.hidden&&r!==stirStation&&r?.pauseOnHide&&r.session?.getState().running){
   r.session.dispatch('pause');paintRoom(r,r.session.getState());
 }
 if(!document.hidden)restartFinderPreview();
});
addEventListener('pageshow',()=>{microscopeNear?.pageShow();stopPrismScreen();prismScreenPageActive=true;weakAcidHall?.journalPageShow();moleculePageActive=true;physicsSoundHall?.resume();physicsInclineHall?.resume();physicsPendulumHall?.resume();physicsAccelerationHall?.resume();physicsBuoyancy?.resume();biologyLeaf?.resume();biologyCell?.resume();if(directory.open&&!lab.open)restartFinderPreview();});
addEventListener('pagehide',()=>{cancelHeatRepeat();retireHeatRecords(heatHallStation);});
addEventListener('pagehide',()=>stopDayPlayback());
addEventListener('blur',()=>{stopCubePlayback();retireCubeSwap(roomMap.get('math'));});
addEventListener('blur',()=>stopDigestivePlay());
addEventListener('pagehide',()=>{digestivePlayPageActive=false;stopDigestivePlay();});
addEventListener('pageshow',()=>{digestivePlayPageActive=true;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopDigestivePlay();});
addEventListener('pagehide',()=>{cubePlayPageActive=false;stopCubePlayback();retireCubeSwap(roomMap.get('math'));});
addEventListener('pageshow',()=>{cubePlayPageActive=true;});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCubePlayback();retireCubeSwap(roomMap.get('math'));}});
addEventListener('blur',()=>cancelHeatRepeat());
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHeatRepeat();});
addEventListener('pagehide',()=>{if(placeValueRoom)closePlaceValue(placeValueRoom);microscopeNear?.park('pagehide');prismScreenPageActive=false;stopPrismScreen();stopMicroscopeTraverse();microscopeInspection?.park('pagehide');crystalArea?.cancelFinder();leftPorcelainStop('pagehide');massStop('pagehide');if(physicalRoom?.stationId==='physics-lens'){physicalRoom.controls?.cancelClear?.();retireLensRecord(physicalRoom);}weakAcidHall?.journalPageHide();weakAcidMount?.revoke();moleculePageActive=false;moleculeSuspend();reliabilityHall?.suspend();reliabilityMount?.revoke();condensationHall?.suspend();physicsSoundHall?.park();physicsInclineHall?.park();physicsPendulumHall?.park();physicsAccelerationHall?.park();crystalArea?.retire();thermalArea?.retire();transformerDisplay?.suspend();inductionHall?.deactivate();invalidateOpticalHall();opticalHall?.lab.leaveNear();physicsBuoyancy?.park();biologyLeaf?.park();biologyCell?.park();retireScienceHereDraw();retireFinderPreview(false);if(cubeNear)cancelCubeNear();if(fractionView)closeFractionView();if(circleView)closeCircleView();cancelStir('pagehide');if(drag?.paper?.action==='paper'||drag?.paper?.jointLift?.ticket)abortPaperDrag();if(titrationPress)stopTitrationPress();if(inspectionRoom?.cockNear||inspectionRoom?.frontLooking)endBenchInspection();if(screenDrag?.plan.kind==='cubeLayout'||screenDrag?.plan.kind==='galvanicTap'||screenDrag?.plan.kind==='lensRail'||screenDrag?.plan.kind==='slide'||screenDrag?.plan.kind==='flowerPetal'||screenDrag?.plan.kind==='microscopeObjective')clearScreenDrag();if(inspectionRoom?.galvLooking)endBenchInspection();galvanicHall?.revoke();});
addEventListener('keyup',e=>{if(e.key===' '&&titrationPress?.id===null){stopTitrationPress();e.preventDefault();}});
addEventListener('blur',()=>{stopMicroscopeTraverse();weakAcidHall?.suspend();weakAcidMount?.revoke();moleculeSuspend();physicsSoundHall?.suspend();physicsInclineHall?.suspend();condensationHall?.suspend();invalidateOpticalHall();if(titrationPress)stopTitrationPress();});
root.addEventListener('blur',()=>{stopPrismScreen();stopMicroscopeTraverse();clearFractionTrial();moleculeHall?.cancelPointer();if(slitOwns(physicalRoom)&&opticalHall.slit.isHeld())opticalHall.slit.release();});
for(const button of document.querySelectorAll('[data-move]')){
 const k=button.dataset.move;
 const padBlocked=()=>biologyCirculation?.blocks()||physicsCollisionHall?.blocksCanvas()||circuitCompare?.active||microscopeInspection?.blocks()||microscopeNear?.blocksCanvas(physicalRoom)||leftPorcelainInputOwned()||massBlocked()||weakAcidHall?.blocked||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||reliabilityHall?.near||reliabilityHall?.handback||condensationHall?.pendingInput()||crystalArea?.claimed()||thermalArea?.claimed()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||transformerDisplay?.blocks||inductionHall?.blocks||slitOnCanvas||slitOwns(physicalRoom)||opticalNearDraw||opticalOwns(physicalRoom)&&(opticalHall.lab.isHeld()||opticalHall.lab.nearId()!==null)||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||biologyLeaf?.near||biologyLeaf?.holding||biologyLeaf?.image||biologyCell?.near||biologyCell?.holding||biologyCell?.image||circuitInspect||digestiveRear?.wants||digestiveBolusHeld()||seedActive()||seedSpatialImageOnCanvas||stirViewActive()||busy()||screenDrag||inspectionRoom||opticalBenchImageOnCanvas||titrationImageOnCanvas||cubeNearOnCanvas||fractionOnCanvas||circleOnCanvas||galvanicNearOnCanvas||moleculeNearOnCanvas||cupPaperOnCanvas||dayInspection(physicalRoom)?.active()||heatInspection()?.active()||forceInspection()?.active()||drag?.paper;
 const owner=id=>'pad-pointer-'+id;
 button.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  e.preventDefault();if(slitOwns(physicalRoom)&&!slitHeldView()){requestOpticalMode('prism');return;}if(padBlocked())return;
  try{button.setPointerCapture(e.pointerId);}catch(_){return;}
  keys.add(k,owner(e.pointerId));
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>keys.delete(k,owner(e.pointerId)));
 button.addEventListener('blur',()=>keys.releasePad(k));
 button.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!padBlocked()){e.preventDefault();keys.add(k,'pad-key-'+e.key);}});
 button.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();keys.delete(k,'pad-key-'+e.key);}});
}
// Chromium may retain :focus-visible on script focus after a real pointer action.
addEventListener('keydown',e=>{
 if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&
    ['Tab','Escape','Enter',' ','Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d','e'].includes(e.key))
   root.classList.remove('walk-pointer-input');
},true);
// The other finger may land outside viewport, including on a separate HUD button.
addEventListener('pointerdown',e=>{
 if(physicsCollisionHall?.blocksCanvas())return;
 retireSlitFinder();
 reliabilityFinderCancel();
 cellFinderCancel();
 if(microscopeInspection?.secondContact(e)){e.preventDefault();e.stopPropagation();return;}
 if(leftPorcelainInputOwned()||massBlocked())return;
 if(crystalArea?.secondContact(e)){e.preventDefault();e.stopPropagation();return;}
 if(slitOwns(physicalRoom)&&opticalHall.slit.isHeld()&&!root.contains(e.target)){opticalHall.slit.release();e.preventDefault();e.stopPropagation();return;}
 if(opticalHall?.lab.competing(e)){e.preventDefault();e.stopPropagation();return;}
 if(physicsPendulumHall?.competing(e)||physicsAccelerationHall?.competing(e)||transformerDisplay?.secondContact(e)||inductionHall?.secondContact(e)||physicsBuoyancy?.secondContact(e)||biologyLeaf?.secondContact(e)||biologyCell?.secondContact(e)){e.preventDefault();e.stopPropagation();return;}
 root.classList.add('walk-pointer-input');root.classList.remove('walk-keyboard-return');
 if(titrationPress&&titrationPress.id!==e.pointerId){stopTitrationPress();e.preventDefault();e.stopPropagation();return;}
 if(mathRadiusVisit?.competing(e)){e.preventDefault();e.stopPropagation();return;}
 if(placeValueVisit?.competing(e)){e.preventDefault();e.stopPropagation();return;}
 if(fractionView?.trial)clearFractionTrial();
 if(fractionView?.press&&fractionView.press.id!==e.pointerId){releaseFractionPress();e.preventDefault();e.stopPropagation();return;}
 if(circleView?.press&&circleView.press.id!==e.pointerId){releaseCirclePress();e.preventDefault();e.stopPropagation();return;}
 if(cubeNear?.press&&cubeNear.press.id!==e.pointerId){clearCubeNearPress();e.preventDefault();e.stopPropagation();return;}
 if(drag?.paper?.action==='paper'&&drag.id!==e.pointerId){abortPaperDrag();e.preventDefault();e.stopPropagation();return;}
 if(drag?.paper?.jointLift&&drag.id!==e.pointerId){const p=drag.paper.jointLift;if(p.ticket)abortPaperDrag();else p.mode='blocked';}
 if(drag?.paper)filterPaperTap.competing(drag.paper,e);
 if(screenDrag?.plan.kind==='earthPlace'&&screenDrag.id!==e.pointerId){
   cancelEarthPlace(screenDrag.station);if(root.contains(e.target)){e.preventDefault();e.stopPropagation();}return;
 }
 if(screenDrag?.plan.kind==='cubeLayout'&&screenDrag.plan.swap&&screenDrag.id!==e.pointerId){
   retireCubeSwap(screenDrag.station);e.preventDefault();e.stopPropagation();return;
 }
 if(screenDrag&&['microscopeObjective','microscopeSample','microscopeLight','microscopeFocus','microscopeTraverse','waterTarget','frontLift','cupLift','prismSource','prismScreen','circuitKnife','cubeFace','flowerPetal','galvanicTap','lensRail','slide'].includes(screenDrag.plan.kind)&&screenDrag.id!==e.pointerId){
   clearScreenDrag();e.preventDefault();e.stopPropagation();return;
 }
 if(seedPress&&seedPress.id!==e.pointerId){resetSeedPress();e.preventDefault();e.stopPropagation();return;}
 if(forceTouch?.plan&&forceTouch.id!==e.pointerId){cancelForceTouch();e.preventDefault();e.stopPropagation();}
 if(drag?.lensFixed&&drag.id!==e.pointerId){retireLensFixedPress();e.preventDefault();e.stopPropagation();return;}
},true);
root.addEventListener('wheel',e=>{if(mathRadiusVisit?.wheel(e))return;if(placeValueVisit?.active()||placeValueVisit?.canvasShown()){e.preventDefault();return;}if(physicsCollisionHall?.blocksCanvas()){e.preventDefault();return;}if(biologyCirculation?.wheel(e))return;if(moonHall?.wheel(e))return;if(inspectionRoom?.throughJointLooking){e.preventDefault();return;}if(circuitCompare?.active){e.preventDefault();return;}if(microscopeInspection?.wheel(e))return;if(microscopeNear?.blocksCanvas(physicalRoom)){e.preventDefault();return;}reliabilityFinderCancel();cellFinderCancel();thermalArea?.cancelFinder();if(leftPorcelainInputOwned()){if(!leftPorcelainOwns(e.target))e.preventDefault();return;}if(massBlocked()){e.preventDefault();return;}if(inductionHall?.blocks){e.preventDefault();return;}if(weakAcidHall?.blocked){e.preventDefault();return;}if(crystalArea?.claimed()){e.preventDefault();return;}if(reliabilityHall?.wheel(e)){e.preventDefault();return;}if(physicsSoundHall?.wheel(e)||physicsInclineHall?.wheel(e))return;condensationHall?.wheel(e);},{passive:false});
addEventListener('pointerdown',e=>biologyCirculation?.external(e),true);
addEventListener('pointerdown',e=>moonHall?.external(e),true);
 root.addEventListener('pointerdown',e=>{
 if(jointLookDown(e))return;
 if(mathRadiusVisit?.down(e))return;
 if(placeValueVisit?.down(e))return;
 if(physicsCollisionHall?.blocksCanvas()){e.preventDefault();return;}
 if(biologyCirculation?.down(e))return;
 if(moonHall?.down(e))return;
 if(digestivePlay||digestivePlayDraw)stopDigestivePlay();
 if(cubePlayback||cubePlayDraw)stopCubePlayback();
 if(microscopeNear?.blocksCanvas(physicalRoom)&&!microscopeNear.ready(physicalRoom,e)){e.preventDefault();return;}
 if(circuitCompare?.pointerDown(e))return;
 if(microscopeInspection?.pointerDown(e)){e.preventDefault();return;}
 retireSlitFinder();
 if(leftPorcelainInputOwned()){if(leftPorcelainUI()?.pointer?.(e,'pointerdown')){e.preventDefault();return;}if(!leftPorcelainOwns(e.target)){e.preventDefault();if(leftPorcelain.snapshot().phase==='pending')leftPorcelainStop('pending-pointer');}return;}
 if(massBlocked()){if(massTicket&&!massAdapter?.visit.element.contains(e.target))massAdapter?.visit.pointerDown(e);else if(massPending)massCancelPending();e.preventDefault();return;}
 if(condensationHall?.pointerDown(e))return;
 if(condensationHall?.blocksCanvas()){e.preventDefault();return;}
 if(thermalArea?.down(e)){e.preventDefault();return;}
 if(crystalArea?.down(e)){e.preventDefault();return;}
 if(physicsSoundHall?.pointerDown(e)||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.pointerDown(e)||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.pointerDown(e)||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.pointerDown(e)||physicsAccelerationHall?.blocksCanvas()){e.preventDefault();return;}
 if(weakAcidHall?.blocked){e.preventDefault();return;}
 if(reliabilityHall?.pointerDown(e)){e.preventDefault();return;}
 if(inductionHall?.pointerDown(e)){e.preventDefault();return;}
 if(transformerDisplay?.pointerDown(e)){e.preventDefault();return;}
 if(slitOwns(physicalRoom)){opticalHall.slit.down(e);e.preventDefault();keys.clear();root.focus({preventScroll:true});return;}
 if(slitOnCanvas){e.preventDefault();return;}
 if(opticalNearDraw){e.preventDefault();return;}
 if(opticalOwns(physicalRoom)){const a=opticalHall.lab,w=opticalFrameInput(camera);if(a.isHeld()){a.competing(e);e.preventDefault();return;}if(a.nearId()!==null||!a.actual(w)){e.preventDefault();return;}if(a.pointerDown(e,w,root)){e.preventDefault();keys.clear();root.focus({preventScroll:true});return;}}
 if(moleculeNearOnCanvas||inspectionRoom?.moleculeLooking){if(inspectionRoom?.moleculeLooking)moleculePointerDown(e);e.preventDefault();return;}
 if(galvanicNearOnCanvas&&!inspectionRoom?.galvLooking){e.preventDefault();return;}
 if(claimGalvanic(e))return;
 if(fractionView&&startFractionPress(e))return;
 if(fractionOnCanvas){e.preventDefault();return;}
 if(circleView&&startCirclePress(e))return;
 if(circleOnCanvas){e.preventDefault();return;}
 if(physicsBuoyancy?.pointerDown(e)||biologyLeaf?.pointerDown(e)||biologyCell?.pointerDown(e)){e.preventDefault();return;}
 if(cubeNear&&startCubeNear(e))return;
 if(cubeNearOnCanvas){e.preventDefault();return;}
 // The paper close-up is still on the physical canvas until a new
 // ordinary submission. Its actual glass/metal cannot become floor travel.
 if(cupPaperOnCanvas&&!inspectionRoom){e.preventDefault();return;}
 // Blur can cancel the near lens before its image is replaced. A new
 // contact on that image does not belong to the still-undrawn walker.
 if(dayImageOnCanvas&&!dayInspection(physicalRoom)?.active()){e.preventDefault();return;}
 if(opticalBenchImageOnCanvas&&!inspectionRoom?.lensLooking&&!inspectionRoom?.prismLooking&&!inspectionRoom?.frontLooking){e.preventDefault();return;}
 if(inspectionRoom?.cockNear){const d=valveReceipt(e);if(d)holdValve(d,e);e.preventDefault();return;}
 if(titrationImageOnCanvas&&!inspectionRoom?.titrationReading){e.preventDefault();return;}
 if(!inspectionRoom&&!screenDrag&&!drag&&physicalRoom?.stage?.valveHit){const d=valveReceipt(e);if(d&&holdValve(d,e)){e.preventDefault();return;}}
 if(root.getAttribute?.('data-circuit-inspect')!=null&&circuitInspect){
  if(!circuitInspectPointer&&e.isPrimary===true&&e.button===0&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   try{root.setPointerCapture(e.pointerId);circuitInspectPointer={id:e.pointerId,x:e.clientX,y:e.clientY};}catch(_){}
  }
  e.preventDefault();return;
 }
 // An immediate blur/resize may cancel optical ownership before RAF
 // has replaced its last actually drawn image. Do not route that image
 // through a perspective camera the visitor has not seen yet.
 if(stirViewActive()||(physicalRoom===stirStation&&stirRuntime?.lensStillShown))return;
 if(seedSpatialImageOnCanvas&&!seedActive()){e.preventDefault();return;}
 if(seedActive()){
  if(e.button===0&&e.isPrimary&&['whole','spatial'].includes(seedRuntime.look)&&seedRuntime.inspector.interactive()&&seedOpticalInput()&&!seedOrbit&&
     Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   try{root.setPointerCapture(e.pointerId);seedOrbit={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp};}catch(_){}
  }
  e.preventDefault();return;
 }
 if(seedScope()&&!seedPress&&!busy()){
  const t=seedRuntime.picker.begin(e);
  if(t){
   try{root.setPointerCapture(e.pointerId);seedPress={id:e.pointerId,ticket:t};}
   catch(_){seedRuntime.picker.cancel(t);}
   e.preventDefault();return;
  }
 }
 const force=forceInspection();
 if(force?.active()){
  if(e.button===0&&e.isPrimary&&!forceTouch&&!busy()&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   const r=physicalRoom;
   try{root.setPointerCapture(e.pointerId);forceTouch={id:e.pointerId,x:e.clientX,y:e.clientY,station:r};}
   catch(_){e.preventDefault();return;}
   const initial=forceGrabRender(r),cast=forceGrabRay(e,initial);
   if(initial&&cast&&forceViewport.applied===initial.ticket){
    const ticket=r.invalidatePresentation();
    // The epoch only revokes prior grading; the same actual mesh and
    // camera remain the pointer-down basis.
    const opts={mount:forceViewport.mount,render:{...initial,ticket},raycaster:cast},api=window.ScienceForceMeterGrab;
    const trim=e.buttons===1&&Number.isFinite(e.timeStamp)?api?.planZero?.(window.THREE,opts):null;
    if(trim&&!forceZeroPacket({id:e.pointerId,pointerType:e.pointerType,pointerTime:e.timeStamp},e,true)){cancelForceTouch();e.preventDefault();return;}
    const physical=e.buttons===1&&typeof e.pointerType==='string'&&e.pointerType.length>0&&
      Number.isFinite(e.timeStamp)&&root.hasPointerCapture?.(e.pointerId);
    const plan=trim||(physical?api?.plan(window.THREE,opts):null);
    if(plan&&r.controls.update(r.session.getState(),{pending:trim?'trim':plan.attached?'unload':'pickup'})){
     Object.assign(forceTouch,{station:r,plan,ticket,dragging:false,event:null,pointerTime:e.timeStamp,pointerType:e.pointerType});
     root.classList.add('screen-grabbing');keys.clear();
    }
   }
  }
  e.preventDefault();return;
 }
 if(dayPlayback?.room===physicalRoom)stopDayPlayback(physicalRoom);
 if(startEarthPlace(e))return;
 if(heatViewport?.input.pointerDown(e)||dayInspection(physicalRoom)?.pointerDown(e))return;
 if(drag?.paper)filterPaperTap.competing(drag.paper,e);
 if(physicalRoom?.stage?.planLift&&typeof frontLiftPlan==='function'&&e.button===0&&e.buttons===1&&e.isPrimary===true&&
    !drag&&!screenDrag&&Number.isFinite(e.timeStamp)){
   const plan=frontLiftPlan(e);
   if(plan){
    const r=plan.draw.r;
    e.preventDefault();keys.clear();
    try{root.setPointerCapture(e.pointerId);}catch(_){return;}
    screenDrag={id:e.pointerId,plan,station:r,live:plan.draw.state};
    root.classList.add('screen-grabbing');root.focus({preventScroll:true});return;
   }
 }
 if(!renderer||e.button!==0||!e.isPrimary||busy()||drag||screenDrag||inspectionRoom)return;
 if(physicalRoom?.stationId==='physics-circuit-series'&&claimCircuitSurface(e))return;
 const rear=digestiveRear;
 if(rear){
  e.preventDefault();
  if(!digestiveRearInside(rear,e))return;
  const organ=rear.room.pickDigestive(screenRay(e));
  if(!organ)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0,digestive:digestivePress(rear.room,e,organ),rear,rearKey:rear.box.key,rearState:rear.draw.state};
  try{root.setPointerCapture(e.pointerId);}catch(_){drag=null;return;}
  root.focus({preventScroll:true});return;
 }
 const swapping=physicalRoom?.stationId==='math'&&physicalRoom.controls?.swapIntent?.();
 let plan=getScreenGrab(e);
 if(swapping&&!plan){retireCubeSwap(physicalRoom);e.preventDefault();return;}
 if(!plan&&microscopeNear?.blocksCanvas(physicalRoom)){e.preventDefault();keys.clear();return;}
 if(!plan&&prismScreenNearest(physicalRoom,e)){e.preventDefault();keys.clear();return;}
 if(!plan&&microscopeSampleScope(physicalRoom)&&microscopeTraverseCanvas(e)&&physicalRoom.sampleWitness.nearest(screenRay(e),camera)){e.preventDefault();keys.clear();return;}
 if(!plan&&microscopeObjectiveScope(physicalRoom)&&physicalRoom.stage.isTraverseNearest?.(screenRay(e),scene)){e.preventDefault();keys.clear();return;}
 if(!plan&&physicalRoom?.stationId==='biology-brassica'&&e.buttons===1&&e.isPrimary===true&&Number.isFinite(e.timeStamp)){
   const petal=flowerPetalPick(physicalRoom,e);
   if(petal)plan={kind:'flowerPetal',petal,type:e.pointerType,at:e.timeStamp};
 }
 if(!plan&&physicalRoom?.labName==='植物细胞显微镜'&&Number.isFinite(e.timeStamp)){
   const pick=microscopeObjectivePick(physicalRoom,e);
   if(pick)plan={kind:'microscopeObjective',...pick,at:e.timeStamp,type:e.pointerType};
 }
 if(plan){
  if(['lensRail','slide'].includes(plan.kind)&&!lensRailPacket(e,e.pointerId,e.pointerType,e.timeStamp,'down')){e.preventDefault();return;}
  if(plan.kind==='flowerPetal'||plan.kind==='microscopeObjective'||plan.kind==='microscopeSample'){
   const travel=flowerPetalTravel(e,e.pointerId,e.pointerType,e.timeStamp,e.clientX,e.clientY,'down');
   if(travel===null||travel>=4){e.preventDefault();return;}
  }
  e.preventDefault();keys.clear();path=[];destination=null;if(routeMark)routeMark.visible=false;
  screenDrag={id:e.pointerId,x:e.clientX,y:e.clientY,plan,active:false,last:plan.origin??plan.screenAtOrigin,station:physicalRoom};
  if(plan.wheel===true)screenDrag.pointerTime=plan.at;
  if(['lensRail','slide','flowerPetal','microscopeObjective','microscopeSample'].includes(plan.kind)){screenDrag.pointerTime=e.timeStamp;screenDrag.pointerType=e.pointerType;}
  if(plan.kind==='cubeFace'){screenDrag.live=screenDrag.seen=plan.draw.state;screenDrag.pointerTime=plan.at;}
  if(plan.kind==='cubeLayout')screenDrag.pointerTime=plan.at;
  if(['microscopeLight','microscopeFocus','microscopeTraverse','waterTarget','cupLift','prismSource','prismScreen'].includes(plan.kind)){
   screenDrag.live=physicalRoom.session.getState();screenDrag.lastPointerTime=plan.at;
   if(plan.kind==='microscopeTraverse'||plan.kind==='prismScreen'||plan.kind==='waterTarget')screenDrag.seen=screenDrag.live;
  }
  if(physicalRoom?.labName==='三棱镜色散'&&plan.kind!=='prismSource'){
   const {left,top,width,height}=root.getBoundingClientRect();
   screenDrag.prismPress={left,top,width,height,type:e.pointerType,at:e.timeStamp};
  }
  try{root.setPointerCapture(e.pointerId);}catch(_){clearScreenDrag();return;}
  if(['microscopeTraverse','prismScreen','lensRail','slide','flowerPetal','microscopeObjective','microscopeSample'].includes(plan.kind)&&!root.hasPointerCapture?.(e.pointerId)){clearScreenDrag();return;}
  root.classList.add('screen-grabbing');root.focus({preventScroll:true});return;
 }
 const state=physicalRoom?.labName==='过滤'?physicalRoom.session?.getState():null;
 const preset=state?.paperExchangeAllowed===true?paperTarget(e,physicalRoom,state):null;
 const timerState=physicalRoom?.labName==='双水箱'?physicalRoom.session?.getState():null;
 const duration=timerState?.durationAdjustmentAllowed===true?durationTarget(e,physicalRoom,timerState):null;
 const packet=packetTarget(e,physicalRoom);
 const joint=physicalRoom?.labName==='双水箱'&&e.buttons===1&&Number.isFinite(e.timeStamp)&&typeof throughJointTarget==='function'?throughJointTarget(e,physicalRoom):null;
 const paper=joint?filterPaperTap?.begin(e,physicalRoom,true,joint,'throughJoint'):packet!==null?filterPaperTap?.begin(e,physicalRoom,true,packet,'packet'):
   timerState?filterPaperTap?.begin(e,physicalRoom,timerState.durationAdjustmentAllowed,duration,'duration'):
   filterPaperTap?.begin(e,physicalRoom,state?.paperExchangeAllowed,preset);
 // A real card touched during delivery still owns the tap surface, but
 // it must never become a deferred request when that other card arrives.
 if(paper?.action==='packet'){
   paper.at=e.timeStamp;paper.type=e.pointerType;
   if(!sensorCardInput(paper,e,'down')){filterPaperTap.cancel(paper);e.preventDefault();return;}
   if(!physicalRoom.canTapPacket?.())filterPaperTap.cancel(paper);
 }
 if(paper?.action==='throughJoint'){paper.at=e.timeStamp;paper.type=e.pointerType;paper.jointLift=jointLiftPlan(physicalRoom,e,joint);}
 if(paper?.action==='paper'){
   paper.at=e.timeStamp;paper.type=e.pointerType;
   if(!dryPaperPacket(paper,e,'down')){e.preventDefault();return;}
 }
 if(paper){e.preventDefault();keys.clear();path=[];destination=null;if(routeMark)routeMark.visible=false;}
 const digestRoom=!paper&&physicalRoom?.pickDigestive&&closeToBench()&&!roomTransit?physicalRoom:null;
 const digestive=digestRoom?digestivePress(digestRoom,e,digestRoom.pickDigestive(screenRay(e))):null;
 const sharedPressOwner=physicalRoom?.earthTrip?.hull?physicalRoom:null;
 const cupPressOwner=physicalRoom?.labName==='倒扣杯'&&closeToBench()?physicalRoom:null;
 const lensFixed=physicalRoom?.stationId==='physics-lens'&&lensFixedHit(physicalRoom,screenRay(e));
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0,paper,digestive,sharedPressOwner,cupPressOwner,lensFixed};
 try{root.setPointerCapture(e.pointerId);}catch(_){abortPaperDrag();drag=null;return;}
 if((paper?.action==='paper'||paper?.action==='packet')&&!root.hasPointerCapture?.(e.pointerId)){abortPaperDrag();return;}
 root.classList.add('rotating');root.focus({preventScroll:true});
});
// The real native object/screen carriage owns one complete primary pointer packet.
// Check every inner sample before allowing the old endpoint/slop solver to run.
function lensRailPacket(e,id,type,previous,phase){
 const plain=p=>p&&p.pointerId===id&&p.pointerType===type&&p.isPrimary===true&&
   !p.altKey&&!p.ctrlKey&&!p.metaKey&&!p.shiftKey&&
   [p.clientX,p.clientY,p.timeStamp].every(Number.isFinite);
 const held=p=>plain(p)&&(p.button===-1||p.button===0)&&p.buttons===1;
 if(!Number.isFinite(id)||!['mouse','pen','touch'].includes(type)||!Number.isFinite(previous)||
    !plain(e)||e.timeStamp<previous||
    (phase==='down'?(e.button!==0||e.buttons!==1):phase==='up'?(e.button!==0||e.buttons!==0):!held(e)))return false;
 let packet;try{packet=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 if(!Array.isArray(packet))return false;
 let last=previous;
 for(const p of packet){if(!held(p)||p.timeStamp<last||p.timeStamp>e.timeStamp)return false;last=p.timeStamp;}
 return true;
}
function lensRailOwned(g,e,phase){
 const r=g.station;
 return root.hasPointerCapture?.(g.id)&&r===physicalRoom&&r.controls?.element.hidden===false&&
   closeToBench()&&!busy()&&!document.hidden&&!roomTransit&&!path.length&&
   r.session.getState().params[g.plan.field]===g.last&&lensRailPacket(e,g.id,g.pointerType,g.pointerTime,phase);
}
// Direct glass-slide travel uses the same complete input packet as a lens carriage.
// Retiring a bad or superseded press never rolls back a real earlier XY change.
function microscopeSlideOwned(g,e,phase){
 const r=g.station,q=r.session?.getState();
 return root.hasPointerCapture?.(g.id)&&r===physicalRoom&&r.controls?.element.hidden===false&&
   closeToBench()&&!busy()&&!document.hidden&&!roomTransit&&!path.length&&
   q?.x===g.last.x&&q?.y===g.last.y&&r.stage.view().state===q.solution&&
   lensRailPacket(e,g.id,g.pointerType,g.pointerTime,phase);
}
function screenDragOffset(g,e){
 if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
 if(g.plan.wheel===true){
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return null;
  if(!earthWheelGesture(g,e)){clearScreenDrag();return null;}
  g.pointerTime=e.timeStamp;
 }
 const slop=5,dx=e.clientX-g.x,dy=e.clientY-g.y,travel=Math.hypot(dx,dy);
 if(!g.active){if(travel<slop)return null;g.active=true;}
 // Absorb the starting tap slop. Reuse the initial press even on release:
 // event delivery frequency must not change where the real carriage stops.
 const absorbsSlop=(g.plan.kind==='slide'||g.plan.kind==='lensRail')&&travel>0;
 const gain=absorbsSlop?Math.max(0,(travel-slop)/travel):1;
 const pointer=screenRay(absorbsSlop?{clientX:g.x+dx*gain,clientY:g.y+dy*gain}:e);
 return pointer?g.plan.sample(pointer.ray):null;
}
function finishPrismScreenDrag(g,e){
 // Preserve the last hardware endpoint, including a sparse pointerup with
 // no pointermove. A valid terminal event still owns capture synchronously.
 // Confirm an unseen prior move first, then any actual endpoint, on the
 // same single renderer. No queued release may finish a different state.
 if(!prismScreenEvent(g,e,true)){clearScreenDrag();return;}
 g.lastPointerTime=e.timeStamp;g.prismScreenPending=null;
 if(g.live!==g.seen&&!submitPrismScreenFrame(g)){clearScreenDrag();return;}
 if(!prismScreenReceipt(g.station,g.plan.mesh,g.plan.material)||!applyPrismScreenSample(g,e)){clearScreenDrag();return;}
 if(g.live!==g.seen&&!submitPrismScreenFrame(g)){clearScreenDrag();return;}
 clearScreenDrag();
}
function commitEarthHourDrag(g,offset){
 if(!Number.isFinite(offset)||offset===g.last)return;
 const session=g.station.session,before=session.getState(),minute=offset*60,exact=Math.round(minute);
 // Only the original precise reference hour may bypass ordinary drag notches.
 const restored=offset===g.plan.origin&&exact>=0&&exact<=1440&&exact%3!==0&&Math.abs(minute-exact)<1e-8;
 const state=restored?session.dispatch('minute',exact):session.dispatch('hour',offset);
 g.last=state.referenceHour;
 if(state.referenceHour!==before.referenceHour)paintRoom(g.station,state);
}
function commitLensRailDrag(g,offset){
 if(!Number.isFinite(offset)||offset===g.last)return;
 const session=g.station.session,before=session.getState(),field=g.plan.field;
 const state=session.dispatch(field,offset);g.last=state.params[field];
 if(state!==before)paintRoom(g.station,state);
}
function commitMicroscopeSlideDrag(g,offset){
 if(!offset||(offset.x===g.last.x&&offset.y===g.last.y))return;
 const session=g.station.session,before=session.getState(),state=session.dispatch('slide',offset);
 g.last={x:state.x,y:state.y};
 if(state!==before)paintRoom(g.station,state);
}
root.addEventListener('pointermove',e=>{
 if(jointLookMove(e))return;
 if(mathRadiusVisit?.move(e))return;
 if(placeValueVisit?.move(e))return;
 if(physicsCollisionHall?.blocksCanvas()){e.preventDefault();return;}
 if(biologyCirculation?.move(e))return;
 if(moonHall?.move(e))return;
 if(circuitCompare?.pointerMove(e))return;
 if(microscopeInspection?.pointerMove(e)){e.preventDefault();return;}
 if(leftPorcelainInputOwned()){if(leftPorcelainUI()?.pointer?.(e,'pointermove')){e.preventDefault();return;}if(!leftPorcelainOwns(e.target))e.preventDefault();return;}
 if(massBlocked()){if(massTicket)massAdapter?.visit.pointerMove(e);e.preventDefault();return;}
 if(condensationHall?.pointerMove(e))return;
 if(condensationHall?.blocksCanvas()){e.preventDefault();return;}
 if(thermalArea?.move(e)){e.preventDefault();return;}
 if(crystalArea?.move(e)){e.preventDefault();return;}
 if(physicsSoundHall?.pointerMove(e)||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.pointerMove(e)||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.pointerMove(e)||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.pointerMove(e)||physicsAccelerationHall?.blocksCanvas()){e.preventDefault();return;}
 if(weakAcidHall?.blocked){e.preventDefault();return;}
 if(reliabilityHall?.pointerMove(e)){e.preventDefault();return;}
 if(inductionHall?.pointerMove(e)){e.preventDefault();return;}
 if(transformerDisplay?.pointerMove(e)){e.preventDefault();return;}
 if(slitOwns(physicalRoom)){opticalHall.slit.move(e);e.preventDefault();return;}
 if(slitOnCanvas){e.preventDefault();return;}
 if(opticalHall?.lab.isHeld()){opticalHall.lab.pointerMove(e,opticalFrameInput(camera));e.preventDefault();return;}
 if(opticalNearDraw){e.preventDefault();return;}
 if(moveGalvanic(e))return;
 if(moleculeNearOnCanvas||inspectionRoom?.moleculeLooking){moleculePointerMove(e);e.preventDefault();return;}
 if(galvanicNearOnCanvas&&!inspectionRoom?.galvLooking){e.preventDefault();return;}
 if(fractionView&&moveFractionPress(e))return;
 if(fractionOnCanvas){e.preventDefault();return;}
 if(circleView&&moveCirclePress(e))return;
 if(circleOnCanvas){e.preventDefault();return;}
 if(physicsBuoyancy?.pointerMove(e)||biologyLeaf?.pointerMove(e)||biologyCell?.pointerMove(e)){e.preventDefault();return;}
 if(cubeNear&&moveCubeNear(e))return;
 if(cubeNearOnCanvas){e.preventDefault();return;}
 if(cupPaperOnCanvas&&!inspectionRoom){e.preventDefault();return;}
 if(titrationPress?.id===e.pointerId){const p=titrationPress;
  if(!Number.isFinite(e.timeStamp)||e.timeStamp>=p.at){
   if(!root.hasPointerCapture?.(p.id)||!titrationPointerPacket(e,p.id,p.type,p.at,p.x,p.y,p.flow?38:5,'move'))stopTitrationPress();else p.at=e.timeStamp;
  }
  e.preventDefault();return;
 }
 if(root.getAttribute?.('data-circuit-inspect')!=null&&circuitInspect){
  const g=circuitInspectPointer;
  if(g?.id===e.pointerId&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   turnCircuitInspect((e.clientX-g.x)*.014,(e.clientY-g.y)*.014);g.x=e.clientX;g.y=e.clientY;
  }
  e.preventDefault();return;
 }
 if(stirViewActive())return;
 if(seedPress?.id===e.pointerId){seedRuntime.picker.move(seedPress.ticket,e);e.preventDefault();return;}
 if(seedActive()){
  if(seedOrbit?.id===e.pointerId&&seedOpticalInput()&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   const dx=e.clientX-seedOrbit.x,dy=e.clientY-seedOrbit.y;seedOrbit.x=e.clientX;seedOrbit.y=e.clientY;
   seedRuntime.inspector.orbit(-dx*Math.PI/360,seedRuntime.look==='spatial'?dy*Math.PI/360:0);
  }
  e.preventDefault();return;
 }
 const force=forceInspection(),g=forceTouch;
 if(force?.active()){
   if(g?.id===e.pointerId&&g.plan?.kind==='forceZeroTrim'){
    if(Number.isFinite(e.timeStamp)&&(e.timeStamp<g.pointerTime||e.timeStamp<g.event?.timeStamp)){e.preventDefault();return;}
    if(!forceZeroPacket(g,e,true)){cancelForceTouch();e.preventDefault();return;}
   }
   if(g?.id===e.pointerId&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
    if(g.plan){
     if(g.plan.kind==='forceMeterPayload'){
      if(Number.isFinite(e.timeStamp)&&(e.timeStamp<g.pointerTime||e.timeStamp<g.event?.timeStamp)){e.preventDefault();return;}
      if(!forcePayloadOwned(g,e,true)){cancelForceTouch();e.preventDefault();return;}
     }
     g.event={clientX:e.clientX,clientY:e.clientY,isPrimary:e.isPrimary,
      pointerType:e.pointerType,timeStamp:e.timeStamp,button:e.button,buttons:e.buttons};
    }
    else{
     const x=e.clientX-g.x,y=e.clientY-g.y;
     g.x=e.clientX;g.y=e.clientY;
     force.orbit?.(-x*Math.PI/360,y*Math.PI/360);
    }
   }
   e.preventDefault();return;
 }
 if(heatViewport?.input.pointerMove(e)||dayInspection(physicalRoom)?.pointerMove(e))return;
 if(screenDrag?.plan.kind==='earthPlace'){
   if(screenDrag.id===e.pointerId){earthPlaceMove(screenDrag,e,false);e.preventDefault();}return;
 }
 if(screenDrag?.plan.kind==='circuitKnife'){
   const g=screenDrag;
   if(g.id!==e.pointerId)return;
   e.preventDefault();
   if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.pointerTime)return;
   if(e.buttons!==1||e.pointerType!==g.plan.type||!e.isPrimary||!root.hasPointerCapture?.(g.id)){clearScreenDrag();return;}
   g.pointerTime=e.timeStamp;
   if(!(Math.hypot(e.clientX-g.x,e.clientY-g.y)>=4))return;
   // Preserve the usual look-around gesture, never reclassify its release as a floor tap.
   screenDrag=null;drag={id:g.id,x:g.x,y:g.y,total:4};root.classList.add('rotating');
 }
 if(screenDrag?.plan.kind==='cubeLayout'){
   const g=screenDrag;if(g.id===e.pointerId){if(Number.isFinite(e.timeStamp)&&e.timeStamp>=g.pointerTime&&!moveCubeLayout(g,e,false))clearScreenDrag();e.preventDefault();}return;
 }
 if(screenDrag?.plan.kind==='cubeFace'){
   const g=screenDrag;if(g.id===e.pointerId){if(Number.isFinite(e.timeStamp)&&e.timeStamp>=g.pointerTime&&!moveCubeFold(g,e,false))clearScreenDrag();e.preventDefault();}return;
 }
 if(screenDrag?.plan.kind==='frontLift'){
   if(screenDrag.id===e.pointerId){commitFrontLift(screenDrag,e,false);e.preventDefault();}
   return;
 }
 if(inspectionRoom&&!inspectionRoom.frontLooking)return;
 if(screenDrag?.plan.kind==='prismSource'){
   const g=screenDrag;
   if(g.id!==e.pointerId)return;
   if(commitPrismSource(g,e,false)!=='look'){e.preventDefault();return;}
   screenDrag=null;root.classList.remove('screen-grabbing');root.classList.add('rotating');
   drag={id:g.id,x:g.x,y:g.y,total:4};
 }
 if(screenDrag?.plan.kind==='cupLift'){
   const g=screenDrag;
   if(g.id!==e.pointerId)return;
   if(commitCupLift(g,e,false)!=='look'){e.preventDefault();return;}
   // Transfer this still-owned press to the ordinary Walker orbit.
   // A frame with no actual pan can never turn into a floor tap.
   screenDrag=null;root.classList.remove('screen-grabbing');root.classList.add('rotating');
   drag={id:g.id,x:g.x,y:g.y,total:0,cupPressOwner:g.station};
 }
 if(screenDrag?.plan.kind==='prismScreen'){
   if(screenDrag.id===e.pointerId){commitPrismScreenMove(screenDrag,e);e.preventDefault();}
   return;
 }
 if(screenDrag?.plan.kind==='waterTarget'){
   if(screenDrag.id===e.pointerId){commitWaterTarget(screenDrag,e,false);e.preventDefault();}
   return;
 }
 if(screenDrag?.plan.kind==='microscopeTraverse'){
   if(screenDrag.id===e.pointerId){commitMicroscopeTraverseDrag(screenDrag,e,false);e.preventDefault();}
   return;
 }
 if(['microscopeLight','microscopeFocus'].includes(screenDrag?.plan.kind)){
   if(screenDrag.id===e.pointerId){commitMicroscopeLightDrag(screenDrag,e,false);e.preventDefault();}
   return;
 }
 if(screenDrag){
   if(screenDrag.id!==e.pointerId)return;
   const g=screenDrag;
   if(g.plan.kind==='microscopeObjective'||g.plan.kind==='microscopeSample'||g.plan.kind==='flowerPetal'){
     const travel=Math.hypot(e.clientX-g.x,e.clientY-g.y);
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return;
     const previous=g.pointerTime,maximum=root.hasPointerCapture?.(g.id)?flowerPetalTravel(e,g.id,g.pointerType,previous,g.x,g.y,'move'):null;
     if(maximum===null||!g.carry&&maximum>=4&&!(travel>=4)){clearScreenDrag();e.preventDefault();return;}
     g.pointerTime=e.timeStamp;
     if(g.plan.kind==='microscopeSample'&&g.plan.pick.q.objective===4&&(g.carry||travel>=4)){
       moveMicroscopeSampleHeld(g,e,previous);e.preventDefault();return;
     }
     if(!(travel>=4))return;
     // Wearing the same capture, a deliberate pull still turns the Walker.
     // The earlier tap can no longer change the objective at the end.
     screenDrag=null;root.classList.remove('screen-grabbing');root.classList.add('rotating');
     drag={id:g.id,x:g.x,y:g.y,total:0};
   }else{
     if(g.plan.kind==='lensRail'){
       if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return;
       if(!lensRailOwned(g,e,'move')){clearScreenDrag();return;}
       g.pointerTime=e.timeStamp;
     }
     if(g.plan.kind==='slide'){
       if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime)return;
       if(!microscopeSlideOwned(g,e,'move')){clearScreenDrag();return;}
       g.pointerTime=e.timeStamp;
     }
     const offset=screenDragOffset(g,e);
     if(g.plan.kind==='slide'){
       commitMicroscopeSlideDrag(g,offset);
     }else if(g.plan.kind==='lensRail'){
       commitLensRailDrag(g,offset);
     }else if(g.plan.kind==='earthHour'){
       commitEarthHourDrag(g,offset);
     }else if(g.prismPress){
       clearScreenDrag();
     }else if(offset!=null&&offset!==g.last){
       g.last=offset;g.station.session.dispatch('screen',offset);paintRoom(g.station,g.station.session.getState());
     }
     return;
   }
 }
 if(inspectionRoom||!drag||drag.id!==e.pointerId){
  if(e.pointerType==='mouse'&&e.timeStamp-lastGrabProbe>=75){
   lastGrabProbe=e.timeStamp;
   const probe=physicalRoom?.stage?.planLift&&typeof frontLiftPlan==='function'?frontLiftPlan(e):getScreenGrab(e);
   const timber=!probe&&physicalRoom?.labName==='双水箱'&&typeof throughJointTarget==='function'&&throughJointTarget(e,physicalRoom);
   root.classList.toggle('screen-can-grab',!!probe||!!timber);root.classList.toggle('slide-can-grab',probe?.kind==='slide');
  }
  return;
 }
 if(drag.paper){
  if(drag.paper.action==='throughJoint'&&moveJointLift(drag.paper,e)){e.preventDefault();return;}
  if(drag.paper.action==='paper'){
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<drag.paper.at)return;
   if(!root.hasPointerCapture?.(drag.id)||!dryPaperPacket(drag.paper,e,'move')){abortPaperDrag();e.preventDefault();return;}
  }else if(drag.paper.action==='packet'){
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<drag.paper.at)return;
   if(!root.hasPointerCapture?.(drag.id)||!sensorCardInput(drag.paper,e,'move')){abortPaperDrag();e.preventDefault();return;}
  }else filterPaperTap.move(drag.paper,e);
  drag.total=drag.paper.travel;
 }
 else drag.total+=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
 if(drag.total<4||drag.rear)return;
 yaw-=(e.clientX-drag.x)*.0048;pitch=Math.max(-1.1,Math.min(.92,pitch-(e.clientY-drag.y)*.0045));drag.x=e.clientX;drag.y=e.clientY;
});
root.addEventListener('pointerleave',e=>{
 if(leftPorcelainInputOwned()||massBlocked())return;
 if(stirViewActive()||seedActive()||forceInspection()?.active()||heatInspection()?.active()||dayInspection(physicalRoom)?.active())return;
 if(drag?.paper?.jointLift?.ticket&&drag.id===e.pointerId)abortPaperDrag();
 else if(drag?.paper&&drag.id===e.pointerId)filterPaperTap.cancel(drag.paper);
 if(!screenDrag)root.classList.remove('screen-can-grab','slide-can-grab');
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>{
 if(jointLookEnd(e,type))return;
 if(mathRadiusVisit?.end(e,type))return;
 if(placeValueVisit?.end(e,type))return;
 if(physicsCollisionHall?.blocksCanvas()){e.preventDefault();return;}
 if(biologyCirculation?.end(e,type))return;
 if(moonHall?.end(e,type))return;
 if(circuitCompare?.pointerEnd(e,type))return;
 if(microscopeInspection?.pointerEnd(e,type)){e.preventDefault();return;}
 if(leftPorcelainInputOwned()){if(leftPorcelainUI()?.pointer?.(e,type)){e.preventDefault();return;}if(!leftPorcelainOwns(e.target)){e.preventDefault();if(type!=='pointerup')leftPorcelainStop('pointer-cancel');}return;}
 if(massBlocked()){if(massTicket)massAdapter?.visit.pointerEnd(e);e.preventDefault();return;}
 if(condensationHall?.pointerUp(e,type))return;
 if(condensationHall?.blocksCanvas()){e.preventDefault();return;}
 if(thermalArea?.end(e,type)){e.preventDefault();return;}
 if(crystalArea?.end(e,type)){e.preventDefault();return;}
 if(physicsSoundHall?.pointerEnd(e,type)||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.pointerEnd(e,type)||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.pointerEnd(e,type)||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.pointerEnd(e,type)||physicsAccelerationHall?.blocksCanvas()){e.preventDefault();return;}
 if(weakAcidHall?.blocked){e.preventDefault();return;}
 if(reliabilityHall?.pointerEnd(e,type)){e.preventDefault();return;}
 if(inductionHall?.pointerEnd(e,type)){e.preventDefault();return;}
 if(transformerDisplay?.pointerEnd(e,type)){e.preventDefault();return;}
 if(slitOwns(physicalRoom)){opticalHall.slit.up(e,type);e.preventDefault();return;}
 if(slitOnCanvas){e.preventDefault();return;}
 if(opticalHall?.lab.isHeld()){opticalHall.lab.pointerEnd(e,opticalFrameInput(camera),type);e.preventDefault();return;}
 if(opticalNearDraw){e.preventDefault();return;}
 if(screenDrag?.plan.kind==='galvanicTap'&&screenDrag.id===e.pointerId){finishGalvanic(screenDrag,e,type);return;}
 if(moleculeNearOnCanvas||inspectionRoom?.moleculeLooking){moleculePointerEnd(e,type);e.preventDefault();return;}
 if(galvanicNearOnCanvas){e.preventDefault();return;}
 if(fractionView&&endFractionPress(e,type))return;
 if(fractionOnCanvas){e.preventDefault();return;}
 if(circleView&&endCirclePress(e,type))return;
 if(circleOnCanvas){e.preventDefault();return;}
 if(physicsBuoyancy?.pointerEnd(e,type)||biologyLeaf?.pointerEnd(e,type)||biologyCell?.pointerEnd(e,type)){e.preventDefault();return;}
 if(cubeNear&&endCubeNear(e,type))return;
 if(cubeNearOnCanvas){e.preventDefault();return;}
 if(cupPaperOnCanvas&&!inspectionRoom){e.preventDefault();return;}
 if(finishValve(e,type)){e.preventDefault();return;}
 if(root.getAttribute?.('data-circuit-inspect')!=null&&circuitInspect){if(circuitInspectPointer?.id===e.pointerId){circuitInspectPointer=null;if(root.hasPointerCapture?.(e.pointerId))root.releasePointerCapture(e.pointerId);}e.preventDefault();return;}
 if(stirViewActive())return;
 if(seedPress?.id===e.pointerId){
  const g=seedPress,x=seedRuntime,r=x.station;
  const result=type==='pointerup'&&seedScope(r)?x.picker.finish(g.ticket,e):null;
  resetSeedPress();if(result)r.chooseTray(result);e.preventDefault();return;
 }
 if(seedActive()){
  if(seedOrbit?.id===e.pointerId&&!(type==='lostpointercapture'&&root.hasPointerCapture?.(e.pointerId)&&
     Number.isFinite(e.timeStamp)&&Number.isFinite(seedOrbit.time)&&e.timeStamp<seedOrbit.time))resetSeedOrbit();
  e.preventDefault();return;
 }
 if(forceTouch?.id===e.pointerId){
  const g=forceTouch;
  if(g.plan?.kind==='forceZeroTrim'&&(e.timeStamp<g.pointerTime||e.timeStamp<g.event?.timeStamp||
     type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
  if(type==='pointerup'&&g.plan?.kind==='forceZeroTrim'&&!forceZeroPacket(g,e,false)){cancelForceTouch();e.preventDefault();return;}
  if(g.plan?.kind==='forceMeterPayload'&&(e.timeStamp<g.pointerTime||e.timeStamp<g.event?.timeStamp||
     type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
  const finish=type==='pointerup'&&g.plan?sampleForceTouch(g,e,{preview:false}):null;
  if(forceTouch===g)cancelForceTouch(finish);e.preventDefault();return;
 }
 if(forceInspection()?.active()){e.preventDefault();return;}
 if(heatViewport?.input.pointerEnd(e)||dayInspection(physicalRoom)?.pointerEnd(e))return;
 if(screenDrag?.id===e.pointerId){
   const g=screenDrag;
   // A queued release from a prior capture must not retire the new
   // original wheel gesture, even if the hardware reused the id.
   if(g.plan.wheel===true&&(e.timeStamp<g.pointerTime||
      type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
   if(g.plan.kind==='earthPlace'){
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     if(type==='pointerup')earthPlaceMove(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='circuitKnife'){
     if(e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     const p=g.plan,d=type==='pointerup'&&p.draw&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
       e.pointerType===p.type&&Number.isFinite(e.timeStamp)&&root.hasPointerCapture?.(g.id)&&
       Math.hypot(e.clientX-g.x,e.clientY-g.y)<4?circuitPresentedKnife():null;
     const operate=!!(d&&p.draw===d&&circuitBoardHit(e)?.actuator);
     clearScreenDrag();if(operate)physicsCircuit.action();e.preventDefault();return;
   }
   if(g.plan.kind==='cubeLayout'){
     if(e.timeStamp<g.pointerTime||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')moveCubeLayout(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='cubeFace'){
     if(e.timeStamp<g.pointerTime||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     g.completed=type==='pointerup'&&moveCubeFold(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='frontLift'){
     if(g.plan.parameter==='front'&&(Number.isFinite(e.timeStamp)&&e.timeStamp<(g.frontTime??g.plan.at)||
        type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))){e.preventDefault();return;}
     if(type==='pointerup')commitFrontLift(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='prismSource'){
     if(e.timeStamp<g.plan.at||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')commitPrismSource(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='cupLift'){
     if(e.timeStamp<g.plan.at||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')commitCupLift(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='prismScreen'){
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.lastPointerTime||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')finishPrismScreenDrag(g,e);else clearScreenDrag();
     e.preventDefault();return;
   }
   if(g.plan.kind==='waterTarget'){
     if(e.timeStamp<g.plan.at||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')commitWaterTarget(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='microscopeTraverse'){
     if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.lastPointerTime||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     // Only last actually visible q survives terminal events. A release
     // cannot invent an additional unseen angular step.
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(['microscopeLight','microscopeFocus'].includes(g.plan.kind)){
     if(e.timeStamp<g.plan.at||(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)))return;
     if(type==='pointerup')commitMicroscopeLightDrag(g,e,true);
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   if(g.plan.kind==='flowerPetal'){
     const r=g.station,plan=g.plan;
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     const travel=type==='pointerup'&&r===physicalRoom&&root.hasPointerCapture?.(g.id)?
       flowerPetalTravel(e,g.id,g.pointerType,g.pointerTime,g.x,g.y,'up'):null;
     const petal=travel!==null&&travel<4?flowerPetalPick(r,e,plan.petal):null;
     clearScreenDrag();
     if(petal){const s=r.session.dispatch('petal',petal.id);paintRoom(r,s);}
     return;
   }
   if(g.plan.kind==='microscopeSample'){
     const r=g.station,p=g.plan;
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     const travel=type==='pointerup'&&root.hasPointerCapture?.(g.id)?
       flowerPetalTravel(e,g.id,g.pointerType,g.pointerTime,g.x,g.y,'up'):null;
     if(g.carry){e.preventDefault();completeMicroscopeSampleHeld(g,e,travel);return;}
     const end=travel!==null&&travel<4?microscopeSamplePick(r,e,p.draw):null;
     const valid=end&&end.pick.id===p.pick.id&&r.sampleWitness.validHold(p.pick,camera,end.surface);
     clearScreenDrag();
     if(valid){
       const before=r.session.getState(),state=r.session.dispatch('specimen',end.pick.id);
       if(state!==before){if(state.sampleId!==before.sampleId){stopMicroscopeTraverse();microscopeObjectiveDraw=null;}paintRoom(r,state);}
     }
     return;
   }
   if(g.plan.kind==='microscopeObjective'){
     const r=g.station,p=g.plan;
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     const travel=type==='pointerup'&&root.hasPointerCapture?.(g.id)?
       flowerPetalTravel(e,g.id,g.pointerType,g.pointerTime,g.x,g.y,'up'):null;
     const end=travel!==null&&travel<4?microscopeObjectivePick(r,e,p.draw):null;
     clearScreenDrag();
     if(end?.power===p.power&&p.power!==r.session.getState().objective)
       paintRoom(r,r.session.dispatch('objective',p.power));
     return;
   }
   // A pointer can be released past the last delivered move. Match the
   // original lens bench: only a successful, still-owned release may finish it.
   if(g.plan.kind==='lensRail'){
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||
        type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     if(type==='pointerup'&&lensRailOwned(g,e,'up'))commitLensRailDrag(g,screenDragOffset(g,e));
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   // A coalesced touch can lift beyond its last move. Settle the actual
   // slide endpoint only while the original primary grab still owns it.
   if(g.plan.kind==='slide'){
     if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.pointerTime||
        type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return;
     if(type==='pointerup'&&microscopeSlideOwned(g,e,'up'))commitMicroscopeSlideDrag(g,screenDragOffset(g,e));
     if(screenDrag===g)clearScreenDrag();e.preventDefault();return;
   }
   // Settle a sparse globe gesture at its real release, not the previous sample.
   if(type==='pointerup'&&g.plan.kind==='earthHour'&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
      root.hasPointerCapture?.(g.id)&&g.station===physicalRoom&&g.station.controls?.element.hidden===false&&
      closeToBench()&&!busy()&&!document.hidden&&g.station.session.getState().referenceHour===g.last)
     commitEarthHourDrag(g,screenDragOffset(g,e));
   // The prism-screen terminal is handled by its actual owner above.
   clearScreenDrag();return;
 }
 if(drag?.id!==e.pointerId)return;
 if(endJointLift(drag.paper,e,type)){e.preventDefault();return;}
 const pendingDigest=drag.digestive;
 if(pendingDigest?.organ&&(Number.isFinite(pendingDigest.at)&&e.timeStamp<pendingDigest.at||
    type==='lostpointercapture'&&root.hasPointerCapture?.(e.pointerId)))return;
 if(drag.paper?.action==='throughJoint'&&(e.timeStamp<drag.paper.at||(type==='lostpointercapture'&&root.hasPointerCapture?.(e.pointerId))))return;
 if(drag.paper?.action==='paper'&&(Number.isFinite(e.timeStamp)&&e.timeStamp<drag.paper.at||
     type==='lostpointercapture'&&root.hasPointerCapture?.(e.pointerId)))return;
 if(drag.paper?.action==='packet'){
  // A genuinely lost capture ends this hand even if its terminal notice
  // carries an older timestamp. An old notice cannot cancel a newer capture.
  const captured=root.hasPointerCapture?.(e.pointerId);
  if(captured&&(type==='lostpointercapture'||Number.isFinite(e.timeStamp)&&e.timeStamp<drag.paper.at))return;
 }
 // A claimed solid is never a floor click, even if the final sample was
 // the first one reported off its surface. Moving it still turns the view.
 if(drag.lensFixed){retireLensFixedPress();return;}
 const {paper,digestive,sharedPressOwner,cupPressOwner,rear,rearKey,rearState}=drag;
 // The teacher may turn from the cup rig with the last motion reported
 // only at release. A distant release must not turn into a floor trip.
 const cupTap=!cupPressOwner||(physicalRoom===cupPressOwner&&closeToBench()&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4);
 const click=type==='pointerup'&&drag.total<4&&cupTap&&(!sharedPressOwner||physicalRoom===sharedPressOwner);
 drag=null;root.classList.remove('rotating');
 // An invalid organ contact owns that solid; it cannot fall through to travel.
 if(click&&digestive?.organ&&!digestiveRelease(digestive,e))return;
 if(rear&&(!click||rearKey!==rear.box?.key||rearState!==rear.draw?.state||!digestiveRearInside(rear,e)))return;
 if(paper){
  if(paper.action==='throughJoint'){
   const r=physicalRoom,j=campus?.waterBench?.joint;
   const owned=e.isPrimary===true&&e.button===0&&e.buttons===0&&e.pointerType===paper.type&&
    Number.isFinite(e.timeStamp)&&e.timeStamp>=paper.at&&root.hasPointerCapture?.(e.pointerId);
   const next=filterPaperTap.finish(paper,e,{room:r,allowed:!!j&&!busy()&&!!owned,plainClick:click,
    pick:()=>throughJointTarget(e,r)});
   if(next)j.operate(next,optionallyReduced.matches);
   return;
  }
  if(paper.action==='packet'){
   const r=physicalRoom;
   const owned=type==='pointerup'&&root.hasPointerCapture?.(e.pointerId)&&sensorCardInput(paper,e,'up');
   const packet=filterPaperTap.finish(paper,e,{room:r,allowed:!!owned&&!busy()&&!document.hidden&&r?.canTapPacket?.()===true,
    plainClick:click,pick:()=>packetTarget(e,r)});
   if(packet!==null)r.requestBenchAction('press',packet);
   return;
  }
  if(paper.action==='duration'){
   const r=physicalRoom,state=r?.labName==='双水箱'?r.session?.getState():null;
   const duration=filterPaperTap.finish(paper,e,{room:r,allowed:state?.durationAdjustmentAllowed===true&&!busy(),plainClick:click,
    pick:()=>durationTarget(e,r,state)});
   if(duration!==null){r.session.dispatch('duration',duration);paintRoom(r,r.session.getState());}
   return;
  }
  const r=physicalRoom,state=r?.labName==='过滤'?r.session?.getState():null;
  const owned=type==='pointerup'&&root.hasPointerCapture?.(e.pointerId)&&dryPaperPacket(paper,e,'up');
  const preset=filterPaperTap.finish(paper,e,{room:r,allowed:!!owned&&state?.paperExchangeAllowed===true&&!busy()&&!document.hidden,plainClick:click,
   pick:()=>paperTarget(e,r,state)});
  if(!owned&&root.hasPointerCapture?.(e.pointerId))root.releasePointerCapture(e.pointerId);
  if(preset){r.session.dispatch('paper',preset);paintRoom(r,r.session.getState());}
  // A rejected claimed paper gesture must never become a route/another action.
  return;
 }
 if(click&&ray&&ground&&window.ScienceWalkRoutes){
   const T=window.THREE,r=root.getBoundingClientRect(),target=new T.Vector3();
   ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);
   if(lensFixedHit(physicalRoom,ray))return;
   if(digestive&&physicalRoom===digestive.room&&closeToBench()&&!roomTransit&&!busy()){
     const organ=digestive.room.pickDigestive(screenRay(e));
     if(organ&&organ===digestive.organ&&Math.hypot(e.clientX-digestive.x,e.clientY-digestive.y)<4&&activateRoom()){
       const before=digestive.room.session.getState().t;
       const result=digestive.room.session.dispatch('pick',organ);
       if(rear&&rear.mode!=='bolus'&&e.pointerType==='mouse'&&result?.guess===organ&&(result.running||result.t!==before)&&
          root.parentElement?.hasAttribute('data-digestive-large-type'))rear.continuePick=organ;
       paintRoom(digestive.room,result);return;
     }
     if(rear||digestive.organ||organ)return;
   }else if(digestive?.organ)return;
   if(biologyCirculation?.peer(physicalRoom)&&biologyCirculation.hit(ray)){
     if(biologyCirculation.owns(physicalRoom)){if(closeToBench())biologyCirculation.requestNear();}
     else if(inRoom()&&!roomTransit)switchGeo(biologyCirculation.station,!roomReach(biologyCirculation.station,pos));
     return;
   }
   if(moonHall?.peers(physicalRoom)&&moonHall.hit(ray)){
     if(moonHall.owns(physicalRoom)){if(closeToBench())moonHall.requestNear();}
     else if(inRoom()&&!roomTransit) switchGeo(moonHall.station,!roomReach(moonHall.station,pos));
     return;
   }
   const routing=physicalRoom?.scienceRouting;
   const others=routing?routing.others(physicalRoom):[physicalRoom?.otherStation];
   const buoy=physicsBuoyancy;
   if(buoy&&physicalRoom!==buoy.station&&buoy.connected(physicalRoom,buoy.station))others.push(buoy.station);
   if(inRoom()&&!roomTransit){
     let chosen=null;
     for(const other of others){
       if(!other?.stationObject)continue;
       const nearTarget=routing?routing.isNear(physicalRoom,other,pos,roomReach):nearOtherGeo()===other;
       if(!nearTarget&&(!closeToBench()||(routing&&!routing.plan(physicalRoom,other,pos,roomReach))))continue;
       const picked=ray.intersectObject(other.stationObject,true).find(hit=>
         routing?worldVisible(hit.object)&&routing.ownsHit(other,hit.object):hit.object.visible);
       if(picked&&(!chosen||picked.distance<chosen.picked.distance))chosen={other,picked,nearTarget};
     }
     if(chosen){
       const blocking=ray.intersectObject(routing?scene:campus.root,true).find(hit=>{
         if(hit.distance>=chosen.picked.distance-.008)return false;
         const m=Array.isArray(hit.object.material) ? hit.object.material[hit.face?.materialIndex] : hit.object.material;
         return (routing?worldVisible(hit.object):hit.object.visible)&&m?.visible&&!m.transparent;
       });
       if(!blocking&&switchGeo(chosen.other,!chosen.nearTarget))return;
     }
   }
   const rStation=physicalRoom;
   // A passive opaque model is not a hole to the walking plane behind it.
   if(rStation?.stationId==='math'&&inRoom()&&campus.mathReferenceOwnsClick?.(ray)){mathRadiusVisit?.openFrom(ray,e);return;}
   if(inRoom()&&(filterStandFootOwnsClick(rStation,ray)||digestiveStandOwnsClick(rStation,ray)))return;
   if(closeToBench()&&rStation?.stage?.pickables?.length&&(rStation.canPressGlobe?rStation.canPressGlobe(ray):ray.intersectObjects(rStation.stage.pickables,true).length)){
     activateRoom();return;
   }
   // Walkable hall: click the physical worktop before mounted scene controls exist.
   if(closeToBench()&&!rStation?.stage&&rStation?.anchor){
     const area=new T.Box3().setFromObject(rStation.anchor);
     if(ray.ray.intersectsBox(area)){activateRoom();return;}
   }
   let hallTarget=null,hit=Infinity;
   for(const p of campus.portals){
     if(!Number.isFinite(p.doorX)||!Number.isFinite(p.doorZ))continue;
     const dot=ray.ray.direction.x*p.normalX+ray.ray.direction.z*p.normalZ;
     if(dot>-.03)continue;
     const t=((p.doorX-ray.ray.origin.x)*p.normalX+(p.doorZ-ray.ray.origin.z)*p.normalZ)/dot;
     if(t<0||t>34||t>=hit)continue;
     const q=ray.ray.at(t,new T.Vector3());
     const sideways=(q.x-p.doorX)*p.normalZ-(q.z-p.doorZ)*p.normalX;
     if(q.y>=.02&&q.y<=4.35&&Math.abs(sideways)<(p.width||2.2)*.81){hallTarget=p;hit=t;}
   }
   if(hallTarget||ray.ray.intersectPlane(ground,target)){
     const goal=hallTarget||target;
     if(Math.hypot(goal.x-pos.x,goal.z-pos.z)<42){
       plan(goal,hallTarget);
     }
   }
 }
});
function retireLensFixedPress(){
 if(!drag?.lensFixed)return;
 const id=drag.id;drag=null;root.classList.remove('rotating');
 if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
}
function lensFixedHit(r,pointer){
 if(r?.stationId!=='physics-lens'||r!==physicalRoom||!pointer||!closeToBench()||
   !r.controls||r.controls.element.hidden||roomTransit||path.length||inspectionRoom||busy())return false;
 const parts=r.stage?.parts;if(!parts?.lens||!parts.rail)return false;
 const solid=hit=>{
   const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
   return o.isMesh&&worldVisible(o)&&m?.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&
     !(m.alphaTest>0&&(m.map||m.alphaMap));
 };
 // The fixed lens carrier and guide are the installed triangles, not a
 // full-table target. Opaque nearer apparatus can still own its own hit.
 const hit=pointer.intersectObjects([parts.lens,parts.rail],true).find(solid);
 if(!hit)return false;
 const far=pointer.far;
 try{
   pointer.far=Math.min(far,hit.distance+1e-7);
   return pointer.intersectObject(scene,true).find(solid)?.object===hit.object;
 }finally{pointer.far=far;}
}
// The filter stand foot is solid furniture, not a ground-navigation hole.
function filterStandFootOwnsClick(r,pointer){
 const owner=r?.labName==='过滤'?r:r?.otherStation;
 const foot=owner?.labName==='过滤'&&owner.door===r?.door?owner.stage?.root?.getObjectByName?.('iron stand foot'):null;
 if(!foot?.isMesh||!worldVisible(foot)||!pointer.intersectObject(foot,false).length)return false;
 const visibleMaterial=hit=>{
  const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
  return o.isMesh&&worldVisible(o)&&m?.visible&&(!m.transparent||m.opacity>0)?m:null;
 };
 const first=pointer.intersectObject(scene,true).find(hit=>{
   const m=visibleMaterial(hit);return m&&!m.transparent&&m.depthWrite;
 });
 if(first?.object!==foot)return false;
 // A real cup in front is still actionable, but none behind the metal is.
 return !closeToBench()||!pointer.intersectObjects(r.stage?.pickables??[],true)
   .some(hit=>hit.distance<first.distance&&visibleMaterial(hit));
}
// A clear aisle still walks, but a tap on the real anatomy table must
// not route the lesson through a metal leg to invisible floor behind it.
function digestiveStandOwnsClick(r,pointer){
 const stand=r?.stationObject;
 if(r?.stationId!=='science-digestive'||r.controls?.element.hidden!==false||
    !closeToBench()||stand?.parent!==scene)return false;
 const solid=hit=>{
  const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
  return o.isMesh&&worldVisible(o)&&m?.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent;
 };
 const candidate=pointer.intersectObject(stand,true).find(solid);
 if(!candidate)return false;
 const far=pointer.far;
 try{
  pointer.far=Math.min(far,candidate.distance+1e-6);
  return pointer.intersectObject(scene,true).find(solid)?.object===candidate.object;
 }finally{pointer.far=far;}
}
function worldVisible(node){
 for(let p=node;p;p=p.parent)if(p.visible===false)return false;
 return true;
}
function resize(){
 cupHeightCancel();
 retireHeatEnds();
 if(digestivePlay||digestivePlayDraw)stopDigestivePlay();
 if(cubePlayback||cubePlayDraw)stopCubePlayback();
 if(microscopeNear?.owns(physicalRoom))microscopeNear.park('resize',{resize:true});
 stopPrismScreen();stopMicroscopeTraverse();microscopeInspection?.park('resize');
 circuitCompare?.close("窗口尺寸变化，返回原台");
 cancelOpticalFinder();
 thermalArea?.cancelFinder();condensationHall?.cancelDirectoryResume();condensationHall?.cancelFinder();
 retireSlitFinder();
 crystalArea?.cancelFinder();
 if(lensRecordHost||physicalRoom?.stationId==='physics-lens')retireLensRecord(physicalRoom);
 if(leftPorcelainInputOwned())leftPorcelainStop('resize');
 if(massTicket||massPending)massStop('resize');
 weakAcidHall?.resize();
 moleculeHall?.cancelPointer();moleculeHall?.revoke();
 reliabilityFinderCancel();reliabilityHall?.adjustLayout();
 cellFinderCancel();
 if(crystalArea?.claimed()){
   crystalArea.retire();
   if(crystalArea?.owns()&&renderer){
     const r=root.getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<680?1.4:1.8));
     renderer.setSize(Math.max(1,r.width),Math.max(1,r.height),false);camera.aspect=Math.max(1,r.width)/Math.max(1,r.height);camera.updateProjectionMatrix();return;
   }
 }
 if(thermalArea?.claimed()){
   thermalArea.retire();
   if(thermalArea?.owns()&&renderer){
     const r=root.getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<680?1.4:1.8));
     renderer.setSize(Math.max(1,r.width),Math.max(1,r.height),false);camera.aspect=Math.max(1,r.width)/Math.max(1,r.height);camera.updateProjectionMatrix();return;
   }
 }
 transformerDisplay?.adjustLayout();inductionHall?.adjustLayout();
 invalidateOpticalHall();
 retireScienceHereDraw();
 physicsSoundHall?.adjustLayout();physicsInclineHall?.adjustLayout();physicsPendulumHall?.adjustLayout();physicsAccelerationHall?.adjustLayout();physicsBuoyancy?.adjustLayout();biologyLeaf?.adjustLayout();biologyCell?.adjustLayout();
 if(cubeNear){clearCubeNearPress();cubeFoldDraw=null;}
 if(fractionView)invalidateFraction();if(circleView)invalidateCircle();
 const front=physicalRoom,eye=front?.frontSeatedEye;
 // Relayout may maintain the authored cold-front sight only while the
 // visitor still owns exactly that unturned seat. Manual looking and a
 // held pointer must never be appropriated by a viewport change.
 if(eye&&eye.x===pos.x&&eye.z===pos.z&&yaw===eye.yaw&&pitch===eye.pitch&&
    !drag&&!screenDrag&&!roomTransit&&!path.length&&front.controls?.element.hidden===false){
   const seat=front.view;
   if(seat.x===eye.seatX&&seat.z===eye.seatZ&&
      !['arrowup','arrowdown','arrowleft','arrowright'].some(k=>keys.has(k)))pitch=eye.pitch=front.pitch;
 }
 cancelCircuitInspect(false);
 physicsCircuit?.suspend();
 stopDigestiveRear();
 cancelStir('resize');cancelSeedView();stopDayPlayback();dayInspection(physicalRoom)?.resize();heatInspection()?.resize();cancelForceTouch();forceInspection()?.resize();
 cancelHeatRepeat();retireHeatRecords(heatHallStation);
 abortPaperDrag();clearScreenDrag();retireLensFixedPress();if(!renderer)return;
 if(inspectionRoom)inspectionDirty=true;
 // Continue our viewport-sized lens through the same landscape seat, but
 // never carry a Stir crop into a different orientation or lesson.
 const r=root.getBoundingClientRect(),stirWide=!digestiveRear&&stirShortViewport()&&stirRuntime&&physicalRoom===stirStation&&closeToBench();
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<680?1.4:1.8));
 renderer.setSize(Math.max(1,r.width),Math.max(1,r.height),false);
 camera.aspect=Math.max(1,r.width)/Math.max(1,r.height);
 if(!stirWide){
   const m=physicalRoom,math=m?.stationId==='math'&&m.controls?.element.hidden===false&&closeToBench()&&!roomTransit;
   const lens=math?mathPortraitLens(m.stationId,r.width,camera.aspect,m.door.toLocal(pos).z):null;
   camera.fov=reliabilityHall?.fovFor(physicalRoom,camera.aspect)??lens?.fov??(r.width<680?68:61);
   // A resized, still-open cube must fit the new viewport on its first
   // resubmitted draw; a wide resize restores the original optical axis.
   if(math)camera.filmOffset=lens?lens.shift*camera.getFilmWidth():0;
 }
 camera.updateProjectionMatrix();
 if(stirWide)stirApplyWalkCrop(stirRuntime,camera,r);else stirReleaseWalkCrop(stirRuntime,camera);
 if(physicalRoom?.controls?.setReaderView)refreshSensorReader(physicalRoom);
 if(physicalRoom?.controls?.setSampleReader)refreshWaterProbe(physicalRoom);
 if(physicalRoom?.controls?.setFilterLook)refreshFilterLook(physicalRoom);
 if(physicalRoom?.controls?.setScreenObservation)refreshLensScreenView(physicalRoom);
 if(physicalRoom?.controls?.setReceiverObservation)refreshPrismReceiver(physicalRoom);
 if(physicalRoom?.controls?.setPairObservation)refreshEarthPair(physicalRoom);
 if(physicalRoom?.controls?.setRulerObservation)refreshFrontRuler(physicalRoom);
 if(physicalRoom?.labName==='酸碱滴定')refreshTitrationLevel(physicalRoom);
 if(directory.open&&!lab.open)restartFinderPreview();
}
function simulate(t){
 requestAnimationFrame(simulate);
 if(drag?.paper?.jointLift?.ticket&&jointLiftScope(physicalRoom,drag.paper.jointLift)!==drag.paper.jointLift.j)abortPaperDrag();
 if(campus?.waterBench?.joint?.liftReturning?.()&&!jointLiftScope(physicalRoom))campus.waterBench.joint.cancelLiftReturn();
 if(mathRadiusVisit?.draw()){$('enter-hall').hidden=true;last=null;return;}
 if(biologyCirculation&&!biologyCirculation.healthy()){
   const failed=biologyCirculation,trip=physicalRoom?.earthTrip;
   if(trip&&failed.connected(physicalRoom,trip.to)){if(!cancelTravel())abandonEarthTrip(true);}
   if(failed.owns(physicalRoom)){failed.depart();stopRoute();physicalRoom=roomMap.get('biology');roomTransit=false;}
   failed.dispose();biologyCirculation=null;
 }
 if(biologyCirculation?.active()&&biologyCirculation.nearDraw(t)){$('enter-hall').hidden=true;$('stop-travel').hidden=true;last=null;return;}
 if(moonHall?.active()&&moonHall.draw(t)){const enter=$('enter-hall');enter.hidden=true;$('stop-travel').hidden=true;last=null;return;}
 if(digestivePlay&&!digestivePlayScope(digestivePlay.room))stopDigestivePlay();
 if(cubePlayback&&!cubePlayScope(cubePlayback.room))stopCubePlayback();
 if(heatHallStation?.session?.repeating?.()){
  if(heatRepeatDraw||!heatRecordScope(heatHallStation,true)||heatRepeatAt!==null&&(t<heatRepeatAt||t-heatRepeatAt>160))cancelHeatRepeat();
  else if(heatRepeatAt===null)heatRepeatAt=t;
 }
 if(opticalFinderPending&&slitFinderPending){cancelOpticalFinder();retireSlitFinder();}
 if(opticalFinderPending){const q=opticalFinderPending;if(q.attempted||busy()||document.activeElement!==root||!opticalFinderMatches(q,q.surface.frame))opticalFinderPending=null;else q.attempted=true;}
 if(opticalFinderMenu&&directory.open&&!opticalFinderMatches(opticalFinderMenu,opticalFinderMenu.surface.frame))opticalFinderMenu=null;
 crystalArea?.finderFrame();thermalArea?.finderFrame();reliabilityFinderFrame();cellFinderFrame();
 if(massDraw())return;
 if(leftPorcelainDraw())return;
 if(circuitCompare?.active){
   const p=circuitCompare.prepare();
   if(p){try{renderer.render(scene,p.cam);circuitCompare.present(p);}catch(_){circuitCompare.close("同帧渲染失败，返回原台");}}
   last=null;return;
 }
 circuitCompare?.updateEntry();
 if(leftPorcelain?.snapshot().phase==='handback'&&physicalRoom!==weakAcidHall?.station)leftPorcelain.departed();
 if(massPending&&(!massPendingValid()||++massPending.attempts>4))massCancelPending();
 condensationHall?.sync();
 if(renderer&&thermalArea?.tick(t))return;
 if(renderer&&crystalArea?.tick(t))return;
 const lastBathDraw=bathDialDraw;bathDialDraw=null;
 weakAcidHall?.updateNav(); reliabilityHall?.updateNav();physicsSoundHall?.updateNav();physicsInclineHall?.updateNav();physicsPendulumHall?.updateNav();physicsAccelerationHall?.updateNav();transformerDisplay?.updateNav();inductionHall?.updateNav();physicsBuoyancy?.updateNav();biologyLeaf?.updateNav();biologyCell?.updateNav();
 if(drawCircuitInspect())return;
 if(circuitInspectButton)circuitInspectButton.hidden=!circuitInspectFlag||!circuitSeated()||!physicsCircuit?.state();
 if(finderPreview?.active&&!finderPreviewValid(finderPreview))retireFinderPreview(false);
 if(directory.open&&scienceHereDraw){
   const r=scienceHereDraw.r,item=catalog?.items?.find(x=>scienceHereCatalog(x,r));
   if(!item||!scienceHereReady(item,r))retireScienceHereDraw();
 }
 if(!renderer||document.hidden||busy()){retireCubeSwap(roomMap.get('math'));biologyCirculation?.depart();physicsCollisionHall?.suspend();if(placeValueRoom)closePlaceValue(placeValueRoom);if(dayPlayback)stopDayPlayback();if(microscopeNear?.owns(physicalRoom))microscopeNear.park('unavailable');microscopeInspection?.park('unavailable');weakAcidHall?.suspend();weakAcidMount?.revoke();moleculeSuspend();reliabilityHall?.suspend();reliabilityMount?.revoke();physicsSoundHall?.suspend();physicsInclineHall?.suspend();physicsPendulumHall?.suspend();physicsAccelerationHall?.suspend();transformerDisplay?.suspend();inductionHall?.deactivate();invalidateOpticalHall();opticalHall?.lab.leaveNear();physicsBuoyancy?.suspend();biologyLeaf?.suspend();biologyCell?.suspend();if(fractionView)closeFractionView();if(circleView)closeCircleView();if(cubeNear)cancelCubeNear();if(titrationPress)stopTitrationPress();if(inspectionRoom?.cockNear||inspectionRoom?.galvLooking)endBenchInspection();if(galvanicHall?.station===physicalRoom)galvanicHall.revoke();titrationValveReceipt=null;physicsCircuit?.suspend();stopDigestiveRear();cancelStir('hidden-or-menu');if(seedRuntime&&(seedRuntime.inspector.active()||seedPress||seedRuntime.pointerFrame))cancelSeedView();if(inspectionRoom)inspectionDirty=true;last=null;return;}
 if(physicsCollisionHall?.near){physicsCollisionHall.draw(t);last=null;return;}
 if(microscopeInspection?.draw(t)){last=null;return;}
 if(weakAcidHall?.near){
   if($('destinations').open)weakAcidHall.suspend();
   else{const t=weakAcidHall.prepareNear();
     if(t){try{renderer.render(scene,camera);weakAcidHall.presentNear(t);}catch(error){weakAcidHall.suspend();throw error;}last=null;return;}
     if(weakAcidHall.near){last=null;return;}}
 }
 if(reliabilityHall?.near){
   if($('destinations').open)reliabilityHall.suspend();
   else{const ticket=reliabilityHall.prepareNear();
     if(ticket){try{renderer.render(scene,camera);reliabilityHall.presentNear(ticket);}catch(error){reliabilityHall.suspend();throw error;}
       last=null;return;}
     if(reliabilityHall.near){last=null;return;}}
 }
 if(condensationHall?.near){
   const ticket=condensationHall.prepareNear();
   if(ticket){try{renderer.render(scene,camera);condensationHall.present(ticket);}catch(error){condensationHall.suspend();throw error;}
     const enter=$('enter-hall');if(!enter.hidden&&document.activeElement===enter)root.focus({preventScroll:true});enter.hidden=true;last=null;return;}
   if(condensationHall.near){last=null;return;}
 }
 if(physicsSoundHall?.near){
   if($('destinations').open)physicsSoundHall.suspend();
   else{const token=physicsSoundHall.prepare(camera);
     if(token)try{renderer.render(scene,camera);physicsSoundHall.present(token);}catch(error){physicsSoundHall.suspend();throw error;}
     if(physicsSoundHall.near){const enter=$('enter-hall');if(!enter.hidden&&document.activeElement===enter)root.focus({preventScroll:true});enter.hidden=true;last=null;return;}}
 }
 if(physicsInclineHall?.near){
   const token=physicsInclineHall.prepareNear(t);
   if(token)try{renderer.render(scene,camera);physicsInclineHall.present(token);}catch(error){physicsInclineHall.suspend();throw error;}
   const enter=$('enter-hall');if(!enter.hidden&&document.activeElement===enter)root.focus({preventScroll:true});enter.hidden=true;last=null;return;
 }
 if(inductionHall?.active){
   const p=inductionHall.prepare(t);
   if(p){try{renderer.render(scene,p.cam);}catch(error){inductionHall.deactivate();throw error;}inductionHall.present(p);}
   if(inductionHall.active){const enter=$('enter-hall');if(!enter.hidden&&document.activeElement===enter)root.focus({preventScroll:true});enter.hidden=true;last=null;return;}
 }
 if(transformerDisplay?.active){
   const frame=transformerDisplay.prepare();
   if(frame){try{renderer.render(scene,frame.cam);}catch(error){transformerDisplay.suspend();throw error;}
     transformerDisplay.present(frame);last=null;return;}
   if(transformerDisplay.active){last=null;return;}
 }
 if(physicsPendulumHall?.near){
   if($('destinations').open)physicsPendulumHall.suspend();
   else {const p=physicsPendulumHall.prepare(camera,t);
     if(p){try{renderer.render(scene,p.cam);}catch(error){physicsPendulumHall.suspend();throw error;}physicsPendulumHall.present(p);last=null;return;}
     if(physicsPendulumHall.near){last=null;return;}}
 }
 if(physicsAccelerationHall?.near){
   if($('destinations').open)physicsAccelerationHall.suspend();
   else{
     const p=physicsAccelerationHall.prepare(camera,t);
     if(p){try{renderer.render(scene,p.cam);}catch(error){physicsAccelerationHall.suspend();throw error;}
       physicsAccelerationHall.present(p);last=null;return;}
     if(physicsAccelerationHall.near){last=null;return;}
   }
 }
 if(physicsBuoyancy&&(physicsBuoyancy.near||physicsBuoyancy.holding)){
   if($('destinations').open){physicsBuoyancy.suspend();}
   else{
     const pending=physicsBuoyancy.prepare(camera);
     if(pending){try{renderer.render(scene,pending.cam);}catch(error){physicsBuoyancy.suspend();throw error;}
       physicsBuoyancy.present(pending);last=null;return;}
     if(physicsBuoyancy.near){last=null;return;}
   }
 }
 if(biologyLeaf?.near){
   if($('destinations').open)biologyLeaf.suspend();
   else{
     const pending=biologyLeaf.prepare(camera);
     if(pending){try{renderer.render(scene,pending.cam);}catch(error){biologyLeaf.suspend();throw error;}
       biologyLeaf.present(pending);last=null;return;}
     if(biologyLeaf.near){last=null;return;}
   }
 }
 if(slitFrame(t))return;
 if(biologyCell?.near){
   if($('destinations').open)biologyCell.suspend();
   else{
     const pending=biologyCell.prepare(camera);
     if(pending){try{biologyCell.draw(pending);}catch(error){biologyCell.suspend();throw error;}
       biologyCell.present(pending);last=null;return;}
     if(biologyCell.near){last=null;return;}
   }
 }
 if(opticalNearFrame(t))return;
 if(stirNearDraw(t)||seedDraw(t)||forceDraw(t))return;
 if(heatHallStation?.heatRecords&&!heatRecordScope(heatHallStation)&&heatRecordDraw)retireHeatRecords(heatHallStation);
 const heat=heatInspection(),leavingHeat=heat?.active(),elapsed=last==null?0:Math.max(0,(t-last)/1000);
 if(heat){
   if(leavingHeat){
     const next=$('enter-hall');
     if(!next.hidden&&document.activeElement===next)root.focus({preventScroll:true});
     next.hidden=true;
   }
   const view=heat.frame(elapsed);
   if(view){
     tickHeatView(physicalRoom,elapsed);last=t;
     const seq=renderer.info?.render?.frame,gl=dayCanvasWitness(renderer);positionBenchControls();const ends=prepareHeatEnds(physicalRoom,view);let drawn=false;
     try{renderer.render(scene,view);drawn=true;}finally{finishHeatEnds(ends,drawn);}
     bathDrawn(physicalRoom,view,lastBathDraw,seq,gl);return;
   }
   if(leavingHeat){retireHeatEnds();keys.clear();last=null;} // Fall through to the unchanged walker draw this frame.
 }
 const day=dayInspection(physicalRoom);
 if(day){
   const time=last==null?0:Math.min(.12,(t-last)/1000);
   const view=day.frame(time);
   if(view){
     last=t;positionBenchControls();
     const display=renderer,origin=scene,gl=dayCanvasWitness(display),before=display.info?.render?.frame;
     const r=physicalRoom,dayDock=r.controls,subject=r.session.getState(),trial=prepareDayPlayback(r,t),
       dayJournal=dayDock?.journalBegin?.(view),dayPlay=dayDock?.beginPlay?.(view,subject,trial?.preview??subject);let returned=false;
     try{display.render(origin,view);returned=true;}
     finally{
       const drawn=returned&&dayDrawCommitted(display,origin,gl,before);
       if(drawn)dayImageOnCanvas=true;
       const playOK=dayDock?.endPlay?.(dayPlay,drawn)===true;
       finishDayPlayback(r,trial,playOK,t);
       day.rodPresented(view,r.session.getState(),drawn&&(!trial||playOK));dayDock?.journalEnd?.(dayJournal,drawn&&!trial);
       dayDock?.setPlayback?.({available:playOK&&!optionallyReduced.matches,running:dayPlayback?.room===r});
     }
     return;
   }
   if(dayPlayback?.room===physicalRoom)stopDayPlayback(physicalRoom);
 }
 if(inspectionRoom){
   const r=inspectionRoom;
   if(r===physicalRoom&&(closeToBench()||r.throughJointLooking)){
     const dtRead=last==null?0:Math.min(.38,Math.max(0,(t-last)/1000));last=t;
     // A held apparatus takes the next ordinary render pass, not a new
     // scene or a second clock. Keep the original walker pose unchanged.
     if(placeValueOwns(r)){if(placeValueVisit.draw())return;closePlaceValue(r);}
     else if(fractionView?.room===r){if(drawFraction(r,t)){if(fractionPresent(r))placeValueVisit?.retireImage();return;}}
     else if(circleView?.room===r){if(drawCircle(r,t)){if(circlePresent(r))placeValueVisit?.retireImage();return;}}
     else if(r.cubeLooking){if(drawCubeNear(r,dtRead))return;}
     else if(r===moleculeHall?.station&&r.moleculeLooking){if(drawMoleculeNear(t,r))return;}
     else if(r===galvanicHall?.station&&r.galvLooking){if(drawGalvanicNear(t,r))return;}
     else if(r.cockNear){if(drawTitrationValve(r,t))return;}
     else if(r.throughJointLooking){if(drawThroughJointLook(r))return;}
     else if(r.waterProbeLooking){
       // The same session and renderer provide both water and probe
       // readings. Near observation neither freezes nor invents samples.
       if(r.session.getState().running&&r.session.tick)paintRoom(r,r.session.tick(dtRead)||r.session.getState());
       const view=waterProbeView(r),display=renderer,origin=scene,gl=dayCanvasWitness(display),subject=r.session.getState();
       r.waterFaultSetup=null;
       if(view&&gl){
         const before=display.info?.render?.frame,sample=r.stage.sampleReaderSnapshot(),wanted=r.session.solutionFor(subject)?.groups?.feedback?.sensor;
         opticalBenchImageOnCanvas=true;
         const face=subject.t===0&&!subject.running?r.stage.readerFace:null;
         let submitted=false,triangles=null,oldBefore,oldAfter;
         if(face){
           oldBefore=face.onBeforeRender;oldAfter=face.onAfterRender;
           face.onBeforeRender=function(a,b,c,g,m){oldBefore?.apply(this,arguments);
             if(a===display&&b===origin&&c===view&&g===face.geometry&&m===face.material)triangles=display.info?.render?.triangles;};
           face.onAfterRender=function(a,b,c,g,m){oldAfter?.apply(this,arguments);
             if(a===display&&b===origin&&c===view&&g===face.geometry&&m===face.material&&
                Number.isFinite(triangles)&&display.info?.render?.triangles>triangles)submitted=true;triangles=null;};
         }
         try{
           display.render(origin,view);
           if(dayDrawCommitted(display,origin,gl,before)&&subject===r.session.getState()&&sample===r.stage.sampleReaderSnapshot()&&
              sample?.status===wanted?.status&&sample?.height===wanted?.height&&sample?.sampledAt===wanted?.sampledAt){
             const surf=submitted&&sensorSurface(display);
             if(surf&&surf.gl===gl)r.waterFaultSetup={state:subject,display,scene:origin,view,gl,frame:surf.frame,layout:surf.layout,
               face,geometry:face.geometry,material:face.material,map:face.material.map,position:face.geometry.attributes.position,index:face.geometry.index,
               pv:face.geometry.attributes.position.version,iv:face.geometry.index?.version,start:face.geometry.drawRange.start,count:face.geometry.drawRange.count,faceWorld:face.matrixWorld.clone(),world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
             inspectionDirty=false;r.waterProbeDraw=true;refreshWaterProbe(r,view);return;
           }
         }catch(_){/* No actual close-up was presented. Return to the seat. */}
         finally{if(face){face.onBeforeRender=oldBefore;face.onAfterRender=oldAfter;}}
       }
     }
     else if(r.sensorLooking){
       // Simulation must advance on the original clock. A lost paint
       // retains the last public receipt, not the physical/data clock.
       r.tickBenchAction?.(dtRead);
       const view=sensorReaderView(r),display=renderer,origin=scene,gl=dayCanvasWitness(display);
       if(view&&gl){
         const before=display.info?.render?.frame,receipt=sensorPanelFrame(r,display,origin,view);
         try{
           display.render(origin,view);
           if(dayDrawCommitted(display,origin,gl,before)){
             opticalBenchImageOnCanvas=true;inspectionDirty=false;
             if(!r.sensorReadDraw){r.sensorReadDraw=true;refreshSensorReader(r,view);}
             presentSensorPanel(receipt);return;
           }
         }catch(_){/* Not a presented sight line: restore the original room. */}
       }
     }else if(r.earthPairLooking){
       const view=earthPairView(r),display=renderer,origin=scene,gl=dayCanvasWitness(display),previous=r.opticalScreenDraw;
       if(view&&gl){
         if(!inspectionDirty&&previous?.gl===gl&&previous?.origin===origin&&previous.view===view)return;
         const before=display.info?.render?.frame;
         try{
           r.stage.updateVisibility(view);display.render(origin,view);
           if(dayDrawCommitted(display,origin,gl,before)){
             opticalBenchImageOnCanvas=true;inspectionDirty=false;r.opticalScreenDraw={origin,gl,view};
             refreshEarthPair(r,r.session.getState(),view);return;
           }
         }catch(_){/* A missing draw grants no ownership of a modeled view. */}
         r.stage.updateVisibility(camera);
       }
     }else if(r.lensLooking||r.prismLooking||r.frontLooking){
       if(r.lensLooking&&inspectionDirty)positionBenchControls();
       const view=r.lensLooking?lensScreenView(r):r.prismLooking?prismReceiverView(r):frontRulerView(r,r.session.getState(),r.frontSectionLooking===true),display=renderer,origin=scene,
         gl=dayCanvasWitness(display),lastDraw=r.opticalScreenDraw;
       if(view&&gl&&(r.prismLooking||r.frontLooking||r.stage?.drawScreenObservation)){
         const prism=r.prismLooking===true,prismSurface=prism?forceReadSurface(display):null;
         if(!inspectionDirty&&lastDraw?.gl===gl&&lastDraw?.origin===origin&&
            lastDraw.world.equals(view.matrixWorld)&&lastDraw.lens.equals(view.projectionMatrix)&&
            (!prism||r.stage.validDetectorPresentation?.(lastDraw.prismProof,display,origin,view,prismSurface))){
          if(r.lensLooking&&!r.session.getState().receiver.exactPlane&&
             !r.stage.validSoftScreen?.(r.session.getState(),display,origin,view))return endBenchInspection();
          if(r.frontLooking&&r.frontSwitchPresented!==frontNearPresented(r))refreshFrontRuler(r);
          return;
         }
         const before=display.info?.render?.frame,
          liftDraw=r.frontLooking&&typeof frontLiftFrame==='function'?frontLiftFrame(r,view,true,display,origin):null;
         try{
           let prismProof=null,lensPresented=true;
           if(r.lensLooking){
             const subject=r.session.getState(),result=r.stage.drawScreenObservation(()=>display.render(origin,view),
               {renderer:display,scene:origin,camera:view,surface:()=>forceReadSurface(display)});
             lensPresented=inspectionRoom===r&&r.lensLooking&&subject===r.session.getState()&&
               (subject.receiver.exactPlane?result!==false:result===true);
           }
           else if(prism)prismProof=r.stage.drawDetectorPresented?.(display,origin,view,prismSurface);
           else display.render(origin,view);
           const prismPresented=!prism||inspectionRoom===r&&r.prismLooking===true&&
             r.stage.validDetectorPresentation?.(prismProof,display,origin,view,forceReadSurface(display));
           if(dayDrawCommitted(display,origin,gl,before)&&prismPresented&&lensPresented){
             opticalBenchImageOnCanvas=true;inspectionDirty=false;
             r.opticalScreenDraw={origin,gl,world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone(),...(prism?{prismProof}:{})};
             if(liftDraw){presentFrontLift(liftDraw);refreshFrontRuler(r);}return;
           }
         }catch(_){/* Keep the ordinary room path and restore its ray illustration. */}
       }
     }else if(r.titrationReading){
       const view=titrationLevelView(r),display=renderer,origin=scene,gl=dayCanvasWitness(display),previous=r.titrationDraw;
       if(view&&gl){
         if(!inspectionDirty&&previous?.gl===gl&&previous?.origin===origin&&
            previous.world.equals(view.matrixWorld)&&previous.lens.equals(view.projectionMatrix))return;
         const before=display.info?.render?.frame;
         try{
           display.render(origin,view);
           if(dayDrawCommitted(display,origin,gl,before)){
             titrationImageOnCanvas=true;inspectionDirty=false;
             const next=$('enter-hall');if(!next.hidden&&document.activeElement===next)root.focus({preventScroll:true});next.hidden=true;
             r.titrationDraw={origin,gl,world:view.matrixWorld.clone(),lens:view.projectionMatrix.clone()};
             refreshTitrationLevel(r,view);return;
           }
         }catch(_){/* A dead canvas never authorizes a changed view. */}
       }
     }else if(r.filterLooking){
       const display=renderer,origin=scene,subject=r.session.getState(),stage=r.stage.root;
       positionBenchControls();const before=forceReadSurface(display),layout=filterLookLayout(r);
       if(!inspectionDirty&&filterLookPresented(r,before,layout))return;
       r.filterLookDraw=null;
       const view=before&&stage?.parent&&origin.getObjectById(stage.id)===stage&&worldVisible(stage)&&filterLookView(r,subject);
       if(view){
         const world=view.matrixWorld.clone(),lens=view.projectionMatrix.clone();
         // An attempted near draw may replace the image even if its receipt
         // fails. Do not hand through an unconfirmed walker view.
         filterImageOnCanvas=opticalBenchImageOnCanvas=true;
         try{display.render(origin,view);
           const after=forceReadSurface(display);
           if(after&&after.gl===before.gl&&after.layout===before.layout&&after.frame>before.frame&&
              filterLookLayout(r)===layout&&subject===r.session.getState()&&stage===r.stage.root&&origin.getObjectById(stage.id)===stage&&worldVisible(stage)&&world.equals(view.matrixWorld)&&lens.equals(view.projectionMatrix)&&
              dayDrawCommitted(display,origin,before.gl,before.frame)){
             r.filterLookDraw={display,origin,stage,state:subject,gl:after.gl,frame:after.frame,surface:after.layout,layout,eye:view,world,lens};
             inspectionDirty=false;const next=$('enter-hall');if(!next.hidden&&document.activeElement===next)root.focus({preventScroll:true});next.hidden=true;
             refreshFilterLook(r,subject);return;
           }
         }catch(_){/* Stay honest about the undelivered close-up. */}
       }
     }else if(!inspectionDirty)return;
     else if(updateBenchInspection(r,r.session.getState().view)){
       r.stage?.updateVisibility?.(inspectionCamera);positionBenchControls();
       const display=renderer,origin=scene,gl=dayCanvasWitness(display),before=display.info?.render?.frame;
       display.render(origin,inspectionCamera);
       const measured=Number.isFinite(before)&&Number.isFinite(display.info?.render?.frame),
         drawn=measured&&dayDrawCommitted(display,origin,gl,before);
       if(drawn&&r.inspectBench)cupPaperOnCanvas=true;
       // A skipped draw may be retried. Compatibility hosts without
       // renderer-frame accounting keep the original control path.
       inspectionDirty=measured&&!drawn;return;
     }
   }
   endBenchInspection();
 }
 if(path.hallDoorTrip&&!hallDoorTripScope(path.hallDoorTrip))cancelTravel();
 const requested=path.finderJourney?.journey;
 const relay=path.finderJourney?.phase==='exit'&&requested?.via;
 if(requested&&(!sharedChemTargetMounted(requested.base)||!sharedChemTargetMounted(requested.station)||
   relay&&(physicalRoom!==requested.from||physicalRoom?.door.rects!==relay.hull||
     relay.prism!==roomMap.get('physics')||!physicsCollisionHall?.healthy(physicalRoom,relay.prism))||
   requested.itemId===flowerFinderItem.id&&(!finderFlowerMounted(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.itemId==='circulation'&&(!biologyCirculation?.target(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.itemId==='moon-phase'&&(!moonHall?.target(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.itemId==='crystal-sharing'&&(!finderCrystalTarget(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.itemId==='boiling-water'&&(!finderThermalTarget(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   (requested.itemId==='liquid-pressure'||requested.itemId==='buoyancy-measure')&&(!finderPressureTarget(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.massGuide&&!finderMassGuideTarget(requested)||
   requested.porcelainGuide&&(!finderPorcelainTarget(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   circuitGuideId(requested.itemId)&&(!finderTransformerTarget(requested)||document.hidden||document.hasFocus?.()===false||!stirCanvasContext(renderer))||
   requested.itemId==='double-slit'&&!finderSlitTarget(requested)||
   requested.itemId==='stir-dissolve'&&!finderStirTarget(requested)||
   requested.itemId==='spring-force-read'&&!finderForceTarget(requested)||
   requested.itemId==='heat-rail'&&!finderHeatTarget(requested)))haltFinderJourney(requested);
 if(reliabilityHall&&!reliabilityHall.healthy()){
   const failed=reliabilityHall,oldRoom=failed.room,trip=physicalRoom?.earthTrip;
   if(trip&&failed.connected(physicalRoom,trip.to)){if(!cancelTravel())abandonEarthTrip(true);}
   // A retired apparatus must not leave a phantom obstacle or a fake station.
   // Keep the original information room and its original collision hull.
   if(physicalRoom===failed.station){deactivateRoom(false);stopRoute();physicalRoom=oldRoom;roomTransit=false;}
   failed.dispose();reliabilityHall=null;reliabilityMount?.dispose();reliabilityMount=null;
 }
 if(physicsSoundHall&&!physicsSoundHall.healthy()){
   const failed=physicsSoundHall,trip=physicalRoom?.earthTrip;
   if(trip&&failed.connected(physicalRoom,trip.to)){if(!cancelTravel())abandonEarthTrip(true);}
   if(physicalRoom===failed.station){deactivateRoom(false);stopRoute();physicalRoom=failed.home&&failed.mounted(failed.home)?failed.home:roomMap.get('physics');roomTransit=false;}
   failed.dispose();physicsSoundHall=null;if(physicsSoundMount?.dispose())physicsSoundMount=null;
 }
 if(physicsInclineHall&&!physicsInclineHall.healthy()){
   // The visit cannot survive a lost real table or shared hull. A pending
   // handoff still belongs to its original station, never to an empty seat.
   const failed=physicsInclineHall,trip=physicalRoom?.earthTrip;
   if(trip&&failed.connected(physicalRoom,trip.to)){if(!cancelTravel())abandonEarthTrip(true);}
   if(physicalRoom===failed.station){deactivateRoom(false);stopRoute();physicalRoom=failed.home&&failed.mounted(failed.home)?failed.home:roomMap.get('physics');roomTransit=false;}
   failed.dispose();physicsInclineHall=null;if(physicsInclineMount?.dispose())physicsInclineMount=null;
 }
 const pendTrip=physicalRoom?.earthTrip;
 if(pendTrip&&physicsPendulumHall?.connected(physicalRoom,pendTrip.to)&&!physicsPendulumHall.healthy(physicalRoom,pendTrip.to)){
   if(physicsPendulumHall.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const cartFinderTrip=physicalRoom?.earthTrip?.cartFinder;
 if(cartFinderTrip&&(cartFinderTrip.renderer!==renderer||cartFinderTrip.scene!==scene||!cartFinderTrip.gl||
    cartFinderTrip.gl!==stirCanvasContext(renderer)||cartFinderTrip.door!==physicalRoom?.door||
    cartFinderTrip.rects!==physicalRoom?.door.rects||!forceReadSurface(renderer)||!lensRecordCanvasVisible()||
    document.hasFocus?.()===false||(!physicsAccelerationHall?.healthy(physicalRoom,physicalRoom?.earthTrip?.to)&&
      physicalRoom?.anchor&&scene?.getObjectById(physicalRoom.anchor.id)===physicalRoom.anchor&&
      physicalRoom?.stage?.root&&scene?.getObjectById(physicalRoom.stage.root.id)===physicalRoom.stage.root&&worldVisible(physicalRoom.stage.root))))cancelCartFinderTrip();
 const cartTrip=physicalRoom?.earthTrip;
 if(cartTrip&&physicsAccelerationHall?.connected(physicalRoom,cartTrip.to)&&!physicsAccelerationHall.healthy(physicalRoom,cartTrip.to)){
   if(physicsAccelerationHall.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const collisionTrip=physicalRoom?.earthTrip;
 if(collisionTrip&&physicsCollisionHall?.connected(physicalRoom,collisionTrip.to)&&!physicsCollisionHall.healthy(physicalRoom,collisionTrip.to)){
   if(physicsCollisionHall.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const buoyTrip=physicalRoom?.earthTrip;
 if(buoyTrip&&physicsBuoyancy?.connected(physicalRoom,buoyTrip.to)&&!physicsBuoyancy.healthy(physicalRoom,buoyTrip.to)){
   if(physicsBuoyancy.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const leafFinderTrip=physicalRoom?.earthTrip?.leafFinder;
 if(leafFinderTrip&&(leafFinderTrip.renderer!==renderer||leafFinderTrip.scene!==scene||!leafFinderTrip.gl||
    leafFinderTrip.gl!==stirCanvasContext(renderer)||leafFinderTrip.door!==physicalRoom?.door||
    leafFinderTrip.rects!==physicalRoom?.door.rects||!forceReadSurface(renderer)||!lensRecordCanvasVisible()||
    document.hasFocus?.()===false))cancelLeafFinderTrip();
 const leafTrip=physicalRoom?.earthTrip;
 if(leafTrip&&biologyLeaf?.tripOwns(physicalRoom,leafTrip.to)&&!biologyLeaf.healthy(physicalRoom,leafTrip.to)){
   if(biologyLeaf.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const cellFinderTrip=physicalRoom?.earthTrip?.cellFinder;
 if(cellFinderTrip&&(cellFinderTrip.cell!==biologyCell||cellFinderTrip.renderer!==renderer||cellFinderTrip.scene!==scene||
    cellFinderTrip.gl!==stirCanvasContext(renderer)||cellFinderTrip.door!==physicalRoom?.door||cellFinderTrip.rects!==physicalRoom?.door.rects||
    cellFinderTrip.geometry!==finderGeometryStamp()||!forceReadSurface(renderer)||!lensRecordCanvasVisible()||document.hasFocus?.()===false))cancelCellFinderTrip();
 const cellTrip=physicalRoom?.earthTrip;
 if(cellTrip&&biologyCell?.tripOwns(physicalRoom,cellTrip.to)&&!biologyCell.healthy(physicalRoom,cellTrip.to)){
   if(biologyCell.mounted(physicalRoom)){if(!cancelTravel())abandonEarthTrip(true);}
   else{deactivateRoom(false);path=[];destination=null;roomTransit=false;keys.clear();if(routeMark)routeMark.visible=false;abandonEarthTrip(false);}
 }
 const activeTrip=physicalRoom?.earthTrip,hull=activeTrip?.hull,
   activeScience=hull?physicalRoom?.scienceRouting:null,weakTrip=activeTrip&&weakAcidHall?.connected(physicalRoom,activeTrip.to);
 if(activeTrip&&activeTrip.route!==path)abandonEarthTrip(true);
 else if(hull&&biologyCirculation?.connected(physicalRoom,activeTrip.to)&&!biologyCirculation.healthy(physicalRoom,activeTrip.to))cancelTravel();
 else if(hull&&moonHall?.connected(physicalRoom,activeTrip.to)&&!moonHall.healthy(physicalRoom,activeTrip.to))cancelTravel();
 else if(hull&&(physicalRoom.door!==hull.door||activeTrip.to.door!==hull.door||hull.door.rects!==hull.rects||
   (weakTrip?!weakAcidHall.healthy(physicalRoom,activeTrip.to):activeScience&&!activeScience.connected(physicalRoom,activeTrip.to))))cancelTravel();
 else if(hull&&!sharedChemTargetMounted(activeTrip.to)){
   const journey=path.finderJourney?.journey;
   if(journey)haltFinderJourney(journey);else cancelTravel();
 }
 // A held knife still needs the ordinary circuit draw receipt; other instruments own their special pass.
 if(screenDrag?.plan.kind==='prismScreen'){last=t;drawPrismScreenHeld(screenDrag);return;}
 if(screenDrag?.plan.kind==='microscopeSample'&&screenDrag.plan.pick.q.objective===4){last=t;drawMicroscopeSampleHeld(screenDrag);return;}
 if(screenDrag?.plan.kind==='microscopeTraverse'){last=t;drawMicroscopeTraverseHeld(screenDrag);return;}
 if(screenDrag?.plan.kind==='waterTarget'){last=t;drawWaterTargetHeld(screenDrag);return;}
 if(screenDrag?.plan.kind==='earthPlace'){last=t;drawEarthPlaceHeld(screenDrag);return;}
 if(screenDrag&&!['circuitKnife','galvanicTap'].includes(screenDrag.plan.kind)){
   last=t;
   // A changed hour restores both pins. Apply rear-side occlusion on held frames, too.
   if(screenDrag.plan.kind==='earthHour')screenDrag.station.stage?.updateVisibility?.(camera);
   const cubeHold=['cubeFace','cubeLayout'].includes(screenDrag.plan.kind)?cubeFoldFrame(screenDrag.station,camera,renderer,scene):null;
   renderer.render(scene,camera);if(cubeHold)presentCubeFold(cubeHold);return;
 }
 let dt=last==null?0:Math.min(.38,(t-last)/1000);last=t;
 yaw+=(Number(keys.has('arrowleft'))-Number(keys.has('arrowright')))*dt*1.75;
 pitch=Math.max(-1.1,Math.min(.92,pitch+(Number(keys.has('arrowup'))-Number(keys.has('arrowdown')))*dt*1.4));
 const f=Number(keys.has('w'))-Number(keys.has('s')), r=Number(keys.has('d'))-Number(keys.has('a'));
 let stirApproaching=false;
 if(f||r){
   cancelStir('manual-walk');
   if(!physicalRoom)for(const r of roomMap.values()){
     const q=r.door.toLocal(pos);
     if(Math.abs(q.x)<=.78&&q.z>=3.40&&q.z<=4.95){r.prepareNearby?.();physicalRoom=r;break;}
   }
   path=[];destination=null;roomTransit=false;routeMark.visible=false;
   const speed=inRoom()?2.75:keys.has('shift')?7.4:4.9, len=Math.hypot(f,r)||1;
   pos=motion.step(pos,{dx:dt*speed*(-Math.sin(yaw)*f+Math.cos(yaw)*r)/len,dz:dt*speed*(-Math.cos(yaw)*f-Math.sin(yaw)*r)/len},motionColliders(),campus.bounds,playerRadius);
   if(physicalRoom?.earthTrip)abandonEarthTrip(true);
 }else if(path.length){
   const speed=roomTransit?2.8:5.3;
   let budget=dt*speed;
   while(path.length&&budget>.001){
     if(activeTrip&&biologyCirculation?.connected(physicalRoom,activeTrip.to)&&!biologyCirculation.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     if(activeTrip&&moonHall?.connected(physicalRoom,activeTrip.to)&&!moonHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     const weakLeg=activeTrip&&weakAcidHall?.connected(physicalRoom,activeTrip.to);
     if(weakLeg&&!weakAcidHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     const reliabilityLeg=activeTrip&&reliabilityHall?.connected(physicalRoom,activeTrip.to);
     if(reliabilityLeg&&!reliabilityHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     const soundLeg=activeTrip&&physicsSoundHall?.connected(physicalRoom,activeTrip.to);
     if(soundLeg&&!physicsSoundHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     const inclineLeg=activeTrip&&physicsInclineHall?.connected(physicalRoom,activeTrip.to);
     if(inclineLeg&&!physicsInclineHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     if(activeTrip&&physicsPendulumHall?.connected(physicalRoom,activeTrip.to)&&!physicsPendulumHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     if(activeTrip&&physicsAccelerationHall?.connected(physicalRoom,activeTrip.to)&&!physicsAccelerationHall.healthy(physicalRoom,activeTrip.to)){
       cancelTravel();break;
     }
     if(activeTrip&&physicsCollisionHall?.connected(physicalRoom,activeTrip.to)&&!physicsCollisionHall.healthy(physicalRoom,activeTrip.to)){cancelTravel();break;}
     if(activeTrip&&biologyCell?.tripOwns(physicalRoom,activeTrip.to)&&!biologyCell.healthy(physicalRoom,activeTrip.to)){
       cancelTravel();break;
     }
     if(activeTrip&&biologyLeaf?.tripOwns(physicalRoom,activeTrip.to)&&!biologyLeaf.healthy(physicalRoom,activeTrip.to)){
       cancelTravel();break;
     }
     if(hull&&!sharedChemTargetMounted(activeTrip.to)){
       const journey=path.finderJourney?.journey;
       if(journey)haltFinderJourney(journey);else cancelTravel();
       break;
     }
     const next=path[0],vx=next.x-pos.x,vz=next.z-pos.z,d=Math.hypot(vx,vz);
     // The two local reliability seats retain the exact old camera point.
     // Consume the last centimetres through the real collision step, not
     // the generic early waypoint tolerance or a positional teleport.
     const doorLeg=path.hallDoorTrip;
     if(d<(doorLeg||weakLeg||inclineLeg||reliabilityLeg&&path.length===1?1e-7:.06)){path.shift();continue;}
     const allowance=Math.min(d,budget),portion=allowance/d;
     const aimStir=!!stirStation&&activeTrip?.to===stirStation&&activeTrip.route===path&&path.length<=2&&
       stirShortViewport()&&!optionallyReduced.matches;
     const want=Math.atan2(-vx,-vz);if(!aimStir&&!optionallyReduced.matches)yaw+=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw))*Math.min(1,dt*3.6);
     const move=motion.step(pos,{dx:vx*portion,dz:vz*portion},motionColliders(),campus.bounds,playerRadius);
     if((doorLeg||weakLeg||inclineLeg||reliabilityLeg)&&Math.hypot(move.x-(pos.x+vx*portion),move.z-(pos.z+vz*portion))>1e-6){pos=move;cancelTravel();break;}
     if((doorLeg||weakLeg||inclineLeg||reliabilityLeg&&path.length===1)&&Math.hypot(move.x-next.x,move.z-next.z)<1e-7){pos=move;path.shift();budget-=allowance;continue;}
     if(path.finderJourney&&!finderSamePoint(move,{x:pos.x+vx*portion,z:pos.z+vz*portion})){
       const {journey}=path.finderJourney;pos=move;haltFinderJourney(journey);break;
     }
     if(Math.hypot(move.x-pos.x,move.z-pos.z)<.00001){path=[];break;}
     pos=move;budget-=allowance;
     if(aimStir){
      // Look at the real apparatus during the checked approach, using the
      // adjacent aisle and the last leg. Aiming never owns or samples the lesson.
      const a=stirStation.anchor.getWorldPosition(new window.THREE.Vector3()),
        sx=pos.x-a.x,sz=pos.z-a.z,seat=stirStation.view,
        height=Math.tan(stirStation.pitch)*Math.hypot(seat.x-a.x,seat.z-a.z),
        aimPitch=path.length===1?stirStation.pitch:Math.atan2(height,Math.hypot(sx,sz));
      stirWalkAimStep({yaw:Math.atan2(sx,sz)+(stirStation.yawOffset||0),pitch:aimPitch},allowance/speed,1.10);
      stirApproaching=true;
     }
   }
   if(!path.length){
     routeMark.visible=false;
     const finderLeg=path.finderJourney;
     if(finderLeg)delete path.finderJourney;
     const doorTrip=path.hallDoorTrip;
     if(doorTrip){delete path.hallDoorTrip;finishHallDoorTrip(doorTrip);}
     else if(finderLeg?.phase==='exit'||finderLeg?.phase==='outside'||finderLeg?.phase==='crystal-island'||finderLeg?.phase==='transformer-seat'||finderLeg?.phase==='thermal-court'){
       if(!advanceFinderJourney(finderLeg,t))haltFinderJourney(finderLeg.journey);
     }else{
     let finderArrived=false;
     if(roomTransit){
       roomTransit=false;
       const trip=physicalRoom?.earthTrip;
       const reached=!trip||(trip.route===path&&Math.hypot(pos.x-trip.goal.x,pos.z-trip.goal.z)<.06&&roomReach(trip.to,pos));
       const missingTarget=!!trip?.hull&&(!sharedChemTargetMounted(trip.to)||biologyCirculation?.connected(physicalRoom,trip.to)&&!biologyCirculation.healthy(physicalRoom,trip.to)||moonHall?.connected(physicalRoom,trip.to)&&!moonHall.healthy(physicalRoom,trip.to)||weakAcidHall?.connected(physicalRoom,trip.to)&&!weakAcidHall.healthy(physicalRoom,trip.to)||reliabilityHall?.connected(physicalRoom,trip.to)&&!reliabilityHall.healthy(physicalRoom,trip.to)||physicsSoundHall?.connected(physicalRoom,trip.to)&&!physicsSoundHall.healthy(physicalRoom,trip.to)||physicsInclineHall?.connected(physicalRoom,trip.to)&&!physicsInclineHall.healthy(physicalRoom,trip.to)||physicsPendulumHall?.connected(physicalRoom,trip.to)&&!physicsPendulumHall.healthy(physicalRoom,trip.to)||physicsAccelerationHall?.connected(physicalRoom,trip.to)&&!physicsAccelerationHall.healthy(physicalRoom,trip.to)||physicsCollisionHall?.connected(physicalRoom,trip.to)&&!physicsCollisionHall.healthy(physicalRoom,trip.to)||biologyLeaf?.tripOwns(physicalRoom,trip.to)&&!biologyLeaf.healthy(physicalRoom,trip.to)||biologyCell?.tripOwns(physicalRoom,trip.to)&&!biologyCell.healthy(physicalRoom,trip.to)),arrivesBuoy=trip&&physicsBuoyancy?.connected(physicalRoom,trip.to),arrived=reached&&!missingTarget&&(!arrivesBuoy||physicsBuoyancy.healthy(physicalRoom,trip.to));
       if(trip){
         if(arrived){releaseSharedTripPress(physicalRoom);delete physicalRoom.earthTrip;delete physicalRoom.exitGuidance;physicalRoom=trip.to;}
         else abandonEarthTrip(true,missingTarget);
       }
       if(arrived&&closeToBench()){
         const r=physicalRoom;
         const target=r.anchor.getWorldPosition(new window.THREE.Vector3());
         const aim=Math.atan2(pos.x-target.x,pos.z-target.z)+(r.yawOffset||0);
         if(r===stirStation&&stirRuntime&&stirShortViewport()&&!optionallyReduced.matches)
          stirRuntime.walkAim={yaw:aim,pitch:r.pitch};
         else{yaw=aim;pitch=r.pitch;}
         if(r.labName==='冷锋与抬升'){
           const seat=r.view;
           // The ordinary route may stop just short of the center
           // line; compare real travel position and target separately.
           r.frontSeatedEye={x:pos.x,z:pos.z,seatX:seat.x,seatZ:seat.z,yaw,pitch};
         }
         const activated=activateRoom();
         // The marker belonged solely to the successfully completed original
         // shared-floor trip. The exact original fluid finder owns the fresh draw.
         const pressure=trip?.pressureFinder;
         if(pressure){
           delete trip.pressureFinder;
           if(activated&&r===physicsBuoyancy?.station&&pressure.renderer===renderer&&pressure.scene===scene&&
              pressure.gl&&stirCanvasContext(renderer)===pressure.gl&&pressure.door===r.door&&pressure.rects===r.door.rects&&
              (pressure.mode!=='buoyancy'||buoyancyPeerDonor(physicsBuoyancy))&&
              !document.hidden&&document.hasFocus?.()!==false&&!busy()&&!$('destinations').open)
             (pressure.mode==='buoyancy'?physicsBuoyancy.requestBuoyancyFinder():physicsBuoyancy.requestPressureFinder());
         }
         // Only a completed, explicitly entered hall owns this one-shot menu.
         // Canceling, replacing or walking off the route retires its marker.
         const entered=path.entryFinderHall;
         if(entered&&roomMap.get(entered)===r&&inRoom())openHall(entered,root);
         if(finderLeg)finderArrived=completeFinderJourney(finderLeg,r);
       }
     }
     if(finderLeg&&!finderArrived)haltFinderJourney(finderLeg.journey);
     if(destination){yaw=Math.atan2(pos.x-destination.doorX,pos.z-destination.doorZ);pitch=destination.id==='biology'?.24:0;}
     }
   }
 }
 opticalWalkMonitor();
 if(physicalRoom&&!roomTransit&&physicalRoom.door.toLocal(pos).z>(physicalRoom.door.releaseZ||5))deactivateRoom(true);
 const atBench=closeToBench();
 if(!atBench)deactivateRoom(false,true);
 const rr=physicalRoom;
 biologyCirculation?.navState();
 physicsCollisionHall?.updateNav();
 weakAcidHall?.updateNav(); reliabilityHall?.updateNav();physicsSoundHall?.updateNav();physicsInclineHall?.updateNav();physicsPendulumHall?.updateNav();physicsAccelerationHall?.updateNav();physicsBuoyancy?.updateNav();biologyLeaf?.updateNav();biologyCell?.updateNav();
 if(typeof campus!=='undefined')campus?.waterBench?.joint?.tick(dt);
 if(atBench)rr?.tickBenchAction?.(dt);
 if(atBench&&heatInspection(rr))tickHeatView(rr,elapsed);
 else if(atBench&&rr!==stirStation&&rr?.session?.getState().running&&rr.session.tick)paintRoom(rr,rr.session.tick(dt)||rr.session.getState());
 const available=inRoom()?null:motion.portalAt(pos,campus.portals,2.05);
 if(!available&&Math.hypot(pos.x-campus.start.x,pos.z-campus.start.z)>1.2&&$('place').textContent.endsWith('南入口'))$('place').textContent='科学广场 · 漫游';
 near=available;
 const hasBenchControls=atBench&&(condensationHall?.localActive(rr)||tableOwns(rr)||rr?.controls&&!rr.controls.element.hidden);
 let rearBox=null;
 if(rr?.stationId==='science-digestive'){
   rr.controls?.setDayShadowAvailable?.(!digestiveBolusHeld()&&!!digestiveDayTarget(rr));
   const b=rearBox=digestiveRearBox(rr);
   if(digestiveRear?.wants&&!b)stopDigestiveRear(rr);
   const active=digestiveRear?.room===rr&&digestiveRear?.wants&&digestiveRear?.ready;
   rr.controls?.setRear?.(!!b&&b.key!==rr.rearUnfit,active&&digestiveRear.mode!=='bolus');
   const bolusAllowed=rr.controls?.setBolus?.(!!b,active&&digestiveRear.mode==='bolus',b?b.bottom-b.top:0);
   if(bolusAllowed===false&&digestiveRear?.room===rr&&digestiveRear.wants&&digestiveRear.mode==='bolus')
     stopDigestiveRear(rr);
 }
 // Normal focused seating rechecks changed CSS without forcing a layout
 // measurement on every ordinary walking frame. Pressing always rechecks.
 if(rr?.controls?.setSampleReader&&!(t<rr.nextWaterProbeCheck)){
   rr.nextWaterProbeCheck=t+200;refreshWaterProbe(rr);
 }
 if(rr?.controls?.setReaderView&&!(t<rr.nextSensorReaderCheck)){
   rr.nextSensorReaderCheck=t+200;refreshSensorReader(rr);
 }
 if(rr?.controls?.setScreenObservation&&!(t<rr.nextScreenLayoutCheck)){
   rr.nextScreenLayoutCheck=t+180;refreshLensScreenView(rr);
 }
 if(rr?.labName==='酸碱滴定'&&!(t<rr.nextTitrationLayoutCheck)){
   rr.nextTitrationLayoutCheck=t+180;refreshTitrationLevel(rr);
 }
 const otherGeo=nearOtherGeo(),seatedCircuit=circuitOrdinarySeat();
 const circuitFrame=seatedCircuit?physicsCircuit.prepare():null;
 const priorKnife=circuitKnifeDraw;circuitKnifeDraw=null;
 if(!seatedCircuit&&rr===physicsCircuit?.station)physicsCircuit.suspend();
 const traveling=path.length>0;
 const next=!traveling&&atBench&&!roomTransit&&!otherGeo?
   (rr.scienceRouting?rr.scienceRouting.next(rr,pos,roomReach):rr.otherStation):null;
 const jointLookEntry=throughJointLookAvailable(rr),action=jointLookEntry?'看榫眼':traveling?'':biologyCirculation?.owns(rr)&&atBench?'观察血液循环':moonHall?.owns(rr)&&atBench?'观察月相':(typeof chemistryReturnRoute==='function'&&chemistryReturnRoute())?(rr===galvanicHall?.station?'返回原电池台':rr.labName==='过滤'?'返回过滤台':'返回滴定台'):otherGeo?'操作'+otherGeo.labName:circuitApproach()?'前往串联电路台':seatedCircuit?(physicsCircuit.state()?.label??'操作串联电路'):atBench&&(rr?.globeReach||rr?.transactionalTransfer||resumesMountedControls(rr))&&!hasBenchControls?'操作'+rr.labName:next?'前往'+next.labName:atBench&&!hasBenchControls?'操作'+rr.labName:!roomTransit&&near?'进入'+near.label:'';
 const place=rr?.exitGuidance?'先走到馆外广场，再选目的地':inRoom()?rr.name+' · '+(slitOwns(rr)?'双缝干涉':opticalOwns(rr)?'光路工坊':(condensationHall?.room===rr&&condensationHall.label)||rr.labName):near?'科学广场 · '+near.label+'门口':'科学广场 · '+(Math.hypot(pos.x-campus.start.x,pos.z-campus.start.z)<1.2?'南入口':'漫游');
 if($('place').textContent!==place)$('place').textContent=place;
 const enter=$('enter-hall'),enterText=$('enter-text');
 // When the mounted compact Earth controls are active, the same next
 // branch that produced the label can opt into its narrow route styling.
 const compactEarth=next&&hasBenchControls&&rr===roomMap.get('geography')&&
   next===rr.otherStation&&next.otherStation===rr&&next.labName==='冷锋与抬升'?
   rr.controls.element.getAttribute?.('data-earth-compact'):null;
 const earthNext=compactEarth==='read'||compactEarth==='adjust'?'cold-front':null;
 const priorEarthNext=enter.getAttribute?.('data-earth-next')??null;
 const newLabel=action&&enterText.textContent!==action;
 // Remove an obsolete semantic role first. Publish the new one only
 // after the corresponding label, in the same synchronous draw update.
 const retainNext=priorEarthNext===earthNext&&!newLabel;
 if(priorEarthNext!==null&&!retainNext)enter.removeAttribute?.('data-earth-next');
 const hideEnter=!action||digestiveBolusHeld();
 if(hideEnter&&document.activeElement===enter)root.focus({preventScroll:true});
 enter.hidden=hideEnter;
 if(newLabel)enterText.textContent=action;
 throughJointLookButton(jointLookEntry?'look':null);
 if(earthNext&&!retainNext)enter.setAttribute('data-earth-next',earthNext);
 if(!seatedCircuit&&(enter.getAttribute?.('data-circuit-control')??null)!==null){
   enter.removeAttribute('data-circuit-control');enter.removeAttribute('aria-pressed');enter.removeAttribute('aria-disabled');
 }
 const stop=$('stop-travel');
 if(stop){
   if(!traveling&&document.activeElement===stop)root.focus({preventScroll:true});
   stop.hidden=!traveling;
 }
 stirAdvanceSeatAim(stirRuntime,dt);
 const arrivalView=near?.id==='biology'&&destination?.id==='biology'&&!path.length;
 const mathSeated=atBench&&hasBenchControls&&rr.stationId==='math';
 // On the original, branded walk to this physical seat, make the optical
 // correction before enabling the native range. This neither moves the
 // walker/bench nor claims a different teaching view.
 const mathPreview=!optionallyReduced.matches&&rr?.stationId==='math'&&
    roomTransit&&path.ordinaryRoomEntry===true&&!drag?
    mathApproachLens(rr,innerWidth,camera.aspect,pos,path):null;
 const mathLens=mathSeated?mathPortraitLens(rr.stationId,innerWidth,camera.aspect,rr.door.toLocal(pos).z):mathPreview;
 // Keep the residual correction while freely walking, not once another
 // bench owns the seat or Digestive needs this Walker projection to return.
 const rear=digestiveRear,stirWalkOwns=!rear&&(!atBench||rr===stirStation);
 let rearPickNeedsHandoff=false;
 const stirWide=stirWalkOwns&&(stirApproaching||(atBench&&hasBenchControls&&rr===stirStation&&stirShortViewport()));
 const targetFov=stirWide?stirSeatFov:reliabilityHall?.fovFor(rr,camera.aspect)??mathLens?.fov??(atBench&&hasBenchControls&&rr.narrowFov&&innerWidth<680?rr.narrowFov:arrivalView?greenhouseArrivalFov:innerWidth<680?68:61);
 // An optical shift, not a yaw change: the raycaster sees the same projection
 // as the renderer, while movement still follows the original bench heading.
 const targetFilm=mathLens?mathLens.shift*camera.getFilmWidth():0;
 if(!stirWalkOwns)stirReleaseWalkCrop(stirRuntime,camera);
 if(rear&&camera.view?.enabled)camera.clearViewOffset();
 updateWalkLens(camera,targetFov,targetFilm,rear||mathPreview||optionallyReduced.matches?1:Math.min(1,dt*(stirWide?10:7)));
 if(stirWide&&camera.fov!==stirSeatFov&&Math.abs(camera.fov-stirSeatFov)<=.05){camera.fov=stirSeatFov;camera.updateProjectionMatrix();}
 camera.position.set(pos.x,1.65,pos.z);camera.rotation.set(pitch,yaw,0,'YXZ');
 microscopeNear?.applyPose(rr,camera);
 if(rear?.wants){
   const b=rear.room===rr?rearBox:null;
   rear.ready=false;rear.draw=null;
   const optic=rear.mode==='bolus'?rear.room.bolusPose:rear.room.rearPose;
   if(!b||!stirCanvasContext(renderer)||!optic?.(camera,b)){
     if(b&&rear.mode!=='bolus')rear.room.rearUnfit=b.key;
     if(camera.view?.enabled)camera.clearViewOffset();
     updateWalkLens(camera,targetFov,targetFilm,1);
     camera.position.set(pos.x,1.65,pos.z);camera.rotation.set(pitch,yaw,0,'YXZ');
     rearPickNeedsHandoff=!!b&&!!rear.continuePick;
     stopDigestiveRear(rear.room);
   }else{rear.box=b;rear.continuePick=null;}
 }
 camera.updateMatrixWorld();if(atBench)rr?.stage?.updateVisibility?.(camera);
 if(atBench&&rr?.controls?.setReceiverObservation&&!(t<rr.nextReceiverCheck)){
   rr.nextReceiverCheck=t+180;refreshPrismReceiver(rr);
 }
 if(atBench&&rr?.controls?.setPairObservation&&!(t<rr.nextEarthPairCheck)){
   rr.nextEarthPairCheck=t+240;refreshEarthPair(rr);
 }
 if(atBench&&rr?.controls?.setRulerObservation&&!(t<rr.nextRulerCheck)){
   rr.nextRulerCheck=t+180;refreshFrontRuler(rr);
 }
 if(rr?.name==='科学总馆'){
   const digestive=roomMap.get('science')?.otherStation;
   if(digestive?.stationId==='science-digestive')digestive.prepareDigestiveView?.(camera);
 }
 positionBenchControls();
 if(seedScope()){
  const stage=seedRuntime.station.stage,eye=camera.getWorldPosition(new window.THREE.Vector3());
  const center=stage?.getWorldAnchor();if(center)stage.setViewDirection(center.sub(eye).normalize().y);
 }
 landmark?.update(optionallyReduced.matches?0:t/1000);
 const seatedStir=!!(stirRuntime&&rr===stirStation&&rr&&stirSeated(stirRuntime));
 const stirCropLayout=stirWalkOwns?stirWalkCrop(stirRuntime,camera,dt,seatedStir):null;
 if(seatedStir){
  stirHud(stirRuntime,stirCropLayout);drawStir(stirRuntime,t,camera);return;
 }
 if(rr===stirStation&&rr)cancelStir('not-seated');
 const handback=rr===stirStation&&stirRuntime?.lensStillShown?stirRuntime:null;
 const display=renderer,origin=scene,walkCamera=camera,gl=handback?stirCanvasContext(display):null;
 // This is still the only ordinary draw; Three may return undefined.
 // Throws and context loss/replacement cannot retire the previous lens.
 const rearPass=rear?.wants&&rear===digestiveRear?rear.room:null;
 const placeValueGL=placeValueVisit?.canvasShown()?dayCanvasWitness(display):null;
 const fractionGL=fractionOnCanvas?dayCanvasWitness(display):null,circleGL=circleOnCanvas?dayCanvasWitness(display):null;
 const paperGL=cupPaperOnCanvas?dayCanvasWitness(display):null;
 const dayGL=dayImageOnCanvas?dayCanvasWitness(display):null,cubeNearGL=cubeNearOnCanvas?dayCanvasWitness(display):null,dayBefore=display.info?.render?.frame;
 const lensGL=opticalBenchImageOnCanvas?dayCanvasWitness(display):null,filterBack=filterImageOnCanvas?forceReadSurface(display):null;
 const titrationGL=titrationImageOnCanvas?dayCanvasWitness(display):null;
 const seedGL=seedSpatialImageOnCanvas?seedCanvasWitness(display):null;
 const bolusOptic=rear?.mode==='bolus',bolusOwner=bolusOptic||rear?.lastBolusFrame===true;
 const bolusGL=bolusOwner?dayCanvasWitness(display):null;
 if(bolusOptic)rearPass?.armBolusDraw(display,walkCamera);else rearPass?.armRearDraw(display,walkCamera);
 let okRear=false;
 const receipt=atBench?sensorPanelFrame(rr,display,origin,walkCamera):null;
 const knifeSurface=circuitFrame&&!circuitInspect?sensorSurface(display):null;
 const circuitSurface=circuitFrame&&!circuitInspect?forceReadSurface(display):null;
 const microRect=microscopeObjectiveScope(rr)?microscopeObjectiveRect():null,
   microGL=microRect&&dayCanvasWitness(display),microSolution=microGL&&rr.session.getState().solution;
 const priorMicro=microscopeObjectiveDraw;microscopeObjectiveDraw=null;
 const sampleSurface=microscopeSampleScope(rr)?forceReadSurface(display):null,
   sampleFrame=sampleSurface&&rr.sampleWitness.prepare(walkCamera,sampleSurface,microSolution,rr.session.getState().sampleId);
 if(!sampleFrame)rr?.sampleWitness?.retire();
 const traverseFrame=prepareMicroscopeTraverse(rr,display,origin,walkCamera);
 const microStructureFrame=microscopeInspection?.prepareOrdinary(walkCamera)??null;
 const ocularJournalFrame=rr?.ocularJournal?.prepare(display,origin,walkCamera)??null;
 const microscopeNearFrame=microscopeNear?.prepare(rr,display,origin,walkCamera)??null;
 const waterRect=waterTargetScope(rr)?microscopeObjectiveRect():null,
   waterSurface=waterRect&&forceReadSurface(display),waterState=waterSurface&&rr.session.getState();
 waterTargetDraw=null;
 const waterRecordFrame=prepareWaterRecord(rr,display,origin,walkCamera);
 const valveDraw=atBench&&rr?.stage?.valveView&&!rearPass?valveFrame(rr,walkCamera,false):null;titrationValveReceipt=null;
 const liftDraw=rr?.stage?.planLift&&typeof frontLiftFrame==='function'?frontLiftFrame(rr,walkCamera,false,display,origin):null;
 const cupDraw=typeof cupLiftFrame==='function'?cupLiftFrame(rr,display,origin,walkCamera):null;
 const opticGL=opticalHall&&rr===opticalHall.room?dayCanvasWitness(display):null;
 const slitFinderFrame=prepareSlitFinderFrame(rr,display,origin,walkCamera);
 const opticFinderProof=opticalFinderPrepare(rr,display,origin,walkCamera,opticGL,dayBefore);
 const sourceDraw=typeof prismSourceFrame==='function'?prismSourceFrame(rr,display,origin,walkCamera):null;
 const receiverFrame=preparePrismScreen(rr,display,origin,walkCamera);
 const cubeDraw=rr?.stationId==='math'&&typeof cubeFoldFrame==='function'?cubeFoldFrame(rr,walkCamera,display,origin):null;
 const wheelBox=atBench&&rr?.stage?.clockWheel&&rr.controls?.element.hidden===false&&walkCamera===camera&&
   typeof canvas!=='undefined'&&canvas&&display?.domElement===canvas&&
   typeof microscopeObjectiveRect==='function'?microscopeObjectiveRect():null,
   wheelGL=wheelBox&&dayCanvasWitness(display),wheelSolution=wheelGL&&rr.session.getState().solution;
 if(rr?.clockWheelDraw)rr.clockWheelDraw=null;
 // A current-station Finder return names the last ordinary submitted scene,
 // not an unseen model or a canceled close-up. It never samples the lesson.
 const here=atBench&&hasBenchControls&&!rearPass&&walkCamera===camera&&rr?.stage?.root&&
   (rr===dayShadowBench?.station||rr===heatHallStation)?rr:null,
   hereGL=here&&dayCanvasWitness(display),hereState=here?.session?.getState(),hereRoot=here?.stage?.root,hereBox=here&&root.getBoundingClientRect();
 scienceHereDraw=null;
 const transformerSurface=transformerDisplay?.image&&!transformerDisplay.active?forceReadSurface(display):null;
 const inductionSurface=inductionHall?.image&&!inductionHall.active?forceReadSurface(display):null;
 const buoyPending=rr===physicsBuoyancy?.station&&atBench?physicsBuoyancy.prepare(walkCamera):null,
   buoySurface=physicsBuoyancy?.image?forceReadSurface(display):null;
 const leafPending=rr===biologyLeaf?.station&&atBench?biologyLeaf.prepare(walkCamera):null,
   leafSurface=biologyLeaf?.image?forceReadSurface(display):null;
 const cellFinderDraw=cellFinderPrepare(walkCamera,display,origin);
 const cellPending=rr===biologyCell?.station&&atBench?biologyCell.prepare(walkCamera):null,
   cellSurface=biologyCell?.image?forceReadSurface(display):null;
 const moleculeHandback=moleculeNearOnCanvas?forceReadSurface(display):null;
 const moleculeToken=rr===moleculeHall?.station&&atBench?moleculeFrame(rr,display,origin,walkCamera,false):null;
 if(moleculeHall&&!moleculeToken&&rr?.name==='化学馆')moleculeHall.present(walkCamera,root.getBoundingClientRect());
 const galvanicHandback=galvanicNearOnCanvas?forceReadSurface(display):null;
 const galvanicToken=rr===galvanicHall?.station?galvanicFrame(rr,display,origin,walkCamera,t,false):null;
 const soundBack=physicsSoundHall?.image?dayCanvasWitness(display):null,soundSequence=soundBack?display.info?.render?.frame:null;
 const soundDraw=rr===physicsSoundHall?.station&&atBench?physicsSoundHall.prepare(walkCamera):null;
 const inclineBack=physicsInclineHall?.image?dayCanvasWitness(display):null,inclineSequence=inclineBack?display.info?.render?.frame:null;
 const inclineDraw=rr===physicsInclineHall?.station&&atBench?physicsInclineHall.prepare(walkCamera,t):null;
 const pendScope=rr===physicsPendulumHall?.station||physicsPendulumHall?.image,
   pendGL=pendScope?dayCanvasWitness(display):null,pendSequence=pendScope?display?.info?.render?.frame:null,pendDraw=rr===physicsPendulumHall?.station&&atBench?physicsPendulumHall.prepare(walkCamera,t):null;
 const accelerationDraw=physicsAccelerationMount?.prepare(walkCamera)??null;
 const reliabilityFinderDraw=reliabilityFinderPrepare(walkCamera,display,origin);
 const reliabilityDraw=reliabilityMount?.prepare(walkCamera,display,origin)??null;
 const leftManaged=!!leftPorcelain&&['pending','handback','blocked'].includes(leftPorcelain.snapshot().phase);
 const leftOldToken=leftManaged?leftPorcelain.prepareOld(walkCamera,display,origin):null;
 const weakAcidDraw=leftManaged?null:weakAcidMount?.prepare(walkCamera,display,origin)??null;
 const weakAcidRecordDraw=leftManaged?null:weakAcidHall?.prepareRecordFrame(weakAcidDraw)??null;
 const lensRecordFrame=prepareLensRecord(rr,display,origin,walkCamera);
 const cartScope=rr===physicsAccelerationHall?.station||physicsAccelerationHall?.image,
   cartSurface=cartScope?dayCanvasWitness(display):null,cartSequence=cartScope?display.info?.render?.frame:null,
   cartDraw=rr===physicsAccelerationHall?.station&&atBench?physicsAccelerationHall.prepare(walkCamera,t):null;
 const heatRecordPending=prepareHeatRecord(rr,display,origin,walkCamera);
 const condensationTicket=condensationHall?.prepare();
 const waterParts=waterSurface&&waterClipParts(rr),finishClip=waterParts&&watchWaterClip(display,origin,walkCamera,waterParts);
 const earthPlaceToken=prepareEarthPlaceFrame(rr,display,origin,walkCamera);let earthPlaceSeq;
 const jointLookOffer=prepareThroughJointLookOffer(rr,display,origin,walkCamera);let jointLookDraw=false;
 const jointLiftFrame=prepareJointLiftFrame(rr,display,origin,walkCamera);let jointLiftDraw=false;
 const collisionOrdinary=physicsCollisionHall?.prepareOrdinary(walkCamera,display,origin);let collisionRendered=false;
 const heightFrame=cupHeightFrame(rr,display,origin,walkCamera);
 let waterClipFrame;
 const finishCrystalDraw=crystalPlazaArrival?watchCrystalPlazaArrival(crystalPlazaArrival,display,origin,walkCamera):null;
 let cubePlayFrame=null,digestivePlayFrame=null;
 try{thermalArea?.refresh();thermalArea?.prepareFinder(display,origin,walkCamera);
 cubePlayFrame=prepareCubePlayback(rr,display,origin,walkCamera,t,cubeDraw);
 digestivePlayFrame=prepareDigestivePlay(rr,display,origin,walkCamera,t);
 const moonOrdinary=moonHall?.prepareOrdinary(display,origin,walkCamera);
 try{const heart=biologyCirculation?.renderOrdinary(display,origin,walkCamera,t);if(!heart?.owned){display.render(origin,walkCamera);collisionRendered=true;}else collisionRendered=heart.drawn;}finally{moonOrdinary?.();}finishCubePlayback(cubePlayFrame,cubeDraw,t);finishDigestivePlay(digestivePlayFrame,t);const crystalSubmitted=finishCrystalDraw?.();thermalArea?.ordinary(dayBefore,display,origin,walkCamera);crystalArea?.ordinary(dayBefore,display,origin,walkCamera);finishCrystalPlazaArrival(t,dayBefore,display,origin,walkCamera,crystalSubmitted);condensationHall?.present(condensationTicket);}
 catch(error){if(digestivePlayFrame||digestivePlayTrial||digestivePlay)stopDigestivePlay();if(cubePlayFrame||cubePlayTrial||cubePlayback)stopCubePlayback();retireThroughJointLookOffer();stopJointLiftLifecycle();cancelHeatRepeat();if(microscopeNear?.owns(physicalRoom))microscopeNear.park('ordinary-render-failure');receiverFrame?.stage.retireReceiver();prismScreenDraw=null;microscopeInspection?.park('ordinary-render-failure');opticalFinderPending=null;reliabilityFinderCancel();cellFinderCancel();crystalArea?.cancelFinder();thermalArea?.cancelFinder();if(slitFinderFrame)retireSlitFinder();if(lensRecordFrame)retireLensRecord(rr);leftPorcelainStop('ordinary-render-throw');massCancelPending();transformerDisplay?.cancelFinder();inductionHall?.cancelFinder();if(ocularJournalFrame)rr?.ocularJournal?.present(null);if(moleculeToken)moleculeHall.revoke();if(buoyPending)physicsBuoyancy.suspend();if(leafPending)biologyLeaf.suspend();if(cellPending)biologyCell.suspend();physicsAccelerationMount?.revoke();reliabilityMount?.revoke();weakAcidMount?.revoke();weakAcidHall?.retireRecordFrame();physicsSoundHall?.suspend();physicsInclineHall?.suspend();physicsPendulumHall?.suspend();physicsAccelerationHall?.suspend();throw error;}

 finally{liftDraw?.recall?.finish();physicsCollisionHall?.finishOrdinary(collisionOrdinary,collisionRendered);finishCupHeight(heightFrame,collisionRendered);digestivePlayUnhook(digestivePlayFrame);cubePlayUnhook(cubePlayFrame);finishCrystalDraw?.();jointLiftDraw=jointLiftFrame?.finish()===true;jointLookDraw=jointLookOffer?.finish()===true;waterClipFrame=finishClip?.();earthPlaceSeq=earthPlaceToken?.finish();okRear=bolusOptic?rearPass?.finishBolusDraw()===true:rearPass?.finishRearDraw()===true;}
 presentEarthPlaceFrame(earthPlaceToken,earthPlaceSeq);
 presentThroughJointLookOffer(jointLookOffer,jointLookDraw);
 presentJointLiftFrame(jointLiftFrame,jointLiftDraw);
 if(slitOnCanvas&&!slitOwns(rr)&&dayDrawCommitted(display,origin,dayCanvasWitness(display),dayBefore))slitOnCanvas=false;
 if(opticalHall){if(rr===opticalHall.room)opticalOrdinaryReceipt(rr,display,origin,walkCamera,opticGL,dayBefore,opticFinderProof);else if(opticalNearDraw&&dayDrawCommitted(display,origin,dayCanvasWitness(display),dayBefore))opticalNearDraw=false;}
 if(here&&hereGL&&hereState===here.session.getState()&&hereRoot===here.stage.root&&Number.isFinite(dayBefore)&&
    Number.isFinite(display.info?.render?.frame)&&dayDrawCommitted(display,origin,hereGL,dayBefore))
   scienceHereDraw={r:here,root:hereRoot,state:hereState,renderer:display,scene:origin,gl:hereGL,seq:display.info.render.frame,
     x:pos.x,z:pos.z,yaw,pitch,width:hereBox.width,height:hereBox.height};
 if(soundDraw)physicsSoundHall.present(soundDraw);
 if(soundBack&&dayDrawCommitted(display,origin,soundBack,soundSequence))physicsSoundHall.ordinaryDraw(display.getContext(),soundSequence);
 if(inclineDraw)physicsInclineHall.present(inclineDraw);
 if(inclineBack&&dayDrawCommitted(display,origin,inclineBack,inclineSequence))physicsInclineHall.ordinaryDraw(display.getContext(),inclineSequence);
 if(pendDraw)physicsPendulumHall.present(pendDraw);else if(physicsPendulumHall?.image)physicsPendulumHall.ordinaryDraw(dayDrawCommitted(display,origin,pendGL,pendSequence));
 if(accelerationDraw)physicsAccelerationMount.present(accelerationDraw);
 if(reliabilityDraw)reliabilityMount.present(reliabilityDraw,display,origin);
 if(leftManaged)leftPorcelain.presentOld(leftOldToken,display,origin);else{
 if(weakAcidDraw)weakAcidMount.present(weakAcidDraw,display,origin);
 weakAcidHall?.presentRecordFrame(weakAcidRecordDraw);
 weakAcidHall?.ordinary();}
 reliabilityHall?.presentControls();
 if(cartDraw)physicsAccelerationHall.present(cartDraw);
 if(physicsAccelerationHall?.image)physicsAccelerationHall.ordinaryDraw(dayDrawCommitted(display,origin,cartSurface,cartSequence));
 if(transformerSurface&&walkCamera===camera&&dayDrawCommitted(display,origin,transformerSurface.gl,transformerSurface.frame))transformerDisplay.ordinaryDraw();
 if(inductionSurface&&walkCamera===camera&&dayDrawCommitted(display,origin,inductionSurface.gl,inductionSurface.frame)){
   const shown=forceReadSurface(display);
   if(shown&&shown.gl===inductionSurface.gl&&shown.layout===inductionSurface.layout&&shown.frame===inductionSurface.frame+1)inductionHall.ordinaryDraw();
 }
 if(buoyPending)physicsBuoyancy.present(buoyPending);
 else if(buoySurface&&dayDrawCommitted(display,origin,buoySurface.gl,buoySurface.frame))physicsBuoyancy.ordinaryDraw();
 let cellFinderLeafAccepted=false;
 if(leafPending){const accepted=biologyLeaf.present(leafPending);if(cellFinderDraw)cellFinderLeafAccepted=accepted===true;}
 else if(leafSurface&&dayDrawCommitted(display,origin,leafSurface.gl,leafSurface.frame))biologyLeaf.ordinaryDraw();
 let cellFinderAccepted=false;
 if(cellPending){const accepted=biologyCell.present(cellPending);if(cellFinderDraw)cellFinderAccepted=accepted===true;}
 else if(cellSurface&&dayDrawCommitted(display,origin,cellSurface.gl,cellSurface.frame))biologyCell.ordinaryDraw();
 if(moleculeToken&&moleculeAccept(moleculeToken)){
   if(massHandback&&moleculeReceipt(moleculeHall.station,false))massHandback=false;
   if(massPending&&massTakeOrdinary(moleculeToken))return;
 }
 if(moleculeHandback&&walkCamera===camera){const shown=forceReadSurface(display);if(shown&&shown.gl===moleculeHandback.gl&&shown.layout===moleculeHandback.layout&&shown.frame>moleculeHandback.frame&&display.info?.render?.triangles>0)moleculeNearOnCanvas=false;}
 if(galvanicToken)galvanicAccept(galvanicToken);
 if(galvanicHandback&&walkCamera===camera){const shown=forceReadSurface(display);if(shown&&shown.gl===galvanicHandback.gl&&shown.layout===galvanicHandback.layout&&shown.frame>galvanicHandback.frame&&display.info?.render?.triangles>0)galvanicNearOnCanvas=false;}
 if(microGL&&microSolution===rr.stage.view().state&&microRect.key===microscopeObjectiveRect()?.key&&
    microscopeObjectiveScope(rr)&&dayDrawCommitted(display,origin,microGL,dayBefore)){
   microscopeObjectiveDraw=priorMicro?.r===rr&&priorMicro.scene===origin&&priorMicro.camera===walkCamera&&
     priorMicro.gl===microGL&&priorMicro.box===microRect.key&&priorMicro.solution===microSolution&&
     priorMicro.world.equals(walkCamera.matrixWorld)&&priorMicro.lens.equals(walkCamera.projectionMatrix)?priorMicro:
     {r:rr,scene:origin,camera:walkCamera,gl:microGL,box:microRect.key,solution:microSolution,
       world:walkCamera.matrixWorld.clone(),lens:walkCamera.projectionMatrix.clone()};
 }
 if(sampleFrame&&microscopeSampleScope(rr)&&dayDrawCommitted(display,origin,sampleSurface.gl,sampleSurface.frame))
   rr.sampleWitness.present(sampleFrame,forceReadSurface(display));
 else rr?.sampleWitness?.retire();
 presentMicroscopeTraverse(traverseFrame);
 rr?.ocularJournal?.present(ocularJournalFrame);
 microscopeInspection?.presentOrdinary(microStructureFrame);
 microscopeNear?.present(microscopeNearFrame,rr);
 const waterShown=waterSurface&&forceReadSurface(display);
 if(waterShown&&waterClipFrame===waterShown.frame&&waterState===rr.session.getState()&&waterRect.key===microscopeObjectiveRect()?.key&&
    waterShown.gl===waterSurface.gl&&waterShown.layout===waterSurface.layout&&
    waterTargetScope(rr)&&dayDrawCommitted(display,origin,waterSurface.gl,waterSurface.frame)){
   waterTargetDraw={r:rr,parts:waterParts,scene:origin,camera:walkCamera,gl:waterShown.gl,surface:waterShown,box:waterRect.key,state:waterState,
     world:walkCamera.matrixWorld.clone(),lens:walkCamera.projectionMatrix.clone()};
 }
 presentWaterRecord(waterRecordFrame,rr);
 if(valveDraw&&valveDraw.before===rr.session.getState())valveMark(valveDraw,valveDrawGood(valveDraw),valveDraw.before);
 presentHeatRecord(heatRecordPending,rr,t);
 presentLensRecord(lensRecordFrame,rr);presentSensorPanel(receipt);if(liftDraw)presentFrontLift(liftDraw);if(cupDraw)presentCupLift(cupDraw);
 if(sourceDraw)presentPrismSource(sourceDraw);
 if(receiverFrame)presentPrismScreen(receiverFrame);
 mathRadiusVisit?.ordinaryFrame(display,origin,walkCamera,dayBefore);
 if(placeValueGL&&walkCamera===camera&&dayDrawCommitted(display,origin,placeValueGL,dayBefore))placeValueVisit?.retireImage();
 if(fractionOnCanvas&&walkCamera===camera&&dayDrawCommitted(display,origin,fractionGL,dayBefore))fractionOnCanvas=false;
 if(circleOnCanvas&&walkCamera===camera&&dayDrawCommitted(display,origin,circleGL,dayBefore))circleOnCanvas=false;
 if(cubeNearOnCanvas&&walkCamera===camera&&dayDrawCommitted(display,origin,cubeNearGL,dayBefore))cubeNearOnCanvas=false;
 if(cubeDraw)presentCubeFold(cubeDraw);
 if(wheelGL&&rr===physicalRoom&&wheelSolution===rr.session.getState().solution&&wheelBox.key===microscopeObjectiveRect()?.key&&
    dayDrawCommitted(display,origin,wheelGL,dayBefore))
   rr.clockWheelDraw={origin,display,gl:wheelGL,s:wheelSolution,seq:display.info?.render?.frame,key:wheelBox.key,
     world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()};
 if(cupPaperOnCanvas&&!rearPass&&walkCamera===camera&&Number.isFinite(dayBefore)&&
    Number.isFinite(display.info?.render?.frame)&&dayDrawCommitted(display,origin,paperGL,dayBefore))cupPaperOnCanvas=false;
 if(dayImageOnCanvas&&!rearPass&&walkCamera===camera&&dayDrawCommitted(display,origin,dayGL,dayBefore))dayImageOnCanvas=false;
 const filterBackShown=filterBack&&forceReadSurface(display);
 if(opticalBenchImageOnCanvas&&!rearPass&&walkCamera===camera&&dayDrawCommitted(display,origin,lensGL,dayBefore)&&
    (!filterImageOnCanvas||filterBackShown&&filterBackShown.gl===filterBack.gl&&filterBackShown.layout===filterBack.layout&&filterBackShown.frame>filterBack.frame)){
   opticalBenchImageOnCanvas=false;filterImageOnCanvas=false;
 }
 if(titrationImageOnCanvas&&!rearPass&&walkCamera===camera&&dayDrawCommitted(display,origin,titrationGL,dayBefore))titrationImageOnCanvas=false;
 if(seedGL&&!rearPass&&walkCamera===camera&&seedCanvasWitness(display)===seedGL&&
    dayDrawCommitted(display,origin,seedGL,dayBefore))seedSpatialImageOnCanvas=false;
 if(seatedCircuit){
   const shown=circuitSurface&&forceReadSurface(display);
   if(circuitFrame&&shown&&shown.gl===circuitSurface.gl&&shown.layout===circuitSurface.layout&&
      display===renderer&&walkCamera===camera&&origin===scene&&dayDrawCommitted(display,origin,circuitSurface.gl,circuitSurface.frame))
     physicsCircuit.observe(circuitFrame,walkCamera);
   else physicsCircuit.suspend();
   let state=physicsCircuit.state();
   if(state&&knifeSurface&&dayDrawCommitted(display,origin,knifeSurface.gl,knifeSurface.frame)){
     const s=sensorSurface(display);
     if(s&&s.gl===knifeSurface.gl&&s.layout===knifeSurface.layout&&s.frame!==knifeSurface.frame){
      const k=priorKnife;
      circuitKnifeDraw=k&&k.frame===circuitFrame&&k.gl===s.gl&&k.layout===s.layout&&k.scene===origin&&k.eye===walkCamera&&
        k.world.equals(walkCamera.matrixWorld)&&k.proj.equals(walkCamera.projectionMatrix)?k:
        {frame:circuitFrame,gl:s.gl,layout:s.layout,scene:origin,eye:walkCamera,
         world:walkCamera.matrixWorld.clone(),proj:walkCamera.projectionMatrix.clone()};
      circuitKnifeDraw.seq=s.frame;
     }
   }
   circuitCompare?.finishHandback(circuitKnifeDraw,state);state=physicsCircuit.state();
   enter.setAttribute('data-circuit-control','series');
   if(state){
     enter.removeAttribute('aria-disabled');enter.setAttribute('aria-pressed',String(state.closed));
     if(enterText.textContent!==state.label||!enterText.firstElementChild){
       // A SI number and unit form one reading, even when the command wraps.
       const unitStart=state.label.lastIndexOf(' · ')+3;
       const command=element('span',state.label.slice(0,unitStart));
       const reading=element('span',state.label.slice(unitStart));
       command.className='circuit-switch-command';reading.className='circuit-current-reading';
       enterText.replaceChildren(command,reading);
     }
   }else{
     enter.removeAttribute('aria-pressed');enter.setAttribute('aria-disabled','true');
     if(enterText.textContent!=='操作串联电路')enterText.textContent='操作串联电路';
   }
   transformerDisplay?.finishFinder(!!state,circuitSurface?.frame);
   inductionHall?.finishFinder(!!state&&!!circuitPresentedKnife(),circuitSurface?.frame);
   circuitCompare?.updateEntry();
 }
 if(rear&&digestiveRear===rear){
   if(!rear.wants){
     // A no-op cannot release the model's old close-view pixels.
     if(!bolusOwner||dayDrawCommitted(display,origin,bolusGL,dayBefore)){
       digestiveRear=null;
       if(rearPickNeedsHandoff&&stirCanvasContext(display)&&display.info?.render?.triangles>0)digestiveHandoffAfterPick(rear);
     }
   }else if(okRear&&stirCanvasContext(display)&&display.info?.render?.triangles>0&&
            (!bolusOwner||dayDrawCommitted(display,origin,bolusGL,dayBefore))){
     rear.draw={eye:walkCamera,scene:origin,renderer:display,state:digestiveStateKey(rear.room),
       pose:walkCamera.matrixWorld.toArray(),lens:walkCamera.projectionMatrix.toArray()};
     rear.ready=true;rear.lastBolusFrame=bolusOptic;
     if(bolusOptic)rear.room.controls.setBolus(true,true);else rear.room.controls.setRear(true,true);
   }else stopDigestiveRear(rear.room);
 }
 if(gl&&stirRuntime===handback&&physicalRoom===handback.station&&renderer===display&&scene===origin&&
   camera===walkCamera&&stirCanvasContext(display)===gl)handback.lensStillShown=false;
 stampSeedWalking();
 if(leftManaged){const p=leftPorcelain.finishOld();if(p?.opened){keys.clear();last=null;}else if(leftPorcelain.snapshot().phase==='blocked')leftPorcelainPark();}
 reliabilityFinderPresent(reliabilityFinderDraw,walkCamera,display,origin);
 cellFinderPresent(cellFinderDraw,walkCamera,display,origin,cellFinderAccepted,cellFinderLeafAccepted);
}
function mathPortraitLens(station,width,aspect,localZ){
 if(station!=='math'||width>=680||!(aspect>0&&aspect<1))return null;
 // Safe horizontal slopes of the whole 0–90° panel sweep and the fixed
 // comparison cube from the original narrow seat. Keep 3% edge margins.
 // Interpolate only between the original seats for a live desktop-to-phone
 // resize. Deliberate walks/turns remain free; no auto-panning or new seat.
 const z=Math.max(1.26,Math.min(1.62,localZ)),seatScale=2.22/(z+.60);
 const left=-.254*seatScale,right=.409*seatScale,base=Math.tan(Math.PI*68/360)*aspect,safe=.94;
 const half=Math.max(base,(right-left)/(2*safe)),shift=Math.max(0,right-safe*half);
 return shift?{fov:half===base?68:Math.atan(half/aspect)*360/Math.PI,shift}:null;
}
function mathApproachLens(room,width,aspect,p,route){
 const seat=room.view,goal=route.at(-1);
 if(!goal||goal.x!==seat.x||goal.z!==seat.z)return null;
 const full=mathPortraitLens(room.stationId,width,aspect,room.door.toLocal(seat).z);
 if(!full)return null;
 let remaining=0,from=p;
 for(const step of route){
   remaining+=Math.hypot(step.x-from.x,step.z-from.z);from=step;
 }
 // Spatial ease over the final guided corridor; be composed before the
 // original 6cm waypoint tolerance may publish its native controls.
 const leadMetres=1.65,readyMetres=.12;
 const u=Math.max(0,Math.min(1,(leadMetres-remaining)/(leadMetres-readyMetres)));
 if(!(u>0))return null;
 const eased=u*u*(3-2*u);
 return {fov:68+(full.fov-68)*eased,shift:full.shift*eased};
}
function updateWalkLens(view,targetFov,targetFilm,blend){
 const df=targetFov-view.fov,now=view.filmOffset||0,ds=targetFilm-now;
 if(Math.abs(df)<=.05&&!ds)return;
 if(Math.abs(df)>.05)view.fov+=df*blend;
 // Stop on the original optical axis after leaving the station.
 if(ds)view.filmOffset=Math.abs(ds)<.006?targetFilm:now+ds*blend;
 view.updateProjectionMatrix();
}
function showFallback(){
 leftPorcelainDispose();
 massDispose();
 weakAcidHall?.dispose();weakAcidHall=null;
 weakAcidMount?.dispose();weakAcidMount=null;
 reliabilityHall?.dispose();reliabilityHall=null;
 reliabilityMount?.dispose();reliabilityMount=null;
 condensationHall?.dispose();condensationHall=null;
 crystalArea?.abandon();crystalArea=null;
 thermalArea?.abandon();thermalArea=null;
 invalidateOpticalHall();if(opticalHall&&tableOwns(physicalRoom))opticalDeparture(physicalRoom);slitOnCanvas=false;
 retireScienceHereDraw();retireFinderPreview(false);
 if(placeValueVisit){closePlaceValue(placeValueRoom);placeValueVisit.dispose();placeValueVisit=null;placeValueRoom=null;}
 dayImageOnCanvas=false;opticalBenchImageOnCanvas=false;titrationImageOnCanvas=false;filterImageOnCanvas=false;seedSpatialImageOnCanvas=false;fractionOnCanvas=false;circleOnCanvas=false;cupPaperOnCanvas=false;
 deactivateRoom(true);biologyCirculation?.dispose();biologyCirculation=null;physicsCollisionHall?.dispose();physicsCollisionHall=null;circuitCompare?.dispose();circuitCompare=null;inductionHall?.dispose();inductionHall=null;transformerDisplay?.dispose();transformerDisplay=null;physicsSoundHall?.dispose();physicsSoundHall=null;physicsSoundMount?.dispose();physicsSoundMount=null;physicsInclineHall?.dispose();physicsInclineHall=null;physicsInclineMount?.dispose();physicsInclineMount=null;physicsAccelerationHall?.dispose();physicsAccelerationHall=null;physicsAccelerationMount?.dispose();physicsAccelerationMount=null;physicsPendulumHall?.dispose();physicsPendulumHall=null;physicsPendulumMount?.dispose();physicsPendulumMount=null;biologyCell?.dispose();biologyCell=null;biologyLeaf?.dispose();biologyLeaf=null;moleculeHall?.dispose();moleculeHall=null;moleculeNearOnCanvas=false;galvanicHall?.dispose();galvanicHall=null;galvanicNearOnCanvas=false;retireStir();mathRadiusVisit?.dispose();mathRadiusVisit=null;renderer?.dispose?.();renderer=null;$('no-webgl').hidden=false;$('place').textContent='目录模式';$('reset').disabled=true;$('enter-hall').hidden=true;$('stop-travel').hidden=true;document.querySelector('.movement').hidden=true;$('destinations').hidden=true;
}
try{
 const T=window.THREE;
 if(!T||!window.ScienceWalkCampus||!motion)throw Error('3D model unavailable');
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
 renderer.outputColorSpace=T.SRGBColorSpace;
 scene=new T.Scene();scene.background=new T.Color('#c9e0e8');scene.fog=new T.Fog('#c9e0e8',27,75);
 camera=new T.PerspectiveCamera(62,1,.055,120);
 const hemisphere=new T.HemisphereLight(0xfff3e2,0x80958c,1.65);scene.add(hemisphere);
 const sun=new T.DirectionalLight(0xfff2d8,2.22);sun.position.set(-22,35,-15);scene.add(sun);
 const bounce=new T.DirectionalLight(0xb8d9ff,.68);bounce.position.set(10,17,24);scene.add(bounce);
 const sky=new T.Mesh(new T.SphereGeometry(93,24,12),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{high:{value:new T.Color('#8bb6d3')},low:{value:new T.Color('#e7eade')}},
   vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec3 d;uniform vec3 high;uniform vec3 low;void main(){gl_FragColor=vec4(mix(low,high,smoothstep(-.1,.65,normalize(d).y)),1.); #include <colorspace_fragment>\n}'.replace(' #include','\n#include')
 }));
 sky.renderOrder=-100;scene.add(sky);
 ray=new T.Raycaster();ground=new T.Plane(new T.Vector3(0,1,0),0);
 routeMark=new T.Mesh(new T.RingGeometry(.38,.46,32),new T.MeshBasicMaterial({color:'#286578',transparent:true,opacity:.77}));routeMark.rotation.x=-Math.PI/2;routeMark.position.y=.022;routeMark.visible=false;scene.add(routeMark);
 const lensReady=window.ScienceLensHallBench&&window.ScienceLensHallNavigation&&
   window.ScienceLensHallControls&&window.ScienceLiveLensSession&&
   window.SciencePrismDoor&&window.ScienceLivePrismStage&&window.ScienceLivePrismSession&&window.SciencePrismControls&&window.DispersionCore&&
   window.ImagingCore&&window.ImagingParameters&&window.ImagingStage?.buildApparatus;
 const mountLens=lensReady?(T,holder,{standTop})=>window.ScienceLensHallBench.mount(T,holder,{
   standTop,stage:window.ImagingStage,core:window.ImagingCore,rules:window.ImagingParameters,
   makeCanvas:()=>document.createElement('canvas'),maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1
 }):null;
 campus=window.ScienceWalkCampus.build(T,scene,{mountLens});
 mathRadiusVisit=window.ScienceMathRadiusStudy?.createVisit({T,model:campus.mathRadiusStudy,scene,renderer,walker:camera,viewport:root,canvas,
   returnButton:$('stop-travel'),surface:()=>forceReadSurface(renderer),
   scope:()=>physicalRoom===roomMap.get('math')&&inRoom()&&!closeToBench()&&!roomTransit&&!path.length&&!busy()&&!$('destinations').open&&
     !inspectionRoom&&!drag&&!screenDrag&&!fractionView&&!circleView&&!cubeNear&&!placeValueVisit?.active()&&!placeValueVisit?.canvasShown()&&lensRecordCanvasVisible(),
   uncovered:(x,y)=>{const h=document.elementFromPoint?.(x,y);return h===root||h===canvas;},resetKeys:()=>keys.clear()})??null;
 thermalArea=window.ScienceThermalOpenArea?.install({THREE:T,scene,camera,renderer,canvas,viewport:root,campus,motion,
   core:window.BoilingWaterCore,evidence:window.BoilingWaterEvidence,teaching:window.ScienceThermalTeaching,document,controlsHost:$('live-bench-anchor'),stage:window.BoilingWaterStage,table:window.ScienceHeatTable,court:window.ScienceThermalCourt,
   readView:window.ScienceThermalReadView,returnButton:$('stop-travel'),makeCanvas:()=>document.createElement('canvas'),
   scope:(allowDirectory=false)=>!crystalArea?.claimed()&&!physicalRoom&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&(!busy()||(allowDirectory&&directory.open&&!lab.open))&&!$('destinations').open&&!document.hidden&&
     !circuitInspect&&!opticalNearDraw&&!slitOnCanvas&&!biologyLeaf?.image&&!biologyCell?.image&&!physicsBuoyancy?.image&&
     !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),
   uncovered:(x,y)=>{const hit=document.elementFromPoint?.(x,y);return hit===canvas||hit===root;},
   resetKeys:()=>{keys.clear();last=null;},reduced:()=>optionallyReduced.matches})??null;
 crystalArea=window.ScienceCrystalOpenArea?.install({THREE:T,scene,camera,renderer,canvas,viewport:root,campus,motion,core:window.CrystalFreeCore,stage:window.CrystalFreeStage,factory:window.ScienceCrystalIsland,
   teaching:window.ScienceCrystalTeaching,evidence:window.CrystalFreeEvidence,panelFactory:window.ScienceCrystalPanel,document,controlsHost:$('live-bench-anchor'),
   returnButton:$('stop-travel'),makeCanvas:()=>document.createElement('canvas'),hidden:()=>document.hidden,
   scope:(allowDirectory=false)=>!thermalArea?.claimed()&&!physicalRoom&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&(!busy()||(allowDirectory&&directory.open&&!lab.open))&&!$('destinations').open&&!document.hidden&&
     !circuitInspect&&!opticalNearDraw&&!slitOnCanvas&&!biologyLeaf?.image&&!biologyCell?.image&&!physicsBuoyancy?.image&&
     !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),
   uncovered:(x,y)=>{const hit=document.elementFromPoint?.(x,y);return hit===canvas||hit===root;},
   resetKeys:()=>{keys.clear();last=null;},reduced:()=>optionallyReduced.matches})??null;
 const candidate=(api,id)=>api?.build(campus.portals.find(p=>p.id===id),campus.colliders,{radius:playerRadius});
 const waterDoor=candidate(window.ScienceWaterDoor,'technology'),prismDoor=candidate(window.SciencePrismDoor,'physics'),filterDoor=candidate(window.ScienceFilterDoor,'chemistry'),microDoor=candidate(window.ScienceMicroscopeDoor,'biology');
 const scienceDoor=window.ScienceHallDoor?.build(campus.portals.find(p=>p.id==='science'),campus.colliders,{radius:playerRadius,
   shellWitness:campus.scienceBench?.shellWitness,benchBounds:campus.scienceBench?.benchBounds});
 if(scienceDoor&&campus.scienceBench&&window.TrappedAirCore&&window.ScienceLiveTrappedAirSession&&window.ScienceTrappedAirControls){
   const stage=campus.scienceBench.stage;
   roomMap.set('science',{name:'科学总馆',labName:'倒扣杯',door:scienceDoor,view:scienceDoor.toWorld(.065,2.55),cancelBenchAction:()=>cupHeightCancel(roomMap.get('science')),
      approach:scienceDoor.approach,anchor:stage.anchor,pitch:-.31,inspectBench:true,
      createStage:()=>stage,createSession:()=>window.ScienceLiveTrappedAirSession.create(window.TrappedAirCore),
      createControls:(parent,onAction)=>window.ScienceTrappedAirControls.build({parent,onAction,withInspect:true,onExitFocus:()=>{
       if(screenDrag?.plan.kind==='cupLift')clearScreenDrag();
       endBenchInspection();root.focus({preventScroll:true});
      }})});
   const cup=roomMap.get('science');
   if(window.ScienceCondensationCupHallMount&&window.ScienceCondensationCupHallSwitch&&window.ScienceCondensationCupHallParameters&&window.ScienceCondensationCupHallNear&&window.ScienceCondensationCupHallRecords)try{
     const coldMount=window.ScienceCondensationCupHallMount.install({T,scene,stage,hall:campus.scienceBench.hall,
       core:window.CondensationCupCore,donor:window.CondensationCupStage,document});
     if(coldMount){
       const scope=(allowDirectory=false)=>physicalRoom===cup&&inRoom()&&closeToBench()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&!cupPaperOnCanvas&&(!busy()||allowDirectory&&directory.open&&!lab.open)&&!document.hidden&&!$('destinations').open&&
         !['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))&&scene?.getObjectById(stage.root.id)===stage.root&&worldVisible(stage.root);
       const capture=()=>{const gl=dayCanvasWitness(renderer),b=root.getBoundingClientRect(),f=renderer?.info?.render?.frame;
         if(!gl||!camera||!scene||!Number.isSafeInteger(f)||!(canvas.width>0&&canvas.height>0)||!Number.isFinite(b.left)||!Number.isFinite(b.top)||!(b.width>0&&b.height>0))return null;
         return {renderer,scene,camera,gl,frame:f,triangles:renderer.info.render.triangles,layout:[b.left,b.top,b.width,b.height,canvas.width,canvas.height].join('/')};};
       condensationHall=window.ScienceCondensationCupHallSwitch.install({mount:coldMount,room:cup,host:$('live-bench-anchor'),document,scope,capture,parameters:window.ScienceCondensationCupHallParameters,core:window.CondensationCupCore,nearAPI:window.ScienceCondensationCupHallNear,recordsAPI:window.ScienceCondensationCupHallRecords,T,camera,region:root,onLayoutRestore:()=>resize(),
         focus:()=>root.focus({preventScroll:true}),retireInput:()=>{invalidateCupLiftFrame();clearScreenDrag();keys.clear();last=null;}});
       if(!condensationHall)coldMount.dispose();
     }
   }catch(_){condensationHall=null;}
   const mounted=window.ScienceDigestiveHallBench?.link({T,scene,campus,cup,
      getWidth:()=>root.getBoundingClientRect().width,reduced:()=>optionallyReduced.matches,
      onExitFocus:()=>root.focus({preventScroll:true})});
   if(mounted){
     const dig=mounted.station;
     const routing=window.ScienceHallDoor.benchRouting?.({door:cup.door,radius:playerRadius,
       mounts:[{station:cup,root:stage.root,footprint:cup.door.bench},
         {station:dig,root:mounted.table.root,footprint:mounted.footprint}],
       edges:[{from:cup,to:dig,via:[dig.transfer,...dig.arrive],primary:true},
         {from:dig,to:cup,via:[...dig.depart,cup.transfer],primary:true}]});
     if(routing)cup.scienceRouting=dig.scienceRouting=routing;
     const bench=window.ScienceDayShadowHallBench,controls=window.ScienceDayShadowHallControls,
       controller=window.ScienceDayShadowInspectionController;
     if(routing&&bench?.link&&controls?.build&&controller?.create){
       let linkedInput=null;
       const registered=bench.link({T,scene,canvas,renderer,walkerCamera:camera,cup,mount:mounted,enable:true,
         bindInspector:({controller:cameraDriver})=>({
           controller:cameraDriver,open:(station,options)=>cameraDriver.begin(options),
           close:()=>linkedInput?.cancel(),dispose:()=>linkedInput?.cancel()
         }),
         createControls:(parent,onAction)=>{
           const dock=controls.build({parent,onAction,onExitFocus:()=>root.focus({preventScroll:true})}),r=dayShadowBench?.station;
           if(!r||!dock)return dock;
           return window.ScienceDayShadowHallJournal?.attach({T,dock,r,onAction,viewport:root,
             front:()=>registered.controller.interactive()&&registered.controller.tipInFrame()===true,
             scope:()=>r===physicalRoom&&closeToBench()&&!busy()&&!roomTransit&&!path.length&&!drag&&!screenDrag&&!inspectionRoom&&!document.hidden&&dock.element.hidden===false,
             surface:()=>{const s=sensorSurface(renderer);return s&&s.gl?.drawingBufferWidth>0&&s.gl?.drawingBufferHeight>0?{...s,display:renderer,scene,canvas}:null;}
           })??dock;
         }
       });
       if(registered){
         const station=registered.station;
         const raw=registered.controller;
         linkedInput=controller.create({r:station,viewport:root,inspector:{
           ...raw,begin:options=>registered.inspector.open(station,options)
         },rodSurface:()=>{
           const b=canvas.getBoundingClientRect(),gl=dayCanvasWitness(renderer);
           return gl&&canvas.width>0&&canvas.height>0&&b.width>=30&&b.height>=30?
             {gl,seq:renderer.info?.render?.frame,left:b.left,top:b.top,width:b.width,height:b.height}:null;
         },scope:()=>({room:physicalRoom,atBench:closeToBench(),busy:busy(),traveling:roomTransit||path.length>0,
           inputBusy:!!(drag||screenDrag||inspectionRoom),visible:!document.hidden})});
         if(linkedInput){
           dayShadowBench={station,input:linkedInput};
           heatHallStation=installHeatBench(T,cup,mounted,station);
           if(heatHallStation)forceHallStation=installForceBench(T,cup,station,heatHallStation);
           if(forceHallStation)seedHallStation=installSeedBench(T,cup,station,heatHallStation,forceHallStation);
           if(seedHallStation)installStirBench(T,cup,station,heatHallStation,forceHallStation,seedHallStation);
         }else registered.dispose();
       }
     }
   }
   // The cup remains the sole building entrance; the mounted benches stay in the one scene.
 }
 const informationDoor=window.ScienceInformationDoor?.build(campus.portals.find(p=>p.id==='information'),campus.colliders,{radius:playerRadius,shellWitness:campus.informationBench?.shellWitness});
 if(informationDoor&&campus.informationBench&&window.SampleFreshnessCore&&window.ScienceLiveSensorSession&&window.ScienceSensorControls&&window.ScienceSensorBenchInteraction){
   const stage=campus.informationBench.stage;
   let actions=null,packetIdle=false,shownPanel=null,pendingPanel=null;
   function showPanel(state){
     shownPanel=state;pendingPanel=null;packetIdle=state.busy===false;
     r.controls?.update(state);
   }
   function stagePanel(state){
     // Only a live renderer has a presented-state protocol. Simulation
     // clients with no display keep the original direct observer behavior.
     const localDisplay=renderer?.domElement&&typeof renderer.getContext==='function'&&renderer.info?.render;
     if(!localDisplay||!shownPanel||state.solution===shownPanel.solution){showPanel(state);return;}
     pendingPanel=state;packetIdle=false;
     // The old optical frame remains the teacher's reference during a
     // missed draw. Keep reset available, but reject taps on old cards.
     r.controls?.update({...shownPanel,busy:true,reset:false});
   }
   const r={name:'信息科技馆',labName:'传感数据采样与传输',door:informationDoor,get view(){return innerWidth<680?informationDoor.narrowPoint:informationDoor.workPoint;},
      approach:informationDoor.approach,anchor:stage.anchor,pitch:-.16,narrowFov:76,
      createStage:()=>stage,createSession(){
        const session=window.ScienceLiveSensorSession.create(window.SampleFreshnessCore);
        actions=window.ScienceSensorBenchInteraction.create({stage,session,transitFactory:window.ScienceSensorTransit,
          reduced:()=>optionallyReduced.matches,paintUI:stagePanel});
        return session;
      },
      canTapPacket:()=>packetIdle,
      pendingSensorPanel:()=>pendingPanel,
      presentSensorPanel(ticket){if(ticket===pendingPanel)showPanel(ticket);},
      requestBenchAction(action,id){
        if(action==='press'&&pendingPanel)return false;
        const held=drag?.paper,owns=held?.action==='packet'&&held.room===r;
        if(action==='reset'&&owns)abortPaperDrag();
        const accepted=actions?.request(action,id);
        if(action==='press'&&accepted&&owns&&drag?.paper===held)abortPaperDrag();
        return accepted;
      },
      cancelBenchAction:()=>actions?.cancel(),
      repaintBench:()=>actions?.repaint(),
      tickBenchAction:dt=>actions?.tick(dt),
      createControls:(parent,onAction)=>window.ScienceSensorControls.build({parent,onAction,reader:typeof stage.receiverReading==='function',
       onExitFocus:()=>{if(inspectionRoom===r&&r.sensorLooking)endBenchInspection();root.focus({preventScroll:true});}})};
   roomMap.set('information',r);
   try{reliabilityMount=window.ScienceReliabilityHallMount?.install({T,scene,room:r,stage,core:window.AiReliabilityCore,source:window.ReliabilityStage,renderer,canvas,document,
     scope:()=>({room:physicalRoom,atBench:closeToBench(),traveling:roomTransit||path.length>0,inspection:!!inspectionRoom,drag,screenDrag,
       moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),hidden:document.hidden||document.visibilityState==='hidden',busy:busy()||$('destinations').open,renderer,scene}),motion,bounds:campus.bounds,radius:playerRadius})??null;}catch(_){reliabilityMount=null;}
   if(reliabilityMount&&window.ScienceReliabilityHallEntry)try{
     reliabilityHall=window.ScienceReliabilityHallEntry.install({T,scene,mount:reliabilityMount,room:r,renderer,canvas,root,controlsHost:$('live-bench-anchor'),motion,bounds:campus.bounds,radius:playerRadius,evidence:window.ReliabilityEvidence,nearAPI:window.ScienceReliabilityHallNear,recordsAPI:window.ScienceReliabilityHallRecords,camera,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,menu:directory.open&&!lab.open&&!$('destinations').open,hidden:document.hidden||document.visibilityState==='hidden',
         focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,inspection:!!inspectionRoom,drag,screenDrag,
         moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
       requestRoute:target=>switchGeo(target,true),requestFront:target=>{if(physicalRoom!==target||!closeToBench()||roomTransit||path.length||busy()||drag||screenDrag||inspectionRoom)return false;
         const aim=target.anchor.getWorldPosition(new T.Vector3());yaw=Math.atan2(pos.x-aim.x,pos.z-aim.z);pitch=target.pitch;keys.clear();last=null;return true;},
       returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
   }catch(_){reliabilityHall=null;}
 }
 const geographyDoor=candidate(window.ScienceGeographyDoor,'geography');
 if(geographyDoor&&campus.earthBench&&window.EarthRotationCore&&window.ScienceLiveEarthSession&&window.ScienceEarthControls){
   const stage=campus.earthBench;
   const earthView=narrow=>geographyDoor.toWorld(.42,narrow?2.09:2.00),reachSeats=[earthView(false),earthView(true)];
   // Arrival framing changes with width, but the installed globe does not move.
   roomMap.set('geography',{name:'地理馆',labName:'地球自转与昼夜',door:geographyDoor,get view(){return earthView(innerWidth<680);},
      ...(typeof geographyDoor.globeReach==='function'&&typeof geographyDoor.globeTransfer==='function'&&typeof window.ScienceLiveEarthGrab?.canPress==='function'?{
         globeReach(p){return reachSeats.some(seat=>this.door.globeReach(p,seat,this.door.rects));},
         globeTransfer(p,to){return this.door.globeTransfer(p,to.transfer,[...(to.arrive||[]),to.view],
            {solids:this.door.rects,bounds:campus.bounds,step:motion.step,route:window.ScienceWalkRoutes?.route});},
         canPressGlobe:pointer=>window.ScienceLiveEarthGrab.canPress(T,{stage,raycaster:pointer,opaqueRoots:[campus.root]})
      }:{}),
      approach:geographyDoor.approach,anchor:stage.anchor,pitch:-.15,deactivateBenchOnLeave:true,
      createStage:()=>stage,createSession:()=>window.ScienceLiveEarthSession.create(window.EarthRotationCore),
      createControls:(parent,onAction)=>window.ScienceEarthControls.build({parent,onAction,withPair:true,onExitFocus:()=>{
        if(inspectionRoom?.labName==='地球自转与昼夜'&&inspectionRoom.earthPairLooking)endBenchInspection();
        root.focus({preventScroll:true});
      }})});
   const api=window.ScienceFrontBench,placement=window.ScienceFrontPlacement?.make(geographyDoor);
   const hall=scene.getObjectByName('geography pavilion');
   if(hall&&api&&placement&&window.ScienceFrontControls&&window.ColdFrontCore&&window.ColdFrontVolume){
     const holder=new T.Group();holder.position.set(placement.landmark.x,0,placement.landmark.z);hall.add(holder);
     const stage2=api.build(T,holder,{core:window.ColdFrontCore,volume:window.ColdFrontVolume});
     const base=roomMap.get('geography'),shared=Object.freeze({...geographyDoor,rects:placement.rects});
     base.door=shared;base.stationObject=stage.root;base.transfer=placement.entry;
     const front={name:base.name,labName:'冷锋与抬升',door:shared,get view(){return innerWidth<680?placement.narrowPoint:placement.workPoint;},transfer:placement.entry,get narrowFov(){const a=camera?.aspect;return Number.isFinite(a)&&a>0?Math.max(72,Math.min(108,Math.atan(.56/a)*360/Math.PI)):96;},
       resumeMountedControls:true,
       approach:geographyDoor.approach,anchor:stage2.anchor,get pitch(){
        if(innerWidth<680)return -.14;
        // The short seated view must include both the terrain-level
        // parcel at 0 m and the 2 km runner. Moving the eye a full .10
        // rad down the image puts that real parcel behind the worksheet;
        // leaving it unchanged at adjacent widths hides the top runner.
        // Keep one continuous compromise height, without changing the
        // camera's free look, the seat, or any physical coordinates.
        const h=typeof innerHeight==='number'?innerHeight:0;
        return -.24+(h>=380?.052*Math.max(0,Math.min(1,(530-h)/130)):0);
       },stationObject:stage2.root,
       createStage:()=>stage2,createSession:()=>api.createSession(window.ColdFrontCore),frontRecords:window.ScienceFrontRecords?.create(),
       createControls:(parent,onAction)=>window.ScienceFrontControls.build({parent,onAction,withRuler:true,withRecords:!!window.ScienceFrontRecords,onExitFocus:()=>{
         if(inspectionRoom===front&&front.frontLooking)endBenchInspection();
         root.focus({preventScroll:true});
       }}),otherStation:base};
     base.otherStation=front;
     try{moonHall=window.ScienceMoonHallVisit?.install({T,scene,renderer,canvas,walkerCamera:camera,root,document,controlsHost:$('live-bench-anchor'),home:base,front,
       source:window.MoonPhaseStage,core:window.MoonPhaseCore,evidence:window.MoonPhaseEvidence,apparatusAPI:window.ScienceMoonHallApparatus,
       nearAPI:window.ScienceMoonHallRuntime,freeAPI:window.ScienceMoonHallFreeView,motion,bounds:campus.bounds,radius:playerRadius,
       scope:()=>({room:physicalRoom,renderer,scene,atBench:closeToBench(),traveling:roomTransit||path.length>0,
         modal:busy()||$('destinations').open,busy:!!inspectionRoom,drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))}),
       onModal:()=>{keys.clear();last=null;root.focus({preventScroll:true});},onExit:()=>{keys.clear();last=null;root.focus({preventScroll:true});}})??null;}catch(_){moonHall=null;}
   }
 }
 const mathDoor=candidate(window.ScienceMathDoor,'math');
 if(mathDoor&&campus.mathCubeBench&&window.CubeNetCore&&window.ScienceLiveCubeSession&&window.ScienceCubeControls){
   const stage=campus.mathCubeBench;
   roomMap.set('math',{stationId:'math',name:'数学馆',labName:'立方体折叠',mathTool:'cube',mathTools:campus.mathToolDisplay?{}:null,door:mathDoor,get view(){return mathDoor.toWorld(-.42,innerWidth<680?1.62:1.26);},
      approach:mathDoor.approach,anchor:stage.anchor,pitch:-.32,deactivateBenchOnLeave:true,
      createStage:()=>stage,createSession:()=>window.ScienceLiveCubeSession.create(window.CubeNetCore),
      createControls:(parent,onAction)=>window.ScienceCubeControls.build({parent,onAction,onExitFocus:()=>{if(cubeNearOwns(physicalRoom))requestCubeNearReturn();root.focus({preventScroll:true});}})});
 }
 if(waterDoor&&campus.waterBench?.display&&window.ScienceLiveWaterStage&&window.WaterFeedbackCore&&window.ScienceLiveWaterSession&&window.ScienceLiveWaterControls){
   const {anchor,display}=campus.waterBench;
   roomMap.set('technology',{name:'通用技术馆',labName:'双水箱',door:waterDoor,view:waterDoor.toWorld(-.12,1.86),approach:[],anchor,pitch:-.21,
      waterRecords:window.ScienceLiveWaterRecords&&window.WaterFeedbackEvidence?window.ScienceLiveWaterRecords.create(window.WaterFeedbackEvidence):null,
      createStage(){
        const stage=window.ScienceLiveWaterStage.build(T,anchor,{display}),dial=campus.waterBench.durationDial;
        const paint=stage.update;
        if(dial)stage.pickDuration=(pointer,{state,opaqueRoots})=>state.durationAdjustmentAllowed?dial.pick(pointer,{opaqueRoots}):null;
        stage.update=state=>{
          if(dial&&dial.getValue()!==state.duration)dial.select(state.duration);
          // Retain the actual original core sample, rather than using
          // the current feedback liquid height as a supposed measurement.
          const sample=roomMap.get('technology')?.session?.solutionFor(state)?.groups?.feedback?.sensor??null;
          // A dry, paused zero state has a command but hasn't delivered water.
          return paint({...state,...(dial&&state.t===0&&!state.running?{flow:0}:null),feedbackSensor:sample});
        };
        return stage;
      },createSession:()=>window.ScienceLiveWaterSession.create(window.WaterFeedbackCore),
      createControls:(parent,onAction)=>window.ScienceLiveWaterControls.build({parent,onAction,withDuration:!!campus.waterBench.durationDial,withTarget:true,withRecords:!!(window.ScienceLiveWaterRecords&&window.WaterFeedbackEvidence),withReader:true})});
 }
 if(prismDoor&&campus.prismBench&&window.ScienceLivePrismSession&&window.SciencePrismControls){
   const stage=campus.prismBench;
   roomMap.set('physics',{name:'物理馆',labName:'三棱镜色散',door:prismDoor,get view(){return innerWidth<680?prismDoor.toWorld(1.30,2.68):prismDoor.toWorld(1.35,2.40);},approach:[prismDoor.toWorld(0,1.34)],anchor:stage.anchor,stage,get pitch(){return innerWidth<680?-.38:-.31;},narrowFov:76,yawOffset:.20,
      createStage:()=>stage,createSession:()=>window.ScienceLivePrismSession.create(window.DispersionCore),
      createControls:(parent,onAction)=>window.SciencePrismControls.build({parent,onAction,
       onReceiverReturn:()=>root.focus({preventScroll:true})})});
 }
 if(campus.lensBench){
   const prism=roomMap.get('physics');
   const lens=window.ScienceLensHallNavigation.link({prism,stage:campus.lensBench,viewport:()=>({width:innerWidth,height:innerHeight,walker:pos}),
     createSession:()=>window.ScienceLiveLensSession.create(window.ImagingCore,window.ImagingParameters),
     createControls:(parent,onAction)=>window.ScienceLensHallControls.build({parent,onAction,withScreenView:true,withRecords:true,onExitFocus:()=>root.focus({preventScroll:true})})
   });
   try{
     physicsCircuit=window.ScienceCircuitHallRuntime?.install({T,prism,lens,core:window.ScienceCircuitCore,
       geometry:window.ScienceCircuitHallSeriesBench,physical:window.CircuitPhysical,passives:window.CircuitModelPassives,
       power:window.CircuitModelPower,switches:window.CircuitModelSwitch,
       inspectionFactory:circuitInspectFlag?window.ScienceCircuitInspectionFixture:null,
       viewport:()=>({width:innerWidth,height:innerHeight}),walker:()=>pos,
       controlsHost:$('enter-hall').parentElement,mayEdit:()=>!circuitInspect&&circuitSeated()&&!!stirCanvasContext(renderer),
       returnFocus:cause=>{
         const keyboard=cause==='keyboard';
         if(keyboard)root.classList.remove('walk-pointer-input');
         root.classList.toggle('walk-keyboard-return',keyboard);
         root.focus({preventScroll:true});
       }})??null;
   }catch(_){physicsCircuit=null;}
   if(physicsCircuit&&window.ScienceTransformerHallDisplay)try{
     transformerDisplay=window.ScienceTransformerHallDisplay.install({T,world:scene,circuit:physicsCircuit,
       donor:window.TurnsRatioStage,core:window.TransformerTurnsCore,orbit:window.BuoyancyOrbit,renderer,root,canvas,
       scope:()=>({eligible:circuitSeatEligible()&&!circuitCompare?.blocks&&!inductionHall?.blocks&&!inductionHall?.finderPending,finderEligible:circuitFinderSeat()&&!inductionHall?.blocks&&!inductionHall?.finderPending,seat:[pos.x,pos.z,yaw,pitch],renderer,scene,focused:document.hasFocus?.()!==false,
         inspection:!!(circuitInspect||inspectionRoom||opticalNearDraw||physicsBuoyancy?.near||physicsBuoyancy?.holding||slitHeldView()),
         drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))}),
       retireCircuit:()=>{inductionHall?.cancelFinder();circuitKnifeDraw=null;physicsCircuit.suspend();keys.clear();last=null;},
       returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
   }catch(_){transformerDisplay=null;}
   if(physicsCircuit&&window.ScienceInductionHallSession&&window.ScienceInductionHallSupport)try{
     inductionHall=window.ScienceInductionHallSession.install({T,world:scene,circuit:physicsCircuit,transformer:transformerDisplay,
       donor:window.InductionStage,core:window.InductionCore,orbit:window.BuoyancyOrbit,support:window.ScienceInductionHallSupport,renderer,root,canvas,
       scope:()=>({ready:circuitSeatEligible()&&!circuitCompare?.blocks,finderEligible:circuitFinderSeat(),currentOrdinary:!!circuitPresentedKnife(),
         seat:[pos.x,pos.z,yaw,pitch],anchor:physicsCircuit.station.anchor,door:physicsCircuit.station.door,rects:physicsCircuit.station.door.rects,renderer,scene,
         focused:document.hasFocus?.()!==false,
         inspection:!!(circuitInspect||inspectionRoom||opticalNearDraw||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||slitHeldView()||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()),
         drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k))}),
       retireCircuit:()=>{transformerDisplay?.cancelFinder();circuitKnifeDraw=null;physicsCircuit.suspend();keys.clear();last=null;const enter=$('enter-hall');enter.hidden=true;return true;},
       returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;
   }catch(_){inductionHall=null;}
   if(physicsCircuit&&window.ScienceCircuitHallCompareVisit&&window.ScienceCircuitHallCompareBench)try{
     circuitCompare=window.ScienceCircuitHallCompareVisit.install({T,world:scene,circuit:physicsCircuit,benchFactory:window.ScienceCircuitHallCompareBench,
       core:window.ScienceCircuitCore,physical:window.CircuitPhysical,passives:window.CircuitModelPassives,power:window.CircuitModelPower,switches:window.CircuitModelSwitch,
       renderer,root,canvas,surface:()=>forceReadSurface(renderer),ordinary:()=>circuitPresentedKnife(),
       scope:()=>({eligible:circuitSeatEligible()&&inRoom(),renderer,scene,camera,station:physicalRoom,focused:document.hasFocus?.()!==false,
         seat:[pos.x,pos.z,yaw,pitch],conflict:!!(drag||screenDrag||circuitInspect||circuitInspectPointer||inspectionRoom||opticalNearDraw||slitHeldView()||microscopeInspection?.blocks()||
         transformerDisplay?.blocks||transformerDisplay?.finderPending||inductionHall?.blocks||inductionHall?.finderPending||
         leftPorcelainInputOwned()||massBlocked()||crystalArea?.claimed()||thermalArea?.claimed()||physicsBuoyancy?.near||physicsBuoyancy?.holding||
         physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||
         ['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)))}),
       retireCircuit:()=>{transformerDisplay?.cancelFinder();inductionHall?.cancelFinder();circuitKnifeDraw=null;physicsCircuit.suspend();keys.clear();last=null;
         transformerDisplay?.updateNav();inductionHall?.updateNav();if(circuitInspectButton)circuitInspectButton.hidden=true;return true;},
       muteHud:()=>muteCircuitWalkHud(),restoreHud:leased=>restoreCircuitWalkHud(leased),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;
   }catch(_){circuitCompare=null;}
   if(physicsCircuit&&window.ScienceBuoyancyHallRuntime)try{
     physicsBuoyancy=window.ScienceBuoyancyHallRuntime.install({T,scene,campus,prism,lens,circuit:physicsCircuit,
       core:window.BuoyancyCore,donor:window.BuoyancyStage,orbit:window.BuoyancyOrbit,tableFactory:window.ScienceForceMeterTable,
       renderer,root,canvas,controlsHost:$('live-bench-anchor'),motion,radius:playerRadius,bounds:campus.bounds,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitHeldView()||opticalNearDraw||opticalOwns(physicalRoom)&&(opticalHall.lab.isHeld()||opticalHall.lab.nearId()!==null)),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),
         renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
   }catch(_){physicsBuoyancy=null;}
   if(physicsBuoyancy&&window.SciencePendulumHallMount)try{
     physicsPendulumMount=window.SciencePendulumHallMount.install({T,scene,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,
       benchFactory:window.SciencePendulumHallBench,core:window.PendulumPeriodCore,donor:window.PendulumPeriodStage,tableFactory:window.ScienceForceMeterTable,
       renderer,canvas,root,radius:playerRadius,scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitOnCanvas||opticalNearDraw||physicsBuoyancy.near||physicsBuoyancy.holding||physicsBuoyancy.image||physicsAccelerationHall?.blocksCanvas()),
         optical:opticalOwns(physicalRoom),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene})});
   }catch(_){physicsPendulumMount=null;}
   if(physicsBuoyancy&&window.ScienceAccelerationHallMount)try{
     physicsAccelerationMount=window.ScienceAccelerationHallMount.install({T,scene,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,pendulum:physicsPendulumMount,
       core:window.AccelerationCore,donor:window.AccelerationStage,renderer,canvas,makeCanvas:()=>document.createElement('canvas'),
       scope:()=>({room:physicalRoom,hidden:document.hidden,busy:busy()||$('destinations').open,renderer,scene}),radius:playerRadius});
   }catch(_){physicsAccelerationMount=null;}
   if(physicsAccelerationMount&&window.ScienceAccelerationHallRuntime)try{
     physicsAccelerationHall=window.ScienceAccelerationHallRuntime.install({T,scene,mount:physicsAccelerationMount,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,pendulum:physicsPendulumMount,
       renderer,canvas,root,controlsHost:$('live-bench-anchor'),motion,bounds:campus.bounds,radius:playerRadius,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,menu:directory.open===true&&!lab.open&&!$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitOnCanvas||opticalNearDraw||tableOwns(physicalRoom)||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image),
         drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
   }catch(_){physicsAccelerationHall=null;}
   if(physicsPendulumMount&&window.SciencePendulumHallVisit)try{
     physicsPendulumHall=window.SciencePendulumHallVisit.install({T,scene,mount:physicsPendulumMount,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,acceleration:physicsAccelerationHall,
       renderer,canvas,root,controlsHost:$('live-bench-anchor'),motion,bounds:campus.bounds,radius:playerRadius,orbit:window.BuoyancyOrbit,evidence:window.PendulumPeriodEvidence,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,menu:directory.open===true&&!lab.open&&!$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitOnCanvas||opticalNearDraw||tableOwns(physicalRoom)||physicsAccelerationHall?.blocksCanvas()||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image),
         optical:opticalOwns(physicalRoom),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
   }catch(_){physicsPendulumHall=null;}
   if(physicsPendulumHall&&physicsAccelerationHall&&window.ScienceInclineHallMount&&window.ScienceInclineHallVisit)try{
     physicsInclineMount=window.ScienceInclineHallMount.install({T,scene,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,pendulum:physicsPendulumMount,cart:physicsAccelerationHall,
       core:window.InclineParameters,donor:window.InclineStage,tableFactory:window.ScienceForceMeterTable,makeCanvas:()=>document.createElement('canvas'),motion,routes:window.ScienceWalkRoutes,bounds:campus.bounds,radius:playerRadius});
     if(physicsInclineMount)physicsInclineHall=window.ScienceInclineHallVisit.install({T,scene,mount:physicsInclineMount,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,pendulum:physicsPendulumMount,cart:physicsAccelerationHall,
       renderer,canvas,root,controlsHost:$('live-bench-anchor'),radius:playerRadius,core:window.InclineParameters,nearFactory:window.ScienceInclineHallNear,parametersFactory:window.ScienceInclineHallParameters,clockFactory:window.ScienceInclineHallClock,motionControlsFactory:window.ScienceInclineHallMotionControls,recordsFactory:window.ScienceInclineHallRecords,scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,menu:directory.open===true&&!lab.open&&!$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitOnCanvas||opticalNearDraw||tableOwns(physicalRoom)||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||transformerDisplay?.blocks||inductionHall?.blocks),
         optical:opticalOwns(physicalRoom),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene,camera}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
     if(!physicsInclineHall){physicsInclineMount?.dispose();physicsInclineMount=null;}
   }catch(_){physicsInclineHall?.dispose();physicsInclineHall=null;physicsInclineMount?.dispose();physicsInclineMount=null;}
   if(physicsInclineHall&&window.ScienceSoundHallMount&&window.ScienceSoundHallVisit)try{
     const S=window.SoundWaveCore,Core=Object.freeze({defaults:S.defaults,solve:S.solve,compareTimbre:S.compareTimbre,sampleTimbre:S.sampleTimbre});
     physicsSoundMount=window.ScienceSoundHallMount.install({T,scene,prism,lens,circuit:physicsCircuit,buoy:physicsBuoyancy,pendulum:physicsPendulumHall,cart:physicsAccelerationHall,incline:physicsInclineHall,
       Core,Instrument:window.SoundWaveInstrument,Diagram:window.SoundWaveDiagram,Factory:window.ScienceSilentSoundWaveApparatus,tableFactory:window.ScienceForceMeterTable,motion,bounds:campus.bounds,radius:playerRadius});
     if(physicsSoundMount)physicsSoundHall=window.ScienceSoundHallVisit.install({T,scene,mount:physicsSoundMount,renderer,canvas,root,controlsHost:$('live-bench-anchor'),Core,Diagram:window.SoundWaveDiagram,nearFactory:window.ScienceInclineHallNear,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,menu:directory.open&&!lab.open&&!$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||slitOnCanvas||opticalNearDraw||tableOwns(physicalRoom)||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||transformerDisplay?.blocks||inductionHall?.blocks),
         optical:opticalOwns(physicalRoom),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene,camera}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}});
     if(!physicsSoundHall){physicsSoundMount?.dispose();physicsSoundMount=null;}
   }catch(_){physicsSoundHall?.dispose();physicsSoundHall=null;physicsSoundMount?.dispose();physicsSoundMount=null;}
   if(prism&&window.ScienceOpticalHallWorkbench&&window.OpticalWorkbenchStage){
     try{const lab=window.ScienceOpticalHallWorkbench.install({T,E:window.OpticalEngine,Factory:window.OpticalWorkbenchStage,Support:window.ScienceOpticalHallSupport,
       sourceAssembly:window.OpticalSourceAssembly,observation:window.OpticalObservation,prism,makeCanvas:()=>document.createElement('canvas'),
       canEnter:opticalOldReady,scope:opticalScope,onDirty:()=>{inspectionDirty=true;},retireHost:opticalRetireHost,returnFocus:()=>root.focus({preventScroll:true})});
       if(lab){
        opticalHall={room:prism,lab,button:null,departure:null,slit:null};
        if(window.ScienceDoubleSlitHall)try{opticalHall.slit=window.ScienceDoubleSlitHall.install({T,C:window.DoubleSlitCore,G:window.DoubleSlitStage,E:window.DoubleSlitEvidence,O:window.BuoyancyOrbit,
          scene,prism,workbench:lab,host:root,canvas,renderer,controlsHost:$('live-bench-anchor'),scope:slitScope,canEnter:opticalOldReady,onMode:requestOpticalMode,onDirty:()=>{inspectionDirty=true;},retireHost:opticalRetireHost,returnFocus:()=>root.focus({preventScroll:true})});}catch(_){opticalHall.slit=null;}
       }
     }catch(_){opticalHall=null;}
   }
   if(physicsSoundHall&&window.ScienceCollisionHallVisit)try{
     physicsCollisionHall=window.ScienceCollisionHallVisit.install({T,scene,renderer,canvas,root,controlsHost:root.parentElement,prism,
       peers:[prism,lens,physicsCircuit?.station,physicsBuoyancy?.station,physicsPendulumHall?.station,physicsAccelerationHall?.station,physicsInclineHall?.station,physicsSoundHall?.station],
       Mount:window.ScienceCollisionHallMount,Runtime:window.ScienceCollisionHallRuntime,Core:window.CollisionCartCore,Stage:window.CollisionCartStage,Clock:window.CartCollisionClock,Evidence:window.CartCollisionEvidence,
       motion,bounds:campus.bounds,radius:playerRadius,makeCanvas:()=>document.createElement('canvas'),
       scope:()=>({room:physicalRoom,position:pos,yaw,pitch,camera,renderer,scene,canvas,inside:inRoom(),atBench:closeToBench(),busy:busy()||$('destinations').open,hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,drag:!!(drag||screenDrag),moving:keys.size>0,
         otherOwner:!!(inspectionRoom||circuitInspect||circuitCompare?.active||opticalNearDraw||slitOnCanvas||slitHeldView()||opticalOwns(physicalRoom)||physicsSoundHall?.blocksCanvas()||physicsInclineHall?.blocksCanvas()||physicsPendulumHall?.blocksCanvas()||physicsAccelerationHall?.blocksCanvas()||physicsBuoyancy?.near||physicsBuoyancy?.holding||physicsBuoyancy?.image||transformerDisplay?.blocks||inductionHall?.blocks)}),
       restoreWalk:home=>{if(physicalRoom===home.room&&!roomTransit&&!path.length){pos={...home.position};yaw=home.yaw;pitch=home.pitch;}keys.clear();last=null;root.focus({preventScroll:true});}})??null;
   }catch(_){physicsCollisionHall=null;}
 }
 if(filterDoor&&campus.filterBench&&window.ScienceLiveFilterSession&&window.ScienceFilterControls){
   const stage=campus.filterBench;
   roomMap.set('chemistry',{name:'化学馆',labName:'过滤',door:filterDoor,get view(){return innerWidth<680?filterDoor.toWorld(1.25,2.65):filterDoor.workPoint;},approach:[filterDoor.toWorld(0,1.85)],anchor:stage.anchor,stage,pitch:-.34,yawOffset:.16,pauseOnHide:true,
      createStage(){
        const exchange=window.ScienceFilterPaperExchange?.build(T,stage);
        if(exchange){
          stage.pickPaper=(pointer,{state,opaqueRoots})=>exchange.pick(pointer,state,{opaqueRoots});
          stage.syncPaper=state=>{
            if(state.paperExchangeAllowed)exchange.choose(String(state.pore),state);
            const installedPore=Number(exchange.getPreset());
            return {installedPore,counterfactual:installedPore!==state.pore};
          };
          // The progress scrubber rewinds the current apparatus; only an
          // explicit dry selection or a fresh trial adopts comparison paper.
          stage.keepMountedPaperAfterScrub=(session,state)=>{
            const mounted=exchange.getPreset();
            return Number(mounted)===state.pore?state:session.dispatch('paper',mounted);
          };
          stage.beginPaperTrial=state=>exchange.choose(String(state.pore),{...state,running:false});
        }
        return stage;
      },createSession:()=>window.ScienceLiveFilterSession.create(window.WaterFiltrationCore),
      createControls:(parent,onAction)=>window.ScienceFilterControls.build({parent,onAction,inspectionHost:root,withPaper:typeof stage.pickPaper==='function',
       onExitFocus:()=>{if(inspectionRoom?.filterLooking)endBenchInspection();root.focus({preventScroll:true});}})});
 }
 const filterRoom=roomMap.get('chemistry'),titrationAPI=window.ScienceTitrationHallBench;
 const titrationPlan=window.ScienceTitrationHallPlacement?.plan(filterDoor);
 const wetHall=scene.getObjectByName('chemistry pavilion');
 if(filterRoom&&wetHall&&titrationAPI&&titrationPlan&&window.TitrationCore&&window.TitrationStage&&window.ScienceTitrationHallControls){
   const dims=window.ScienceTitrationHallPlacement.dims,holder=new T.Group();holder.position.set(dims.x,0,dims.z);wetHall.add(holder);
   const draft=titrationAPI.build(T,holder,{source:window.TitrationStage,core:window.TitrationCore,dims});
   const shared=Object.freeze({...filterDoor,rects:titrationPlan.rects});
   const mount=()=>draft.mount();
   // Both classroom benches share the existing delayed same-hull handoff.
   // A stopped trip keeps the departure bench until real arrival commits.
   filterRoom.door=shared;filterRoom.transfer=titrationPlan.transfer;filterRoom.prepareNearby=mount;filterRoom.stationObject=filterRoom.stage.root;
   filterRoom.transactionalTransfer=true;filterRoom.returnAimOnEarlyAbort=true;
   const titration={name:filterRoom.name,labName:'酸碱滴定',door:shared,transfer:titrationPlan.transfer,transactionalTransfer:true,returnAimOnEarlyAbort:true,
    depart:[titrationPlan.narrowAisle],arrive:[titrationPlan.narrowAisle],
    get view(){return innerWidth<680?titrationPlan.narrow:titrationPlan.wide;},
    get pitch(){return innerWidth<680?-.22:-.08;},narrowFov:76,approach:filterDoor.approach,anchor:draft.anchor,stationObject:draft.root,prepareNearby:mount,
    createStage:()=>draft,createSession:()=>titrationAPI.createSession(window.TitrationCore),
    createControls:(parent,onAction)=>window.ScienceTitrationHallControls.build({parent,onAction,withMeniscus:true,withValve:true,onExitFocus:()=>{
      root.focus({preventScroll:true});
      if(inspectionRoom===titration&&titration.titrationReading)endBenchInspection();
    }}),
    otherStation:filterRoom};
   filterRoom.otherStation=titration;
   try{galvanicHall=window.ScienceGalvanicHall?.install({T,scene,wet:wetHall,filter:filterRoom,titration,core:window.GalvanicCellCore,source:window.GalvanicCellStage,motion,bounds:campus.bounds,radius:playerRadius,reducedMotion:optionallyReduced.matches,onRequest:galvanicRequest})??null;}catch(_){galvanicHall=null;}
   if(galvanicHall)try{moleculeHall=window.ScienceMoleculeHall?.install({T,scene,wet:wetHall,filter:filterRoom,titration,galvanic:galvanicHall,donor:window.MoleculeExhibitApparatus,orbit:window.MoleculeOrbit,document,onRequest:moleculeRequest})??null;}catch(_){moleculeHall=null;}
   leftPorcelainGate=window.ScienceLeftPorcelainHost?.createGate()??null;
   if(galvanicHall)try{weakAcidMount=window.ScienceWeakAcidHallMount?.install({T,scene,wet:wetHall,filter:filterRoom,titration,galvanic:galvanicHall.station,
     core:window.WeakAcidCore,source:window.WeakAcidStage,renderer,canvas,document,
     scope:()=>({room:physicalRoom,inRoom:inRoom(),position:pos,atBench:closeToBench(),hidden:document.hidden||document.visibilityState==='hidden'||document.hasFocus?.()===false,
       busy:!!leftPorcelainGate?.blocked()||busy()||$('destinations').open,traveling:roomTransit||path.length>0,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),
       drag,screenDrag,inspection:!!inspectionRoom,renderer,scene})})??null;}catch(_){weakAcidMount=null;}
   if(weakAcidMount)try{weakAcidHall=window.ScienceWeakAcidHallVisit?.install({T,scene,mount:weakAcidMount,peers:[filterRoom,titration,galvanicHall.station,...(moleculeHall?[moleculeHall.station]:[])],renderer,canvas,root,camera,motion,bounds:campus.bounds,radius:playerRadius,
     scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:!!leftPorcelainGate?.blocked()||busy()||$('destinations').open,directoryOpen:directory.open,labOpen:lab.open,destinationsOpen:$('destinations').open,
       hidden:document.hidden||document.visibilityState==='hidden',focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,inspection:!!inspectionRoom,drag,screenDrag,
       moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
     requestRoute:to=>switchGeo(to,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;}catch(_){weakAcidHall=null;}
   if(weakAcidHall)try{leftPorcelainInstall(T,wetHall);}catch(_){leftPorcelainDispose();}

 }
 if(microDoor&&campus.microscopeBench&&window.ScienceLiveMicroscopeStage&&window.ScienceLiveMicroscopeSession&&window.ScienceMicroscopeControls){
   const anchor=campus.microscopeBench;
   const originals=new Set(['specimen-tray','bell-jar-thick-shell','brass-cloche-handle','ceramic-specimen-pot','recessed-sample-medium','blank-brass-specimen-plate','label-wedge']);
   const savedProps=new Map(anchor.children.filter(node=>originals.has(node.name)).map(node=>[node,node.visible]));
   const r={name:'生物馆',labName:'植物细胞显微镜',door:microDoor,view:microDoor.toWorld(0,-.68),approach:microDoor.approach,anchor,get pitch(){return innerWidth<680?-.47:-.31;},hideStageOnExit:true,
     createStage(){
       const C=window.MicroscopeCore,S=window.MicroscopeSlide;
       if(window.ScienceMicroscopeSamples&&window.ScienceMicroscopeSampleRack&&window.ScienceMicroscopeSampleWitness)
         r.samples=window.ScienceMicroscopeSamples.create(C,S);
       const stage=window.ScienceLiveMicroscopeStage.build(T,anchor,{core:C,slide:S,samples:r.samples,sampleRack:window.ScienceMicroscopeSampleRack});
       if(stage?.stock)r.sampleWitness=window.ScienceMicroscopeSampleWitness.install(T,{stage,scene,renderer});
       return stage;
     },
     restoreProps(){r.stage?.setSampleRackVisible(false);r.sampleWitness?.retire();for(const [node,visible] of savedProps)node.visible=visible;},
     hideProps(){for(const node of savedProps.keys())node.visible=false;r.stage?.setSampleRackVisible(true);},
     createSession:()=>window.ScienceLiveMicroscopeSession.create(window.MicroscopeCore,window.MicroscopeSlide,r.samples),
     createControls(parent,onAction){
       const shot=element('figure');shot.hidden=true;shot.id='ocular-view';
       const sample=element('canvas');sample.width=144;sample.height=144;
       const specimen='洋葱表皮示意片的实时模拟目镜视野';
       sample.setAttribute('aria-label',specimen);
       const caption=element('figcaption'),label=element('span','洋葱表皮示意'),observed=element('span'),measured=element('span');
       label.className='ocular-specimen';observed.className='ocular-observation';measured.className='ocular-measurement';
       observed.hidden=true;observed.setAttribute('role','status');
       caption.append(label,observed,measured);shot.append(sample,caption);
       document.querySelector('main').append(shot);
       const ctl=window.ScienceMicroscopeControls.build({parent,onAction:(kind,value)=>{if(microscopeNear?.owns(r)){if(!microscopeNear.pageActive||microscopeNear.phase==='returning')return;microscopeNear.dirty('parameter');}if(screenDrag?.plan.kind==='microscopeTraverse')stopMicroscopeTraverse();onAction(kind,value);},onExitFocus:()=>{
         // The native HUD consumes Escape before the window handler. A
         // still-held physical slide must release along with any HUD grip.
         if(screenDrag?.station===r&&['slide','microscopeLight','microscopeFocus','microscopeTraverse','microscopeSample'].includes(screenDrag.plan?.kind))clearScreenDrag();
         if(microscopeNear?.owns(r))microscopeNear.park('hud-escape');
         root.focus({preventScroll:true});
       },onOcular:()=>{
         if(microscopeInspection?.blocks())return;
         if(microscopeNear?.owns(r)){if(!microscopeNear.pageActive||microscopeNear.phase==='returning')return;microscopeNear.dirty('ocular');}
         if(screenDrag?.station===r&&['microscopeLight','microscopeFocus','microscopeTraverse','microscopeSample'].includes(screenDrag.plan.kind))clearScreenDrag();
         shot.hidden=!shot.hidden;ctl.setOcularVisible(!shot.hidden);if(shot.hidden)r.ocularJournal?.park();r.drawOcular();
       }});
       ctl.ocular.setAttribute('aria-controls',shot.id);
       r.ocularJournal=microscopeVisitJournal(r,ctl,shot,sample,specimen,label,observed,measured);
       r.drawOcular=()=>r.ocularJournal.draw();
       r.closeOcular=()=>{if(!shot.hidden){shot.hidden=true;ctl.setOcularVisible(false);}r.ocularJournal.park();};
       microscopeInspection=window.ScienceMicroscopeInspection?.install({T,room:r,ctl,shot,scene,renderer,root,canvas,
         ordinaryCamera:()=>camera,orbit:window.BuoyancyOrbit,
         scope:()=>({room:physicalRoom,atBench:closeToBench(),busy:busy()||$('destinations').open,hidden:document.hidden,traveling:roomTransit||path.length>0,other:!!(inspectionRoom||biologyLeaf?.near||biologyCell?.near||circuitInspect||circuitCompare?.active||microscopeNear?.excludesStructure()),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),scene,renderer}),
         surface:()=>forceReadSurface(renderer),focus:()=>{keys.clear();root.focus({preventScroll:true});},
         openEye:()=>{shot.hidden=false;ctl.setOcularVisible(true);r.drawOcular();},closeEye:r.closeOcular,reduced:()=>optionallyReduced.matches})??null;
       microscopeNear=window.ScienceMicroscopeTraverseNear?.install({T,room:r,ctl,shot,structureEntry:microscopeInspection?.entry,root,canvas,
         scope:()=>({room:physicalRoom,position:pos,yaw,pitch,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,hidden:document.hidden||document.visibilityState==='hidden',focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,other:!!(microscopeInspection?.blocks()||inspectionRoom||biologyLeaf?.near||biologyLeaf?.holding||biologyLeaf?.image||biologyCell?.near||biologyCell?.holding||biologyCell?.image||circuitInspect||circuitCompare?.active||opticalNearDraw),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene,camera}),
         surface:forceReadSurface,receipt:()=>microscopeTraverseReceipt(r),objectiveReceipt:()=>microscopeObjectiveDraw,drawCommitted:dayDrawCommitted,planAt:e=>microscopeTraversePlan(r,e),pointVisible:e=>microscopeTraverseCanvas(e)&&!!microscopePresentedInput(r,e),
         revoke:()=>{if(screenDrag?.station===r)clearScreenDrag();stopMicroscopeTraverse();microscopeObjectiveDraw=null;r.ocularJournal?.park();keys.clear();},focus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;
       return ctl;
     }};
   // Keep the stock microscope independently mountable. Only a flower
   // actually drawn in the complete walk renderer may claim a petal input.
   const flower=window.ScienceBrassicaHall?.link({T,parent:campus.greenhouse,micro:r,door:microDoor,
     guard:(...args)=>typeof flowerPresented==='function'?flowerPresented(...args):null});
   roomMap.set('biology',r);
   if(flower&&window.ScienceLeafLightHall)try{
     biologyLeaf=window.ScienceLeafLightHall.install({T,scene,hall:campus.greenhouse,micro:r,flower,
       core:window.LeafLightCore,evidence:window.LeafLightEvidence,donor:window.LeafLightStage,
       renderer,root,canvas,controlsHost:$('live-bench-anchor'),motion,radius:playerRadius,bounds:campus.bounds,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||opticalNearDraw||microscopeInspection?.blocks()||microscopeNear?.blocksCanvas(physicalRoom)),drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;
   }catch(_){biologyLeaf=null;}
   if(biologyLeaf&&window.ScienceCellHall)try{
     biologyCell=window.ScienceCellHall.install({T,scene,hall:campus.greenhouse,micro:r,flower,leaf:biologyLeaf,
       core:window.CellCore,donor:window.CellStage,orbit:window.BuoyancyOrbit,renderer,root,canvas,controlsHost:$('live-bench-anchor'),motion,radius:playerRadius,bounds:campus.bounds,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy()||$('destinations').open,
         hidden:document.hidden,focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||opticalNearDraw||biologyLeaf?.near||biologyLeaf?.holding||microscopeInspection?.blocks()||microscopeNear?.blocksCanvas(physicalRoom)),drag,screenDrag,renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();root.focus({preventScroll:true});}})??null;
   }catch(_){biologyCell=null;}
   if(biologyCell&&window.ScienceCirculationHallVisit)try{
     biologyCirculation=window.ScienceCirculationHallVisit.install({T,scene,hall:campus.greenhouse,micro:r,flower,leaf:biologyLeaf,cell:biologyCell,
       motion,bounds:campus.bounds,radius:playerRadius,renderer,canvas,walkerCamera:camera,root,controlsHost:$('live-bench-anchor'),
       core:window.CirculationCore,donor:window.CirculationStage,orbit:window.BuoyancyOrbit,session:window.CirculationSession,evidence:window.CirculationEvidence,
       mountApi:window.ScienceCirculationHallMount,nearApi:window.ScienceCirculationHallNear,
       scope:()=>({room:physicalRoom,position:pos,atBench:closeToBench(),inRoom:inRoom(),busy:busy(),directory:directory.open,lab:lab.open,destination:$('destinations').open,
         hidden:document.hidden||document.visibilityState==='hidden',focused:document.hasFocus?.()!==false,traveling:roomTransit||path.length>0,
         inspection:!!(inspectionRoom||circuitInspect||opticalNearDraw||microscopeInspection?.blocks()||microscopeNear?.blocksCanvas(physicalRoom)||
            biologyLeaf?.near||biologyLeaf?.holding||biologyLeaf?.image||biologyCell?.near||biologyCell?.holding||biologyCell?.image),
         drag,screenDrag,moving:['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].some(k=>keys.has(k)),renderer,scene}),
       requestRoute:target=>switchGeo(target,true),returnFocus:()=>{keys.clear();last=null;root.focus({preventScroll:true});}})??null;
   }catch(_){biologyCirculation=null;}
 }
 if(campus.greenhouse){
   window.ScienceBotanicalContext?.applyEnvironment(T,renderer,campus.greenhouse);
   // Static sun penumbra adds actual structural and plant-to-floor occlusion without a second pass per frame.
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
   const anchor=campus.greenhouse.getWorldPosition(new T.Vector3());
   sun.target.position.copy(anchor);scene.add(sun.target);sun.position.add(anchor);
   sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
   Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:12,far:78});
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.022;
   campus.greenhouse.traverse(o=>{if(o.isMesh){o.castShadow=!!o.material&&!o.material.transparent;o.receiveShadow=true;}});
   // The original leaf assay's dynamic opaque mask is not a static building
   // shadow. Never bake a frozen default mask or a moved specimen's silhouette
   // into this hall's one-time architectural shadow map.
   biologyLeaf?.model.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
   biologyCell?.model.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
   biologyCirculation?.mount.model.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
 }
 landmark=window.ScienceWalkLandmark?.build(T,scene)||null;
 for(const p of campus.portals){
   const b=element('button','走到'+p.label);b.type='button';b.onclick=()=>{$('destinations').open=false;root.focus({preventScroll:true});plan(p,p,true);};$('destination-list').append(b);
 }
 // Optional host control: leave it inert unless this complete Walk boot opts in.
 if(circuitInspectFlag)circuitInspectButton=document.getElementById?.('circuit-inspection-entry')??null;
 if(circuitInspectButton?.addEventListener){
  circuitInspectButton.setAttribute('aria-pressed','false');
  circuitInspectButton.addEventListener('click',()=>{
  if(circuitInspect){cancelCircuitInspect();return;}
  if(!circuitInspectFlag||!circuitSeated()||!physicsCircuit?.state()||!stirCanvasContext(renderer))return;
  const owner={};
  if(!physicsCircuit.beginInspection(owner))return;
  circuitInspect={owner,eye:new T.OrthographicCamera(-1,1,1,-1,.04,30),yaw:0,roll:0,label:root.getAttribute('aria-label'),hud:muteCircuitWalkHud()};
  circuitInspect.eye.name='Original shared scene circuit inspection camera';
  keys.clear();last=null;root.setAttribute('data-circuit-inspect','');root.setAttribute('aria-label','串联电路翻转查看，拖动或方向键旋转，按 Escape 返回电路台');
  circuitInspectButton.textContent='返回电路台';circuitInspectButton.setAttribute('aria-pressed','true');
  root.focus({preventScroll:true});
  });
 }
 if(circuitInspectFlag){document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelCircuitInspect(false);});
   addEventListener('blur',()=>cancelCircuitInspect(false));canvas.addEventListener('webglcontextlost',()=>cancelCircuitInspect(false));}
 reset();resize();addEventListener('resize',resize);canvas.addEventListener('webglcontextlost',showFallback,{once:true});
 canvas.addEventListener('webglcontextlost',()=>{const r=roomMap.get('technology');if(r?.waterRecords){waterRecordDraw=null;syncWaterRecords(r,null);}});
 addEventListener('pagehide',()=>{const r=roomMap.get('technology');if(r?.waterRecords){waterRecordDraw=null;syncWaterRecords(r,null);}});
 canvas.addEventListener('webglcontextlost',()=>{cancelHeatRepeat();retireHeatRecords(heatHallStation);});
 canvas.addEventListener('webglcontextlost',()=>{const front=roomMap.get('geography')?.otherStation;if(front?.frontRecords&&front.session&&front.controls){retireFrontRecordSurface(front);syncFrontRecords(front,inspectionRoom===front&&front.frontLooking===true);}});
 requestAnimationFrame(simulate);
}catch(err){console.warn('科学广场：三维显示不可用',err);showFallback();}
})();
