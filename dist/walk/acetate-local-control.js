/* Local controller for the original virtual acetate donor. The host owns
 * room, shared lease, actual input routing, renderer and navigation.
 * No physical chemistry protocol, independent renderer or global owner. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAcetateLocalControl=api;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]),shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;},within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;},own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function create({T,scene,renderer,canvas,camera,document:doc,source,core,fitFactory,scope}={}){
 if(!T?.Raycaster||!scene?.isScene||renderer?.domElement!==canvas||!camera?.isPerspectiveCamera||!doc||!source?.build||!core?.solve||typeof fitFactory!=='function'||typeof scope!=='function')return null;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ray=new T.Raycaster(),tmp=V(),frozenList=x=>F(x.slice()),sameQ=(a,b)=>JSON.stringify(a.paramsExact)===JSON.stringify(b.paramsExact);
 let held=null,activeFit=null,oldHolder=null,rear=null,near=null,pending=null,ticket=null,receipt=null,sequence=0,revision=0,dead=false,callbacks=[],staticPose=null,slotBounds=null,boundValues=null,mountFault=false,drawProof=null,rulerIntent=null;
 let committed=F({solution:core.solve(core.presets.buffer),probe:'auto'}),baseline=null;
 const bad=code=>F({ok:false,code});
 const target=()=>pending?.state??committed;
 const precision=60,unit=10n**BigInt(precision);
 const units=s=>{const q=typeof s==='string'&&/^(\d+)(?:\.(\d{1,60}))?$/.exec(s);return q?BigInt(q[1])*unit+BigInt((q[2]??'').padEnd(precision,'0')):null;};
 const decimal=n=>{const z=String(n).padStart(precision+1,'0'),tail=z.slice(-precision).replace(/0+$/,'');return z.slice(0,-precision)+(tail?'.'+tail:'');};
 function dose(q){const r=units(q.waterRemainingExact);return r!==null&&r>0n?decimal(r<20n*unit?r:20n*unit):'0';}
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
 // Original required meshes must have completed their own ordinary-camera
 // primitive submissions. An after-render callback alone, another target,
 // shadow draw or temporarily masked draw must never issue a receipt.
 const sameDescriptor=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
 function borrow(owner,name,fn){
  const original=owner?.[name],own=Object.getOwnPropertyDescriptor(owner,name);
  if(typeof original!=='function'||own&&!Object.hasOwn(own,'value'))return null;
  const wrapper=function(...args){return fn(original,this,args);},desc=own?{...own,value:wrapper}:{value:wrapper,writable:true,enumerable:false,configurable:true};
  try{Object.defineProperty(owner,name,desc);if(owner[name]!==wrapper)return null;}catch(_){return null;}
  return ()=>{try{if(!sameDescriptor(desc,Object.getOwnPropertyDescriptor(owner,name)))return false;if(own)Object.defineProperty(owner,name,own);else if(!Reflect.deleteProperty(owner,name))return false;return owner[name]===original&&sameDescriptor(own,Object.getOwnPropertyDescriptor(owner,name));}catch(_){return false;}};
 }
 function part(o){
  const g=o?.geometry,m=o?.material,pos=g?.attributes?.position,index=g?.index,total=index?.count??pos?.count;
  if(!o?.isMesh||o.isInstancedMesh||!g||!pos||!Number.isSafeInteger(total)||total<=0||total%3||g.drawRange.start!==0||g.drawRange.count<total||
     !m||Array.isArray(m)||m.visible!==true||m.colorWrite!==true||!(m.opacity>0)||m.wireframe)return null;
  o.updateWorldMatrix(true,false);return {o,g,m,pos,index,total,pa:pos.array,ia:index?.array,pc:pos.count,pv:pos.version,iv:index?.version,
   side:m.side,passes:m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?[T.BackSide,T.FrontSide]:[m.side],opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,depthTest:m.depthTest,
   single:m.forceSinglePass,map:m.map,image:m.map?.image,mapVersion:m.map?.version,matrix:o.matrixWorld.clone(),calls:0};
 }
 function partSame(p,side=p.side){
  const {o,g,m,pos,index}=p;o.updateWorldMatrix(true,false);
  return shown(o)&&within(o,activeFit?.assembly)&&scene.getObjectById(o.id)===o&&o.layers.test(camera.layers)&&o.geometry===g&&o.material===m&&
   g.attributes.position===pos&&g.index===index&&pos.array===p.pa&&index?.array===p.ia&&pos.count===p.pc&&pos.version===p.pv&&index?.version===p.iv&&
   (index?.count??pos.count)===p.total&&g.drawRange.start===0&&g.drawRange.count>=p.total&&m.visible===true&&m.colorWrite===true&&!m.wireframe&&m.opacity===p.opacity&&
   m.transparent===p.transparent&&m.depthWrite===p.depthWrite&&m.depthTest===p.depthTest&&m.forceSinglePass===p.single&&m.side===side&&m.map===p.map&&m.map?.image===p.image&&m.map?.version===p.mapVersion&&o.matrixWorld.equals(p.matrix);
 }
 function primitive(ctx,p,draw){
  const gl=ctx.gl,undo=[];let calls=0,completed=0,ok=true,returned=false,value;const name=p.index?'drawElements':'drawArrays';
  try{
   for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    if(typeof gl[k]!=='function'){if(k===name||!k.endsWith('Instanced'))ok=false;continue;}
    const release=borrow(gl,k,(orig,self,a)=>{
     calls++;try{const bytes=p.index?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes],
       vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),box=gl.isEnabled(gl.SCISSOR_TEST)?gl.getParameter(gl.SCISSOR_BOX):null;
      if(self!==gl||k!==name||a[0]!==gl.TRIANGLES||(p.index?!(a.length===4&&a[1]===p.total&&type!==undefined&&a[2]===type&&a[3]===0):!(a.length===3&&a[1]===0&&a[2]===p.total))||
       renderer.getContext()!==gl||gl.isContextLost()!==false||renderer.getRenderTarget()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
       !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==ctx.layout[6]||vp[3]!==ctx.layout[7]||!mask||mask.length!==4||!Array.from(mask).every(v=>v===true)||
       box&&(box.length!==4||box[0]>0||box[1]>0||box[0]+box[2]<ctx.layout[6]||box[1]+box[3]<ctx.layout[7]))ok=false;
     }catch(_){ok=false;}let done=false;try{const r=Reflect.apply(orig,self,a);done=true;return r;}finally{if(done)completed++;else ok=false;}});
    if(release)undo.push(release);else ok=false;
   }value=draw();returned=true;
  }finally{for(const release of undo.reverse())if(!release()){ok=false;mountFault=true;}}
  return {value,ok:returned&&ok&&calls===1&&completed===1};
 }
 function retireDraw(){const h=drawProof;drawProof=null;if(h?.release){const restore=h.release;h.release=null;if(!restore())mountFault=true;h.ok=false;}return h;}
 function arm(t){
  const entries=t.gate.required.map(part);if(entries.some(p=>!p)||new Set(entries.map(p=>p.o)).size!==entries.length)return false;
  const h={t,entries,release:null,ok:true,done:false};drawProof=h;
  h.release=borrow(renderer,'render',(render,self,args)=>{
   const restore=h.release;h.release=null;if(!restore?.()){h.ok=false;mountFault=true;}
   if(drawProof!==h||self!==renderer||args[0]!==scene||args[1]!==camera||!h.ok)return Reflect.apply(render,self,args);
   const undo=borrow(renderer,'renderBufferDirect',(direct,owner,a)=>{
    const [eye,world,g,m,o,group]=a,p=entries.find(x=>x.o===o);if(!p||eye!==camera)return Reflect.apply(direct,owner,a);
    const side=p.passes[p.calls],before=renderer.info?.render?.triangles,valid=owner===renderer&&world===scene&&g===p.g&&m===p.m&&group===null&&side!==undefined&&
       partSame(p,side)&&renderer.info.render.frame===t.ctx.seq+1&&Number.isSafeInteger(before);
    const q=primitive(t.ctx,p,()=>Reflect.apply(direct,owner,a));
    if(!valid||!q.ok||renderer.info.render.triangles-before!==p.total/3||!partSame(p,side))h.ok=false;p.calls++;return q.value;
   });
   if(!undo){h.ok=false;return Reflect.apply(render,self,args);}try{const v=Reflect.apply(render,self,args);h.done=true;return v;}
   finally{if(!undo()){h.ok=false;mountFault=true;}}
  });return !!h.release;
 }
 function rollback(){if(!pending)return;pending=null;revision++;if(activeFit)apply(committed);}
 function revoke(){retireDraw();ticket=receipt=null;rulerIntent=null;rollback();return true;}
 function clearFrame(){retireDraw();ticket=receipt=null;}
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
 // A short point in the existing near view selects a real engraved major
 // graduation, not an arbitrary screen coordinate or a second ruler.
 function selectable(g,ctx,q){
  if(!near||!g?.detailOnly)return false;
  const node=g.ruler,v=units(q.volumeExact),left=units(q.waterRemainingExact);if(v===null||left===null)return false;
  const marks=g.labels.map(k=>{const y=(source.levelForML(k.ml)-node.position.y)/node.scale.y;
   const a=node.localToWorld(V(-.5,y,0)).project(camera),b=node.localToWorld(V(.5,y,0)).project(camera),p=node.localToWorld(V(0,y,0)).project(camera);
   return {ml:k.ml,y:p.y*ctx.layout[3]*.5,width:Math.hypot((a.x-b.x)*ctx.layout[2]*.5,(a.y-b.y)*ctx.layout[3]*.5)};});
  return marks.every((m,i)=>m.width>=44&&(!i||Math.abs(m.y-marks[i-1].y)>=85))&&marks.some(m=>BigInt(m.ml)*unit>v&&BigInt(m.ml)*unit-v<=left);
 }
 function rulerPoint(point,r){
  if(!near||!r?.detailOnly||r.pub.data.rulerSelectable!==true||!point||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return null;
  const ctx=r.ctx,[l,t,w,h]=ctx.layout,[x,y]=point,node=r.gate.ruler;if(x<l||x>l+w||y<t||y>t+h||ctx.scope.screenHit(x,y,canvas)!==true)return null;
  const ndc={x:2*(x-l)/w-1,y:1-2*(y-t)/h};ray.setFromCamera(ndc,camera);ray.near=camera.near;ray.far=camera.far;
  const hit=ray.intersectObject(node,false)[0];if(!hit)return null;
  const box=new T.Box3(V(...activeFit.proof.worldMin),V(...activeFit.proof.worldMax)).expandByPoint(camera.getWorldPosition(V())).expandByScalar(.002);
  if(!pointGood(node,hit.point,ctx,objects(box)))return null;
  const local=node.worldToLocal(hit.point.clone()),marks=r.gate.labels.map(o=>({ml:o.ml,y:(source.levelForML(o.ml)-node.position.y)/node.scale.y}));
  let closest=0;for(let i=1;i<marks.length;i++)if(Math.abs(local.y-marks[i].y)<Math.abs(local.y-marks[closest].y))closest=i;
  const mark=marks[closest],spacing=Math.min(...[closest>0?marks[closest-1]:null,closest+1<marks.length?marks[closest+1]:null].filter(Boolean).map(o=>Math.abs(o.y-mark.y)));
  return Math.abs(local.y-mark.y)<=spacing*.26?mark.ml:null;
 }
 function chooseRuler(witness,req){
  const pub=read(),r=receipt,q=committed.solution;if(!pub||pub!==witness||!pub.detailOnly||!near||pending||rulerIntent)return bad('no-current-near-frame');
  const a=rulerPoint(req.start,r),b=rulerPoint(req.end,r);if(a===null||a!==b||Math.hypot(req.end[0]-req.start[0],req.end[1]-req.start[1])>6)return bad('ruler-target');
  const v=units(q.volumeExact),left=units(q.waterRemainingExact),nextValue=BigInt(a)*unit;
  if(v===null||left===null||nextValue<=v||nextValue-v>left)return bad('ruler-volume');
  const result=core.addWater(q,decimal(nextValue-v));if(!result.ok||result.solution.volumeExact!==String(a))return bad('ruler-volume');
  // Returning the original eye alone is not observation. No source state is
  // changed until the immediately following whole-view receipt is genuine.
  if(!endNear())return bad('ruler-return');
  const ctx=situation();if(!ctx)return bad('ruler-return');
  rulerIntent=F({owner:held,ctx,solution:q,probe:committed.probe,baseline,pose:frozenList(sceneState()),next:result.solution});
  return F({ok:true,awaitingWhole:true,volumeExact:result.solution.volumeExact});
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
  if(!arm(ticket)){revoke();return null;}return token;
 }
 function present(token,display=renderer,world=scene,eye=camera){
  const t=ticket,h=retireDraw(),c=situation();
  if(!t||!h||h.t!==t||!h.done||!h.ok||!h.entries.every(p=>p.calls===p.passes.length&&partSame(p))||token!==t.token||display!==renderer||world!==scene||eye!==camera||!sameContext(t.ctx,c,1)||revision!==t.revision||t.state!==target()||t.near!==near||
     !eq(t.pose,sceneState())||!(renderer.info?.render?.triangles>0)||!t.gate.required.every(o=>t.seen.has(o))){revoke();return false;}
  const g=geometryGate(c,t.state);
  if(!g||!eq(g.required,t.gate.required)){revoke();return false;}
  if(rulerIntent){const i=rulerIntent;rulerIntent=null;
   if(near||pending||held!==i.owner||committed.solution!==i.solution||committed.probe!==i.probe||baseline!==i.baseline||!sameContext(i.ctx,c,1)||!eq(i.pose,t.pose)){revoke();return false;}
   // The old whole geometry was actually submitted. The new source now
   // awaits a second independent full submission before committing.
   pending={state:F({solution:i.next,probe:i.probe})};revision++;clearFrame();if(!apply(pending.state)){rollback();return false;}return true;
  }
  if(pending){committed=pending.state;pending=null;}
  const q=committed.solution;
  const data=F({virtualModel:true,calculated:true,measurement:false,actualExternalReading:false,fullModel:!near,volumeExact:q.volumeExact,pH:near?null:q.pH,
      pHResolution:near?null:q.pHResolution,neutrality:near?null:q.neutrality,probe:near?null:src('virtual-ph-electrode').userData.mode,nextDoseExact:near?null:dose(q),rulerSelectable:near&&selectable(g,c,q)});
  const pub=F({id:t.id,revision,detailOnly:!!near,solution:near?null:q,probe:near?null:committed.probe,baseline:near?null:baseline,
    comparison:!near&&baseline?core.compare(baseline.solution,q):null,ruler: F(g.labels.map(x=>F({ml:x.ml,px:x.px,visible:x.ok}))),data});
  receipt=F({pub,id:t.id,revision,ctx:c,pose:t.pose,gate:g,parts:F(h.entries.slice()),detailOnly:!!near,solution:q});
  ticket=null;return true;
 }
 function read(){
  const r=receipt,c=situation();if(!r||pending||r.revision!==revision||r.solution!==committed.solution||r.detailOnly!==!!near||
    !sameContext(r.ctx,c)||!eq(r.pose,sceneState())||!r.parts.every(p=>partSame(p))){receipt=null;return null;}
  const g=geometryGate(c,committed);if(!g||!eq(g.required,r.gate.required)){receipt=null;return null;}return r.pub;
 }
 function action(witness,req){
  if(req?.kind==='ruler-intent')return chooseRuler(witness,req);
  const r=read();if(!r||r!==witness||r.detailOnly||pending||rulerIntent||!req)return bad('no-current-whole-frame');
  const q=committed.solution;let next=null,probe=committed.probe;
  switch(req.kind){
   case 'preset':if(typeof req.name!=='string'||!own(core.presets,req.name))return bad('preset');next=core.solve(core.presets[req.name]);break;
   case 'params':{if(!req.patch||typeof req.patch!=='object'||Array.isArray(req.patch)||Object.keys(req.patch).some(k=>!own(core.FIELDS,k)))return bad('params');const c=core.commit(q,req.patch);if(!c.ok)return F({ok:false,code:c.code,field:c.field});next=c.solution;break;}
   case 'dilute':{const amount=dose(q);if(amount==='0')return bad('no-water-room');const c=core.addWater(q,amount);if(!c.ok)return F({ok:false,code:c.code,field:c.field});next=c.solution;break;}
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
