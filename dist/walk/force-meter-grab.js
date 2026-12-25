/* A shot from the actually drawn whole-table camera owns this gesture.
 * The original payload, curved hook metal and tray floor are the only
 * pick/drop surfaces. No proxy colliders, commit, DOM, or renderer. */
(function(g,f){'use strict';const api=f(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterGrab=api;
})(globalThis,function(g){
 'use strict';
 const freeze=Object.freeze,GAP=4,MIN_PIPE=1,MIN_BODY=8,MIN_TRAY=4,PAD=.0006,EPS=1e-8,certified=new WeakMap();
 const within=(o,r)=>{for(;o;o=o.parent)if(o===r)return true;return false;};
 const shown=o=>{for(;o;o=o.parent)if(o.visible===false)return false;return true;};
 const sceneOf=o=>{for(;o;o=o.parent)if(o.isScene)return o;return null;};
 const finite=v=>[v?.x,v?.y,v?.z].every(Number.isFinite);
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 // Clear glazing, contact shadows, non-coloured helpers and alpha-masked
 // artwork aren't solid blockers. Opaque groups / instance hits still are.
 const solid=m=>m?.visible!==false&&!!m&&m.transparent!==true&&(m.opacity??1)>=.999&&
  m.depthWrite!==false&&m.colorWrite!==false&&!(m.alphaTest>0&&(m.map||m.alphaMap));
 const solidNode=o=>o.isMesh&&!!o.geometry?.getAttribute('position')?.count&&[].concat(o.material||[]).some(solid);
 const unsafeFace=(s,index)=>{const m=s.material;
  if(!Array.isArray(m))return solid(m);
  const group=s.geometry.groups.find(v=>index>=v.start&&index<v.start+v.count);
  return !!group&&solid(m[group.materialIndex]);
 };
 function size(r,region){
  const {left=0,top=0,width,height}=r||{};
  if(![left,top,width,height].every(Number.isFinite)||width<40||height<40)return null;
  const {left:l=0,top:t=0,right:h=width,bottom:b=height}=region||{};
  if(![l,t,h,b].every(Number.isFinite)||l<0||t<0||h>width||b>height||h-l<28||b-t<28)return null;
  return [left,top,width,height,l,t,h,b];
 }
 // Preflight the trusted, already-mounted physical assembly once. Static
 // supports must still have their exact certified identities / transforms.
 function prepareMount(mount,mountApi=g.ScienceForceMeterMount){
  if(mountApi?.isCertified?.(mount)!==true)return false;
  const refs=[mount.root,mount.floor,mount.desk.deck,...mount.desk.feet,mount.stage.root];
  const old=certified.get(mount);
  for(const o of refs)o.updateWorldMatrix(true,false);
  if(old)return refs.length===old.length&&refs.every((o,i)=>o===old[i].node&&o.parent===old[i].parent&&
   o.geometry===old[i].geo&&o.geometry?.attributes?.position?.version===old[i].version&&o.matrixWorld.equals(old[i].matrix));
  if(!mount.verify())return false;
  certified.set(mount,refs.map(node=>({node,parent:node.parent,geo:node.geometry,version:node.geometry?.attributes?.position?.version,
   matrix:node.matrixWorld.clone()})));
  return true;
 }
 function plan(T,{mount,mountApi=g.ScienceForceMeterMount,render,raycaster}={}){
  const root=mount?.stage?.root,stage=mount?.stage,{payload,hook,tray,needle,zero}=mount?.anchors||{},
    parts=mount?.apparatus?.parts,camera=render?.camera,ticket=render?.ticket,q=ticket?.solution,
    scene=sceneOf(root),cfg=size(render?.rect,render?.safeRegion),
    p=camera?.isPerspectiveCamera===true,o=camera?.isOrthographicCamera===true;
  if(!T?.Raycaster||!T?.Triangle||mountApi?.isCertified?.(mount)!==true||
     !scene||!cfg||!ticket||render.steady!==true||render.view!=='whole'||p===o||
     !q||typeof ticket.selectedLoad!=='string'||q.overload!==false||
     ![payload,hook,tray,needle,zero,parts?.load,parts?.stash,parts?.deck].every(x=>x?.isGroup&&within(x,root))||
     !shown(root)||stage.placement.carried)return null;
  const tubes=hook.children.filter(n=>solidNode(n)&&n.geometry.type==='TubeGeometry');
  if(tubes.length!==1||!Number.isFinite(tubes[0].geometry.parameters?.radius))return null;
  const tube=tubes[0],radius=tube.geometry.parameters.radius,attached=q.attached===true,
    action=attached?'detach':'attach',target=attached?'tray':'hook';
  if((!attached&&q.loaded!==false)||typeof q.attached!=='boolean')return null;
  scene.updateMatrixWorld(true);camera.updateWorldMatrix(true,false);
  const mat=camera.projectionMatrix.clone(),eyeMat=camera.matrixWorld.clone(),rootMat=root.matrixWorld.clone(),
    hookMat=hook.matrixWorld.clone(),trayMat=tray.matrixWorld.clone(),stashMat=parts.stash.matrix.clone(),
    inverseRoot=rootMat.clone().invert(),vp=new T.Matrix4().multiplyMatrices(mat,camera.matrixWorldInverse);
  // A transition may be implemented with a mixed homogeneous projection
  // stored in a PerspectiveCamera. It is not an ordinary picking camera.
  const pr=mat.elements;
  if(!pr.every(Number.isFinite)||p&&!(Math.abs(pr[15])<EPS&&pr[11]<-EPS)||
     o&&!(Math.abs(pr[11])<EPS&&pr[15]>EPS))return null;
  const V=(...x)=>new T.Vector3(...x),B=()=>new T.Box3(),screenV=(...x)=>new T.Vector2(...x),
    qn=(...x)=>new T.Vector4(...x),eye=V().setFromMatrixPosition(eyeMat),forward=V(0,0,-1).transformDirection(eyeMat),
    right=V(1,0,0).transformDirection(eyeMat),up=V(0,1,0).transformDirection(eyeMat);
  const [,,w,h,l,t,r,b]=cfg,clip=x=>qn(x.x,x.y,x.z,1).applyMatrix4(vp);
  function xy(x){
   const c=clip(x);return c.w>0?[(c.x/c.w+1)*w*.5,(1-c.y/c.w)*h*.5,c.z/c.w]:null;
  }
  const inside=s=>!!s&&s.every(Number.isFinite)&&s[0]>=l&&s[0]<=r&&s[1]>=t&&s[1]<=b&&Math.abs(s[2])<=1;
  function setup(ray){
   const R=ray?.ray;
   if(!finite(R?.origin)||!finite(R?.direction)||Math.abs(R.direction.lengthSq()-1)>1e-6||
     (ray.camera&&ray.camera!==camera))return null;
   if(p&&!(eye.distanceToSquared(R.origin)<1e-12&&forward.dot(R.direction)>0))return null;
   if(o&&!(Math.abs(R.origin.clone().sub(eye).dot(forward))<1e-6&&forward.dot(R.direction)>1-EPS))return null;
   const next=R.origin.clone().addScaledVector(R.direction,1);
   if(!inside(xy(next)))return null;
   const near=ray.near??0,far=ray.far??Infinity;
   const mask=(ray.layers?.mask??camera.layers.mask)&camera.layers.mask;
   if(!(near>=0&&far>near&&mask))return null;
   cast.set(R.origin,R.direction);cast.near=near;cast.far=far;cast.layers.mask=mask;
   return cast;
  }
  const cast=new T.Raycaster(),cameraRay=new T.Raycaster(),shapeCast=new T.Raycaster(),
    live=()=>sceneOf(root)===scene&&shown(root)&&mountApi.isCertified(mount)&&
     needle.userData.reading===q.needle&&hook.userData.engaged===attached&&zero.userData.trim===q.trim&&
     parts.load.userData.id===(q.loaded?q.load:ticket.selectedLoad)&&
     stage.placement.attached===attached&&payload.parent===(attached&&!stage.placement.carried?parts.load:parts.stash)&&shown(payload);
  function snapshot(now){
   if(now?.ticket!==ticket||now.camera!==camera||now.steady!==true||now.view!=='whole')return false;
   const s=size(now.rect,now.safeRegion);
   if(!s||s.some((x,i)=>x!==cfg[i])||!live())return false;
   camera.updateWorldMatrix(true,false);root.updateWorldMatrix(true,false);
   hook.updateWorldMatrix(true,false);tray.updateWorldMatrix(true,false);
   return prepareWitness()&&camera.layers.mask===cameraMask&&camera.matrixWorld.equals(eyeMat)&&camera.projectionMatrix.equals(mat)&&
    root.matrixWorld.equals(rootMat)&&hook.matrixWorld.equals(hookMat)&&tray.matrixWorld.equals(trayMat);
  }
  const cameraMask=camera.layers.mask,boundsCache=new WeakMap();
  const prepareWitness=()=>!certified.has(mount)||prepareMount(mount,mountApi);
  function objects(){
   const meshes=[];scene.updateMatrixWorld(true);
   scene.traverseVisible(n=>{if(solidNode(n))meshes.push(n);});return meshes;
  }
  function boundsFor(n){
   const attr=n.geometry.getAttribute('position'),version=attr.version,instances=n.instanceMatrix?.version??-1,
    cached=boundsCache.get(n);
   if(cached&&cached.geo===n.geometry&&cached.version===version&&cached.instances===instances&&
      n.count===cached.count&&n.matrixWorld.equals(cached.world))return cached.box;
   if(cached&&cached.version!==version){n.geometry.computeBoundingBox();n.geometry.computeBoundingSphere();}
   if(n.isInstancedMesh)n.computeBoundingBox();
   const units=n.isInstancedMesh?n.boundingBox:slab(n);
   const box=units.clone().applyMatrix4(n.matrixWorld).expandByScalar(EPS);
   boundsCache.set(n,{box,geo:n.geometry,version,instances,count:n.count,world:n.matrixWorld.clone()});
   return box;
  }
  const entry=V();
  function hit(c,meshes,ignorePayload=false){
   // Order only by a conservative world-box entry. Then intersect the
   // genuine triangles in that order and stop at the known nearest depth;
   // a distant granite shell behind the bench never needs face tests.
   const list=[],limit=c.far;
   for(let i=0;i<meshes.length;i++){
    const n=meshes[i];if((ignorePayload&&within(n,payload))||!n.layers.test(c.layers))continue;
    const b=boundsFor(n),at=b.containsPoint(c.ray.origin)?0:
      c.ray.intersectBox(b,entry)?entry.distanceTo(c.ray.origin):Infinity;
    if(Number.isFinite(at)&&at<=limit)list.push([at,i,n]);
   }
   let first=null,which=Infinity;
   for(const [at,i,n] of list.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    if(at>c.far)break;
    const found=c.intersectObject(n,false).find(x=>solid(material(x))&&inside(xy(x.point)));
    if(found&&(!first||found.distance<first.distance||found.distance===first.distance&&i<which)){
     first=found;which=i;c.far=Math.min(limit,first.distance+EPS);
    }
   }
   c.far=limit;
   return first;
  }
  function makeRay(s){
   if(!inside(s))return null;
   const v=screenV(2*s[0]/w-1,1-2*s[1]/h);
   cameraRay.setFromCamera(v,camera);cameraRay.layers.mask=cameraMask;
   cameraRay.near=0;cameraRay.far=Infinity;
   return cameraRay;
  }
  function targetHit(h){
   if(!h)return false;
   if(!attached)return h.object===tube;
   if(!within(h.object,tray)||!h.face?.normal)return false;
   const point=h.point.clone().applyMatrix4(trayMat.clone().invert());
   const normal=h.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(h.object.matrixWorld));
   if(normal.y<.93||Math.abs(point.x)>2.56||Math.abs(point.z)>2.96)return false;
   // Original interior enamel floor top .6295u and concentric support
   // rings (outer radius 2.12u). Rim, screw heads and front panel do not
   // support the weight. The hit must be an original face, not this range.
   return point.y>=.620&&point.y<=.6305||
    point.y>.6305&&point.y<=.747&&Math.hypot(point.x,point.z)<=2.17;
  }
  const corners=(box,map=x=>x)=>{
   const out=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])out.push(map(V(x,y,z)));
   return out;
  };
  function slab(n){
   if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
   return n.geometry.boundingBox;
  }
  function pointsUnder(source,matrix){
   const ats=[];
   source.traverseVisible(n=>{if(solidNode(n)){
    ats.push(...corners(slab(n),v=>{v.applyMatrix4(n.matrixWorld);if(matrix)v.applyMatrix4(matrix);return v;}));
   }});return ats;
  }
  function frameBox(pts){
   const box=[Infinity,Infinity,-Infinity,-Infinity];
   for(const s of pts.map(xy)){
    if(!s||!s.every(Number.isFinite)||Math.abs(s[2])>1)return null;
    box[0]=Math.min(box[0],s[0]);box[1]=Math.min(box[1],s[1]);box[2]=Math.max(box[2],s[0]);box[3]=Math.max(box[3],s[1]);
   }
   return box.every(Number.isFinite)?box:null;
  }
  const safeBox=f=>!!f&&f[0]>=l&&f[1]>=t&&f[2]<=r&&f[3]<=b;
  const separation=(a,c)=>Math.hypot(Math.max(0,a[0]-c[2],c[0]-a[2]),Math.max(0,a[1]-c[3],c[1]-a[3]));
  const dist=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0;
  if(!snapshot(render)||!setup(raycaster))return null;
  const solids=objects(),press=hit(cast,solids);
  if(!press||!within(press.object,payload))return null;
  const startWorld=press.point.clone(),startPx=xy(startWorld),
    realWorld=payload.matrixWorld.clone(),originalEye=V().setFromMatrixPosition(realWorld),
    hull=pointsUnder(payload,realWorld.clone().invert()),bodyOutline=frameBox(hull.map(v=>v.clone().applyMatrix4(realWorld))),
    rigidAt=parts.stash.matrix.clone(),pivotMatrix=payload.matrix.clone(),
    localEye=originalEye.clone().applyMatrix4(inverseRoot),
    bound=B().setFromPoints(pointsUnder(parts.deck)),
    destinationBox=frameBox(pointsUnder(attached?tray:tube));
  if(!safeBox(bodyOutline)||!destinationBox||Math.min(bodyOutline[2]-bodyOutline[0],bodyOutline[3]-bodyOutline[1])<MIN_BODY||hull.length<8)return null;

  function contactScale(h){
   const a=h.point;
   if(!attached){
    const rad=radius*V().setFromMatrixColumn(tube.matrixWorld,0).length();
    return Math.min(...[right,up].map(d=>dist(xy(a.clone().addScaledVector(d,rad)),xy(a.clone().addScaledVector(d,-rad)))))>=MIN_PIPE;
   }
   const A=V(-1.64,.6295,0).applyMatrix4(trayMat),B=V(1.64,.6295,0).applyMatrix4(trayMat),
     C=V(0,.6295,-1.64).applyMatrix4(trayMat),D=V(0,.6295,1.64).applyMatrix4(trayMat),
     [a0,a1,b0,b1]=[A,B,C,D].map(xy);
   if(![a0,a1,b0,b1].every(Boolean))return false;
   const u=[a1[0]-a0[0],a1[1]-a0[1]],v=[b1[0]-b0[0],b1[1]-b0[1]],area=Math.abs(u[0]*v[1]-u[1]*v[0]);
   return area/Math.max(Math.hypot(...u),Math.hypot(...v))>=MIN_TRAY;
  }
  const witnesses=attached?[-1.9,-.9,0,.9,1.9].flatMap(x=>[-1.95,-.7,.7,1.95].map(z=>V(x,.6295,z).applyMatrix4(trayMat))):
   [.16,.28,.39,.50,.62,.75,.87,.96].map(t=>tube.geometry.parameters.path.getPointAt(t).applyMatrix4(tube.matrixWorld));
  // If no real geometry is exposed at usable scale, decline this gesture.
  // The original explicit hang/remove controls stay available to the host.
  if(!witnesses.some(w=>{
   const probe=makeRay(xy(w)),h=probe&&hit(probe,solids);
   return targetHit(h)&&contactScale(h);
  })||!prepareMount(mount,mountApi))return null;

  const localCentre=B().setFromPoints(hull).getCenter(V()),moveFrame=new T.Matrix4(),
    workBox=B(),localBox=B(),tri=new T.Triangle(),instance=new T.Matrix4(),object=new T.Matrix4(),im=new T.Matrix4(),
    np=new T.Vector3();
  function overlap(worldBox,mesh,meshWorld){
   const box=slab(mesh);
   if(!box||box.isEmpty()||!workBox.copy(box).applyMatrix4(meshWorld).intersectsBox(worldBox))return false;
   // Conservative bound of the preview in the actual triangle's local
   // coordinates. The final check is against indexed/drawn triangles,
   // not a slab proxy spanning the original open gallery.
   localBox.copy(worldBox).applyMatrix4(im.copy(meshWorld).invert());
   const {geometry:geo}=mesh,index=geo.index,pos=geo.getAttribute('position'),range=geo.drawRange,
    first=range.start,count=Math.min(index?.count??pos.count,first+range.count);
   for(let j=first;j+2<count;j+=3){
    if(!unsafeFace(mesh,j))continue;
    const k=i=>index?index.getX(i):i;
    tri.a.fromBufferAttribute(pos,k(j));tri.b.fromBufferAttribute(pos,k(j+1));tri.c.fromBufferAttribute(pos,k(j+2));
    const {a,b,c}=tri,lo=localBox.min,hi=localBox.max;
    if(Math.max(a.x,b.x,c.x)<lo.x||Math.min(a.x,b.x,c.x)>hi.x||Math.max(a.y,b.y,c.y)<lo.y||
       Math.min(a.y,b.y,c.y)>hi.y||Math.max(a.z,b.z,c.z)<lo.z||Math.min(a.z,b.z,c.z)>hi.z)continue;
    if(localBox.intersectsTriangle(tri))return true;
   }
   return false;
  }
  function air(bounds,meshes){
   const pad=bounds.clone().expandByScalar(PAD);
   if(pad.min.y<=bound.max.y||pad.min.x<bound.min.x||pad.max.x>bound.max.x||
      pad.min.z<bound.min.z||pad.max.z>bound.max.z)return false;
   for(const mesh of meshes){
    if(within(mesh,payload)||!boundsFor(mesh).intersectsBox(pad))continue;
    if(mesh.isInstancedMesh){
     for(let j=0;j<mesh.count;j++){mesh.getMatrixAt(j,instance);object.multiplyMatrices(mesh.matrixWorld,instance);
      if(overlap(pad,mesh,object))return false;
     }
    }else if(overlap(pad,mesh,mesh.matrixWorld))return false;
   }
   return true;
  }
  function projection(pos,meshes,avoid){
   if(!finite(pos)||pos.y<-7.31||pos.y>hook.position.y+6.1)return null; // real donor preview range, never trigger its clamp
   moveFrame.copy(rigidAt).setPosition(pos).premultiply(rootMat).multiply(pivotMatrix);
   const pts=hull.map(x=>x.clone().applyMatrix4(moveFrame)),shownBox=frameBox(pts);
   if(!safeBox(shownBox))return null;
   const gap=separation(shownBox,destinationBox);
   if(gap<GAP||avoid&&separation(shownBox,[avoid[0],avoid[1],avoid[0],avoid[1]])<GAP||!air(B().setFromPoints(pts),meshes))return null;
   // Verify the would-be painted payload against the same scene without
   // creating a duplicate. Invert its rigid move to raycast the actual
   // still-present original triangles, then compare world-ray depths.
   const centre=localCentre.clone().applyMatrix4(moveFrame),ray=makeRay(xy(centre));if(!ray)return null;
   const inverseMove=new T.Matrix4().multiplyMatrices(payload.matrixWorld,moveFrame.clone().invert()),
    old=ray.ray.clone().applyMatrix4(inverseMove),restore=inverseMove.clone().invert();
   shapeCast.set(old.origin,old.direction);shapeCast.layers.mask=cameraMask;
   const onPart=shapeCast.intersectObject(payload,true).find(h=>solid(material(h))&&shown(h.object));
   if(!onPart)return null;
   const at=onPart.point.clone().applyMatrix4(restore);
   if(!inside(xy(at)))return null;
   ray.near=0;ray.far=Math.max(0,ray.ray.origin.distanceTo(at)-EPS);
   if(hit(ray,meshes,true))return null;
   return freeze({preview:freeze({position:freeze(pos.toArray())}),clearancePx:gap});
  }
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(forward,startWorld),goal=attached?
   V().setFromMatrixPosition(stashMat):V().setFromMatrixPosition(hookMat).applyMatrix4(inverseRoot),
   biases=attached?[[0,4.6,0],[-1.8,4.9,0],[2,5,0],[0,4.8,-1.2],[-3.5,5.2,.5]]:
    [[4.3,.6,0],[-4.3,.6,0],[4.7,1.1,.7],[-4.7,1.1,.7],[4.6,1.6,-1.3],[-4.6,1.6,-1.3]];
  function sample({render:latest,raycaster:ray}={}){
   if(!snapshot(latest))return null;
   const fresh=setup(ray);if(!fresh)return null;
   const point=fresh.ray.origin.clone().addScaledVector(fresh.ray.direction,1),surface=objects(),h=hit(fresh,surface),cursor=xy(point);
   if(targetHit(h)&&contactScale(h)){
    // Even while hovering a real contact, keep the existing weight outside
    // and visibly separate. Never request Stage.preview({target:'hook'}).
    for(const delta of biases){
     const proof=projection(goal.clone().add(V(...delta)),surface,cursor);
     if(proof)return freeze({action,target,hitObject:h.object,hitPoint:h.point.clone(),...proof});
    }
    return null; // no defensible in-air pose at this aim; use explicit controls.
   }
   // A visual free-air follow is allowed but never owns a drop or swallows
   // scenery. Only the initial ray's true mesh can make this a gesture.
   if(!fresh.ray.intersectPlane(plane,np))return null;
   const aim=localEye.clone().add(np.clone().applyMatrix4(inverseRoot).sub(startWorld.clone().applyMatrix4(inverseRoot)));
   const dx=cursor[0]-startPx[0],direction=dx<0?-1:1,
    sideways=right.clone().transformDirection(inverseRoot).multiplyScalar(direction);
   for(const shift of [2.7,3.6,-3.0]){
    const proof=projection(aim.clone().addScaledVector(sideways,shift),surface,cursor);
    if(proof)return freeze({action:null,target:null,...proof});
   }
   return null;
  }
  return freeze({kind:'forceMeterPayload',attached,action,target,hitObject:press.object,point:startWorld.clone(),acceptsRender:snapshot,sample});
 }
 // The native zero grip uses its actual top/side metal and the same
 // 0.39-radian-per-small-division screw angle already used by the
 // original apparatus. No inferred touch region or numeric answer label.
 function planZero(T,{mount,mountApi=g.ScienceForceMeterMount,render,raycaster}={}){
  const root=mount?.stage?.root,{zero,needle}=mount?.anchors||{},scene=sceneOf(root),
   camera=render?.camera,ticket=render?.ticket,q=ticket?.solution,cfg=size(render?.rect,render?.safeRegion);
  if(!T?.Raycaster||mountApi?.isCertified?.(mount)!==true||!scene||!root||!zero?.isGroup||!needle?.isGroup||
     !within(zero,root)||!within(needle,root)||!cfg||render.steady!==true||render.view!=='whole'||!camera?.isOrthographicCamera||
     !q||q.loaded!==false||q.overload!==false||!zero.userData.editable||zero.userData.trim!==q.trim||
     ![q.trim,q.trimStep,q.trimMin,q.trimMax].every(Number.isFinite)||q.trimStep<=0||!raycaster?.ray)return null;
  const solidHit=h=>shown(h.object)&&solid(material(h));
  const pressed=raycaster.intersectObject(zero,true).find(solidHit);
  if(!pressed)return null;
  const far=raycaster.far;
  let first;
  try{
   raycaster.far=Math.min(far,pressed.distance+EPS);
   first=raycaster.intersectObject(scene,true).find(solidHit);
  }finally{raycaster.far=far;}
  if(!first||!within(first.object,zero)||!prepareMount(mount,mountApi))return null;
  const parent=zero.parent,xf=parent.matrixWorld.clone(),inverse=xf.clone().invert(),pivot=zero.position.clone(),
   contact=first.point.clone().applyMatrix4(inverse).sub(pivot),plane=new T.Plane(new T.Vector3(0,1,0),-contact.y-pivot.y),
   work=new T.Vector3(),local=new T.Ray(),sector=new T.Vector2(contact.x,contact.z),next=new T.Vector2(),
   world=camera.matrixWorld.clone(),projection=camera.projectionMatrix.clone(),vp=new T.Matrix4().multiplyMatrices(projection,camera.matrixWorldInverse);
  const [,,w,h,l,t,r,b]=cfg;
  function inside(p){
   const v=new T.Vector4(p.x,p.y,p.z,1).applyMatrix4(vp);
   if(!(v.w>0))return false;
   const x=(v.x/v.w+1)*w/2,y=(1-v.y/v.w)*h/2;
   return Math.abs(v.z)<=v.w&&x>=l&&x<=r&&y>=t&&y<=b;
  }
  if(!inside(first.point)||sector.lengthSq()<.55**2||Math.abs(local.copy(raycaster.ray).applyMatrix4(inverse).direction.y)<.20)return null;
  const initial=Math.round(q.trim/q.trimStep),min=Math.round(q.trimMin/q.trimStep),max=Math.round(q.trimMax/q.trimStep);
  let angle=Math.atan2(sector.x,sector.y),turn=0;
  function acceptsRender(now){
   const s=size(now?.rect,now?.safeRegion),p=now?.ticket?.solution;
   return !!p&&now.camera===camera&&now.steady===true&&now.view==='whole'&&s?.every((n,i)=>n===cfg[i])&&
    world.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&sceneOf(root)===scene&&shown(zero)&&
    xf.equals(parent.matrixWorld)&&pivot.equals(zero.position)&&mountApi.isCertified(mount)&&
    p.meter===q.meter&&p.loaded===false&&p.overload===false&&p.trimStep===q.trimStep&&
    zero.userData.editable===true&&zero.userData.trim===p.trim&&needle.userData.reading===p.needle;
  }
  function sample({render:now,raycaster:ray}={}){
   if(!acceptsRender(now)||!ray?.ray||ray.camera!==camera)return null;
   local.copy(ray.ray).applyMatrix4(inverse);
   if(Math.abs(local.direction.y)<.20||!local.intersectPlane(plane,work)||!inside(work.clone().applyMatrix4(xf)))return null;
   next.set(work.x-pivot.x,work.z-pivot.z);
   if(next.lengthSq()>1.93**2||next.lengthSq()<.55**2)return null;
   const dx=next.x-sector.x,dy=next.y-sector.y,d2=dx*dx+dy*dy,
     u=d2?Math.max(0,Math.min(1,-(sector.x*dx+sector.y*dy)/d2)):0;
   if((sector.x+u*dx)**2+(sector.y+u*dy)**2<.55**2)return null;
   const measured=Math.atan2(next.x,next.y),change=Math.atan2(Math.sin(measured-angle),Math.cos(measured-angle));
   turn=Math.max((min-initial)*.39,Math.min((max-initial)*.39,turn+change));
   sector.copy(next);angle=measured;
   return freeze({trim:Number(((initial+Math.round(turn/.39))*q.trimStep).toFixed(12))});
  }
  return freeze({kind:'forceZeroTrim',acceptsRender,sample});
 }
 return freeze({prepareMount,plan,planZero,minimumClearancePx:GAP});
});

