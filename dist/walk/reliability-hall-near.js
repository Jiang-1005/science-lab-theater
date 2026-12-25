/* A movable lens on the existing information pavilion and the unmodified
 * original card/reader meshes. No private camera, model, renderer or record. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReliabilityHallNear=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),rad=Math.PI/180;
function install({T,scene,mount,room,camera,renderer,canvas,root,scope}={}){
 if(!T?.Raycaster||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||!mount?.healthy()||!mount?.model?.root||typeof scope!=='function')return null;
 const V=(...x)=>new T.Vector3(...x),model=mount.model.root,d=root.ownerDocument,ray=new T.Raycaster(),box=new T.Box3(),hit=V(),normal=new T.Matrix3();
 let near=null,last=null,handback=false,cachedDraw=null,cachedProof=null,geometryProof=null;
 const shown=o=>{for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
 const within=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;};
 const opaque=m=>!!m&&m.visible!==false&&m.transparent!==true&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;
 const solid=h=>h.object.isMesh&&shown(h.object)&&opaque(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material);
 const layout=()=>{const r=canvas.getBoundingClientRect?.();return r&&r.width>=32&&r.height>=32?[r.left,r.top,r.width,r.height]:null;};
 const eye=(n,a=n.az,e=n.el)=>n.center.clone().add(V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(n.radius));
 function meshBox(o){if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();return o.boundingBox?box.copy(o.boundingBox).applyMatrix4(o.matrixWorld):null;}
   if(!o.geometry?.boundingBox)o.geometry?.computeBoundingBox?.();return o.geometry?.boundingBox?box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld):null;}
 // Broad-phase against actual opaque scene solids. Never clip through the
 // enclosing wall, furniture, original tabletop, instruments or floor.
 const boundsCache=new WeakMap(),same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 function solids(){const out=[];scene.updateMatrixWorld(true);scene.traverseVisible(o=>{if(!o.isMesh||o.material?.isShaderMaterial&&o.material.side===T.BackSide||![].concat(o.material??[]).some(opaque))return;
   const geom=o.geometry,version=[geom?.attributes?.position?.version,geom?.index?.version,o.instanceMatrix?.version],mats=[].concat(o.material??[]),mask=mats.map(m=>opaque(m)?m.id:-1),matrix=o.matrixWorld.elements;let rec=boundsCache.get(o);
   if(!rec||rec.geom!==geom||!same(rec.version,version)||!same(rec.mask,mask)||!same(rec.matrix,matrix)){
     if(rec&&rec.geom===geom&&!same(rec.version,version)){if(o.isInstancedMesh)o.computeBoundingBox?.();else geom?.computeBoundingBox?.();}
     const b=meshBox(o);rec={o,b:b?.clone(),geom,version,mask,matrix:matrix.slice()};boundsCache.set(o,rec);}
   const b=rec.b;if(b&&b.max.x>=1.0&&b.min.x<=5.6&&b.max.z>=19.9&&b.min.z<=26.1&&b.max.y>=.02&&b.min.y<=4.2)out.push(rec);});return out;}
 const clearance=V(.045,.045,.045),axis=[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1)];
 const mergedCache=new WeakMap(),scratch=V(),segmentRay=new T.Ray();
 const mergedMesh=q=>q.o.name==='static courtyard material batch';
 // The campus batches unrelated walls under large bounding boxes. Keep the
 // genuine triangles in this one actual near-view volume once per immutable
 // geometry/transform, without copying/rendering any apparatus or scenery.
 function localTriangles(q){if(mergedCache.has(q))return mergedCache.get(q);
   const o=q.o,g=o.geometry,a=g?.attributes?.position,idx=g?.index;if(!a||o.isInstancedMesh){mergedCache.set(q,null);return null;}
   const pa=V(),pb=V(),pc=V(),items=[],N=idx?.count??a.count,groups=g.groups??[];
   for(let i=0;i+2<N;i+=3){if(Array.isArray(o.material)){const gr=groups.find(x=>i>=x.start&&i<x.start+x.count);if(!opaque(o.material[gr?.materialIndex??0]))continue;}
     pa.fromBufferAttribute(a,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld);pb.fromBufferAttribute(a,idx?idx.getX(i+1):i+1).applyMatrix4(o.matrixWorld);pc.fromBufferAttribute(a,idx?idx.getX(i+2):i+2).applyMatrix4(o.matrixWorld);
     const minX=Math.min(pa.x,pb.x,pc.x),maxX=Math.max(pa.x,pb.x,pc.x),minY=Math.min(pa.y,pb.y,pc.y),maxY=Math.max(pa.y,pb.y,pc.y),minZ=Math.min(pa.z,pb.z,pc.z),maxZ=Math.max(pa.z,pb.z,pc.z);
     if(maxX<1.6||minX>5.6||maxY<.02||minY>4.2||maxZ<19.9||minZ>26.1)continue;
     items.push({tri:new T.Triangle(pa.clone(),pb.clone(),pc.clone()),minX,maxX,minY,maxY,minZ,maxZ});
   }mergedCache.set(q,items);return items;}
 function inBox(q,p,m){return p.x>=q.minX-m&&p.x<=q.maxX+m&&p.y>=q.minY-m&&p.y<=q.maxY+m&&p.z>=q.minZ-m&&p.z<=q.maxZ+m;}
 function mergedPoint(p,items){for(const q of items){if(!inBox(q,p,.06))continue;if(q.tri.closestPointToPoint(p,scratch).distanceToSquared(p)<=.06*.06)return true;}return false;}
 function mergedSegment(a,b,items,extra=.0001){const v=b.clone().sub(a),n=v.length();if(n<1e-10)return false;segmentRay.set(a,v.divideScalar(n));
   for(const q of items){if(q.maxX<Math.min(a.x,b.x)-extra||q.minX>Math.max(a.x,b.x)+extra||q.maxY<Math.min(a.y,b.y)-extra||q.minY>Math.max(a.y,b.y)+extra||q.maxZ<Math.min(a.z,b.z)-extra||q.minZ>Math.max(a.z,b.z)+extra)continue;
     if(segmentRay.intersectTriangle(q.tri.a,q.tri.b,q.tri.c,false,scratch)&&scratch.distanceTo(a)<n+extra)return true;}return false;}
 function clear(p,stock,from=null){
   if(!(p.y>=.13&&p.y<=3.8&&room.door.classify(p)==='inside'))return false;
   const colliding=stock.filter(q=>p.x>=q.b.min.x-clearance.x&&p.x<=q.b.max.x+clearance.x&&p.y>=q.b.min.y-clearance.y&&p.y<=q.b.max.y+clearance.y&&p.z>=q.b.min.z-clearance.z&&p.z<=q.b.max.z+clearance.z);
   if(colliding.some(q=>!mergedMesh(q)))return false;
   for(const q of colliding.filter(mergedMesh)){const tris=localTriangles(q);if(tris){if(mergedPoint(p,tris))return false;}else for(const v of axis){ray.set(p,v);ray.far=.06;if(ray.intersectObject(q.o,false).some(solid)){ray.far=Infinity;return false;}}}
   if(from){const v=p.clone().sub(from),distance=v.length();if(distance>1e-8){ray.set(from,v.normalize());ray.far=distance+.015;const blockers=stock.filter(q=>{const h=ray.ray.intersectBox(q.b,hit);return q.b.containsPoint(from)||h&&h.distanceTo(from)<=ray.far;});const ordinary=[];
     for(const q of blockers){if(mergedMesh(q)){const tris=localTriangles(q);if(tris){if(mergedSegment(from,p,tris,.015)){ray.far=Infinity;return false;}continue;}}ordinary.push(q.o);}
     if(ray.intersectObjects(ordinary,false).some(solid)){ray.far=Infinity;return false;}}}ray.far=Infinity;return true;
 }
 function faceFor(key){if(key==='a'||key==='b')return model.getObjectByName('reliability-decision-'+key);
   if(key!=='card')return null;const q=mount.state,which=q.selected??q.solution.cases[0].id,card=which===q.solution.unknown.id?model.getObjectByName('reliability-gray-case'):model.getObjectByName('reliability-case-'+which);
   return card?.children.find(o=>o.name.startsWith('exhibit-original-printed-')&&o.isMesh);}
 function make(key,stock){const face=faceFor(key);if(!face||!shown(face)||!within(face,model)||!face.geometry?.parameters)return null;
   face.updateWorldMatrix(true,false);const center=face.getWorldPosition(V()),n={key,face,center,az:-Math.PI/2,el:(key==='card'?68:24)*rad,radius:key==='card'?.68:1.02,zoom:1,stock:null};
   const ideal=eye(n);if(!clear(ideal,stock)){let found=false;for(let e=35;e<=85;e+=5){n.el=e*rad;if(clear(eye(n),stock)){found=true;break;}}if(!found)return null;}
   return n;}
 function project(n){const l=layout();if(!l)return false;const [,,w,h]=l,p=eye(n);camera.position.copy(p);camera.up.set(0,1,0);camera.lookAt(n.center);
   camera.aspect=w/h;camera.near=.035;camera.far=120;camera.zoom=n.zoom;camera.fov=n.key==='card'?(w<h?74:46):(w<h?101:48);
   camera.filmOffset=0;camera.setViewOffset(Math.round(w),Math.round(h),0,-Math.round(h*.10),Math.round(w),Math.round(h));camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return true;}
 function snapshot(){return {position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,near:camera.near,far:camera.far,zoom:camera.zoom,filmOffset:camera.filmOffset,aspect:camera.aspect,view:camera.view?{...camera.view}:null};}
 function restore(a){camera.position.copy(a.position);camera.quaternion.copy(a.quaternion);camera.up.copy(a.up);for(const k of ['fov','near','far','zoom','filmOffset','aspect'])camera[k]=a[k];
   const l=layout();if(l)camera.aspect=l[2]/l[3];camera.view=a.view?{...a.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function enter(key='card'){if(near||handback||!scope()||!mount.submission||mount.awaiting)return false;const n=make(key,solids());if(!n)return false;
   n.saved=snapshot();near=n;last=null;mount.cancelPending();if(project(n))return true;restore(n.saved);near=null;return false;}
 function presented(){return near&&scope()&&last&&last===mount.submission&&last.camera===camera&&last.state===mount.state?last:null;}
 function focus(key){if(!presented()||mount.awaiting)return false;const n=make(key,solids());if(!n)return false;n.saved=near.saved;near=n;last=null;mount.cancelPending();return project(n);}
 function change(da,de){if(!near||!scope()||![da,de].every(Number.isFinite))return false;const n=near,stock=solids(),a=n.az,e=n.el;
   const target=clamp(e+de,-84*rad,89*rad),delta=clamp(da,-Math.PI,Math.PI),count=Math.max(1,Math.ceil(Math.max(Math.abs(delta),Math.abs(target-e))/(4*rad)));
   // Intermediate segments, not just the final eye, must remain outside
   // actual solid apparatus. The target can remain occluded as in a real hall.
   let accepted=0;for(let i=1;i<=count;i++){const na=a+delta*i/count,ne=e+(target-e)*i/count;if(!clear(eye(n,na,ne),stock,eye(n)))break;n.az=na;n.el=ne;accepted=i;}
   if(!accepted)return false;n.az=Math.atan2(Math.sin(n.az),Math.cos(n.az));last=null;mount.cancelPending();return project(n);}
 function zoom(delta){if(!presented()||mount.awaiting||!Number.isFinite(delta))return false;const z=clamp(near.zoom*Math.exp(delta),.72,1.65);if(z===near.zoom)return false;near.zoom=z;last=null;mount.cancelPending();return project(near);}
 function recenter(){return !!near&&focus(near.key);}
 function leave(){if(!near)return false;const n=near;near=null;last=null;mount.cancelPending();restore(n.saved);handback=true;return true;}
 function layoutChanged(){if(!near)return false;last=null;mount.cancelPending();return project(near);}
 function prepare(){last=null;if(!near||!scope())return null;return project(near)?mount.prepare(camera,renderer,scene):null;}
 function present(ticket){if(!near||!scope()||!ticket||!mount.present(ticket,renderer,scene)){last=null;return false;}last=mount.submission;return !!last;}
 function ordinary(draw){if(!near&&handback&&draw&&draw.camera===camera&&draw===mount.submission){handback=false;return true;}return false;}
 function clearScreen(points){return points.every(([sx,sy])=>{const top=d.elementFromPoint?.(sx,sy);return !top||top===root||top===canvas;});}
 function proof(){const receipt=presented();if(!receipt)return null;if(cachedDraw!==receipt){cachedDraw=receipt;cachedProof=readProof(receipt);}return cachedProof&&clearScreen(cachedProof.screen)?cachedProof:null;}
 function readProof(receipt){const n=near,f=n.face;
   if(!f||!within(f,model)||!shown(f))return null;
   const l=layout();if(!l)return null;f.updateWorldMatrix(true,false);
   const world=f.getWorldPosition(V()),view=camera.getWorldPosition(V()),front=V(0,0,1).applyNormalMatrix(normal.getNormalMatrix(f.matrixWorld));
   if(front.dot(view.clone().sub(world).normalize())<.17)return null;
   const {width:w,height:h}=f.geometry.parameters,stock=solids(),points=[[-.42,-.42],[.42,-.42],[-.42,.42],[.42,.42],[0,0]],screen=[];
   // Fresh submission authority is never cached. Only unchanged physical
   // triangle visibility can be reused across frames with identical scene,
   // model state, view, viewport and real opaque mesh transforms.
   const old=geometryProof;if(old&&old.face===f&&old.state===receipt.state&&same(old.pose,receipt.pose)&&same(old.layout,l)&&same(old.stock,stock)){
     return old.value&&clearScreen(old.value.screen)?freeze({...old.value,draw:receipt}):null;}
   geometryProof={face:f,state:receipt.state,pose:receipt.pose,layout:l,stock,value:null};
   for(const [x,y] of points){const p=f.localToWorld(V(x*w,y*h,0)),q=p.clone().project(camera);if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.985)return null;
     const sx=l[0]+(q.x+1)*l[2]/2,sy=l[1]+(1-q.y)*l[3]/2;screen.push([sx,sy]);
     const dir=p.clone().sub(view),distance=dir.length();ray.set(view,dir.normalize());ray.far=distance+.0001;
     const possible=stock.filter(a=>{const q=ray.ray.intersectBox(a.b,hit);return a.b.containsPoint(view)||q&&q.distanceTo(view)<=ray.far;}),candidates=[];
     for(const z of possible){if(mergedMesh(z)){const tris=localTriangles(z);if(tris){if(mergedSegment(view,p,tris,.0001)){ray.far=Infinity;return null;}continue;}}candidates.push(z.o);}
     // The original face, not another mesh or a screen-space proxy, must
     // actually be first at every checked point.
     if(ray.intersectObjects(candidates,false).find(solid)?.object!==f){ray.far=Infinity;return null;}
   }
   ray.far=Infinity;const px=Math.max(...screen.map(p=>p[0]))-Math.min(...screen.map(p=>p[0])),py=Math.max(...screen.map(p=>p[1]))-Math.min(...screen.map(p=>p[1]));
   if(px<58||py<26)return null;
   const value=freeze({draw:receipt,scene,model,face:f,screen:freeze(screen.map(freeze)),pixels:freeze([px,py]),observation:false,interaction:true});geometryProof.value=value;return clearScreen(value.screen)?value:null;
 }
 return freeze({enter,focus,rotate:change,zoom,recenter,leave,layoutChanged,prepare,present,presented,proof,ordinary,get active(){return !!near;},get handback(){return handback;},get focusKey(){return near?.key??null;},get focusCard(){return near?.key==='card'?near.face.parent?.userData?.caseId??null:null;},get pose(){return near?freeze({az:near.az,el:near.el,zoom:near.zoom,center:near.center.toArray(),radius:near.radius}):null;}});
}
return freeze({install});
});
