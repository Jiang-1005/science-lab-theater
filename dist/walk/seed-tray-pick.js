/* Same-view seed tray tap. True tray triangles own the hit, never screen
 * order or a HUD rectangle. Does not control a camera, renderer or lesson. */
(function(g,make){'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedTrayPick=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,EPS=1e-8,BLOCK=.00001,SLOP=freeze({mouse:5,pen:5,touch:8}),IDS=freeze(['a','b']);
 const finite=v=>Number.isFinite(v);
 function under(n,p){if(p)for(let o=n;o;o=o.parent)if(o===p)return true;return false;}
 function seen(n){if(!n)return false;for(let o=n;o;o=o.parent)if(o.visible===false)return false;return true;}
 function sceneOf(n){for(let o=n;o;o=o.parent)if(o.isScene)return o;return null;}
 const paint=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 // Translucent glass/light helpers do not hide the read target. An opaque,
 // depth-tested nearer face does. We conservatively count opaque cutouts
 // and full-opacity sprites as blockers rather than guessing their texel alpha.
 const covers=m=>paint(m)&&!(m.transmission>.05)&&(!m.transparent||(m.opacity??1)>=.98);
 const mats=n=>Array.isArray(n.material)?n.material:[n.material];
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const exact=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 function surface(rect,safe){
  const {left,top,width,height}=rect||{};
  if(![left,top,width,height].every(finite)||width<1||height<1||rect.right!==undefined&&(!finite(rect.right)||Math.abs(rect.right-left-width)>EPS)||
     rect.bottom!==undefined&&(!finite(rect.bottom)||Math.abs(rect.bottom-top-height)>EPS))return null;
  const {left:a=0,top:b=0,right:c=width,bottom:d=height}=safe||{};
  if(![a,b,c,d].every(finite)||a<0||b<0||c>width||d>height||a>=c||b>=d)return null;
  return [left,top,width,height,a,b,c,d];
 }
 function staticParts(nodes){
  const frozen=nodes.map(n=>({n,p:n.parent,geo:n.geometry,vertex:n.geometry?.getAttribute('position'),
   epoch:n.geometry?.getAttribute('position')?.version,w:n.matrixWorld.elements.slice(),
   local:[...n.position.toArray(),...n.quaternion.toArray(),...n.scale.toArray()]}));
  return ()=>frozen.every(({n,p,geo,vertex,epoch,w,local})=>n.parent===p&&seen(n)&&n.geometry===geo&&
   n.geometry?.getAttribute('position')===vertex&&vertex?.version===epoch&&exact(n.matrixWorld.elements,w)&&
   exact([...n.position.toArray(),...n.quaternion.toArray(),...n.scale.toArray()],local));
 }
 function create(T,{mount,mountAPI=g.ScienceSeedMount,scene,currentFrame}={}){
  const model=mount?.stage?.root,table=mount?.root,trays=mount?.apparatus?.trays;
  if(!T?.Raycaster||!T?.Box3||!T?.Vector4||!T?.Matrix4||!T?.Mesh||!scene?.isScene||typeof currentFrame!=='function'||
     mountAPI?.isCertified?.(mount)!==true||!model?.isGroup||model!==mount.apparatus.root||model.name!=='seed-instrument'||
     !table?.isGroup||model.parent!==table||sceneOf(table)!==scene||
     !IDS.every(k=>{
      const r=trays?.[k];
      return r?.root?.isGroup&&r.root.name==='tray-'+k&&r.root.parent===model&&r.floor?.isMesh&&under(r.floor,r.root);
     }))return null;
  try{if(!mount.verify?.())return null;}catch(_){return null;}
  const viewingGlass=IDS.flatMap(k=>{
   const id=k.toUpperCase(),n=table.getObjectByName('seed viewing port '+id+' clear safety glass');
   return n?.isMesh&&!n.isInstancedMesh&&under(n,mount.desk.root)&&n.userData.seedViewingPort===id&&
    n.geometry?.getAttribute('position')?.count>0?[n]:[];
  });
  const liveParts=staticParts([table,mount.desk.deck,mount.floor,model,...viewingGlass,
   ...IDS.flatMap(k=>[trays[k].root,trays[k].floor,...trays[k].feet])]);
  const cast=new T.Raycaster(),ndc=new T.Vector2(),clip=new T.Vector4(),view=new T.Matrix4(),
   identity=new T.Matrix4().elements,intermediate=new T.Matrix4(),v=new T.Vector3(),
   bBox=new T.Box3(),scratchBox=new T.Box3(),instance=new T.Matrix4(),caches=new WeakMap(),bounds=new WeakMap();
  // A detached Three ray helper shares the source geometry only during a
  // query. No helper appears in the scene, replaces a mesh, or owns a material.
  const instanceRay=new T.Mesh(mount.desk.deck.geometry,mount.desk.deck.material);
  let held=null,dead=false;
  function matrices(c){
   const a=c.matrixWorld.elements,b=c.matrixWorldInverse.elements,p=c.projectionMatrix.elements,q=c.projectionMatrixInverse.elements;
   // The flight uses a mixed homogeneous projection; a regular Three ray
   // cannot own that transition. Camera and its inverses must be coherent.
   const ortho=c.isOrthographicCamera===true,normal=c.isPerspectiveCamera===true;
   if(ortho===normal||![...a,...b,...p,...q].every(finite)||
      (ortho?!(Math.abs(p[11])<=EPS&&p[15]>EPS):!(p[11]<-EPS&&Math.abs(p[15])<=EPS)))return null;
   const inverses=(x,y)=>intermediate.multiplyMatrices(x,y).elements.every((n,i)=>Math.abs(n-identity[i])<EPS);
   if(!inverses(c.matrixWorld,c.matrixWorldInverse)||!inverses(c.projectionMatrix,c.projectionMatrixInverse))return null;
   return [...a,...b,...p,...q];
  }
  function frame(){
   if(dead||mountAPI.isCertified(mount)!==true||model.parent!==table||sceneOf(table)!==scene||!liveParts())return null;
   let r;
   try{r=currentFrame();}catch(_){return null;}
   const c=r?.camera,t=r?.ticket;
   if(r?.steady!==true||!c?.isCamera||!(t&&typeof t==='object')||
      (r.scene!==undefined&&r.scene!==scene)||(sceneOf(c)&&sceneOf(c)!==scene))return null;
   const area=surface(r.rect,r.safeRegion),numbers=matrices(c),mask=c.layers.mask;
   return area&&numbers&&mask?{c,t,area,numbers,mask}:null;
  }
  const same=(a,b)=>a&&b&&a.c===b.c&&a.t===b.t&&a.mask===b.mask&&exact(a.area,b.area)&&exact(a.numbers,b.numbers);
  function normalized(f,e){
   if(!e||![e.clientX,e.clientY].every(finite))return null;
   const [left,top,w,h,a,b,c,d]=f.area,x=e.clientX-left,y=e.clientY-top;
   return x>=a&&x<=c&&y>=b&&y<=d?ndc.set(x*2/w-1,1-y*2/h):null;
  }
  function inClip(h){
   const p=h.point;clip.set(p.x,p.y,p.z,1).applyMatrix4(view);
   const w=clip.w;
   return w>0&&Math.abs(clip.x)<=w+EPS&&Math.abs(clip.y)<=w+EPS&&Math.abs(clip.z)<=w+EPS;
  }
  function localBounds(n){
   const geometry=n.geometry,a=geometry?.getAttribute('position');
   if(!a)return null;
   let cached=bounds.get(geometry);
   if(!cached||cached.a!==a||cached.tick!==a.version){
    cached={a,tick:a.version,box:new T.Box3().setFromBufferAttribute(a)};bounds.set(geometry,cached);
   }
   if(!n.isInstancedMesh)return cached.box;
   const t=n.instanceMatrix.version,count=n.count,prev=caches.get(n);
   if(prev?.t===t&&prev.count===count&&prev.b===cached)return prev.box;
   const group=new T.Box3();
   for(let i=0;i<count;i++){n.getMatrixAt(i,instance);group.union(scratchBox.copy(cached.box).applyMatrix4(instance));}
   caches.set(n,{b:cached,t,count,box:group});return group;
  }
  function canReach(q){
   if(q.containsPoint(cast.ray.origin))return true;
   return !!cast.ray.intersectBox(q,v)&&v.distanceTo(cast.ray.origin)<=cast.far;
  }
  function inFront(n){
   if(n.isSprite||n.isSkinnedMesh)return true; // no reliable static local bbox
   const q=localBounds(n);
   if(!q)return true;
   bBox.copy(q).applyMatrix4(n.matrixWorld).expandByScalar(EPS);
   return canReach(bBox);
  }
  const blockingHit=(h,m,depth)=>covers(m)&&inClip(h)&&(h.distance<=depth+BLOCK||m.depthTest===false);
  function shadowed(n,depth){
   if(!n.isInstancedMesh)return cast.intersectObject(n,false).some(h=>blockingHit(h,material(h),depth));
   // InstancedMesh.raycast can use a stale built-in aggregate sphere after
   // app code edits an instance. Read the *current* real instance matrices.
   const local=bounds.get(n.geometry)?.box;
   instanceRay.geometry=n.geometry;instanceRay.material=n.material;
   try{
    for(let i=0;i<n.count;i++){
     n.getMatrixAt(i,instance);instanceRay.matrixWorld.multiplyMatrices(n.matrixWorld,instance);
     if(local&&!canReach(bBox.copy(local).applyMatrix4(instanceRay.matrixWorld).expandByScalar(EPS)))continue;
     const contacts=[];instanceRay.raycast(cast,contacts);
     if(contacts.some(h=>blockingHit(h,material(h),depth)))return true;
    }
    return false;
   }finally{instanceRay.geometry=mount.desk.deck.geometry;instanceRay.material=mount.desk.deck.material;}
  }
  function contactBehindViewingGlass(depth){
   if(!viewingGlass.length)return false;
   const far=cast.far;cast.far=Math.min(far,depth+BLOCK);
   try{
    // These two seated safety panes transmit light but not a physical
    // tray tap. Only the actual nearer glass triangles close this ray;
    // ordinary glass inside a tray and unrelated translucent scenery
    // keep the original picking rules.
    return viewingGlass.some(n=>n.layers.test(cast.layers)&&inFront(n)&&
     cast.intersectObject(n,false).some(h=>inClip(h)&&h.distance<=depth+BLOCK));
   }finally{cast.far=far;}
  }
  function resolve(f,e){
   const cursor=f&&normalized(f,e);if(!cursor)return null;
   view.multiplyMatrices(f.c.projectionMatrix,f.c.matrixWorldInverse);
   cast.setFromCamera(cursor,f.c);cast.layers.mask=f.mask;cast.near=0;cast.far=Infinity;
   let selected=null,depth=Infinity;
   for(const k of IDS){
    const mesh=[];
    trays[k].root.traverseVisible(o=>{
     if(o.isMesh&&o.geometry?.getAttribute('position')&&mats(o).some(paint))mesh.push(o);
    });
    const contact=cast.intersectObjects(mesh,false).find(h=>paint(material(h))&&inClip(h));
    if(!contact)continue;
    // End-on views can literally show both trays through their glass.
    // Even if their render layers or paint priority differ, refuse a ray
    // that intersects both real model identities rather than prefer one.
    if(selected!==null)return null;
    selected=k;depth=contact.distance;
   }
   if(selected===null||!finite(depth)||contactBehindViewingGlass(depth))return null;
   let covered=false;
   scene.traverseVisible(o=>{
    if(covered||!(o.isMesh||o.isSprite)||!o.layers.test(cast.layers)||under(o,model)||!mats(o).some(covers))return;
    cast.far=depth+BLOCK;
    if(mats(o).some(m=>covers(m)&&m.depthTest===false))cast.far=Infinity;
    if(inFront(o))covered=shadowed(o,depth);
   });
   return covered?null:selected;
  }
  function pointer(e){
   return e?.isPrimary===true&&Number.isSafeInteger(e.pointerId)&&e.pointerId>=0&&
    Object.prototype.hasOwnProperty.call(SLOP,e.pointerType)&&[e.clientX,e.clientY].every(finite);
  }
  const belongs=(token,e)=>held!==null&&token===held.token&&e?.pointerId===held.id;
  function valid(e){
   return pointer(e)&&e.pointerType===held.kind&&(!finite(e.timeStamp)||!finite(held.at)||e.timeStamp>=held.at)&&
    Math.hypot(e.clientX-held.x,e.clientY-held.y)<=SLOP[held.kind];
  }
  function pick(e){return resolve(frame(),e);}
  function begin(e){
   if(dead||held||e?.type!=='pointerdown'||e.button!==0||!pointer(e))return null;
   const f=frame(),id=resolve(f,e);if(!id)return null;
   const token=freeze({});
   held={token,id:e.pointerId,tray:id,at:e.timeStamp,x:e.clientX,y:e.clientY,kind:e.pointerType,view:f};
   return token;
  }
  function cancel(token){
   if(!held||held.token!==token)return false;held=null;return true;
  }
  function move(token,e){
   if(!belongs(token,e)||e.type!=='pointermove')return false;
   if(!valid(e)||!same(held.view,frame())){cancel(token);return false;}
   return true;
  }
  function finish(token,e){
   if(!belongs(token,e))return null;
   // Consume the owner exactly once, even if it left the real target.
   const start=held,ok=e.type==='pointerup'&&e.button===0&&valid(e);held=null;
   if(!ok)return null;
   const fresh=frame();return same(start.view,fresh)&&resolve(fresh,e)===start.tray?start.tray:null;
  }
  function invalidate(){const had=!!held;held=null;return had;}
  function dispose(){if(dead)return false;invalidate();dead=true;return true;}
  return freeze({pick,begin,move,finish,cancel,invalidate,dispose});
 }
 return freeze({create});
});
