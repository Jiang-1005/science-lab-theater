/* Read-only selection of the two original mounted vessels. No gear actions,
 * camera manipulation, rendering, DOM binding, or publication of placements. */
(function(g,make){
 'use strict';const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirCupPick=api;
})(globalThis,function(g){
 'use strict';
 const F=Object.freeze,IDS=['a','b'],SLOP=F({mouse:5,pen:5,touch:8}),EPS=1e-7,CONTACT=1e-5;
 const finite=(...v)=>v.every(Number.isFinite),same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 const own=(root,n)=>{for(;n;n=n.parent)if(n===root)return true;return false;};
 const shown=n=>{if(!n)return false;for(;n;n=n.parent)if(n.visible===false)return false;return true;};
 const world=n=>{for(;n;n=n.parent)if(n.isScene)return n;return null;};
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const paints=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 const opaque=m=>paints(m)&&!(m.transmission>.05)&&(!m.transparent||(m.opacity??1)>=.98);
 const eventType=e=>e&&Object.hasOwn(SLOP,e.pointerType);
 const pointer=e=>eventType(e)&&e.isPrimary===true&&Number.isSafeInteger(e.pointerId)&&e.pointerId>=0&&finite(e.clientX,e.clientY);
 function area(r,s){
  const {left,top,width,height}=r??{},b=s?.bottom,a=s?.top,l=s?.left,d=s?.right;
  return finite(left,top,width,height,l,a,d,b)&&width>0&&height>0&&l>=0&&a>=0&&d<=width&&b<=height&&d>l&&b>a&&
    (r.right===undefined||Math.abs(r.right-left-width)<EPS)&&(r.bottom===undefined||Math.abs(r.bottom-top-height)<EPS)?
    [left,top,width,height,l,a,d,b]:null;
 }
 function create(T,{mount,mountAPI=g.ScienceStirDissolveMount,scene,currentFrame,allowPointer}={}){
  const kit=mount?.apparatus,root=kit?.root,table=mount?.root;
  if(!T?.Box3||!T?.Vector3||!T?.Matrix4||!T?.Raycaster||!T?.Mesh||
     !scene?.isScene||mountAPI?.isCertified?.(mount)!==true||root!==mount.stage?.root||
     !table?.isGroup||!root?.isGroup||root.name!=='stir-dissolve-rig'||root.parent!==table||world(table)!==scene||
     typeof currentFrame!=='function'||typeof allowPointer!=='function')return null;
  if(!IDS.every(k=>{
   const p=kit.stations?.[k];
   return p?.id===k&&p.root?.parent===root&&p.beaker?.isMesh&&p.residue?.isMesh&&
    p.beaker.parent===p.root&&p.residue.parent===p.root&&p.beaker.geometry?.type==='LatheGeometry'&&
    p.beaker.userData.openTop===true&&p.beaker.name==='stir-dissolve-beaker-'+k&&p.residue.name==='stir-dissolve-solid-'+k;
  }))return null;
  const verify=()=>{try{return !!mount.verify?.();}catch(_){return false;}};
  if(!verify())return null;
  const staticNodes=[table,root,...IDS.flatMap(k=>[kit.stations[k].root,kit.stations[k].beaker])].map(n=>({
   n,p:n.parent,w:n.matrixWorld.elements.slice(),geo:n.geometry,mat:n.material,version:n.geometry?.getAttribute('position')?.version
  }));
  const residues=IDS.map(k=>kit.stations[k]).map(({root:p,residue:n})=>({
   n,p,geo:n.geometry,mat:n.material,version:n.geometry.getAttribute('position')?.version
  }));
  function stillMounted(){
   if(mountAPI.isCertified(mount)!==true||world(table)!==scene||root.parent!==table||!shown(root))return false;
   return staticNodes.every(({n,p,w,geo,mat,version})=>{
    n.updateWorldMatrix(true,false);
    return n.parent===p&&n.geometry===geo&&n.material===mat&&n.geometry?.getAttribute('position')?.version===version&&same(w,n.matrixWorld.elements);
   })&&residues.every(({n,p,geo,mat,version})=>
    n.parent===p&&n.geometry===geo&&n.material===mat&&n.geometry.getAttribute('position')?.version===version);
  }
  const V=(...a)=>new T.Vector3(...a),bounds=new WeakMap(),cast=new T.Raycaster(),
   lo=V(),hi=V(),delta=V(),point=V(),unit=new T.Matrix4().elements,inverse=new T.Matrix4(),
   shape=new T.Box3(),tmp=new T.Box3(),instance=new T.Matrix4(),instanceRay=new T.Mesh(kit.stations.a.beaker.geometry,kit.stations.a.beaker.material);
  let held=null,dead=false;
  function optical(c){
   const isOrtho=c.isOrthographicCamera===true,isPerspective=c.isPerspectiveCamera===true;
   const w=c.matrixWorld?.elements,iw=c.matrixWorldInverse?.elements,p=c.projectionMatrix?.elements,ip=c.projectionMatrixInverse?.elements;
   if(isOrtho===isPerspective||![w,iw,p,ip].every(v=>v?.length===16&&v.every(Number.isFinite))||
      !finite(c.near,c.far)||c.near<0||c.far<=c.near||
      (isOrtho?!(Math.abs(p[11])<EPS&&p[15]>EPS):!(c.near>0&&p[11]<-EPS&&Math.abs(p[15])<EPS)))return null;
   const coherent=(a,b)=>inverse.multiplyMatrices(a,b).elements.every((x,i)=>Math.abs(x-unit[i])<EPS);
   if(!coherent(c.matrixWorld,c.matrixWorldInverse)||!coherent(c.projectionMatrix,c.projectionMatrixInverse))return null;
   return [...w,...iw,...p,...ip,c.near,c.far];
  }
  function frame(){
   if(dead||!stillMounted())return null;
   let f;
   try{f=currentFrame();}catch(_){return null;}
   const c=f?.camera,q=f?.render?.q,data=f?.render?.frame,layers=c?.layers?.mask,scope=f?.scope;
   if(f?.steady!==true||f.scene!==scene||!c?.isCamera||(world(c)&&world(c)!==scene)||
      (!scope||(typeof scope!=='object'&&typeof scope!=='symbol'))||!Number.isInteger(layers)||!layers||
      q?.ok!==true||data?.ok!==true||!Object.isFrozen(f.render)||q!==kit.solution||data!==kit.frame||
      !Object.hasOwn(f.render,'sourceTime')||!Object.is(f.render.sourceTime,kit.sourceTime))return null;
   const a=area(f.rect,f.safeRegion),numbers=optical(c);
   return a&&numbers?{c,a,numbers,layers,scope,q,data}:null;
  }
  function authorize(e,phase){
   if(!e||!finite(e.clientX,e.clientY))return false;
   try{return allowPointer(e,phase)===true;}catch(_){return false;}
  }
  function line(f,e){
   if(!f)return 0;
   const [left,top,w,h,a,b,c,d]=f.a,x=e.clientX-left,y=e.clientY-top;
   if(x<a||x>c||y<b||y>d)return 0;
   // Unproject both legal clipping planes for this exact pixel. Euclidean
   // distance to the camera is not a view-clip test on a perspective diagonal.
   lo.set(x*2/w-1,1-y*2/h,-1).unproject(f.c);hi.set(x*2/w-1,1-y*2/h,1).unproject(f.c);
   const len=delta.subVectors(hi,lo).length();
   if(!finite(lo.x,lo.y,lo.z,hi.x,hi.y,hi.z,len)||len<=EPS)return 0;
   cast.ray.set(lo,delta.divideScalar(len));cast.layers.mask=f.layers;cast.camera=f.c;cast.near=0;cast.far=len;
   return len;
  }
  function vertexBox(o){
   const g0=o.geometry,a=g0?.getAttribute('position');if(!a)return null;
   let old=bounds.get(g0);
   if(old?.a!==a||old.version!==a.version){
    old={a,version:a.version,box:new T.Box3().setFromBufferAttribute(a)};bounds.set(g0,old);
   }
   return old.box;
  }
  function crosses(b,limit){
   return b.containsPoint(cast.ray.origin)||
    !!cast.ray.intersectBox(b,point)&&point.distanceTo(cast.ray.origin)<=limit+CONTACT;
  }
  const hitMeshes=(o,parent)=>{
   if(!o.isInstancedMesh)return cast.intersectObject(o,false);
   // Static instancing algorithms can retain a stale aggregate sphere.
   // A detached ray helper reads real current per-instance transforms only.
   const all=[],local=vertexBox(o);
   instanceRay.geometry=o.geometry;instanceRay.material=o.material;
   try{
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,instance);instanceRay.matrixWorld.multiplyMatrices(o.matrixWorld,instance);
     if(local&&!crosses(tmp.copy(local).applyMatrix4(instanceRay.matrixWorld),cast.far))continue;
     const one=[];instanceRay.raycast(cast,one);
     for(const h of one){h.object=o;all.push(h);}
    }
   }finally{instanceRay.geometry=parent.geometry;instanceRay.material=parent.material;}
   return all;
  };
  function resolve(f,e){
   const len=line(f,e);if(!len)return null;
   const candidates=[];
   for(const id of IDS){
    const {beaker,residue}=kit.stations[id];
    const surfaces=[beaker,residue].filter(o=>shown(o)&&own(root,o)&&o.layers.test(cast.layers));
    const first=cast.intersectObjects(surfaces,false).find(h=>paints(material(h)));
    if(first)candidates.push({id,target:first.object,distance:first.distance,glass:first.object===beaker});
   }
   if(!candidates.length)return null;
   const farthest=Math.max(...candidates.map(p=>p.distance));
   let firstOpaque=null,overpaint=false;
   scene.traverseVisible(o=>{
    if(overpaint||!(o.isMesh||o.isSprite)||!o.layers.test(cast.layers))return;
    const m=[].concat(o.material||[]);
    if(!m.some(opaque))return;
    const paintedOver=m.some(x=>opaque(x)&&x.depthTest===false);
    cast.far=paintedOver?len:Math.min(len,(firstOpaque?.distance??farthest)+CONTACT);
    const local=o.isInstancedMesh||o.isSprite?null:vertexBox(o);
    if(local&&!crosses(shape.copy(local).applyMatrix4(o.matrixWorld),cast.far))return;
    for(const h of hitMeshes(o,kit.stations.a.beaker)){
     const m=material(h);
     if(!opaque(m))continue;
     if(m.depthTest===false){overpaint=true;return;}
     if(!firstOpaque||h.distance<firstOpaque.distance)firstOpaque=h;
    }
   });
   if(overpaint)return null;
   // The farther cup behind an actual opaque surface cannot compete. When two
   // transparent vessels are both genuinely visible on the ray, decline the
   // ambiguous tap rather than assume a label from its screen column.
   const onSight=candidates.filter(h=>!firstOpaque||
     h.distance<firstOpaque.distance-CONTACT||h.target===firstOpaque.object);
   return onSight.length===1?onSight[0]:null;
  }
  const sameView=(a,b)=>a&&b&&a.scope===b.scope&&a.q===b.q&&a.c===b.c&&a.layers===b.layers&&
   same(a.a,b.a)&&same(a.numbers,b.numbers);
  function fresh(e,phase){
   return authorize(e,phase)?frame():null;
  }
  function pick(e){return resolve(fresh(e,'pick'),e)?.id??null;}
  function begin(e){
   if(dead||e?.type!=='pointerdown')return null;
   if(held){if(e.pointerId!==held.id)held=null;return null;}
   if(e.button!==0||!pointer(e)||!verify())return null;
   const start=fresh(e,'down'),hit=resolve(start,e);
   if(!hit)return null;
   const ticket=F({});held={ticket,id:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,time:e.timeStamp,start,hit};
   return ticket;
  }
  const belongs=(ticket,e)=>!!held&&ticket===held.ticket&&e?.pointerId===held.id;
  const compatible=(h,e)=>pointer(e)&&e.pointerType===h.kind&&
   (!finite(h.time,e.timeStamp)||e.timeStamp>=h.time)&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<=SLOP[h.kind];
  function move(ticket,e){
   if(!belongs(ticket,e)||e.type!=='pointermove')return false;
   if(!compatible(held,e)||!sameView(held.start,fresh(e,'move'))){held=null;return false;}
   return true;
  }
  function finish(ticket,e){
   if(!belongs(ticket,e))return null;
   const h=held;held=null;
   if(e.type!=='pointerup'||e.button!==0||!compatible(h,e)||!verify())return null;
   const end=fresh(e,'up');
   if(!sameView(h.start,end))return null;
   const hit=resolve(end,e);
   if(!hit||hit.id!==h.hit.id)return null;
   // Safe live sampling is fine when both events are on the same immutable
   // glass hull. The moving/shrinking residue requires a single exact frame.
   return h.start.data===end.data||(h.hit.glass&&hit.glass&&h.hit.target===hit.target)?hit.id:null;
  }
  function cancel(ticket){if(!held||held.ticket!==ticket)return false;held=null;return true;}
  function invalidate(){const had=!!held;held=null;return had;}
  function dispose(){if(dead)return false;dead=true;invalidate();return true;}
  return F({pick,begin,move,finish,cancel,invalidate,dispose});
 }
 return F({create});
});
