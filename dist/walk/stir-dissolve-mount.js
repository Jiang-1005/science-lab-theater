/* Installs the original detached stirring comparison, in metres, on one
 * real west-rear Science Gallery worktop. No routing, controls or renderer. */
(function(g,make){
 'use strict';const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirDissolveMount=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,occupied=new WeakSet(),certified=new WeakSet();
 const L=freeze({x:-4.95,z:-2.65,worldZ:-25.65,hallZ:-23,floorY:0,deckY:.84,width:1,depth:.70,scale:.05,
   yaw:Math.PI/2,seat:freeze({x:-3.83,z:-2.65})});
 const footprint=freeze({minX:-5.30,maxX:-4.60,minZ:-26.15,maxZ:-25.15});
 const keys=['a','b'],fields=['minX','maxX','minZ','maxZ'],eps=2e-6,contact=5e-6,
  tag='scienceStirDissolvePhysicalMount',rigName='stir-dissolve-rig',
  hallName='science pavilion',campusName='walk-science-campus',
  shell='Science Hall | limestone natural-history gallery and low octagonal lantern',
  tableName='force-meter table | open school workbench';
 const near=(a,b,e=eps)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 const rect=b=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
 const agrees=(a,b)=>!!a&&!!b&&fields.every(k=>near(a[k],b[k]));
 const row=(x,y,z,s=1,rotate=false)=>rotate?
   [0,0,-s,0,0,s,0,0,s,0,0,0,x,y,z,1]:[s,0,0,0,0,s,0,0,0,0,s,0,x,y,z,1];
 function pose(o,p,tol=eps){o.updateWorldMatrix(true,false);return o.matrixWorld.elements.every((v,i)=>near(v,p[i],tol));}
 function under(o,root){if(root)for(;o;o=o.parent)if(o===root)return true;return false;}
 function sceneOf(o){for(;o;o=o.parent)if(o.isScene)return o;return null;}
 function shown(o){if(!o)return false;for(;o;o=o.parent)if(o.visible===false)return false;return true;}
 const paints=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 const opaque=m=>paints(m)&&!m.transparent&&m.depthWrite!==false&&(m.opacity??1)>=.999;
 function mesh(o,condition=paints,needVisible=true){
  return o?.isMesh&&!o.isInstancedMesh&&(!needVisible||shown(o))&&o.geometry?.getAttribute?.('position')?.count>0&&
   [].concat(o.material||[]).some(condition);
 }
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const box=(T,o)=>new T.Box3().setFromObject(o,true);
 function hallOK(hall,campus){
  return hall?.isGroup&&hall.name===hallName&&hall.parent===campus&&campus?.isGroup&&campus.name===campusName&&
   !!sceneOf(campus)&&shown(hall)&&campus.children.filter(n=>n.name===hallName).length===1&&
   hall.children.some(n=>n.isGroup&&n.name===shell)&&pose(hall,row(0,0,L.hallZ));
 }
 function floorOK(T,floor,campus){
  if(!mesh(floor,opaque)||floor.parent!==campus)return false;
  // The 61m original slab may have been merged with visibly taller stone.
  // Verify the eight original corners at the two floor planes, not maxY.
  const a=floor.geometry.getAttribute('position'),v=new T.Vector3(),seen=new Set();
  floor.updateWorldMatrix(true,false);
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(floor.matrixWorld);
   if(!near(Math.abs(v.x),30.5)||!near(Math.abs(v.z),30.5))continue;
   const y=near(v.y,0)?0:near(v.y,-.16)?1:null;
   if(y!==null)seen.add(Math.sign(v.x)+':'+Math.sign(v.z)+':'+y);
   if(seen.size===8)return true;
  }
  return false;
 }
 const samples=freeze([[.10,.075],[-.13,-.085],[.11,-.084],[-.09,.13]].map(freeze));
 function vertical(T,obj,x,y,z,sign){
  const cast=new T.Raycaster(new T.Vector3(x,y-.019*sign,z),new T.Vector3(0,sign,0),0,.038),
    normal=new T.Matrix3().getNormalMatrix(obj.matrixWorld);
  return cast.intersectObject(obj,false).find(h=>h.face&&opaque(material(h))&&
   h.face.normal.clone().applyNormalMatrix(normal).y*sign<-.99);
 }
 function contacts(T,feet,support,y){
  if(!mesh(support,opaque))return null;
  let maxGapM=0;const marks=[];
  for(const foot of feet){
   if(!mesh(foot,opaque))return null;
   const b=box(T,foot),p=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),points=[];
   if(!near(b.min.y,y,contact)||s.x<=.001||s.z<=.001||s.y<=.001)return null;
   for(const [u,v] of samples){
    const x=p.x+u*s.x,z=p.z+v*s.z,a=vertical(T,foot,x,y,z,1),b0=vertical(T,support,x,y,z,-1);
    if(!a||!b0||a.object!==foot||b0.object!==support||
       !near(a.point.y,y,contact)||!near(b0.point.y,y,contact)||!near(a.point.y,b0.point.y,contact))return null;
    maxGapM=Math.max(maxGapM,Math.abs(a.point.y-b0.point.y));
    points.push(freeze({x,z,footFace:a.faceIndex,supportFace:b0.faceIndex}));
   }
   marks.push(freeze({foot,support,points:freeze(points)}));
  }
  return {proof:freeze({feet:feet.length,samples:feet.length*samples.length,maxGapM}),marks:freeze(marks)};
 }
 function originalBearing(T,o){
  if(!mesh(o,opaque)||o.geometry.type!=='LatheGeometry'||o.geometry.parameters?.segments!==28||
     !near(o.position.x,0)||!near(o.position.y,5.95)||!near(o.position.z,0))return false;
  o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,sz=b.getSize(new T.Vector3());
  if(!near(sz.x,.402)||!near(sz.y,.291)||!near(sz.z,.402))return false;
  // Certify the real stationary annulus on the detached original, not a tag
  // or a same-size plugged object. Probe both bore diameters and both ends.
  o.updateWorldMatrix(true,false);
  const world=(x,y,z)=>o.localToWorld(new T.Vector3(x,y,z));
  const hits=(a,b)=>{
   const d=b.clone().sub(a),length=d.length();
   return new T.Raycaster(a,d.normalize(),0,length).intersectObject(o,false);
  };
  for(const [h,r] of [[-.10,.151],[.09,.088]])for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const c=world(0,h,0),edge=world(.25*x,h,.25*z),inner=hits(c,edge)[0],outer=hits(edge,c)[0];
   if(!inner||!outer||!opaque(material(inner))||!opaque(material(outer))||
      !near(c.distanceTo(inner.point),r)||!near(c.distanceTo(outer.point),.201))return false;
  }
  for(const [x,z] of [[0,0],[.026,.017]]){
   const a=world(x,-.18,z),b=world(x,.18,z);
   if(hits(a,b).length||hits(b,a).length)return false;
  }
  return true;
 }
 function original(T,kit){
  if(!kit?.root?.isGroup||kit.root.parent!==null||kit.root.name!==rigName||!pose(kit.root,row(0,0,0))||
     typeof kit.dispose!=='function'||typeof kit.applyFrame!=='function'||!Object.isFrozen(kit.stations)||
     !Array.isArray(kit.feet)||kit.feet.length!==6||new Set(kit.feet).size!==6||kit.frame!==null)return null;
  const bench=kit.root.children.find(n=>n.name==='stir-dissolve-open-bench'),soles=new Set();
  let unsupported=false;
  kit.root.traverse(n=>{if(n.isCamera||n.isScene||n.isLight||n.isSprite||n.name==='stir-dissolve-soft-shadow')unsupported=true;});
  if(unsupported||!bench?.isGroup||kit.root.children.length!==3)return null;
  for(const f of kit.feet){
   if(!mesh(f,opaque)||f.parent!==bench||f.name!=='stir-dissolve-rubber-foot'||
      f.geometry.type!=='ExtrudeGeometry'||!near(f.position.y,-.148))return null;
   const x=[-6.88,0,6.88].find(v=>near(v,f.position.x)),z=[-3.10,3.09].find(v=>near(v,f.position.z));
   if(x===undefined||z===undefined||!near(box(T,f).min.y,-.253))return null;
   soles.add(x+':'+z);
  }
  if(soles.size!==6||new Set(kit.feet.map(f=>f.geometry)).size!==1)return null;
  const staticNodes=[bench,...kit.feet],gaugeMaps=new Set();
  for(const id of keys){
   const s=kit.stations[id],root=s?.root,name=k=>'stir-dissolve-'+k;
   if(!Object.isFrozen(s)||s.id!==id||!root?.isGroup||root.parent!==kit.root||root.name!==name('station-'+id)||
      !near(root.position.x,id==='a'?-3.83:3.83)||!near(root.position.y,0)||!near(root.position.z,0)||
      !s.tool?.isGroup||s.tool.parent!==root||s.tool.name!==name('tool-'+id))return null;
   for(const [k,n,p,type] of [
    ['beaker','beaker-'+id,root,'LatheGeometry'],['liquid','liquid-'+id,root,'LatheGeometry'],['surface','flat-liquid-top-'+id,root,'CircleGeometry'],
    ['shaft','stir-shaft',s.tool,'CylinderGeometry'],['bearing','drive-bearing',root,'LatheGeometry'],
    ['spindle','stir-drive-spindle',s.tool,'CylinderGeometry'],['rotationIndex','stir-rotation-index',s.tool,'ExtrudeGeometry'],
    ['paddle','stir-end-paddle',s.tool,'ExtrudeGeometry']
   ])if(!mesh(s[k])||s[k].name!==name(n)||s[k].parent!==p||s[k].geometry.type!==type)return null;
   if(!originalBearing(T,s.bearing))return null;
   const a=s.frontReadout,b=s.rearReadout;
   if(!mesh(s.residue,paints,false)||s.residue.parent!==root||s.residue.name!==name('solid-'+id)||s.residue.visible!==false||
      !mesh(a,opaque)||!mesh(b,opaque)||a.name!==name('readout-'+id)||b.name!==name('readout-rear-'+id)||
      a.parent?.parent!==root||b.parent?.parent!==root||a.geometry.type!=='PlaneGeometry'||
      a.geometry!==b.geometry||a.material!==b.material||!a.material?.map?.isCanvasTexture||
      a.material.map.image?.width!==516||a.material.map.image?.height!==136||
      s.beaker.geometry.parameters?.segments!==112||s.beaker.userData.openTop!==true)return null;
   gaugeMaps.add(a.material.map);
   staticNodes.push(root,s.beaker,s.liquid,s.surface,a.parent,b.parent,a,b,s.bearing);
   for(const part of ['overhead-base','back-post','cantilever','drive-housing']){
    const p=root.getObjectByName(name(part));if(!mesh(p,opaque)||p.parent!==root)return null;staticNodes.push(p);
   }
  }
  return gaugeMaps.size===2?staticNodes:null;
 }
 function plates(T,kit){
  const result={};
  for(const key of keys){
   const faces={};
   for(const [id,part,sign] of [
    ['front',kit.stations[key].frontReadout,1],['rear',kit.stations[key].rearReadout,-1]
   ]){
    if(!mesh(part,opaque))return null;
    const at=part.localToWorld(new T.Vector3(.113,.06,0)),normal=new T.Vector3(0,0,1)
     .applyNormalMatrix(new T.Matrix3().getNormalMatrix(part.matrixWorld));
    const cast=(side)=>new T.Raycaster(at.clone().addScaledVector(normal,side*.041),
     normal.clone().multiplyScalar(-side),0,.08).intersectObject(part,false);
    const hits=cast(1),actual=hits[0],reverse=cast(-1);
    const toward=actual?.face?.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(part.matrixWorld));
    if(!actual||!toward||actual.object!==part||!opaque(material(actual))||actual.point.distanceTo(at)>contact||
       !near(toward.dot(normal),1)||sign*toward.x<.96||reverse.length)return null;
    faces[id]=freeze({side:id,normal:freeze(toward.toArray()),point:freeze(actual.point.toArray()),face:actual.faceIndex});
   }
   result[key]=freeze(faces);
  }
  return freeze(result);
 }
 function snapshot(nodes){
  const saved=new Map();
  const resolve=a=>a?{current:a,version:a.version,data:a.array.slice()}:null;
  const records=Array.from(new Set(nodes),n=>{
   n.updateWorldMatrix(true,false);const geo=n.geometry;
   if(geo&&!saved.has(geo))saved.set(geo,{position:resolve(geo.getAttribute('position')),index:resolve(geo.index)});
   return {node:n,parent:n.parent,world:n.matrixWorld.elements.slice(),geo,mat:n.material};
  });
  const same=(at,q,deep)=>q?at===q.current&&at.version===q.version&&
    (!deep||(q.data.length===at.array.length&&q.data.every((v,i)=>v===at.array[i]))):!at;
  return (deep)=>records.every(({node,parent,world,geo,mat})=>node.parent===parent&&node.geometry===geo&&node.material===mat&&
   (!deep||(geo?mesh(node):shown(node)))&&pose(node,world,1e-8))&&
   [...saved].every(([geo,v])=>same(geo.getAttribute('position'),v.position,deep)&&same(geo.index,v.index,deep));
 }
 // One tip of each existing submerged paddle is a different finish. A
 // symmetric unmarked paddle looks identical half a turn later. Keep the
 // actual geometry and ray intersections, and keep the independent lesson
 // and the shared donor materials unchanged.
 function markPaddleTips(T,kit){
  const paddles=keys.map(k=>kit.stations[k].paddle),{geometry:shape,material:finish}=paddles[0];
  if(!finish?.isMeshStandardMaterial||finish.vertexColors||finish.map||
     paddles.some(p=>p.geometry!==shape||p.material!==finish)||shape.hasAttribute('color'))return null;
  const g=shape.clone(),m=finish.clone(),p=g.getAttribute('position'),
   warm=new T.Color(0xf6df9e),c=new T.Color(),rgb=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const weight=Math.max(0,Math.min(1,p.getX(i)/.52));
   c.copy(finish.color).lerp(warm,weight).toArray(rgb,3*i);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  m.color.set(0xffffff);m.vertexColors=true;
  for(const part of paddles){part.geometry=g;part.material=m;}
  return ()=>{
   for(const part of paddles){part.geometry=shape;part.material=finish;}
   try{g.dispose();}finally{m.dispose();}
  };
 }
 function mount(T,hall,{floor,table=g.ScienceForceMeterTable,stirStage=g.StirDissolveStage,core=g.StirDissolveCore,
   reading=g.StirDissolveEvidence?.reading,document=g.document,makeCanvas=()=>document?.createElement?.('canvas')}={}){
  const campus=hall?.parent,scene=sceneOf(hall);
  if(!T?.Box3||!T?.Raycaster||!T?.Matrix3||!hallOK(hall,campus)||occupied.has(hall)||
     hall.children.some(n=>n.userData?.[tag]===true)||typeof table?.build!=='function'||typeof stirStage?.buildApparatus!=='function'||
     typeof core?.sample!=='function'||typeof reading!=='function'||typeof makeCanvas!=='function')return null;
  const floors=campus.children.filter(o=>floorOK(T,o,campus));
  if(floors.length!==1||(floor!==undefined&&floors[0]!==floor))return null;
  floor=floors[0];occupied.add(hall);
  let desk,kit,outline,origin,raw,rest,result,retireMark,accepted=false,dead=false;
  function release(owner){if(owner)try{owner.dispose();}catch(_){}finally{owner.root?.removeFromParent();}}
  function dispose(){
   if(dead)return false;dead=true;certified.delete(result);
   try{retireMark?.();}catch(_){}finally{
    try{release(kit);}finally{try{release(desk);}finally{occupied.delete(hall);}}
   }
   return true;
  }
  function aligned(deep){
   // A failed bitmap draw may hide the owned rig until kit.applyFrame can
   // recover. It cannot certify a visible display, but a complete retry
   // may use the exact unchanged physical frame. No triangles per tick.
   return !dead&&rest&&(!deep||shown(kit.root))&&sceneOf(hall)===scene&&hallOK(hall,campus)&&
    floor.parent===campus&&desk.root.parent===hall&&kit.root.parent===desk.root&&
    pose(desk.root,row(L.x,L.floorY,L.worldZ,1,true),1e-8)&&
    pose(kit.root,row(origin.x,origin.y,origin.z,L.scale,true),1e-8)&&rest(deep);
  }
  function inspect(){
   if(!aligned(true)||!floorOK(T,floor,campus)||!agrees(desk.collisionBounds(),outline))return null;
   const d=box(T,desk.deck),r=box(T,desk.root),p=box(T,kit.root);
   if(!agrees(rect(d),outline)||!agrees(rect(r),outline)||!near(d.max.y,L.deckY,contact)||
      !near(r.min.y,L.floorY,contact)||!near(p.min.y,L.deckY,contact))return null;
   const margins=freeze({west:p.min.x-d.min.x,east:d.max.x-p.max.x,north:p.min.z-d.min.z,south:d.max.z-p.max.z});
   if(!Object.values(margins).every(v=>Number.isFinite(v)&&v>.14))return null;
   const floorProof=contacts(T,desk.feet,floor,L.floorY),deckProof=contacts(T,kit.feet,desk.deck,L.deckY),faces=plates(T,kit);
   if(!floorProof||!deckProof||!faces)return null;
   const certificate=freeze({floor:floorProof.proof,deck:deckProof.proof,deckY:L.deckY,scale:L.scale,origin,
    rawSoleY:raw.min.y,donorMinY:p.min.y,donorMaxY:p.max.y,margins,faces});
   return {certificate,supports:freeze({floor:floorProof.marks,deck:deckProof.marks})};
  }
  function verify(){try{return inspect()?.certificate??null;}catch(_){return null;}}
  try{
   const d=table.build(T,null,{x:L.x,z:L.z,floorY:L.floorY,yaw:L.yaw,floor});
   if(!d?.root?.isGroup||d.root.parent!==null||typeof d.dispose!=='function')return null;
   desk=d;
   if(d.root.name!==tableName||d.floor!==floor||!mesh(d.deck,opaque)||!under(d.deck,d.root)||
      d.anchor?.parent!==d.root||!near(d.deckHeight,L.deckY)||typeof d.collisionBounds!=='function'||
      !Array.isArray(d.feet)||d.feet.length!==4||new Set(d.feet).size!==4||
      !d.feet.every(n=>under(n,d.root)&&mesh(n,opaque)))return null;
   d.root.name='stir-dissolve table | open school workbench';d.root.userData[tag]=true;hall.add(d.root);
   outline=d.collisionBounds();
   if(!Object.isFrozen(outline)||!agrees(outline,footprint)||
      !near(d.anchor.getWorldPosition(new T.Vector3()).y,L.deckY))return null;
   const k=stirStage.buildApparatus({THREE:T,makeCanvas,core,reading});
   if(!k?.root?.isGroup||k.root.parent!==null||typeof k.dispose!=='function')return null;
   kit=k;const originalNodes=original(T,kit);if(!originalNodes)return null;
   raw=box(T,kit.root);const c=raw.getCenter(new T.Vector3()),s=raw.getSize(new T.Vector3());
   if(!near(raw.min.y,-.253)||!near(s.x,14.22)||!near(s.y,6.843)||!near(s.z,7.53102859481))return null;
   kit.root.position.set(-L.scale*c.x,L.deckY-L.scale*raw.min.y,-L.scale*c.z);
   kit.root.scale.setScalar(L.scale);d.root.add(kit.root);
   const p=kit.root.getWorldPosition(new T.Vector3());origin=freeze({x:p.x,y:p.y,z:p.z});
   rest=snapshot([floor,d.root,d.deck,d.anchor,...d.feet,kit.root,...originalNodes]);
   const proof=inspect();if(!proof)return null;
   retireMark=markPaddleTips(T,kit);
   const stage=freeze({root:kit.root,anchor:d.anchor,stations:kit.stations,
    getWorldAnchor:()=>d.anchor.getWorldPosition(new T.Vector3()),
    update(q,frame,sourceTime=frame?.t){try{return !!aligned(false)&&kit.applyFrame(q,frame,sourceTime)===true;}catch(_){return false;}}
   });
   result=freeze({root:d.root,stationObject:d.root,desk:freeze({...d,footprint:outline}),floor,stage,anchor:d.anchor,
    physicalFootprint:outline,apparatus:kit,certificate:proof.certificate,supports:proof.supports,verify,dispose});
   certified.add(result);accepted=true;return result;
  }catch(_){return null;}
  finally{if(!accepted)dispose();}
 }
 // Identity is not a current support or render witness; use verify for geometry.
 return freeze({mount,layout:L,isCertified:n=>certified.has(n)});
});
