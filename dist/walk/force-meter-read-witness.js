/* Optical eligibility only, after the owner actually draws a stable apparatus. */
(function(root,make){
 'use strict';const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceForceMeterReadWitness=api;
})(globalThis,function(){
 'use strict';
 const W=352,H=2048,cache=new WeakMap(),f=Object.freeze;
 const stop=reason=>f({ok:false,reason}),pass=f({ok:true,reason:null});
 const finite=(...xs)=>xs.every(Number.isFinite),near=(a,b,d=2e-6)=>finite(a,b)&&Math.abs(a-b)<=d;
 const colors=[[8,98,86],[157,62,26],[27,59,70],[66,99,115]];
 const material=o=>!!o&&o.visible!==false&&o.colorWrite!==false&&o.transparent!==true;
 const shown=o=>{if(!o)return false;for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
 const sceneOf=o=>{for(let n=o;n;n=n.parent)if(n.isScene)return n;return null;};
 const sat=(n,a,b)=>Math.max(a,Math.min(b,n));
 function actualInk(tex,sign,count){
  const image=tex?.image,key=sign*count,version=tex?.version;
  if(!tex?.isCanvasTexture||!tex.flipY||image?.width!==W||image.height!==H||
     tex.offset?.x!==0||tex.offset?.y!==0||tex.repeat?.x!==1||tex.repeat?.y!==1||tex.rotation!==0)return null;
  const old=cache.get(tex);
  if(old&&old.image===image&&old.key===key&&old.version===version)return old.ink;
  // Four authored maps. Read each once per material/version; keep only
  // the real tick locations and sampled dark glyph coordinates, not RGBA.
  const data=image.getContext('2d')?.getImageData(0,0,W,H)?.data;
  if(data?.length!==4*W*H)return null;
  const x0=x=>sign>0?x:W-x;
  const matches=(x,y,col)=>{
   const i=(y*W+x)*4;
   return data[i+3]===255&&col.every((n,k)=>Math.abs(data[i+k]-n)<=8);
  };
  function scan(){
   const rows=[],glyphs=new Map();
   for(let i=0;i<=count;i++){
    const yy=Math.round((30.85-(26.7-11.6*i/count))*H/18.69),major=i%5===0;
    const col=colors[i===0?0:i===count?1:major?2:3];
    const probes=(major?[121,73,37]:[73,53,32]).map(x0);
    if(!probes.every(x=>matches(x,yy,col)))return null;
    rows.push({yy,probes});
    if(!major)continue;
    let l=W,r=0,t=H,b=0,pixels=0;
    for(let y=yy-66;y<=yy+66;y++)for(let j=148;j<337;j++){
     const x=x0(j);if(!matches(x,y,col))continue;
     l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);pixels++;
    }
    if(pixels<250||r-l<19||b-t<50)return null;
    const cells=new Map();
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
     if(!matches(x,y,col))continue;
     const a=sat(Math.floor(3*(x-l)/(r-l+1)),0,2),c=sat(Math.floor(3*(y-t)/(b-t+1)),0,2);
     const cx=l+(a+.5)*(r-l+1)/3,cy=t+(c+.5)*(b-t+1)/3,d=(x-cx)**2+(y-cy)**2,key=a+c*3;
     if(!cells.has(key)||cells.get(key).d>d)cells.set(key,{x,y,d});
    }
    glyphs.set(i,{l,r,t,b,points:[...cells.values()]});
   }
   return {rows,glyphs};
  }
  const ink=scan();cache.set(tex,{image,key,version,ink});return ink;
 }
  const geometryBounds=new WeakMap(),instanceBounds=new WeakMap();
 function localBounds(T,o){
  if(o.isSkinnedMesh||o.morphTargetInfluences?.some(x=>x!==0))return null;
  const g=o.geometry,pos=g?.getAttribute('position');
  if(!pos?.count)return null;
  let hit=geometryBounds.get(g);
  if(!hit||hit.pos!==pos||hit.version!==pos.version){
   hit={pos,version:pos.version,box:new T.Box3().setFromBufferAttribute(pos)};
   if(hit.box.isEmpty()||!finite(...hit.box.min,...hit.box.max))return null;
   geometryBounds.set(g,hit);
  }
  if(!o.isInstancedMesh)return hit.box;
  const mx=o.instanceMatrix,old=instanceBounds.get(o);
  if(old?.mx===mx&&old.version===mx.version&&old.count===o.count&&old.geometry===hit)return old.box;
  const pose=new T.Matrix4(),one=new T.Box3(),box=new T.Box3();
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,pose);box.union(one.copy(hit.box).applyMatrix4(pose));}
  if(box.isEmpty()||!finite(...box.min,...box.max))return null;
  instanceBounds.set(o,{mx,version:mx.version,count:o.count,geometry:hit,box});return box;
 }
  const indexedBounds=new WeakMap(),indexSubsets=new WeakMap(),subsetOwner=new WeakMap();
 function clipIndexed(T,o,sight,view){
  const g=o.geometry,p=g?.getAttribute('position'),ix=g?.index,range=g?.drawRange;
  // Ordinary indexed SingleMaterial Mesh only. Retain stock behavior for
  // custom raycasts, instancing, morphing, skinning and grouped materials.
  if(o.type!=='Mesh'||o.raycast!==T.Mesh.prototype.raycast||
     o.getVertexPosition!==T.Mesh.prototype.getVertexPosition||Array.isArray(o.material)||
     g?.groups?.length||g?.morphAttributes?.position?.length||!p?.isBufferAttribute||!ix?.isBufferAttribute||
     p.usage!==T.StaticDrawUsage||ix.usage!==T.StaticDrawUsage||ix.normalized||
     ix.count<900||ix.count%3||!range||!Number.isSafeInteger(range.start)||range.start<0||range.start%3||
     !(range.count===Infinity||(Number.isSafeInteger(range.count)&&range.count>=0&&range.count%3===0)))return o;
  const local=new T.Matrix4().multiplyMatrices(view,o.matrixWorld);
  if(!finite(local.determinant())||Math.abs(local.determinant())<1e-12)return o;
  const {min,max}=sight.clone().applyMatrix4(local.invert()).expandByScalar(1e-6);
  if(!finite(...min,...max))return o;
  let d=indexedBounds.get(g);
  if(!d||d.p!==p||d.ix!==ix||d.pv!==p.version||d.iv!==ix.version){
   const a=new Float64Array(ix.count*2);
   for(let k=0;k<ix.count;k+=3){
    const i=ix.getX(k),j=ix.getX(k+1),l=ix.getX(k+2),b=2*k;
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=p.getX(j),v=p.getY(j),w=p.getZ(j),s=p.getX(l),t=p.getY(l),r=p.getZ(l);
    if(!finite(x,y,z,u,v,w,s,t,r))return o;
    a[b]=Math.min(x,u,s);a[b+1]=Math.min(y,v,t);a[b+2]=Math.min(z,w,r);
    a[b+3]=Math.max(x,u,s);a[b+4]=Math.max(y,v,t);a[b+5]=Math.max(z,w,r);
   }
   d={p,ix,pv:p.version,iv:ix.version,a,scratch:new ix.array.constructor(ix.count)};indexedBounds.set(g,d);
  }
  const {a,scratch}=d,end=Math.min(ix.count,range.start+range.count);
  let n=0,x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let k=range.start;k<end;k+=3){
   const b=2*k;
   if(a[b]>max.x||a[b+1]>max.y||a[b+2]>max.z||a[b+3]<min.x||a[b+4]<min.y||a[b+5]<min.z)continue;
   scratch[n++]=ix.getX(k);scratch[n++]=ix.getX(k+1);scratch[n++]=ix.getX(k+2);
   x0=Math.min(x0,a[b]);y0=Math.min(y0,a[b+1]);z0=Math.min(z0,a[b+2]);
   x1=Math.max(x1,a[b+3]);y1=Math.max(y1,a[b+4]);z1=Math.max(z1,a[b+5]);
  }
  if(!n)return null;
  if(n===end-range.start)return o;
  let proxy=indexSubsets.get(o);
  if(!proxy||proxy.sourceIndex!==ix){
   const shape=new T.BufferGeometry();
   shape.setIndex(new T.BufferAttribute(new ix.array.constructor(ix.count),1));
   shape.boundingBox=new T.Box3();shape.boundingSphere=new T.Sphere();
   proxy=new T.Mesh(shape,o.material);proxy.sourceIndex=ix;indexSubsets.set(o,proxy);subsetOwner.set(proxy,o);
  }
  // These are the original vertex indices in original order, with original
  // attributes and live world transform. Keep stock Three triangle tests.
  const shape=proxy.geometry;
  shape.attributes=g.attributes;shape.index.array.set(scratch.subarray(0,n));shape.setDrawRange(0,n);
  shape.boundingBox.min.set(x0,y0,z0);shape.boundingBox.max.set(x1,y1,z1);
  shape.boundingBox.getBoundingSphere(shape.boundingSphere);
  proxy.material=o.material;proxy.matrixWorld.copy(o.matrixWorld);proxy.layers.mask=o.layers.mask;return proxy;
 }
 function readable(T,{apparatus,camera,measure,solution:q,opaqueRoots=[]}={}){
  if(measure?.readingPermitted!==true||!camera?.isOrthographicCamera||
     !['front','back'].includes(measure.side))return stop('view');
  const {width:w,height:h,safeRegion:r}=measure,sgn=measure.side==='front'?1:-1;
  if(!r||!finite(w,h,r.left,r.right,r.top,r.bottom)||w<=0||h<=0||
     r.left<0||r.top<0||r.right>w||r.bottom>h||r.right<=r.left||r.bottom<=r.top)return stop('view');
  if(!q?.recordable||!q.attached||!q.calibrated||q.overload||q.offScale||
     !finite(q.needle,q.max,q.division)||q.needle<=0||q.needle>q.max)return stop('specimen');
  const count=q.max===2&&q.division===.1?20:q.max===5&&q.division===.2?25:0;
  const V=(...v)=>new T.Vector3(...v),root=apparatus?.root,{scale,needle,hook,payload}=apparatus?.anchors||{},{load}=apparatus?.parts||{};
  const scene=sceneOf(root),placement=apparatus?.placement;
  if(!count||root?.name!=='apparatus'||!scene||!shown(root)||!shown(scale)||!shown(needle)||!shown(load)||
     placement?.attached!==true||placement.carried!==false||payload?.parent!==load||hook?.userData.engaged!==true||
     ![scale,needle,hook,payload,load].every(o=>o&&root.getObjectById(o.id)===o)||
     needle.userData.reading!==q.needle||needle.userData.available!==true)return stop('stamp');
  if(!root.matrixWorld.elements.every(Number.isFinite)||Math.abs(root.matrixWorld.determinant())<1e-12)return stop('stamp');
  const inverse=root.matrixWorld.clone().invert(),back=V(0,0,1).transformDirection(camera.matrixWorld).transformDirection(inverse);
  if(!near(back.x,0)||!near(back.y,0)||!near(back.z,sgn))return stop('view');
  const ms=scale.userData,marks=ms?.marks,needleY=26.7-11.6*q.needle/q.max;
  if(ms?.max!==q.max||ms.division!==q.division||!Array.isArray(marks)||marks.length!==count+1||
     !marks.every((a,i)=>near(a.value,i*q.division)&&near(a.y,26.7-11.6*i/count))||
     !near(V().setFromMatrixPosition(needle.matrixWorld).applyMatrix4(inverse).y,needleY)||
     !(V().setFromMatrixPosition(payload.matrixWorld).distanceTo(V(0,-.348807,0).applyMatrix4(hook.matrixWorld))<=2e-5))return stop('stamp');
  const face=scale.getObjectByName('scale-panel-'+sgn)?.children.find(o=>o.isMesh&&o.material?.map);
  const tip=needle.getObjectByName(sgn===1?'front-needle-tip':'rear-needle-tip'),ring=needle.getObjectByName('ring-index');
  if(!shown(face)||!shown(tip)||!shown(ring)||!material(face.material)||face.material.side!==T.FrontSide||
     V(0,0,1).transformDirection(face.matrixWorld).dot(V(0,0,1).transformDirection(camera.matrixWorld))<.999999)return stop('face');
  const uv=face.geometry.getAttribute('uv'),xy=face.geometry.getAttribute('position');
  if(uv?.count!==4||xy?.count!==4||[0,1,2,3].some(i=>!near(uv.getX(i),.5+xy.getX(i))||!near(uv.getY(i),.5+xy.getY(i))))return stop('face');
  function pixel(world){
   const n=world.clone().project(camera);
   return {world,n,x:(n.x+1)*w/2,y:(1-n.y)*h/2};
  }
  const inView=p=>finite(p.x,p.y,p.n.z)&&Math.abs(p.n.z)<1&&p.x>=r.left+1&&p.x<=r.right-1&&p.y>=r.top+1&&p.y<=r.bottom-1;
  const rect=tip.geometry.getAttribute('position'),radius=ring.geometry.parameters?.radius;
  if(rect?.count!==3||!finite(radius)||radius<=0)return stop('face');
  const v=[0,1,2].map(i=>V().fromBufferAttribute(rect,i).applyMatrix4(tip.matrixWorld));
  const n=[0,1,2].sort((a,b)=>rect.getX(b)-rect.getX(a)),point=v[n[0]],base=v[n[1]].clone().lerp(v[n[2]],.5);
  if(!near(point.clone().applyMatrix4(inverse).y,needleY))return stop('stamp');
  const vertices=v.map(pixel),body=pixel(base.clone().lerp(point,.30)),peak=pixel(base.clone().lerp(point,.87));
  const collar=pixel(V(0,sgn*radius,0).applyMatrix4(ring.matrixWorld));
  if(![...vertices,collar].every(inView))return stop('pointer-crop');
  if(Math.hypot(vertices[n[1]].x-vertices[n[2]].x,vertices[n[1]].y-vertices[n[2]].y)<3||
     Math.hypot(body.x-peak.x,body.y-peak.y)<2)return stop('resolution');
  if(!Array.isArray(opaqueRoots)||opaqueRoots.some(o=>sceneOf(o)!==scene))return stop('view');
  // Orthographic sight volume from camera near to the actual target planes.
  // Cull by conservative boxes before testing real triangles; an entire
  // campus or a horizontal floor must not raycast for each letter sample.
  const sight=new T.Box3(),camBox=new T.Box3(),pose=new T.Matrix4(),work=V();
  for(const p of [...v,collar.world])sight.expandByPoint(p.clone().applyMatrix4(camera.matrixWorldInverse));
  for(let i=0;i<xy.count;i++)sight.expandByPoint(work.fromBufferAttribute(xy,i).applyMatrix4(face.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  sight.max.z=-camera.near;sight.expandByScalar(4e-5);
  const solids=new Set();
  for(const node of [root,...opaqueRoots])node.traverseVisible(o=>{
   if(!o.isMesh||solids.has(o)||!shown(o)||!o.layers.test(camera.layers)||![].concat(o.material).some(material))return;
   const bounds=localBounds(T,o);
   if(!bounds||sight.intersectsBox(camBox.copy(bounds).applyMatrix4(pose.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld))))solids.add(o);
  });
  const picks=[...solids].map(o=>clipIndexed(T,o,sight,camera.matrixWorldInverse)).filter(Boolean),ray=new T.Raycaster(),tmp=V();
  ray.layers.mask=camera.layers.mask;
  function first(p){
   ray.setFromCamera(p.n,camera);ray.near=camera.near;
   ray.far=Math.min(camera.far,tmp.copy(p.world).sub(ray.ray.origin).dot(ray.ray.direction)+3e-5);
   const o=ray.intersectObjects(picks,false).find(hit=>{
    const m=hit.object.material;return material(Array.isArray(m)?m[hit.face?.materialIndex??0]:m);
   })?.object;
   return subsetOwner.get(o)||o;
  }
  if(first(body)!==tip||first(peak)!==tip||first(collar)!==ring)return stop('occluded');
  const ink=actualInk(face.material.map,sgn,count);
  if(!ink)return stop('ink');
  const at=(x,y)=>pixel(V((x+.5)/W-.5,.5-(y+.5)/H,0).applyMatrix4(face.matrixWorld));
  // Minor tick pitch is a real projected interval, not inspector estimates.
  const ticks=ink.rows.map(({yy,probes})=>probes.map(x=>at(x,yy)));
  const step=q.needle/q.division,exact=Math.round(step),whole=near(step,exact,1e-7),lo=Math.min(count-5,Math.floor(step/5+1e-9)*5);
  const intervals=whole&&exact%5===0?[lo,exact-5]:[lo];
  let reason='marks';
  for(const start of new Set(intervals)){
   if(start<0||start+5>count)continue;
   const ruler=ticks.slice(start,start+6),labs=[ink.glyphs.get(start),ink.glyphs.get(start+5)];
   // Use full texel edges; first-to-last pixel centres understate the
   // actual rendered ink height by one source pixel.
   if(!labs.every(a=>[at(a.l-.5,a.t-.5),at(a.r+.5,a.t-.5),at(a.l-.5,a.b+.5),at(a.r+.5,a.b+.5)].every(inView))||
      !ruler.every(row=>row.some(inView))){reason='interval-crop';continue;}
   if(!ruler.every((row,i)=>!i||Math.abs(row[0].y-ruler[i-1][0].y)>=5)||
      !labs.every(a=>Math.abs(at(a.l,a.b+.5).y-at(a.l,a.t-.5).y)>=10)){reason='resolution';continue;}
   // Positions sampled from the actual tick texels differ by at most a
   // raster row from their analytic y. The tip must project to that same y.
   const l=Math.floor(step),u=Math.ceil(step),z=ticks[l][0].y+(ticks[u][0].y-ticks[l][0].y)*(step-l);
   const texelHeight=Math.abs(at(40,101).y-at(40,100).y);
   if(Math.abs(pixel(point).y-z)>texelHeight+1e-6)return stop('alignment');
   if(!labs.every(a=>a.points.every(p=>first(at(p.x,p.y))===face))||
      !ruler.every((row,i)=>row.some(p=>inView(p)&&(first(p)===face||
       (whole&&start+i===exact&&exact%5!==0&&first(p)===tip))))){reason='occluded';continue;}
   return pass;
  }
  return stop(reason);
 }
 function check(T,opts){try{return readable(T,opts);}catch(_){return stop('unproven');}}
 return f({check});
});
