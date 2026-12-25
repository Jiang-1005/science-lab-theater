(function(g,make){const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAcetatePhysicalFit=api;})(globalThis,function(){
'use strict';
// Isolated physical adapter trial for the original virtual stage. No runtime
// route, no receipt, and no chemical procedure. Host scene is borrowed only
// synchronously after the previous station has retired; it is always restored.
const F=Object.freeze,DAY=.88,S=.062,BASE=-.214,LEFT=F({minX:-1.146,maxX:.294,minZ:-.337,maxZ:.337});
const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
const within=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;};
const close=(a,b,e=1e-7)=>Math.abs(a-b)<e;
function fit({T,scene,rear,oldHolder,source,core,document,retired,bounds}={}){
 if(!T?.Triangle||!scene?.isScene||!rear?.isGroup||!oldHolder?.isGroup||!source?.build||!core?.solve||typeof retired!=='function'||!retired()||!within(rear,scene)||!within(oldHolder,scene)||!visible(oldHolder))return null;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),B=()=>new T.Box3(),oldParent=oldHolder.parent,oldIndex=oldParent.children.indexOf(oldHolder);
 const assembly=new T.Group();assembly.name='Acetate virtual interchangeable kit - physical trial only';
 const assets=new Set(),keep=o=>{assets.add(o);return o;};let donor=null,dead=false,attached=false;
 // Pre-swap source parent and old child order retained exactly.
 function restore(){if(dead)return false;dead=true;donor?.dispose();assembly.removeFromParent();assets.forEach(a=>a.dispose());assets.clear();
  if(attached){oldParent.add(oldHolder);const i=oldParent.children.indexOf(oldHolder);oldParent.children.splice(i,1);oldParent.children.splice(oldIndex,0,oldHolder);oldParent.updateWorldMatrix(true,true);}return true;}
 const fail=(msg,detail)=>{throw Error(msg+': '+JSON.stringify(detail));};
 const check=(q,msg,detail)=>{if(!q)fail(msg,detail);};
 const matrix=new T.Matrix4(),p=V(),triangle=new T.Triangle(),ray=new T.Raycaster();
 function vertexExt(root,coords){
  root.updateWorldMatrix(true,true);const box=B(),inverse=coords.matrixWorld.clone().invert();
  root.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||o.userData?.decoration)return;
   const g=o.geometry.attributes.position;matrix.multiplyMatrices(inverse,o.matrixWorld);
   for(let i=0;i<g.count;i++)box.expandByPoint(p.fromBufferAttribute(g,i).applyMatrix4(matrix));});
  return box;
 }
 function oldGeometry(){
  const out=[];scene.traverseVisible(o=>{if(!o.isMesh||within(o,assembly)||!o.geometry?.attributes?.position||o.userData?.decoration)return;
   if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();if(o.boundingBox)out.push({o,box:o.boundingBox.clone().applyMatrix4(o.matrixWorld),instanced:true});}
   else {if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();out.push({o,box:o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)});}});
  return out;
 }
 try{
  donor=source.build(T,assembly,{document,anisotropy:1});check(donor,'original donor absent');
  const shadow=donor.root.getObjectByName('nonphysical-shadow');check(shadow?.userData.decoration,'old donor shadow expected');shadow.visible=false;
  const presets=Object.entries(core.presets).map(([id,v])=>({id,q:core.solve(v)}));
  presets.push({id:'original boundary shallow',q:core.solve({acidV:0,saltV:0,waterV:1})},{id:'original full extent',q:core.solve({acidV:160,saltV:160,waterV:180})});
  const states=presets.flatMap(x=>['auto','parked'].map(probe=>({...x,probe})));
  const modelEnv=B();for(const s of states){check(donor.apply({solution:s.q,probe:s.probe}),'original state declined',s.id);modelEnv.union(vertexExt(donor.root,assembly));}
  // Use actual model envelope to centre the source in the known original
  // old left porcelain rectangle, not the right sink or player walkway.
  const centre=modelEnv.getCenter(V());assembly.scale.setScalar(S);assembly.position.set((LEFT.minX+LEFT.maxX)*.5-centre.x*S,DAY-BASE*S,-centre.z*S);
  // Build real independent support shims from exact existing feet, including
  // the existing three below-rubber fasteners. Every screw has a through
  // pocket; no mesh is shifted or buried and the base contacts porcelain.
  const feet=[];donor.root.traverseVisible(o=>{if(o.isMesh&&['foot-rubber-pad','scale-ceramic-foot','side-stand-portable-sole'].includes(o.name))feet.push(o);});
  check(feet.length===5,'unexpected foot count',feet.map(x=>x.name));
  const padMaterial=keep(new T.MeshStandardMaterial({color:0x718c87,roughness:.64,metalness:.12}));const supports=[],screws=[];
  assembly.updateWorldMatrix(true,true);
  for(const foot of feet){
   const pos=V(),quat=new T.Quaternion(),scale=V();assembly.matrixWorld.clone().invert().multiply(foot.matrixWorld).decompose(pos,quat,scale);
   const y=pos.y-scale.y*.5,width=scale.x,depth=scale.z,height=y-BASE;check(height>0&&width>0&&depth>0,'bad support dimensions',foot.name);
   const solid=new T.Shape();solid.moveTo(-width*.5,-depth*.5);solid.lineTo(width*.5,-depth*.5);solid.lineTo(width*.5,depth*.5);solid.lineTo(-width*.5,depth*.5);solid.closePath();
   let bore=null;
   if(foot.name==='foot-rubber-pad'){
    const screw=foot.parent.getObjectByName('underside-machined-fastener');check(screw?.isMesh,'missing old screw under pad');
    const p=screw.getWorldPosition(V());assembly.worldToLocal(p);p.sub(pos).applyQuaternion(quat.clone().invert());
    const r=.108;check(Math.abs(p.x)+r<width*.5&&Math.abs(p.z)+r<depth*.5,'screw bore outside support',p.toArray());
    const h=new T.Path();h.absarc(p.x,-p.z,r,0,Math.PI*2,true);solid.holes.push(h);bore={x:p.x,z:p.z,r};screws.push({screw,foot,centre:p.toArray(),bore});
   }
   const geo=keep(new T.ExtrudeGeometry(solid,{depth:height,steps:1,bevelEnabled:false,curveSegments:32}));geo.rotateX(-Math.PI*.5);
   const pad=new T.Mesh(geo,padMaterial);pad.name='Actual '+foot.name+' support shim';pad.position.set(pos.x,BASE,pos.z);pad.quaternion.copy(quat);pad.userData={supportOnly:true,modelFoot:foot.name,throughBore:!!bore};assembly.add(pad);
   supports.push({foot,pad,y,width,depth,height,bore,quat,pos});
  }
  check(retired(),'original not retired before fit');oldHolder.removeFromParent();attached=true;rear.add(assembly);scene.updateMatrixWorld(true,true);
  check(!scene.getObjectById(oldHolder.id)&&assembly.parent===rear,'old source still pickable');
  const rearMeshes=rear.children.filter(o=>o.isMesh&&!within(o,assembly));
  check(rearMeshes.length>0,'no actual original porcelain geometry');
  const supportRows=[];
  for(const s of supports){
   const {foot,pad,width,depth,bore,pos,quat}=s;let count=0;
   // Compare actual foot contact with new pad top and its bottom with the
   // original merged porcelain's real triangle surface. Exclude bore itself.
   for(const u of [-.44,-.22,0,.22,.44])for(const v of [-.44,-.22,0,.22,.44]){
    const x=u*width,z=v*depth;if(bore&&Math.hypot(x-bore.x,z-bore.z)<bore.r+.005)continue;
    const upper=V(x,-.5,z/depth);upper.x/=width;const actual=foot.localToWorld(upper);
    ray.set(actual.clone().add(V(0,.002,0)),V(0,-1,0));ray.near=0;ray.far=.018;
    const top=ray.intersectObject(pad,false)[0];check(top&&close(top.point.y,actual.y,2e-6),'foot not seated on real pad', {name:foot.name,actual:actual.toArray(),hit:top?.point.toArray()});
    const bottom=assembly.localToWorld(V(x,0,z).applyQuaternion(quat).add(V(pos.x,BASE,pos.z)));
    ray.set(bottom.clone().add(V(0,.002,0)),V(0,-1,0));ray.far=.025;
    const bottomHit=ray.intersectObjects(rearMeshes,false)[0];check(bottomHit&&close(bottomHit.point.y,bottom.y,2e-6),'pad floating or past real table', {name:foot.name,bottom:bottom.toArray(),hit:bottomHit?.point.toArray()});
    supportRows.push({foot:foot.name,worldTop:top.point.toArray(),worldBottom:bottomHit.point.toArray(),contactGap:top.point.y-actual.y,supportGap:bottomHit.point.y-bottom.y});count++;
   }
   check(count>=18,'not enough load-bearing foot points',count);
  }
  // Actual screw cross-section is contained in the open bore and its tip
  // clears the original porcelain. Real up/down rays through the hole do
  // not hit pad material. Any protrusion or false gap fails.
  const screwRows=[];
  for(const rec of screws){const s=supports.find(x=>x.foot===rec.foot),screw=rec.screw,attr=screw.geometry.attributes.position;
   const inverse=s.pad.matrixWorld.clone().invert(),transform=inverse.multiply(screw.matrixWorld);let minY=Infinity,maxRadius=0;
   for(let j=0;j<attr.count;j++){const v=V().fromBufferAttribute(attr,j).applyMatrix4(transform);minY=Math.min(minY,v.y);maxRadius=Math.max(maxRadius,Math.hypot(v.x-s.bore.x,v.z-s.bore.z));}
   check(minY>0&&maxRadius<s.bore.r-.004,'machined fastener hits shim or table',{minY,maxRadius,bore:s.bore});
   let rays=0;for(const radius of [0,.025,.065,.090])for(let k=0;k<8;k++){
    const a=k*Math.PI*.25,local=V(s.bore.x+radius*Math.cos(a),s.height+.01,s.bore.z+radius*Math.sin(a)),origin=s.pad.localToWorld(local);
    ray.set(origin,V(0,-1,0));ray.far=.05;check(!ray.intersectObject(s.pad,false).length,'bore obstructed',local.toArray());rays++;
   }
   screwRows.push({name:screw.name,clearanceCm:minY,maxRadius,boreRadius:s.bore.r,throughRays:rays});
  }
  const localUnion=B(),worldUnion=B(),extent=[];
  for(const s of states){check(donor.apply({solution:s.q,probe:s.probe}),'state invalid');shadow.visible=false;scene.updateMatrixWorld(true,true);
   const l=vertexExt(assembly,rear),w=vertexExt(assembly,scene);localUnion.union(l);worldUnion.union(w);
   extent.push({id:s.id,probe:s.probe,localMin:l.min.toArray(),localMax:l.max.toArray(),worldMin:w.min.toArray(),worldMax:w.max.toArray()});
  }
  // Real x/z envelope must lie entirely within both actual porcelain face
  // and old collision rectangle; support bottoms must be exact deck height.
  check(localUnion.min.x>=LEFT.minX+.015&&localUnion.max.x<=LEFT.maxX-.015&&localUnion.min.z>=LEFT.minZ+.012&&localUnion.max.z<=LEFT.maxZ-.012&&close(localUnion.min.y,DAY,2e-6),'left worktop envelope exceeded', {min:localUnion.min.toArray(),max:localUnion.max.toArray(),LEFT});
  check(!bounds||worldUnion.min.x>=bounds.minX+.01&&worldUnion.max.x<=bounds.maxX-.01&&worldUnion.min.z>=bounds.minZ+.01&&worldUnion.max.z<=bounds.maxZ-.01,'original collision footprint expanded',{bounds,world:worldUnion});
  const prism=worldUnion.clone();prism.min.y=worldUnion.min.y+.0005;const old=oldGeometry();let oldMeshes=0,oldTriangles=0;
  for(const {o,box,instanced} of old){if(!box.intersectsBox(prism))continue;oldMeshes++;
   // A conservatively intersecting instanced physical object rejects fit.
   // Do not skip it or assume its instances are hollow.
   check(!instanced,'old instanced mesh overlaps envelope',o.name);
   const g=o.geometry,p0=g.attributes.position,idx=g.index;
   for(let i=0,n=idx?.count??p0.count;i+2<n;i+=3){oldTriangles++;
    triangle.a.fromBufferAttribute(p0,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld);triangle.b.fromBufferAttribute(p0,idx?idx.getX(i+1):i+1).applyMatrix4(o.matrixWorld);triangle.c.fromBufferAttribute(p0,idx?idx.getX(i+2):i+2).applyMatrix4(o.matrixWorld);
    if(Math.max(triangle.a.x,triangle.b.x,triangle.c.x)<prism.min.x||Math.min(triangle.a.x,triangle.b.x,triangle.c.x)>prism.max.x||Math.max(triangle.a.y,triangle.b.y,triangle.c.y)<prism.min.y||Math.min(triangle.a.y,triangle.b.y,triangle.c.y)>prism.max.y||Math.max(triangle.a.z,triangle.b.z,triangle.c.z)<prism.min.z||Math.min(triangle.a.z,triangle.b.z,triangle.c.z)>prism.max.z)continue;
    check(!prism.intersectsTriangle(triangle),'old physical triangle intersects complete envelope',{name:o.name,triangle:[triangle.a.toArray(),triangle.b.toArray(),triangle.c.toArray()]});
   }
  }
  const proof=F({size:S,base:BASE,placement:assembly.position.toArray(),supportRows,screwRows,extent,localMin:localUnion.min.toArray(),localMax:localUnion.max.toArray(),worldMin:worldUnion.min.toArray(),worldMax:worldUnion.max.toArray(),oldMeshes,oldTriangles,collision:0,oldDetached:true,scope:'isolated geometry only, not a mounted product station'});
  donor.apply({solution:core.solve(core.presets.buffer),probe:'auto'});scene.updateMatrixWorld(true,true);
  return F({assembly,donor,proof,restore});
 }catch(error){restore();throw error;}
}
return F({fit});
});
