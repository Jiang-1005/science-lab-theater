/* Real same-table circle-roll observation. No other renderer, second
 * apparatus or altered physical model. The camera can orbit the actual
 * wheel/runway or face the original engraved scale. */
(function(g){'use strict';
const F=Object.freeze,wrap=x=>((x+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const DEFAULT=F({mode:'wheel',yaw:-.12,pitch:.35,zoom:1}),modes=['wheel','overview','live','saved'];
// Optional geometric diameter witness, bound to the original actual circle
// frame. No second geometry, renderer, measurement solver or saved record.
// The same tire's real mesh vertices supply the denominator; the model's
// already-visible circumference and ratio remain unchanged.
let diameterClaim=null;
const diameterPlans=new WeakMap(),diameterFrames=new WeakMap(),diameterEnds=new WeakMap();
function captureDiameter(stage,display,scene,camera,submitted,before){
 const p=diameterPlans.get(camera),tire=stage.root.getObjectByName('circle-roll-tire'),canvas=display.domElement,
  root=canvas?.parentElement,gl=display.getContext?.(),seq=display.info?.render?.frame;
 if(!p||p.claim!==diameterClaim||p.stage!==stage||stage.app.snapshot!==p.state.q||!submitted.has('circle-roll-tire')||
    !tire?.isMesh||root?.id!=='viewport'||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
    !Number.isSafeInteger(seq)||seq!==before+1||display.getRenderTarget?.()!=null||display.getScissorTest?.()===true)return;
 const r=root.getBoundingClientRect(),c=canvas.getBoundingClientRect();
 if(r.width!==p.w||r.height!==p.h||r.left!==c.left||r.top!==c.top||r.width!==c.width||r.height!==c.height||
    ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return;
 diameterFrames.set(p.state.q,{claim:p.claim,stage,state:p.state,tire,geometry:tire.geometry,display,origin:scene,view:camera,
  gl,seq,canvas,root,rect:{left:r.left,top:r.top,width:r.width,height:r.height},slots:p.slots,mode:p.mode,
  world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),wheelWorld:tire.matrixWorld.clone(),
  ownerWorld:stage.app.root.matrixWorld.clone(),buffer:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]});
}
function originalTireEnds(tire){
 const geo=tire.geometry,a=geo?.attributes?.position;if(!a||a.count<16)return null;
 const cached=diameterEnds.get(geo);if(cached&&cached.source===a&&cached.version===a.version&&cached.count===a.count)return cached.pairs;
 let low=Infinity,high=-Infinity;
 for(let i=0;i<a.count;i++){const x=a.getX(i);if(!Number.isFinite(x))return null;low=Math.min(low,x);high=Math.max(high,x);}
 if(!(high>low))return null;
 const eps=(high-low)*1e-7,L=[],R=[];
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);if(![x,y,z].every(Number.isFinite))return null;
  if(Math.abs(x-low)<=eps)L.push([x,y,z]);
  if(Math.abs(x-high)<=eps)R.push([x,y,z]);
 }
 // Each pair is a real pair of opposite extreme vertices in one
 // transverse slice, not constructed from the selected nominal radius.
 const pairs=[];
 for(const l of L)for(const r of R)if(Math.abs(l[1]-r[1])<=eps&&Math.abs(l[2]-r[2])<=eps&&
   !pairs.some(x=>Math.abs(x[0][1]-l[1])<=eps&&Math.abs(x[0][2]-l[2])<=eps))pairs.push([l,r]);
 const result=pairs.length?pairs:null;diameterEnds.set(geo,{source:a,version:a.version,count:a.count,pairs:result});return result;
}
function diameterEndpoint(T,f,world,opposite,dom){
 const v=f.rect,z=world.clone().project(f.view),x=(z.x+1)*v.width/2,y=(1-z.y)*v.height/2,[l,t,r,b]=f.slots;
 if(![x,y,z.z].every(Number.isFinite)||Math.abs(z.z)>=1||x<l+4||x>r-4||y<t+4||y>b-4)return null;
 const top=dom.elementFromPoint?.(v.left+x,v.top+y);if(top&&!f.root.contains(top))return null;
 const epsilon=Math.max(.000001,f.stage.app.root.getWorldScale(new T.Vector3()).x*0.0005);
 const ray=new T.Raycaster();
 function witness(t){
  const p=world.clone().lerp(opposite,t),n=p.clone().project(f.view);
  ray.setFromCamera({x:n.x,y:n.y},f.view);ray.near=f.view.near;ray.far=f.view.far;
  const target=p.clone().sub(ray.ray.origin).dot(ray.ray.direction);
  const hit=ray.intersectObject(f.origin,true).find(h=>{
   const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   if(!o.isMesh||!m||m.transparent||m.visible===false||m.colorWrite===false||m.depthWrite===false||m.depthTest===false)return false;
   for(let j=o;j;j=j.parent)if(!j.visible)return false;return true;
  });
  if(hit?.object===f.tire&&hit.point.distanceTo(world)<=epsilon)return {screen:[x,y],point:hit.point.toArray(),sample:p.toArray(),error:hit.point.distanceTo(world),inset:t};
  // Foreground opaque occlusion (including a closer unrelated tire face)
  // is never permission to seek around it. Only a missed numerical
  // triangle-edge intersection with no hit at/in front of the exact
  // extremum may be checked at a sub-pixel inward ray.
  if(hit&&hit.distance<=target+epsilon)return false;
  return null;
 }
 const exact=witness(0);if(exact!==null)return exact||null;
 for(const t of [1e-8,1e-7,1e-6]){
  const a=witness(t);if(a!==null)return a||null;
 }
 return null;
}
function currentDiameter(T,claim,state,dom){
 if(!state?.q?.ok||claim!==diameterClaim||dom.hidden||dom.visibilityState==='hidden'||dom.hasFocus?.()===false)return null;
 const f=diameterFrames.get(state.q);if(!f||f.claim!==claim||f.state!==state||!['wheel','overview'].includes(f.mode)||f.stage.app.snapshot!==state.q||
    f.display.info?.render?.frame!==f.seq||f.display.domElement!==f.canvas||f.display.getContext?.()!==f.gl||
    f.gl.isContextLost?.()!==false||f.display.getRenderTarget?.()!=null||f.display.getScissorTest?.()===true||
    f.root.isConnected===false||f.canvas.isConnected===false||f.canvas.hidden||f.root.hidden||
    f.tire!==f.stage.root.getObjectByName('circle-roll-tire')||f.geometry!==f.tire.geometry||
    !f.buffer.every((n,i)=>n===[f.canvas.width,f.canvas.height,f.gl.drawingBufferWidth,f.gl.drawingBufferHeight][i]))return null;
 const r=f.root.getBoundingClientRect(),c=f.canvas.getBoundingClientRect(),v=f.rect;
 if(r.left!==v.left||r.top!==v.top||r.width!==v.width||r.height!==v.height||c.left!==r.left||c.top!==r.top||c.width!==r.width||c.height!==r.height)return null;
 for(const o of [f.root,f.canvas]){const cs=dom.defaultView?.getComputedStyle?.(o);if(cs&&(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0))return null;}
 f.origin.updateMatrixWorld(true);f.view.updateMatrixWorld(true);
 if(!f.world.equals(f.view.matrixWorld)||!f.lens.equals(f.view.projectionMatrix)||!f.wheelWorld.equals(f.tire.matrixWorld)||!f.ownerWorld.equals(f.stage.app.root.matrixWorld))return null;
 let mounted=false;for(let n=f.tire;n;n=n.parent){if(!n.visible)return null;if(n===f.origin)mounted=true;}if(!mounted)return null;
 const pairs=originalTireEnds(f.tire);if(!pairs)return null;
 const V=(...p)=>new T.Vector3(...p),owner=f.stage.app.root,eye=f.tire.worldToLocal(f.view.position.clone()),q=state.q;
 // Only the near-side, geometrically matched opposite pair. If the
 // real current view cannot see both extremes, decline the measurement.
 const ordered=pairs.slice().sort((a,b)=>(b[0][2]-a[0][2])*Math.sign(eye.z||1));
 for(const pair of ordered){
  if(pair[0][2]*eye.z<0)continue;
  const W=pair.map(p=>f.tire.localToWorld(V(...p))),L=W.map(p=>owner.worldToLocal(p.clone())),D=L[0].distanceTo(L[1]);
  if(!Number.isFinite(D)||Math.abs(D-q.params.diameterCm)>1e-6||Math.abs(L[0].y-L[1].y)>1e-6||
     Math.abs(L[0].z-L[1].z)>1e-6||Math.abs((L[0].x+L[1].x)/2-q.centerCm.x)>1e-6||
     Math.abs((L[0].y+L[1].y)/2-q.centerCm.y)>1e-6)continue;
  const ends=W.map((x,i)=>diameterEndpoint(T,f,x,W[1-i],dom));if(ends.some(x=>!x))continue;
  if(Math.hypot(ends[1].screen[0]-ends[0].screen[0],ends[1].screen[1]-ends[0].screen[1])<40)continue;
  if(f.display.info.render.frame!==f.seq||f.stage.app.snapshot!==q)return null;
  return {f,D,ends,world:W.map(x=>x.toArray()),model:L.map(x=>x.toArray()),local:pair};
 }
 return null;
}

// A capped low eye is in the real open bay only if it is outside
// both individually mounted support rails. Keep its y on the original
// tabletop clearance, not above the original wheel/contact surface.
// The short free side is determined in the actual rectangular member's
// own coordinates; no union of unrelated solids or hidden table.
function clearLowEye(T,stage,eye,axisOfView){
 const group=stage.root?.getObjectByName('actual 8mm seated support rails');if(!group?.visible)return eye;
 group.updateWorldMatrix(true,true);
 const rails=group.children.filter(o=>o.visible&&o.isMesh&&o.name==='raised support under original track feet'&&o.geometry?.type==='BoxGeometry')
   .map(o=>{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();return {o,box:o.geometry.boundingBox};});
 const obstacles=rails.filter(({o,box})=>box?.containsPoint(o.worldToLocal(eye.clone())));
 if(!obstacles.length)return eye;
 const candidates=[];
 for(const {o,box} of obstacles){
   const local=o.worldToLocal(eye.clone()),scale=o.getWorldScale(new T.Vector3());
   if(!(scale.x>0&&scale.z>0))return null;
   const clear=.0012;
   for(const [axis,n] of [['x',box.min.x-clear/scale.x],['x',box.max.x+clear/scale.x],['z',box.min.z-clear/scale.z],['z',box.max.z+clear/scale.z]]){
     const candidate=local.clone();candidate[axis]=n;
     const p=o.localToWorld(candidate);
     // Parallel rays may keep their screen mapping, but never move
     // the clipping plane toward the apparatus (new cut-through).
     if(p.clone().sub(eye).dot(axisOfView)>=-1e-12&&Math.abs(p.y-eye.y)<=1e-9&&!rails.some(({o,box})=>box?.containsPoint(o.worldToLocal(p.clone()))))candidates.push(p);
   }
 }
 candidates.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye));
 return candidates[0]??null;
}

function makeView(T,stage,state,w,h,opts=DEFAULT){
 if(!T?.OrthographicCamera||!stage?.app?.root||!state?.q?.ok||![w,h].every(Number.isFinite)||w<=0||h<=0)return null;
 let mode=modes.includes(opts.mode)?opts.mode:'wheel';
 if(mode==='saved'&&!state.reference)mode='live';
 const slots=w<680?[9,54,w-9,h-118]:[16,55,w-320,h-22],sw=slots[2]-slots[0],sh=slots[3]-slots[1];
 if(sw<75||sh<75)return null;
 const V=(...a)=>new T.Vector3(...a),app=stage.app,model=app.root,q=state.q,r=q.radiusCm,cx=q.centerCm.x,
  all=(b)=>[b[0],b[1]].flatMap(x=>[b[2],b[3]].flatMap(y=>[b[4],b[5]].map(z=>model.localToWorld(V(x,y,z)))));
 model.updateWorldMatrix(true,true);
 let axis,up,aim,points,dist,lower=false;
 const fixed=mode==='live'||mode==='saved',zoom=Math.max(.75,Math.min(1.6,Number.isFinite(opts.zoom)?opts.zoom:1));
 if(fixed){
  const rule=app.rule,x=(mode==='saved'?state.reference.reportCm:q.travelCm)-rule.position.x,
   half=Math.max(5.35,sw/56),raise=mode==='saved'?-.10:.13;
  aim=rule.localToWorld(V(x,raise,0));axis=V(0,0,1).transformDirection(rule.matrixWorld);
  up=V(0,1,0).transformDirection(rule.matrixWorld);
  points=[-half,half].flatMap(dx=>(mode==='saved'?[-1.42,.85]:[-.72,1.02]).map(y=>rule.localToWorld(V(x+dx,y,0))));
  dist=.48;
 }else{
  const overview=mode==='overview';
  aim=model.localToWorld(overview?V(55,9,0):V(cx,r,0));
  points=all(overview?[-11.04,122.1,-1.64,18,-3,4.08]:[cx-r*1.45,cx+r*1.45,-1.7,r*2+.5,-3.1,4.1]);
  const yaw=wrap(Number.isFinite(opts.yaw)?opts.yaw:DEFAULT.yaw),pitch=wrap(Number.isFinite(opts.pitch)?opts.pitch:DEFAULT.pitch);
  axis=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).transformDirection(model.matrixWorld);
  up=V(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)).transformDirection(model.matrixWorld);
  // The orbit is around the physical local datum. Retain near clearance
  // for the real apparatus, without turning off table or hall occluders.
  dist=Math.max(overview?.61:.39,...points.map(p=>p.clone().sub(aim).dot(axis)+.13));
  if(axis.y<0){
   // A tabletop is real, not an obstacle that may be made invisible.
   // Bring a low observation eye into the open bay above its actual top,
   // so the negative elevation remains available without looking through
   // the wooden slab. The near clipping plane stays above that slab.
   const table=stage.root.parent?.getObjectByName('matte wood stage top'),floor=table?new T.Box3().setFromObject(table,true).max.y:.07;
   const cap=(aim.y-floor-.002)/(-axis.y);
   if(cap<dist){dist=cap;lower=true;}
  }
 }
 if(!(dist>(lower?.006:.05)&&Number.isFinite(dist)))return null;
 const cam=new T.OrthographicCamera(-1,1,1,-1,lower?.0008:.012,10);
 cam.position.copy(aim).addScaledVector(axis,dist);const originalEye=cam.position.clone(),clearEye=lower?clearLowEye(T,stage,originalEye,axis):originalEye;
 if(!clearEye)return null;
 cam.position.copy(clearEye);cam.up.copy(up);
 // Orthographic lines remain parallel to the original requested angle.
 // Refit the same actual model points from the newly clear eye, without
 // introducing apparent wheel-size, ruler or mathematical changes.
 cam.lookAt(clearEye===originalEye?aim:cam.position.clone().addScaledVector(axis,-1));cam.updateMatrixWorld(true);
 const coords=points.map(p=>p.clone().applyMatrix4(cam.matrixWorldInverse));if(!lower&&coords.some(p=>p.z>=-cam.near))return null;
 const minX=Math.min(...coords.map(p=>p.x)),maxX=Math.max(...coords.map(p=>p.x)),minY=Math.min(...coords.map(p=>p.y)),maxY=Math.max(...coords.map(p=>p.y));
 // Fit into the authored visible teaching slot, then allow existing wheel
 // close observation to zoom within the real scene. The ruler itself
 // remains at a fixed useful physical scale.
 const factor=fixed?1:zoom;
 let hh=Math.max((maxX-minX)*h/(2*sw),(maxY-minY)*h/(2*sh))*1.09/factor;
 if(!(hh>0&&Number.isFinite(hh)))return null;
 const hw=hh*w/h,tx=(slots[0]+slots[2])/w-1,ty=1-(slots[1]+slots[3])/h,
  x=(minX+maxX)/2-tx*hw,y=(minY+maxY)/2-ty*hh;
 cam.left=x-hw;cam.right=x+hw;cam.top=y+hh;cam.bottom=y-hh;cam.updateProjectionMatrix();
 if(diameterClaim&&['wheel','overview'].includes(mode))diameterPlans.set(cam,{claim:diameterClaim,stage,state,mode,slots:slots.slice(),w,h});
 return {camera:cam,mode,slots,zoom,aim,points};
}

function arm(stage,display,scene,camera){
 const names=['circle-roll-tire','circle-roll-ruler-face','circle-roll-reading-needle','circle-roll-reference-tip'],saved=[],submitted=new Set(),before=display.info?.render?.frame;
 for(const k of names){const o=stage.root.getObjectByName(k);if(!o?.isMesh)continue;const prior=o.onAfterRender;
  o.onAfterRender=function(r,s,c,...args){prior?.call(this,r,s,c,...args);if(r===display&&s===scene&&c===camera)submitted.add(k);};saved.push([o,prior]);}
 return F({submitted,finish(){for(const [o,prior] of saved)o.onAfterRender=prior;if(diameterClaim)captureDiameter(stage,display,scene,camera,submitted,before);}});
}
const has=(r,...names)=>names.every(n=>r?.has(n));
function actualSubmission(mode,submitted){
 return mode==='live'?has(submitted,'circle-roll-ruler-face','circle-roll-reading-needle'):
   mode==='saved'?has(submitted,'circle-roll-ruler-face','circle-roll-reference-tip'):has(submitted,'circle-roll-tire');
}
function visibleSurface(T,frame,o,point,root,dom){
 if(!o?.isMesh||!frame?.view||!frame?.origin||!frame.rect)return null;
 const v=frame.rect,p=point.clone().project(frame.view),sx=(p.x+1)*v.width*.5,sy=(1-p.y)*v.height*.5,
  [l,t,r,b]=frame.slots;
 if(![sx,sy,p.z].every(Number.isFinite)||Math.abs(p.z)>=1||sx<l||sx>r||sy<t||sy>b)return null;
 const top=dom?.elementFromPoint?.(v.left+sx,v.top+sy);
 if(top&&root&&!root.contains(top))return null;
 const ray=new T.Raycaster();ray.setFromCamera({x:p.x,y:p.y},frame.view);ray.near=frame.view.near;ray.far=frame.view.far;
 const hit=ray.intersectObject(frame.origin,true).find(h=>{
  const z=h.object,m=Array.isArray(z.material)?z.material[h.face?.materialIndex??0]:z.material;
  if(!z.isMesh||m?.transparent||m?.visible===false||m?.colorWrite===false||m?.depthWrite===false||m?.depthTest===false)return false;
  for(let x=z;x;x=x.parent)if(!x.visible)return false;return true;
 });
 return hit?.object===o?{x:sx,y:sy}:null;
}
function readable(T,stage,state,frame,root,dom){
 if(frame.mode!=='live'||state?.q?.reportCm===null||!has(frame.submitted,'circle-roll-ruler-face','circle-roll-reading-needle'))return false;
 const V=(...p)=>new T.Vector3(...p),app=stage.app,r=app.rule,face=stage.root.getObjectByName('circle-roll-ruler-face'),needle=stage.root.getObjectByName('circle-roll-reading-needle'),
   x=state.q.travelCm-r.position.x;
 const p=visibleSurface(T,frame,needle,needle.localToWorld(V(0,.568,.009)),root,dom);
 const a=visibleSurface(T,frame,face,face.localToWorld(V(x-.45,.16,0)),root,dom),
   b=visibleSurface(T,frame,face,face.localToWorld(V(x+.45,.16,0)),root,dom);
 return !!(p&&a&&b&&Math.hypot(a.x-b.x,a.y-b.y)>=9);
}
const DEG=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wheelOutline=new Set(['circle-roll-tire','circle-roll-shoulder-ring','circle-roll-machined-rim']),
 wheelAxle=new Set(['circle-roll-center-axle-pin','circle-roll-center-hub-ring','circle-roll-center-hub']);
function gripBounds(g,x,y){const r=g.rect,s=g.slots;return x>=r.left+s[0]&&x<r.left+s[2]&&y>=r.top+s[1]&&y<r.top+s[3];}
function actualGrip(T,stage,state,frame,x,y,type){
 if(!frame?.actual||!['wheel','overview'].includes(frame.mode)||!state?.q?.ok||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const app=stage.app,model=app.root,q=state.q,r=frame.rect,slots=frame.slots,spin=q.params.mode==='spin',allowed=spin?wheelOutline:wheelAxle;
 const seed={rect:{...r},slots:[...slots]};if(!gripBounds(seed,x,y))return null;
 function cast(x,y){const a=new T.Raycaster();a.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},frame.view);a.near=frame.view.near;a.far=frame.view.far;
  return a.intersectObject(frame.origin,true).find(h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   if(!o.isMesh||!m||m.transparent||m.visible===false||m.colorWrite===false||m.depthWrite===false||m.depthTest===false)return false;
   for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;});}
 let hit=cast(x,y);
 if(!allowed.has(hit?.object.name)&&type==='touch'&&!spin){
  let foreign=false;if(hit){let n=hit.object;while(n&&n!==app.wheel)n=n.parent;foreign=!n;}
  if(!foreign)for(const [ox,oy] of [[4,0],[-4,0],[0,4],[0,-4]]){if(!gripBounds(seed,x+ox,y+oy))continue;const a=cast(x+ox,y+oy);if(allowed.has(a?.object.name)){hit=a;break;}}
 }
 if(!allowed.has(hit?.object.name))return null;
 let owner=hit.object;while(owner&&owner!==app.wheel)owner=owner.parent;if(!owner)return null;
 const cam=frame.view.clone();cam.updateMatrixWorld(true);model.updateWorldMatrix(true,false);
 const g={...seed,model,world:model.matrixWorld.clone(),inverse:model.matrixWorld.clone().invert(),cam,spin,x,y,cx:q.centerCm.x,r:q.radiusCm,z:model.worldToLocal(hit.point.clone()).z,
  base:q.angleDeg,deg:q.angleDeg,trackDeg:0,hit:hit.object.name};
 if(spin){g.sector=gripSector(T,g,x,y);if(!g.sector)return null;}
 else{
  const a=model.localToWorld(new T.Vector3(0,0,0)).project(cam),b=model.localToWorld(new T.Vector3(1,0,0)).project(cam);
  g.dx=(b.x-a.x)*r.width/2;g.dy=(a.y-b.y)*r.height/2;g.d2=g.dx*g.dx+g.dy*g.dy;
  if(Math.sqrt(g.d2)*g.r<10)return null;
 }
 return g;
}
function gripSector(T,g,x,y){
 const a=new T.Raycaster(),r=g.rect;a.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},g.cam);
 const local=a.ray.clone().applyMatrix4(g.inverse),d=local.direction;
 if(Math.abs(d.z)<.22)return null;
 const p=local.at((g.z-local.origin.z)/d.z,new T.Vector3()),dx=p.x-g.cx,dy=p.y-g.r;
 return Math.hypot(dx,dy)<.30*g.r?null:{x:dx,y:dy,phi:Math.atan2(dy,dx)};
}
function gripAngle(T,g,x,y){
 if(!gripBounds(g,x,y)||!g.model.matrixWorld.equals(g.world))return null;
 if(g.spin){
  const next=gripSector(T,g,x,y),prev=g.sector;
  if(next&&prev){const dx=next.x-prev.x,dy=next.y-prev.y,d2=dx*dx+dy*dy,f=d2?clamp(-(prev.x*dx+prev.y*dy)/d2,0,1):0;
   if((prev.x+f*dx)**2+(prev.y+f*dy)**2>=(.30*g.r)**2)g.deg=clamp(g.deg-wrap(next.phi-prev.phi)/DEG,0,720);}
  g.sector=next;
 }else g.deg=clamp(g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG),0,720);
 return Math.abs(g.deg-g.base)<.5?g.base:Math.round(g.deg);
}
function gripView(T,g,mode){
 if(!g.model.matrixWorld.equals(g.world))return null;
 const cam=g.cam.clone();
 if(!g.spin&&g.trackDeg){const a=g.model.localToWorld(new T.Vector3()),b=g.model.localToWorld(new T.Vector3(g.trackDeg*g.r*DEG,0,0));
  cam.position.add(b.sub(a));}cam.updateMatrixWorld(true);
 return {camera:cam,mode,slots:g.slots,zoom:1};
}
function edgePressure(g,x,y){
 if(g.spin||!gripBounds(g,x,y))return 0;
 const [sl,st,sr,sb]=g.slots,rect=g.rect,l=rect.left+sl,t=rect.top+st,w=sr-sl,h=sb-st,len=Math.sqrt(g.d2),ux=g.dx/len,uy=g.dy/len,
  advance=(x-g.x)*ux+(y-g.y)*uy;
 if(Math.abs(advance)<5)return 0;
 const dir=Math.sign(advance),a=dir*ux,b=dir*uy,
  span=Math.min(Math.abs(a)>1e-6?w/Math.abs(a):Infinity,Math.abs(b)>1e-6?h/Math.abs(b):Infinity),
  remain=Math.min(a>1e-6?(l+w-x)/a:a< -1e-6?(l-x)/a:Infinity,b>1e-6?(t+h-y)/b:b< -1e-6?(t-y)/b:Infinity),
  band=Math.min(.4*span,Math.max(48,g.r*len*1.4+22));
 return dir*clamp((band-remain)/band,0,1);
}
function carryWheel(T,g,x,y,pressure,dt,stop){
 if(!pressure||g.spin||!gripBounds(g,x,y))return null;
 const a=g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG),gap=stop-a,step=pressure*150*clamp(dt,0,48)/1000;
 if(gap*pressure<=0)return {deg:gripAngle(T,g,x,y),done:true};
 const done=Math.abs(step)>=Math.abs(gap);g.trackDeg+=done?gap:step;
 return {deg:gripAngle(T,g,x,y),done};
}

function build({parent,onAction,onExitFocus,E}={}){
 if(!parent?.ownerDocument||typeof onAction!=='function'||!E?.reading)return null;
 const d=parent.ownerDocument,el=d.createElement('section');el.className='circle-hall-controls';el.hidden=true;el.setAttribute('aria-label','车轮滚动教具');
 const make=(k,t)=>{const x=d.createElement(k);if(t!=null)x.textContent=t;return x;};
 const row=()=>{const x=make('div');x.className='circle-hall-row';return x;};
 const b=(text,act,arg,aria)=>{const x=make('button',text);x.type='button';if(aria)x.setAttribute('aria-label',aria);x.addEventListener('click',()=>{if(!x.disabled)onAction(act,arg);});return x;};
 const head=row(),title=make('strong','车轮滚动'),exit=b('返回漫游','exit',null,'返回原来漫游位置');head.className='circle-hall-head';head.append(title,exit);
 const views=row(),camera=row(),read=row();
 const buttons={wheel:b('看轮','view','wheel'),overview:b('全轨','view','overview'),live:b('读尺','view','live'),saved:b('对照尺','view','saved')};buttons.saved.hidden=true;
 views.append(...Object.values(buttons));
 const front=b('正视','fixed','front'),top=b('俯看','fixed','top'),bottom=b('仰看','fixed','bottom'),minus=b('−','zoom',-.15,'缩小观察'),plus=b('+','zoom',.15,'放大观察');
 camera.append(front,top,bottom,minus,plus);
 let current=null,mode='wheel',zoom=1,presented=false,keepReady=false,running=false,holding=false;
 const say=(o,v)=>{if(o.textContent!==v)o.textContent=v;};
 const range=(aria,min,max,value,key)=>{const x=make('input');x.type='range';x.min=String(min);x.max=String(max);x.step='1';x.value=String(value);x.setAttribute('aria-label',aria);x.addEventListener('input',()=>{if(!x.disabled&&onAction('model',{key,value:x.value})===false&&current)update(current);});return x;};
 const settings=make('details'),summary=make('summary','调整条件'),params=row(),diam=range('车轮直径（厘米）',6,18,10,'diameterCm'),diamText=make('input'),diamLabel=make('div'),diamName=make('label','直径');
 // Use the existing value slot for millimetre-sized conditions. The same
 // ideal wheel and original ruler already represent 0.1 cm graduations.
 diam.step='.1';diam.id='circle-hall-diameter-slider';diamName.setAttribute('for',diam.id);diamLabel.className='circle-hall-diameter';
 diamText.type='number';diamText.min='6';diamText.max='18';diamText.step='.1';diamText.value='10';diamText.inputMode='decimal';
 diamText.setAttribute('aria-label','精确车轮直径（厘米）');diamText.title='6 至 18 cm，精确到 0.1 cm；回车确认';
 diamLabel.append(diamName,diam,diamText,make('span','cm'));
 let diameterDraft=false;
 function syncExactDiameter(){if(current)diamText.value=current.q.paramsExact.diameterCm;diameterDraft=false;diamText.removeAttribute('aria-invalid');diamText.setCustomValidity?.('');}
 function exactTenth(raw){
  const m=/^(\d+)(?:\.(\d+))?$/u.exec(String(raw).trim());if(!m)return null;
  const f=(m[2]||'').replace(/0+$/u,'');if(f.length>1)return null;
  const n=Number(m[1])*10+Number(f||'0');return Number.isSafeInteger(n)&&n>=60&&n<=180?String(n/10):null;
 }
 function commitExactDiameter(){
  if(!current||!presented||diamText.disabled)return false;
  const value=exactTenth(diamText.value);
  if(value===null){diamText.setAttribute('aria-invalid','true');diamText.setCustomValidity?.('请输入 6 至 18 cm、精确到 0.1 cm 的直径');return false;}
  diameterDraft=false;
  if(value===current.q.paramsExact.diameterCm){syncExactDiameter();return true;}
  const accepted=onAction('model',{key:'diameterCm',value})!==false;
  syncExactDiameter();return accepted;
 }
 diamText.addEventListener('input',()=>{if(!diamText.disabled){diameterDraft=true;diamText.removeAttribute('aria-invalid');diamText.setCustomValidity?.('');}});
 diamText.addEventListener('change',()=>{if(diameterDraft||diamText.value!==current?.q.paramsExact.diameterCm)commitExactDiameter();});
 diamText.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||diamText.disabled)return;
  if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!commitExactDiameter())diamText.reportValidity?.();}
  if(e.key==='Escape'&&diameterDraft){e.preventDefault();e.stopPropagation();syncExactDiameter();}
 });
 diamText.addEventListener('blur',()=>{if(diameterDraft&&presented)syncExactDiameter();});
 diam.addEventListener('input',()=>{if(!diam.disabled)syncExactDiameter();});
 const kind=make('select');kind.setAttribute('aria-label','运动方式');for(const [v,t] of [['roll','沿轨滚动'],['spin','原地转动']]){const o=make('option',t);o.value=v;kind.append(o);}kind.value='roll';kind.addEventListener('change',()=>{if(!kind.disabled&&onAction('model',{key:'mode',value:kind.value})===false&&current)update(current);});params.append(diamLabel,kind);settings.append(summary,params);
 const angleRow=row(),angle=range('转角（度）',0,720,0,'angleDeg'),angleValue=make('output','0°'),angleLabel=make('label','转角');angleLabel.append(angle,angleValue);angleRow.append(angleLabel);
 angle.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||angle.disabled||!current)return;
  const forward=e.key==='ArrowRight'||e.key==='ArrowUp';if(!forward&&e.key!=='ArrowLeft'&&e.key!=='ArrowDown')return;
  const [whole,fraction]=current.q.paramsExact.angleDeg.split('.');if(!fraction)return;
  e.preventDefault();onAction('model',{key:'angleDeg',value:String(Number(whole)+(forward?1:0))});
 });
 const actions=row(),run=b('转一圈','run'),reset=b('复位','model',{key:'reset',value:0}),keep=b('保留一圈','keep');actions.append(run,reset,keep);
 const travel=make('output','—'),report=make('output','—'),ratio=make('output','—');travel.setAttribute('aria-label','总路程');report.setAttribute('aria-label','一圈周长');ratio.setAttribute('aria-label','周长与直径比');
 read.append(travel,report,ratio);read.className='circle-hall-readings';
 const ref=make('output','');ref.className='circle-hall-reference';ref.hidden=true;ref.setAttribute('aria-label','保留的一圈对照');
 el.append(head,views,camera,angleRow,actions,settings,read,ref);parent.append(el);
 // One small optional geometry annotation atop the original canvas: the
 // projected dimension line uses the true left/right tire extrema and
 // only the current committed model frame. Never consumes pointer input.
 const measureRoot=d.getElementById('viewport'),measureClaim={},NS='http://www.w3.org/2000/svg',
   svgNode=(n,a={},t=null)=>{const x=d.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,String(v));if(t!==null)x.textContent=t;return x;};
 const measureButton=make('button','量直径');measureButton.id='circle-hall-measure-diameter';measureButton.type='button';measureButton.setAttribute('aria-label','显示当前模型轮胎的真实几何直径');measureButton.setAttribute('aria-pressed','false');head.append(measureButton);
 const diameterSvg=svgNode('svg',{id:'circle-hall-diameter-diagram',hidden:'',role:'img','aria-label':'当前原车轮模型几何直径'});
 diameterSvg.id='circle-hall-diameter-diagram';diameterSvg.hidden=true;measureRoot?.append(diameterSvg);
 let wantDiameter=false;
 function clearDiameter(reason='await-frame'){
   if(!diameterSvg.hidden||diameterSvg.children?.length)diameterSvg.replaceChildren();
   diameterSvg.hidden=true;diameterSvg.setAttribute('hidden','');
   for(const k of ['data-diameter-cm','data-frame','data-end-a','data-end-b','data-model-a','data-model-b','data-world-a','data-world-b','data-hit-error-a','data-hit-error-b','data-witness-a','data-witness-b','data-inset-a','data-inset-b','data-tire-id'])diameterSvg.removeAttribute(k);
   diameterSvg.setAttribute('data-diameter-state',reason);
 }
 function relinquishDiameter(){wantDiameter=false;if(diameterClaim===measureClaim)diameterClaim=null;measureButton.setAttribute('aria-pressed','false');clearDiameter('off');}
 const labelNumber=v=>Number(v.toFixed(3)).toString();
 function syncDiameter(){
   measureButton.disabled=el.hidden||!measureRoot||!presented||holding;
   measureButton.setAttribute('aria-pressed',String(wantDiameter));
   if(!wantDiameter){measureButton.title='量当前真实轮胎外缘之间的模型直径。';clearDiameter('off');return;}
   if(el.hidden||!presented||holding||!current||!['wheel','overview'].includes(mode)){measureButton.title='等待实际轮胎完整提交；读尺、拖轮或无当前帧时不显示。';clearDiameter('await-frame');return;}
   const z=currentDiameter(g.THREE,measureClaim,current,d);
   if(!z){measureButton.title='当前车轮两端不同时可见，请回正或看轮。';clearDiameter('occluded-or-unresolved');return;}
   const f=z.f,[a,b]=z.ends.map(o=>o.screen),u=[b[0]-a[0],b[1]-a[1]],n=Math.hypot(...u),v=[-u[1]/n,u[0]/n],
    mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],tag='模型直径 '+labelNumber(z.D)+' cm',
    w=Array.from(tag).reduce((sum,ch)=>sum+(/[\u4e00-\u9fff]/.test(ch)?13:7.2),12),h=23,[l,t,r,bottom]=f.slots;
   let label=null;
   // Keep the quiet dimension label away from its actual projected line
   // and original UI. Choose the visible side rather than shift the line.
   for(const k of [-1,1]){
    const offset=(Math.abs(v[0])*w/2+Math.abs(v[1])*h/2+8)*k,
      x=mid[0]+v[0]*offset,y=mid[1]+v[1]*offset;
    if(x-w/2>=l+3&&x+w/2<=r-3&&y-h/2>=t+3&&y+h/2<=bottom-3){label={x,y};break;}
   }
   if(!label){clearDiameter('unreadable-layout');return;}
   const s=(p,k)=>[p[0]+v[0]*k,p[1]+v[1]*k],ticks=[a,b].map(p=>'M'+s(p,-5).join(' ')+'L'+s(p,5).join(' ')).join(' ');
   const line='M'+a.join(' ')+'L'+b.join(' ')+' '+ticks;
   const nodes=[svgNode('title',{},'模型几何直径 '+labelNumber(z.D)+' 厘米；两端来自原可见轮胎极点，不是实物测量。'),
    svgNode('path',{d:line,fill:'none',stroke:'#fffdf0','stroke-width':4,'stroke-linecap':'round','stroke-linejoin':'round'}),
    svgNode('path',{d:line,fill:'none',stroke:'#146c69','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','data-circle-diameter-measure':'true'}),
    svgNode('circle',{cx:a[0],cy:a[1],r:2.7,fill:'#125c59',stroke:'#fffdf0','stroke-width':1}),
    svgNode('circle',{cx:b[0],cy:b[1],r:2.7,fill:'#125c59',stroke:'#fffdf0','stroke-width':1}),
    svgNode('rect',{x:label.x-w/2,y:label.y-h/2,width:w,height:h,rx:5,fill:'#fffdf1','fill-opacity':.97,stroke:'#77a8a1','stroke-width':.9}),
    svgNode('text',{x:label.x,y:label.y+4.4,'text-anchor':'middle','font-family':'system-ui,sans-serif','font-size':13,'font-weight':700,fill:'#185a59'},tag)];
   diameterSvg.setAttribute('viewBox','0 0 '+f.rect.width+' '+f.rect.height);
   diameterSvg.setAttribute('data-diameter-cm',String(z.D));diameterSvg.setAttribute('data-frame',String(f.seq));diameterSvg.setAttribute('data-tire-id',String(f.tire.id));
   for(let i=0;i<2;i++){const k=i?'b':'a';diameterSvg.setAttribute('data-end-'+k,z.ends[i].screen.join(','));diameterSvg.setAttribute('data-world-'+k,z.world[i].join(','));diameterSvg.setAttribute('data-model-'+k,z.model[i].join(','));diameterSvg.setAttribute('data-hit-error-'+k,String(z.ends[i].error));diameterSvg.setAttribute('data-witness-'+k,z.ends[i].sample.join(','));diameterSvg.setAttribute('data-inset-'+k,String(z.ends[i].inset));}
   diameterSvg.setAttribute('data-diameter-state','active');diameterSvg.setAttribute('aria-label',tag+'；精确原轮胎两端的虚拟模型几何距离，非真实物体实测。');
   measureButton.title=tag+'；原三维轮胎同帧几何端点。';
   diameterSvg.replaceChildren(...nodes);diameterSvg.hidden=false;diameterSvg.removeAttribute('hidden');
 }
 measureButton.addEventListener('click',()=>{
   if(measureButton.disabled||el.hidden)return;
   if(wantDiameter){relinquishDiameter();return;}
   wantDiameter=true;diameterClaim=measureClaim;measureButton.setAttribute('aria-pressed','true');clearDiameter('await-frame');
   // Reuse the original view action and existing frame authority. Even
   // when already looking at wheel, a fresh actual view is required.
   if(onAction('view','wheel')===false)relinquishDiameter();
 });
 d.addEventListener('visibilitychange',()=>{if(d.hidden)clearDiameter('hidden');});
 g.addEventListener?.('blur',()=>clearDiameter('focus-lost'));
 g.addEventListener?.('pagehide',()=>clearDiameter('pagehide'));

 function refresh(){const fixed=mode==='live'||mode==='saved';for(const [k,o] of Object.entries(buttons))o.setAttribute('aria-pressed',String(mode===k));
  for(const o of [front,top,bottom])o.disabled=fixed;minus.disabled=fixed||zoom<=.75;plus.disabled=fixed||zoom>=1.6;
  for(const o of [angle,diam,diamText,kind,reset])o.disabled=!presented;
  const q=current?.q;
  run.disabled=!running&&(!presented||!q||q.angleDeg>=720);
  say(run,running?'暂停':q?.angleDeg>=720?'已转两圈':q&&q.angleDeg%360!==0?'转到整圈':'转一圈');
  keep.disabled=holding||running||!presented||!current?.reference&&!keepReady;say(keep,current?.reference?'清除对照':'保留一圈');
  keep.title=keep.disabled&&!current?.reference&&q?.reportCm!==null&&!running?'先用读尺查看当前真实指针':'';
  buttons.saved.hidden=!current?.reference;el.setAttribute('data-circle-presented',String(presented));el.setAttribute('data-circle-view-mode',mode);
  el.setAttribute('data-circle-keep-ready',String(keepReady));el.setAttribute('data-circle-running',String(running));el.setAttribute('data-circle-holding',String(holding));syncDiameter();
 }
 function update(state){if(!state?.q?.ok)return;const oldDiameter=current?.q.paramsExact.diameterCm;current=state;const q=state.q,x=E.reading(q),a=q.paramsExact.angleDeg.split('.'),part=a[1]?.slice(0,2).replace(/0+$/u,'');
  say(travel,'路程 '+x.travel+' cm');say(report,'周长 '+x.report+(x.report==='—'?'':' cm'));say(ratio,'比值 '+x.ratio);
  const text=a.length===1?a[0]:part?'约 '+a[0]+'.'+part:'略大于 '+a[0];
  if(diam.value!==String(q.params.diameterCm))diam.value=String(q.params.diameterCm);if(kind.value!==q.params.mode)kind.value=q.params.mode;if(angle.value!==String(Math.floor(q.angleDeg)))angle.value=String(Math.floor(q.angleDeg));
  if(!diameterDraft||oldDiameter!==q.paramsExact.diameterCm)syncExactDiameter();say(angleValue,text+'°');angle.setAttribute('aria-valuetext',text+' 度');diam.setAttribute('aria-valuetext',q.paramsExact.diameterCm+' 厘米');
  const old=state.reference;ref.hidden=!old;say(ref,old?'对照 '+old.diameterCm+' cm · 一圈 '+old.reportCm.toFixed(2)+' cm · 比值 '+old.ratio.toFixed(3):'');
  el.setAttribute('data-circle-angle',q.paramsExact.angleDeg);el.setAttribute('data-circle-diameter',q.paramsExact.diameterCm);el.setAttribute('data-circle-mode',q.params.mode);
  el.setAttribute('data-circle-travel',String(q.travelCm));el.setAttribute('data-circle-reference',old?String(old.reportCm):'');refresh();
 }
 function setView(v){mode=v.mode;zoom=v.zoom;refresh();}
 function setPresented(v,flags={}){presented=v===true;keepReady=presented&&flags.keep===true;running=flags.running===true;holding=flags.holding===true;refresh();}
 function setVisible(v){const visible=v===true;if(!visible){relinquishDiameter();syncExactDiameter();presented=false;keepReady=false;running=false;holding=false;if(el.contains(d.activeElement))onExitFocus?.();}el.hidden=!visible;refresh();}
 return F({element:el,update,setView,setPresented,setVisible});
}
g.ScienceCircleHallView=F({makeView,build,DEFAULT,wrap,arm,actualSubmission,readable,visibleSurface,actualGrip,gripBounds,gripAngle,gripView,edgePressure,carryWheel});
})(globalThis);
