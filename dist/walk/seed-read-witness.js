/* Geometry witness for one rendered native seed tray. It never authorizes
 * the session, predicts growth, reads framebuffer pixels or owns a draw. */
(function(g,f){'use strict';const api=f(g);if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedReadWitness=api;})(globalThis,function(g){'use strict';
 const F=Object.freeze,ANGLE=24*Math.PI/180,R=.84,SCALE=.02,EPS=2e-5,keys=['a','b'];
 const geometry=new WeakMap(),triangles=new WeakMap(),instances=new WeakMap(),subsets=new WeakMap();
 const stop=reason=>F({ok:false,reason}),pass=F({ok:true,reason:null});
 const fin=(...a)=>a.every(Number.isFinite),near=(a,b,e=1e-6)=>fin(a,b)&&Math.abs(a-b)<=e;
 const under=(n,p)=>{if(p)for(let o=n;o;o=o.parent)if(o===p)return true;return false;};
 const shown=n=>{if(!n)return false;for(let o=n;o;o=o.parent)if(o.visible===false)return false;return true;};
 const mats=n=>Array.isArray(n.material)?n.material:[n.material];
 const hitMat=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const paint=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 // Treat true opaque blockers conservatively. The authored glass, covers,
 // paper and transmission layers aren't proof of a pixel-transparent image.
 const mask=m=>paint(m)&&!(m.transmission>.05)&&(!m.transparent||(m.opacity??1)>=.98);
 function local(T,o){
  if(o.isSprite||o.isSkinnedMesh||o.morphTargetInfluences?.some(x=>x!==0))return null;
  const g=o.geometry,p=g?.getAttribute('position');if(!p?.count)return null;
  let box=geometry.get(g);
  if(!box||box.p!==p||box.v!==p.version){
   const bounds=new T.Box3().setFromBufferAttribute(p);
   if(bounds.isEmpty()||!fin(...bounds.min,...bounds.max))return null;
   box={p,v:p.version,bounds};geometry.set(g,box);
  }
  if(!o.isInstancedMesh)return box.bounds;
  const m=o.instanceMatrix,old=instances.get(o);
  if(old?.attribute===m&&old.version===m.version&&old.count===o.count&&old.base===box)return old.bounds;
  const q=new T.Box3(),one=new T.Box3(),mx=new T.Matrix4();
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,mx);q.union(one.copy(box.bounds).applyMatrix4(mx));}
  if(q.isEmpty())return null;
  instances.set(o,{attribute:m,version:m.version,count:o.count,base:box,bounds:q});return q;
 }
 function subset(T,o,region,pose){
  const g=o.geometry,p=g?.getAttribute('position'),i=g?.index,d=g?.drawRange;
  if(o.type!=='Mesh'||o.raycast!==T.Mesh.prototype.raycast||o.getVertexPosition!==T.Mesh.prototype.getVertexPosition||
     Array.isArray(o.material)||g?.groups?.length||g?.morphAttributes?.position?.length||!i?.isBufferAttribute||
     !p?.isBufferAttribute||i.normalized||p.usage!==T.StaticDrawUsage||i.usage!==T.StaticDrawUsage||
     i.count<900||i.count%3||!Number.isSafeInteger(d?.start)||d.start<0||d.start%3||
     !(d.count===Infinity||(Number.isSafeInteger(d.count)&&d.count>=0&&d.count%3===0)))return o;
  const det=pose.determinant();if(!fin(det)||Math.abs(det)<1e-12)return o;
  const {min,max}=region.clone().applyMatrix4(pose.clone().invert()).expandByScalar(EPS);
  let c=triangles.get(g);
  if(!c||c.p!==p||c.i!==i||c.pv!==p.version||c.iv!==i.version){
   const a=new Float64Array(i.count*2);
   for(let j=0;j<i.count;j+=3)for(let k=0;k<3;k++){
    const x=p.getComponent(i.getX(j),k),y=p.getComponent(i.getX(j+1),k),z=p.getComponent(i.getX(j+2),k);
    if(!fin(x,y,z))return o;
    a[2*j+k]=Math.min(x,y,z);a[2*j+k+3]=Math.max(x,y,z);
   }
   c={p,i,pv:p.version,iv:i.version,a};triangles.set(g,c);
  }
  const end=Math.min(i.count,d.start+d.count),a=c.a;
  let n=0,s=subsets.get(o);
  if(!s||s.source!==i){
   const geo=new T.BufferGeometry();geo.setIndex(new T.BufferAttribute(new i.array.constructor(i.count),1));
   geo.boundingBox=new T.Box3();geo.boundingSphere=new T.Sphere();
   s={source:i,geo,proxy:new T.Mesh(geo,o.material)};subsets.set(o,s);
  }
  const {geo,proxy}=s,b=geo.boundingBox;b.makeEmpty();
  for(let j=d.start;j<end;j+=3){
   const k=2*j,x=a[k],y=a[k+1],z=a[k+2],u=a[k+3],v=a[k+4],w=a[k+5];
   if(x>max.x||y>max.y||z>max.z||u<min.x||v<min.y||w<min.z)continue;
   geo.index.array[n++]=i.getX(j);geo.index.array[n++]=i.getX(j+1);geo.index.array[n++]=i.getX(j+2);
   b.min.x=Math.min(b.min.x,x);b.min.y=Math.min(b.min.y,y);b.min.z=Math.min(b.min.z,z);
   b.max.x=Math.max(b.max.x,u);b.max.y=Math.max(b.max.y,v);b.max.z=Math.max(b.max.z,w);
  }
  if(!n)return null;if(n===end-d.start)return o;
  // Preserve original index order, vertices, material, draw sides and layers.
  // The private helper never enters the scene or gets used by a renderer.
  geo.attributes=g.attributes;geo.setDrawRange(0,n);b.getBoundingSphere(geo.boundingSphere);
  proxy.material=o.material;proxy.matrixWorld.copy(o.matrixWorld);proxy.layers.mask=o.layers.mask;return proxy;
 }
 function readable(T,{evidence:e,mount:m,mountAPI=g.ScienceSeedMount,scene,opaqueRoots=[]}={}){
  const k=e?.group,side=e?.side,s=side==='front'?1:-1,c=e?.camera,r=e?.safeRegion,b=e?.rect,w=e?.width,h=e?.height;
  if(!keys.includes(k)||!['front','back'].includes(side)||e.mode!=='near'||e.opticalFit!==true||
     !near(e.pitch,ANGLE)||!near(e.yaw,s===1?0:Math.PI)||!c?.isOrthographicCamera||!near(c.near,.022)||!near(c.far,35)||
     !b||b.width!==w||b.height!==h||!r||!fin(w,h,b.left,b.top,r.left,r.right,r.top,r.bottom)||
     r.left<0||r.top<0||r.right>w||r.bottom>h||r.right-r.left<302||r.bottom-r.top<170)return stop('view');
  const app=m?.apparatus,root=app?.root,tray=app?.trays?.[k],other=app?.trays?.[k==='a'?'b':'a'],box=tray?.root,stamp=e.frame;
  if(mountAPI?.isCertified?.(m)!==true||!scene?.isScene||!shown(root)||root!==m.stage?.root||root.parent!==m.desk?.root||
     m.root!==m.desk.root||!under(root,scene)||!under(m.desk.deck,scene)||c.parent&&!under(c,scene)||
     !Array.isArray(opaqueRoots)||opaqueRoots.some(n=>!under(n,scene))||
     root.name!=='seed-instrument'||box?.parent!==root||other?.root?.parent!==root||box!==e.selected)return stop('mount');
  const V=(...v)=>new T.Vector3(...v),mx=new T.Matrix4(),q=c.projectionMatrix.elements,origin=m.certificate?.origin,
   expected=[SCALE,0,0,0,0,SCALE,0,0,0,0,SCALE,0,origin?.x,origin?.y,origin?.z,1];
  const compatible=(a,b)=>mx.multiplyMatrices(a,b).elements.every((n,i)=>near(n,i%5===0?1:0));
  const eye=V().setFromMatrixPosition(c.matrixWorld),z=V(0,0,1).transformDirection(c.matrixWorld),o=V().setFromMatrixPosition(box.matrixWorld);
  const scale=q[0]*w/2;
  if(!root.matrixWorld.elements.every((n,i)=>near(n,expected[i]))||
     !near(box.position.x,k==='a'?-5.91:5.91)||!near(box.position.y,0)||!near(box.position.z,0)||
     !fin(...q,...c.matrixWorld.elements)||!compatible(c.matrixWorld,c.matrixWorldInverse)||
     !compatible(c.projectionMatrix,c.projectionMatrixInverse)||!near(q[11],0)||!near(q[15],1)||
     !near(z.x,0)||!near(z.y,Math.sin(ANGLE))||!near(z.z,s*Math.cos(ANGLE))||
     !near(eye.x,o.x,.002)||!near(eye.z,o.z+s*R,.002)||
     eye.y-o.y-R*Math.tan(ANGLE)<.019||eye.y-o.y-R*Math.tan(ANGLE)>.033||
     !c.parent&&eye.distanceTo(c.position)>1e-6||
     !near(scale,q[5]*h/2)||!near(scale*.00208,e.minAuthoredMidSectionPx)||e.minAuthoredMidSectionPx<2.5)return stop('view');
  const a=box.userData,known=e.known;
  if(stamp!==app.frame||stamp?.day!==e.day||stamp.source!==e.source||!['manual','sample'].includes(e.source)||
     stamp.onlyObserved!==true||stamp.simulatesGrowth!==false||!Number.isInteger(e.day)||e.day<0||e.day>10||
     a?.box!==k.toUpperCase()||box.name!=='tray-'+k||a.day!==e.day||a.total!==e.total||
     a.germinated!==e.germinated||stamp.counts?.[k]!==e.germinated||a.observed!==known||
     a.example!==(e.source==='sample')||a.observationOnly!==true||e.lid!==tray.cover?.visible||
     e.lid!==(a.air==='limited')||typeof known!=='boolean'||known!==(e.germinated!==null)||
     !Number.isInteger(e.total)||e.total<1||e.total>30||
     known&&(!Number.isInteger(e.germinated)||e.germinated<0||e.germinated>e.total)||
     tray.seeds?.parent!==box||tray.seeds.children.length!==30)return stop('stamp');
  function pixel(world){
   const n=world.clone().project(c);return {world,n,x:(n.x+1)*w/2,y:(1-n.y)*h/2};
  }
  const inView=p=>fin(p.x,p.y,p.n.z)&&Math.abs(p.n.z)<1&&p.x>=r.left+1&&p.x<=r.right-1&&p.y>=r.top+1&&p.y<=r.bottom-1;
  const shots=[],targets=new Set();
  function add(p,node,kind,alternate){
   if(!shown(node)||!node.layers.test(c.layers)||!mats(node).some(paint))return false;
   const px=pixel(p);if(!inView(px))return false;
   shots.push({px,node,kind,alternate});targets.add(node);if(alternate)targets.add(alternate);return true;
  }
  const badges=t=>t.root.children.filter(n=>n.isMesh&&n.material?.map?.isCanvasTexture&&
   n.material.map.image?.width===240&&n.material.map.image?.height===176),pair=badges(tray),opp=badges(other);
  const plate=pair.find(n=>Math.sign(n.position.z)===s);
  if(pair.length!==2||opp.length!==2||!plate||pair[0].material.map!==pair[1].material.map||
     opp.some(n=>n.material.map===plate.material.map)||!near(plate.scale.x,.73)||!near(plate.scale.y,.49)||
     V(0,0,1).transformDirection(plate.matrixWorld).z*s<.99999||
     ![[-.16,0],[0,.18],[.16,0],[0,-.18]].every(([x,y])=>add(V(x,y,0).applyMatrix4(plate.matrixWorld),plate,'badge')))return stop('badge');
  function centre(n){const d=local(T,n);return d?.getCenter(V()).applyMatrix4(n.matrixWorld);}
  function ring(n,i){
   const p=n.geometry.getAttribute('position'),v=V();
   return Array.from({length:8},(_,j)=>v.fromBufferAttribute(p,i*9+j).clone().applyMatrix4(n.matrixWorld));
  }
  const mean=p=>p.reduce((b,x)=>b.add(x),V()).multiplyScalar(1/p.length);
  for(let i=0;i<30;i++){
   const seed=tray.seeds.children[i],sprout=seed.getObjectByName('root-'+k+'-'+(i+1)),
    visible=known&&i<e.total,grown=known&&i<e.germinated;
   if(seed.name!=='seed-'+k+'-'+(i+1)||sprout?.parent!==seed||seed.visible!==visible||sprout.visible!==grown)return stop('stamp');
   if(!visible)continue;
   const bean=seed.getObjectByName('mung-bean'),center=bean&&centre(bean);
   if(!center||!add(center,bean,'bean'))return stop('bean');
   if(!grown)continue;
   const stem=sprout.getObjectByName('radicle'),tip=sprout.getObjectByName('radicle-tip'),d=stem?.geometry;
   if(!stem?.isMesh||!tip?.isMesh||d?.parameters?.tubularSegments!==24||d?.parameters?.radialSegments!==8||
      d.getAttribute('position').count!==225)return stop('root');
   const rings=ring(stem,12).map(pixel),t=pixel(mean(ring(stem,13))),u=pixel(mean(ring(stem,11))),
    dx=t.x-u.x,dy=t.y-u.y,len=Math.hypot(dx,dy);
   const widths=rings.map(p=>(dx*p.y-dy*p.x)/len);
   if(!fin(len,...widths)||len<=0||!rings.every(inView)||Math.max(...widths)-Math.min(...widths)<2.5||
      ![10,12,17,21].every(j=>add(mean(ring(stem,j)),stem,'root'))||
      !add(tip.getWorldPosition(V()),tip,'root',stem))return stop('root');
  }
  if(!known){
   // An unrecorded tray still has its actual label and visible paper.
   // Neither that visible gap nor a missing plant can grant a record.
   const pad=tray.substrate,range=pad&&local(T,pad);
   if(!range||![-.55,0,.55].every(x=>add(V(range.max.x*x,0,range.max.z).applyMatrix4(pad.matrixWorld),pad,'paper')))return stop('paper');
  }
  const sight=new T.Box3(),frame=c.matrixWorldInverse,point=V(),ray=new T.Raycaster(),pose=new T.Matrix4(),objects=[];
  let lowest=Infinity;
  ray.layers.mask=c.layers.mask;
  for(const {px} of shots){sight.expandByPoint(point.copy(px.world).applyMatrix4(frame));lowest=Math.min(lowest,px.world.y);}
  sight.max.z=-c.near;sight.expandByScalar(EPS);
  // Always include the actual scene, not just the current apparatus or a
  // caller-supplied shortlist. This includes the opposite tray and new masks.
  scene.traverseVisible(n=>{
   if(!(n.isMesh||n.isSprite)||!n.layers.test(c.layers))return;
   const target=targets.has(n),list=mats(n),solid=list.some(mask),overlay=solid&&list.some(m=>mask(m)&&m.depthTest===false);
   if(!target&&!solid)return;
   pose.multiplyMatrices(frame,n.matrixWorld);
   const bound=local(T,n),q=bound?bound.clone().applyMatrix4(pose).expandByScalar(EPS):null;
   const full=overlay?sight.clone():sight;if(overlay)full.min.z=-c.far-EPS;
   if(q&&!full.intersectsBox(q))return;
   const helper=subset(T,n,full,pose);
   if(!helper)return;
   // The true near camera looks downward: an object entirely below a
   // sampled point cannot be met before that point. Work on the actual
   // filtered triangle bounds, not the full 61 m floor's camera-side box.
   const used=helper===n?bound:helper.geometry.boundingBox;
   const top=used?used.clone().applyMatrix4(n.matrixWorld).max.y:Infinity;
   if(!overlay&&!target&&top<lowest-EPS)return;
   const tight=helper===n?q:used.clone().applyMatrix4(pose).expandByScalar(EPS);
   objects.push({n,helper,q:tight,top,overlay,solid});
  });
  const scratch=new T.Mesh(),instance=new T.Matrix4(),hits=[];
  function intersect(p){
   const {px,node,kind,alternate}=p;
   ray.setFromCamera(px.n,c);
   const distance=point.copy(px.world).sub(ray.ray.origin).dot(ray.ray.direction),u=point.copy(px.world).applyMatrix4(frame);
   const x=u.x,y=u.y,z=u.z;
   if(!fin(distance)||distance<=c.near||distance>c.far)return false;
   let chosen=Infinity,blocked=Infinity,screen=false;
   for(const v of objects){
    const {n,helper,q,top,overlay,solid}=v,wants=n===node||n===alternate;
    if(!wants&&!solid||!overlay&&!wants&&top<px.world.y-EPS||
       q&&(x<q.min.x||x>q.max.x||y<q.min.y||y>q.max.y||!overlay&&q.max.z<z-EPS))continue;
    ray.near=c.near;ray.far=overlay?c.far:Math.min(c.far,distance+EPS);
    const sample=h=>{
     const t=hitMat(h);
     if(wants&&paint(t))chosen=Math.min(chosen,h.distance);
     else if(mask(t)){if(t.depthTest===false)screen=true;else blocked=Math.min(blocked,h.distance);}
    };
    if(n.isInstancedMesh){
     // Stock raycast can retain a sphere from an older instance layout.
     scratch.geometry=n.geometry;scratch.material=n.material;
     for(let i=0;i<n.count;i++){
      n.getMatrixAt(i,instance);scratch.matrixWorld.multiplyMatrices(n.matrixWorld,instance);
      hits.length=0;scratch.raycast(ray,hits);for(const h of hits)sample(h);
     }
    }else{
     hits.length=0;helper.raycast(ray,hits);for(const h of hits)sample(h);
    }
    if(screen)return false;
   }
   return Number.isFinite(chosen)&&blocked>chosen+1e-7;
  }
  for(const p of shots)if(!intersect(p))return stop('occluded-'+p.kind);
  return pass;
 }
 // The geometry witness alone cannot certify that the same selected tray
 // reached this particular canvas. Borrow only this renderer's own current
 // primitive entries for the exact evidence meshes, during its one draw.
 const nativeOwners=new WeakMap();
 const own=(o,n)=>Object.getOwnPropertyDescriptor(o,n);
 const sameDescriptor=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
 function restoreNative(r){
  if(!r||r.owner[r.name]!==r.wrapper||own(r.owner,r.name)?.value!==r.wrapper)return false;
  try{
   if(r.descriptor)Object.defineProperty(r.owner,r.name,r.descriptor);
   else if(!Reflect.deleteProperty(r.owner,r.name))return false;
   return r.owner[r.name]===r.original&&sameDescriptor(r.descriptor,own(r.owner,r.name));
  }catch(_){return false;}
 }
 function retireNative(r){if(!r)return false;r.active=false;return restoreNative(r);}
 function cleanNative(owner,name){
  const seen=new Set();
  for(;;){
   const r=nativeOwners.get(owner[name]);
   if(!r||r.owner!==owner||r.name!==name)return true;
   if(r.active||seen.has(r.wrapper)||!restoreNative(r))return false;
   seen.add(r.wrapper);
  }
 }
 function borrowNative(owner,name,call){
  if(!cleanNative(owner,name))return null;
  const original=owner[name],descriptor=own(owner,name);
  if(typeof original!=='function')return null;
  const r={owner,name,original,descriptor,active:true,wrapper:null};
  const wrapper=function(...args){
   if(!r.active){
    if(owner[name]===wrapper)restoreNative(r);
    return Reflect.apply(original,this,args);
   }
   return call(original,this,args);
  };
  r.wrapper=wrapper;
  try{
   const d=descriptor&&Object.hasOwn(descriptor,'value')?{...descriptor,value:wrapper}:{value:wrapper,writable:true,configurable:true,enumerable:descriptor?.enumerable??false};
   Object.defineProperty(owner,name,d);
   if(owner[name]!==wrapper)return null;
   nativeOwners.set(wrapper,r);return r;
  }catch(_){return null;}
 }
 const inkKey=m=>[m.visible,m.colorWrite,m.depthTest,m.depthWrite,m.transparent,m.opacity,m.side,m.wireframe,m.forceSinglePass,m.alphaTest,m.color?.getHex()].join('|');
 function selectedPart(o){
  const g=o.geometry,m=o.material,d=g?.drawRange,a=g?.attributes,total=g?.index?.count??a?.position?.count;
  if(!o.isMesh||o.isInstancedMesh||!g?.isBufferGeometry||Array.isArray(m)||!m||
     m.visible!==true||m.colorWrite!==true||m.wireframe||!Number.isFinite(m.opacity)||!(m.opacity>0)||
     !Number.isSafeInteger(total)||total<=0||total%3||d?.start!==0||!(d?.count>=total)||!a?.position)return null;
  const attributes=Object.entries(a).map(([k,p])=>[k,p,p.version,p.array,p.count]);
  const index=g.index;
  return {o,parent:o.parent,g,m,ink:inkKey(m),version:m.version,map:m.map,mapVersion:m.map?.version,world:o.matrixWorld.clone(),
   total,start:d.start,count:d.count,index,iv:index?.version,ia:index?.array,attributes};
 }
 function sameSelected(p){
  const q=selectedPart(p.o);
  return !!q&&p.world.equals(q.world)&&Object.keys(p).every(k=>k==='world'||k==='attributes'||p[k]===q[k])&&
   q.attributes.length===p.attributes.length&&q.attributes.every((a,i)=>a.length===p.attributes[i].length&&a.every((v,j)=>v===p.attributes[i][j]));
 }
 function nativePrimitive(t,p,invoke){
  const {renderer,gl,w,h}=t,borrowed=[];
  let valid=true,calls=0,completed=0,value,returned=false;
  function atPrimitive(name,original,self,args){
   calls++;
   try{
    const bytes=p.index?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes];
    const primitive=p.index?name==='drawElements'&&args.length===4&&args[1]===p.total&&type!==undefined&&args[2]===type&&args[3]===0:
      name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total;
    const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
    if(self!==gl||args[0]!==gl.TRIANGLES||!primitive||renderer.getContext?.()!==gl||gl.isContextLost?.()!==false||
       renderer.getRenderTarget?.()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
       !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==w||vp[3]!==h||
       !mask||mask.length!==4||!Array.from(mask).every(x=>x===true))valid=false;
    if(gl.isEnabled(gl.SCISSOR_TEST)){
     const b=gl.getParameter(gl.SCISSOR_BOX);
     if(!b||b.length!==4||b[0]>0||b[1]>0||b[0]+b[2]<w||b[1]+b[3]<h)valid=false;
    }
   }catch(_){valid=false;}
   let done=false;
   try{const result=Reflect.apply(original,self,args);done=true;return result;}
   finally{if(done)completed++;else valid=false;}
  }
  try{
   for(const name of ['drawArrays','drawElements']){
    const b=borrowNative(gl,name,(original,self,args)=>atPrimitive(name,original,self,args));
    if(!b){valid=false;break;}borrowed.push(b);
   }
   value=invoke();returned=true;
  }finally{for(const b of borrowed.reverse())if(!retireNative(b))valid=false;}
  return {value,valid:returned&&valid&&calls===1&&completed===1};
 }
 function captureSelectedDraw(T,{renderer,scene,camera,mount:m,mountAPI=g.ScienceSeedMount,group,side}={}){
  try{
   const gl=renderer?.getContext?.(),app=m?.apparatus,root=app?.root,tray=app?.trays?.[group],box=tray?.root,stamp=app?.frame,meta=box?.userData;
   const frame=renderer?.info?.render?.frame,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight;
   if(!keys.includes(group)||!['front','back'].includes(side)||mountAPI?.isCertified?.(m)!==true||
      !scene?.isScene||!camera?.isOrthographicCamera||!gl||gl.isContextLost?.()!==false||typeof gl.getParameter!=='function'||typeof gl.isEnabled!=='function'||
      renderer.getRenderTarget?.()!==null||gl.canvas!==renderer.domElement||!Number.isSafeInteger(frame)||!(w>0&&h>0)||
      !stamp||stamp.counts?.[group]!==meta?.germinated||!Number.isInteger(meta.total)||meta.total<1||meta.total>30||
      meta.observed!==(meta.germinated!==null)||!under(root,scene)||!shown(box)||box.parent!==root||tray.seeds?.parent!==box)return null;
   const sign=side==='front'?1:-1,expected=[],badges=box.children.filter(n=>n.isMesh&&n.material?.map?.isCanvasTexture&&n.material.map.image?.width===240&&n.material.map.image?.height===176);
   const badge=badges.find(n=>Math.sign(n.position.z)===sign);
   if(badges.length!==2||!badge||badges[0].material.map!==badges[1].material.map)return null;
   expected.push(badge);
   for(let i=0;i<30;i++){
    const seed=tray.seeds.children[i],sprout=seed?.getObjectByName('root-'+group+'-'+(i+1)),known=meta.observed&&i<meta.total,grown=known&&i<meta.germinated;
    if(seed?.name!=='seed-'+group+'-'+(i+1)||sprout?.parent!==seed||seed.visible!==known||sprout.visible!==grown)return null;
    if(known)expected.push(seed.getObjectByName('mung-bean'));
    if(grown)expected.push(sprout.getObjectByName('radicle'),sprout.getObjectByName('radicle-tip'));
   }
   if(!meta.observed)expected.push(tray.substrate);
   if(new Set(expected).size!==expected.length)return null;
   root.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false);
   const parts=new Map();
   for(const o of expected){
    if(!o||!under(o,box)||!shown(o)||!o.layers.test(camera.layers))return null;
    const part=selectedPart(o);if(!part)return null;parts.set(o,part);
   }
   const t={renderer,gl,w,h,frame,scene,camera,world:camera.matrixWorld.clone(),projection:camera.projectionMatrix.clone(),layers:camera.layers.mask};
   const seen=new Set();let invalid=false,finished=false;
   const still=()=>app.frame===stamp&&box.userData===meta&&shown(box)&&under(root,scene)&&
    renderer.getContext?.()===gl&&gl.isContextLost?.()===false&&gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h&&
    camera.matrixWorld.equals(t.world)&&camera.projectionMatrix.equals(t.projection)&&camera.layers.mask===t.layers;
   const receipt=borrowNative(renderer,'renderBufferDirect',(direct,self,args)=>{
    const [eye,actual,g0,m0,o,range]=args,p=parts.get(o);
    // Shadow/other-camera draws may legitimately coexist. Only an exact
    // main eye and world draw can satisfy the current selected evidence.
    if(!p||eye!==camera||actual!==scene)return Reflect.apply(direct,self,args);
    const before=renderer.info?.render?.triangles,ok=self===renderer&&still()&&
     renderer.info?.render?.frame===frame+1&&renderer.getRenderTarget?.()===null&&
     g0===p.g&&m0===p.m&&range===null&&Number.isSafeInteger(before)&&sameSelected(p);
    const native=nativePrimitive(t,p,()=>Reflect.apply(direct,self,args));
    if(!ok||!native.valid||renderer.info?.render?.triangles-before!==p.total/3||!sameSelected(p)||!still())invalid=true;
    else seen.add(o);
    return native.value;
   });
   if(!receipt)return null;
   return F({finish(){
    if(finished)return false;finished=true;
    const released=retireNative(receipt);
    try{return released&&!invalid&&seen.size===parts.size&&renderer.info?.render?.frame===frame+1&&
     renderer.getRenderTarget?.()===null&&still()&&Array.from(parts.values()).every(sameSelected);}
    catch(_){return false;}
   }});
  }catch(_){return null;}
 }
 function check(T,opts){try{return readable(T,opts);}catch(_){return stop('unproven');}}
 return F({check,captureSelectedDraw});
});
