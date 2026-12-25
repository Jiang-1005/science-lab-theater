'use strict';
(async()=>{
const $=id=>document.getElementById(id), P=window.FreePhysics,M=window.BenchMeasures,O=window.SandboxObservations,V=window.SandboxOrbitStage,B=M.BOUNCE,R=window.BenchRapier,T=window.THREE,stage=$('stage'),kind={rope:'限长绳',hinge:'铰链',spring:'弹簧'};
const undo=[];
let data=P.presets('chain'),selected=2,adding=null,sim=null,ticks=0,playing=false,history=[],previewMove=null,inputSession=0,inputHandle=null,sample=false,activePreset='chain',baseline=null,second=null,metric='v',runId=0,probe=null,autoPaused=false,dirty=true;
const warn=text=>{$('feedback').textContent=text};
const floorEditWarning='器材会穿进台面，未改。请调高 Y 值。';
const labLimits={p0:[-20,20],p1:[-20,20],p2:[-20,20],r0:[-360,360],r1:[-360,360],r2:[-360,360],v0:[-12,12],v1:[-12,12],v2:[-12,12],s0:[.08,12],s1:[.08,12],s2:[.08,12],mass:[.05,200],mu:[0,1.5],e:[0,1],g:[0,24]};
const numberText=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const editableValue=(input,limits)=>{const raw=String(input).trim(),n=Number(raw);return limits&&numberText.test(raw)&&Number.isFinite(n)&&n>=limits[0]&&n<=limits[1]?n:null;};
try{await R.init()}catch(e){$('status').textContent='引擎未载入';warn('请完整解压后用 Chrome 或 Edge 打开。');return}
let g;
try{g=new T.WebGLRenderer({canvas:stage,antialias:true,preserveDrawingBuffer:true})}catch(e){$('status').textContent='WebGL 不可用';warn('这版需要支持 WebGL 的浏览器。');return}
$('status').textContent='● 真实刚体求解';
g.setPixelRatio(Math.min(devicePixelRatio,1.6));g.setClearColor(0xe7f2f2);g.outputColorSpace=T.SRGBColorSpace;g.toneMapping=T.ACESFilmicToneMapping;g.toneMappingExposure=1.35;
const s=new T.Scene();s.fog=new T.Fog(0xe7f2f2,28,95);
s.add(new T.HemisphereLight(0xd2eef8,0x526672,2.3));
const key=new T.DirectionalLight(0xffead2,2.8);key.position.set(-5,12,8);s.add(key);
const fill=new T.DirectionalLight(0x91dcff,1.0);fill.position.set(8,6,-7);s.add(fill);
const cam=new T.PerspectiveCamera(44,1,.05,160);
const ground=V.floorMesh(T);s.add(ground);
const grid=new T.GridHelper(44,44,0x6d9c94,0x9db7b2);grid.position.y=.005;s.add(grid);
const initial=new T.Group(),joints=new T.Group(),gateGuide=new T.Group();s.add(initial,joints,gateGuide);
const amber=new T.LineDashedMaterial({color:0xf7cf7a,dashSize:.19,gapSize:.11,transparent:true,opacity:.82});
const gateLine=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-2.3,B.gate,.9),new T.Vector3(2.3,B.gate,.9)]),amber);gateLine.computeLineDistances();gateGuide.add(gateLine);
const rulerParts=[];for(let y=.25;y<=4.1;y+=.25){const x=-2.27,d=y%1===0?.27:.14;rulerParts.push(new T.Vector3(x,y,.9),new T.Vector3(x+d,y,.9))}
rulerParts.push(new T.Vector3(-2.27,.25,.9),new T.Vector3(-2.27,4.1,.9));
gateGuide.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(rulerParts),new T.LineBasicMaterial({color:0xdec99e,transparent:true,opacity:.7})));const ghost=new T.LineSegments(new T.WireframeGeometry(new T.SphereGeometry(.33,13,10)),new T.LineBasicMaterial({color:0xffbf80,transparent:true,opacity:.52,depthWrite:false}));
ghost.visible=false;gateGuide.add(ghost);gateGuide.visible=false;const objs=new Map(), links=[];
const view=V.create(stage,cam,{Three:T,Orbit:window.BuoyancyOrbit});if(!view)throw Error('相机控制未完整加载。');
const bgShadow=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),z=x.createRadialGradient(32,32,3,32,32,31);z.addColorStop(0,'#05141be0');z.addColorStop(1,'#05141b00');x.fillStyle=z;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
function updateCamera(state=view.snapshot()){
 const angle=n=>((Math.round(n)%360)+360)%360, a=angle(state.azimuth),p=angle(state.elevation);
 const unavailable=!state.placement.ok;
 $('camera-status').textContent=a+'° · 竖转 '+p+'°'+(unavailable?' · 此角度只观察；切至俯视摆件。':' · 拖动背景旋转。');
 dirty=true;
}
let lastFit='';
function fit(){
 const r=stage.getBoundingClientRect(),key=r.width+'x'+r.height;if(!r.width||!r.height||key===lastFit)return;
 lastFit=key;g.setSize(r.width,r.height,false);view.resize();updateCamera();
}
new ResizeObserver(fit).observe(stage);fit();
function overviewClipsSolids(){
 // Test actual rendered solids, not distant corners of an AABB, before
 // replacing an otherwise useful desktop composition.
 const clip=new T.Frustum().setFromProjectionMatrix(
   new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const point=new T.Vector3();
 for(const {root} of objs.values()){
  let clipped=false;root.updateWorldMatrix(true,true);
  root.traverse(o=>{
   const vertices=o.visible&&o.isMesh&&o.geometry.attributes.position;
   if(clipped||!vertices)return;
   for(let i=0;i<vertices.count;i++){
    if(!clip.containsPoint(point.fromBufferAttribute(vertices,i).applyMatrix4(o.matrixWorld))){clipped=true;break;}
   }
  });
  if(clipped)return true;
 }
 return false;
}
function homeView(){
 if(bounceActive())updateCamera(view.fixed('overview',{azimuth:17.76,elevation:14.90,radius:8.4,target:[0,1.58,0]}));
 else if(activePreset==='spring'){
  // A stable framing of the stock support and mass; camera NEVER follows edits.
  updateCamera(view.fixed('overview',{azimuth:24.06,elevation:18,radius:7.6,target:[0,3.36,0]}));
 }else {
  updateCamera(view.fixed('overview',{azimuth:24.06,elevation:24.06,radius:activePreset==='chain'?14:activePreset==='empty'?15:13,target:[activePreset==='chain'?-.7:0,1,0]}));
  const r=stage.getBoundingClientRect();
  if(objs.size&&r.width>0&&r.height>0&&((r.width/r.height)<1.22||overviewClipsSolids())){
   const bounds=new T.Box3();
   for(const x of objs.values())bounds.expandByObject(x.root,true);
   if(!bounds.isEmpty())updateCamera(view.frame(bounds,1.13));
  }
 }
}
function cancelInput(){inputSession++;inputHandle?.cancel?.();previewMove=null;}
function disposeGroup(group){while(group.children.length){const item=group.children[0];group.remove(item);item.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()})}}
function seatedSpringOrder(l){
 if(l.type!=='spring'||![...l.anchorA,...l.anchorB].every(x=>x===0))return 0;
 const a=get(l.a),b=get(l.b),peg=a?.type==='peg'?a:b?.type==='peg'?b:null,
   load=peg===a?b:a,oneAssembly=data.nodes.length===2&&data.links.length===1;
 if(!peg)return 0;
 const order=peg===a?1:-1;
 if(load?.type==='block')return activePreset==='spring'||oneAssembly?order:0;
 // The ordinary empty-stage exercise can hang a ball on a spring too.
 // Only model its real seats for this single centred assembly, not a
 // multi-body diagram that could wind a visible spring through a neighbor.
 return oneAssembly&&peg.fixed&&load?.type==='ball'&&!load.fixed?order:0;
}
function springHardware(){
 const model=new T.Group();model.name='sandbox-volumetric-spring';joints.add(model);
 const rings=97,sides=8,xyz=new Float32Array(rings*sides*3),faces=[];
 for(let i=0;i<rings-1;i++)for(let k=0;k<sides;k++){
  const a=i*sides+k,b=i*sides+(k+1)%sides,c=b+sides,d=a+sides;
  faces.push(a,b,d,b,c,d);
 }
 const geometry=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(xyz,3)).setIndex(faces);
 const wire=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xc9d9de,metalness:.46,roughness:.29,side:T.DoubleSide}));
 wire.name='sandbox-spring-steel';wire.frustumCulled=false;model.add(wire);
 const ferrules=[0,1].map(i=>{
  const geo=new T.LatheGeometry([[0,0],[.8,0],[1,.12],[1,.33],[.72,.44],[.72,.88],[.46,1],[0,1]].map(([r,y])=>new T.Vector2(r,y)),16);
  const piece=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xc4955f,metalness:.52,roughness:.35}));
  piece.name='sandbox-spring-swaged-end-'+i;model.add(piece);return piece;
 });
 return {model,wire,ferrules,rings,sides,ray:new T.Raycaster()};
}
function fitSpring(h,a,b,side,left,right){
 const distance=a.distanceTo(b);
 h.model.visible=false;if(distance<1e-6)return;
 const axis=b.clone().sub(a).divideScalar(distance);
 // Cast from beyond each attachment towards the actual transformed solid;
 // the solid entry must lie between the two solver anchors to be a real seat.
 function surface(other,mesh,dir){
  h.ray.set(other,dir);h.ray.far=distance+1e-6;
  const direct=h.ray.intersectObject(mesh,false)[0];
  if(direct)return direct.point;
  // A centre ray through the pole of a faceted sphere can hit a shared
  // vertex. A slight off-axis test locates the same surface branch.
  const off=side.clone().multiplyScalar(.0015).addScaledVector(new T.Vector3().crossVectors(dir,side),.0011);
  h.ray.set(other.clone().add(off),dir);
  return h.ray.intersectObject(mesh,false)[0]?.point.sub(off)??null;
 }
 const first=surface(b,left,axis.clone().negate()),last=surface(a,right,axis);
 if(!first||!last)return;
 const free=last.clone().sub(first).dot(axis);
 if(free<.025)return; // body overlap has no exposed space for a spring
 const u=side,v=new T.Vector3().crossVectors(axis,u),seat=Math.min(.092,free*.17);
 const outer=Math.min(.072,free*.29),inner=Math.min(.016,free/35),span=free-2*seat;
 const radius=Math.min(.115,free*.32),pitch=span/6;
 const wireRadius=Math.min(inner,pitch*.30),values=h.wire.geometry.attributes.position,vertex=new T.Vector3();
 for(let i=0;i<h.rings;i++){
  const f=i/(h.rings-1),theta=f*12*Math.PI,taper=Math.min(1,f*9,(1-f)*9);
  const x=Math.cos(theta)*taper,y=Math.sin(theta)*taper;
  // The cross-section basis follows the true local tangent. All stock
  // geometry is held in one preallocated indexed buffer.
  const previous=Math.max(0,f-.0005),next=Math.min(1,f+.0005);
  const weight=t=>Math.min(1,t*9,(1-t)*9);
  const tangent=axis.clone().multiplyScalar(span*(next-previous))
    .addScaledVector(u,radius*(Math.cos(next*12*Math.PI)*weight(next)-Math.cos(previous*12*Math.PI)*weight(previous)))
    .addScaledVector(v,radius*(Math.sin(next*12*Math.PI)*weight(next)-Math.sin(previous*12*Math.PI)*weight(previous))).normalize();
  const normal=new T.Vector3().crossVectors(tangent,u).normalize();
  const bitangent=new T.Vector3().crossVectors(tangent,normal);
  const centre=first.clone().addScaledVector(axis,seat+span*f).addScaledVector(u,radius*x).addScaledVector(v,radius*y);
  // Slip the straight tips slightly into the metal crimps, not into insulation.
  if(i===0||i===h.rings-1)centre.addScaledVector(axis,(i===0?-1:1)*wireRadius*.65);
  for(let k=0;k<h.sides;k++){
   const t=k*Math.PI*2/h.sides,r=vertex.copy(centre).addScaledVector(normal,wireRadius*Math.cos(t))
     .addScaledVector(bitangent,wireRadius*Math.sin(t));
   values.setXYZ(i*h.sides+k,r.x,r.y,r.z);
  }
 }
 for(let i=0;i<2;i++){
  const p=h.ferrules[i],dir=i?axis.clone().negate():axis;
  const bite=Math.min(.005,free*.06);
  p.position.copy(i?last:first).addScaledVector(dir,-bite);
  p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
  p.scale.set(outer,seat+bite+wireRadius,outer);
 }
 h.wire.geometry.computeVertexNormals();
 values.needsUpdate=true;
 h.model.visible=true;
}
function stockRope(l){
 if(l.type!=='rope'||![...l.anchorA,...l.anchorB].every(x=>x===0))return false;
 const a=get(l.a),b=get(l.b),peg=a?.type==='peg'?a:b?.type==='peg'?b:null,
   load=peg===a?b:a;
 if(!peg)return false;
 if(load?.type==='block')return true;
 if(load?.type!=='ball')return false;
 if(activePreset==='pendulum'&&l.a===1&&l.b===2&&peg===a)return true;
 // The same centred, independent hanging pair can be built on this page
 // or reopened from V1. Admit the physical endpoints, not their origin.
 return peg.fixed&&!load.fixed&&
   !data.links.some(other=>other!==l&&[other.a,other.b].some(id=>id===peg.id||id===load.id));
}
function ropeHardware(){
 const model=new T.Group();model.name='sandbox-rope-model';joints.add(model);
 const steps=28,sides=8,vertices=new Float32Array((steps+1)*sides*3),tri=[];
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;tri.push(a,b,d,b,c,d);
 }
 const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage)).setIndex(tri);
 const wire=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x376865,roughness:.72,side:T.DoubleSide}));
 wire.name='sandbox-rope-cord';wire.frustumCulled=false;model.add(wire);
 const ferrules=[0,1].map(i=>{
  const piece=new T.Mesh(new T.CylinderGeometry(.036,.041,.064,12),new T.MeshStandardMaterial({color:0xb39a65,metalness:.46,roughness:.38}));
  piece.name='sandbox-rope-seat-'+i;model.add(piece);return piece;
 });
 return {model,wire,ferrules,steps,sides,ray:new T.Raycaster(),p:new T.Vector3(),prev:new T.Vector3(),
  pair:new T.Box3(),bounds:[],up:new T.Vector3(0,1,0),floor:V.FLOOR.top,
  boxFromWorld:new T.Matrix4(),boxA:new T.Vector3(),boxB:new T.Vector3(),boxDown:new T.Vector3()};
}
function fitRope(h,l,a,b,left,right){
 if(get(l.b)?.type==='peg'){[a,b]=[b,a];[left,right]=[right,left];}
 h.model.visible=false;
 const distance=a.distanceTo(b);if(distance<1e-6)return;
 const axis=b.clone().sub(a).divideScalar(distance);
 const out=new T.Vector3(0,0,1).addScaledVector(axis,-axis.z);
 if(out.lengthSq()<1e-8)out.set(1,0,0).addScaledVector(axis,-axis.x);
 out.normalize();
 function surface(other,mesh,dir){
  h.ray.set(other,dir);h.ray.far=distance+1e-6;
  const direct=h.ray.intersectObject(mesh,false)[0];if(direct)return direct;
  const off=out.clone().multiplyScalar(.0015);
  h.ray.set(other.clone().add(off),dir);
  const alternate=h.ray.intersectObject(mesh,false)[0];
  if(alternate)alternate.point.sub(off);
  return alternate;
 }
 const first=surface(b,left,axis.clone().negate())?.point,lastHit=surface(a,right,axis),last=lastHit?.point;
 if(!first||!last)return;
 const span=last.clone().sub(first).dot(axis);if(span<.09)return;
 const radius=Math.min(.019,span*.10),seat=Math.min(.052,span*.20);
 const attachedBox=right.geometry.type==='BoxGeometry'&&right.geometry;
 // The wood end has a real mounting face. A ferrule continued along a
 // nearly grazing chord would still bury the cord in the rotated load.
 const loadSeat=attachedBox&&lastHit.face?
  lastHit.face.normal.clone().transformDirection(right.matrixWorld):axis.clone().negate();
 const start=first.clone().addScaledVector(axis,seat),end=last.clone().addScaledVector(loadSeat,seat),
  chord=end.clone().sub(start), free=chord.length();
 if(free<.035)return;
 // Aim down when room permits; a small lateral bend at a vertical pole
 // keeps slack from turning into a self-overlapping, taut vertical line.
 const down=new T.Vector3(0,-1,0).addScaledVector(axis,axis.y);
 if(down.lengthSq()<.36)down.addScaledVector(out,.36-down.lengthSq());
 down.normalize();
 const room=h.bounds;let count=0;
 for(const [id,item] of objs)if(id!==l.a&&id!==l.b){
  const box=room[count]||new T.Box3();room[count++]=box.setFromObject(item.root,true);
 }
 room.length=count;
 // A wooden load is itself an obstacle beyond its small metal seat.
 // Compare each whole rope segment in the actual rotated body's local
 // space, where its solid box (not its larger world AABB) is exact.
 if(attachedBox&&!attachedBox.boundingBox)attachedBox.computeBoundingBox();
 const loadBounds=attachedBox?.boundingBox;
 if(loadBounds){
  h.boxFromWorld.copy(right.matrixWorld).invert();
  h.boxDown.copy(down).transformDirection(h.boxFromWorld);
 }
 const padding=radius+.002,target=free+Math.max(0,l.length-distance);
 const point=(out,t,sag)=>out.copy(start).addScaledVector(chord,t).addScaledVector(down,4*t*(1-t)*sag);
 function arc(sag,clear=false){
  let length=0;h.prev.copy(start);
  for(let i=1;i<=h.steps;i++){
   point(h.p,i/h.steps,sag);length+=h.prev.distanceTo(h.p);
   if(clear){
    h.pair.min.copy(h.prev).min(h.p).addScalar(-padding);
    h.pair.max.copy(h.prev).max(h.p).addScalar(padding);
    if(h.pair.min.y<h.floor||room.some(b=>b.intersectsBox(h.pair)))return -1;
    if(loadBounds){
     h.boxA.copy(h.prev).applyMatrix4(h.boxFromWorld);
     h.boxB.copy(h.p).applyMatrix4(h.boxFromWorld);
     h.pair.min.copy(h.boxA).min(h.boxB).addScalar(-padding);
     h.pair.max.copy(h.boxA).max(h.boxB).addScalar(padding);
     if(loadBounds.intersectsBox(h.pair))return -1;
    }
   }
   h.prev.copy(h.p);
  }
  return length;
 }
 let sag=0,nominalSag=0,clearanceLimited=false;
 if(target-free>1e-4){
  let low=0,high=Math.min(8,target);
  for(let k=0;k<15;k++){const q=(low+high)*.5;if(arc(q)<target)low=q;else high=q;}
  nominalSag=(low+high)*.5;
  // Segment endpoints are affine in the sag parameter. With the original
  // cord AABB clearance, every solid contributes an exact interval of
  // blocked sag, rather than an all-or-nothing halving of the sag value.
  // This is only a display envelope, not Rapier rope-body contact.
  const blocked=[];
  const entry=(p,v,b)=>v>1e-13?(b-p)/v:p>=b?-Infinity:Infinity;
  const exit=(p,v,b)=>v>1e-13?(b-p)/v:p<=b?Infinity:-Infinity;
  const add=(enter,leave)=>{
   const lo=Math.max(0,enter),hi=Math.min(nominalSag,leave);
   if(lo<=hi)blocked.push([lo,hi]);
  };
  function blockBox(item,A,B,bend,sa,sb){
   let lo=-Infinity,hi=Infinity;
   for(let k=0;k<3&&lo<=hi;k++){
    const slope=bend.getComponent(k),sign=slope<0?-1:1,a=Math.abs(slope);
    const lower=(sign>0?item.min.getComponent(k):-item.max.getComponent(k))-padding;
    const upper=(sign>0?item.max.getComponent(k):-item.min.getComponent(k))+padding;
    const u=sign*A.getComponent(k),v=sign*B.getComponent(k);
    lo=Math.max(lo,Math.min(entry(u,sa*a,lower),entry(v,sb*a,lower)));
    hi=Math.min(hi,Math.max(exit(u,sa*a,upper),exit(v,sb*a,upper)));
   }
   add(lo,hi);
  }
  h.prev.copy(start);
  for(let i=1;i<=h.steps;i++){
   const ta=(i-1)/h.steps,tb=i/h.steps,sa=4*ta*(1-ta),sb=4*tb*(1-tb);
   h.p.copy(start).addScaledVector(chord,tb);
   const bound=h.floor+padding;
   if(down.y<0){
    const falls=(y,s)=>s>1e-13?(y-bound)/s:y<bound?-Infinity:Infinity;
    add(falls(h.prev.y,-down.y*sa),Infinity);
    add(falls(h.p.y,-down.y*sb),Infinity);
   }else if(Math.min(h.prev.y,h.p.y)<bound)add(0,Infinity);
   for(const item of room)blockBox(item,h.prev,h.p,down,sa,sb);
   if(loadBounds){
    h.boxA.copy(h.prev).applyMatrix4(h.boxFromWorld);
    h.boxB.copy(h.p).applyMatrix4(h.boxFromWorld);
    blockBox(loadBounds,h.boxA,h.boxB,h.boxDown,sa,sb);
   }
   h.prev.copy(h.p);
  }
  const clear=1e-5;
  blocked.sort((a,b)=>a[0]-b[0]);
  if(!blocked.length)sag=nominalSag;
  else if(blocked[0][0]>0){
   // Keep the connected arc from straight to the first stop even if a
   // distant non-contact lobe would be possible on the far side of a part.
   sag=Math.max(0,blocked[0][0]-clear);
  }else{
   // The straight chord is already obstructed. Retain a safe shaped
   // preview when one exists, without placing anything through that solid.
   let at=nominalSag;
   for(const [enter,leave] of blocked.slice().reverse())if(at>=enter&&at<=leave)at=enter-clear;
   if(at<0)return;
   sag=at;
  }
  clearanceLimited=sag<nominalSag-1e-6;
  if(sag<=.009||arc(sag,true)<0)return; // do not draw unsupportable slack as a straight, taut cable
 }else if(arc(0,true)<0)return;
 const attr=h.wire.geometry.attributes.position,p=new T.Vector3(),tangent=new T.Vector3(),bitangent=new T.Vector3(),normal=new T.Vector3();
 for(let i=0;i<=h.steps;i++){
  const t=i/h.steps;point(p,t,sag);
  tangent.copy(chord).addScaledVector(down,4*sag*(1-2*t)).normalize();
  bitangent.crossVectors(tangent,out);
  if(bitangent.lengthSq()<1e-8)bitangent.crossVectors(tangent,h.up);
  bitangent.normalize();normal.crossVectors(bitangent,tangent);
  for(let j=0;j<h.sides;j++){
   const theta=j*Math.PI*2/h.sides,n=radius*Math.cos(theta),v=radius*Math.sin(theta);
   attr.setXYZ(i*h.sides+j,p.x+n*normal.x+v*bitangent.x,p.y+n*normal.y+v*bitangent.y,p.z+n*normal.z+v*bitangent.z);
  }
 }
 for(const [i,p] of h.ferrules.entries()){
  const startSeat=i===0?first:last,targetSeat=i===0?start:end,dir=i===0?axis:loadSeat;
  p.position.copy(startSeat).lerp(targetSeat,.5).addScaledVector(dir,-.001);
  p.quaternion.setFromUnitVectors(h.up,dir);p.scale.set(Math.min(1,seat/.038),(seat+.008)/.064,Math.min(1,seat/.038));
 }
 h.wire.geometry.computeVertexNormals();attr.needsUpdate=true;h.model.visible=true;
 h.model.userData={anchorDistance:distance,limitLength:l.length,slack:target>free+.0001,displaySag:sag,
  visualOnly:true,clearanceLimited,visibleArcM:arc(sag),idealDisplayArcM:target};
}
let shownHingeWorld=null,liveHingeFrames=null;
function hingeFrames({hingeJoints}){
 const frames=new Map();
 const vector=v=>new T.Vector3(v.x,v.y,v.z),axis=q=>new T.Vector3(1,0,0)
  .applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w)).normalize();
 for(const [link,j] of hingeJoints){
  if(j.type()!==R.JointType.Revolute)continue;
  frames.set(link,{a:vector(j.anchor1()),b:vector(j.anchor2()),axisA:axis(j.frameX1()),axisB:axis(j.frameX2())});
 }
 return frames;
}
function previewHingeFrames(){
 // Use the real authored joint builder, even in edit mode. The detached
 // world is read once and never stepped or used by the experiment.
 const hinges=data.links.filter(l=>{
  if(l.type!=='hinge')return false;
  const a=get(l.a),b=get(l.b);
  return !(a.fixed&&b.fixed)&&P.TYPES[a.type].shape==='box'&&P.TYPES[b.type].shape==='box';
 });
 if(!hinges.length)return null;
 const ids=new Set(hinges.flatMap(l=>[l.a,l.b]));
 let draft;
 try{
  draft=P.build(R,{g:data.g,nodes:data.nodes.filter(n=>ids.has(n.id)),links:hinges});
  return hingeFrames(draft);
 }catch(_){return null;}
 finally{draft?.w.free();}
}
const hingeCollarRadius=.085;
function hingeHardware(){
 const model=new T.Group();model.name='sandbox-hinge-axis';model.visible=false;joints.add(model);
 model.userData={visualOnly:true,frameSource:'Rapier revolute'};
 const shaft=new T.Mesh(new T.CylinderGeometry(.043,.043,1,20),
  new T.MeshStandardMaterial({color:0xb5c2c1,metalness:.52,roughness:.33}));
 shaft.name='sandbox-hinge-pin';model.add(shaft);
 const collars=[-1,1].map((sign,i)=>{
  const profile=[[.042,-.024],[.073,-.024],[hingeCollarRadius,-.014],[hingeCollarRadius,.004],[.073,.017],
   [.062,.017],[.062,.027],[.059,.033],[.042,.033],[.042,-.024]];
  const part=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),30),
   new T.MeshStandardMaterial({color:0x988658,metalness:.42,roughness:.37}));
  part.name='sandbox-hinge-collar-'+(i===0?'near':'far');if(sign<0)part.rotation.x=Math.PI;
  model.add(part);return part;
 });
 const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),other=new T.Vector3(),
  centre=new T.Vector3(),bearing=new T.Vector3(),cross=new T.Vector3(),aim=new T.Vector3(),from=new T.Vector3(),reverse=new T.Vector3();
 return {model,shaft,collars,ray,up,axis,other,centre,bearing,cross,aim,from,reverse};
}
function seatHinge(h,left,right,frame){
 h.model.visible=false;
 if(!frame||left.geometry.type!=='BoxGeometry'||right.geometry.type!=='BoxGeometry')return false;
 const a=left.localToWorld(frame.a.clone()),b=right.localToWorld(frame.b.clone());
 if(a.distanceToSquared(b)> .010**2)return false;
 h.axis.copy(frame.axisA).applyQuaternion(left.quaternion).normalize();
 h.other.copy(frame.axisB).applyQuaternion(right.quaternion).normalize();
 if(h.axis.dot(h.other)<.9996)return false;
 h.centre.copy(a).lerp(b,.5);h.reverse.copy(h.axis).negate();
 // Seat only on real facing plates of both supporting solids. Virtual
 // suspensions, different-height faces and ill-aligned anchors keep the
 // prior sketch. No mesh is added to the solver or to body picking.
 let low=Infinity,high=-Infinity,loMax=-Infinity,hiMin=Infinity;
 for(const body of [left,right]){
  h.bearing.copy(body.position).sub(h.centre).addScaledVector(h.axis,-h.bearing.dot(h.axis));
  if(h.bearing.lengthSq()<.05**2)return false;
  h.bearing.normalize();h.cross.crossVectors(h.axis,h.bearing);
  const {width,height,depth}=body.geometry.parameters,reach=Math.hypot(width,height,depth)*.5+.10;
  for(const slip of [-.018,.018]){
   h.aim.copy(h.centre).addScaledVector(h.bearing,.055).addScaledVector(h.cross,slip);
   const span=body.position.distanceTo(h.aim)+reach;
   h.ray.set(h.from.copy(h.aim).addScaledVector(h.axis,span),h.reverse);
   const far=h.ray.intersectObject(body,false)[0];
   h.ray.set(h.from.copy(h.aim).addScaledVector(h.axis,-span),h.axis);
   const near=h.ray.intersectObject(body,false)[0];
   if(!far||!near)return false;
   const hi=far.point.sub(h.centre).dot(h.axis),lo=near.point.sub(h.centre).dot(h.axis);
   low=Math.min(low,lo);high=Math.max(high,hi);loMax=Math.max(loMax,lo);hiMin=Math.min(hiMin,hi);
  }
 }
 if(high-hiMin>.016||loMax-low>.016||low>=0||high<=0)return false;
 const vertical=h.axis.y,underside=h.centre.y+Math.min(low*vertical,high*vertical)
  -.043*Math.abs(vertical)-hingeCollarRadius*Math.sqrt(Math.max(0,1-vertical*vertical));
 if(underside<.001)return false;
 h.model.position.copy(h.centre);h.model.quaternion.setFromUnitVectors(h.up,h.axis);
 h.shaft.position.y=(low+high)*.5;h.shaft.scale.y=high-low+.086;
 h.collars[0].position.y=low;h.collars[1].position.y=high;
 h.model.visible=true;return true;
}
let ballMark=null;
function rollingMark(){
 if(ballMark)return ballMark;
 // Paint the same solid sphere, once, in its own UV frame. The slanted
 // band and off-axis patches make true rolling distinguishable from
 // translation; their motion is only the existing rigid-body rotation.
 const w=128,h=64,pixels=new Uint8Array(w*h*4),
  smooth=(value,min,max)=>{const t=Math.max(0,Math.min(1,(value-min)/(max-min)));return t*t*(3-2*t);};
 for(let j=0,k=0;j<h;j++){
  const theta=Math.PI*(1-(j+.5)/h),y=Math.cos(theta),r=Math.sin(theta);
  for(let i=0;i<w;i++,k+=4){
   const phi=2*Math.PI*(i+.5)/w,x=-r*Math.cos(phi),z=r*Math.sin(phi);
   const stripe=1-smooth(Math.abs(.39*x+.825*y+.41*z),.082,.112),
    major=smooth(.61*x+.20*y+.766*z,.924,.954),
    minor=smooth(-.47*x+.74*y-.48*z,.945,.971);
   const value=Math.round(255-119*Math.max(.83*stripe,major,.82*minor));
   pixels[k]=pixels[k+1]=pixels[k+2]=value;pixels[k+3]=255;
  }
 }
 ballMark=new T.DataTexture(pixels,w,h,T.RGBAFormat);
 ballMark.name='sandbox-ball-rolling-mark';
 ballMark.colorSpace=T.SRGBColorSpace;ballMark.wrapS=T.RepeatWrapping;
 ballMark.magFilter=T.LinearFilter;ballMark.minFilter=T.LinearMipmapLinearFilter;
 ballMark.generateMipmaps=true;ballMark.needsUpdate=true;
 return ballMark;
}
function rebuild(){
 disposeGroup(initial);disposeGroup(joints);objs.clear();links.length=0;
 const editHinges=previewHingeFrames();
 for(const n of data.nodes){
  const def=P.TYPES[n.type],color=n.tone===1?0xe79e74:def.c;
  const [x,y,z]=n.s,geometry=def.shape==='ball'?new T.SphereGeometry(x/2,22,16):def.shape==='cylinder'?new T.CylinderGeometry(x/2,x/2,y,24):new T.BoxGeometry(x,y,z);
  const root=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:def.shape==='ball'?.27:.48,metalness:n.fixed?.14:.10,
   map:n.type==='ball'?rollingMark():null}));root.userData.id=n.id;initial.add(root);
  const edge=new T.LineSegments(new T.EdgesGeometry(geometry,28),new T.LineBasicMaterial({color:0xe0fff2,transparent:true,opacity:.42}));if(def.shape==='box')root.add(edge);else{edge.geometry.dispose();edge.material.dispose()}
  const ring=new T.Mesh(new T.RingGeometry(Math.max(x,z)*.57,Math.max(x,z)*.59,36),new T.MeshBasicMaterial({color:0x8dffdf,side:T.DoubleSide,transparent:true,opacity:.90,depthWrite:false}));ring.rotation.x=-Math.PI/2;initial.add(ring);
  const shadow=new T.Mesh(new T.PlaneGeometry(x*1.45,z*1.58),new T.MeshBasicMaterial({map:bgShadow,transparent:true,depthWrite:false,opacity:.55}));shadow.rotation.x=-Math.PI/2;initial.add(shadow);
  if(n.type==='ramp'||n.type==='plate'){
   const stripe=new T.Mesh(new T.PlaneGeometry(x*.9,.026),new T.MeshBasicMaterial({color:0xffe0a6,transparent:true,opacity:.72}));
   stripe.rotation.x=-Math.PI/2;stripe.position.y=y/2+.001;root.add(stripe)
  }
  objs.set(n.id,{root,shadow,ring});
 }
 for(const l of data.links){
  const line=new T.Line(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(19*3),3)),new T.LineBasicMaterial({color:l.type==='spring'?0xf5cf89:0x98efdc}));line.frustumCulled=false;joints.add(line);
  const springOrder=seatedSpringOrder(l),hardware=springOrder?springHardware():null,rope=stockRope(l)?ropeHardware():null;
  const editFrame=editHinges?.get(l),hinge=editFrame?hingeHardware():null;
  line.visible=!hardware&&!rope;links.push({l,line,hardware,springOrder,rope,hinge,editFrame})
 }
 updateTransforms();
}
const springReadouts=new Map();
function updateTransforms(){
 dirty=true;gateGuide.visible=bounceActive();
 ghost.visible=!!(gateGuide.visible&&sim&&selected===B.ball&&baseline?.id===B.ball&&baseline.run!==runId&&baseline.probe?.done&&baseline.probe?.rising);
 if(ghost.visible){const a=baseline.probe;ghost.position.set(a.peakX,a.max,a.peakZ);ghost.scale.setScalar(baseline.meta.diameter/.66)}
 for(const n of data.nodes){const {root,ring,shadow}=objs.get(n.id), b=sim?.all.get(n.id),p=b?.translation()||(previewMove?.id===n.id&&previewMove.destination?P.V(previewMove.destination.x,n.p[1],previewMove.destination.z):P.V(...n.p)),q=b?.rotation()||P.quat(n.r);
  root.position.set(p.x,p.y,p.z);root.quaternion.set(q.x,q.y,q.z,q.w);root.updateMatrixWorld();
  ring.position.set(p.x,.024,p.z);ring.visible=selected===n.id;shadow.position.set(p.x,.014,p.z);shadow.material.opacity=Math.max(.12,.65-p.y*.11)
 }
 if(shownHingeWorld!==sim){
  shownHingeWorld=sim;liveHingeFrames=sim?hingeFrames(sim):null;
 }
 for(const [link,readout] of springReadouts)updateSpringReadout(link,readout);
 for(const link of links){
  const {l,line}=link;
  const a=objs.get(l.a).root.localToWorld(new T.Vector3(...l.anchorA)),b=objs.get(l.b).root.localToWorld(new T.Vector3(...l.anchorB)),d=b.clone().sub(a),side=new T.Vector3(0,0,1).cross(d),p=line.geometry.attributes.position;
  // The original zigzag plane has no radial axis along ±Z. Keep an
  // orthogonal visual offset there without moving either solver anchor.
  if(l.type==='spring'&&side.lengthSq()===0)side.set(0,1,0).cross(d);
  if(l.type==='spring'&&d.lengthSq()>0){
   // Carry the visual winding across the Z pole instead of mirroring
   // every tooth when the moving attachment passes the fixed one in Y.
   // This frame belongs to this rendered link only, never to the solver.
   const axis=d.clone().normalize();
   if(sim&&link.axis){
    side.copy(link.radial).applyQuaternion(new T.Quaternion().setFromUnitVectors(link.axis,axis));
    side.addScaledVector(axis,-side.dot(axis));
   }
   link.axis=axis;link.radial=side;
  }
  side.normalize();
  // Keep the crimp seats and winding in peg-to-block geometric order,
  // independent of which endpoint the user selected first.
  if(link.hardware){
   const left=objs.get(l.a).root,right=objs.get(l.b).root;
   if(link.springOrder>0)fitSpring(link.hardware,a,b,side,left,right);
   else fitSpring(link.hardware,b,a,side.clone().negate(),right,left);
  }
  if(link.rope)fitRope(link.rope,l,a,b,objs.get(l.a).root,objs.get(l.b).root);
  if(link.hinge){
   const frame=sim?liveHingeFrames?.get(l):link.editFrame;
   line.visible=!seatHinge(link.hinge,objs.get(l.a).root,objs.get(l.b).root,frame);
  }
  for(let i=0;i<19;i++){const x=a.clone().addScaledVector(d,i/18);if(l.type==='spring'&&i&&i<18)x.addScaledVector(side,(i%2?1:-1)*.115);p.setXYZ(i,x.x,x.y,x.z)}p.needsUpdate=true
 }
}
function setSpringText(el,text){
 if(el.textContent===text)return;
 const pieces=text.split(/(<?\d+(?:\.\d+)? (?:m|J|N)\b)/g);
 el.replaceChildren(...pieces.filter(Boolean).map(chunk=>{
  const part=document.createElement('span');part.textContent=chunk;
  if(/^(?:<)?\d/.test(chunk))part.className='spring-readout-unit';
  return part;
 }));
}
function updateSpringReadout(l,{distanceText,energyText,elasticText}){
 const a=objs.get(l.a)?.root,b=objs.get(l.b)?.root;if(!a||!b)return;
 const distance=a.localToWorld(new T.Vector3(...l.anchorA)).distanceTo(b.localToWorld(new T.Vector3(...l.anchorB)));
 const delta=distance-l.length,change=Math.abs(delta).toFixed(2);
 const text='锚距 '+distance.toFixed(2)+' m · '+(delta===0?'伸缩差 0.00 m':Math.abs(delta)<1e-6?'接近原长':(delta<0?'缩短 ':'伸长 ')+(change==='0.00'?'<0.01':change)+' m');
 setSpringText(distanceText,text);
 // Only recoverable energy of the spring; damping is not stored.
 const energy=l.k/2*delta**2;
 const stored='弹性势能 '+(Math.abs(delta)<1e-12?'0.00':energy<.01?'<0.01':energy.toFixed(2))+' J';
 setSpringText(energyText,stored);
 // Axial Hooke component only, never the total reaction of the damped joint.
 const magnitude=l.k*Math.abs(delta);
 const elastic=' · 理想弹力（不含阻尼） '+(distance===0?'锚点重合，方向未定义':
  delta===0?'0.00 N':(delta>0?'拉 ':'推 ')+(magnitude<.01?'<0.01':magnitude.toFixed(2))+' N');
 setSpringText(elasticText,elastic);
}
const get=id=>data.nodes.find(n=>n.id===id),desc=n=>n?'#'+n.id+' '+P.TYPES[n.type].label:'';
function bounceActive(){return activePreset==='bounce'&&get(B.ball)?.type==='ball'&&!get(B.ball).fixed&&get(B.plate)?.type==='plate'&&get(B.plate).fixed}
function remember(){undo.push({data:structuredClone(data),preset:activePreset});if(undo.length>30)undo.shift()}
function syncFields(){
 const n=get(selected),locked=!!sim;const def=n&&P.TYPES[n.type];
 $('objects').innerHTML='<option value="">未选中</option>'+data.nodes.map(n=>'<option value="'+n.id+'">'+desc(n)+'</option>').join('');$('objects').value=n?n.id:'';
 const old=$('target').value;$('target').innerHTML='<option value="">请选择</option>'+data.nodes.filter(k=>k.id!==selected).map(k=>'<option value="'+k.id+'">'+desc(k)+'</option>').join('');if([...$('target').options].some(x=>x.value===old))$('target').value=old;
 const field=(name,l,v,disabled=false)=>'<label>'+l+'<input type="number" data-field="'+name+'" value="'+String(v)+'" min="'+labLimits[name][0]+'" max="'+labLimits[name][1]+'" step="any" '+(locked||disabled?'disabled':'')+'></label>';
 $('fields').innerHTML=n?[field('p0','X / m',n.p[0]),field('p1','高度 Y / m',n.p[1]),field('p2','Z / m',n.p[2]),field('r2','绕 Z 转角 / °',n.r[2]),field('r1','绕 Y 转角 / °',n.r[1]),field('r0','绕 X 转角 / °',n.r[0]),
  field('mass','质量 / kg',n.mass,n.fixed),field('mu','接触面摩擦 μ',n.mu),field('e','本件恢复系数',n.e),
  field('v0','初速 X / m/s',n.v[0],n.fixed),field('v1','初速 Y / m/s',n.v[1],n.fixed),field('v2','初速 Z / m/s',n.v[2],n.fixed),
  field('s0',def.shape==='box'?'长度 / m':'直径 / m',n.s[0]),def.shape==='ball'?'':field('s1','高度 / m',n.s[1]),def.shape!=='box'?'':field('s2','宽度 / m',n.s[2]),
  '<label class="check"><input type="checkbox" data-field="fixed" '+(n.fixed?'checked':'')+' '+(locked?'disabled':'')+'>固定器材</label>'].join(''):'<span class="support">选中器材后可编辑位置、尺寸、角度和参数。</span>';
 $('gravity').value=data.g;$('gravity').disabled=locked;
 $('dup').disabled=$('del').disabled=locked||!n;
 $('undo').disabled=locked||!undo.length;
 for(const b of document.querySelectorAll('[data-place], [data-link]'))b.disabled=locked;
 $('length').disabled=$('stiffness').disabled=locked;
 $('run').textContent=playing?'暂停':sim?'继续':'运行';$('step').disabled=playing;
 $('modeText').textContent=playing?'模拟运行':sim?'暂停观测':adding?'点场地放 '+P.TYPES[adding].label:'编辑状态';
 $('empty').hidden=data.nodes.length>0||!!adding;
 springReadouts.clear();
 $('joint-list').replaceChildren(...data.links.map((l,i)=>{
  const row=document.createElement('div');row.className='joint-row';
  const head=document.createElement('div');head.className='joint-head';
  const label=document.createElement('span');label.textContent=kind[l.type]+' #'+l.a+' ↔ #'+l.b;
  if(stockRope(l))label.title='绳长限制两锚点距离。绳形随空间留出净空，只是示意，不测可见弧长、碰撞或张力。';
  const b=document.createElement('button');b.type='button';b.textContent='解绑';b.disabled=locked;b.onclick=()=>{if(sim)return;remember();data.links.splice(i,1);edit();};
  head.append(label,b);row.append(head);
  const bothFixed=get(l.a)?.fixed&&get(l.b)?.fixed;
  if(bothFixed){const inactive=document.createElement('small');inactive.textContent='两端固定，不参与求解。';row.append(inactive);}
  const options=l.type==='hinge'?[]:l.type==='rope'?[['length','绳长 / m',.08,25]]:[
    ['length','原长 / m',.08,25],['k','刚度 / N·m⁻¹',1,240],['d','阻尼 / N·s·m⁻¹',0,20]];
  const list=document.createElement('div');list.className='joint-values';
  for(const [key,name,lower,upper] of options){
   const item=document.createElement('label'),input=document.createElement('input');
   item.textContent=name;input.type='number';input.step='any';input.min=String(lower);input.max=String(upper);input.value=String(l[key]);input.disabled=locked;
   input.setAttribute('aria-label',name+'，连接 '+l.a+' 到 '+l.b);input.dataset.jointField=key;
   input.onchange=()=>{
    if(sim||data.links[i]!==l)return;const n=editableValue(input.value,[lower,upper]);
    if(n===null){input.value=String(l[key]);warn('参数须在 '+lower+' 至 '+upper+' 内，连接未改。');return;}
    if(n!==l[key]){remember();l[key]=n;edit();warn('已改动这个'+kind[l.type]+'的'+name.split(' / ')[0]+'，没有移动器材。');}
   };
   item.append(input);list.append(item);
  }
  if(options.length)row.append(list);
  // Read the active mounted spring, not the original preset's body IDs.
  if(!bothFixed&&seatedSpringOrder(l)){
   const distanceText=document.createElement('span');distanceText.dataset.springDistance='';row.append(distanceText);
   const outcomes=document.createElement('div'),energyText=document.createElement('span'),elasticText=document.createElement('span');
   energyText.dataset.springEnergy='';elasticText.dataset.springElastic='';outcomes.append(energyText,elasticText);row.append(outcomes);
   const readout={distanceText,energyText,elasticText};springReadouts.set(l,readout);updateSpringReadout(l,readout);
  }
  return row;
 }));

}
function select(id){if(id===selected)return;selected=id;const n=get(id);history=[];if(sim)pushSample();sample=false;syncFields();updateTransforms();meter();if(n)warn(desc(n)+'：右侧改参数，下方看读数。')}
function edit(){cancelInput();data=P.sanitize(data);rebuild();syncFields();meter()}
function floorClearance(n){
 const shape=P.TYPES[n.type].shape,[x,y,z]=n.s.map(d=>d*.5);
 if(shape==='ball')return n.p[1]-V.FLOOR.top-x;
 // World up expressed in local coordinates gives the actual downward
 // support of the same cuboid or cylinder that Rapier builds.
 const q=P.quat(n.r),up=new T.Vector3(0,1,0).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w).invert());
 const reach=shape==='cylinder'?Math.abs(up.y)*y+Math.hypot(up.x,up.z)*x:
   Math.abs(up.x)*x+Math.abs(up.y)*y+Math.abs(up.z)*z;
 return n.p[1]-V.FLOOR.top-reach;
}
// Only new rack ramps start with the low edge seated. Keep authored heights.
const rackRamp=P.make(1,'ramp',[0,0,0]);
const rackY=Math.ceil(-floorClearance(rackRamp)*1e6)/1e6;
const rackConflict='倾斜板会与已有器材重叠，请换个位置。';
const isRackSeat=o=>o.type==='ramp'&&o.p[1]===rackY&&o.s.every((v,i)=>v===rackRamp.s[i]&&o.r[i]===rackRamp.r[i]);
const plateConflict='木箱与平台重叠。请留出间距，或先抬高木箱再移到平台上。';
// A floor ray can clear the plate while the box's nearer edge cuts into it.
// Test both actual cuboids (six face normals and nine edge cross products)
// at commit only. Parallel edges add no axis. A seated box has zero depth.
function overlapDepth(a,b){
 const axes=n=>{
  const r=P.quat(n.r),q=new T.Quaternion(r.x,r.y,r.z,r.w);
  return [0,1,2].map(i=>new T.Vector3().setComponent(i,1).applyQuaternion(q));
 };
 const u=axes(a),v=axes(b),delta=new T.Vector3(...a.p).sub(new T.Vector3(...b.p));
 const span=(axis,basis,size)=>basis.reduce((s,d,i)=>s+.5*size[i]*Math.abs(axis.dot(d)),0);
 let depth=Infinity;
 for(const axis of [...u,...v,...u.flatMap(x=>v.map(y=>new T.Vector3().crossVectors(x,y)))]){
  if(axis.lengthSq()<1e-20)continue;
  axis.normalize();
  depth=Math.min(depth,span(axis,u,a.s)+span(axis,v,b.s)-Math.abs(delta.dot(axis)));
  if(depth<=0)return 0;
 }
 return depth;
}
function fitsPlateLoad(n){
 const other=n.type==='plate'?'block':n.type==='block'?'plate':null;
 if(!other)return true;
 const old=get(n.id);
 for(const o of data.nodes){
  if(o.type!==other)continue;
  // Retain authored hinge/rope pairs with mutual contacts disabled.
  if(data.links.some(l=>l.type!=='spring'&&((l.a===n.id&&l.b===o.id)||(l.b===n.id&&l.a===o.id))))continue;
  const d=overlapDepth(n,o);
  // A legacy imported overlap may be eased out in more than one edit.
  if(d>1e-6&&(!old||d>=overlapDepth(old,o))){warn(plateConflict);return false;}
 }
 return true;
}
const ballConflict='三球示例的小球实体重叠，未应用。请留出间距，或先抬高球。';
function fitsCollisionBalls(n){
 if(activePreset!=='collision'||n.type!=='ball')return true;
 const old=get(n.id),depth=(a,b)=>(a.s[0]+b.s[0])*.5-Math.hypot(...a.p.map((x,i)=>x-b.p[i]));
 for(const o of data.nodes){
  if(o.id===n.id||o.type!=='ball'||n.fixed&&o.fixed)continue;
  if(data.links.some(l=>l.type!=='spring'&&((l.a===n.id&&l.b===o.id)||(l.b===n.id&&l.a===o.id))))continue;
  const prior=old?Math.max(0,depth(old,o)):0;
  if(depth(n,o)>prior+1e-6){warn(ballConflict);return false;}
 }
 return true;
}
const bounceEditConflict='这次调整会让小球与回弹台相交，未改。';
const bounceStartConflict='小球与回弹台相交。请抬高小球或移开平台，再做对照。';
const bounceContactTolerance=5e-6;
function bounceOverlap(candidate=null){
 if(activePreset!=='bounce')return 0;
 const a=candidate?.id===B.plate?candidate:get(B.plate),b=candidate?.id===B.ball?candidate:get(B.ball);
 if(a?.type!=='plate'||!a.fixed||b?.type!=='ball'||b.fixed)return 0;
 // Rope and hinge intentionally disable contacts between their two bodies.
 if(data.links.some(l=>l.type!=='spring'&&((l.a===a.id&&l.b===b.id)||(l.a===b.id&&l.b===a.id))))return 0;
 // Use the same solid shapes and quaternions as the solver, with no
 // stepping. A tilted edge, an open side and true tangency must all work.
 const platform=new R.Cuboid(...a.s.map(x=>x*.5)),ball=new R.Ball(b.s[0]*.5);
 const contact=platform.contactShape(P.V(...a.p),P.quat(a.r),ball,P.V(...b.p),P.quat(b.r),0);
 return Math.max(0,-(contact?.distance??0));
}
function fitsBounceContact(n){
 if(n.id!==B.plate&&n.id!==B.ball)return true;
 const depth=bounceOverlap(n);
 if(depth<=bounceContactTolerance||depth<=bounceOverlap()+bounceContactTolerance)return true;
 warn(bounceEditConflict);return false;
}
function fitsRackSeat(n){
 if(!fitsCollisionBalls(n)||!fitsPlateLoad(n)||!fitsBounceContact(n))return false;
 const ramp=isRackSeat(n),others=data.nodes.filter(o=>o.id!==n.id&&(ramp||isRackSeat(o)));
 if(!others.length)return true;
 // Guard only a commit involving this seat; never run this on a frame or drag preview.
 // Use the actual collision shapes without stepping or changing the live world.
 const {w,all}=P.build(R,{...data,nodes:[...others,n],links:[]});
 try{
  const part=all.get(n.id).collider(0);
  if(!others.some(o=>part.contactCollider(all.get(o.id).collider(0),0)?.distance< -1e-6))return true;
  warn(rackConflict);return false;
 }finally{w.free()}
}
function change(e){
 const n=get(selected),f=e.target.dataset.field;if(!n||!f||sim)return;
 const prev=/^[prsv][012]$/.test(f)?n[f[0]][Number(f[1])]:n[f];
 if(f==='fixed'){
  if(e.target.checked&&data.links.some(l=>l.a===n.id&&get(l.b)?.fixed||l.b===n.id&&get(l.a)?.fixed)){
   e.target.checked=prev;warn('这样会把连接两端都固定。请先解绑，或保留另一端可动。');return;
  }
  if(e.target.checked===prev)return;
  if(!fitsBounceContact({...n,fixed:e.target.checked})){e.target.checked=prev;return;}
  remember();n.fixed=e.target.checked;
 }else{
  const v=editableValue(e.target.value,labLimits[f]);
  if(v===null){e.target.value=String(prev);warn('数值无效。保留 '+String(prev)+'；可调范围 '+labLimits[f].join(' 至 ')+'。');return;}
  if(v===prev)return;
  const affectsFloor=f==='p1'||/^[rs][012]$/.test(f);
  if(affectsFloor||f==='p0'||f==='p2'){
   const axis=f[0],index=Number(f[1]),next={...n,[axis]:n[axis].map((x,i)=>i===index?v:x)};
   if(affectsFloor&&floorClearance(next)<Math.min(0,floorClearance(n))-1e-6){
    e.target.value=String(prev);warn(floorEditWarning);return;
   }
   if(!fitsRackSeat(next)){e.target.value=String(prev);return;}
  }
  remember();
  if(/^[prsv][012]$/.test(f))n[f[0]][Number(f[1])]=v;else n[f]=v;
  if((affectsFloor&&$('feedback').textContent===floorEditWarning)||$('feedback').textContent===rackConflict||$('feedback').textContent===plateConflict||$('feedback').textContent===ballConflict)warn('');
 }
 if([bounceEditConflict,bounceStartConflict].includes($('feedback').textContent))warn('');
 edit();
}
$('fields').addEventListener('change',change);$('objects').onchange=e=>select(Number(e.target.value)||null);
$('gravity').onchange=e=>{
 if(sim)return;const v=editableValue(e.target.value,labLimits.g);
 if(v===null){e.target.value=String(data.g);warn('重力必须介于 0 与 24 m/s²；保留原值。');return;}
 if(v!==data.g){remember();data.g=v;edit();}
};
function stop(){if(sim)sim.w.free();sim=null;ticks=0;playing=false;history=[];sample=false;probe=null;autoPaused=false}
function scene(key){if(data.nodes.length||data.links.length)remember();stop();baseline=null;second=null;activePreset=key;metric=key==='bounce'?'y':'v';for(const b of document.querySelectorAll('[data-metric]'))b.setAttribute('aria-pressed',b.dataset.metric===metric);data=P.presets(key);selected=data.nodes[1]?.id||null;adding=null;document.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed','false'));edit();
 if(key==='chain')warn('先运行，看滚球碰撞；再回初始布局，试着改骨牌间距。');
 else if(key==='bounce')warn('先运行低回弹，首跳到顶会自动暂停；保存为 A，再切到高回弹。');
 else if(key==='empty')warn('选器材→点场地放置。拖器材移位，右栏改高度、角度。');
 else warn('该示例可以拆改，任何初始结果都由求解器计算。');
 homeView();
}
for(const [id,k] of [['bounce','bounce'],['example','chain'],['clear','empty'],['pendulum','pendulum'],['spring','spring'],['collision','collision']])$(id).onclick=()=>scene(k);
for(const [id,val] of [['soft',B.low],['bouncy',B.high]])$(id).onclick=()=>{
 if(!bounceActive()||playing)return;
 const n=get(B.ball);if(n.e!==val)remember();stop();n.e=val;selected=B.ball;edit();
 warn(baseline?'已为同一个球更改恢复系数，A 组保留。点击运行。':'仅更改同一个球的恢复系数。建议先记录一个基准 A 组。')
};
const symbols={ball:'●',block:'▣',ramp:'◢',plate:'━',domino:'▯',peg:'✧',beam:'▱',cylinder:'◉'};
for(const [k,t] of Object.entries(P.TYPES)){
 const b=document.createElement('button');b.className='part';b.dataset.place=k;b.type='button';b.setAttribute('aria-pressed','false');b.innerHTML='<i style="--chip:#'+t.c.toString(16)+'">'+symbols[k]+'</i>'+t.label;
 b.onclick=()=>{adding=adding===k?null:k;document.querySelectorAll('[data-place]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.place===adding)));syncFields();warn(adding?'点击地面放置'+t.label+'；按 Esc 退出。':'已退出放置。')};$('parts').append(b);
}
function add(type,p){const id=Math.max(0,...data.nodes.map(n=>n.id))+1;if(data.nodes.length>=100){warn('当前验证上限为 100 件器材。');return}
 const n=P.make(id,type,p);if(!fitsRackSeat(n))return;
 remember();data.nodes.push(n);selected=id;edit();warn('已放置 '+desc(get(id))+'。可拖动或编辑右侧参数。');
}
const dominoCopyConflict='复制位置会与现有骨牌重叠，未复制。请拉开间距，或复制末块骨牌。';
const cylinderCopyConflict='附近没有可复制圆柱的空位，未复制。请挪开旁边器材。';
const freeDominoCopyConflict='附近没有可复制骨牌的空位，未复制。请先拉开器材。';
function freeDominoCopyX(n){
 // Use the actual rotated solid's footprint for proposed spacing, then
 // ask the same Rapier collision shapes about the whole new piece.
 const {minX,maxX}=V.footprint(T,objs.get(n.id).root),x=n.p[0],
  lo=Math.max(labLimits.p0[0],V.FLOOR.minX-minX),hi=Math.min(labLimits.p0[1],V.FLOOR.maxX-maxX),
  original=n.s[0]+.3,step=maxX-minX+.3;
 const {w,all}=P.build(R,{...data,g:0,links:[]});
 try{
  const bodies=Array.from(all.values(),b=>b.collider(0)),source=all.get(n.id).collider(0),
   shape=source.shape,angle=source.rotation();
  return [Math.min(hi,x+original),Math.min(hi,x+step),Math.max(lo,x-step)].find(p=>
   p>=lo&&p<=hi&&Math.abs(p-x)>1e-7&&
   !bodies.some(b=>b.contactShape(shape,{x:p,y:n.p[1],z:n.p[2]},angle,0)?.distance< -1e-6));
 }finally{w.free();}
}
function cylinderCopyX(n){
 // The same closed cylinder as the solver, projected onto the X offset:
 // its axial half-length and its radial disk both contribute when tilted.
 const q=P.quat(n.r),axisX=Math.min(1,Math.abs(2*(q.x*q.y-q.w*q.z))),
  half=(n.s[1]*axisX+n.s[0]*Math.sqrt(1-axisX**2))*.5,
  left=Math.max(labLimits.p0[0],V.FLOOR.minX+half),right=Math.min(labLimits.p0[1],V.FLOOR.maxX-half),
  x=n.p[0],offset=2*half+.3;
 // On this one edit, query actual colliders before adding the copy. No
 // stepping and no restriction on manually designed contacts or imports.
 const {w,all}=P.build(R,{...data,g:0,links:[]});
 try{
  const shapes=Array.from(all.values(),b=>b.collider(0)),source=all.get(n.id).collider(0),shape=source.shape,rot=source.rotation();
  return [Math.min(right,x+offset),Math.max(left,x-offset)].find(p=>p>=left&&p<=right&&Math.abs(p-x)>1e-7&&
   !shapes.some(other=>other.contactShape(shape,{x:p,y:n.p[1],z:n.p[2]},rot,0)?.distance< -1e-6));
 }finally{w.free();}
}
$('dup').onclick=()=>{const n=get(selected);if(sim||!n||data.nodes.length>=100)return;
 const p=structuredClone(n);p.id=Math.max(...data.nodes.map(x=>x.id))+1;
 if(n.type==='cylinder'){
  const x=cylinderCopyX(n);if(x===undefined){warn(cylinderCopyConflict);return;}p.p[0]=x;
 }else if(n.type==='domino'&&activePreset!=='chain'){
  const x=freeDominoCopyX(n);if(x===undefined){warn(freeDominoCopyConflict);return;}p.p[0]=x;
 }else p.p[0]=Math.min(labLimits.p0[1],p.p[0]+(n.s[0]+.3)); // Check the same X that sanitize will commit.
 // A clone has no connections. Keep the original offset, but do not start
 // the chain with a copied tile already passing through a neighbor.
 if(activePreset==='chain'&&p.type==='domino'&&data.nodes.some(o=>o.type==='domino'&&overlapDepth(p,o)>1e-6)){
  warn(dominoCopyConflict);return;
 }
 if(!fitsRackSeat(p))return;remember();data.nodes.push(p);selected=p.id;edit();if([ballConflict,dominoCopyConflict,cylinderCopyConflict,freeDominoCopyConflict].includes($('feedback').textContent))warn('')};
$('del').onclick=()=>{if(!sim){remember();if(baseline?.id===selected){baseline=null;second=null;}else if(second?.id===selected)second=null;data.nodes=data.nodes.filter(n=>n.id!==selected);data.links=data.links.filter(l=>l.a!==selected&&l.b!==selected);selected=null;edit()}};
const distance=(a,b)=>Math.hypot(...a.p.map((x,i)=>x-b.p[i]));
document.querySelectorAll('[data-link]').forEach(b=>b.onclick=()=>{
 const a=get(selected),end=get(Number($('target').value)),type=b.dataset.link;
 if(sim||!a||!end||a===end||a.fixed&&end.fixed){warn('请选择两个不同器材，至少一端须可运动。');return}
 if(data.links.length>=120||data.links.some(l=>(l.a===a.id&&l.b===end.id)||(l.a===end.id&&l.b===a.id))){warn('已有连接或超过连接上限；先解绑。');return}
 let u=[0,0,0],v=[0,0,0];
 if(type==='hinge'){const p=new T.Vector3(...a.p).lerp(new T.Vector3(...end.p),.5);u=objs.get(a.id).root.worldToLocal(p.clone()).toArray();v=objs.get(end.id).root.worldToLocal(p.clone()).toArray()}
 const raw=$('length').value.trim(), length=type==='hinge'?1:editableValue(raw||String(Math.max(.08,distance(a,end))),[.08,25]);
 const k=type==='spring'?editableValue($('stiffness').value,[1,240]):37;
 if(length===null||k===null){warn('原长或刚度超出范围，未建立连接。');return;}
 remember();data.links.push({a:a.id,b:end.id,type,length,k,d:.6,anchorA:u,anchorB:v});edit();warn('已连接：'+desc(a)+' ↔ '+desc(end)+'。')

});
function simpleFile(name,mime,text){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:mime}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
$('save').onclick=()=>simpleFile('实验场.scene.json','application/json',JSON.stringify(data,null,2));
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;
 try{if(f.size>500000)throw Error('JSON 场景需小于 500 KB。');const d=P.sanitize(JSON.parse(await f.text()));remember();stop();baseline=null;second=null;activePreset='imported';data=d;selected=d.nodes[0]?.id||null;adding=null;document.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed','false'));edit();warn('导入成功：'+d.nodes.length+' 个器材、'+d.links.length+' 条连接。')}catch(x){warn('导入失败：'+x.message)}finally{e.target.value=''}
};
function carrierVelocity(n,b){
 return b?.linvel()||(n.fixed?{x:0,y:0,z:0}:P.V(...n.v));
}
function measure(n=get(selected),b=n&&sim?.all.get(n.id),v=n&&carrierVelocity(n,b)){
 if(!n)return null;const p=b?.translation()||P.V(...n.p);
 const speed=Math.hypot(v.x,v.y,v.z);return {id:n.id,t:ticks*P.DT,x:p.x,y:p.y,z:p.z,v:speed,e:n.fixed?0:.5*n.mass*speed**2};
}
function params(n){
 return n?{mass:n.mass,mu:n.mu,restitution:n.e,g:data.g,diameter:n.s[0]}:null
}
function renderProbe(){
 const n=get(B.ball),ok=bounceActive(),call=$('bounceLive');
 $('bouncePanel').hidden=activePreset!=='bounce';$('bounce').setAttribute('aria-pressed',activePreset==='bounce');
 document.body.classList.toggle('comparison',ok);
 $('gateMark').hidden=!ok;$('gateMark').textContent=ghost.visible?'2.30 m 标线 · 橙色轮廓＝A组首峰':'标线 2.30 m · 不参与碰撞';
 for(const [id,val] of [['soft',B.low],['bouncy',B.high]]){
  $(id).disabled=!ok||playing;$(id).setAttribute('aria-pressed',n?.e===val);
 }
 const phrase=!ok?'演示需保留 #2 小球和 #1 固定平台；仍可自由搭建。':probe?.done?(probe.rising?
   '首次回弹峰值 '+probe.max.toFixed(2)+' m · '+(probe.cleared?'越过 2.30 m':'没有越过 2.30 m'):'已触台，未观察到向上的回弹首峰。'):
   probe?.contactAt!==null&&probe?'已经接触平台 · 等待首次回弹到最高点':sim?'等待落到平台（下落经过标线不计）':'虚线是 2.30 m 标线，不会挡住小球。';
 if(call.textContent!==phrase)call.textContent=phrase;
 call.dataset.cleared=probe?.done&&probe.rising?String(probe.cleared):'';
}
function drawGraph(){
 const svg=$('plot'),n=get(selected),W=svg.clientWidth,H=svg.clientHeight;if(!W||!H)return;
 const sameA=!!baseline&&baseline.id===selected,sameB=!!second&&second.id===selected,a=sameA?baseline.trace:[],b=sameB?second.trace:[],
  current=baseline?.run===runId&&sameA||second?.run===runId&&sameB?[]:M.chooseSeries(null,history,selected).b,withGate=metric==='y'&&bounceActive()&&selected===B.ball,gate=withGate?B.gate:null;
 const z=M.seriesBounds([a,b,current],metric,gate),unit=M.METRICS[metric].unit,L=45,Rx=W-16,Top=22,Btm=H-30;
 const X=t=>L+(Rx-L)*t/z.end,Y=v=>Btm-(Btm-Top)*(v-z.min)/(z.max-z.min),numbers=[];
 for(let v=z.min;v<=z.max+z.step*.001;v+=z.step)numbers.push(v);
 let parts='<g font-family="system-ui,sans-serif" font-size="11" fill="#365d65">';
 for(const v of numbers){const y=Y(v);parts+='<path d="M'+L+' '+y+'H'+Rx+'" stroke="#c7d8dc" stroke-opacity=".72"/><text x="'+(L-7)+'" y="'+(y+3)+'" text-anchor="end">'+(+v.toPrecision(4))+'</text>'}
 for(let i=0;i<=4;i++){const t=i*z.end/4,x=X(t);parts+='<path d="M'+x+' '+Top+'V'+Btm+'" stroke="#d3e3e3" stroke-opacity=".76"/><text x="'+x+'" y="'+(Btm+19)+'" text-anchor="middle">'+(+t.toFixed(z.end>20?1:2))+(i===4?' s':'')+'</text>'}
 parts+='<path d="M'+L+' '+Top+'V'+Btm+'H'+Rx+'" fill="none" stroke="#6c8e93"/><text x="'+(L-6)+'" y="15" text-anchor="end">'+unit+'</text>';
 if(withGate)parts+='<path d="M'+L+' '+Y(gate)+'H'+Rx+'" stroke="#aa702e" stroke-dasharray="3 5"/><text x="'+(Rx-5)+'" y="'+(Y(gate)-6)+'" fill="#7c501e" text-anchor="end">标线 2.30 m</text>';
 const trace=(list,color,dash,ident)=>{
   if(!list.length)return '';
   const pts=M.samplesForPlot(list,metric),path=pts.map((d,i)=>(i?'L':'M')+X(d.t).toFixed(2)+' '+Y(d[metric]).toFixed(2)).join(' ');
   return '<path data-trace="'+ident+'" d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(dash?2.2:2.6)+'" '+(dash?'stroke-dasharray="7 5"':'')+'/><circle cx="'+X(pts.at(-1).t)+'" cy="'+Y(pts.at(-1)[metric])+'" r="2.7" fill="'+color+'"/>';
 };
 parts+=trace(a,'#975327',true,'A')+trace(b,'#167160',false,'B')+trace(current,'#395a93',true,'current');
 if(withGate&&probe?.contactAt!==null&&probe){
   const cx=X(probe.contactAt);
   parts+='<path d="M'+cx+' '+Top+'V'+Btm+'" stroke="#85ada9" stroke-dasharray="2 4"/><text x="'+(cx+4)+'" y="15" fill="#376359">本轮首次触台</text>';
 }
 if(withGate&&baseline?.id===selected&&baseline.probe?.done&&baseline.probe.rising)parts+='<circle cx="'+X(baseline.probe.peakAt)+'" cy="'+Y(baseline.probe.max)+'" r="4.5" fill="#a45b30" stroke="#122b30" stroke-width="1.8"/>';
 if(withGate&&probe?.done&&probe.rising)parts+='<circle cx="'+X(probe.peakAt)+'" cy="'+Y(probe.max)+'" r="4.5" fill="#248271" stroke="#122b30" stroke-width="1.8"/>';
 if(!a.length&&!b.length&&!current.length)parts+='<text x="'+((L+Rx)/2)+'" y="'+((Top+Btm)/2)+'" text-anchor="middle" fill="#42646a" font-size="12">'+(n?'点击运行开始记录':'先选择器材')+'</text>';
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.innerHTML=parts+'</g>';
 svg.setAttribute('aria-label',(n?desc(n)+' ':'')+M.METRICS[metric].name+'，单位 '+unit+'，对照曲线；'+(a.length?'有冻结 A 组；':'无 A 组；')+(b.length?'有冻结 B 组；':'无 B 组；')+(current.length?'显示实时轨迹。':'没有额外实时轨迹。'));
}
function meter(){
 const n=get(selected),b=n&&sim?.all.get(n.id),v=n&&carrierVelocity(n,b),a=measure(n,b,v),meta=params(n),both=baseline&&n?.id===baseline.id,other=second&&n?.id===second.id;
 for(const [id,k,suf] of [['mv','v','m/s'],['my','y','m'],['me','e','J']])$(id).textContent=a?a[k].toFixed(2)+' '+suf:'—';
 const components=$('velocity-components'),showComponents=n?.type==='ball'&&!n.fixed&&n.v[1]!==0&&
  (n.v[0]!==0||n.v[2]!==0)&&!data.links.some(l=>l.a===n.id||l.b===n.id);
 components.hidden=!showComponents;
 if(showComponents){
  const component=value=>value===0?'0.00':(value<0?'−':'+')+
    (Math.abs(value)<.005?'<0.005':Math.abs(value).toFixed(2));
  const text='速度分量 · X '+component(v.x)+' · Y '+component(v.y)+' · Z '+component(v.z)+' m/s';
  if(components.textContent!==text)components.textContent=text;
 }
 $('measurement').textContent=(n?desc(n)+' · ':'')+M.METRICS[metric].name;
 $('time').textContent=(ticks*P.DT).toFixed(2)+' s';$('csv').disabled=!history.length&&!both&&!other;const stillFalling=bounceActive()&&selected===B.ball&&!probe?.done&&ticks*P.DT<B.autoStop;
 $('freeze').disabled=history.length<2||stillFalling;$('freeze').title=stillFalling?'等第一次回弹峰值，或运行到观察时间上限。':'';$('erase').disabled=!baseline&&!second;
 $('freeze-b').disabled=$('freeze').disabled||!both||runId===baseline?.run;
 $('compare-state').textContent=O?.describe?.(O.compare(baseline,second))??(second?'B 组已显式保存。':baseline?'A 组已保存；还没有 B。':'请分两次运行，各自保存。');
 const descr=part=>part?'m='+part.mass.toFixed(2)+' kg，μ='+part.mu.toFixed(2)+'，e='+part.restitution.toFixed(2)+'，g='+part.g.toFixed(2)+' m/s²':'';
 const bounceDescr=p=>p?.done?(p.rising?'；首峰 '+p.max.toFixed(2)+' m · '+(p.cleared?'越标':'未越标'):'；未观察到向上回弹'):'';
 $('baselineStatus').textContent=!baseline?'未保存':!both?baseline.label+'已保存；该器材不叠加':descr(baseline.meta)+bounceDescr(baseline.probe)+(baseline.run===runId&&sim?'（来自当前轮）':'')+'。';
 $('trialStatus').textContent=!meta?'未选器材':descr(meta)+(selected===B.ball&&bounceActive()?bounceDescr(probe):'')+(!history.length?'（未记录）':'。');
 renderProbe();drawGraph();
}
function pushSample(){
 const a=measure();if(a&&history.at(-1)?.t!==a.t){history.push(a);if(history.length>9000)history.shift()}
}
function snapshotTrial(n){
 return {id:n.id,label:desc(n),run:runId,trace:history.map(x=>({...x})),meta:params(n),
  probe:bounceActive()&&selected===B.ball?{...probe}:null,scene:structuredClone(data)};
}
function saveTrial(slot){
 const n=get(selected);if(history.length<2||!n||(bounceActive()&&selected===B.ball&&!probe?.done&&ticks*P.DT<B.autoStop))return;
 if(slot==='B'&&(!baseline||baseline.id!==n.id||baseline.run===runId)){warn('B 要用同一器材的另一次运行。');return;}
 playing=false;pushSample();const saved=snapshotTrial(n);
 if(slot==='A'){baseline=saved;second=null;}else second=saved;
 syncFields();updateTransforms();meter();
 warn('已保存 '+slot+'（'+saved.trace.length+' 点）。'+(slot==='A'?'返回初始布局改一个参数，再另跑一轮。':'已冻结两轮记录；不要把实时曲线当成 B。'));
}
$('freeze').onclick=()=>saveTrial('A');
$('freeze-b').onclick=()=>saveTrial('B');
$('erase').onclick=()=>{baseline=null;second=null;updateTransforms();meter();warn('已清除 A / B 两组。');};
document.querySelectorAll('[data-metric]').forEach(b=>b.onclick=()=>setMetric(b.dataset.metric));
function setMetric(k){metric=k;document.querySelectorAll('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.metric===k));meter()}
$('csv').onclick=()=>{
 const live=baseline?.id===selected&&baseline.run===runId||second?.id===selected&&second.run===runId?[]:history;
 const series=M.chooseSeries(baseline,live,selected), b=second?.id===selected?second.trace:[];
 if(!series.a.length&&!series.b.length&&!b.length)return;
 const line=(x,label,meta)=>[label,x.id,x.t,x.x,x.y,x.z,x.v,x.e,meta.mass,meta.mu,meta.restitution,meta.g].map(q=>typeof q==='number'?q.toFixed(5):q).join(',');
 simpleFile('实验场_AB测量.csv','text/csv;charset=utf-8','\uFEFFtrial,id,t_s,x_m,y_center_m,z_m,speed_m_s,translation_KE_J,mass_kg,friction_mu,restitution_e,gravity_m_s2\n'+[...series.a.map(x=>line(x,'A_baseline',baseline.meta)),...b.map(x=>line(x,'B_recorded',second.meta)),...series.b.map(x=>line(x,'current',params(get(selected))))].join('\n'));
};
function start(){
 if(!sim){
  // Removing a contact-free link can expose an existing overlap. Don't
  // let the solver's separation motion be mistaken for a rebound trial.
  if(bounceOverlap()>bounceContactTolerance){warn(bounceStartConflict);return false;}
  cancelInput();sim=P.build(R,data);ticks=0;runId++;history=[];sample=false;adding=null;probe=bounceActive()?M.newProbe():null;autoPaused=false;pushSample();document.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed','false'));
 }
 return true;
}
function tick(){
 const w=sim.w,plate=probe&&sim.all.get(B.plate),ball=probe&&sim.all.get(B.ball);
 let n=1;
 if(probe&&!probe.done&&probe.contactAt===null&&data.nodes.length===2&&!data.links.length&&plate&&ball){
  const a=ball.collider(0),b=plate.collider(0),v=ball.linvel(),dt=P.DT;
  const travel=Math.max(0,-v.y*dt+data.g*dt*dt/2);
  if(v.y<0&&(probe.fell||v.y-data.g*dt<-.06)&&(a.castCollider(v,b,P.V(0,0,0),.001,dt,true)||a.contactCollider(b,travel+.003)))n=32;
 }
 const I=w.integrationParameters,pred=I.normalizedPredictionDistance;
 try{
  if(n>1){w.timestep=P.DT/n;I.normalizedPredictionDistance=pred/n;}
  for(let i=1;i<=n;i++){
   w.step();
   if(!probe||probe.done||!plate||!ball)continue;
   let hasContact=false;
   if(probe.contactAt===null)w.contactPair(plate.collider(0),ball.collider(0),m=>{if(m.numSolverContacts()>0)hasContact=true});
   const q=ball.translation(),t=n===1?(ticks+1)*P.DT:(ticks+i/n)*P.DT;
   M.observeProbe(probe,t,q.y,ball.linvel().y,hasContact,q.x,q.z);
  }
 }finally{if(n>1){w.timestep=P.DT;I.normalizedPredictionDistance=pred;}}
 ticks++;
 if(ticks%4===0){pushSample();sample=true}
 if(probe&&playing&&!autoPaused&&(probe.done||ticks*P.DT>=B.autoStop-1e-10)){
  playing=false;autoPaused=true;pushSample();syncFields();sample=true;
  warn(probe.done?'回弹观察结束。请选择保存当前实验组。':'已到 2.20 s 观察上限，可继续运行。')
 }
}
$('run').onclick=()=>{if(!data.nodes.length){warn('空场尚无器材。先搭一件再运行。');return}
 if(!start())return;playing=!playing;if(!playing)pushSample();syncFields();meter();
 warn(playing?'模拟运行：你可以选中任意器材观察，也可以暂停。':'已暂停，可单步看下一次求解。')
};
$('step').onclick=()=>{if(!data.nodes.length||playing||!start())return;tick();pushSample();updateTransforms();syncFields();meter()};
$('reset').onclick=()=>{stop();edit();warn('已经回到初始布局，A 组仍保留。可改参数后再次运行。')};
new ResizeObserver(drawGraph).observe($('plot'));
$('undo').onclick=()=>{
 if(sim||!undo.length)return;
 const entry=undo.pop();data=entry.data;if(entry.preset!==activePreset||!get(baseline?.id)){baseline=null;second=null;}
 activePreset=entry.preset;if(!get(selected))selected=null;edit();warn('已撤销上一次搭建编辑。')
};
const partFootprint=type=>{
 const def=P.TYPES[type];if(!def)return null;
 const [x,y,z]=def.s,phi=type==='ramp'?-24*Math.PI/180:0,hx=(Math.abs(Math.cos(phi))*x+Math.abs(Math.sin(phi))*y)/2;
 return {minX:-hx,maxX:hx,minZ:-z/2,maxZ:z/2};
};
const blocks={occluded:'视线被场地或器材挡住，未应用。', 'outside-floor':'点没有落在场地板上。','outside-workspace':'超出可摆放区，没有吸到边缘。','footprint-outside':'器材边缘会越出场地，未移动。','below-floor':'板下只可观察。切到俯视再摆放。','shallow-view':'视线太贴近地板。切到俯视再摆放。','shallow-ray':'点击射线太贴近地板。切到俯视再摆放。','outside-clip':'此处不在可见范围内，未应用。','camera-changed':'视角已变，保留原布局。'};
inputHandle=V.mount(stage,view,{
 context:()=>({session:inputSession,adding,editable:!sim,objects:[...objs.values()].map(v=>v.root),occluders:[],footprint:partFootprint(adding)}),
 onCamera:updateCamera,
 onSelect:hit=>{if(hit.id!=null)select(hit.id);},
 onPlace:hit=>{
   if(sim||!adding||hit.type!==adding)return;const def=P.TYPES[hit.type];
   add(hit.type,[hit.x,hit.type==='ramp'?rackY:def.s[1]/2+.015,hit.z]);
 },
 onDragStart:hit=>{if(!sim&&get(hit.id))previewMove={id:hit.id,destination:null};},
 onDrag:hit=>{if(previewMove?.id===hit.id){previewMove.destination=hit;updateTransforms();}},
 onDragEnd:info=>{
   const saved=previewMove;previewMove=null;
   if(!info.cancelled&&info.applied&&saved?.id===info.id&&saved.destination&&!sim){
     const n=get(info.id),d=saved.destination;
     if(n&&Math.hypot(d.x-n.p[0],d.z-n.p[2])>1e-8&&fitsRackSeat({...n,p:[d.x,n.p[1],d.z]})){remember();n.p[0]=d.x;n.p[2]=d.z;edit();warn('已移动器材，可撤销。');return;}
   }
   updateTransforms();
 },
 onBlocked:info=>{
   if(info.operation==='drag'&&previewMove){previewMove.destination=null;updateTransforms();}
   warn(blocks[info.reason]??'这个角度或位置不可编辑，保留原布局。');
 }
});
window.addEventListener('blur',cancelInput);
const zoom=f=>{cancelInput();updateCamera(view.zoom(f));};
$('zoomIn').onclick=()=>zoom(.83);$('zoomOut').onclick=()=>zoom(1.22);
$('overview').onclick=()=>{cancelInput();homeView();};
$('top').onclick=()=>{cancelInput();updateCamera(view.fixed('top',{radius:18,target:[0,0,0]}));};
$('bottom').onclick=()=>{cancelInput();updateCamera(view.fixed('bottom',{radius:18,target:[0,0,0]}));};
$('turn-yaw').onclick=()=>{cancelInput();updateCamera(view.turn(15,0));};$('turn-pitch').onclick=()=>{cancelInput();updateCamera(view.turn(0,15));};
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){cancelInput();}if(e.key==='Escape'&&adding){adding=null;document.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed','false'));syncFields()}
 if(e.code==='Space'&&e.target===stage){e.preventDefault();$('run').click()}
});
let last,acc=0,warmFrames=2;function frame(now){if(last===undefined)last=now;const delta=Math.min(.10,(now-last)*.001);last=now;
 if(playing){acc+=delta;while(playing&&acc>=P.DT){tick();acc-=P.DT}updateTransforms();if(sample){meter();sample=false}}else acc=0;
 if(dirty||warmFrames>0){g.render(s,cam);dirty=false;if(warmFrames>0)warmFrames--;}requestAnimationFrame(frame)
}
scene('chain');undo.length=0;syncFields();requestAnimationFrame(frame);
window.FreeLab={snapshot:()=>structuredClone(data),reading:measure,frame:()=>ticks,view:()=>view.snapshot(),selected:()=>selected,baseline:()=>baseline?structuredClone(baseline):null,comparison:()=>({a:baseline?structuredClone(baseline):null,b:second?structuredClone(second):null,result:O?.compare?.(baseline,second)??null}),trial:()=>({runId,metric,activePreset,playing,history:structuredClone(history),probe:probe?{...probe}:null}),webgl:()=>!g.getContext().isContextLost()};
})().catch(e=>{document.getElementById('status').textContent='打开异常';document.getElementById('feedback').textContent=e.message;console.error(e)});
