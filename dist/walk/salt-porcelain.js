/* Guided salt macro in the existing rear porcelain lease. This is the
 * original virtual lesson, not a physical measurement or independent renderer.
 * Only committed authored geometry and the original SaltCore quantities enter
 * readout/actions; the owner retains all route/pose/lifecycle authority. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceSaltPorcelain=a;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]),deny=code=>F({ok:false,code}),num=Number.isFinite,shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return !!o;},inside=(o,p)=>{for(;o;o=o.parent)if(o===p)return true;return false;};
const sameDescriptor=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
function borrow(owner,name,fn){
 const original=owner?.[name],own=Object.getOwnPropertyDescriptor(owner,name);
 if(typeof original!=='function'||own&&!Object.hasOwn(own,'value'))return null;
 const wrapper=function(...args){return fn(original,this,args);},desc=own?{...own,value:wrapper}:{value:wrapper,writable:true,enumerable:false,configurable:true};
 try{Object.defineProperty(owner,name,desc);}catch(_){return null;}
 if(owner[name]!==wrapper)return null;
 return ()=>{try{if(!sameDescriptor(desc,Object.getOwnPropertyDescriptor(owner,name)))return false;
  if(own)Object.defineProperty(owner,name,own);else if(!Reflect.deleteProperty(owner,name))return false;
  return owner[name]===original&&sameDescriptor(own,Object.getOwnPropertyDescriptor(owner,name));}catch(_){return false;}};
}
function create({T,scene,renderer,canvas,camera,document:d,wet,rear,door,prior,oldMount,oldHall,source,core,scope,host,pointVisible,now=()=>performance.now(),reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true}={}){
 if(!T?.Raycaster||!scene?.isScene||renderer?.domElement!==canvas||!camera?.isPerspectiveCamera||!d||rear?.parent!==wet||prior?.parent!==wet||!door?.rects?.includes(door.rearBench)||!source?.buildInHall||!core?.prepare||!core?.decant||[scope,pointVisible,now,reduced].some(f=>typeof f!=='function')||['eligible','snapshot','retire','retired','restore','onMounted'].some(k=>typeof host?.[k]!=='function'))return null;
 const V=(...x)=>new T.Vector3(...x),ray=new T.Raycaster(),near=(a,b,e=2e-6)=>Math.abs(a-b)<=e,rects=x=>x.flatMap(r=>[r.minX,r.maxX,r.minZ,r.maxZ]),scale=.11,deck=.88;
 const visualEnv=new T.Box3(V(-5.30,-.2680000022649765,-2.69),V(5.49,7.084984968425119,2.69));
 const physicalEnv=new T.Box3(V(-4.905,-.2680000022649765,-2.235),V(5.125,7.084984968425119,2.235));
 const duration={mix:2300,split:1700,water:1400,decant:1400};
 const initial=()=>F({phase:'weigh',draft:F({...core.defaults}),weighItem:'salt',stock:null,a:null,b:null});
 const change=(s,p)=>F({...s,...p}),drain=s=>s.stock&&s.b?core.measure(Math.max(0,s.stock.salt*.5-s.b.salt),Math.max(0,s.stock.water*.5-s.b.water)):null;
 const maxA=s=>s.a?Math.max(0,Math.min(90,Math.floor((180-s.a.mass)*2+1e-8)/2)):90;
 const opaque=o=>o.isMesh&&o.geometry?.attributes?.position&&[].concat(o.material??[]).some(m=>m&&m.visible!==false&&m.colorWrite!==false&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false);
 let tx=null,carrier=null,model=null,parts=null,vessels=null,fit=null,staticPose=null,dead=false,active=false,removed=false,attached=false,committed=initial(),pending=null,effect=null,nearView=false,wholeCam=null,receipt=null,ticket=null,hook=null;
 function camStamp(){return F({p:F(camera.position.toArray()),q:F(camera.quaternion.toArray()),up:F(camera.up.toArray()),fov:camera.fov,aspect:camera.aspect,zoom:camera.zoom,near:camera.near,far:camera.far,filmOffset:camera.filmOffset,view:camera.view?F({...camera.view}):null});}
 function restoreCam(v){camera.position.fromArray(v.p);camera.quaternion.fromArray(v.q);camera.up.fromArray(v.up);for(const k of ['fov','aspect','zoom','near','far','filmOffset'])camera[k]=v[k];camera.view=v.view?{...v.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function getSurface(){const gl=renderer.getContext?.(),b=canvas.getBoundingClientRect?.(),seq=renderer.info?.render?.frame;
  if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||renderer.domElement!==canvas||renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()===true||d.hidden||canvas.hidden||canvas.isConnected===false||!b||!Number.isSafeInteger(seq))return null;
  const layout=[b.left,b.top,b.width,b.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight];if(!layout.every(num)||Math.min(b.width,b.height)<32||Math.min(...layout.slice(4))<=0)return null;
  camera.updateWorldMatrix(true,false);return {gl,seq,layout,eye:[...camera.matrixWorld.elements,...camera.projectionMatrix.elements]};}
 function contextSame(a,b,step=0){return !!a&&!!b&&a.gl===b.gl&&a.seq+step===b.seq&&eq(a.layout,b.layout)&&eq(a.eye,b.eye);}
 function oldSame(t){const p=t.snapshot;return prior.parent===wet&&prior.visible===p.visible&&eq(wet.children,p.kids)&&eq(rear.children,p.rearKids)&&door.rects===p.rects&&eq(door.rects,p.rectItems)&&eq(rects(door.rects),p.rectValues)&&oldMount.solution===p.solution&&oldMount.data===p.data&&oldHall.journalRows()===p.rows&&JSON.stringify(p.rows)===p.rowsJSON&&oldMount.healthy()&&!oldMount.awaiting;}
 function eligible(c){return !dead&&!tx&&prior.parent===wet&&shown(prior)&&shown(rear)&&oldMount.healthy()&&!oldMount.awaiting&&!oldHall.blocked&&!!oldMount.read()&&host.eligible(c)===true;}
 function snapshot(c){if(!eligible(c))return null;const p=host.snapshot(c);if(!p)return null;const s=F({host:p,kids:wet.children.slice(),rearKids:rear.children.slice(),index:wet.children.indexOf(prior),visible:prior.visible,rects:door.rects,rectItems:door.rects.slice(),rectValues:rects(door.rects),solution:oldMount.solution,data:oldMount.data,rows:oldHall.journalRows(),rowsJSON:JSON.stringify(oldHall.journalRows())});tx={context:c,snapshot:s,lease:null,retired:false};return s;}
 function retire(c){if(!tx||tx.context!==c||tx.retired||!oldSame(tx))return false;const ok=host.retire(c)===true;tx.retired=true;return ok&&!oldMount.read()&&!oldMount.awaiting&&!oldHall.blocked;}
 function meshStamp(o){const m=o.material,g=o.geometry;return [o,g,g.attributes.position,g.attributes.position.version,g.index,g.index?.version,g.drawRange.start,g.drawRange.count,m,m.visible,m.colorWrite,m.depthWrite,m.depthTest,m.opacity,m.transparent,m.side,m.forceSinglePass,m.map,m.map?.image,m.map?.version,o.visible,...o.matrixWorld.elements];}
 function supportStamp(){rear.updateWorldMatrix(true,true);carrier.updateWorldMatrix(true,true);const x=[...carrier.matrixWorld.elements,...model.root.matrixWorld.elements];rear.traverse(o=>{if(o===rear||inside(o,carrier))return;x.push(o,o.parent,o.children.length,...o.children,o.visible,...o.matrixWorld.elements);if(o.isMesh)x.push(...meshStamp(o));});return x;}
 function healthy(c,l){try{const t=tx;const ok=!dead&&!!t&&t.context===c&&t.lease===l&&active&&attached&&removed&&t.retired&&l?.isCurrent?.()===true&&host.retired(c,l)===true&&scope(c,l)===true&&carrier?.parent===rear&&model?.root?.parent===carrier&&shown(model.root)&&!prior.parent&&scene.getObjectById(carrier.id)===carrier&&scene.getObjectById(prior.id)===undefined&&oldMount.solution===t.snapshot.solution&&oldMount.data===t.snapshot.data&&oldHall.journalRows()===t.snapshot.rows&&door.rects===t.snapshot.rects&&eq(door.rects,t.snapshot.rectItems)&&eq(rects(door.rects),t.snapshot.rectValues)&&eq(rear.children.filter(o=>o!==carrier),t.snapshot.rearKids)&&eq(supportStamp(),staticPose)&&!!getSurface();
  if(!ok){active=false;clear();}return ok;}catch(_){active=false;clear();return false;}}
 const admitted=()=>!!tx&&healthy(tx.context,tx.lease);
 function clear(){receipt=ticket=null;if(hook?.release){const fn=hook.release;hook.release=null;if(!fn())active=false;}hook=null;}
 function apply(state,move=null){return model.update({...state,phase:move?.kind==='mix'?'mixing':state.phase,effect:move,discarded:drain(state)});}
 function worldBox(local){model.root.updateWorldMatrix(true,true);return local.clone().applyMatrix4(model.root.matrixWorld);}
 function checkFit(){
  scene.updateMatrixWorld(true);const b=worldBox(physicalEnv),occ=door.rearBench,margin=.018;
  if(!near(b.min.y,deck)||b.min.x<occ.minX+margin||b.max.x>occ.maxX-margin||b.min.z<occ.minZ+margin||b.max.z>occ.maxZ-margin)return false;
  const support=[];rear.traverseVisible(o=>{if(!inside(o,carrier)&&opaque(o))support.push(o);});
  const feet=[];for(const x of [-4.7,.11,4.9])for(const z of [-2.02,0,2.02]){
   const at=V(x,physicalEnv.min.y,z).applyMatrix4(model.root.matrixWorld);
   ray.set(V(at.x,deck+.025,at.z),V(0,-1,0));ray.far=.045;const top=ray.intersectObjects(support,false)[0];
   const bottom=new T.Raycaster(V(at.x,deck-.025,at.z),V(0,1,0),0,.045).intersectObject(model.root,true).find(h=>opaque(h.object));
   if(!top||!bottom||!near(top.point.y,deck)||!near(bottom.point.y,deck))return false;feet.push(at.toArray());
  }
  const prism=b.clone();prism.min.y=deck+.00005;const tri=new T.Triangle(),box=new T.Box3();let blocker=false;
  scene.traverseVisible(o=>{if(blocker||!o.isMesh||inside(o,carrier)||o.material?.isShaderMaterial&&o.material.side===T.BackSide||![].concat(o.material??[]).some(m=>m?.visible!==false&&m?.colorWrite!==false))return;
   if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();if(o.boundingBox&&box.copy(o.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(prism))blocker=true;return;}
   const g=o.geometry;if(!g?.boundingBox)g?.computeBoundingBox?.();if(!g?.boundingBox||!box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(prism))return;const p=g.attributes.position,ix=g.index;if(!p){blocker=true;return;}
   for(let i=0,n=ix?.count??p.count;i+2<n;i+=3){tri.a.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld);tri.b.fromBufferAttribute(p,ix?ix.getX(i+1):i+1).applyMatrix4(o.matrixWorld);tri.c.fromBufferAttribute(p,ix?ix.getX(i+2):i+2).applyMatrix4(o.matrixWorld);if(prism.intersectsTriangle(tri)){blocker=true;break;}}
  });return blocker?false:F({ok:true,bounds:F([F(b.min.toArray()),F(b.max.toArray())]),feet:F(feet),scale});
 }
 function build(){
  carrier=new T.Group();carrier.name='Guided salt preparation on existing rear porcelain';carrier.position.set(-.4381,.9094799954807758,0);carrier.scale.setScalar(scale);rear.add(carrier);attached=true;
  model=source.buildInHall(T,carrier);if(!model||model.root.visible||!apply(committed))return false;scene.updateMatrixWorld(true);
  parts=['left','right'].map(side=>{const group=model.root.getObjectByName('tared-display-'+side);const candidates=group?.children.filter(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&Math.abs(o.scale.x-2.42)<1e-8)??[];return candidates.length===1?{group,o:candidates[0],g:candidates[0].geometry,m:candidates[0].material,map:candidates[0].material.map}:null;});
  if(parts.some(p=>!p))return false;vessels=['stock','a','b','sample'].map(key=>{const cup=model.root.getObjectByName('beaker-'+key),rim=cup?.getObjectByName('salt-glass-rolled-rim'),wet=cup?.getObjectByName('salt-liquid-surface');return cup&&rim&&wet?{cup,rim,wet,rimG:rim.geometry,rimM:rim.material,wetG:wet.geometry,wetM:wet.material}:null;});if(vessels.some(p=>!p))return false;fit=checkFit();if(!fit)return false;staticPose=supportStamp();return true;
 }
 function activate(c,l){if(!tx||tx.context!==c||!tx.retired||tx.lease||l?.isCurrent?.()!==true||prior.parent!==wet||oldMount.read()!==null||oldMount.awaiting||oldHall.blocked)return false;tx.lease=l;prior.removeFromParent();removed=true;
  try{if(!build())return false;active=true;nearView=false;if(host.onMounted({context:c,lease:l,geometry:carrier,envelope:worldBox(visualEnv),fit})!==true)return false;
   if(!aim(false)){active=false;return false;}wholeCam=camStamp();return admitted();}catch(_){active=false;return false;}}
 function revoke(_reason,l){if(!tx||tx.lease&&tx.lease!==l)return false;active=false;clear();pending=effect=null;nearView=false;wholeCam=null;return true;}
 function deactivate(c,l){if(!tx||tx.context!==c||tx.lease&&tx.lease!==l)return false;active=false;clear();
  if(attached){if(carrier?.parent!==rear)return false;model?.destroy();carrier.removeFromParent();model=carrier=parts=vessels=staticPose=fit=null;attached=false;}
  if(removed){if(prior.parent)return false;wet.add(prior);const i=wet.children.indexOf(prior);wet.children.splice(i,1);wet.children.splice(tx.snapshot.index,0,prior);removed=false;scene.updateMatrixWorld(true);}return true;}
 function restore(s,l){const t=tx;if(!t||t.snapshot!==s||t.lease&&t.lease!==l||active||removed||attached)return false;
  try{if(!oldSame(t))return false;return host.restore(s.host,l)===true&&oldSame(t);}finally{tx=null;}}
 function dispose(){if(dead||tx||attached)return false;dead=true;return true;}
 function solids(f){const box=worldBox(visualEnv).expandByPoint(camera.position).expandByScalar(.003),out=[];scene.updateMatrixWorld(true);scene.traverseVisible(o=>{if(!opaque(o)||!o.layers.test(camera.layers))return;
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();let b=g.boundingBox;if(o.isInstancedMesh){if(inside(o,carrier)||!o.boundingBox)o.computeBoundingBox();b=o.boundingBox;}if(b&&!b.isEmpty()){const q=b.clone().applyMatrix4(o.matrixWorld);if(q.intersectsBox(box))out.push({o,b:q});}});return out;}
 function screen(w,f,margin=.975,dom=true){const n=w.clone().project(camera);if(![n.x,n.y,n.z].every(num)||Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z))>=margin)return null;
  const xy=[f.layout[0]+(n.x+1)*f.layout[2]/2,f.layout[1]+(1-n.y)*f.layout[3]/2];return !dom||pointVisible(xy[0],xy[1],canvas)===true?xy:null;}
 function first(o,w,boxes){const delta=w.clone().sub(camera.position),dist=delta.length(),range=new T.Box3().setFromPoints([camera.position,w]).expandByScalar(.003);ray.set(camera.position,delta.normalize());ray.far=dist+.0005;
  const list=boxes.filter(q=>q.b.intersectsBox(range)&&ray.ray.intersectsBox(q.b)).map(q=>q.o);if(!list.includes(o))list.push(o);return ray.intersectObjects(list,false)[0]?.object===o;}
 const inkCache=new WeakMap();
 function ink(p){const old=inkCache.get(p.map);if(old?.version===p.map.version)return old;const cv=p.map.image,w=cv?.width,h=cv?.height;if(w!==768||h!==224)return null;
  let data;try{data=cv.getContext('2d').getImageData(0,0,w,h).data;}catch(_){return null;}let x0=w,x1=-1,y0=h,y1=-1,count=0;
  for(let y=28;y<192;y++)for(let x=238;x<668;x++){const i=(y*w+x)*4;if(data[i]>130&&data[i+1]>180&&data[i+2]>130&&data[i+3]>220){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;}}
  if(count<12)return null;const q=F({version:p.map.version,rect:F([x0/w,x1/w,1-y1/h,1-y0/h]),count});inkCache.set(p.map,q);return q;
 }
 function lcdProof(p,f,boxes,requireNear){
  if(!shown(p.o)||p.o.geometry!==p.g||p.o.material!==p.m||p.m.map!==p.map||!opaque(p.o)||p.m.opacity!==1)return null;
  const m=ink(p);if(!m)return null;const [u0,u1,v0,v1]=m.rect,xy=[];
  for(const u of [u0,(u0+u1)/2,u1])for(const v of [v0,(v0+v1)/2,v1]){const w=p.o.localToWorld(V(u-.5,v-.5,0)),pos=screen(w,f);if(!pos||!first(p.o,w,boxes))return null;xy.push(pos);}
  const h=Math.max(...xy.map(x=>x[1]))-Math.min(...xy.map(x=>x[1]));if(requireNear&&h<9)return null;
  return F({o:p.o,stamp:F(meshStamp(p.o)),ink:m,height:h,points:F(xy.map(F)),mass:p.group.userData.mass,name:p.group.userData.name});
 }
 function aim(detail){const f=getSurface();if(!f||!parts)return false;const previous=camStamp(),box=detail?new T.Box3().setFromObject(parts[0].o,true).union(new T.Box3().setFromObject(parts[1].o,true)).expandByScalar(.025):worldBox(visualEnv);
  camera.clearViewOffset();camera.zoom=1;camera.filmOffset=0;camera.lookAt(box.getCenter(V()));camera.updateMatrixWorld(true);const corners=[];let span=0;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const w=V(x,y,z);corners.push(w);const p=w.clone().applyMatrix4(camera.matrixWorldInverse);if(p.z>=-.001){restoreCam(previous);return false;}span=Math.max(span,Math.abs(p.x/p.z)/camera.aspect,Math.abs(p.y/p.z));}
  camera.fov=Math.max(detail?25:35,2*Math.atan(span/.90)*180/Math.PI);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  // Whole-view controls sit below the instrument; leave the lower area clear
  // on narrow layouts without moving the established physical walker seat.
  if(!detail&&f.layout[2]<600){const w=Math.round(f.layout[2]),h=Math.round(f.layout[3]);camera.setViewOffset(w,h,0,Math.round(h*.09),w,h);camera.updateMatrixWorld(true);}
  const ctx=getSurface(),boxes=solids(ctx);
  if(!corners.every(x=>screen(x,ctx,.975,false))||!parts.every(p=>lcdProof(p,ctx,boxes,detail))){restoreCam(previous);return false;}
  return true;
 }
 function evidence(f,state,move){const boxes=solids(f),lcd=parts.map(p=>lcdProof(p,f,boxes,nearView));if(lcd.some(x=>!x))return null;
  const expected=state.phase==='weigh'?[state.draft.salt,state.draft.water]:state.phase==='prepared'?[0,state.stock.mass]:[state.a.mass,state.b.mass];
  if(!move&&!lcd.every((x,i)=>x.mass===expected[i]))return null;
  const targets=parts.map(p=>p.o);
  // A whole reading also belongs to the real visible vessel(s), not a pair
  // of disconnected LCD planes. Only near read can omit the vessels.
  if(!nearView){const env=worldBox(visualEnv);for(const x of [env.min.x,env.max.x])for(const y of [env.min.y,env.max.y])for(const z of [env.min.z,env.max.z])if(!screen(V(x,y,z),f,.975,false))return null;
   for(const v of vessels){const {cup,rim,wet}=v;if(!inside(cup,model.root)||!inside(rim,cup)||!inside(wet,cup)||rim.geometry!==v.rimG||rim.material!==v.rimM||wet.geometry!==v.wetG||wet.material!==v.wetM)return null;if(!shown(cup))continue;if(!shown(rim))return null;targets.push(rim);if(shown(wet))targets.push(wet);}
  }
  return {lcd,targets};
 }
 function makePart(o){const g=o.geometry,m=o.material,pos=g.attributes.position,index=g.index,total=index?.count??pos.count;
  if(!o.isMesh||o.isInstancedMesh||Array.isArray(m)||!Number.isSafeInteger(total)||total<=0||total%3||g.drawRange.start!==0||g.drawRange.count<total||m.visible!==true||m.colorWrite!==true||!(m.opacity>0)||m.wireframe)return null;
  const sides=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?[T.BackSide,T.FrontSide]:[m.side];return {o,g,m,pos,index,total,stamp:meshStamp(o),side:m.side,sides,calls:0};
 }
 function samePart(p,side=p.side){if(!shown(p.o)||!inside(p.o,model.root)||scene.getObjectById(p.o.id)!==p.o||p.o.geometry!==p.g||p.o.material!==p.m||p.m.side!==side)return false;p.o.updateWorldMatrix(true,false);const s=meshStamp(p.o);s[15]=p.stamp[15];return eq(s,p.stamp);}
 function primitive(f,p,draw){const gl=f.gl,undo=[];let calls=0,completed=0,ok=true,returned=false,value;const name=p.index?'drawElements':'drawArrays';
  try{for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   if(typeof gl[k]!=='function'){if(k===name||!k.endsWith('Instanced'))ok=false;continue;}
   const release=borrow(gl,k,(orig,self,a)=>{try{calls++;const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),sc=gl.isEnabled(gl.SCISSOR_TEST)?gl.getParameter(gl.SCISSOR_BOX):null;
    const bytes=p.index?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes];
    if(self!==gl||k!==name||a[0]!==gl.TRIANGLES||(p.index?!(a.length===4&&a[1]===p.total&&a[2]===type&&a[3]===0):!(a.length===3&&a[1]===0&&a[2]===p.total))||renderer.getContext()!==gl||gl.isContextLost()!==false||renderer.getRenderTarget()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||!vp||vp[0]!==0||vp[1]!==0||vp[2]!==f.layout[6]||vp[3]!==f.layout[7]||!mask||mask.length!==4||!Array.from(mask).every(x=>x===true)||sc&&(sc[0]>0||sc[1]>0||sc[0]+sc[2]<f.layout[6]||sc[1]+sc[3]<f.layout[7]))ok=false;
   }catch(_){ok=false;}let done=false;try{const r=Reflect.apply(orig,self,a);done=true;return r;}finally{if(done)completed++;else ok=false;}});
   if(release)undo.push(release);else ok=false;}
   value=draw();returned=true;
  }finally{for(const release of undo.reverse())if(!release())ok=false;}
  return {value,ok:returned&&ok&&calls===1&&completed===1};
 }
 function arm(t){const entries=t.e.targets.map(makePart);if(entries.some(x=>!x)||new Set(entries.map(p=>p.o)).size!==entries.length)return false;
  const h={t,entries,ok:true,done:false,release:null};hook=h;
  h.release=borrow(renderer,'render',(render,self,args)=>{const restore=h.release;h.release=null;if(!restore?.())h.ok=false;
   if(hook!==h||self!==renderer||args[0]!==scene||args[1]!==camera||!h.ok)return Reflect.apply(render,self,args);
   const undo=borrow(renderer,'renderBufferDirect',(direct,owner,a)=>{const [eye,world,g,m,o,group]=a,p=entries.find(x=>x.o===o);if(!p)return Reflect.apply(direct,owner,a);
    const side=p.sides[p.calls],before=renderer.info?.render?.triangles,valid=owner===renderer&&eye===camera&&world===scene&&g===p.g&&m===p.m&&group===null&&side!==undefined&&samePart(p,side)&&renderer.info.render.frame===t.f.seq+1&&Number.isSafeInteger(before);
    const q=primitive(t.f,p,()=>Reflect.apply(direct,owner,a));if(!valid||!q.ok||renderer.info.render.triangles-before!==p.total/3||!samePart(p,side))h.ok=false;p.calls++;return q.value;});
   if(!undo){h.ok=false;return Reflect.apply(render,self,args);}try{const v=Reflect.apply(render,self,args);h.done=true;return v;}finally{if(!undo())h.ok=false;}});
  return !!h.release;
 }
 function rollback(){if(effect)effect={...effect,at:null};if(model)apply(committed,effect?{...effect,progress:effect.elapsed/duration[effect.kind]}:null);}
 function prepare(){clear();if(!admitted())return null;const f=getSurface();let next=pending??committed,move=null,done=false,elapsed=null,at=null;
  if(effect){at=now();if(!num(at))return null;elapsed=reduced()?duration[effect.kind]:Math.min(duration[effect.kind],effect.elapsed+(effect.at===null?0:Math.min(160,Math.max(0,at-effect.at))));
   done=elapsed===duration[effect.kind];next=done?effect.after:committed;move=done?null:{...effect,progress:elapsed/duration[effect.kind]};}
  if(!apply(next,move)){rollback();return null;}scene.updateMatrixWorld(true);
  const e=evidence(f,next,move);if(!e){rollback();return null;}
  const token=F({}),t={token,f,e,next,move,done,elapsed,at,pending,effect,near:nearView};ticket=t;
  if(!arm(t)){clear();rollback();return null;}return token;
 }
 function present(token){const t=ticket,h=hook;ticket=hook=null;if(h?.release){if(!h.release())active=false;h.ok=false;}const f=getSurface();
  if(!t||!h||h.t!==t||t.token!==token||!admitted()||!contextSame(t.f,f,1)||t.pending!==pending||t.effect!==effect||t.near!==nearView||!h.done||!h.ok||!h.entries.every(p=>p.calls===p.sides.length&&samePart(p))){rollback();return false;}
  if(pending){committed=pending;pending=null;}if(effect){if(t.done){committed=effect.after;effect=null;}else effect={...effect,elapsed:t.elapsed,at:t.at};}
  receipt=F({frame:f.seq,state:committed,busy:!!effect,kind:effect?.kind??null,near:nearView,virtualModel:true,measurement:false,lcd:F(t.e.lcd.map(x=>F({mass:x.mass,name:x.name,height:x.height,ink:x.ink.count}))),maxA:maxA(committed),maxB:committed.b?.mass??0,discarded:drain(committed)});
  ticket=null;last={f,e:t.e,parts:h.entries,receipt};return true;
 }
 let last=null;
 function read(){if(!receipt||!admitted()||ticket||!last||last.receipt!==receipt||!contextSame(last.f,getSurface())||!last.parts.every(p=>samePart(p))){receipt=last=null;return null;}
  // DOM overlays or newly introduced real occluders withdraw even a current
  // primitive receipt. A stale frame cannot regain power after removal.
  const f=getSurface(),box=solids(f);if(!parts.every(p=>lcdProof(p,f,box,nearView))){receipt=last=null;return null;}return receipt;
 }
 function action(r,a){if(a?.kind==='whole'&&nearView&&admitted()&&!pending&&!effect){restoreCam(wholeCam);nearView=false;clear();return F({ok:true});}const current=read();if(!current||current!==r||!a||pending||effect)return deny('unsubmitted');const s=committed;let next=null,kind=null;
  if(a.kind==='near'||a.kind==='whole'){if(a.kind==='near'&&!nearView){if(!aim(true))return deny('near-unavailable');nearView=true;}else return deny('view');clear();return F({ok:true});}
  if(nearView)return deny('detail-only');
  if(a.kind==='draft'&&s.phase==='weigh'&&['salt','water'].includes(a.key)&&num(a.value)&&a.value>=0&&a.value<=core.limits[a.key+'Max']&&Number.isInteger(a.value*(a.key==='salt'?2:1)))next=change(s,{draft:F({...s.draft,[a.key]:a.value}),weighItem:a.key});
  if(a.kind==='mix'&&s.phase==='weigh'){const q=core.prepare(s.draft.salt,s.draft.water);if(q){next=change(s,{phase:'prepared',stock:q});kind='mix';}}
  if(a.kind==='split'&&s.phase==='prepared'){const q=core.split(s.stock);if(q){next=change(s,{phase:'compare',...q});kind='split';}}
  if(a.kind==='water'&&s.phase==='compare'&&num(a.amount)&&a.amount>=.5&&a.amount<=maxA(s)&&Number.isInteger(a.amount*2)){const q=core.addWater(s.a,a.amount);if(q){next=change(s,{a:q});kind='water';}}
  if(a.kind==='decant'&&s.phase==='compare'&&num(a.amount)&&a.amount>0&&a.amount<=s.b.mass&&(Number.isInteger(a.amount*4)||a.amount===s.b.mass)){const q=core.decant(s.b,a.amount);if(q){next=change(s,{b:q});kind='decant';}}
  if(a.kind==='compare-reset'&&s.phase==='compare'){const q=core.split(s.stock);if(q)next=change(s,q);}
  if(a.kind==='reset')next=initial();if(!next)return deny('invalid');
  clear();if(kind)effect={kind,before:s,after:next,phase:next.phase,elapsed:0,at:null};else pending=next;return F({ok:true});
 }
 const adapter=F({eligible,snapshot,retire,activate,healthy,revoke,deactivate,restore});
 return F({adapter,prepare,present,read,action,dispose,get geometry(){return carrier;},get active(){return active;},get near(){return nearView;}});
}
return F({create});});
