/* Physical prepared-slide transfer on the original native microscope bench.
 * No new specimen, target plane, renderer, or optical calculation. The
 * original selected stocked group lifts and follows a collision-tested
 * path above the current occupied carrier; the existing 4x exchange
 * remains the only operation that can change the mounted sample. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMicroscopeSampleTransfer=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...a)=>a.every(Number.isFinite),shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;},
 belongs=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function install(T,{stage,scene}={}){
 const rack=stage?.stock,anchor=rack?.root?.parent,slab=anchor?.getObjectByName('quartz-slab');
 if(!T?.Triangle||!scene?.isScene||!anchor||!slab?.isMesh||slab.parent!==anchor||!stage.root||stage.root.parent!==anchor)return null;
 const V=(...v)=>new T.Vector3(...v),B=()=>new T.Box3(),M=()=>new T.Matrix4(),epsilon=.00001;
 let active=null;
 function boxIn(o,inverse){
   const box=B();o.traverse(n=>{const p=n.geometry?.attributes?.position;if(!n.isMesh||!p?.count||!shown(n))return;
     n.geometry.computeBoundingBox();box.union(n.geometry.boundingBox.clone().applyMatrix4(M().multiplyMatrices(inverse,n.matrixWorld)));});
   return box;
 }
 function obstacles(node,inverse,region){
   const faces=[],stamps=[],trial=new T.Triangle(),ib=M();
   scene.traverseVisible(o=>{
     const geo=o.geometry,p=geo?.attributes?.position;
     if(!o.isMesh||!p?.count||belongs(o,node)||![].concat(o.material??[]).some(m=>m?.visible!==false))return;
     if(!geo.boundingBox)geo.computeBoundingBox();
     const world=M().multiplyMatrices(inverse,o.matrixWorld),ix=geo.index,n=ix?.count??p.count;
     if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();if(!o.boundingBox.clone().applyMatrix4(world).intersectsBox(region))return;}
     else if(!geo.boundingBox.clone().applyMatrix4(world).intersectsBox(region))return;
     stamps.push({o,geo,p,ix,pv:p.version,iv:ix?.version,world:o.matrixWorld.clone(),instances:o.instanceMatrix,instanceVersion:o.instanceMatrix?.version,count:o.count});
     for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
       const x=world.clone();if(o.isInstancedMesh){o.getMatrixAt(k,ib);x.multiply(ib);}
       if(!geo.boundingBox.clone().applyMatrix4(x).intersectsBox(region))continue;
       const vertices=new Map(),at=i=>{const id=ix?.getX(i)??i;let v=vertices.get(id);if(!v){v=V().fromBufferAttribute(p,id).applyMatrix4(x);vertices.set(id,v);}return v;};
       for(let j=0;j+2<n;j+=3){
         trial.set(at(j),at(j+1),at(j+2));if(!region.intersectsTriangle(trial))continue;
         const bounds=B().setFromPoints([trial.a,trial.b,trial.c]);
         faces.push({triangle:trial.clone(),bounds});
       }
     }
   });
   return {faces,stamps};
 }
 function plan(node){
   scene.updateMatrixWorld(true);
   const inverse=anchor.matrixWorld.clone().invert(),src=node.getWorldPosition(V()).applyMatrix4(inverse),
     dest=stage.view().carriage.getWorldPosition(V()).applyMatrix4(inverse),original=boxIn(node,inverse);
   if(original.isEmpty()||!finite(...src.toArray(),...dest.toArray())||dest.y<=src.y)return null;
   const rel=B().set(original.min.clone().sub(src),original.max.clone().sub(src)),sweep=(a,b)=>B().set(
     rel.min.clone().add(a).min(rel.min.clone().add(b)).addScalar(epsilon),
     rel.max.clone().add(a).max(rel.max.clone().add(b)).addScalar(-epsilon));
   const slabBox=boxIn(slab,inverse),zFront=slabBox.max.z-.035,zRear=slabBox.min.z+.035;
   const region=B().set(rel.min.clone().add(V(Math.min(src.x,dest.x),src.y,Math.min(src.z,dest.z,zRear))).addScalar(-.001),
      rel.max.clone().add(V(Math.max(src.x,dest.x),dest.y+.065,Math.max(src.z,dest.z,zFront))).addScalar(.001));
   const {faces,stamps}=obstacles(node,inverse,region);
   function intersects(b){return faces.some(f=>b.intersectsBox(f.bounds)&&b.intersectsTriangle(f.triangle));}
   if(intersects(sweep(src,src)))return null;
   const height=rel.max.y-rel.min.y;
   for(const off of [.021,.026,.032,.041,.052,.065]){
     if(off<height+.002)continue;
     const h=dest.y+off,top=V(src.x,h,src.z),end=V(dest.x,h,dest.z);
     for(const route of [[src,top,V(dest.x,h,src.z),end],[src,top,V(src.x,h,dest.z),end],
       [src,top,V(src.x,h,zFront),V(dest.x,h,zFront),end],[src,top,V(src.x,h,zRear),V(dest.x,h,zRear),end]]){
       const points=route.filter((p,i)=>!i||p.distanceToSquared(route[i-1])>1e-12);
       if(points.slice(1).some((p,i)=>intersects(sweep(points[i],p))))continue;
       return {points,off,height,faces:faces.length,stamps,region};
     }
   }
   return null;
 }
 function start(pick,eye,rect){
   if(active||!pick?.point?.isVector3||!eye?.isPerspectiveCamera||!rect||
      !finite(rect.left,rect.top,rect.width,rect.height)||rect.width<=0||rect.height<=0||
      !stage.sampleMounted(pick.from)||stage.view().state!==pick.q||pick.q?.objective!==4||
      pick.id===pick.from||!rack.visible||!shown(stage.root))return null;
   const node=rack.slots.get(pick.id);if(!node||!node.visible||!belongs(pick.mesh,node)||node.parent!==rack.root)return null;
   const p0=V(),p1=V(),q0=new T.Quaternion(),q1=new T.Quaternion(),s0=V(),s1=V();
   node.updateWorldMatrix(true,false);stage.view().carriage.updateWorldMatrix(true,false);
   node.matrixWorld.decompose(p0,q0,s0);stage.view().carriage.matrixWorld.decompose(p1,q1,s1);
   if(Math.abs(q0.dot(q1))<1-1e-9||s0.distanceToSquared(s1)>1e-12)return null;
   const before=node.position.clone(),quat=node.quaternion.clone(),scale=node.scale.clone(),q=pick.q,
     m=anchor.matrixWorld.clone(),rackM=rack.root.matrixWorld.clone(),modelM=stage.root.matrixWorld.clone(),
     carriage=stage.view().carriage,carriageM=carriage.matrixWorld.clone(),world=eye.matrixWorld.clone(),projection=eye.projectionMatrix.clone(),
     other=[...rack.slots].filter(([k])=>k!==pick.id).map(([k,o])=>({o,position:o.position.clone(),rotation:o.quaternion.clone(),scale:o.scale.clone(),visible:o.visible}));
   const path=plan(node);if(!path)return null;
   const inverse=m.clone().invert(),offset=pick.point.clone().applyMatrix4(inverse).sub(path.points[0]),
     pv=projection.clone().multiply(eye.matrixWorldInverse),projectWorld=p=>{
       const w=new T.Vector4(...p.toArray(),1).applyMatrix4(pv);
       return w.w>0?new T.Vector2(rect.left+(1+w.x/w.w)*rect.width/2,rect.top+(1-w.y/w.w)*rect.height/2):null;
     };
   const origin=projectWorld(pick.point),targetBox=B(),targetVertices=[];
   // The projected REAL receiving glass bounds steer the lift progress,
   // rather than asking the teacher to trace a three-dimensional lift in
   // screen pixels. They are not hitboxes or a receiving plane.
   for(const o of stage.pickables)if(belongs(o,carriage)&&o!==stage.view().mountedSpecimen&&shown(o)){
     const p=o.geometry?.attributes?.position;if(!p?.count)continue;
     for(let j=0;j<p.count;j++){
       const w=V().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);targetBox.expandByPoint(w);
       const v=projectWorld(w);if(v&&finite(v.x,v.y))targetVertices.push(v);
     }
   }
   if(!origin||targetBox.isEmpty()||!targetVertices.length)return null;
   const target=projectWorld(targetBox.getCenter(V()));if(!target)return null;
   const along=target.clone().sub(origin),span=along.length();if(span<20)return null;along.multiplyScalar(1/span);
   const across=new T.Vector2(-along.y,along.x),d=targetVertices.map(v=>v.clone().sub(origin)),
     entry=Math.min(span,...d.map(v=>v.dot(along))),
     lateral=Math.max(...d.map(v=>Math.abs(v.dot(across))));
   if(!finite(entry,lateral)||entry<14)return null;
   const corridor=clamp(lateral+20,26,160),
     lens=path.points.slice(1).map((p,i)=>p.distanceTo(path.points[i])),prefix=[0];for(const d of lens)prefix.push(prefix.at(-1)+d);
   const length=prefix.at(-1);
   let current=before.clone(),distance=0,closed=false,api;
   function valid(){
     if(closed||active!==api||!rack.visible||!shown(node)||node.parent!==rack.root||stage.view().state!==q||!stage.sampleMounted(pick.from)||
        !node.position.equals(current)||!node.quaternion.equals(quat)||!node.scale.equals(scale)||!anchor.matrixWorld.equals(m)||!rack.root.matrixWorld.equals(rackM)||
        !stage.root.matrixWorld.equals(modelM)||!carriage.matrixWorld.equals(carriageM)||!eye.matrixWorld.equals(world)||!eye.projectionMatrix.equals(projection)||
        !other.every(p=>p.o.position.equals(p.position)&&p.o.quaternion.equals(p.rotation)&&p.o.scale.equals(p.scale)&&p.o.visible===p.visible))return false;
     return path.stamps.every(p=>shown(p.o)&&p.o.geometry===p.geo&&p.geo.attributes.position===p.p&&p.p.version===p.pv&&p.geo.index===p.ix&&p.ix?.version===p.iv&&
       p.o.matrixWorld.equals(p.world)&&p.o.instanceMatrix===p.instances&&p.instances?.version===p.instanceVersion&&p.o.count===p.count);
   }
   function set(d){
     if(!valid()||!Number.isFinite(d))return false;
     distance=clamp(d,0,length);let i=lens.findIndex((_,j)=>distance<=prefix[j+1]);if(i<0)i=lens.length-1;
     const point=path.points[i].clone().lerp(path.points[i+1],(distance-prefix[i])/lens[i]);
     current=rack.root.worldToLocal(anchor.localToWorld(point));node.position.copy(current);node.updateWorldMatrix(true,true);return true;
   }
   function move(x,y){
     if(!valid()||!finite(x,y))return false;
     const p=new T.Vector2(x,y).sub(origin),forward=p.dot(along),side=p.dot(across);
     // A normal drag toward the original holder controls the real path
     // continuously, including a reversal. Reach the hover by the near
     // edge of the actual projected holder, not only its far centre.
     // An off-corridor gesture cannot change any sample. The actual
     // receiving ray and native submission are checked outside this module.
     if(forward<-12||Math.abs(side)>corridor)return false;
     return set(length*clamp(forward/entry,0,1));
   }
   function cancel(){
     if(closed)return;closed=true;
     if(node.parent===rack.root){node.position.copy(before);node.quaternion.copy(quat);node.scale.copy(scale);node.updateWorldMatrix(true,true);}
     if(active===api)active=null;
   }
   function grip(){let i=lens.findIndex((_,j)=>distance<=prefix[j+1]);if(i<0)i=lens.length-1;return anchor.localToWorld(path.points[i].clone().lerp(path.points[i+1],(distance-prefix[i])/lens[i]).add(offset));}
   api=F({id:pick.id,from:pick.from,q,mesh:pick.mesh,node,move,valid,cancel,finish:()=>set(length),grip,
     get moved(){return distance>length*.035;},get atHover(){return distance>=length-1e-7;},
     get progress(){return distance/length;},proof:F({points:F(path.points.map(p=>F(p.toArray()))),offset:path.off,height:path.height,faces:path.faces,length,screenEntry:entry,screenCorridor:corridor})});
   active=api;return api;
 }
 return F({start,retire:()=>active?.cancel(),get active(){return active;}});
}
return F({install});
});
