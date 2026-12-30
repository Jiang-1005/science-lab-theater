/* Direct pointer geometry for the original 0..24 reference-hour control.
 * No camera, clock, solar or event side effects. */
(function(g){'use strict';
const TURN=Math.PI*2, HOURS=12/Math.PI;
const held=h=>Math.round(Math.max(0,Math.min(24,h))*20)/20;
function opaqueObjects(root,faces,opaqueRoots){
 const solids=new Set();
 const isSolid=o=>(Array.isArray(o.material)?o.material:[o.material]).some(m=>m&&m.visible!==false&&m.depthWrite!==false&&m.transparent!==true);
 for(const p of [root,...opaqueRoots])p?.traverse(o=>{
   if(o.isMesh&&!faces.includes(o)&&isSolid(o))solids.add(o);
 });
 return [...solids];
}
// A plain click also respects real first contact, even while the clock is
// closed. In contrast with dragging, it is not limited to the equatorial band.
function canPress(T,{stage,raycaster,opaqueRoots=[]}={}){
 const faces=stage?.pickables,ray=raycaster?.ray;
 if(!T||!stage?.root||!faces?.length||!ray)return false;
 const cast=new T.Raycaster(ray.origin,ray.direction);
 const hit=cast.intersectObjects(faces,false).find(p=>shown(p.object));if(!hit)return false;
 cast.far=hit.distance-.00035;
 return cast.far<=0||!cast.intersectObjects(opaqueObjects(stage.root,faces,opaqueRoots),false).some(p=>shown(p.object));
}
// The campus batches contain the entire court as one static indexed mesh per
// material. A wheel grip has one fixed eye and a bounded physical plane;
// conservatively retain only original triangles intersecting that swept box.
// This is a pick-only subset of the actual triangles, never rendered. Any
// changed origin, transform or source geometry falls back to the original.
function wheelBlockers(T,solids,eye,face,rotorM,radius){
 const limit=radius*1.52, corners=[];
 for(const x of [-limit,limit])for(const y of [-limit,limit])corners.push(new T.Vector3(x,y,face).applyMatrix4(rotorM));
 const cache=[];
 for(const o of solids){
  const g=o.geometry,p=g?.attributes?.position,i=g?.index;
  if(o.name!=='static courtyard material batch'||o.isInstancedMesh||o.isSkinnedMesh||
     !p||p.itemSize!==3||p.isInterleavedBufferAttribute||p.normalized||!i||Array.isArray(o.material)||g.morphAttributes.position?.length||
     g.groups.length||g.drawRange.start!==0||g.drawRange.count<i.count||i.count%3)continue;
  const m=o.matrixWorld.clone(),inv=m.clone().invert(),
    box=new T.Box3().setFromPoints([eye,...corners].map(v=>v.clone().applyMatrix4(inv))).expandByScalar(.0001);
  const lo=box.min,hi=box.max,data=p.array,indices=i.array,kept=[];
  for(let n=0;n<indices.length;n+=3){
   const a=indices[n]*3,b=indices[n+1]*3,c=indices[n+2]*3;
   if(Math.max(data[a],data[b],data[c])<lo.x||Math.min(data[a],data[b],data[c])>hi.x||
      Math.max(data[a+1],data[b+1],data[c+1])<lo.y||Math.min(data[a+1],data[b+1],data[c+1])>hi.y||
      Math.max(data[a+2],data[b+2],data[c+2])<lo.z||Math.min(data[a+2],data[b+2],data[c+2])>hi.z)continue;
   kept.push(indices[n],indices[n+1],indices[n+2]);
  }
  // The same attributes, same material and same transform preserve exact
  // ray-facing, UV and triangle intersections. No zero-vertex bounding sphere
  // is evaluated: if empty, this original static batch has no candidate hit.
  let mesh=null;
  if(kept.length){
   const pick=new T.BufferGeometry();
   for(const [name,attribute] of Object.entries(g.attributes))pick.setAttribute(name,attribute);
   pick.setIndex(kept);pick.boundingSphere=g.boundingSphere;pick.boundingBox=box;
   mesh=new T.Mesh(pick,o.material);mesh.matrixAutoUpdate=false;mesh.matrixWorld.copy(m);
  }
  cache.push({o,g,p,i,pv:p.version,iv:i.version,m,mesh});
 }
 const initialEye=eye.clone(),byObject=new Map(cache.map(x=>[x.o,x]));
 return function(cast){
  const matches=cast.ray.origin.equals(initialEye),targets=[];
  for(const o of solids){
   if(!shown(o))continue;
   const x=byObject.get(o);
   if(!matches||!x||x.g!==o.geometry||x.p!==x.g.attributes.position||x.i!==x.g.index||
      x.p.version!==x.pv||x.i.version!==x.iv||!x.m.equals(o.matrixWorld)||
      x.g.groups.length||x.g.morphAttributes.position?.length||x.g.drawRange.start!==0||x.g.drawRange.count<x.i.count||
      (x.mesh&&x.mesh.material!==o.material))targets.push(o);
   else if(x.mesh)targets.push(x.mesh);
  }
  return cast.intersectObjects(targets,false).some(q=>shown(q.object));
 }
}
function planWheel(T,stage,ray,opaqueRoots,initialHour,warmWheel){
 const wheel=stage.clockWheel,rotor=wheel?.rotor,parts=wheel?.surfaces;
 if(!rotor?.isObject3D||!Array.isArray(parts)||!parts.length||!Number.isFinite(wheel.faceZ)||!(wheel.radius>0))return null;
 // A different real handwheel radius does not shrink the already
 // usable inner annulus. Other wheel definitions retain the old ratios.
 const innerGrip=wheel.innerGripRadius??wheel.radius*.32,innerMeasure=wheel.innerMeasureRadius??wheel.radius*.27;
 if(![innerGrip,innerMeasure].every(Number.isFinite)||!(innerGrip>innerMeasure&&innerMeasure>0&&innerGrip<=wheel.radius*.32&&innerMeasure<=wheel.radius*.27))return null;
 const cast=new T.Raycaster(ray.origin,ray.direction);
 const hit=cast.intersectObjects(parts,false).find(q=>shown(q.object));
 if(!hit)return null;
 const m=rotor.matrixWorld.clone(),inv=m.clone().invert(),normal=new T.Vector3(0,0,1).transformDirection(m),
   center=new T.Vector3(0,0,wheel.faceZ).applyMatrix4(m);
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,center),probe=new T.Vector3(),
   initial=hit.point.clone().applyMatrix4(inv),r0=Math.hypot(initial.x,initial.y);
 // Only the face and its physical grip are a clock control. The tiny
 // axle center and the fixed bronze collar do not start an angular drag.
 if(-ray.direction.dot(normal)<.36||r0<innerGrip||r0>wheel.radius*1.12)return null;
 const blockers=opaqueObjects(stage.root,parts,opaqueRoots);
 cast.far=hit.distance-.00022;
 if(cast.far>0&&cast.intersectObjects(blockers,false).some(q=>shown(q.object)))return null;
 // A mouse hover only probes the original triangles. A real down warms the
 // constrained subset, while a direct low-level client may warm on first sample.
 const eye=ray.origin.clone();let blocked=warmWheel?wheelBlockers(T,blockers,eye,wheel.faceZ,m,wheel.radius):null;
 let prior=null,current=initialHour,paused=false,lastValue=initialHour;
 function measure(ray){
  if(!ray?.origin||!ray?.direction||!ray.intersectPlane(plane,probe))return null;
  const range=ray.origin.distanceTo(probe);cast.set(ray.origin,ray.direction);cast.far=range-.002;
  probe.applyMatrix4(inv);const r=Math.hypot(probe.x,probe.y);
  if(r<innerMeasure||r>wheel.radius*1.52||cast.far<=0||
     (blocked?blocked(cast):cast.intersectObjects(blockers,false).some(q=>shown(q.object))))return null;
  return Math.atan2(-probe.y,probe.x);
 }
 prior=measure(ray);if(prior===null)return null;
 const start=prior;
 return Object.freeze({kind:'earthHour',wheel:true,origin:initialHour,sample(ray){
   if(!blocked)blocked=wheelBlockers(T,blockers,eye,wheel.faceZ,m,wheel.radius);
   const angle=measure(ray);
   if(angle===null){paused=true;return null;}
   if(paused){prior=angle;paused=false;return lastValue;}
   let d=angle-prior;if(d>Math.PI)d-=TURN;else if(d< -Math.PI)d+=TURN;
   prior=angle;current=Math.max(0,Math.min(24,current+d*HOURS));
   // The real wheel owns the same exact-minute return as the sphere: only
   // the starting contact AND accumulated hour may restore original input.
   // Re-entering after a blocked ray above does not move the instrument.
   const sameGrip=Math.abs(Math.atan2(Math.sin(angle-start),Math.cos(angle-start)))<1e-10;
   lastValue=sameGrip&&Math.abs(current-initialHour)<1e-10?initialHour:held(current);return lastValue;
 }});
}
function plan(T,{stage,raycaster,opaqueRoots=[],initialHour,allowWheel=false,warmWheel=false}={}){
 const v=stage?.view?.(),root=stage?.root;
 if(!T||!root||!v?.active||!raycaster?.ray||typeof initialHour!=='number'||
    !Number.isFinite(initialHour)||initialHour<0||initialHour>24||!(v.R>0))return null;
 const wheel=allowWheel&&planWheel(T,stage,raycaster.ray,opaqueRoots,initialHour,warmWheel);
 if(wheel)return wheel;
 const faces=stage.pickables,earthCenter=root.worldToLocal(stage.getWorldAnchor());
 const cast=new T.Raycaster(),blockers=opaqueObjects(root,faces,opaqueRoots);
 // The three attached geographic pins belong to this movable shell.
 // Only their true opaque meshes can acquire a fresh surface grip.
 // We still need an actual shell intersection under a pin, so a
 // projecting rim cannot extend the globe's usable reach in silhouette.
 const pinRoots=[v.pins?.a,v.pins?.b,v.pins?.both].filter(p=>p&&stage.frame&&descends(p,stage.frame));
 const pinSurfaces=blockers.filter(o=>pinRoots.some(p=>descends(o,p)));
 const firstBlockers=pinSurfaces.length?blockers.filter(o=>!pinSurfaces.includes(o)):blockers;
 // Keep the true first hit for a new grab, including the fixed inlay.
 // Once the sphere owns a grab, follow the same shell under its thin
 // equinox inlay; dropping one sample there would rebase the clock.
 // Other fixed solids (including the yoke) can still interrupt a drag.
 const duringDrag=blockers.filter(o=>o!==v.term&&!descends(o,stage.frame));
 function contact(ray,limit,strict){
   if(!ray?.origin||!ray?.direction)return null;
   cast.set(ray.origin,ray.direction);cast.far=Infinity;
   const hit=cast.intersectObjects(faces,false).find(p=>shown(p.object));
   if(!hit)return null;
   const d=root.worldToLocal(hit.point.clone()).sub(earthCenter),r=d.length();
   if(!(r>0)||Math.abs(d.y/r)>limit)return null;
   if(strict){
     const n=d.clone().transformDirection(root.matrixWorld);
     if(-ray.direction.dot(n)<.16)return null;
   }
   // Use the nearest true contact (painted hemisphere or its raised
   // geographic pin), but use the original sphere for angular math.
   // Fixed yoke, inlay or other real objects before that contact still win.
   const pin=strict&&pinSurfaces.length?cast.intersectObjects(pinSurfaces,false)
     .find(p=>p.distance<hit.distance&&shown(p.object)):null;
   cast.far=(pin?.distance??hit.distance)-.00035;
   if(cast.far>0&&cast.intersectObjects(strict?firstBlockers:duringDrag,false).some(p=>shown(p.object)))return null;
   return Math.atan2(d.x,d.z);
 }
 const start=contact(raycaster.ray,.50,true);
 if(start===null)return null;
 let current=initialHour,last=start,paused=false;
 return Object.freeze({kind:'earthHour',origin:initialHour,sample(ray){
   const now=contact(ray,.77,false);
   if(now===null){paused=true;return null;}
   if(paused){last=now;paused=false;return held(current);}
   let d=now-last;if(d>Math.PI)d-=TURN;else if(d< -Math.PI)d+=TURN;
   last=now;
   current=Math.max(0,Math.min(24,current+d*HOURS));
   // Precise panel input may be off the three-minute drag notches. A
   // continuous return to the same shell grip (both angle and accumulated
   // hour restored, to floating-point precision) belongs to that exact
   // starting value. All other positions retain the original notch rule.
   const sameGrip=Math.abs(Math.atan2(Math.sin(now-start),Math.cos(now-start)))<1e-10;
   return sameGrip&&Math.abs(current-initialHour)<1e-10?initialHour:held(current);
 }});
}
function descends(o,ancestor){for(;o;o=o.parent)if(o===ancestor)return true;return false;}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
// Place a selected real A/B pin only on a currently witnessed solid.
// The inverse rotating geographic frame uses the original Core orientation;
// the ideal sphere supplies coordinates after the actual tessellated first hit.
function placeContact(T,{stage,raycaster,parts,scene,state,site}={}){
 const v=stage?.view?.(),q=state?.solution;
 if(!T||!v?.active||v.state!==q||!q?.ok||!['a','b'].includes(site)||!scene?.isScene||
    !raycaster?.ray||!Array.isArray(parts)||!parts.length||!(v.R>0))return null;
 const meshes=parts.map(p=>p.mesh),far=raycaster.far;
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
  return o.isMesh&&shown(o)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&!m?.transparent;};
 try{
  raycaster.far=Infinity;
  const hit=raycaster.intersectObjects(meshes,false).find(solid),part=hit&&parts.find(p=>p.mesh===hit.object);
  if(!part)return null;
  raycaster.far=hit.distance-.00008;
  if(raycaster.far>0&&raycaster.intersectObject(scene,true).some(solid))return null;
  if(part.site){
   const selected=part.site==='both'?site:part.site;
   const point=q.paramsExact[selected];return {mesh:hit.object,longitude:point.longitude,latitude:point.latitude};
  }
  if(!stage.pickables.includes(hit.object))return null;
  raycaster.far=Infinity;
  const nearest=raycaster.intersectObjects(stage.pickables,false).find(contact=>shown(contact.object));
  if(nearest?.object!==hit.object||Math.abs(nearest.distance-hit.distance)>.00008)return null;
  const ray=raycaster.ray.clone().applyMatrix4(stage.frame.matrixWorld.clone().invert()),
   point=ray.intersectSphere(new T.Sphere(new T.Vector3(),v.R),new T.Vector3());
  if(!point)return null;
  const ideal=stage.frame.localToWorld(point),ground=stage.spin.worldToLocal(ideal).normalize();
  const deg=180/Math.PI,latitude=deg*Math.asin(Math.max(-1,Math.min(1,ground.y)));
  if(!Number.isFinite(latitude)||Math.abs(latitude)>60+1e-7)return null;
  const snap=n=>String(Math.round(n*10)/10||0);
  return {mesh:hit.object,longitude:snap(deg*Math.atan2(-ground.z,ground.x)),latitude:snap(latitude)};
 }finally{raycaster.far=far;}
}
g.ScienceLiveEarthGrab=Object.freeze({plan,canPress,placeContact});
})(globalThis);
