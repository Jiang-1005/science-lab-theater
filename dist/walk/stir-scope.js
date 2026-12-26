/* Actual CSS/optical scope for the two mounted stir vessels. Not a draw or LCD receipt. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirScope=api;
})(globalThis,function(g){
 'use strict';
 const F=Object.freeze,K=['a','b'],EPS=1e-7,MARGIN=1,MIN_CUP_CSS=12;
 const PROBES=[[-1.45,-.65],[1.45,-.65],[-.95,1.29],[.95,1.29]];
 const finite=(...v)=>v.every(Number.isFinite);
 function same(a,b){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
 }
 const world=n=>{for(let o=n;o;o=o.parent)if(o.isScene)return o;return null;};
 const lit=n=>{for(let o=n;o;o=o.parent)if(o.visible===false)return false;return !!n;};
 const mats=n=>Array.isArray(n.material)?n.material:[n.material];
 const hitMaterial=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const paint=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 const solid=m=>paint(m)&&!(m.transmission>.05)&&(!m.transparent||(m.opacity??1)>=.98||m.depthTest===false);
 const rect=n=>{
  const b=n?.getBoundingClientRect?.(),l=b?.left,t=b?.top,w=b?.width,h=b?.height;
  return finite(l,t,w,h)&&w>0&&h>0?F({left:l,top:t,width:w,height:h,right:l+w,bottom:t+h}):null;
 };
 const boxParts=b=>[b.left,b.top,b.right,b.bottom];
 const overlaps=(a,b)=>a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;
 function shown(n,doc,control=false){
  if(!n||n.isConnected!==true||n.ownerDocument!==doc)return false;
  const w=doc.defaultView;
  for(let o=n;o&&o!==doc;o=o.parentElement){
   if(o.hidden||control&&o.inert)return false;
   const s=w?.getComputedStyle?.(o);
   if(s&&(s.display==='none'||['hidden','collapse'].includes(s.visibility)||s.opacity!==undefined&&s.opacity!==''&&Number(s.opacity)===0||s.contentVisibility==='hidden'))return false;
  }
  return true;
 }
 function create(T,{mount,mountAPI=g.ScienceStirDissolveMount,scene,viewport,canvas,station,current,getPresented}={}){
  const kit=mount?.apparatus,rig=kit?.root,desk=mount?.root,doc=canvas?.ownerDocument,
   main=viewport?.parentElement;
  if(!T?.Vector3||!T?.Matrix4||!T?.Box3||!T?.Raycaster||!T?.Mesh||
     !scene?.isScene||mountAPI?.isCertified?.(mount)!==true||!rig?.isGroup||rig!==mount.stage?.root||
     rig.parent!==desk||!desk?.isGroup||world(desk)!==scene||!viewport||canvas?.tagName!=='CANVAS'||
     !underDom(canvas,viewport)||!main||typeof doc?.getElementById!=='function'||
     !station||typeof current!=='function'||typeof getPresented!=='function')return null;
  let cert;try{cert=mount.verify();}catch(_){}
  if(!cert)return null;
  const mountedWater=n=>typeof mount.isWaterSurface==='function'&&mount.isWaterSurface(n)===true;
  const originalWater=n=>n?.geometry?.type==='CircleGeometry'&&n.geometry.parameters.radius>2;
  if(!K.every(k=>{
   const p=kit.stations?.[k],n='stir-dissolve-';
   return p?.id===k&&p.root?.parent===rig&&p.beaker?.parent===p.root&&p.liquid?.parent===p.root&&p.surface?.parent===p.root&&
    p.beaker.isMesh&&p.beaker.name===n+'beaker-'+k&&p.beaker.userData.openTop===true&&p.beaker.geometry?.type==='LatheGeometry'&&
    p.liquid.isMesh&&p.surface.isMesh&&(originalWater(p.surface)||mountedWater(p.surface));
  }))return null;
  const pin=[desk,rig,...K.flatMap(k=>{
   const p=kit.stations[k];return [p.root,p.beaker,p.liquid,p.surface];
  })].map(n=>{
   n.updateWorldMatrix(true,false);
   const pos=n.geometry?.getAttribute('position');
   const morph=n.geometry?.morphAttributes,water=mountedWater(n);
   return {n,parent:n.parent,matrix:n.matrixWorld.elements.slice(),geo:n.geometry,pos,version:pos?.version,water,
    morph:water?['position','normal'].map(k=>(morph[k]||[]).map(a=>({array:a,version:a.version}))):null};
  });
  const V=(...v)=>new T.Vector3(...v),pt=V(),clip=V(),forward=V(),mid=V(),
   surfaceRay=new T.Raycaster(),
   inv=new T.Matrix4(),pose=new T.Matrix4(),model=new T.Matrix4(),instance=new T.Matrix4(),eyeBox=new T.Box3(),box=new T.Box3(),
   ray=new T.Raycaster(),perInstance=new T.Mesh(),bounds=new WeakMap(),instanceBounds=new WeakMap(),worldBounds=new WeakMap();
  const unit=new T.Matrix4().elements;
  let liveEpoch=null,working=null,observed=null,proofCache=null,sight=null,closed=false;
  const pinned=()=>mountAPI.isCertified(mount)===true&&world(desk)===scene&&pin.every(p=>{
   const n=p.n;n.updateWorldMatrix(true,false);
   return n.parent===p.parent&&n.geometry===p.geo&&n.geometry?.getAttribute('position')===p.pos&&p.pos?.version===p.version&&
    (!p.water||mountedWater(n)&&['position','normal'].every((k,i)=>{const x=n.geometry.morphAttributes[k]||[],y=p.morph[i];
     return x.length===y.length&&x.every((a,j)=>a===y[j].array&&a.version===y[j].version);}))&&
    n.matrixWorld.elements.every((x,i)=>Math.abs(x-p.matrix[i])<EPS);
  });
  function optical(c){
   const ortho=c?.isOrthographicCamera===true,persp=c?.isPerspectiveCamera===true,
    w=c?.matrixWorld,wi=c?.matrixWorldInverse,p=c?.projectionMatrix,pi=c?.projectionMatrixInverse,l=c?.layers?.mask;
   const check=(a,b)=>inv.multiplyMatrices(a,b).elements.every((x,i)=>Math.abs(x-unit[i])<EPS);
   if(ortho===persp||c.parent&&world(c)!==scene||!Number.isInteger(l)||!l||!finite(c.near,c.far)||c.near<0||c.far<=c.near||
      ![w,wi,p,pi].every(m=>m?.elements?.length===16&&m.elements.every(Number.isFinite))||
      (ortho?!(Math.abs(p.elements[11])<EPS&&p.elements[15]>EPS):!(c.near>0&&p.elements[11]<-EPS&&Math.abs(p.elements[15])<EPS))||
      !check(w,wi)||!check(p,pi))return null;
   pose.compose(c.position,c.quaternion,c.scale);
   if(c.matrixAutoUpdate===false)pose.copy(c.matrix);
   if(c.parent)pose.premultiply(c.parent.matrixWorld);
   if(!pose.elements.every((x,i)=>Math.abs(x-w.elements[i])<EPS))return null;
   return [...w.elements,...wi.elements,...p.elements,...pi.elements,c.near,c.far,l];
  }
  function capture(view){
   if(closed||!pinned()||!shown(canvas,doc)||!shown(viewport,doc)||doc.hidden!==false||
      doc.visibilityState&&doc.visibilityState!=='visible')return null;
   const f=current(),r=f?.renderer,dock=f?.dock,mode=f?.mode,inspection=f?.inspection;
   if(!view?.isCamera||f?.station!==station||f.scene!==scene||f.camera!==view||r?.domElement!==canvas||dock!==station.controls?.element||
      !shown(dock,doc,true)||!underDom(dock,main)||f.atBench!==true||f.busy||f.traveling||f.menuOpen||
      ['directory','lab','destinations'].some(id=>doc.getElementById(id)?.open===true)||
      !Number.isFinite(f.timeMs)||f.timeMs<0||f.steady!==true||!['walk','front','rear','whole'].includes(mode)||
      (mode==='walk'?view.isPerspectiveCamera!==true:inspection?.camera!==view||inspection.mode!==mode||
       inspection.settled!==true||view.isOrthographicCamera!==true))return null;
   const gl=r.getContext?.();
   if(typeof r.getRenderTarget==='function'&&r.getRenderTarget()!==null||r.getScissorTest?.()===true)return null;
   if(!gl||typeof gl.isContextLost!=='function'||gl.isContextLost()!==false||gl.canvas!==canvas)return null;
   const area=rect(canvas),vp=rect(viewport),d=rect(dock),s=f.layout?.safeRegion;
   if(!area||!vp||!d||!overlaps(d,area)||!same(boxParts(area),boxParts(vp))||!s||
      !finite(s.left,s.top,s.right,s.bottom)||s.left<0||s.top<0||s.right>area.width||s.bottom>area.height||
      s.right<=s.left||s.bottom<=s.top||f.layout.width!==area.width||f.layout.height!==area.height)return null;
   const safe=F({left:s.left,top:s.top,right:s.right,bottom:s.bottom});
   const overlay=[],domRefs=[];
   for(const n of [dock,...['.topbar','.statusWidget','.keys','.movement','#enter-hall','#stop-travel'].map(sel=>main.querySelector?.(sel))]){
    if(!shown(n,doc))continue;
    const b=rect(n);
    if(!b||!overlaps(area,b))continue;
    overlay.push(b);domRefs.push(n,...boxParts(b));
   }
   const lens=optical(view);
   return lens?{view,mode,gl,r,dock,area,safe,overlay,timeMs:f.timeMs,
    ids:[r,gl,view,mode,dock,f.ownerEpoch??station,...domRefs],
    exact:[...lens,...boxParts(area),...boxParts(safe)]}:null;
  }
  function underDom(n,p){for(let o=n;o;o=o.parentElement)if(o===p)return true;return false;}
  const sameScope=(a,b)=>a&&b&&same(a.ids,b.ids)&&same(a.exact,b.exact);
  function pixel(s,w){
   forward.copy(w).applyMatrix4(s.view.matrixWorldInverse);clip.copy(w).project(s.view);
   if(!finite(clip.x,clip.y,clip.z)||forward.z>=0||clip.z<=-1||clip.z>=1)return null;
   return {x:(clip.x+1)*s.area.width/2,y:(1-clip.y)*s.area.height/2,nx:clip.x,ny:clip.y};
  }
  function cupFit(s){
   const raf=s.safe,projected=[];
   for(const id of K){
    const {beaker,liquid,surface}=kit.stations[id];
    if(![beaker,liquid,surface].every(n=>n.layers.test(s.view.layers)&&mats(n).some(paint)))return null;
    const a=beaker.geometry.getAttribute('position');
    model.multiplyMatrices(s.view.projectionMatrix,s.view.matrixWorldInverse).multiply(beaker.matrixWorld);
    const e=model.elements;
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    for(let i=0;i<a.count;i++){
     const x=a.getX(i),y=a.getY(i),z=a.getZ(i),
      w=e[3]*x+e[7]*y+e[11]*z+e[15],d=(e[2]*x+e[6]*y+e[10]*z+e[14])/w,
      u=(1+(e[0]*x+e[4]*y+e[8]*z+e[12])/w)*s.area.width/2,
      v=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/w)*s.area.height/2;
     if(!finite(u,v,d)||w<=EPS||d<=-1||d>=1||u<raf.left+MARGIN||u>raf.right-MARGIN||v<raf.top+MARGIN||v>raf.bottom-MARGIN)return null;
     l=Math.min(l,u);t=Math.min(t,v);r=Math.max(r,u);b=Math.max(b,v);
    }
    const q={left:l+s.area.left,top:t+s.area.top,right:r+s.area.left,bottom:b+s.area.top};
    if(r-l<MIN_CUP_CSS||b-t<MIN_CUP_CSS||s.overlay.some(o=>overlaps(q,o)))return null;
    projected.push(F({id,cssWidth:r-l,cssHeight:b-t}));
   }
   return F(projected);
  }
  function boxFor(o){
   const g=o.geometry,a=g?.getAttribute('position');
   if(!a?.count||o.isSprite||o.isSkinnedMesh||o.morphTargetInfluences?.some(x=>x!==0))return null;
   let q=bounds.get(g);
   if(q?.a!==a||q.version!==a.version){
    q={a,version:a.version,box:new T.Box3().setFromBufferAttribute(a)};
    bounds.set(g,q);
   }
   if(!o.isInstancedMesh)return q.box;
   const m=o.instanceMatrix,old=instanceBounds.get(o);
   if(old?.m===m&&old.version===m.version&&old.count===o.count&&old.q===q)return old.box;
   const b=new T.Box3();
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);b.union(box.copy(q.box).applyMatrix4(instance));}
   instanceBounds.set(o,{m,version:m.version,count:o.count,q,box:b});return b;
  }
  function line(s,target,p){
   const n=pixel(s,p);if(!n)return null;
   const {left,right,top,bottom}=s.safe;
   if(n.x<left+MARGIN||n.x>right-MARGIN||n.y<top+MARGIN||n.y>bottom-MARGIN)return null;
   const a=V(n.nx,n.ny,-1).unproject(s.view),b=V(n.nx,n.ny,1).unproject(s.view),dir=b.sub(a),far=dir.length();
   if(!finite(far)||far<=EPS)return null;
   dir.divideScalar(far);
   const x=mid.copy(p).sub(a).dot(dir);
   return x>0&&x<far?{target,p,a,dir,far,len:x+EPS}:null;
  }
  function blocked(shot,o,overlay){
   const l=overlay?shot.far:shot.len;
   ray.far=l;
   if(!o.isInstancedMesh)return ray.intersectObject(o,false).some(h=>solid(hitMaterial(h))&&(overlay?hitMaterial(h).depthTest===false:true));
   perInstance.geometry=o.geometry;perInstance.material=o.material;
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,instance);perInstance.matrixWorld.multiplyMatrices(o.matrixWorld,instance);
    const hits=[];perInstance.raycast(ray,hits);
    if(hits.some(h=>solid(hitMaterial(h))&&(overlay?hitMaterial(h).depthTest===false:true)))return true;
   }
   return false;
  }
  function projectedBox(o){
   const b=boxFor(o);if(!b)return null;
   let cache=worldBounds.get(o),m=o.matrixWorld.elements;
   if(cache?.source!==b||!same(cache.matrix,m)){
    cache={source:b,matrix:m.slice(),world:new T.Box3().copy(b).applyMatrix4(o.matrixWorld)};
    worldBounds.set(o,cache);
   }
   return cache.world;
  }
  function materialState(m){
   return [m,m?.visible,m?.colorWrite,m?.opacity,m?.transparent,m?.depthTest,m?.side,m?.transmission];
  }
  function intersects(shot,wb,len){
   return !wb||wb.containsPoint(shot.a)||
     (ray.ray.set(shot.a,shot.dir),!!ray.ray.intersectBox(wb,pt)&&pt.distanceToSquared(shot.a)<=len*len);
  }
  function unobstructed(s){
   if(!lit(rig)||!K.every(k=>{
    const x=kit.stations[k];return lit(x.beaker)&&lit(x.surface)&&lit(x.liquid);
   }))return null;
   scene.updateMatrixWorld();
   // A mounted free surface is not the old flat z=0 disk. Use the
   // actual nearest surface from each original planar probe location.
   // The ray travels in this physical surface's own vertical direction,
   // and the subsequent original camera/occluder proof is unchanged.
   const shape=K.flatMap(k=>{const n=kit.stations[k].surface;return mountedWater(n)?[...n.morphTargetInfluences]:[];});
   if(!sameScope(sight?.scope,s)||!same(sight?.shape??[],shape)){
    const shots=K.map(k=>{
     const n=kit.stations[k].surface,water=mountedWater(n);
     return PROBES.map(([x,y])=>{
      if(!water)return line(s,n,V(x,y,0).applyMatrix4(n.matrixWorld));
      surfaceRay.set(V(x,y,1).applyMatrix4(n.matrixWorld),V(0,0,-1).transformDirection(n.matrixWorld));
      surfaceRay.near=0;surfaceRay.far=Infinity;
      const hit=surfaceRay.intersectObject(n,false).find(h=>paint(hitMaterial(h)));
      return hit?line(s,n,hit.point):null;
     });
    });
    if(shots.some(q=>q.some(x=>!x)))return null;
    const paths=shots.flat();
    eyeBox.makeEmpty();
    for(const x of paths){eyeBox.expandByPoint(x.p);eyeBox.expandByPoint(x.a);}
    eyeBox.expandByScalar(EPS);
    sight={scope:s,shape,shots,paths};
   }
   const {shots,paths}=sight,candidates=[],stamp=[];
   let stationary=true;
   scene.traverseVisible(o=>{
    if(!(o.isMesh||o.isSprite)||!o.layers.test(s.view.layers))return;
    const mat=o.material,list=Array.isArray(mat);
    if(list?!mat.some(solid):!solid(mat))return;
    const overlay=list?mat.some(x=>solid(x)&&x.depthTest===false):mat.depthTest===false,wb=projectedBox(o);
    if(!overlay&&wb&&!wb.intersectsBox(eyeBox))return;
    let mask=0,over=0;
    for(let i=0;i<paths.length;i++){
     const shot=paths[i];
     if(intersects(shot,wb,shot.len))mask|=1<<i;
     if(overlay&&intersects(shot,wb,shot.far))over|=1<<i;
    }
    if(!mask&&!over)return;
    candidates.push({o,mask,over});
    const geo=o.geometry,pos=geo?.getAttribute('position'),ix=geo?.index,ins=o.instanceMatrix;
    if(o.isSkinnedMesh||o.morphTargetInfluences?.some(n=>n!==0)||o.isSprite||
       o.raycast!==(o.isInstancedMesh?T.InstancedMesh.prototype.raycast:T.Mesh.prototype.raycast))stationary=false;
    stamp.push(o,mask,over,o.raycast,geo,pos,pos?.version,ix,ix?.version,ins,ins?.version,o.count,
      geo?.drawRange?.start,geo?.drawRange?.count,...o.matrixWorld.elements);
    if(list)stamp.push(mat.length,...mat.flatMap(materialState));
    else stamp.push(1,...materialState(mat));
    for(const q of geo?.groups??[])stamp.push(q.start,q.count,q.materialIndex);
   });
   // Real appearance can change at the same camera (e.g. entering a light
   // box, an occluder moves, display toggles, or another mesh intersects it).
   // Only reuse rays for the identical real blockers, clipped pose, and
   // original fixed liquid-face geometry/materials. Model/UI row stays fresh.
   for(const k of K){
    const n=kit.stations[k].surface;
    stamp.push(n,...n.matrixWorld.elements,n.geometry,n.raycast,...(mountedWater(n)?n.morphTargetInfluences:[]),...mats(n).flatMap(materialState));
   }
   if(stationary&&sameScope(proofCache?.scope,s)&&same(proofCache.stamp,stamp))
    return proofCache.counts.every(n=>n>=2)?proofCache.counts:null;
   ray.layers.mask=s.view.layers.mask;ray.camera=s.view;ray.near=0;
   function receives(shot,i){
    ray.ray.set(shot.a,shot.dir);ray.far=shot.len;
    if(!ray.intersectObject(shot.target,false).some(h=>paint(hitMaterial(h))))return false;
    const bit=1<<i;
    return !candidates.some(({o,mask,over})=>(over&bit)&&blocked(shot,o,true)||(mask&bit)&&blocked(shot,o,false));
   }
   const counts=F(shots.map((set,side)=>{
    let got=0;
    for(let i=0;i<set.length&&got<2;i++)if(receives(set[i],side*set.length+i))got++;
    return got;
   }));
   proofCache=stationary?{scope:s,stamp,counts}:null;
   return counts.every(n=>n>=2)?counts:null;
  }
  function painted(){
   const q=kit.solution,f=kit.frame,t=kit.sourceTime;
   return q?.ok===true&&f?.ok===true&&finite(f.t)&&K.every(k=>{
    const n=kit.stations[k],sample=f[k];
    return sample?.id===k&&n.tool.userData.time===f.t&&n.tool.userData.stir===sample.stir&&n.residue.userData.solidG===sample.solidG;
   })?{q,frame:f,sourceTime:t}:null;
  }
  const samePaint=(a,b)=>a&&b&&a.q===b.q&&a.frame===b.frame&&Object.is(a.sourceTime,b.sourceTime);
  function invalidate(){working=liveEpoch=observed=proofCache=sight=null;}
  function scope(view,phase){
   if(closed)return null;
   try{
    const s=capture(view),fit=s&&cupFit(s);
    if(!fit)return invalidate(),null;
    if(phase==='prepare'){
     if(!sameScope(liveEpoch?.snapshot,s)){
      liveEpoch={snapshot:s,token:F({scene,mount,camera:view,mode:s.mode,kind:'dual-vessel',physicalLCDReadable:false})};
     }
     working={s,key:liveEpoch.token,phase,paint:null};observed=null;return working.key;
    }
    const old=working;
    if(!old||old.s.timeMs!==s.timeMs||!sameScope(old.s,s)||!['before-draw','after-draw'].includes(phase)||
       (phase==='before-draw'?old.phase!=='prepare':old.phase==='prepare'))return invalidate(),null;
    const draw=painted(),counts=draw&&unobstructed(s);
    if(!counts||phase==='after-draw'&&!samePaint(draw,old.paint))return invalidate(),null;
    old.phase=phase;old.paint=draw;
    if(phase==='after-draw')observed={s,key:old.key,fit,counts,paint:draw};
    return old.key;
   }catch(_){invalidate();return null;}
  }
  function currentFrame(){
   if(!observed||closed)return null;
   try{
    // The exact shared draw lease checks our after-draw phase again. A host
    // which did not actually present must return null, even if scope is fit.
    const proof=getPresented(),p=observed;
    if(!p||proof?.timeMs!==p.s.timeMs||!samePaint(proof?.render,p.paint)||!samePaint(painted(),p.paint))return null;
    return F({camera:p.s.view,scene,rect:p.s.area,safeRegion:p.s.safe,render:proof.render,scope:p.key,steady:true});
   }catch(_){invalidate();return null;}
  }
  function dispose(){if(closed)return false;invalidate();closed=true;return true;}
  return F({scope,currentFrame,invalidate,dispose});
 }
 return F({create});
});
