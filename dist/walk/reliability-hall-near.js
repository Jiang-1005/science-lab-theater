/* A movable lens on the existing information pavilion and the unmodified
 * original card/reader meshes. No private camera, model, renderer or record. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReliabilityHallNear=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),rad=Math.PI/180;
function install({T,scene,mount,room,camera,renderer,canvas,root,scope}={}){
 if(!T?.Raycaster||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||!mount?.healthy()||!mount?.model?.root||typeof scope!=='function')return null;
 const V=(...x)=>new T.Vector3(...x),model=mount.model.root,d=root.ownerDocument,ray=new T.Raycaster(),box=new T.Box3(),hit=V(),normal=new T.Matrix3();
 let near=null,last=null,handback=false,cachedDraw=null,cachedProof=null,pairTrial=null,pairDraw=null;let geometryProof=new WeakMap();
 // Capture the actual installed donor parts once. A later same-name substitute is not a reader.
 const pairSources=['reliability-decision-a','reliability-decision-b','museum-anonymous-badge-a','museum-anonymous-badge-b'].map(name=>{
   const o=model.getObjectByName(name),g=o?.geometry,m=o?.material,pos=g?.attributes?.position,idx=g?.index;
   return {o,g,m,pos,idx,pv:pos?.version,iv:idx?.version,map:m?.map,image:m?.map?.image};});
 const sourceExact=r=>!!r.o&&!!r.g&&!!r.m&&r.o.geometry===r.g&&r.o.material===r.m&&r.g.attributes.position===r.pos&&r.g.index===r.idx&&r.pos?.version===r.pv&&r.idx?.version===r.iv&&r.m.map===r.map&&r.map?.image===r.image&&!!r.image;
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
 function makePair(stock){
   const faces=pairSources.map(r=>r.o),l=layout();
   if(!l||!pairSources.every(sourceExact)||new Set(faces).size!==4||faces.some(f=>!f?.isMesh||!shown(f)||!within(f,model)||!f.geometry?.parameters))return null;
   for(const f of faces)f.updateWorldMatrix(true,false);
   const aspect=l[2]/l[3],center=faces[0].getWorldPosition(V()).add(faces[1].getWorldPosition(V())).multiplyScalar(.5),
     radius=Math.max(1.50,(l[2]<l[3]?1.84*(390/568):2.15*(1280/768))/aspect),n={key:'both',face:null,faces,center,az:-Math.PI/2,el:14*rad,radius,zoom:1,initial:true};
   // Use the actual original eye clearance and original reader lens, not a split view or enlarged proxy.
   for(let i=0;i<9;i++,n.radius+=.12){if(!clear(eye(n),stock))continue;const trial=camera.clone();setLens(n,trial,l);
     if(faces.every((f,j)=>{const {width:w,height:h}=f.geometry.parameters,p=(x,y)=>f.localToWorld(V(x*w,y*h,0)).project(trial),
       frame=[-.5,.5].flatMap(x=>[-.5,.5].map(y=>p(x,y))),ink=[-.42,.42].flatMap(x=>[-.42,.42].map(y=>p(x,y)));
       const size=(k,d)=>(Math.max(...ink.map(v=>v[k]))-Math.min(...ink.map(v=>v[k])))*d/2;
       return frame.every(q=>Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<.985)&&size('x',l[2])>=(j>=2?14:58)&&size('y',l[3])>=(j>=2?14:26);
     }))return n;}
   return null;
 }
 function make(key,stock){if(key==='both')return makePair(stock);const face=faceFor(key);if(!face||!shown(face)||!within(face,model)||!face.geometry?.parameters)return null;
   face.updateWorldMatrix(true,false);const center=face.getWorldPosition(V()),n={key,face,center,az:-Math.PI/2,el:(key==='card'?68:24)*rad,radius:key==='card'?.68:1.02,zoom:1,stock:null};
   const ideal=eye(n);if(!clear(ideal,stock)){let found=false;for(let e=35;e<=85;e+=5){n.el=e*rad;if(clear(eye(n),stock)){found=true;break;}}if(!found)return null;}
   return n;}
 function setLens(n,cam,l){const [,,w,h]=l;cam.position.copy(eye(n));cam.up.set(0,1,0);cam.lookAt(n.center);
   cam.aspect=w/h;cam.near=.035;cam.far=120;cam.zoom=n.zoom;cam.fov=n.key==='card'?(w<h?74:46):(w<h?101:48);
   cam.filmOffset=0;cam.setViewOffset(Math.round(w),Math.round(h),0,-Math.round(h*.10),Math.round(w),Math.round(h));cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 }
 function project(n){const l=layout();if(!l)return false;setLens(n,camera,l);return true;}
 function snapshot(){return {position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,near:camera.near,far:camera.far,zoom:camera.zoom,filmOffset:camera.filmOffset,aspect:camera.aspect,view:camera.view?{...camera.view}:null};}
 function restore(a){camera.position.copy(a.position);camera.quaternion.copy(a.quaternion);camera.up.copy(a.up);for(const k of ['fov','near','far','zoom','filmOffset','aspect'])camera[k]=a[k];
   const l=layout();if(l)camera.aspect=l[2]/l[3];camera.view=a.view?{...a.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function enter(key='card'){if(near||handback||!scope()||!mount.submission||mount.awaiting)return false;const n=make(key,solids());if(!n)return false;
   n.saved=snapshot();near=n;last=null;geometryProof=new WeakMap();mount.cancelPending();if(project(n))return true;restore(n.saved);near=null;return false;}
 function presented(){return near&&scope()&&last&&last===mount.submission&&last.camera===camera&&last.state===mount.state?last:null;}
 function focus(key){if(!presented()||mount.awaiting)return false;const n=make(key,solids());if(!n)return false;n.saved=near.saved;near=n;last=null;geometryProof=new WeakMap();mount.cancelPending();return project(n);}
 function change(da,de){if(!near||!scope()||![da,de].every(Number.isFinite))return false;const n=near,stock=solids(),a=n.az,e=n.el;
   const target=clamp(e+de,-84*rad,89*rad),delta=clamp(da,-Math.PI,Math.PI),count=Math.max(1,Math.ceil(Math.max(Math.abs(delta),Math.abs(target-e))/(4*rad)));
   // Intermediate segments, not just the final eye, must remain outside
   // actual solid apparatus. The target can remain occluded as in a real hall.
   let accepted=0;for(let i=1;i<=count;i++){const na=a+delta*i/count,ne=e+(target-e)*i/count;if(!clear(eye(n,na,ne),stock,eye(n)))break;n.az=na;n.el=ne;accepted=i;}
   if(!accepted)return false;n.az=Math.atan2(Math.sin(n.az),Math.cos(n.az));last=null;mount.cancelPending();return project(n);}
 function zoom(delta){if(!presented()||mount.awaiting||!Number.isFinite(delta))return false;const z=clamp(near.zoom*Math.exp(delta),.72,1.65);if(z===near.zoom)return false;near.zoom=z;last=null;mount.cancelPending();return project(near);}
 function recenter(){return !!near&&focus(near.key);}
 function leave(){if(!near)return false;const n=near;cancelPair();near=null;last=null;pairDraw=null;geometryProof=new WeakMap();mount.cancelPending();restore(n.saved);handback=true;return true;}
 function layoutChanged(){if(!near)return false;cancelPair();last=null;pairDraw=null;mount.cancelPending();return project(near);}
 // Four real printed planes must submit all their own triangles with color writes in the original scene.
 // No extra render and no additional record authority. In an occluded free view stable navigation
 // is still possible, but a provisional data command can't be committed from an unseen result.
 function cancelPair(){const p=pairTrial;pairTrial=null;return p?p.finish(false):false;}
 function beginPair(ticket,n){
   const gl=renderer.getContext?.(),info=renderer.info,frame=info?.render?.frame,world=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),undo=[];
   if(!gl||!Number.isSafeInteger(frame)||gl.canvas!==canvas||gl.isContextLost?.()!==false)return null;
   for(const o of n.faces)o.updateWorldMatrix(true,false);
   const rows=pairSources.map(r=>({...r,version:r.map?.version,world:r.o.matrixWorld.clone(),start:null,calls:0,done:false}));
   let good=true,active=null,sceneFrame=null;
   const context=()=>renderer.getContext?.()===gl&&renderer.info===info&&gl.canvas===canvas&&gl.isContextLost?.()===false&&renderer.domElement===canvas&&camera.matrixWorld.equals(world)&&camera.projectionMatrix.equals(lens);
   const surface=()=>{try{const mask=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);
     return context()&&renderer.getRenderTarget?.()===null&&mask?.length===4&&mask.every(Boolean)&&v?.length===4&&v[0]===0&&v[1]===0&&v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight&&
     gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.SCISSOR_TEST)===false&&canvas.width===gl.drawingBufferWidth&&canvas.height===gl.drawingBufferHeight;
   }catch(_){return false;}};
   const exact=r=>context()&&sourceExact(r)&&shown(r.o)&&within(r.o,model)&&r.o.layers.test(camera.layers)&&opaque(r.m)&&r.map.version===r.version&&
     r.pos?.count===4&&r.idx?.count===6&&r.g.drawRange.start===0&&r.g.drawRange.count>=6&&r.o.matrixWorld.equals(r.world);
   const sameDraw=(r,self,a)=>self===r.o&&a[0]===renderer&&a[1]===scene&&a[2]===camera&&a[3]===r.g&&a[4]===r.m&&(!a[5]||a[5].start===0&&a[5].count>=6)&&exact(r);
   function wrap(o,k,f){const old=Object.getOwnPropertyDescriptor(o,k),previous=o[k];if(typeof previous!=='function'||old&&!Object.hasOwn(old,'value'))return false;
     const fn=function(...a){return f(this,a,()=>previous.apply(this,a));};
     try{Object.defineProperty(o,k,old?{...old,value:fn}:{value:fn,writable:true,configurable:true,enumerable:false});}catch(_){return false;}
     undo.push(()=>{try{if(o[k]!==fn)return false;if(old)Object.defineProperty(o,k,old);else delete o[k];return o[k]===previous;}catch(_){return false;}});return true;
   }
   function valid(){for(const r of rows)r.o.updateWorldMatrix(true,false);return good&&!active&&sceneFrame===frame+1&&info.render.frame===sceneFrame&&context()&&rows.every(r=>r.done&&r.calls===1&&exact(r));}
   function finish(submitted){for(const u of undo.reverse())if(!u())good=false;undo.length=0;return submitted&&valid();}
   if(!rows.every(exact))return null;
   good=wrap(gl,'drawElements',(self,a,run)=>{if(active){const r=active;
     if(self!==gl||r.calls!==0||a[0]!==gl.TRIANGLES||a[1]!==6||a[2]!==(r.idx.array.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT)||a[3]!==0||!surface()||!exact(r))good=false;
     r.calls++;}return run();});
   good=wrap(scene,'onAfterRender',(self,a,run)=>{const v=run();if(self!==scene||a[0]!==renderer||a[1]!==scene||a[2]!==camera||sceneFrame!==null)good=false;else sceneFrame=info.render.frame;return v;})&&good;
   for(const r of rows){
     good=wrap(r.o,'onBeforeRender',(self,a,run)=>{const v=run();if(active||r.start!==null||!sameDraw(r,self,a)||info.render.frame!==frame+1)good=false;active=r;r.start=info.render.triangles;return v;})&&good;
     good=wrap(r.o,'onAfterRender',(self,a,run)=>{if(active!==r||r.done||r.calls!==1||!sameDraw(r,self,a)||info.render.triangles-r.start!==2)good=false;r.done=true;active=null;return run();})&&good;
   }
   if(!good){finish(false);return null;}return {ticket,finish,valid};
 }
 function prepare(){cancelPair();last=null;pairDraw=null;if(!near||!scope()||!project(near))return null;
   const t=mount.prepare(camera,renderer,scene);if(t&&near.key==='both')pairTrial=beginPair(t,near);return t;}
 function present(ticket){const n=near,p=pairTrial;pairTrial=null;const pairOK=p? p.finish(p.ticket===ticket):false;
   if(!n||!scope()||!ticket){last=null;if(n?.initial)leave();return false;}
   const pair=n.key==='both',vis=pair&&pairOK&&readPairProof(ticket);
   if(pair&&(n.initial||mount.awaiting)&&!vis){last=null;mount.cancelPending();if(n.initial)leave();return false;}
   if(!mount.present(ticket,renderer,scene)){last=null;if(n.initial)leave();return false;}last=mount.submission;
   if(pair){pairDraw=pairOK&&vis?{draw:last,valid:p.valid}:null;cachedDraw=last;cachedProof=pairDraw?freeze({...vis,draw:last}):null;n.initial=false;}return !!last;}
 function ordinary(draw){if(!near&&handback&&draw&&draw.camera===camera&&draw===mount.submission){handback=false;return true;}return false;}
 function clearScreen(points){return points.every(([sx,sy])=>{const top=d.elementFromPoint?.(sx,sy);return !top||top===root||top===canvas;});}
 function proof(){const receipt=presented();if(near?.key==='both'&&(!receipt||pairDraw?.draw!==receipt||!pairDraw.valid())){pairDraw=null;cachedDraw=null;cachedProof=null;return null;}
   if(!receipt)return null;if(cachedDraw!==receipt){cachedDraw=receipt;cachedProof=near.key==='both'?readPairProof(receipt):readProof(receipt);}return cachedProof&&clearScreen(cachedProof.screen)?cachedProof:null;}
 function readPairProof(receipt){const n=near,stock=solids(),proofs=n.faces.map((f,i)=>readProof(receipt,f,stock,i>=2));if(proofs.some(p=>!p))return null;
   return freeze({draw:receipt,scene,model,face:null,faces:freeze(n.faces.slice()),screen:freeze(proofs.flatMap(p=>p.screen)),pixels:freeze(proofs.slice(0,2).flatMap(p=>p.pixels)),observation:false,interaction:true});}
 function readProof(receipt,f=near.face,stock=solids(),badge=false){
   if(!f||!within(f,model)||!shown(f))return null;
   const l=layout();if(!l)return null;f.updateWorldMatrix(true,false);
   const world=f.getWorldPosition(V()),view=camera.getWorldPosition(V()),front=V(0,0,1).applyNormalMatrix(normal.getNormalMatrix(f.matrixWorld));
   if(front.dot(view.clone().sub(world).normalize())<.17)return null;
   const {width:w,height:h}=f.geometry.parameters,points=[[-.42,-.42],[.42,-.42],[-.42,.42],[.42,.42],[0,0]],screen=[];
   // Fresh submission authority is never cached. Only unchanged physical
   // triangle visibility can be reused across frames with identical scene,
   // model state, view, viewport and real opaque mesh transforms.
   const old=geometryProof.get(f);if(old&&old.state===receipt.state&&same(old.pose,receipt.pose)&&same(old.layout,l)&&same(old.stock,stock)){
     return old.value&&clearScreen(old.value.screen)?freeze({...old.value,draw:receipt}):null;}
   const cache={face:f,state:receipt.state,pose:receipt.pose,layout:l,stock,value:null};geometryProof.set(f,cache);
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
   if(px<(badge?14:58)||py<(badge?14:26))return null;
   const value=freeze({draw:receipt,scene,model,face:f,screen:freeze(screen.map(freeze)),pixels:freeze([px,py]),observation:false,interaction:true});cache.value=value;return clearScreen(value.screen)?value:null;
 }
 return freeze({enter,focus,rotate:change,zoom,recenter,leave,layoutChanged,prepare,present,presented,proof,ordinary,get active(){return !!near;},get handback(){return handback;},get focusKey(){return near?.key??null;},get focusCard(){return near?.key==='card'?near.face.parent?.userData?.caseId??null:null;},get pose(){return near?freeze({az:near.az,el:near.el,zoom:near.zoom,center:near.center.toArray(),radius:near.radius}):null;}});
}
return freeze({install});
});
