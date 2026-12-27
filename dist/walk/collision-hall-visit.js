/* Actual walk-host adapter for the mounted two-cart classroom table.
 * The existing walk owns travel, pose, renderer and frame; the native runtime
 * owns its controls only while explicitly entered. No second scene or iframe. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCollisionHallVisit=api;})(globalThis,function(){
 'use strict';
 const F=Object.freeze,finite=Number.isFinite,point=p=>finite(p?.x)&&finite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),under=(o,root)=>{for(;o;o=o.parent)if(o===root)return true;return false;};
 const shown=o=>{if(!o)return false;for(;o;o=o.parent)if(o.visible===false)return false;return true;};
 const opaque=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&!m.transparent&&(m.opacity??1)===1;
 function install({T,scene,renderer,canvas,root,controlsHost,prism,peers,Mount,Runtime,Core,Stage,Clock,Evidence,motion,bounds,radius,scope,restoreWalk,makeCanvas}={}){
  if(!T?.Raycaster||!Mount?.install||!Runtime?.install||!scene?.isScene||renderer?.domElement!==canvas||
     !root?.ownerDocument||!controlsHost?.appendChild||typeof scope!=='function'||typeof restoreWalk!=='function'||!Array.isArray(peers)||peers.length!==8)return null;
  const d=root.ownerDocument,V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
  let mount=null,runtime=null,station=null,dead=false,home=null,image=false,intent=null,ordinary=null,entrySeen=null;
  const entry=d.createElement('button');entry.id='collision-hall-entry';entry.className='collision-hall-entry';entry.type='button';entry.textContent='近看双车碰撞';entry.hidden=true;
  function sNow(){try{return scope();}catch(_){return null;}}
  function base(s=sNow()){return !!s&&!dead&&mount?.healthy()&&s.scene===scene&&s.renderer===renderer&&s.canvas===canvas&&s.camera?.isPerspectiveCamera&&
   s.room===station&&s.inside&&s.atBench&&station.benchReach(s.position)&&!s.traveling&&!s.hidden&&!s.busy&&!s.otherOwner&&!s.drag&&!s.moving&&s.focused!==false;}
  const pointVisible=(x,y)=>{const el=d.elementFromPoint?.(x,y);return el===canvas||el===root;};
  const nativeScope=()=>{const s=sNow();return {...s,active:!!runtime?.active&&base(s),pointVisible};};
  function box(o){const r=o?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(finite)&&r.width>0&&r.height>0?{left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}:null;}
  function surface(){const r=box(root),c=box(canvas),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame;
   if(!r||!c||r.left!==c.left||r.top!==c.top||r.width!==c.width||r.height!==c.height||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(frame)||
     renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()===true||![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(v=>finite(v)&&v>1))return null;
   const layout=[r.left,r.top,r.width,r.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight];return {r,gl,frame,layout};
  }
  function fullDraw(s){try{const gl=s.gl,v=gl.getParameter(gl.VIEWPORT),m=gl.getParameter(gl.COLOR_WRITEMASK);return gl===renderer.getContext()&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&
   !gl.isEnabled(gl.SCISSOR_TEST)&&v?.length===4&&v[0]===0&&v[1]===0&&v[2]===s.layout[6]&&v[3]===s.layout[7]&&m?.length===4&&Array.from(m).every(x=>x===true);}catch(_){return false;}}
  function freeArea(panel){
   const r=box(canvas),p=box(panel),bar=box(root.parentElement?.querySelector('.topbar'));if(!r||!p||!bar)return null;
   let left=r.left+12,right=r.right-12,top=Math.max(r.top+12,bar.bottom+9),bottom=r.bottom-12;
   if(p.left>=r.left+r.width*.48&&p.width<r.width*.48)right=Math.min(right,p.left-12);
   else if(p.bottom<=r.top+r.height*.58)top=Math.max(top,p.bottom+10);
   else bottom=Math.min(bottom,p.top-10);
   return right-left>=160&&bottom-top>=100?{left,top,width:right-left,height:bottom-top}:null;
  }
  function refresh(){const s=sNow();entry.hidden=!base(s)||!!runtime?.active||image;entry.disabled=!!intent||!!ordinary||entry.hidden;}
  function invalidate(){intent=null;entrySeen=null;if(ordinary){ordinary.restore?.();ordinary=null;}}
  function retract(){invalidate();entry.hidden=true;if(runtime?.active)runtime.leave();entry.hidden=true;}
  function restore(){if(home)restoreWalk(home);home=null;if(!image)root.classList.remove('collision-hall-near');refresh();}
  // A visual-only camera inside the real room. The full-range side view
  // remains the sole measurement / drag / record authority. A virtual camera
  // must not move through the actual table, its legs, glass or the room walls.
  const orbitEye=new T.PerspectiveCamera(72,1,.005,120),orbitBoxes=new WeakMap();
  let orbitTicket=null,visualReceipt=null;
  const areaKey=a=>a&&[a.left,a.top,a.width,a.height];
  const wrap=v=>((v%360)+360)%360;
  const initialAngle=()=>F({az:0,el:0});
  function orbitPoint(a){
   const center=mount.anchor.getWorldPosition(V()),origin=mount.carrier.getWorldPosition(V()),
    long=mount.carrier.localToWorld(V(1,0,0)).sub(origin).normalize(),
    front=mount.carrier.localToWorld(V(0,0,1)).sub(origin).normalize(),
    theta=a.az*Math.PI/180,phi=a.el*Math.PI/180,c=Math.cos(phi),s=Math.sin(phi),
    signed=v=>Math.sign(v)*Math.pow(Math.abs(v)<1e-12?0:Math.abs(v),.38),
    radial=Math.abs(signed(c)),hx=Math.sin(theta)*Math.sign(c),hz=Math.cos(theta)*Math.sign(c),
    smooth=t=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v);},
    west=Math.abs(hx),baseX=signed(hx)*(hx>=0?1.175:1.4);
   let x=baseX,extra=hz>0?.33*hz:0;
   // The actual aisle extends in front of the long bench; its west neighbour
   // does not. Retract to the original radius before rounding that real
   // worktop corner. The same swept mesh and inner wall gates remain below.
   if(hz>0&&hx<0&&west<.5){
    if(west<.12){x=-.036*west/.12;extra*=1-smooth(west/.12);}
    else{x=-(.036+(-baseX-.036)*smooth((west-.12)/.38));extra=0;}
   }else if(hz>0&&hx<0)extra=0;
   const z=signed(hz)*(hz>=0?.49+extra:.395);
   const p=center.clone().addScaledVector(long,x*radial).addScaledVector(front,z*radial);
   p.y=center.y+s*(s>=0?1.55:.64);
   const up=V(0,c,0).addScaledVector(long,-Math.sin(theta)*s).addScaledVector(front,-Math.cos(theta)*s);
   return {p,center,up};
  }
  function solidBounds(){
   if(!mount?.healthy())return null;
   mount.hall.updateWorldMatrix(true,true);
   const result=[],center=mount.anchor.getWorldPosition(V()),region=new T.Box3(center.clone().add(V(-1.52,-.88,-.45)),center.clone().add(V(1.26,1.66,.92)));
   mount.hall.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position?.count||o.name.includes('shadow')||![].concat(o.material??[]).some(m=>m?.visible!==false))return;
    const g=o.geometry,p=g.attributes.position,im=o.instanceMatrix,old=orbitBoxes.get(o);
    let b=old?.box;
    if(!old||old.g!==g||old.p!==p||old.pv!==p.version||old.im!==im||old.iv!==im?.version||old.count!==o.count||!old.world.equals(o.matrixWorld)){
     const local=new T.Box3().setFromBufferAttribute(p);b=local.clone();
     if(o.isInstancedMesh){b.makeEmpty();const m=new T.Matrix4();for(let j=0;j<o.count;j++){o.getMatrixAt(j,m);b.union(local.clone().applyMatrix4(m));}}
     b.applyMatrix4(o.matrixWorld).expandByScalar(.012);
     orbitBoxes.set(o,{g,p,pv:p.version,im,iv:im?.version,count:o.count,world:o.matrixWorld.clone(),box:b});
    }
    if(b.intersectsBox(region))result.push(b);
   });return result;
  }
  function safeOrbitPoint(p,boxes){
   // The walker classifier reserves a .38m *body radius*. Do not change it;
   // only this optical viewpoint uses the real inner wall envelope plus the
   // same conservative 12mm lens clearance and actual mesh intersections.
   const room=mount.door.originalRect,wall=.27+.012,height=mount.door.door?.height;
   return !!room&&finite(height)&&p.y>.035&&p.y<height-.012&&p.x>room.minX+wall&&p.x<room.maxX-wall&&
    p.z>room.minZ+wall&&p.z<room.maxZ-wall&&!boxes.some(b=>b.containsPoint(p));
  }
  function safeOrbitSegment(a,b,boxes){
   if(!safeOrbitPoint(a,boxes)||!safeOrbitPoint(b,boxes))return false;
   const v=b.clone().sub(a),length=v.length();if(length<1e-10)return true;
   const line=new T.Ray(a.clone(),v.multiplyScalar(1/length)),hit=V();
   return !boxes.some(box=>{const q=line.intersectBox(box,hit);return q&&q.distanceTo(a)<=length+1e-9;});
  }
  function moveOrbit(from,da,de){
   if(![from?.az,from?.el,da,de].every(finite))return null;
   const boxes=solidBounds();if(!boxes)return null;
   let last={az:from.az,el:from.el},p=orbitPoint(last).p;
   if(!safeOrbitPoint(p,boxes))return null;
   const n=Math.max(1,Math.ceil(Math.max(Math.abs(da),Math.abs(de))/2));
   if(n>180)return null;
   for(let i=1;i<=n;i++){
    const next={az:wrap(from.az+da*i/n),el:wrap(from.el+de*i/n)},q=orbitPoint(next).p;
    if(!safeOrbitSegment(p,q,boxes))return F({angle:F(last),limited:true});
    last=next;p=q;
   }return F({angle:F(last),limited:false});
  }
  function inspectionTargets(eye){
   const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)),out=[];
   mount.holder.traverseVisible(o=>{
    if(o.isMesh&&!o.isInstancedMesh&&o.geometry?.attributes?.position?.count&&o.layers.test(eye.layers)&&
     (!o.frustumCulled||fr.intersectsObject(o))&&[].concat(o.material??[]).every(opaque))out.push(o);
   });return out;
  }
  function revokeOrbit(){visualReceipt=null;if(orbitTicket){orbitTicket.restore();orbitTicket=null;}}
  // Optical-only inspection of the two original, genuinely touching
  // opposing end assemblies. Retain the same safe room orbit, position,
  // scene and renderer; no mesh hiding, magnified geometry or readout lease.
  function contactParts(q){
   if(!mount?.healthy()||!runtime?.active||q!==runtime.frame||q!==mount.frame||q?.touching!==true)return null;
   const a=mount.model.carts.a,b=mount.model.carts.b;if(!a||!b||a.userData.centerMeters!==q.carts.a.x||b.userData.centerMeters!==q.carts.b.x)return null;
   const aa=a.getObjectByName('cart-a-contact-right'),bb=b.getObjectByName('cart-b-contact-left');
   if(!aa||!bb||aa.parent!==a||bb.parent!==b||aa.userData.trueFaceX!==Stage.cartLength/2||bb.userData.trueFaceX!==-Stage.cartLength/2||!shown(aa)||!shown(bb))return null;
   const pads=[aa,bb].map(n=>n.getObjectByName('real-energy-model-end-pad'));
   if(pads.some((n,i)=>!n?.isMesh||n.parent!==[aa,bb][i]||!shown(n)||!opaque(n.material)||n.material.depthWrite===false||
     !n.geometry?.attributes?.position?.count||n.geometry.drawRange.start!==0||n.geometry.drawRange.count<(n.geometry.index?.count??n.geometry.attributes.position.count)))return null;
   aa.updateWorldMatrix(true,false);bb.updateWorldMatrix(true,false);for(const n of pads)n.updateWorldMatrix(true,false);
   const scale=mount.carrier.getWorldScale(V()).x,p=aa.getWorldPosition(V()),other=bb.getWorldPosition(V());
   if(!finite(scale)||scale<=0||p.distanceTo(other)>scale*1e-7)return null;
   // The optical mode studies an actual contact, not merely two group
   // origins or a Core flag. The three interior rays per original pad
   // must strike the genuine opposed flat face at its original local
   // X datum. A translated, missing or malformed physical pad fails.
   const faceRay=new T.Raycaster();
   for(const [i,g] of [aa,bb].entries())for(const [y,z] of [[0,0],[.019,.043],[-.021,-.051]]){
    const sign=i===0?1:-1,datum=g.localToWorld(V(0,y,z)),out=g.localToWorld(V(sign,y,z)).sub(datum).normalize();
    const o=datum.clone().addScaledVector(out,scale*.02);faceRay.set(o,out.clone().negate());faceRay.near=0;faceRay.far=scale*.09;
    const hit=faceRay.intersectObject(pads[i],false)[0];if(!hit||hit.point.distanceTo(datum)>scale*1e-7)return null;
   }
   return {q,pads,groups:[aa,bb],scale};
  }
  function contactSubject(q){
   const parts=contactParts(q);if(!parts)return null;
   const subject=new T.Box3();
   for(const n of parts.groups){n.updateWorldMatrix(true,true);n.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();subject.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});}
   if(subject.isEmpty())return null;
   // Real local seating context; a 0.06 donor-unit margin, not another
   // model or a material-dependent contact size.
   subject.expandByScalar(parts.scale*.06);
   return {...parts,subject,aim:subject.getCenter(V())};
  }
  function focusAvailable(q){return !!contactParts(q);}
  function prepareOrbit(area,a,focus=false){
   revokeOrbit();if(!base()||!runtime?.active||!mount?.healthy()||mount.pendingFrame)return null;
   const s=surface(),boxes=solidBounds(),p=orbitPoint(a);
   if(!s||!area||!boxes||!safeOrbitPoint(p.p,boxes)||!fullDraw(s))return null;
   // Genuine perspective. The finite virtual lens can show a local portion
   // near a room boundary; it never removes a wall, deck or other obstacle.
   // Full-scale readout remains available in the unchanged orthographic view.
   const bodies=['a','b'].map(id=>mount.model.carts[id].getObjectByName('car-'+id+'-body'));
   if(bodies.some(b=>!b||!shown(b)))return null;
   const focused=focus?contactSubject(runtime.frame):null;
   if(focus&&!focused)return null;
   const aim=focused?focused.aim:bodies[0].getWorldPosition(V()).add(bodies[1].getWorldPosition(V())).multiplyScalar(.5);
   orbitEye.position.copy(p.p);orbitEye.up.copy(p.up);orbitEye.lookAt(aim);orbitEye.updateMatrixWorld(true);
   if(!mount.model.layoutVectors(orbitEye))return null;mount.holder.updateWorldMatrix(true,true);
   // This visual mode studies the actual two vehicles, not the entire
   // fifteen-unit rail. The unchanged fixed reading mode fits the full rail.
   let tangent=focused ? .01 : .35;
   if(focused){
    const b=focused.subject,maxX=area.width-32,maxY=area.height-32;
    if(maxX<=0||maxY<=0)return null;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
     const q=V(x,y,z).applyMatrix4(orbitEye.matrixWorldInverse);if(q.z>=-.008)return null;
     tangent=Math.max(tangent,Math.abs(q.x/q.z)*s.r.height/maxX,Math.abs(q.y/q.z)*s.r.height/maxY);
    }
   }else for(const cart of Object.values(mount.model.carts))cart.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position?.count)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
     const q=V(x,y,z).applyMatrix4(o.matrixWorld).applyMatrix4(orbitEye.matrixWorldInverse);
     if(q.z<-.008)tangent=Math.max(tangent,Math.abs(q.x/q.z)*s.r.height/(area.width-32),Math.abs(q.y/q.z)*s.r.height/(area.height-32));
    }
   });
   const aspect=s.r.width/s.r.height;
   // Let the actual subjects determine the exceptional wide lens. A hard
   // landscape cap hid both stopped carts at opposite ends near the wall.
   // Typical views still use the narrow fitted lens; only a real wide span
   // may reach the former 116° ceiling.
   const required=2*Math.atan(tangent)*180/Math.PI;if(focused&&required>116)return null;
   orbitEye.fov=Math.max(focused?4:48,Math.min(116,required));orbitEye.aspect=aspect;
   const dx=(area.left+area.width/2)-(s.r.left+s.r.width/2),dy=(area.top+area.height/2)-(s.r.top+s.r.height/2);
   orbitEye.setViewOffset(s.r.width,s.r.height,-dx,-dy,s.r.width,s.r.height);orbitEye.updateProjectionMatrix();orbitEye.updateMatrixWorld(true);
   const targets=inspectionTargets(orbitEye);if(!targets.length||focused&&focused.pads.some(o=>!targets.includes(o)))return null;
   const w=watch(orbitEye,s,targets);if(!w)return null;
   orbitTicket={...w,s,targets,camera:orbitEye,pose:cameraPose(orbitEye),angle:a,focused,area:areaKey(area)};
   return orbitTicket;
  }
  function presentOrbit(ticket){
   if(!ticket||ticket!==orbitTicket){revokeOrbit();return false;}orbitTicket=null;
   const f=surface(),targets=inspectionTargets(orbitEye);
   let ok=false;try{ok=base()&&runtime?.active&&!!f&&f.gl===ticket.s.gl&&f.frame===ticket.s.frame+1&&same(f.layout,ticket.s.layout)&&
    same(cameraPose(orbitEye),ticket.pose)&&same(targets,ticket.targets)&&(!ticket.focused||ticket.focused.q===runtime.frame&&!!contactParts(ticket.focused.q)&&same(areaKey(freeArea(runtime.panel)),ticket.area))&&ticket.valid();}
   finally{ok=ticket.restore()&&ok;}
   visualReceipt=null;
   if(ok){const part=contactParts(runtime.frame);
    if(part&&part.pads.every(n=>targets.includes(n))&&same(areaKey(freeArea(runtime.panel)),ticket.area))visualReceipt={q:part.q,angle:ticket.angle,focused:!!ticket.focused,s:f,pose:ticket.pose,area:ticket.area,pins:part.pads.map(n=>({n,g:n.geometry,p:n.geometry.attributes.position,pa:n.geometry.attributes.position.array,pv:n.geometry.attributes.position.version,i:n.geometry.index,ia:n.geometry.index?.array,iv:n.geometry.index?.version,m:n.material,matrix:n.matrixWorld.clone() }))};}
   return ok;
  }
  function visualCurrent(q,a,focus){
   const r=visualReceipt,s=surface(),parts=contactParts(q);
   return !!r&&!!s&&!!parts&&base()&&r.q===q&&r.angle===a&&r.focused===focus&&s.gl===r.s.gl&&s.frame===r.s.frame&&same(s.layout,r.s.layout)&&
    same(cameraPose(orbitEye),r.pose)&&same(areaKey(freeArea(runtime.panel)),r.area)&&fullDraw(s)&&same(parts.pads,r.pins.map(p=>p.n))&&r.pins.every(p=>p.n.geometry===p.g&&p.g.attributes.position===p.p&&p.p.array===p.pa&&p.p.version===p.pv&&p.g.index===p.i&&p.i?.array===p.ia&&p.i?.version===p.iv&&p.n.material===p.m&&p.n.matrixWorld.equals(p.matrix));
  }
  const inspection=F({initial:initialAngle,move:moveOrbit,prepare:prepareOrbit,present:presentOrbit,revoke:revokeOrbit,focusAvailable,visualCurrent});
  try{
   mount=Mount.install({T,scene,renderer,canvas,prism,peers,Core,Stage,motion,bounds,makeCanvas,scope:nativeScope,radius});
   if(!mount)return null;
   const stage=F({root:mount.holder,anchor:mount.anchor,getWorldAnchor:()=>mount.anchor.getWorldPosition(V())});
   station={name:prism.name,labName:'双车碰撞',stationId:'physics-collision-carts',stage,anchor:mount.anchor,stationObject:mount.holder,
    get door(){return prism.door;},view:mount.seat,benchReach:p=>point(p)&&dist(p,mount.seat)<.42,approach:[],transactionalTransfer:true,narrowFov:68,otherStation:prism,
    get pitch(){const a=stage.getWorldAnchor();return Math.atan2(a.y-1.65,dist(a,mount.seat));},controls:F({element:entry,setVisible:v=>v?refresh():retract()}),cancelBenchAction:retract};
   runtime=Runtime.install({mount,Core,Clock,Evidence,scene,renderer,canvas,root,controlsHost,scope:nativeScope,freeArea,inspection,returnView:restore,ownMount:true});
   if(!runtime){mount.dispose();return null;}controlsHost.appendChild(entry);
  }catch(error){runtime?.dispose();if(!runtime)mount?.dispose();entry.remove?.();throw error;}
  function mounted(r){return !!r&&[station,...peers].includes(r)&&mount.healthy()&&r.door===prism.door&&
   r.anchor&&r.stage?.root&&scene.getObjectById(r.anchor.id)===r.anchor&&scene.getObjectById(r.stage.root.id)===r.stage.root&&shown(r.stage.root);}
  const connected=(a,b)=>a!==b&&(a===station||b===station)&&[station,...peers].includes(a)&&[station,...peers].includes(b);
  const healthy=(a,b)=>connected(a,b)&&mounted(a)&&mounted(b);
  function plan(a,b,p){const route=healthy(a,b)&&point(p)?mount.plan(p,b.view):null;return route?.length?[...route]:null;}
  function nearPeer(a,p){if(!mounted(a)||!point(p))return null;const candidates=a===station?peers:[station];return candidates.filter(r=>healthy(a,r)&&r.door.classify(p)==='inside'&&(r.benchReach?r.benchReach(p):r.globeReach?r.globeReach(p):dist(r.view,p)<.82)).sort((x,y)=>dist(x.view,p)-dist(y.view,p))[0]??null;}
  const cameraPose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements,c.layers.mask];
  function sameSeat(a,s){return a.room===s?.room&&point(s.position)&&dist(a.position,s.position)<1e-8&&a.yaw===s.yaw&&a.pitch===s.pitch&&a.camera===s.camera;}
  function visiblePart(eye,s){
   const list=[];scene.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count&&o.layers.test(eye.layers)&&[].concat(o.material??[]).some(opaque))list.push(o);});
   const meshCandidates=[mount.model.carts.a.getObjectByName('car-a-body'),mount.model.carts.b.getObjectByName('car-b-body'),
    ...mount.model.gauges.children.filter(o=>o.name==='front-track-absolute-scale')].filter(Boolean);
   for(const o of meshCandidates){
    if(!shown(o)||!o.layers.test(eye.layers))continue;const g=o.geometry,p=g.attributes.position,i=g.index,n=(i?.count??p.count)/3;
    for(let k=0;k<n;k+=Math.max(1,Math.floor(n/42))){
     const a=V().fromBufferAttribute(p,i?i.getX(k*3):k*3),b=V().fromBufferAttribute(p,i?i.getX(k*3+1):k*3+1),c=V().fromBufferAttribute(p,i?i.getX(k*3+2):k*3+2),
      w=o.localToWorld(a.add(b).add(c).multiplyScalar(1/3)),q=w.clone().project(eye),x=s.r.left+(q.x+1)*s.r.width*.5,y=s.r.top+(1-q.y)*s.r.height*.5;
     if(![q.x,q.y,q.z].every(finite)||Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.985||!pointVisible(x,y))continue;
     ray.setFromCamera(new T.Vector2(q.x,q.y),eye);ray.near=eye.near;ray.far=eye.far;
     const own=ray.intersectObject(o,false).find(h=>opaque(Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material));if(!own)continue;
     ray.far=own.distance+1e-5;
     const actual=ray.intersectObjects(list,false).find(h=>opaque(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material));
     if(actual?.object===o)return o;
    }
   }return null;
  }
  function watch(eye,s,target){
   let active=null,bad=false,found=false,restored=false;const saved=[],expected=new Map(),targets=Array.isArray(target)?target:target?[target]:[];let expectedCount=0;
   for(const part of targets){const g=part.geometry,n=g.index?.count??g.attributes.position.count,groups=new Map();
    for(const group of Array.isArray(part.material)?g.groups:[null]){
     const mat=group?part.material[group.materialIndex]:part.material,start=group?.start??0,count=group?.count??n;
     if(!opaque(mat)||!Number.isSafeInteger(count)||count%3||count<3||g.drawRange.start!==0||g.drawRange.count<n||start+count>n)return null;
     groups.set(group,{mat,start,count,g,p:g.attributes.position,i:g.index,world:part.matrixWorld.clone()});expectedCount++;
    }expected.set(part,groups);
   }
   const complete=new Set(),gl=s.gl,frame=()=>renderer.info?.render;
   const sceneOK=()=>frame()?.frame===s.frame+1&&fullDraw(s);
   function borrow(o,k,f){const desc=Object.getOwnPropertyDescriptor(o,k),old=o[k];if(typeof old!=='function'||desc&&!('value'in desc))throw Error('observer');
    const wrap=f(old);if(!Reflect.defineProperty(o,k,desc?{...desc,value:wrap}:{value:wrap,writable:true,configurable:true}))throw Error('observer');saved.push({o,k,desc,wrap});}
   function restore(){if(restored)return !bad;restored=true;for(const {o,k,desc,wrap}of saved.reverse()){if(o[k]!==wrap)bad=true;if(!(desc?Reflect.defineProperty(o,k,desc):Reflect.deleteProperty(o,k)))bad=true;}return !bad;}
   try{
    for(const k of ['drawArrays','drawElements'])borrow(gl,k,old=>function(...args){const a=active;if(a){a.calls++;const i=a.t.i,ty=i&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[i.array.BYTES_PER_ELEMENT]);
     if(this!==gl||!sceneOK()||args[0]!==gl.TRIANGLES||(i?k!=='drawElements'||args[1]!==a.t.count||args[2]!==ty||args[3]!==a.t.start*i.array.BYTES_PER_ELEMENT:k!=='drawArrays'||args[1]!==a.t.start||args[2]!==a.t.count))a.ok=false;}
     const r=Reflect.apply(old,this,args);if(a)a.done++;return r;});
    borrow(renderer,'renderBufferDirect',old=>function(c,world,g,mat,o,group){
     if(target&&!expected.has(o)||!target&&(found||!o?.isMesh||o.isInstancedMesh||!opaque(mat)))return Reflect.apply(old,this,arguments);
     const n=g.index?.count??g.attributes.position.count,start=group?.start??0,count=group?.count??n;
     const t=target?expected.get(o)?.get(group??null):{mat,start,count,g,p:g.attributes.position,i:g.index,world:o.matrixWorld.clone()};
     if(!t||active||target&&complete.has(t)||this!==renderer||world!==scene||c!==eye||g!==t.g||mat!==t.mat||g.attributes.position!==t.p||g.index!==t.i||!o.matrixWorld.equals(t.world)||!opaque(mat)||!sceneOK()||g.drawRange.start!==0||g.drawRange.count<n||!Number.isSafeInteger(count)||count<3||count%3){
      if(target)bad=true;return Reflect.apply(old,this,arguments);}
     const f=frame(),a={t,calls:0,done:0,ok:true},tri=f.triangles,calls=f.calls;active=a;
     try{return Reflect.apply(old,this,arguments);}
     finally{active=null;const now=frame(),ok=a.ok&&a.calls===1&&a.done===1&&sceneOK()&&now.calls===calls+1&&now.triangles===tri+count/3&&o.matrixWorld.equals(t.world)&&g.attributes.position===t.p&&g.index===t.i&&opaque(mat);if(ok){found=true;complete.add(t);}else if(target)bad=true;}
    });
   }catch(_){restore();return null;}
   return {restore,valid:()=>!bad&&found&&(!target||complete.size===expectedCount)};
  }
  function requestOpen(){
   const s=sNow();if(!base(s)||image||runtime.active||intent||ordinary||entry.hidden)return false;
   intent={room:station,position:{...s.position},yaw:s.yaw,pitch:s.pitch,camera:s.camera};entrySeen=null;entry.disabled=true;entry.textContent='确认真实画面…';return true;
  }
  function prepareOrdinary(eye,display,world){
   if(ordinary){ordinary.restore?.();ordinary=null;}
   if(!intent&&!image)return null;
   const s=sNow(),f=surface();
   if(display!==renderer||world!==scene||eye!==s?.camera||!f||!fullDraw(f)){if(intent)invalidate();refresh();return null;}
   const handback=image&&!runtime.active;
   if(!handback&&(!base(s)||!sameSeat(intent,s))){invalidate();refresh();return null;}
   scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
   const target=handback?null:visiblePart(eye,f),w=handback||target?watch(eye,f,target):null;
   if(!w){if(intent){intent=null;entry.textContent='调整视角后再近看';refresh();}return null;}
   ordinary={handback,intent,target,eye,f,pose:cameraPose(eye),...w};
   return ordinary;
  }
  function finishOrdinary(ticket,rendered){
   if(!ticket||ticket!==ordinary)return false;ordinary=null;
   const f=surface(),s=sNow(),ok=!!rendered&&!!f&&f.gl===ticket.f.gl&&f.frame===ticket.f.frame+1&&same(f.layout,ticket.f.layout)&&
    ticket.eye===s?.camera&&same(cameraPose(ticket.eye),ticket.pose)&&ticket.valid()&&ticket.restore();
   if(!ok)ticket.restore();
   if(ticket.handback){if(ok){image=false;root.classList.remove('collision-hall-near');}refresh();return ok;}
   const original=intent;intent=null;
   if(!ok||!original||original!==ticket.intent||!base(s)||!sameSeat(original,s)||visiblePart(ticket.eye,f)!==ticket.target){
    entry.textContent='调整视角后再近看';refresh();return false;}
   entrySeen={frame:f.frame,target:ticket.target};home={room:station,position:{...s.position},yaw:s.yaw,pitch:s.pitch};
   if(!runtime.activate()){home=null;entry.textContent='近看双车碰撞';refresh();return false;}
   root.classList.add('collision-hall-near');entry.hidden=true;entry.textContent='近看双车碰撞';return true;
  }
  function draw(t){
   if(!runtime.active)return false;
   if(!base()){runtime.leave();return false;}
   const p=runtime.prepare(t);if(p){image=true;try{renderer.render(scene,p.cam);runtime.present(p);}catch(_){runtime.suspend('真实画面提交失败。');}}
   return true;
  }
  function activate(){if(!base())return false;refresh();return true;}
  function leave(){if(intent){invalidate();entry.textContent='近看双车碰撞';refresh();return true;}return runtime.active?runtime.leave():false;}
  function suspend(){if(runtime.active)runtime.suspend();if(intent){invalidate();refresh();}}
  function dispose(){if(dead)return false;invalidate();if(runtime.active)runtime.leave();dead=true;entry.removeEventListener('click',requestOpen);entry.remove();runtime.dispose();root.classList.remove('collision-hall-near');return true;}
  entry.addEventListener('click',requestOpen);
  return F({station,mount,runtime,entry,mounted,connected,healthy,nearPeer,plan,activate,requestOpen,prepareOrdinary,finishOrdinary,draw,leave,suspend,dispose,updateNav:refresh,blocksCanvas:()=>runtime.active||image||!!intent,
   get near(){return runtime.active;},get image(){return image;},get entrySeen(){return entrySeen;}});
 }
 return F({install});
});
