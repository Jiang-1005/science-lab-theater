/* Native equinox apparatus. Fixed physical solar hemisphere shells and
 * terminator persist; only geographic coordinates rotate with the Earth. */
(function(g){'use strict';
const R=.617,C=1.619,TAU=Math.PI*2;
function build(T,display,{core,makeCanvas}={}){
 const root=display?.root??display,clockWheel=display?.clockWheel;
 const day=root?.getObjectByName('finished hemisphere facing fixed sunlight'),
 night=root?.getObjectByName('finished hemisphere away from fixed sunlight'),
 term=root?.getObjectByName('centered equinox terminator seam');
 if(!day||!night||!term||!core?.solve)return null;
 const frame=new T.Group(),spin=new T.Group(),marks=new T.Group();
 frame.name='native current Earth coordinates';spin.name='rotating Earth geographic grid';marks.name='sites at original solved world normals';
 frame.position.y=C;frame.add(spin,marks);root.add(frame);
 const oldGrid=root.children.filter(o=>/^embedded (?:day|night) latitude/.test(o.name));
 const retained=new Map([...oldGrid,day,night,term].map(o=>[o,{visible:o.visible,castShadow:o.castShadow,flag:o.userData.keepInstanceTransform}]));
 for(const o of retained.keys()){o.userData.keepInstanceTransform=true;if(oldGrid.includes(o))o.castShadow=false;}
 const anchor=new T.Object3D();anchor.name='Earth instrument physical approach center';anchor.position.y=C;root.add(anchor);
 const owned=new Set(),own=x=>(owned.add(x),x);
 const quiet=own(new T.MeshBasicMaterial({color:'#d2e1d7',opacity:.37,transparent:true,depthWrite:false}));
 const equator=own(new T.MeshBasicMaterial({color:'#dce9cd',opacity:.55,transparent:true,depthWrite:false}));
 const prime=own(new T.MeshBasicMaterial({color:'#ebe4bc',opacity:.66,transparent:true,depthWrite:false}));
 function curve(name,points,closed,radius,m){
  const path=new T.CatmullRomCurve3(points,closed);const o=new T.Mesh(own(new T.TubeGeometry(path,closed?72:48,radius,4,closed)),m);
  o.name=name;o.renderOrder=2;o.userData.keepInstanceTransform=true;spin.add(o);return o;
 }
 const radius=R-.00035;
 for(const latitude of [-60,-30,0,30,60]){
  const f=latitude*Math.PI/180,r=Math.cos(f)*radius;
  curve('rotating original parallel '+latitude,Array.from({length:72},(_,i)=>new T.Vector3(r*Math.cos(i*TAU/72),Math.sin(f)*radius,r*Math.sin(i*TAU/72))),true,latitude===0?.0027:.0017,latitude===0?equator:quiet);
 }
 for(const longitude of [0,30,60,90,120,150,180,-30,-60,-90,-120,-150]){
  const l=longitude*Math.PI/180;
  const o=curve('rotating original meridian '+longitude,Array.from({length:49},(_,i)=>{
   // Stop ink 0.6° before each pole to leave the actual bearing readable.
   const f=(i/48-.5)*(Math.PI-Math.PI/150);
   return new T.Vector3(radius*Math.cos(f)*Math.cos(l),radius*Math.sin(f),-radius*Math.cos(f)*Math.sin(l));
  }),false,longitude===0?.003:.00155,longitude===0?prime:quiet);
  o.userData.longitude=longitude;
 }
 const normalY=new T.Vector3(0,1,0), worldCenter=new T.Vector3(),rel=new T.Vector3(),normal=new T.Vector3(),
  radial=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3(),placeBasis=new T.Matrix4();
 const pinMaterials={
  a:[0xcd955c,0x855632],b:[0xb3a2c7,0x675978],both:[0xd6cdac,0x68583f]
 };
 const capRadius=.053;
 function pin(id){
  const p=new T.Group();p.name='original site marker '+id;marks.add(p);
  const circ=id!=='b',foot=.024,r=capRadius,top=.031,seat=Math.sqrt(R*R-foot*foot)-R-.0014;
  // A planted narrow foot marks the original site; the enlarged bevel is
  // above the shell and belongs to that same pin, not a foreground label.
  const shape=new T.LatheGeometry([[0,seat],[foot,seat],[foot,.010],[r*.83,.019],[r,.024],[r*.91,top],[0,top]].map(([u,y])=>new T.Vector2(u,y)),circ?36:4);
  const body=new T.Mesh(own(shape),own(new T.MeshBasicMaterial({color:pinMaterials[id][1]})));
  body.name='solid geographical pin '+id;body.userData.keepInstanceTransform=true;p.add(body);
  const cap=new T.Mesh(own(new T.CircleGeometry(r*.882,circ?36:4)),own(new T.MeshBasicMaterial({color:pinMaterials[id][0]})));
  cap.rotation.x=-Math.PI/2;cap.position.y=top+.0003;cap.userData.keepInstanceTransform=true;p.add(cap);
  const canvas=makeCanvas?.();
  if(canvas){
   canvas.width=canvas.height=96;const a=canvas.getContext('2d');
   if(a){
    a.clearRect(0,0,96,96);a.fillStyle='#273333';a.font=(id==='both'?'700 50px ':'700 76px ')+'system-ui,sans-serif';
    a.textAlign='center';a.textBaseline='middle';a.fillText(id==='both'?'AB':id.toUpperCase(),48,51);
    const map=own(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
    const ins=new T.Mesh(own(new T.PlaneGeometry(r*1.32,r*1.32)),own(new T.MeshBasicMaterial({map,alphaTest:.38,transparent:true,depthWrite:false})));
    ins.name='inscribed site '+id;ins.rotation.x=-Math.PI/2;ins.position.y=top+.0006;ins.userData.keepInstanceTransform=true;
    ins.renderOrder=4;p.add(ins);
   }
  }
  return p;
 }
 const pins={a:pin('a'),b:pin('b'),both:pin('both')};
 const labels=Object.fromEntries(Object.entries(pins).map(([id,pin])=>[id,pin.children.find(o=>o.name==='inscribed site '+id)]));
 let state=null,active=false;
 function reveal(on){
  for(const o of oldGrid)o.visible=on?false:retained.get(o).visible;
  frame.visible=on;active=on;
 }
 function update(value){
  const q=value?.solution??value;
  if(q?.ok!==true||!q.groups?.a||!q.groups?.b||!q.geometry||!Number.isFinite(q.geometry.rotationRad))return false;
  if(!active)reveal(true);
  if(state===q)return true;
  state=q;spin.rotation.y=q.geometry.rotationRad;
  if(clockWheel?.rotor&&Number.isFinite(q.referenceHour))clockWheel.rotor.rotation.z=(6-q.referenceHour)*TAU/24;
  const qv=id=>new T.Vector3().fromArray(q.groups[id].normal);
  const A=qv('a'),B=qv('b'),gap=A.distanceTo(B)*R;
  const slim=Math.min(1,gap/(2.1*capRadius));
  for(const [id,n] of [['a',A],['b',B],['both',A]]){
   const p=pins[id];p.position.copy(n).multiplyScalar(R);
   // The site marker is fixed to rotating ground, not free to twist about
   // its radial stem. The physical letter's local top is -Z (north).
   radial.copy(n).normalize();east.crossVectors(normalY,radial).normalize();south.crossVectors(east,radial);
   p.quaternion.setFromRotationMatrix(placeBasis.makeBasis(east,radial,south));
   p.scale.set(id==='both'?1:slim,1,id==='both'?1:slim);
   p.visible=q.samePoint===true?id==='both':id!=='both';
   p.userData={geographicNormal:n.toArray(),site:id,markerNotSolarSource:true};
  }
  return true;
 }
 // Optional per-camera call removes grazing raised caps when their actual
 // sphere surface anchor is on the far side (perspective-aware). No sprite
 // is ever moved to the near side; foreground physical geometry depth-tests.
 function updateVisibility(camera){
  if(!active||!camera||!state)return;
  frame.getWorldPosition(worldCenter);
  const up=frame.localToWorld(new T.Vector3(0,R,0)).distanceTo(worldCenter);
  camera.getWorldPosition(rel).sub(worldCenter);
  for(const [id,node] of Object.entries(pins)){
   const enable=state.samePoint===true?id==='both':id!=='both';
   normal.fromArray(node.userData.geographicNormal).transformDirection(frame.matrixWorld);
   node.visible=enable&&rel.dot(normal)>up+1e-5;
  }
 }
 // An explicit reading camera in the same pavilion and on the same sphere.
 // Center both actual locations where geometry allows; a hidden back location
 // in ordinary Walk never gets moved to the front or reproduced in a HUD.
 let reading=null,blockers=null;
 const finished=(mat)=>(Array.isArray(mat)?mat:[mat]).some(m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.opacity>0);
 const isShown=o=>{for(;o;o=o.parent)if(o.visible===false)return false;return true;};
 function fixedSolids(){
  if(blockers)return blockers;
  const all=new Set(root.children.filter(o=>o!==frame&&o!==day&&o!==night&&o.isMesh)),hall=root.parent?.parent;
  hall?.traverse(o=>{
   if(!o.isMesh||!finished(o.material)||o.isInstancedMesh)return;
   for(let p=o;p&&p!==hall;p=p.parent)if(p===root)return;
   all.add(o);
  });
  blockers=[];
  for(const o of all){
   if(o.isInstancedMesh)o.computeBoundingBox();else if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const box=(o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox)?.clone().applyMatrix4(o.matrixWorld);
   if(box&&box.distanceToPoint(worldCenter)<2.15){
    // An interval against the true torus slab can rule out the open
    // center before running the exact bronze/ceramic triangle test.
    const raw=o.geometry.type==='TorusGeometry'?o.geometry.parameters:null;
    const bound=raw?{inv:o.matrixWorld.clone().invert(),r:raw.radius,t:raw.tube}:null;
    blockers.push({o,box,bound});
   }
  }
  return blockers;
 }
 function readingView(value,{w,h,area,inside}={}){
  const q=value?.solution??value;
  if(!active||q!==state||!area||typeof inside!=='function'||![w,h,...area].every(Number.isFinite)||
     !(w>=320&&h>=380))return null;
  const [x0,x1,y0,y1]=area;if(!(x1-x0>=168&&y1-y0>=172))return null;
  const key=[w,h,...area,q.referenceHour,...q.groups.a.normal,...q.groups.b.normal].join('|');
  if(reading?.key===key)return reading.view;
  const keep=view=>{reading={key,view};return view;};
  const ids=q.samePoint?['both']:['a','b'];
  if(!ids.every(id=>labels[id]?.material?.map))return keep(null);
  frame.updateWorldMatrix(true,true);frame.getWorldPosition(worldCenter);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),can=new T.PerspectiveCamera(60,w/h,.055,120),
   nA=V().fromArray(q.groups.a.normal).transformDirection(frame.matrixWorld),
   nB=V().fromArray(q.groups.b.normal).transformDirection(frame.matrixWorld),bis=nA.clone().add(nB);
  if(bis.lengthSq()<1e-4||Math.abs(bis.normalize().y)>.25)return keep(null);
  const azimuth=Math.atan2(bis.x,bis.z),rocks=fixedSolids(),ray=new T.Raycaster(),boxHit=V();
  const samples=ids.map(id=>{
   const label=labels[id],pin=pins[id],p=label.geometry.parameters;
   return {pin,label,n:V().fromArray(pin.userData.geographicNormal).transformDirection(frame.matrixWorld),
    anchor:pin.getWorldPosition(V()),shape:[[-.25,-.34],[-.25,.34],[.25,-.34],[.25,.34]].map(([x,y])=>label.localToWorld(V(p.width*x,p.height*y,0))),
    rays:[[-.16,-.23],[.16,-.23],[-.16,.23],[.16,.23],[0,0]].map(([x,y])=>label.localToWorld(V(p.width*x,p.height*y,0)))};
  });
  const fixedScale=frame.localToWorld(V(0,R,0)).distanceTo(worldCenter)/R;
  const safeRadius=.654*fixedScale,shell=new T.Sphere(worldCenter,R*fixedScale),
   torusStart=V(),torusEnd=V();
  function mayMeetTorus(bound,target){
   const a=torusStart.copy(can.position).applyMatrix4(bound.inv),b=torusEnd.copy(target).applyMatrix4(bound.inv),
    dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=bound.t+1e-5;
   let lower=0,upper=1;
   if(Math.abs(dz)<1e-9){if(Math.abs(a.z)>t)return false;}
   else{
    const l=(-t-a.z)/dz,h=(t-a.z)/dz;
    lower=Math.max(0,Math.min(l,h));upper=Math.min(1,Math.max(l,h));
    if(upper<lower)return false;
   }
   const r=u=>Math.hypot(a.x+dx*u,a.y+dy*u),min=Math.max(lower,Math.min(upper,-(a.x*dx+a.y*dy)/(dx*dx+dy*dy||1)));
   return Math.max(r(lower),r(upper))>=bound.r-t&&r(min)<=bound.r+t;
  }
  const clear=(target,ob)=>{
   const d=target.clone().sub(can.position),len=d.length();ray.set(can.position,d.normalize());ray.near=can.near;ray.far=len+.00016;
   const hit=ray.intersectObject(ob,false)[0];if(!hit)return false;ray.far=hit.distance-.0001;
   // The exact faceted half-spheres lie within this analytic enclosure.
   // It is allowed to reject an uncertain grazing ray, never to certify
   // that a physical shell triangle is absent by dropping it outright.
   const coreHit=ray.ray.intersectSphere(shell,boxHit);
   if(coreHit&&coreHit.distanceToSquared(can.position)<ray.far*ray.far)return false;
   return !rocks.some(({o,box,bound})=>isShown(o)&&ray.ray.intersectBox(box,boxHit)&&
    boxHit.distanceToSquared(can.position)<hit.distance*hit.distance&&(!bound||mayMeetTorus(bound,target))&&ray.intersectObject(o,false).length);
  };
  // At a narrow reading area, a slightly farther real eye can reduce the
  // perspective squeeze of upright geographic letters. The last eye is
  // still within the existing 2.15m solid collection minus .075m clearance.
  for(const step of [0,.075,-.075,.15,-.15,.23,-.23])for(const depth of [1.46,1.55,1.66,1.76,1.86,1.98,2.05]){
   const a=azimuth+step;can.position.copy(worldCenter).add(V(Math.sin(a)*depth,.025,Math.cos(a)*depth));
   if(!inside(can.position)||rocks.some(({box})=>box.distanceToPoint(can.position)<.075))continue;
   const distance=can.position.distanceTo(worldCenter);
   const scale=(Math.min(x1-x0,y1-y0)-14)/2*Math.sqrt(distance*distance-safeRadius*safeRadius)/safeRadius;
   const fov=Math.atan(h*.5/scale)*360/Math.PI;if(!(fov>=28&&fov<=95))continue;
   can.fov=fov;can.up.set(0,1,0);can.lookAt(worldCenter);can.updateMatrixWorld(true);
   can.setViewOffset(w,h,(w-x0-x1)*.5,(h-y0-y1)*.5,w,h);
   const project=p=>{const c=p.clone().project(can);return [(c.x+1)*w*.5,(1-c.y)*h*.5,c.z];};
   const fit=([x,y,z])=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&Math.abs(z)<1;
   if(!samples.every(({label,n,anchor,shape,rays})=>{
    if(can.position.clone().sub(anchor).normalize().dot(n)<.31)return false;
    const corners=shape.map(project),ext=i=>Math.max(...corners.map(s=>s[i]))-Math.min(...corners.map(s=>s[i]));
    return corners.every(fit)&&ext(0)>=3.7&&ext(1)>=7.2&&rays.every(r=>clear(r,label));
   }))continue;
   // Inspect the original globe surfaces with exactly the same unchanged
   // equinox law; true fixed terminator/yoke mesh remains in depth testing.
   return keep(can);
  }
  return keep(null);
 }
 function deactivate(){reveal(false);reading=null;}
 function destroy(){deactivate();for(const [o,q] of retained){o.castShadow=q.castShadow;if(q.flag===undefined)delete o.userData.keepInstanceTransform;else o.userData.keepInstanceTransform=q.flag;}
  frame.removeFromParent();anchor.removeFromParent();for(const x of owned)x.dispose();}
 deactivate();
 return {root,frame,spin,pins,anchor,clockWheel,pickables:[day,night],update,updateVisibility,readingView,deactivate,destroy,
  getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),view:()=>({state,active,frame,spin,pins,day,night,term,oldGrid,R})};
}
g.ScienceLiveEarthStage=Object.freeze({build});
})(globalThis);
