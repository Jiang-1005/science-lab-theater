/* Local controller for the original virtual acetate donor. The host owns
 * room, shared lease, actual input routing, renderer and navigation.
 * No physical chemistry protocol, independent renderer or global owner. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAcetateLocalControl=api;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]),shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;},within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;},own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function create({T,scene,renderer,canvas,camera,document:doc,source,core,fitFactory,scope}={}){
 if(!T?.Raycaster||!scene?.isScene||renderer?.domElement!==canvas||!camera?.isPerspectiveCamera||!doc||!source?.build||!core?.solve||typeof fitFactory!=='function'||typeof scope!=='function')return null;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ray=new T.Raycaster(),tmp=V(),frozenList=x=>F(x.slice()),sameQ=(a,b)=>JSON.stringify(a.paramsExact)===JSON.stringify(b.paramsExact);
 let held=null,activeFit=null,oldHolder=null,rear=null,near=null,pending=null,ticket=null,receipt=null,sequence=0,revision=0,dead=false,callbacks=[],staticPose=null,slotBounds=null,boundValues=null,mountFault=false;
 let committed=F({solution:core.solve(core.presets.buffer),probe:'auto'}),baseline=null;
 const bad=code=>F({ok:false,code});
 const target=()=>pending?.state??committed;
 const matList=o=>[].concat(o.material??[]);
 const opaque=o=>matList(o).some(m=>m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false);
 const src=name=>activeFit?.donor.root.getObjectByName(name);
 const geometryPose=o=>[...o.matrixWorld.elements,o.visible,o.geometry?.id??-1,o.geometry?.index?.version??-1,...Object.values(o.geometry?.attributes??{}).map(a=>a.count+':'+a.version),...matList(o).map(m=>[m.id,m.visible,m.transparent,m.opacity,m.depthWrite,m.colorWrite,m.map?.id??-1,m.map?.version??-1].join('/'))];
 function sceneState(){const out=[];activeFit.assembly.updateWorldMatrix(true,true);activeFit.assembly.traverse(o=>{if(o.isMesh)out.push([o.id,...geometryPose(o)].join('|'));});return out;}
 const boundsValues=b=>b&&[b.minX,b.maxX,b.minZ,b.maxZ];
 function statics(){
  activeFit.assembly.updateWorldMatrix(true,true);rear.updateWorldMatrix(true,true);
  const donor=activeFit.donor.root,s=[...rear.matrixWorld.elements,...activeFit.assembly.matrixWorld.elements,...donor.matrixWorld.elements,donor.visible];
  // Physical support surfaces, independent pad nodes and the original
  // actual foot mesh transforms/versions are part of this mount authority.
  for(const o of rear.children)if(o.isMesh)s.push(o.id,...geometryPose(o));
  for(const o of activeFit.assembly.children)if(o.isMesh)s.push(o.id,...geometryPose(o));
  donor.traverse(o=>{if(o.isMesh&&['foot-rubber-pad','underside-machined-fastener','scale-ceramic-foot','side-stand-portable-sole'].includes(o.name))s.push(o.id,...geometryPose(o));});
  return s;
 }
 function leaseOK(){try{return !!held&&held.isCurrent()===true;}catch(_){return false;}}
 function healthy(){
  if(dead||!activeFit||mountFault)return false;
  const ok=leaseOK()&&shown(activeFit.assembly)&&activeFit.assembly.parent===rear&&within(rear,scene)&&oldHolder.parent===null&&
    scene.getObjectById(activeFit.assembly.id)===activeFit.assembly&&scene.getObjectById(oldHolder.id)===undefined&&
    (!slotBounds||eq(boundsValues(slotBounds),boundValues))&&eq(statics(),staticPose);
  // A real current physical mounting failure permanently retires this
  // lease. Simply moving back cannot resurrect its old frame/record.
  if(!ok){mountFault=true;revoke();return false;}return true;
 }
 function situation(){
  if(!healthy())return null;const s=scope(),gl=renderer.getContext?.(),seq=renderer.info?.render?.frame,b=canvas.getBoundingClientRect?.();
  if(s?.owner!==held||s?.active!==true||s?.atBench!==true||s?.hidden!==false||s?.busy!==false||s?.moving!==false||s?.drag!==false||s?.screenDrag!==false||s?.otherOverlay!==false||
    s.camera!==camera||s.renderer!==renderer||s.scene!==scene||doc.hidden||canvas.hidden||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
    !gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||!b||
    ![b.left,b.top,b.width,b.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||Math.min(b.width,b.height)<32||Math.min(canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight)<=0||
    typeof s.screenHit!=='function')return null;
  camera.updateWorldMatrix(true,false);
  return {gl,seq,layout:[b.left,b.top,b.width,b.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight],eye:[...camera.matrixWorld.elements,...camera.projectionMatrix.elements],scope:s};
 }
 function sameContext(a,b,diff=0){return !!a&&!!b&&a.gl===b.gl&&b.seq===a.seq+diff&&eq(a.layout,b.layout)&&eq(a.eye,b.eye);}
 function apply(state){
  const q=state.solution;if(!q?.ok||!activeFit.donor.apply({solution:q,probe:state.probe,showScale:true}))return false;
  src('nonphysical-shadow').visible=false;activeFit.assembly.updateWorldMatrix(true,true);return validate(state);
 }
 function validate(state){
  const q=state.solution,liq=src('actual-liquid'),water=src('exact-horizontal-liquid-surface'),volume=src('calibrated-watertight-liquid'),cursor=src('physical-volume-cursor'),probe=src('virtual-ph-electrode'),tip=src('actual-probe-sensitive-tip'),ruler=src('physical-volume-ruler');
  if(!q?.ok||![liq,water,volume,cursor,probe,tip,ruler].every(Boolean))return false;
  const wet=q.hasLiquid===true,immersed=wet&&q.v>=source.probeDrawableThresholdMl&&state.probe==='auto',station=immersed?'immersed':'parked',level=source.levelForML(q.v);
  const nearEq=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8;
  if(liq.visible!==wet||liq.userData.volume!==q.v||liq.userData.volumeExact!==q.volumeExact||!nearEq(cursor.position.y,level)||cursor.userData.physicalModelVolumeMl!==q.v||!shown(ruler)||!shown(cursor)||!shown(tip)||
   probe.userData.mode!==station||probe.userData.modelPH!==(immersed?q.pH:null)||probe.userData.showsNoPHReadout!==true||probe.userData.virtualOnly!==true||
   !src('probe-gentle-lead-'+station).visible||src('probe-gentle-lead-'+(station==='parked'?'immersed':'parked')).visible)return false;
  if(wet&&(!nearEq(water.position.y,level)||!nearEq(volume.position.y,source.floorY+(level-source.floorY)/2)||!nearEq(volume.scale.y,level-source.floorY)||water.userData.volumeML!==q.v||!shown(water)))return false;
  return true;
 }
 function nodes(){
  const ruler=src('ruler-front-legible'),back=src('ruler-back-legible'),cursor=src('physical-volume-cursor'),tip=src('actual-probe-sensitive-tip'),water=src('exact-horizontal-liquid-surface');
  return {rulers:[ruler,back],cursor:cursor?.children.filter(o=>o.isMesh&&o.name==='graduation-cursor-tip')??[],tip,water};
 }
 function objects(corridor){
  const list=[];scene.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||o.userData?.decoration||!opaque(o))return;
   if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();if(o.boundingBox){const box=o.boundingBox.clone().applyMatrix4(o.matrixWorld);if(box.intersectsBox(corridor))list.push({o,box});}}
   else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(box.intersectsBox(corridor))list.push({o,box});}
  });return list;
 }
 function pointGood(node,point,ctx,solids){
  const n=point.clone().project(camera);if(![n.x,n.y,n.z].every(Number.isFinite)||Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z))>=.985)return false;
  const x=ctx.layout[0]+(n.x+1)*ctx.layout[2]*.5,y=ctx.layout[1]+(1-n.y)*ctx.layout[3]*.5;
  if(ctx.scope.screenHit(x,y,canvas)!==true)return false;
  ray.setFromCamera(n,camera);ray.near=camera.near;ray.far=point.distanceTo(ray.ray.origin)+.0003;
  const candidates=solids.filter(o=>o.box.containsPoint(ray.ray.origin)||(ray.ray.intersectBox(o.box,tmp)&&tmp.distanceTo(ray.ray.origin)<=ray.far)).map(o=>o.o);
  if(!candidates.includes(node))candidates.push(node);
  return ray.intersectObjects(candidates,false)[0]?.object===node;
 }
 function sampleMesh(mesh,ctx,solids){if(!mesh||!shown(mesh))return false;
  const g=mesh.geometry,p=g.attributes.position,ids=g.index,total=Math.floor((ids?.count??p.count)/3);
  for(let i=0;i<total;i+=Math.max(1,Math.floor(total/28))){const j=i*3,v=V().fromBufferAttribute(p,ids?ids.getX(j):j).add(V().fromBufferAttribute(p,ids?ids.getX(j+1):j+1)).add(V().fromBufferAttribute(p,ids?ids.getX(j+2):j+2)).multiplyScalar(1/3);
   if(pointGood(mesh,mesh.localToWorld(v),ctx,solids))return true;}
  return false;
 }
 function rulerEvidence(ruler,ctx,solids){
  if(!ruler||!shown(ruler))return null;
  const face=ruler.getWorldPosition(V()),normal=V(0,0,1).transformDirection(ruler.matrixWorld),eye=camera.getWorldPosition(V());
  if(normal.dot(eye.sub(face))<=0)return null;
  const faceWidth=ruler.scale.x,faceHeight=ruler.scale.y,back=ruler.name==='ruler-back-legible',x=(back?-1:1)*(.39-.215)/faceWidth;
  const labels=[];for(let ml=0;ml<=500;ml+=100){
   const y=(source.levelForML(ml)-ruler.position.y)/faceHeight,pt=ruler.localToWorld(V(x,y,0)),f=.55/faceHeight*.5;
   const a=ruler.localToWorld(V(x,y+f,0)).project(camera),b=ruler.localToWorld(V(x,y-f,0)).project(camera);
   const px=Math.abs(a.y-b.y)*ctx.layout[3]*.5,ok=pointGood(ruler,pt,ctx,solids);labels.push({ml,px,ok});
  }
  return labels.every(x=>x.ok)&&(!near||labels.every(x=>x.px>=9))?F({node:ruler,labels:F(labels.map(F))}):null;
 }
 function geometryGate(ctx,state){
  if(!validate(state))return null;scene.updateMatrixWorld(true,true);
  const modelBox=new T.Box3(V(...activeFit.proof.worldMin),V(...activeFit.proof.worldMax));
  // A segment from the current eye to any real authored point must stay
  // inside the AABB of those endpoints. Keep *all* current scene meshes
  // intersecting that region, including new occluders from any ancestor.
  const corridor=modelBox.clone().expandByPoint(camera.getWorldPosition(V())).expandByScalar(.002);
  const n=nodes(),solids=objects(corridor),r=n.rulers.map(x=>rulerEvidence(x,ctx,solids)).find(Boolean);
  if(!r)return null;
  const cursor=n.cursor.find(o=>sampleMesh(o,ctx,solids));if(!cursor)return null;
  if(!near){for(const x of [modelBox.min.x,modelBox.max.x])for(const y of [modelBox.min.y,modelBox.max.y])for(const z of [modelBox.min.z,modelBox.max.z]){
     const p=V(x,y,z).project(camera);if(![p.x,p.y,p.z].every(Number.isFinite)||Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=.995)return null;}}
  if(near)return F({ruler:r.node,labels:r.labels,required:F([r.node,cursor]),detailOnly:true});
  if(!sampleMesh(n.tip,ctx,solids))return null;
  const wet=state.solution.hasLiquid===true;if(wet&&!sampleMesh(n.water,ctx,solids))return null;
  return F({ruler:r.node,labels:r.labels,required:F([r.node,cursor,n.tip,...(wet?[n.water]:[])]),detailOnly:false});
 }
 function rollback(){if(!pending)return;pending=null;revision++;if(activeFit)apply(committed);}
 function revoke(){ticket=receipt=null;rollback();return true;}
 function clearFrame(){ticket=receipt=null;}
 function hook(){
  const n=nodes();for(const o of [...n.rulers,...n.cursor,n.tip,n.water].filter(Boolean)){
   const previous=o.onAfterRender;const callback=function(display,world,eye,g,m,group){
    previous?.call(this,display,world,eye,g,m,group);
    const t=ticket;if(!t||display!==renderer||world!==scene||eye!==camera||g!==o.geometry||!matList(o).includes(m)||!shown(o)||
      display.info?.render?.frame!==t.ctx.seq+1||!t.gate.required.includes(o))return;
    t.seen.add(o);
   };
   o.onAfterRender=callback;callbacks.push({o,previous,callback});
  }
 }
 function unhook(){for(const k of callbacks)if(k.o.onAfterRender===k.callback)k.o.onAfterRender=k.previous;callbacks=[];}
 function captureCamera(){return {position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,aspect:camera.aspect,near:camera.near,far:camera.far,zoom:camera.zoom,filmOffset:camera.filmOffset,view:camera.view?{...camera.view}:null};}
 function restoreCamera(s){camera.position.copy(s.position);camera.quaternion.copy(s.quaternion);camera.up.copy(s.up);for(const k of ['fov','aspect','near','far','zoom','filmOffset'])camera[k]=s[k];camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function endNear(){if(!near)return false;const {saved:s,viewport}=near;near=null;restoreCamera(s);const b=canvas.getBoundingClientRect?.();if(b&&Number.isFinite(b.width)&&Number.isFinite(b.height)&&b.width>=32&&b.height>=32&&(b.width!==viewport[0]||b.height!==viewport[1])){camera.aspect=b.width/b.height;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}revoke();return true;}
 function beginNear(witness){
  const r=read();if(!r||r!==witness||r.detailOnly||pending||near)return false;
  const saved=captureCamera(),ruler=receipt.gate.ruler,viewport=F([receipt.ctx.layout[2],receipt.ctx.layout[3]]);camera.lookAt(ruler.getWorldPosition(V()));camera.up.set(0,1,0);camera.lookAt(ruler.getWorldPosition(V()));
  camera.zoom=1;camera.filmOffset=0;camera.clearViewOffset();camera.updateMatrixWorld(true);
  let halfX=0,halfY=0;
  for(const x of [-.5,.5])for(const y of [-.5,.5]){const p=ruler.localToWorld(V(x,y,0)).applyMatrix4(camera.matrixWorldInverse);if(!(p.z<0)){restoreCamera(saved);return false;}halfX=Math.max(halfX,Math.abs(p.x/-p.z));halfY=Math.max(halfY,Math.abs(p.y/-p.z));}
  const fov=Math.max(1.5,2*Math.atan(Math.max(halfX/(camera.aspect*.76),halfY/.76))*180/Math.PI);
  if(!Number.isFinite(fov)||fov>=saved.fov){restoreCamera(saved);return false;}camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  near=F({saved,ruler,viewport});clearFrame();
  // The same eye and actual original source must retain the ruler and
  // cursor in view; no screen substitution and no independent camera.
  const c=situation(),g=c&&geometryGate(c,committed);if(!g||!g.detailOnly){endNear();return false;}return true;
 }
 function activate({lease,table,prior,bounds}={}){
  if(dead||activeFit||!lease||typeof lease.isCurrent!=='function'||typeof lease.retired!=='function'||lease.isCurrent()!==true||lease.retired()!==true)return false;
  const s=scope();if(s?.owner!==lease||s.active!==true||s.atBench!==true||s.hidden!==false||s.busy!==false||s.moving!==false||s.drag!==false||s.screenDrag!==false||s.otherOverlay!==false||s.renderer!==renderer||s.scene!==scene||s.camera!==camera)return false;
  held=lease;rear=table;oldHolder=prior;slotBounds=bounds;boundValues=boundsValues(bounds);mountFault=false;
  try{activeFit=fitFactory({T,scene,rear,oldHolder,source,core,document:doc,retired:()=>leaseOK()&&lease.retired()===true,bounds});
   if(!activeFit){held=rear=oldHolder=slotBounds=boundValues=null;mountFault=false;return false;}
   staticPose=statics();if(!healthy()||!apply(committed))throw Error('original donor mount failed');
   hook();clearFrame();return true;
  }catch(_){unhook();activeFit?.restore();activeFit=held=rear=oldHolder=staticPose=slotBounds=boundValues=null;mountFault=false;return false;}
 }
 function deactivate(lease){
  if(!activeFit||held!==lease)return false;if(near)endNear();revoke();unhook();
  const model=activeFit;activeFit=staticPose=held=rear=oldHolder=slotBounds=boundValues=null;mountFault=false;return model.restore();
 }
 function prepare(display=renderer,world=scene,eye=camera){
  if(display!==renderer||world!==scene||eye!==camera){revoke();return null;}
  if(ticket){revoke();return null;}receipt=null;
  const c=situation(),state=target();if(!c||!validate(state)){revoke();return null;}
  const g=geometryGate(c,state);if(!g){revoke();return null;}
  const token=F({id:++sequence});ticket={id:sequence,token,ctx:c,state,revision,pose:frozenList(sceneState()),gate:g,seen:new Set(),near};
  return token;
 }
 function present(token,display=renderer,world=scene,eye=camera){
  const t=ticket,c=situation();
  if(!t||token!==t.token||display!==renderer||world!==scene||eye!==camera||!sameContext(t.ctx,c,1)||revision!==t.revision||t.state!==target()||t.near!==near||
     !eq(t.pose,sceneState())||!(renderer.info?.render?.triangles>0)||!t.gate.required.every(o=>t.seen.has(o))){revoke();return false;}
  const g=geometryGate(c,t.state);
  if(!g||!eq(g.required,t.gate.required)){revoke();return false;}
  if(pending){committed=pending.state;pending=null;}
  const q=committed.solution;
  const data=F({virtualModel:true,calculated:true,measurement:false,actualExternalReading:false,fullModel:!near,volumeExact:q.volumeExact,pH:near?null:q.pH,
      pHResolution:near?null:q.pHResolution,neutrality:near?null:q.neutrality,probe:near?null:src('virtual-ph-electrode').userData.mode});
  const pub=F({id:t.id,revision,detailOnly:!!near,solution:near?null:q,probe:near?null:committed.probe,baseline:near?null:baseline,
    comparison:!near&&baseline?core.compare(baseline.solution,q):null,ruler: F(g.labels.map(x=>F({ml:x.ml,px:x.px,visible:x.ok}))),data});
  receipt=F({pub,id:t.id,revision,ctx:c,pose:t.pose,gate:g,detailOnly:!!near,solution:q});
  ticket=null;return true;
 }
 function read(){
  const r=receipt,c=situation();if(!r||pending||r.revision!==revision||r.solution!==committed.solution||r.detailOnly!==!!near||
    !sameContext(r.ctx,c)||!eq(r.pose,sceneState())){receipt=null;return null;}
  const g=geometryGate(c,committed);if(!g||!eq(g.required,r.gate.required)){receipt=null;return null;}return r.pub;
 }
 function action(witness,req){
  const r=read();if(!r||r!==witness||r.detailOnly||pending||!req)return bad('no-current-whole-frame');
  const q=committed.solution;let next=null,probe=committed.probe;
  switch(req.kind){
   case 'preset':if(typeof req.name!=='string'||!own(core.presets,req.name))return bad('preset');next=core.solve(core.presets[req.name]);break;
   case 'params':{if(!req.patch||typeof req.patch!=='object'||Array.isArray(req.patch)||Object.keys(req.patch).some(k=>!own(core.FIELDS,k)))return bad('params');const c=core.commit(q,req.patch);if(!c.ok)return F({ok:false,code:c.code,field:c.field});next=c.solution;break;}
   case 'dilute':{const c=core.addWater(q,20);if(!c.ok)return F({ok:false,code:c.code,field:c.field});next=c.solution;break;}
   case 'probe':if(req.value!=='auto'&&req.value!=='parked')return bad('probe');probe=req.value;next=q;break;
   case 'lock':if(!q.hasLiquid)return bad('empty-model');baseline=F({solution:q,probe:committed.probe});revision++;clearFrame();return F({ok:true,locked:true});
   case 'restore':if(!baseline)return bad('no-locked-model');next=baseline.solution;probe=baseline.probe;break;
   default:return bad('unknown-action');
  }
  if(!next?.ok)return bad('invalid-model');
  if(sameQ(q,next)&&probe===committed.probe)return F({ok:true,unchanged:true});
  const state=F({solution:next,probe});pending={state};revision++;clearFrame();
  if(!apply(state)){rollback();return bad('source-model-rejected');}
  return F({ok:true,pending:true});
 }
 function dispose(){if(dead)return false;if(held)deactivate(held);dead=true;return true;}
 return F({activate,deactivate,prepare,present,revoke,healthy,read,action,beginNear,endNear,dispose,
  get active(){return !!activeFit;},get near(){return !!near;},get awaiting(){return !!pending;},get geometry(){return activeFit?.assembly??null;},get modelLocked(){return !!baseline;}});
}
return F({create});
});
