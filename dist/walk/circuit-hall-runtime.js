(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCircuitHallRuntime=a;})(globalThis,function(){
'use strict';
const hallOf=node=>{for(let p=node;p;p=p.parent)if(p.name==='physics pavilion')return p;return null;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function voltageControl(parent,range,request,returnFocus){
 const d=parent?.ownerDocument;
 if(!d?.createElement||!range)return null;
 const group=d.createElement('div'),input=d.createElement('input'),label=d.createElement('label'),output=d.createElement('output');
 group.className='circuit-source-controls';group.hidden=true;
 input.setAttribute('id','circuit-source-voltage');input.setAttribute('type','range');
 input.setAttribute('min',String(range.min));input.setAttribute('max',String(range.max));input.setAttribute('step','0.5');
 label.setAttribute('for','circuit-source-voltage');label.textContent='电源';
 input.setAttribute('aria-label','理想电源设定（V）');
 output.setAttribute('aria-hidden','true');output.textContent='—';
 group.append(label,input,output);parent.append(group);
 let shown=null;
 function show(volts){
  if(volts===null){
   if(!group.hidden&&d.activeElement===input)returnFocus?.('unavailable');
   group.hidden=true;input.disabled=true;shown=null;return;
  }
  if(shown!==volts){
   const text=volts+' V';shown=volts;output.textContent=text;input.setAttribute('aria-valuetext',text);
  }
  if(Number(input.value)!==volts)input.value=String(volts);
  input.disabled=false;group.hidden=false;
 }
 input.disabled=true;
 input.addEventListener('input',()=>{
   const volts=Number(input.value);
   if(!request(volts)&&shown!==null&&Number(input.value)!==shown)input.value=String(shown);
 });
 input.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||group.hidden||d.activeElement!==input||event.defaultPrevented||
      event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
   event.preventDefault();event.stopPropagation();returnFocus?.('keyboard');
 });
 return {show};
}
function install({T,prism,lens,core,geometry,physical,passives,power,switches,viewport=()=>null,walker=()=>null,
 controlsHost=null,mayEdit=()=>false,returnFocus,inspectionFactory=null}={}){
 const hall=hallOf(prism?.stage?.root),old=prism?.door;
 if(!hall||hallOf(lens?.stage?.root)!==hall||lens.door!==old||!Array.isArray(old?.rects))return null;
 const session=core?.createSwitchSession?.('series');
 if(!session)return null;
 const mount=geometry?.mount?.(T,hall,{physical,passives,power,switches,model:session.getFrame().model});
 if(!mount)return null;
 const anchor=new T.Object3D();anchor.position.set(0,.94,0);mount.root.add(anchor);
 const aim=()=>anchor.getWorldPosition(new T.Vector3());
 const bound=new T.Box3().setFromObject(mount.root,true);
 const {min,max}=bound;
 if(![min.x,min.z,max.x,max.z].every(Number.isFinite)||max.x<=min.x||max.z<=min.z){mount.dispose();return null;}
 const box=Object.freeze({minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z});
 const door=Object.freeze({...old,rects:Object.freeze([...old.rects,box])});
 const portrait=Object.freeze(door.toWorld(-1.33,1.05)),wide=Object.freeze(door.toWorld(-.86,1.05));
 if([portrait,wide].some(p=>door.classify(p)!=='inside')){mount.dispose();return null;}
 const peers=[prism,lens];
 const stage={root:mount.root,anchor,getWorldAnchor:aim};
 let applied=null,receipt=null,queuedVolts=null,sourceReady=false,inspectOwner=null;
 const fixture=inspectionFactory?.create?.(T,mount.root)??null;
 const range=core.sourceVoltage;
 const voltage=voltageControl(controlsHost,typeof session.setSourceVoltage==='function'?range:null,n=>{
  if(inspectOwner||!sourceReady||!receipt||!mayEdit()||!Number.isInteger(n*2)||n<range.min||n>range.max)return false;
  queuedVolts=n;return true;
 },returnFocus);
 function suspend(){
  receipt=null;queuedVolts=null;sourceReady=false;voltage?.show(null);session.setActive(false);
 }
 const seat=()=>{const v=viewport();return v?.width<=650&&v.height<=600?portrait:wide;};
 const station={name:prism.name,labName:'串联电路',stationId:'physics-circuit-series',stage,anchor,door,
  get view(){return seat();},benchReach:p=>dist(p,seat())<.40,narrowFov:68,approach:[],
  get pitch(){const a=aim(),p=walker()??seat();return Math.atan2(a.y-1.65,dist(p,a));},
  transactionalTransfer:true,stationObject:mount.root,cancelBenchAction:suspend};
 const connected=(a,b)=>a===station?peers.includes(b):b===station&&peers.includes(a);
 function near(from,p){
  if(from===station){
   return peers.filter(other=>dist(p,other.view)<.82).sort((a,b)=>dist(p,a.view)-dist(p,b.view))[0]??null;
  }
  return peers.includes(from)&&station.benchReach(p)?station:null;
 }
 // Approach proof is separate from operational reach. It never creates a
 // station receipt: only the original seat and valid ordinary draw can.
 let approachMemo=null;
 const obstacleRoots=hall.parent, tabletop=mount.root.getObjectByName('Bakelite circuit worktop');
 const nearRay=new T.Raycaster(), origin=new T.Vector3(), target=new T.Vector3(), direction=new T.Vector3(), localForward=new T.Vector3(), measuredTop=new T.Box3();
 function approach(from,p,yaw,motion,bounds,radius,fresh=false){
  if(inspectOwner||!tabletop?.isMesh||!peers.includes(from)||!p||door.classify(p)!=='inside'||station.benchReach(p)||
     !Number.isFinite(yaw)||typeof motion?.step!=='function')return null;
  const u=door.toLocal(p);
  if(u.x< -1.94||u.x>-.47||u.z<.48||u.z>2.37)return null;
  tabletop.getWorldPosition(target);target.y=measuredTop.setFromObject(tabletop,true).max.y-.003;origin.set(p.x,1.65,p.z);direction.copy(target).sub(origin);
  const length=direction.length();if(length<.38||length>2.8)return null;
  direction.normalize();localForward.set(-Math.sin(yaw),0,-Math.cos(yaw));
  if(direction.dot(localForward)<.58)return null;
  const key=[p.x,p.z,yaw,seat().x,seat().z].join('|');
  if(!fresh&&approachMemo?.key===key)return approachMemo.result;
  const finish=result=>{approachMemo={key,result};return result;};
  // First opaque hit must be a real part of this table, not a wall, an
  // optical neighbor or looking through a decorative screen.
  nearRay.set(origin,direction);nearRay.near=.02;nearRay.far=length+.25;
  // This geometric approach sight line has no camera: only real opaque
  // meshes could ever own it. Do not raycast camera-facing annotations.
  const opaque=m=>m?.visible!==false&&m?.transparent===false&&m.depthWrite!==false&&m.colorWrite!==false;
  const blockers=[];obstacleRoots.traverseVisible(o=>{
   if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(opaque))blockers.push(o);
  });
  const hit=nearRay.intersectObjects(blockers,false).find(h=>{
   const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   for(let i=o;i;i=i.parent)if(!i.visible)return false;
   return o.isMesh&&opaque(m);
  });
  if(!hit||mount.root.getObjectById(hit.object.id)!==hit.object)return finish(null);
  const goal=seat(),n=Math.max(1,Math.ceil(dist(p,goal)/.06));let prev=p;
  for(let i=1;i<=n;i++){
   const waypoint={x:p.x+(goal.x-p.x)*i/n,z:p.z+(goal.z-p.z)*i/n};
   const q=motion.step(prev,{dx:waypoint.x-prev.x,dz:waypoint.z-prev.z},door.rects,bounds,radius+.012);
   if(dist(q,waypoint)>1e-5||door.classify(q)!=='inside')return finish(null);
   prev=q;
  }
  return finish(Object.freeze([goal]));
 }
 function beginInspection(owner){
  if(!owner||!fixture||inspectOwner||!receipt||!applied)return false;
  inspectOwner=owner;suspend();
  if(!fixture.begin()){inspectOwner=null;return false;}
  return true;
 }
 function orientInspection(owner,yaw,vertical){return !!inspectOwner&&inspectOwner===owner&&fixture.orient(yaw,vertical);}
 function endInspection(owner){
  if(!inspectOwner||inspectOwner!==owner||!fixture.restore())return false;
  inspectOwner=null;suspend();return true;
 }
 function prepare(){
  if(inspectOwner){suspend();return null;}
  let frame=session.setActive(true);
  // Multiple native input samples in one display frame use only the final
  // notch. A pending edit cannot survive a seat or context suspension.
  if(queuedVolts!==null&&receipt){
   const v=queuedVolts;queuedVolts=null;
   if(mayEdit())frame=session.setSourceVoltage(receipt,v)??frame;
  }
  if(frame!==applied){receipt=null;if(!mount.update(frame.model)){suspend();return null;}applied=frame;}
  return frame;
 }
 function observe(frame,eye){
  if(inspectOwner||!frame||frame!==applied||!eye?.projectionMatrix||!mount.root.visible){suspend();return false;}
  // The same shared draw must actually include the original moving knife.
  const p=new T.Vector3();
  const inFrame=mount.actuators.some(mesh=>{
   mesh.getWorldPosition(p).project(eye);
   return Math.abs(p.x)<.95&&Math.abs(p.y)<.92&&Math.abs(p.z)<1;
  });
  if(!inFrame){suspend();return false;}
  receipt=session.confirmDraw(frame);
  if(voltage){
   const digits=mount.sourceDigits;
   if(digits?.visible)digits.localToWorld(p.set(0,0,0)).project(eye);
   sourceReady=!!(receipt&&digits?.visible&&Math.abs(p.x)<.95&&Math.abs(p.y)<.92&&Math.abs(p.z)<1);
   if(!sourceReady){queuedVolts=null;voltage.show(null);}
   else if(queuedVolts===null)voltage.show(frame.model.parts[0].v);
  }
  return !!receipt;
 }
 function action(){
  if(inspectOwner||!receipt||!applied)return false;
  const sw=applied.model.parts.find(p=>p.id==='S1');
  const next=session.setClosed(receipt,sw.id,!sw.closed);receipt=null;return !!next;
 }
 function state(){
  if(!receipt||!applied)return null;
  const closed=applied.model.parts.find(p=>p.id==='S1').closed,value=applied.answer.ans.S1.i;
  return {closed,label:(closed?'断开':'闭合')+' S1 · '+(Number.isFinite(value)?Number(value.toFixed(3))+' A':'—')};
 }
 // All three stations keep the original two optical obstacles and door.
 prism.door=lens.door=door;
 return Object.freeze({station,connected,near,approach,prepare,observe,action,state,suspend,beginInspection,orientInspection,endInspection,root:mount.root});
}
return Object.freeze({install});
});