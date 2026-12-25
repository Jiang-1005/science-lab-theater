'use strict';
(function(global){
const DT=1/120, TYPES={
 ramp:{label:'倾斜板',s:[5,.18,2.2],mass:4,mu:.28,e:.05,shape:'box',fixed:true,c:0xe69b5b},
 plate:{label:'平台',s:[3.6,.2,2.8],mass:4,mu:.6,e:.05,shape:'box',fixed:true,c:0x338a86},
 ball:{label:'小球',s:[.66,.66,.66],mass:1,mu:.28,e:.50,shape:'ball',fixed:false,c:0x64dec7},
 block:{label:'木箱',s:[.75,.75,.75],mass:1.2,mu:.55,e:.06,shape:'box',fixed:false,c:0xf1b071},
 domino:{label:'骨牌',s:[.14,1.02,.58],mass:.6,mu:.40,e:.03,shape:'box',fixed:false,c:0xf1ded2},
 peg:{label:'固定锚点',s:[.35,.35,.35],mass:1,mu:.4,e:.05,shape:'ball',fixed:true,c:0xf4d078},
 beam:{label:'杆件',s:[2.9,.18,.32],mass:1.6,mu:.4,e:.08,shape:'box',fixed:false,c:0x58b4e5},
 cylinder:{label:'圆柱',s:[.67,.92,.67],mass:1.1,mu:.35,e:.25,shape:'cylinder',fixed:false,c:0xc897f2}
};
const deg=Math.PI/180, V=(x,y,z)=>({x,y,z}),arr=v=>[v.x,v.y,v.z], vec=v=>V(...v);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), num=(v,a,b,f)=>Number.isFinite(Number(v))?clamp(Number(v),a,b):f;
function quat([x,y,z]){const s=[x,y,z].map(v=>Math.sin(v*deg/2)),c=[x,y,z].map(v=>Math.cos(v*deg/2));
 return {x:s[0]*c[1]*c[2]+c[0]*s[1]*s[2],y:c[0]*s[1]*c[2]-s[0]*c[1]*s[2],z:c[0]*c[1]*s[2]+s[0]*s[1]*c[2],w:c[0]*c[1]*c[2]-s[0]*s[1]*s[2]}}
function make(id,type,p,extra={}){const t=TYPES[type];return {id,type,p:p.slice(),r:type==='ramp'?[0,0,-24]:[0,0,0],s:t.s.slice(),mass:t.mass,mu:t.mu,e:t.e,fixed:t.fixed,v:[0,0,0],...extra}}
function presets(key){
 const nodes=[],links=[];let id=0;
 const add=(t,p,e)=>{nodes.push(make(++id,t,p,e));return id};
 if(key==='chain'){
  add('ramp',[-3.6,1.51,0],{s:[6,.18,1.55],r:[0,0,-27]});
  add('ball',[-5.5,3.03,0],{mass:1.6,mu:.30,e:.03});
  for(let i=0;i<7;i++)add('domino',[-.15+i*.55,.515,0],i%2?{tone:1}:{});
  add('block',[4.5,.38,0],{mass:2.4});
 }else if(key==='bounce'){
  add('plate',[0,.15,0],{s:[4,.18,3],mass:8,mu:0,e:.95});
  add('ball',[0,3.85,0],{mass:1.2,mu:0,e:.05});
 }else if(key==='pendulum'){
  const a=add('peg',[0,3.95,0]);
  const b=add('ball',[1.7,1.5,0],{mass:1.1,mu:.05,e:.15});
  links.push({a,b,type:'rope',length:Math.hypot(1.7,2.45),k:24,d:1.9,anchorA:[0,0,0],anchorB:[0,0,0]});
  add('plate',[0,.21,0],{s:[5,.4,1.9]});
  add('peg',[0,1.5,-2.2],{s:[.24,.24,.24]});
 }else if(key==='spring'){
  const a=add('peg',[0,4.55,0]);
  const b=add('block',[0,2.3,0],{mass:1.25});
  links.push({a,b,type:'spring',length:1.5,k:37,d:.35,anchorA:[0,0,0],anchorB:[0,0,0]});
 }else if(key==='collision'){
  add('ball',[-3,.34,0],{mu:0,mass:1,e:1,v:[3,0,0]});
  add('ball',[0,.34,0],{mu:0,mass:1,e:1});
  add('ball',[3,.34,0],{mu:0,mass:1,e:1});
 }
 return {version:1,g:9.81,nodes,links};
}
function sanitize(input){
 if(!input||input.version!==1||!Array.isArray(input.nodes)||!Array.isArray(input.links)||input.nodes.length>100||input.links.length>120)throw Error('需要 V1 场景格式：最多 100 个器材、120 条连接。');
 const seen=new Set(), components=(a,b,lo,hi)=>b.map((f,i)=>num(a?.[i],lo,hi,f));
 const nodes=input.nodes.map(n=>{
  if(!Object.hasOwn(TYPES,n?.type)||!Number.isSafeInteger(n.id)||n.id<1||n.id>1000000||seen.has(n.id))throw Error('器材类型或编号不合法。');
  const t=TYPES[n.type];seen.add(n.id);
  const size=components(n.s,t.s,.08,12); if(t.shape==='ball')size[2]=size[1]=size[0];if(t.shape==='cylinder')size[2]=size[0];
  return make(n.id,n.type,components(n.p,[0,1,0],-20,20),{
   r:components(n.r,[0,0,0],-360,360),s:size,mass:num(n.mass,.05,200,t.mass),mu:num(n.mu,0,1.5,t.mu),e:num(n.e,0,1,t.e),fixed:typeof n.fixed==='boolean'?n.fixed:t.fixed,v:components(n.v,[0,0,0],-12,12),tone:n.tone===1?1:0});
 });
 const links=input.links.map(l=>{
  if(!l||l.a===l.b||!seen.has(l.a)||!seen.has(l.b)||!['rope','spring','hinge'].includes(l.type))throw Error('连接缺少有效器材或类型。');
  return {a:l.a,b:l.b,type:l.type,length:num(l.length,.08,25,1),k:num(l.k,1,240,35),d:num(l.d,0,20,1),anchorA:components(l.anchorA,[0,0,0],-25,25),anchorB:components(l.anchorB,[0,0,0],-25,25)};
 });
 return {version:1,g:num(input.g,0,24,9.81),nodes,links};
}
function build(R,scene){
 const pair=scene.nodes.length===2&&!scene.links.length&&scene.g>0&&scene.nodes.every(n=>!n.fixed);
 const [support,load]=!pair?[]:scene.nodes[0].p[1]<scene.nodes[1].p[1]?scene.nodes:[scene.nodes[1],scene.nodes[0]];
 const ratio=pair?load.mass/support.mass:0;
 const rolling=ratio>5&&support.type==='plate'&&load.type==='ball'&&support.v.every(v=>v===0)&&load.v[1]===0;
 let rollingBall;
 // Keep one observable DT per step. On rolling off a plate, an impact
 // can otherwise be a full tick (centimetres) late. Refine only within
 // two ticks of the landing; use the same engine and restitution.
 const World=rolling?class BearingWorld extends R.World{
  step(queue,hooks){
   if(!rollingBall||queue||hooks)return super.step(queue,hooks);
   const v=rollingBall.parent().linvel().y,dt=this.timestep;
   const gap=rollingBall.translation().y-rollingBall.radius();
   if(v>=0||gap<=0||gap>2*dt*(scene.g*dt-v))return super.step();
   const ip=this.integrationParameters,pred=ip.normalizedPredictionDistance;
   try{
    this.timestep=dt/8;ip.normalizedPredictionDistance=pred/8;
    for(let i=0;i<8;i++)super.step();
   }finally{this.timestep=dt;ip.normalizedPredictionDistance=pred}
  }
 }:R.World;
 const w=new World(V(0,-scene.g,0));w.timestep=DT;w.numSolverIterations=10;
 const floor=w.createCollider(R.ColliderDesc.cuboid(22,.25,22).setTranslation(0,-.25,0).setFriction(.36).setRestitution(0));
 const all=new Map(),hingeJoints=new Map();
 for(const n of scene.nodes){
  const t=TYPES[n.type], d=n.fixed?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic();
  d.setTranslation(...n.p).setRotation(quat(n.r));
  if(!n.fixed){d.setLinvel(...n.v).setCcdEnabled(true);}
  const body=w.createRigidBody(d), [x,y,z]=n.s.map(v=>v/2);
  const c=t.shape==='ball'?R.ColliderDesc.ball(x):t.shape==='cylinder'?R.ColliderDesc.cylinder(y,x):R.ColliderDesc.cuboid(x,y,z);
  c.setMass(n.mass).setFriction(n.mu).setRestitution(n.e);
  w.createCollider(c,body);all.set(n.id,body);
 }
 // A heavy load can sink its light support into the slab under
 // Rapier's default contact compliance. Only harden isolated bearing
 // contacts: a resting box stack or a ball starting atop a level plate.
 if(ratio>5){
  const boxes=scene.nodes.every(n=>TYPES[n.type].shape==='box'&&n.v.every(v=>v===0));
  if(boxes||rolling){
   const base=all.get(support.id).collider(0),top=all.get(load.id).collider(0),tolerance=.002;
   const smooth=x=>{const a=clamp(x,0,1);return a*a*(3-2*a);};
   const seat=c=>c?smooth(1-Math.abs(c.distance)/tolerance)*smooth((c.normal1.y-.90)/.05):0;
   let footing,touch;
   if(rolling){
    // Require all four bottom corners on the slab, not just a tilted edge.
    // Project the plate half-axes on world Y: a near-coplanar box contact
    // query can return an unstable normal when the teacher changes yaw.
    const q=base.rotation(),[x,y,z]=support.s;
    const tilt=x*Math.abs(q.x*q.y+q.w*q.z)+z*Math.abs(q.y*q.z-q.w*q.x);
    const center=support.p[1]-y*Math.abs(.5-q.x*q.x-q.z*q.z);
    footing=smooth(1-(Math.abs(center)+tilt)/tolerance);
   }else{
    const down=floor.contactCollider(base,tolerance),up=base.contactCollider(top,tolerance);
    footing=seat(down);touch=seat(up);
    // At exact flat tangency the single-point queries can return sideways
    // normals on either seam after a yaw. Correct only the existing static
    // plate/box case when both actual level footprints are wholly seated.
    if((!footing||!touch)&&support.type==='plate'&&load.type==='block'&&down&&up&&
      Math.abs(down.distance)<tolerance&&Math.abs(up.distance)<tolerance){
     const fullFace=(lower,upper)=>{
      const q=lower.rotation(),r=upper.rotation();
      if(Math.hypot(q.x,q.z,r.x,r.z)>=1e-8)return null;
      const a=lower.translation(),b=upper.translation(),h=lower.halfExtents(),k=upper.halfExtents();
      const gap=Math.abs(b.y-k.y-a.y-h.y);
      if(gap>2e-7)return null;
      const c=1-2*q.y*q.y,s=2*q.y*q.w,t=1-2*r.y*r.y,u=2*r.y*r.w;
      const x=b.x-a.x,z=b.z-a.z,d=Math.abs(c*t+s*u),e=Math.abs(c*u-s*t);
      if(Math.abs(c*x-s*z)+d*k.x+e*k.z>h.x||Math.abs(s*x+c*z)+e*k.x+d*k.z>h.z)return null;
      return smooth(1-gap/tolerance);
     };
     const groundSeat=fullFace(floor,base),loadSeat=fullFace(base,top);
     if(groundSeat!==null&&loadSeat!==null){footing=footing||groundSeat;touch=touch||loadSeat}
    }
   }
   const bearing=footing*(touch??seat(base.contactCollider(top,tolerance)));
   const strength=bearing*smooth((Math.sqrt(ratio)-Math.sqrt(5))/(Math.sqrt(80)-Math.sqrt(5)));
   // Ease in from Rapier's 30 Hz default so tiny changes to mass or
   // initial separation cannot suddenly alter the support's behavior.
   if(strength>0){
    w.integrationParameters.contact_natural_frequency=30+270*strength;
    if(rolling)rollingBall=top;
   }
  }
 }
 for(const l of scene.links){
  const a=all.get(l.a),b=all.get(l.b);if(a.isFixed()&&b.isFixed())continue;
  const u=vec(l.anchorA),v=vec(l.anchorB),spring=l.type==='spring';
  const j=spring?R.JointData.spring(l.length,l.k,l.d,u,v):l.type==='hinge'?R.JointData.revolute(u,v,V(0,0,1)):R.JointData.rope(l.length,u,v);
  const joint=w.createImpulseJoint(j,a,b,true);
  // A V1 scene may contain two distinct pivots between the same bodies.
  // Keep each authored link tied to the individual real revolute joint.
  if(l.type==='hinge')hingeJoints.set(l,joint);
  // An elastic link applies a force; it does not make its two solid ends
  // permeable. Keep the authored hard-joint overlap behavior for rope/hinge.
  joint.setContactsEnabled(spring);
  if(spring){
   // Short anticipation catches the approaching contact before the next
   // spring impulse. Poses, shapes, integration step and the link stay real.
   for(const body of [a,b])if(!body.isFixed())body.setSoftCcdPrediction(.10);
  }
 }
 return {w,all,hingeJoints};
}
const methods={DT,TYPES,V,arr,quat,make,presets,sanitize,build};
if(typeof module==='object'&&module.exports)module.exports=methods;else global.FreePhysics=methods;
})(globalThis);
