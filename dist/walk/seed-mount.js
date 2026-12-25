/* Physical installation of the two original seed observation trays, metres.
 * Reuses the room's open school bench; owns no floor, view, route or solver. */
(function(g,make){'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedMount=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,occupied=new WeakSet(),certified=new WeakSet();
 const L=freeze({x:4.95,z:.78,worldZ:-22.22,hallZ:-23,floorY:0,deckY:.84,width:1,depth:.70,scale:.02});
 const span=['minX','maxX','minZ','maxZ'],keys=['a','b'],tag='scienceSeedTrayMount';
 const EXPECTED=freeze({minX:4.45,maxX:5.45,minZ:-22.57,maxZ:-21.87});
 const HALL='science pavilion',SHELL='Science Hall | limestone natural-history gallery and low octagonal lantern',
  CAMPUS='walk-science-campus',TABLE='force-meter table | open school workbench';
 const CONTACT=.000005,POS=.000002,RAW=.000003,SCALE=.00000001;
 const near=(a,b,e=POS)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 const point=(T)=>new T.Vector3();
 const own=(n,key)=>Object.prototype.hasOwnProperty.call(n,key);
 const translation=(x=0,y=0,z=0,s=1)=>[s,0,0,0,0,s,0,0,0,0,s,0,x,y,z,1];
 const matrix=(n,m,e=POS)=>n?.matrixWorld?.elements.every((v,i)=>near(v,m[i],e));
 const xy=b=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
 const plan=(a,b)=>!!a&&!!b&&span.every(k=>near(a[k],b[k]));
 function under(n,p){if(p)for(let o=n;o;o=o.parent)if(o===p)return true;return false;}
 function sceneOf(n){for(let o=n;o;o=o.parent)if(o.isScene)return o;return null;}
 function shown(n){if(!n)return false;for(let o=n;o;o=o.parent)if(o.visible===false)return false;return true;}
 const drawing=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 const opaque=m=>drawing(m)&&!m.transparent&&m.depthWrite!==false&&(m.opacity??1)>=.999;
 const realMesh=(n,accept=drawing)=>n?.isMesh&&!n.isInstancedMesh&&shown(n)&&
  n.geometry?.getAttribute('position')?.count>0&&[].concat(n.material||[]).some(accept);
 const faceMaterial=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 function officialHall(hall,campus){
  if(!hall?.isGroup||hall.name!==HALL||hall.parent!==campus||!campus?.isGroup||campus.name!==CAMPUS||!sceneOf(campus)||
     !shown(hall)||campus.children.filter(o=>o.name===HALL).length!==1||
     !hall.children.some(o=>o.isGroup&&o.name===SHELL))return false;
  hall.updateWorldMatrix(true,false);
  return matrix(hall,translation(0,0,L.hallZ));
 }
 function officialFloor(T,floor,campus){
  if(!realMesh(floor,opaque)||floor.parent!==campus)return false;
  // The production floor may share a material batch with other stones.
  // Certify the actual 61m slab within that mesh, not its name or overall box.
  const a=floor.geometry.getAttribute('position'),v=point(T),corners=new Set();floor.updateWorldMatrix(true,false);
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(floor.matrixWorld);
   if(!near(Math.abs(v.x),30.5)||!near(Math.abs(v.z),30.5))continue;
   const q=near(v.y,0)?0:near(v.y,-.16)?1:null;
   if(q!==null)corners.add(Math.sign(v.x)+':'+Math.sign(v.z)+':'+q);
   if(corners.size===8)return true;
  }
  return false;
 }
 function shapeBox(T,n){
  return new T.Box3().setFromObject(n,true);
 }
 function originalBox(T,root){
  // Both original cover envelopes count even when the observation exposes
  // only one cover. A standalone background is not mounted at all.
  const b=new T.Box3(),p=point(T);
  root.updateWorldMatrix(true,true);
  root.traverse(n=>{
   if(!n.isMesh)return;
   const a=n.geometry.getAttribute('position');if(!a)return;
   for(let i=0;i<a.count;i++)b.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(n.matrixWorld));
  });
  return b;
 }
 function ray(T,n,x,y,z,sign,accept){
  const cast=new T.Raycaster(new T.Vector3(x,y-sign*.017,z),new T.Vector3(0,sign,0),0,.034);
  return cast.intersectObject(n,false).find(h=>{
   if(!h.face||!accept(faceMaterial(h)))return false;
   // Authentic upper support/underside triangles, not bounds-only or a
   // hit on the wrong side of a decorative plane.
   const normal=h.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(n.matrixWorld));
   return normal.y*sign<-.99;
  });
 }
 const traySoleSamples=freeze([[.14,.13],[.10,-.05],[-.09,.07],[-.05,-.09]].map(freeze));
 const tableSamples=freeze([.28,.5,.72].flatMap(x=>[.28,.5,.72].map(z=>freeze([x-.5,z-.5]))));
 function contacts(T,feet,support,datum,samples,rejectTransparent){
  let n=0,maxGapM=0;const marks=[];
  for(const foot of feet){
   const accept=rejectTransparent?opaque:drawing;
   if(!realMesh(foot,accept))return null;
   const fb=shapeBox(T,foot),c=fb.getCenter(point(T)),s=fb.getSize(point(T)),witness=[];
   if(!near(fb.min.y,datum,CONTACT)||!(s.x>0&&s.z>0&&s.y>.001))return null;
   for(const [u,v] of samples){
    const x=c.x+u*s.x,z=c.z+v*s.z,
      low=ray(T,foot,x,datum,z,1,accept),solid=ray(T,support,x,datum,z,-1,opaque);
    if(!low||!solid||low.object!==foot||solid.object!==support||
       !near(low.point.y,datum,CONTACT)||!near(solid.point.y,datum,CONTACT)||
       !near(low.point.y,solid.point.y,CONTACT))return null;
    maxGapM=Math.max(maxGapM,Math.abs(low.point.y-solid.point.y));n++;
    witness.push(freeze({x,z,footFace:low.faceIndex,supportFace:solid.faceIndex}));
   }
   marks.push(freeze({foot,support,points:freeze(witness)}));
  }
  return {certificate:freeze({feet:feet.length,samples:n,maxGapM}),marks:freeze(marks)};
 }
 function exactDonor(T,k){
  if(!k?.root?.isGroup||k.root.name!=='seed-instrument'||k.root.parent!==null||
     !keys.every(id=>own(k.trays||{},id))||!['applyFrame','setViewDirection','dispose'].every(f=>typeof k[f]==='function'))return null;
  k.root.updateWorldMatrix(true,true);
  if(!matrix(k.root,translation()))return null;
  const feet=[],trayRoots=[],surfaces=[];
  for(const id of keys){
   const a=k.trays[id],o=a?.root;
   if(!o?.isGroup||o.parent!==k.root||o.name!=='tray-'+id||
      !near(o.position.x,(id==='a'?-1:1)*5.91,RAW)||!near(o.position.y,0)||!near(o.position.z,0)||
      !a.floor?.isMesh||a.floor.name!=='clear-bottom-'+id||!under(a.floor,o)||
      !a.cover?.isGroup||a.cover.name!=='vent-cover-'+id||a.cover.parent!==o||
      !a.seeds?.isGroup||a.seeds.name!=='seeds-'+id||a.seeds.parent!==o||
      !Array.isArray(a.feet)||a.feet.length!==4||new Set(a.feet).size!==4)return null;
   const corners=new Set();
   for(const f of a.feet){
    if(!realMesh(f)||f.parent!==o||f.name!=='optical-foot-'+id||f.geometry.type!=='LatheGeometry'||
       f.geometry.parameters?.segments!==40||!near(f.position.y,0,RAW)||
       !near(Math.abs(f.position.x),4.915,RAW)||!near(Math.abs(f.position.z),2.785,RAW))return null;
    const b=shapeBox(T,f);
    if(!near(b.min.y,-.173,RAW)||!near(b.max.y,.33,RAW))return null;
    corners.add(Math.sign(f.position.x)+':'+Math.sign(f.position.z));feet.push(f);
   }
   if(corners.size!==4)return null;
   trayRoots.push(o);surfaces.push(a.floor);
  }
  if(new Set(feet).size!==8||new Set(feet.map(f=>f.geometry)).size!==1||k.root.children.length!==2)return null;
  let invalid=false;
  k.root.traverse(o=>{
   if(o.isLight||o.isCamera||o.isScene||o.isSprite||o.name==='soft-background-shadow')invalid=true;
  });
  return invalid?null:{feet:freeze(feet),trayRoots:freeze(trayRoots),surfaces:freeze(surfaces)};
 }
 function snapshot(nodes){
  const geo=new Map();
  function attr(a){return a?{attribute:a,version:a.version,data:a.array.slice()}:null;}
  const note=nodes.map(n=>{
   n.updateWorldMatrix(true,false);
   const geometry=n.geometry;
   if(geometry&&!geo.has(geometry)){
    geo.set(geometry,{positions:attr(geometry.getAttribute('position')),index:attr(geometry.index)});
   }
   return {n,parent:n.parent,geometry,world:n.matrixWorld.elements.slice()};
  });
  function matches(a,saved,full){
   return saved?!!a&&saved.attribute===a&&saved.version===a.version&&
    (!full||saved.data.length===a.array.length&&saved.data.every((v,i)=>v===a.array[i])):!a;
  }
  return full=>{
   if(!note.every(({n,parent,geometry,world:w})=>{
    n.updateWorldMatrix(true,false);
    return n.parent===parent&&n.geometry===geometry&&shown(n)&&matrix(n,w,SCALE);
   }))return false;
   for(const [geo0,b] of geo)if(!matches(geo0.getAttribute('position'),b.positions,full)||!matches(geo0.index,b.index,full))return false;
   return true;
  };
 }
 function mount(T,hall,{floor,table=g.ScienceForceMeterTable,seedStage=g.SeedLabStage,document=g.document,
   makeCanvas=()=>document?.createElement?.('canvas'),maxAnisotropy=1}={}){
  const campus=hall?.parent,scene=sceneOf(hall);
  if(!T?.Raycaster||!T?.Matrix3||!T?.Box3||!officialHall(hall,campus)||occupied.has(hall)||
     hall.children.some(o=>o.userData?.[tag]===true)||typeof table?.build!=='function'||
     typeof seedStage?.buildApparatus!=='function'||typeof makeCanvas!=='function')return null;
  const floors=campus.children.filter(n=>officialFloor(T,n,campus));
  if(floors.length!==1||floor!==undefined&&floor!==floors[0])return null;
  floor=floors[0];occupied.add(hall);
  let desk,kit,donor,rest,origin,raw,physicalFootprint,accepted,dead=false,result;
  function release(o){if(o)try{o.dispose();}catch(_){}finally{o.root?.removeFromParent();}}
  function dispose(){
   if(dead)return false;
   dead=true;certified.delete(result);
   try{release(kit);}finally{try{release(desk);}finally{occupied.delete(hall);}}
   return true;
  }
  function aligned(full=false){
   if(dead||!rest||!officialHall(hall,campus)||sceneOf(hall)!==scene||!rest(full)||
      desk.root.parent!==hall||kit.root.parent!==desk.root||desk.anchor.parent!==desk.root||floor.parent!==campus||
      !realMesh(floor,opaque)||!realMesh(desk.deck,opaque))return false;
   desk.root.updateWorldMatrix(true,false);kit.root.updateWorldMatrix(true,false);
   return matrix(desk.root,translation(L.x,L.floorY,L.worldZ))&&
    matrix(kit.root,translation(origin.x,origin.y,origin.z,L.scale),SCALE);
  }
  function inspect(){
   if(!aligned(true)||!officialFloor(T,floor,campus)||!plan(desk.collisionBounds(),physicalFootprint))return null;
   const board=shapeBox(T,desk.deck),whole=shapeBox(T,desk.root),shape=originalBox(T,kit.root);
   if(!plan(xy(board),physicalFootprint)||!plan(xy(whole),physicalFootprint)||
      !near(whole.min.y,L.floorY,CONTACT)||!near(board.max.y,L.deckY,CONTACT)||
      !near(shape.min.y,board.max.y,CONTACT))return null;
   const margins=freeze({left:shape.min.x-board.min.x,right:board.max.x-shape.max.x,
    rear:shape.min.z-board.min.z,front:board.max.z-shape.max.z});
   if(!Object.values(margins).every(v=>Number.isFinite(v)&&v>.13))return null;
   const lower=contacts(T,desk.feet,floor,L.floorY,tableSamples,true),
    upper=contacts(T,donor.feet,desk.deck,L.deckY,traySoleSamples,false);
   if(!lower||!upper)return null;
   const proof=freeze({floor:lower.certificate,deck:upper.certificate,scale:L.scale,deskY:L.deckY,deckY:L.deckY,
    rawSoleY:raw.min.y,donorMinY:shape.min.y,donorMaxY:shape.max.y,origin,margins});
   return {proof,upper:upper.marks,lower:lower.marks};
  }
  function verify(){try{return inspect()?.proof??null;}catch(_){return null;}}
  try{
   const d=table.build(T,null,{x:L.x,z:L.z,floorY:L.floorY,yaw:0,floor,seedPorts:true});
   if(!d?.root?.isGroup||d.root.parent!==null||typeof d.dispose!=='function')return null;
   desk=d;
   if(d.root.name!==TABLE||d.floor!==floor||!realMesh(d.deck,opaque)||
      !under(d.deck,d.root)||d.anchor?.parent!==d.root||!near(d.deckHeight,L.deckY)||
      typeof d.collisionBounds!=='function'||!Array.isArray(d.feet)||d.feet.length!==4||
      new Set(d.feet).size!==4||!d.feet.every(f=>realMesh(f,opaque)&&under(f,d.root)))return null;
   d.root.name='seed observation table | open school workbench';d.root.userData[tag]=true;hall.add(d.root);
   physicalFootprint=d.collisionBounds();
   const board=shapeBox(T,d.deck),whole=shapeBox(T,d.root);
   if(!Object.isFrozen(physicalFootprint)||!plan(physicalFootprint,EXPECTED)||!plan(xy(whole),EXPECTED)||
      !plan(xy(board),EXPECTED)||!near(board.max.y,L.deckY)||!near(whole.min.y,L.floorY)||
      !near(d.anchor.getWorldPosition(point(T)).y,L.deckY))return null;
   const fresh=seedStage.buildApparatus({THREE:T,makeCanvas,maxAnisotropy});
   if(!fresh?.root?.isGroup||fresh.root.parent!==null||typeof fresh.dispose!=='function')return null;
   kit=fresh;donor=exactDonor(T,kit);
   if(!donor)return null;
   raw=originalBox(T,kit.root);
   const size=raw.getSize(point(T)),center=raw.getCenter(point(T));
   if(!near(raw.min.y,-.173,RAW)||!near(size.x,22.58,.025)||!near(size.z,8.73,.025)||!near(size.y,2.8735,.025))return null;
   const x=-L.scale*center.x,y=L.deckY-L.scale*raw.min.y,z=-L.scale*center.z;
   origin=freeze({x:L.x+x,y,z:L.worldZ+z});
   kit.root.position.set(x,y,z);kit.root.scale.setScalar(L.scale);desk.root.add(kit.root);
   rest=snapshot([floor,desk.root,desk.deck,desk.anchor,...desk.feet,kit.root,...donor.trayRoots,...donor.surfaces,...donor.feet]);
   const audited=inspect();if(!audited)return null;
   const anchor=desk.anchor;
   function liveCall(f){try{return aligned()&&f()===true;}catch(_){return false;}}
   const stage=freeze({root:kit.root,anchor,trays:kit.trays,getWorldAnchor:()=>anchor.getWorldPosition(point(T)),
    update:frame=>!!frame&&liveCall(()=>kit.applyFrame(frame)),
    setViewDirection:y=>Number.isFinite(y)&&liveCall(()=>kit.setViewDirection(y))});
   const verifiedDesk=freeze({...desk,floor,footprint:physicalFootprint});
   result=freeze({root:desk.root,stationObject:desk.root,desk:verifiedDesk,floor,stage,anchor,physicalFootprint,apparatus:kit,
    certificate:audited.proof,supports:freeze({floor:audited.lower,deck:audited.upper}),verify,dispose});
   certified.add(result);accepted=true;return result;
  }catch(_){return null;}
  finally{if(!accepted)dispose();}
 }
 // Identity only. Call verify() before lending the real supports to a room.
 return freeze({mount,layout:L,isCertified:x=>certified.has(x)});
});
