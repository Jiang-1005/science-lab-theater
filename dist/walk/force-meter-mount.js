/* Fit the one original metre-scaled force meter on the real west worktop.
 * Certifies tabletop/floor contacts only. No renderer, new floor or routing. */
(function(g,make){'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterMount=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,registered=new WeakSet(),certified=new WeakSet(),PI=Math.PI,TAU=2*PI;
 const L=freeze({x:-5.05,z:.40,worldZ:-22.60,hallZ:-23,floorY:0,deckY:.84,width:1,depth:.70,scale:.02});
 const span=['minX','maxX','minZ','maxZ'],expected=freeze({minX:-5.55,maxX:-4.55,minZ:-22.95,maxZ:-22.25});
 const HALL='science pavilion',SHELL='Science Hall | limestone natural-history gallery and low octagonal lantern',
  CAMPUS='walk-science-campus',TABLE='force-meter table | open school workbench',tag='scienceForceMeterMount';
 // These four centres identify authored patches, not replacement colliders.
 // The low edge and actual loading height are taken from source triangles.
 const seats=freeze([-10.98,11.89].flatMap(x=>[-6.97,6.97].map(z=>freeze([x,z]))));
 const EPS=2e-6,CONTACT=5e-6,RIDGE=2e-6,MODELY=-12.675376892089844;
 const near=(a,b,e=EPS)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 function under(child,ancestor){if(!ancestor)return false;for(let p=child;p;p=p.parent)if(p===ancestor)return true;return false;}
 function shown(child){for(let p=child;p;p=p.parent)if(p.visible===false)return false;return true;}
 function sceneIn(node){for(let p=node;p;p=p.parent)if(p.isScene)return p;return null;}
 const opaque=m=>!!m&&m.visible!==false&&m.transparent!==true&&(m.opacity??1)>=.999&&m.depthWrite!==false&&m.colorWrite!==false;
 const mat=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const mesh=n=>n?.isMesh&&!n.isInstancedMesh&&shown(n)&&[].concat(n.material||[]).some(opaque);
 const bounds=(T,n)=>new T.Box3().setFromObject(n,true);
 const footprint=b=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
 const samePlan=(a,b)=>!!a&&!!b&&span.every(k=>near(a[k],b[k]));
 const world=n=>n.matrixWorld.elements;
 const sameMatrix=(n,v,e=EPS)=>world(n).every((o,i)=>near(o,v[i],e));
 const translation=(x=0,y=0,z=0,s=1)=>[s,0,0,0,0,s,0,0,0,0,s,0,x,y,z,1];
 function hallValid(hall,campus){
  if(!hall?.isGroup||hall.name!==HALL||hall.parent!==campus||!campus?.isGroup||campus.name!==CAMPUS||
     !shown(hall)||!sceneIn(campus)||campus.children.filter(k=>k.name===HALL).length!==1||
     !hall.children.some(o=>o.isGroup&&o.name===SHELL))return false;
  hall.updateWorldMatrix(true,false);
  return sameMatrix(hall,translation(0,0,L.hallZ));
 }
 function officialFloor(T,floor,campus){
  if(!mesh(floor)||floor.parent!==campus)return false;
  const pos=floor.geometry.getAttribute('position');if(!pos?.count)return false;
  const q=new T.Vector3(),corners=new Set();floor.updateWorldMatrix(true,false);
  for(let i=0;i<pos.count;i++){
   q.fromBufferAttribute(pos,i).applyMatrix4(floor.matrixWorld);
   if(!near(Math.abs(q.x),30.5)||!near(Math.abs(q.z),30.5))continue;
   const layer=near(q.y,0)?0:near(q.y,-.16)?1:null;
   if(layer!==null)corners.add([Math.sign(q.x),Math.sign(q.z),layer].join('|'));
   if(corners.size===8)return true;
  }
  return false;
 }
 function hit(T,on,x,y,z,sign,far){
  const r=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,sign,0),0,far);
  return r.intersectObject(on,false).find(h=>mesh(h.object)&&opaque(mat(h)));
 }
 function onFloor(T,feet,floor){
  let samples=0,maxGapM=0;const quadrants=new Set();
  for(const f of feet){
   if(!mesh(f))return null;
   const b=bounds(T,f),p=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());
   if(!near(b.min.y,L.floorY,CONTACT)||s.x<.008||s.z<.008||s.y<.002||Math.abs(p.x-L.x)<.12||Math.abs(p.z-L.worldZ)<.10)return null;
   quadrants.add(Math.sign(p.x-L.x)+':'+Math.sign(p.z-L.worldZ));
   let hits=0;const xs=new Set(),zs=new Set();
   for(const u of [.28,.5,.72])for(const v of [.28,.5,.72]){
    const x=b.min.x+u*s.x,z=b.min.z+v*s.z;
    const low=hit(T,f,x,-.019,z,1,.04),top=hit(T,floor,x,.025,z,-1,.049);
    if(!low||!top||!near(low.point.y,top.point.y,CONTACT)||!near(top.point.y,L.floorY,CONTACT))return null;
    maxGapM=Math.max(maxGapM,Math.abs(low.point.y-top.point.y));hits++;xs.add(u);zs.add(v);
   }
   if(hits<4||xs.size<2||zs.size<2)return null;
   samples+=hits;
  }
  return quadrants.size===4?freeze({feet:feet.length,samples,maxGapM}):null;
 }
 function solidsBox(T,root){
  const out=new T.Box3(),v=new T.Vector3();
  root.updateWorldMatrix(true,true);root.traverseVisible(o=>{
   if(!mesh(o))return;
   const p=o.geometry.getAttribute('position');if(!p)return;
   for(let i=0;i<p.count;i++)out.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
  });
  return out;
 }
 function point(T,object,i){
  return new T.Vector3().fromBufferAttribute(object.geometry.getAttribute('position'),i).applyMatrix4(object.matrixWorld);
 }
 function discover(T,deck){
  const candidates=[];deck.updateWorldMatrix(true,true);
  deck.traverseVisible(o=>{if(mesh(o)&&o.geometry.index&&o.geometry.getAttribute('position')?.count)candidates.push(o);});
  // These children may already be material-batched by the original factory.
  // Identification never changes the node tree or expresses a sole as a new mesh.
  const result=[];
  for(const [x,z] of seats){
   const inPatch=p=>Math.hypot(p.x-x,p.z-z)<.80;
   let f=null,low=Infinity;
   for(const o of candidates){
    const p=o.geometry.getAttribute('position'),v=new T.Vector3();
    for(let k=0;k<p.count;k++){
     v.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld);
     if(v.y<low&&inPatch(v)){low=v.y;f=o;}
    }
   }
   if(!f||!near(low,MODELY,RIDGE))return null;
   const seams=new Map(),index=f.geometry.index;
   for(let i=0;i<index.count;i+=3){
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],p=ids.map(id=>point(T,f,id));
    const min=p.map((v,i)=>near(v.y,low,RIDGE)&&inPatch(v)?i:null).filter(i=>i!==null);
    if(min.length!==2)continue;
    const q=p[0],n=p[1].clone().sub(q).cross(p[2].clone().sub(q)).normalize();
    if(n.y>-.75)continue;
    const other=[0,1,2].find(k=>!min.includes(k)),ridge=p[min[0]].clone().lerp(p[min[1]],.5);
    const radius=Math.hypot(ridge.x-x,ridge.z-z);
    if(radius<.55||radius>.72)continue;
    const sector=Math.floor(((Math.atan2(ridge.z-z,ridge.x-x)+PI/16+TAU)%TAU)*8/TAU);
    if(!seams.has(sector))seams.set(sector,freeze({ids:freeze(ids),edge:freeze(min),other,face:i/3}));
   }
   if(seams.size!==8)return null;
   result.push(freeze({mesh:f,geometry:f.geometry,index,drawnMin:low,center:freeze([x,z]),triangles:freeze([...seams.values()])}));
  }
  return freeze(result);
 }
 function onDeck(T,patches,deck,root){
  if(!mesh(deck)||patches.length!==4)return null;
  let maxGapM=0,maxTriangleProbeLiftM=0,exactRidgeRays=0,interiorRays=0;
  for(const patch of patches){
   const f=patch.mesh;
   if(!mesh(f)||!under(f,root)||f.geometry!==patch.geometry||f.geometry.index!==patch.index)return null;
   for(const {ids,edge,other,face} of patch.triangles){
    if(ids.some((id,j)=>id!==patch.index.getX(face*3+j)))return null;
    const p=ids.map(i=>point(T,f,i)),ridge=p[edge[0]].clone().lerp(p[edge[1]],.5),
      inside=ridge.clone().lerp(p[other],.015);
    // On a rounded sole there is no flat centre to sample. A true edge ray
    // checks the lowest annular ridge, a distinct interior ray verifies the
    // actual indexed triangle has usable nonzero area on its underside.
    const a=hit(T,f,ridge.x,ridge.y-.018,ridge.z,1,.036),
      b=hit(T,deck,ridge.x,ridge.y+.025,ridge.z,-1,.05),
      c=hit(T,f,inside.x,inside.y-.018,inside.z,1,.036);
    if(!a||!b||!c||!near(a.point.y,ridge.y,1e-7)||!near(b.point.y,L.deckY,CONTACT)||
       !near(a.point.y,b.point.y,CONTACT)||c.faceIndex!==face||!near(c.point.y,inside.y,1e-7))return null;
    const lift=c.point.y-b.point.y;
    if(!(lift>0&&lift<=CONTACT*2))return null; // expected oblique triangle witness, not a reported gap
    maxGapM=Math.max(maxGapM,Math.abs(a.point.y-b.point.y));maxTriangleProbeLiftM=Math.max(maxTriangleProbeLiftM,lift);
    exactRidgeRays++;interiorRays++;
   }
  }
  return freeze({feet:patches.length,samples:exactRidgeRays,exactRidgeRays,interiorRays,maxGapM,maxTriangleProbeLiftM,
    sourceMeshes:new Set(patches.map(p=>p.mesh)).size});
 }
 function mount(T,hall,{floor,table=g.ScienceForceMeterTable,stage=g.ForceMeterStage,core=g.ForceMeterCore,
   document=g.document,makeCanvas=()=>document?.createElement?.('canvas'),maxAnisotropy=1}={}){
  const campus=hall?.parent;
  if(!T?.Raycaster||!T?.Box3||!hallValid(hall,campus)||registered.has(hall)||
     hall.children.some(p=>p.userData?.[tag]===true)||typeof table?.build!=='function'||
     typeof stage?.buildApparatus!=='function'||typeof core?.initial!=='function'||typeof core?.solve!=='function'||
     typeof makeCanvas!=='function')return null;
  const choices=campus.children.filter(n=>officialFloor(T,n,campus));if(choices.length!==1)return null;
  if(floor===undefined)floor=choices[0];else if(floor!==choices[0])return null;
  registered.add(hall);
  let desk,kit,patches,anchors,physicalFootprint,origin,measured,certificate,result,installed=false,dead=false;
  function release(p){
   if(p)try{p.dispose();}catch(_){}finally{p.root.removeFromParent();}
  }
  function dispose(){
   if(dead)return;
   dead=true;certified.delete(result);try{release(kit);}finally{try{release(desk);}finally{registered.delete(hall);}}
  }
  function mapped(){
   if(dead||!hallValid(hall,campus)||!mesh(floor)||floor.parent!==campus||desk?.root.parent!==hall||
      kit?.root.parent!==desk.root||!shown(kit.root)||!under(desk.deck,desk.root))return false;
   kit.root.updateWorldMatrix(true,false);
   return sameMatrix(desk.root,translation(L.x,L.floorY,L.worldZ))&&
      sameMatrix(kit.root,translation(origin.x,origin.y,origin.z,L.scale),1e-8);
  }
  function verify(){
   if(!mapped()||!officialFloor(T,floor,campus)||!desk.feet.every(n=>under(n,desk.root))||
      !Object.values(anchors).every(n=>shown(n)&&under(n,kit.root)))return null;
   const board=bounds(T,desk.deck),current=solidsBox(T,kit.root);
   if(!near(board.max.y,L.deckY)||!samePlan(footprint(board),physicalFootprint)||
      !samePlan(footprint(bounds(T,desk.root)),physicalFootprint)||!samePlan(desk.collisionBounds(),physicalFootprint)||
      !near(current.min.y,board.max.y,CONTACT)||current.min.x<=board.min.x||current.max.x>=board.max.x||
      current.min.z<=board.min.z||current.max.z>=board.max.z)return null;
   const f=onFloor(T,desk.feet,floor),d=onDeck(T,patches,desk.deck,kit.root);
   if(!f||!d)return null;
   return freeze({floor:f,deck:d,deckY:board.max.y,donorMinY:current.min.y,donorMaxY:current.max.y,rawSoleY:measured.min.y,
    modelOriginX:origin.x,modelOriginY:origin.y,modelOriginZ:origin.z,scale:L.scale,
    margins:freeze({left:current.min.x-board.min.x,right:board.max.x-current.max.x,
      back:current.min.z-board.min.z,front:board.max.z-current.max.z})});
  }
  try{
   const t=table.build(T,null,{x:L.x,z:L.z,floorY:L.floorY,yaw:0});
   if(!t?.root?.isGroup||t.root.parent!==null||t.root===hall||typeof t.dispose!=='function')return null;
   desk=t;
   if(t.root.name!==TABLE||!mesh(t.deck)||!under(t.deck,t.root)||!under(t.anchor,t.root)||
      !Array.isArray(t.feet)||t.feet.length!==4||new Set(t.feet).size!==4||
      !t.feet.every(f=>mesh(f)&&under(f,t.root))||!near(t.deckHeight,L.deckY)||typeof t.collisionBounds!=='function')return null;
   t.root.userData[tag]=true;hall.add(t.root);t.root.updateWorldMatrix(true,true);
   const work=bounds(T,t.deck),overall=bounds(T,t.root);
   if(!samePlan(footprint(work),expected)||!samePlan(footprint(overall),expected)||
      !samePlan(t.collisionBounds(),expected)||!near(overall.min.y,L.floorY)||!near(work.max.y,L.deckY))return null;
   physicalFootprint=freeze(footprint(work));
   if(!onFloor(T,t.feet,floor))return null;
   const fresh=stage.buildApparatus({THREE:T,core,makeCanvas,maxAnisotropy});
   if(!fresh?.root?.isGroup||fresh.root.parent!==null||fresh.root===hall||fresh.root===desk.root||typeof fresh.dispose!=='function')return null;
   kit=fresh;kit.root.updateWorldMatrix(true,true);
   if(kit.root.name!=='apparatus'||!sameMatrix(kit.root,translation())||
      !under(kit.parts?.deck,kit.root)||typeof kit.update!=='function'||typeof kit.preview!=='function')return null;
   let blocked=false;
   kit.root.traverse(n=>{
    if(n.isLight||n.isScene||n.isCamera)blocked=true;
    if(n.isMesh)n.userData.keepInstanceTransform=true;
   });
   anchors=kit.anchors;
   if(blocked||!anchors||!['zero','hook','tray','payload','needle','scale'].every(k=>under(anchors[k],kit.root))||
      anchors.hook.name!=='hook'||anchors.tray.name!=='tray'||anchors.zero.name!=='zero-grip'||
      anchors.payload.name!=='knurled-weight'||!kit.update(core.solve(core.initial())))return null;
   patches=discover(T,kit.parts.deck);
   if(!patches)return null;
   measured=solidsBox(T,kit.root);
   if(!near(measured.min.y,MODELY,RIDGE)||!patches.every(r=>near(r.drawnMin,measured.min.y,RIDGE)))return null;
   const mid=measured.getCenter(new T.Vector3()),s=L.scale;
   // Centre the existing rigid model in XZ; height is the measured minimum
   // original material ridge, never the empty centre of a rounded sole.
   const dx=-s*mid.x,dy=L.deckY-s*measured.min.y,dz=-s*mid.z;
   origin=freeze({x:L.x+dx,y:dy,z:L.worldZ+dz});
   kit.root.position.set(dx,dy,dz);kit.root.scale.setScalar(s);desk.root.add(kit.root);
   certificate=verify();if(!certificate)return null;
   const anchor=desk.anchor;
   const boundStage=freeze({root:kit.root,anchors,anchor,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
    update:(q,opt)=>mapped()&&kit.update(q,opt)===true,preview:opt=>mapped()&&kit.preview(opt)===true,
    handlePosition:kit.handlePosition,readingRisk:kit.readingRisk,get placement(){return kit.placement;}});
   const donorFeet=freeze(patches.map(f=>freeze({foot:f.mesh,support:desk.deck,centreInDonor:f.center,
    sectorCount:f.triangles.length,materialBatch:true})));
   const deskProof=freeze({...desk,floor,footprint:physicalFootprint,apparatus:freeze({root:kit.root,feet:donorFeet})});
   result=freeze({root:desk.root,stationObject:desk.root,desk:deskProof,floor,physicalFootprint,apparatus:kit,stage:boundStage,
    anchor,anchors,certificate,verify,dispose});
   certified.add(result);installed=true;return result;
  }catch(_){return null;}
  finally{if(!installed)dispose();}
 }
 // Identity check first; callers must still run verify() to rule out physical drift.
 return freeze({mount,layout:L,isCertified:mount=>certified.has(mount)});
});
