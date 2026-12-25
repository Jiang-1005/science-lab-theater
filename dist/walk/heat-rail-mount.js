/* Seat the original metre-calibrated heat rail on the actual Science Hall
 * worktop. Furniture/geometry ownership only: no scene owner or navigation. */
(function(g,factory){'use strict';
 const api=factory(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRailMount=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,registered=new WeakSet(),span=['minX','maxX','minZ','maxZ'];
 const L=freeze({hallWorldZ:-23,x:3.60,z:-1.35,worldZ:-24.35,floorY:0,deckY:.86,width:2,depth:1.3,
   donorX:3.50991,donorY:.86378,metresPerDonorUnit:.02});
 const EXPECTED=freeze({minX:2.60,maxX:4.60,minZ:-25,maxZ:-23.70});
 const HALL='science pavilion',SHELL='Science Hall | limestone natural-history gallery and low octagonal lantern',tag='scienceHeatRailMount';
 const EPS=2e-6,CONTACT=5e-6;
 const near=(a,b,e=EPS)=>Number.isFinite(a)&&Math.abs(a-b)<=e;
 function under(child,ancestor){if(!ancestor)return false;for(let p=child;p;p=p.parent)if(p===ancestor)return true;return false;}
 function visible(child){for(let p=child;p;p=p.parent)if(p.visible===false)return false;return true;}
 function sceneOf(node){for(let p=node;p;p=p.parent)if(p.isScene)return p;return null;}
 const opaque=m=>Boolean(m&&m.visible!==false&&m.transparent!==true&&(m.opacity??1)>0);
 const solid=n=>n?.isMesh&&visible(n)&&[].concat(n.material||[]).filter(Boolean).some(opaque);
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const bounds=(T,n)=>new T.Box3().setFromObject(n,true);
 const plan=b=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
 const samePlan=(a,b)=>Boolean(a&&b&&span.every(k=>near(a[k],b[k])));
 const zero=v=>v&&near(v.x,0)&&near(v.y,0)&&near(v.z,0);
 function hallValid(hall,campus){
  if(!hall?.isGroup||hall.name!==HALL||hall.parent!==campus||!campus?.isGroup||campus.name!=='walk-science-campus'||
     !visible(hall)||!sceneOf(campus)||campus.children.filter(n=>n.name===HALL).length!==1||
     !hall.children.some(n=>n.isGroup&&n.name===SHELL))return false;
  hall.updateWorldMatrix(true,false);
  const world=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,L.hallWorldZ,1];
  return hall.matrixWorld.elements.every((x,i)=>near(x,world[i]));
 }
 function actualFloor(T,floor,campus){
  if(!solid(floor)||floor.parent!==campus||floor.isInstancedMesh)return false;
  const a=floor.geometry?.getAttribute('position');if(!a?.count)return false;
  // The original 61 × .16 × 61 m world floor may have been consolidated into
  // a surface batch. The darker Science Hall slab ends 9 mm below this plane.
  const v=new T.Vector3(),corners=new Set();floor.updateWorldMatrix(true,false);
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(floor.matrixWorld);
   if(!near(Math.abs(v.x),30.5)||!near(Math.abs(v.z),30.5))continue;
   const y=near(v.y,0)?'top':near(v.y,-.16)?'base':null;
   if(y)corners.add(Math.sign(v.x)+':'+Math.sign(v.z)+':'+y);
   if(corners.size===8)return true;
  }
  return false;
 }
 function first(T,object,x,y,z,sign,far){
  const r=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,sign,0),0,far);
  return r.intersectObject(object,false).find(h=>solid(h.object)&&opaque(material(h)));
 }
 function seated(T,list,support){
  let samples=0,worst=0;
  if(!solid(support)||new Set(list).size!==list.length)return null;
  for(const foot of list){
   if(!solid(foot))return null;
   const a=bounds(T,foot),w=a.max.x-a.min.x,d=a.max.z-a.min.z;
   if(!(w>.002&&d>.002&&a.max.y-a.min.y>.001))return null;
   let hits=0;const wx=new Set(),wz=new Set();
   for(const i of [.26,.5,.74])for(const j of [.26,.5,.74]){
    const x=a.min.x+i*w,z=a.min.z+j*d;
    const sole=first(T,foot,x,a.min.y-.02,z,1,.04);
    if(!sole)continue;
    const top=first(T,support,x,a.min.y+.028,z,-1,.056);
    if(!top||!near(sole.point.y,top.point.y,CONTACT))return null;
    worst=Math.max(worst,Math.abs(sole.point.y-top.point.y));hits++;wx.add(i);wz.add(j);
   }
   if(hits<4||wx.size<2||wz.size<2)return null;
   samples+=hits;
  }
  return freeze({feet:list.length,samples,maxGapM:worst});
 }
 function pristine(group){
  return group?.isGroup&&group.parent===null&&zero(group.position)&&near(group.quaternion.x,0)&&near(group.quaternion.y,0)&&
   near(group.quaternion.z,0)&&near(Math.abs(group.quaternion.w),1)&&[group.scale.x,group.scale.y,group.scale.z].every(v=>near(v,1));
 }
 function mount(T,hall,{floor,document=g.document,table=g.ScienceHeatTable,stage=g.HeatRailStage,
   core=g.HeatRailCore,evidence=g.HeatRailEvidence}={}){
  const campus=hall?.parent;
  if(!T?.Box3||!T?.Raycaster||!hallValid(hall,campus)||registered.has(hall)||hall.children.some(n=>n.userData?.[tag]===true)||
    typeof table?.build!=='function'||
    typeof stage?.buildApparatus!=='function'||!near(stage.WORLD_PER_M,1/L.metresPerDonorUnit)||!core?.DEFAULTS||
    core.POSITIONS?.[0]!==0||!near(core.POSITIONS?.at(-1),.22)||typeof core.solve!=='function'||typeof core.sample!=='function'||
    typeof evidence?.reading!=='function'||typeof evidence?.thermalColor!=='function')return null;
  if(floor===undefined){
   const choices=campus.children.filter(o=>actualFloor(T,o,campus));if(choices.length!==1)return null;floor=choices[0];
  }else if(!actualFloor(T,floor,campus))return null;
  registered.add(hall);
  let base,apparatus,physicalFootprint,deskProof,certificate,installed=false,dead=false;
  const removeOwned=part=>{if(part){try{part.dispose();}catch(_){}finally{part.root.removeFromParent();}}};
  function dispose(){
   if(dead)return;
   dead=true;
   try{removeOwned(apparatus);}finally{try{removeOwned(base);}finally{registered.delete(hall);}}
  }
  function mapped(){
   if(dead||!hallValid(hall,campus)||floor.parent!==campus||!solid(floor)||base?.root.parent!==hall||apparatus?.root.parent!==base.root||
      !visible(apparatus.root)||!under(base.deck,base.root))return false;
   const shift=base.root.getWorldPosition(new T.Vector3()),pos=apparatus.root.getWorldPosition(new T.Vector3());
   const m=apparatus.root.matrixWorld.elements,s=L.metresPerDonorUnit;
   return near(shift.x,L.x)&&near(shift.y,L.floorY)&&near(shift.z,L.worldZ)&&near(pos.x,L.donorX)&&near(pos.y,L.donorY)&&near(pos.z,L.worldZ)&&
    [s,0,0,0,0,s,0,0,0,0,s,0].every((v,i)=>near(m[i],v,1e-8));
  }
  let donorFeet,anchors,probeRoots,rails;
  function proof(){
   if(!mapped()||!actualFloor(T,floor,campus)||!base.feet.every(f=>under(f,base.root))||!donorFeet.every(f=>under(f,apparatus.root)))return null;
   const work=bounds(T,base.deck),kit=bounds(T,apparatus.root);
   const railFits=r=>{if(!solid(r)||!under(r,apparatus.root))return false;const b=bounds(T,r);return near(b.min.x,L.donorX)&&near(b.max.x,L.donorX+.22);};
   if(!near(work.max.y,L.deckY)||!samePlan(plan(work),physicalFootprint)||!samePlan(plan(bounds(T,base.root)),physicalFootprint)||
     !samePlan(base.collisionBounds(),physicalFootprint)||
     !near(kit.min.y,work.max.y,CONTACT)||kit.min.x<work.min.x||kit.max.x>work.max.x||kit.min.z<work.min.z||kit.max.z>work.max.z||
     !rails.every(railFits)||
     !Object.values(anchors).every(a=>under(a,apparatus.root)&&visible(a)))return null;
   const deck=seated(T,donorFeet,base.deck),floorContact=seated(T,base.feet,floor);
   if(!deck||!floorContact)return null;
   return freeze({deck,floor:floorContact,deckY:work.max.y,donorMinY:kit.min.y,
    modelOriginX:L.donorX,modelOriginY:L.donorY,modelOriginZ:L.worldZ,scale:L.metresPerDonorUnit});
  }
  function inputs(q,frame){
   return q?.ok===true&&q.positions===core.POSITIONS&&frame?.ok===true&&Number.isFinite(frame.t)&&frame.t>=0&&frame.t<=120&&
    q.a?.dist===frame.a?.xM&&q.b?.dist===frame.b?.xM;
  }
  function update(q,frame){
   if(frame===undefined&&q?.solution){frame=q.frame;q=q.solution;}
   if(!mapped()||!inputs(q,frame))return false;
   return apparatus.update(q,frame)===true;
  }
  try{
   // Accept only freshly returned detached objects; never claim/dispose a
   // teacher's already mounted furniture or a standalone renderer's rig.
   const t=table.build(T,null,{x:L.x,z:L.z,floorY:L.floorY,yaw:0});
   if(!t?.root?.isGroup||t.root.parent!==null||t.root===hall||typeof t.dispose!=='function')return null;
   base=t;
   if(!solid(base.deck)||!under(base.deck,base.root)||!Array.isArray(base.feet)||base.feet.length!==4||new Set(base.feet).size!==4||
     !base.feet.every(f=>solid(f)&&under(f,base.root))||!near(base.deckHeight,L.deckY)||typeof base.collisionBounds!=='function')return null;
   base.root.userData[tag]=true;hall.add(base.root);base.root.updateWorldMatrix(true,true);
   const fullBounds=bounds(T,base.root),deckBounds=bounds(T,base.deck),source=base.collisionBounds();
   if(!samePlan(plan(fullBounds),EXPECTED)||!samePlan(plan(deckBounds),EXPECTED)||!samePlan(source,EXPECTED)||
     !near(fullBounds.min.y,L.floorY)||!near(deckBounds.max.y,L.deckY))return null;
   physicalFootprint=freeze(plan(deckBounds));
   const kit=stage.buildApparatus({THREE:T,document,positions:core.POSITIONS,reading:evidence.reading,thermalColor:evidence.thermalColor,nativeRulerNearFace:true,nativeBathDial:true});
   if(!kit?.root?.isGroup||kit.root.parent!==null||kit.root===base.root||typeof kit.dispose!=='function')return null;
   apparatus=kit;
   if(!pristine(kit.root)||kit.root.name!=='heat-rail-rig'||typeof kit.accepts!=='function'||typeof kit.update!=='function')return null;
   donorFeet=[];let forbidden=false;
   kit.root.traverse(n=>{
    if(n.isLight||n.isScene||n.isCamera||n.name==='heat-rail-soft-shadow')forbidden=true;
    if(n.isMesh){n.userData.keepInstanceTransform=true;if(n.name==='heat-rail-bench-rubber-foot')donorFeet.push(n);}
   });
   if(forbidden||donorFeet.length!==8||new Set(donorFeet).size!==8)return null;
   anchors=kit.anchors;probeRoots=kit.probeRoots;
   if(!anchors||!probeRoots||!['A','B','readout-A','readout-B','contact-A','contact-B','boundary'].every(k=>under(anchors[k],kit.root))||
     anchors.A!==probeRoots.A||anchors.B!==probeRoots.B||!under(anchors['contact-A'],probeRoots.A)||!under(anchors['contact-B'],probeRoots.B)||
     !anchors['contact-A'].userData.isContactTip||!anchors['contact-B'].userData.isContactTip)return null;
   rails=['A','B'].map(id=>kit.root.getObjectByName('heat-rail-metal-'+id));
   kit.root.position.set(L.donorX-L.x,L.donorY,0);kit.root.scale.setScalar(L.metresPerDonorUnit);base.root.add(kit.root);
   const q=core.solve(core.DEFAULTS),f=core.sample(q,0);
   if(!update(q,f))return null;
   base.root.updateWorldMatrix(true,true);
   if(!['A','B'].every((k,i)=>{
    const p=anchors['contact-'+k].getWorldPosition(new T.Vector3()),other=(i===0?f.a:f.b);
    return near(p.x,L.donorX+other.xM)&&Math.sign(p.z-L.worldZ)===(k==='A'?1:-1);
   }))return null;
   certificate=proof();if(!certificate)return null;
   const anchor=anchors.boundary;
   const boundStage=freeze({root:kit.root,anchor,anchors,probeRoots,
    getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),update});
   deskProof=freeze({...base,floor,footprint:physicalFootprint,
     apparatus:freeze({root:kit.root,feet:freeze(donorFeet.map(foot=>freeze({foot,support:base.deck})))})});
   installed=true;
   return freeze({root:base.root,stationObject:base.root,desk:deskProof,floor,physicalFootprint,
    apparatus:kit,anchors,probeRoots,anchor,stage:boundStage,certificate,verify:proof,dispose});
  }catch(_){return null;}
  finally{if(!installed)dispose();}
 }
 return freeze({mount,layout:L});
});
