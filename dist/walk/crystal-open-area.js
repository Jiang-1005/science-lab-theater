/* Crystal island: pick visible donor or real enamel plate, walk the existing
 * unobstructed aisle into a fitted view, then return to the actual saved eye.
 * No second camera, renderer, iframe, panel, scientific action or record. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCrystalOpenArea=api;})(globalThis,function(){'use strict';
 function install({THREE:T,scene,camera,renderer,canvas,viewport,campus,motion,core,stage,factory,makeCanvas,returnButton,scope,uncovered,resetKeys,reduced=()=>false,hidden=()=>false,teaching,evidence,panelFactory,document:doc,controlsHost}={}){
  if(!T?.Raycaster||!scene?.isScene||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||!viewport?.setPointerCapture||
     !factory?.create||!core?.solve||!stage?.buildApparatus||!motion?.step||!Array.isArray(campus?.colliders)||!returnButton?.querySelector||!scope||!uncovered||!resetKeys)return null;
  const inspectCore=globalThis.CrystalInspectCore,inspectStage=globalThis.CrystalInspectStage;
  let island=null,solid=null;
  try{island=factory.create({THREE:T,mount:scene,stage,core,makeCanvas,inspectCore,inspectStage});if(!island)return null;solid=island.collisionBounds();if(!solid)throw Error('crystal footprint missing');campus.colliders.push(solid);}
  catch(_){island?.dispose();return null;}
  const V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster(),span=returnButton.querySelector('span'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x);
  const model=island.model.root,plate=island.label,ink=island.furniture.getObjectByName('Inlaid identification ink'),site=factory.site,targets=[model,plate,ink].filter(Boolean),r0=.38;
  let dead=false,mode='idle',image=false,press=null,receipt=null,saved=null,oldUI=null,from=null,dest=null,phaseAt=null,elapsed=0,drawCount=0,readyProof=null,readyWitness=null;
  let lesson=null,panel=null,shown=null,applying=null,actualTicket=null,drawWitness=null,finder=null;
  let siteReceipt=null,directSite=null;
  // Only the original scene/camera moves. Pending input cannot authorize any
  // science action until its actual frame submits; all path segments use the
  // same physical collision kernel as the original walk.
  let orbitPress=null,orbitUsed=false,orbitTheta=0,orbitTarget=0,orbitRing=null,orbitReturn=null;
  const angle=p=>Math.atan2(p.z-site.z,p.x-site.x),tau=2*Math.PI,deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function ringFor(p){const dx=p.x-site.x,dz=p.z-site.z;return Math.abs(Math.hypot(dx,dz)-site.outer)<.025?'outer':Math.abs(Math.max(Math.abs(dx),Math.abs(dz))-site.inner)<.025?'inner':null;}
  function ringPoint(a,ring){const x=Math.cos(a),z=Math.sin(a),d=ring==='outer'?site.outer:site.inner/Math.max(Math.abs(x),Math.abs(z));return V(site.x+x*d,1.65,site.z+z*d);}
  function invalidateView(){receipt=readyProof=readyWitness=drawWitness=actualTicket=siteReceipt=null;}
  function releaseOrbit(cancel=true){const p=orbitPress;orbitPress=null;if(cancel)orbitTarget=orbitTheta;if(p&&viewport.hasPointerCapture?.(p.id))try{viewport.releasePointerCapture(p.id);}catch(_){}}
  function drawnFresh(){if(mode==='ready')return readyFresh();const w=drawWitness,gl=live();return !!w&&!!gl&&w.gl===gl&&w.frame===renderer.info.render.frame&&w.key===stamp()&&same(w.r,layout())&&w.buf?.[0]===gl.drawingBufferWidth&&w.buf?.[1]===gl.drawingBufferHeight&&!!w.geo&&w.geo===geometry();}
  function setEye(next){camera.position.copy(next.p);camera.quaternion.copy(next.q);camera.up.set(0,1,0);camera.fov=2*Math.atan(next.f)*180/Math.PI;camera.zoom=1;camera.filmOffset=0;camera.clearViewOffset();camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
  // Preserve the original horizontal sight limit when a portrait window is
  // taller than it is wide. The same physical aisle, return path and fitted
  // target remain required; never open a camera beyond 110° vertically.
  function viewFovLimit(r){return r.width<r.height?Math.min(110,2*Math.atan(Math.tan(41*Math.PI/180)*r.height/r.width)*180/Math.PI):82;}
  function fitEye(eye,r,permitPartial=false){const b=island.bounds();if(!b||!r)return null;const target=b.getCenter(V()),turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,V(0,1,0))),inv=turn.clone().invert();let sx=0,sy=0;
   for(const p of corners(b)){const v=p.sub(eye).applyQuaternion(inv);if(v.z>=-.06)return null;sx=Math.max(sx,Math.abs(v.x/v.z));sy=Math.max(sy,Math.abs(v.y/v.z));}
   let f=Math.max(sx*r.height/Math.min(r.width*.78,640),sy*r.height/Math.min(r.height*.61,460)),fov=2*Math.atan(f)*180/Math.PI;
   const limit=viewFovLimit(r);if(!Number.isFinite(fov)||fov<8||(!permitPartial&&fov>limit))return null;if(fov>limit)f=Math.tan(limit*Math.PI/360);
   return {p:camera.parent?camera.parent.worldToLocal(eye.clone()):eye,q:turn,f};}
  function orbitPath(a,b,ring){const step=Math.PI/36,n=Math.max(1,Math.ceil(Math.abs(b-a)/step));return Array.from({length:n},(_,i)=>ringPoint(a+(b-a)*(i+1)/n,ring));}
  function returnPlan(){if(!saved)return null;const start=camera.getWorldPosition(V()),end=world(saved.p);if(route(start,end))return [];
   if(!orbitUsed)return null;const ring=ringFor(start);if(!ring)return null;const a=angle(start),b=angle(end),d=deltaAngle(a,b);
   for(const n of [d,d>=0?d-tau:d+tau]){const ps=orbitPath(a,a+n,ring);if(!ps.length)continue;let at=start,ok=true;for(const q of ps){if(!route(at,q)||!route(q,at)){ok=false;break;}at=q;}if(ok&&route(at,end))return ps;}
   return null;}
  function startReturn(){from=here();dest={p:saved.p.clone(),q:saved.q.clone(),f:Math.tan(saved.fov*Math.PI/360)/saved.zoom};mode='return';phaseAt=null;elapsed=0;resetKeys();}
  function orbitStep(){if(!scope()||!available()||!layout()){back();return;}
   if(!ringFor(camera.getWorldPosition(V()))||!orbitRing){releaseOrbit();mode='observe';invalidateView();return;}
   const d=clamp(orbitTarget-orbitTheta,-Math.PI/36,Math.PI/36);if(Math.abs(d)<1e-8)return;
   const eye=ringPoint(orbitTheta+d,orbitRing),a=camera.getWorldPosition(V()),next=fitEye(eye,layout(),true);
   if(!next||!route(a,eye)||!route(eye,a)){releaseOrbit();mode='observe';invalidateView();return;}
   setEye(next);orbitTheta+=d;orbitUsed=true;invalidateView();}
  function returnOrbitStep(){if(!orbitReturn?.length){startReturn();return;}
   const eye=orbitReturn[0],a=camera.getWorldPosition(V()),next=fitEye(eye,layout(),true);if(!next||!route(a,eye)||!route(eye,a)){park();return;}
   setEye(next);orbitReturn=orbitReturn.slice(1);invalidateView();}

  try{lesson=teaching?.create(core,evidence,verifyTeaching,inspectCore)??null;if(lesson&&panelFactory?.create&&doc&&controlsHost){shown=lesson.state().current;panel=panelFactory.create({document:doc,host:controlsHost,core,lesson,inspectCore,apply:applyTeaching,record:recordTeaching,cancel:cancelDraft,closed:verifyCurrent});}if(!panel)lesson=shown=null;}catch(_){panel?.dispose();panel=lesson=shown=null;}
  function visible(o){for(let n=o;n;n=n.parent){if(!n.visible)return false;if(n===scene)return true;}return false;}
  function available(){return !dead&&visible(island.root)&&visible(model)&&visible(plate)&&targets.every(x=>scene.getObjectById(x.id)===x);}
  function layout(){const b=canvas.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=280&&b.height>=320?{left:b.left,top:b.top,width:b.width,height:b.height}:null;}
  const same=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<.01);
  function live(){try{const gl=renderer.getContext();if(gl?.canvas===canvas&&!gl.isContextLost()&&Number.isFinite(gl.drawingBufferWidth)&&Number.isFinite(gl.drawingBufferHeight)&&gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0&&renderer.getRenderTarget()===null&&renderer.getScissorTest()===false&&Number.isFinite(renderer.info?.render?.frame))return gl;}catch(_){}return null;}
  function close(){const p=camera.getWorldPosition(V()),dx=Math.abs(p.x-site.x),dz=Math.abs(p.z-site.z);return Math.abs(p.y-1.65)<.035&&Math.max(dx,dz)>=site.half+r0-.000001&&Math.hypot(dx,dz)<=3.55;}
  function rectPoint(x,y,r){return !!r&&[x,y].every(Number.isFinite)&&x>=r.left&&x<=r.left+r.width&&y>=r.top&&y<=r.top+r.height&&uncovered(x,y)===true;}
  function stamp(){camera.updateWorldMatrix(true,false);return [...camera.matrixWorld.elements,...camera.projectionMatrix.elements,canvas.width,canvas.height].join('|');}
  function solidHit(h){const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return visible(o)&&o.layers.test(camera.layers)&&m?.visible!==false&&m?.opacity>0&&(!m.transparent||m.opacity>=.80)&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;}
  function owner(o){for(let n=o;n&&n!==scene;n=n.parent){if(n===model)return 'model';if(n===plate||n===ink)return 'plate';}return null;}
  function objects(){const a=[];scene.traverseVisible(o=>{if(o.isMesh&&o.layers.test(camera.layers))a.push(o);});return a;}
  function pick(x,y,r,exact=false,ignoreCover=false){if(!r||![x,y].every(Number.isFinite)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height||(!ignoreCover&&!uncovered(x,y))||!available())return null;
   camera.updateWorldMatrix(true,false);ray.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},camera);ray.near=camera.near;ray.far=camera.far;
   const bound=island.bounds()?.union(new T.Box3().setFromObject(plate));if(!bound||!ray.ray.intersectsBox(bound))return null;
   const h=ray.intersectObjects(targets,true).find(solidHit);if(!h)return null;
   if(!exact)return owner(h.object);
   ray.far=Math.min(ray.far,h.distance+1e-6);const first=ray.intersectObjects(objects(),false).find(solidHit);
   return first&&owner(first.object)===owner(h.object)?owner(first.object):null;
  }

  // Direct site selection is separate from the old general model hit/rotation.
  // Only known reference-cell atoms in the original supported modes qualify.
  function siteMode(q){return !!q&&q.config.layout==='single'&&q.config.focus==='all'&&['whole','coord'].includes(q.config.mode);}
  function siteId(o,q){if(!siteMode(q)||!o?.isMesh||o.isInstancedMesh)return null;
   const data=o.name==='atom-shell'&&o.parent?.userData.physical&&o.parent.userData.reference&&!o.parent.userData.inactive?o.parent.userData:
    q.config.mode==='coord'&&['coordination-center','coordination-neighbor'].includes(o.name)&&o.userData.analysisMarker?o.userData:null;
   const id=data?.primarySiteId;return typeof id==='string'&&q.solution.sites.some(s=>s.id===id)?id:null;
  }
  function sameDesc(a,b){return a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);}
  function borrow(o,k,fn){const orig=o?.[k],own=Object.getOwnPropertyDescriptor(o,k);if(typeof orig!=='function'||own&&!Object.hasOwn(own,'value'))return null;
   const wrap=function(...args){return fn(orig,this,args);},desc=own?{...own,value:wrap}:{value:wrap,writable:true,enumerable:false,configurable:true};
   try{Object.defineProperty(o,k,desc);if(o[k]!==wrap)return null;}catch(_){return null;}
   return ()=>{try{if(!sameDesc(Object.getOwnPropertyDescriptor(o,k),desc))return false;if(own)Object.defineProperty(o,k,own);else if(!Reflect.deleteProperty(o,k))return false;return o[k]===orig&&sameDesc(own,Object.getOwnPropertyDescriptor(o,k));}catch(_){return false;}};
  }
  function sitePart(o,q){const g=o.geometry,m=o.material,p=g?.attributes?.position,i=g?.index,n=i?.count??p?.count;
   if(!g||!p||!Number.isSafeInteger(n)||n<=0||n%3||g.drawRange.start!==0||g.drawRange.count<n||!m||Array.isArray(m)||m.visible!==true||m.colorWrite!==true||m.opacity!==1||m.transparent||m.wireframe||m.depthTest!==true||m.depthWrite!==true||o.isInstancedMesh)return null;
   o.updateWorldMatrix(true,false);return {o,id:siteId(o,q),g,m,p,i,n,pv:p.version,iv:i?.version,pa:p.array,ia:i?.array,pc:p.count,side:m.side,matrix:o.matrixWorld.clone(),calls:0,done:0,ok:true};
  }
  function sameSitePart(p,q){const {o,g,m,i,n}=p;o.updateWorldMatrix(true,false);return visible(o)&&scene.getObjectById(o.id)===o&&siteId(o,q)===p.id&&o.geometry===g&&o.material===m&&g.attributes.position===p.p&&g.index===i&&p.p.array===p.pa&&i?.array===p.ia&&p.p.count===p.pc&&p.p.version===p.pv&&i?.version===p.iv&&(i?.count??p.p.count)===n&&g.drawRange.start===0&&g.drawRange.count>=n&&m.visible===true&&m.colorWrite===true&&m.opacity===1&&!m.transparent&&!m.wireframe&&m.depthTest===true&&m.depthWrite===true&&m.side===p.side&&o.matrixWorld.equals(p.matrix);}
  // Borrow methods only on this renderer/context for its one real render.
  // A shadow pass is not a main-camera draw; no other mesh may lend a count.
  function siteDraw(gl,before){
   siteReceipt=null;const q=shown,r=layout(),readying=['ready','verify'].includes(mode)||!orbitPress&&(mode==='observe'||mode==='orbit'&&Math.abs(orbitTarget-orbitTheta)<1e-8);
   if(!r||!siteMode(q)||!panel?.collapsed()||!readying)return renderer.render(scene,camera);
   const parts=new Map(),coord=[];
   model.traverseVisible(o=>{if(!o.isMesh)return;const picked=siteId(o,q),c=q.config.mode==='coord'&&['coordination-center','coordination-neighbor','nearest-neighbor-guide'].includes(o.name);if(picked||c){const p=sitePart(o,q);if(p)parts.set(o,p);if(c)coord.push(p);}});
   if(!parts.size)return renderer.render(scene,camera);
   let active=null,ok=true,returned=false;const undo=[],w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   try{
    for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
     if(typeof gl[k]!=='function'){if(k==='drawArrays'||k==='drawElements')ok=false;continue;}
     const release=borrow(gl,k,(original,self,args)=>{const p=active;if(p){
      p.calls++;try{const i=p.i,bytes=i?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes],
       primitive=i?k==='drawElements'&&args.length===4&&args[1]===p.n&&type!==undefined&&args[2]===type&&args[3]===0:
       k==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.n;
       const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),box=gl.isEnabled(gl.SCISSOR_TEST)?gl.getParameter(gl.SCISSOR_BOX):null;
       if(self!==gl||args[0]!==gl.TRIANGLES||!primitive||live()!==gl||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
          !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==w||vp[3]!==h||!mask||mask.length!==4||!Array.from(mask).every(v=>v===true)||
          box&&(box.length!==4||box[0]>0||box[1]>0||box[0]+box[2]<w||box[1]+box[3]<h))p.ok=false;
      }catch(_){p.ok=false;}}
      let complete=false;try{const value=Reflect.apply(original,self,args);complete=true;return value;}finally{if(p){if(complete)p.done++;else p.ok=false;}}});
     if(release)undo.push(release);else ok=false;
    }
    if(ok){const release=borrow(renderer,'renderBufferDirect',(original,self,args)=>{const [eye,world,g,m,o,group]=args,p=parts.get(o);
      if(!p||eye!==camera)return Reflect.apply(original,self,args);
      if(active){active.ok=false;p.ok=false;return Reflect.apply(original,self,args);}
      const start=renderer.info?.render?.triangles,calls=p.calls,done=p.done;
      if(world!==scene||self!==renderer||g!==p.g||m!==p.m||group!==null||renderer.info.render.frame!==before+1||!Number.isSafeInteger(start)||!sameSitePart(p,q))p.ok=false;
      active=p;try{return Reflect.apply(original,self,args);}finally{active=null;if(p.calls!==calls+1||p.done!==done+1||renderer.info.render.triangles-start!==p.n/3||!sameSitePart(p,q))p.ok=false;}
     });if(release)undo.push(release);else ok=false;}
    renderer.render(scene,camera);returned=true;
   }finally{active=null;for(const release of undo.reverse())if(!release())ok=false;}
   if(!returned||!ok||live()!==gl||renderer.info.render.frame!==before+1||shown!==q||!same(r,layout()))return;
   const submitted=new Map([...parts].filter(([,p])=>p.ok&&p.calls===1&&p.done===1&&sameSitePart(p,q)));
   siteReceipt={q,r,gl,frame:before+1,key:stamp(),buf:[w,h],parts:submitted,coord:coord.length>0&&coord.every(p=>p&&submitted.has(p.o))};
  }
  function siteFresh(){const s=siteReceipt,gl=live();return s&&gl===s.gl&&s.q===shown&&s.frame===renderer.info.render.frame&&s.key===stamp()&&same(s.r,layout())&&s.buf[0]===gl.drawingBufferWidth&&s.buf[1]===gl.drawingBufferHeight?s:null;}
  function firstSite(x,y,r){const s=siteFresh();if(!s||!rectPoint(x,y,r)||!available()||!siteMode(shown))return null;
   ray.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},camera);ray.near=camera.near;ray.far=camera.far;
   const hits=ray.intersectObjects(objects(),false).filter(solidHit),hit=hits[0],p=s.parts.get(hit?.object);if(!p?.id||!sameSitePart(p,shown))return null;
   if(hits.some(h=>Math.abs(h.distance-hit.distance)<1e-7&&h.object!==p.o))return null;
   return p;
  }
  const mods=e=>!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey;
  function tapPacket(e,p,buttons,button){if(!p.tap)return false;try{const packet=e.getCoalescedEvents?.()??[];if(!Array.isArray(packet))return false;
    let at=p.tap.last;for(const ev of [...packet,e]){
     if(ev.pointerId!==p.id||ev.pointerType!==p.kind||ev.isPrimary!==true||ev.buttons!==buttons||ev.button!==button||!mods(ev)||!Number.isFinite(ev.timeStamp)||ev.timeStamp<at||ev.timeStamp>e.timeStamp||
        !Number.isFinite(ev.clientX)||!Number.isFinite(ev.clientY)||Math.hypot(ev.clientX-p.tap.x,ev.clientY-p.tap.y)>5||ev.timeStamp-p.at>450)return false;at=ev.timeStamp;}
    p.tap.last=at;return true;
   }catch(_){return false;}}
  // A static local visibility signature is cached while the exact view is
  // unchanged; gestures revalidate it against real current geometry, never
  // promote a cached signature if any mesh/obstacle changed.
  function geometry(){scene.updateMatrixWorld(true);const b=island.bounds();if(!b)return null;b.union(new T.Box3().setFromObject(plate));b.expandByPoint(camera.getWorldPosition(V())).expandByScalar(.03);const q=new T.Box3(),a=[];
   for(const o of objects()){const materials=[o.material].flat();if(!materials.some(m=>m.visible!==false&&m.opacity>0&&(!m.transparent||m.opacity>=.80)&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false))continue;
    const k=o.isInstancedMesh?o:o.geometry;if(o.isInstancedMesh)o.computeBoundingBox();else if(!k?.boundingBox)k?.computeBoundingBox?.();if(!k?.boundingBox)continue;q.copy(k.boundingBox).applyMatrix4(o.matrixWorld);if(!q.intersectsBox(b))continue;
    const g=o.geometry;a.push([o.id,g?.id,g?.index?.version,g?.attributes?.position?.version,g?.drawRange?.start,g?.drawRange?.count,o.instanceMatrix?.version,o.count,...o.matrixWorld.elements,...materials.flatMap(m=>[m.id,m.visible,m.opacity,m.transparent,m.depthWrite,m.depthTest,m.side,m.alphaTest,m.colorWrite])]);}
   return JSON.stringify([a,campus.colliders.map(r=>[r.minX,r.maxX,r.minZ,r.maxZ])]);
  }
  // Only the exact visible island beside the Walker can offer a local
  // directory action. The modal may cover the old image; after dismissal the
  // same physical ray must hit again, and only the next original draw may act.
  function finderReceipt(menu=false){
   const q=receipt,gl=live(),r=layout();
   return !claimed()&&!finder&&!!lesson&&!!panel&&doc?.hasFocus?.()!==false&&scope(menu)&&close()&&available()&&matchesTeachingInspection()&&
     q&&gl&&q.gl===gl&&q.frame===renderer.info.render.frame&&same(q.r,r)&&q.key===stamp()&&q.buf[0]===gl.drawingBufferWidth&&q.buf[1]===gl.drawingBufferHeight&&q.geo===geometry()?q:null;
  }
  function finderRay(r,menu){
   const points=[],bb=island.bounds();if(!bb)return null;
   model.traverseVisible(o=>{if(points.length<30&&o.isMesh&&(o.name==='atom-shell'||o.name==='atom-cut-faces'||o.name==='coordination-center'||o.name==='coordination-neighbor'))points.push(o.getWorldPosition(V()));});
   points.push(bb.getCenter(V()));const cs=corners(bb).map(p=>p.project(camera));
   const xs=cs.map(p=>p.x),ys=cs.map(p=>p.y);
   const hit=(u,v)=>{if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>=1||Math.abs(v)>=1)return null;
    const x=r.left+(u+1)*r.width/2,y=r.top+(1-v)*r.height/2;return pick(x,y,r,true,menu)==='model'?{x,y}:null;};
   for(const p of points){const v=p.project(camera);if(v.z>-1&&v.z<1){const a=hit(v.x,v.y);if(a)return a;}}
   if(cs.some(p=>p.z<=-1||p.z>=1))return null;
   const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
   for(let i=0;i<5;i++)for(let j=0;j<5;j++){const a=hit(x0+(x1-x0)*(i+.5)/5,y0+(y1-y0)*(j+.5)/5);if(a)return a;}
   return null;
  }
  function finderAvailable(){const q=finderReceipt(true);return !!(q&&propose(q.r)&&finderRay(q.r,true));}
  function requestFinder(){
   const q=finderReceipt(),point=q&&finderRay(q.r,false);if(!q||!point||!propose(q.r))return false;
   finder={q,point,frame:q.frame,gl:q.gl,key:q.key,geo:q.geo,current:lesson.state().current,armed:false};return true;
  }
  function cancelFinder(){finder=null;}
  // Exactly one ordinary simulation opportunity, no delayed surprise entry.
  function finderFrame(){const f=finder;if(!f)return;if(f.armed||!scope()||doc?.hasFocus?.()===false||live()!==f.gl||
     renderer.info.render.frame!==f.frame||stamp()!==f.key||!same(f.q.r,layout())){cancelFinder();return;}f.armed=true;}
  function ordinary(before,draw,world,eye){const f=finder;finder=null;const r=layout(),gl=live();if(claimed()&&!press||!scope()||!close()||!available()||!r||!gl||draw!==renderer||world!==scene||eye!==camera||renderer.info.render.frame!==before+1){receipt=null;return;}
   const key=stamp();if(!receipt||!same(r,receipt.r)||receipt.key!==key||receipt.gl!==gl){const geo=geometry();if(!geo){receipt=null;return;}receipt={r,key,gl,geo,buf:[gl.drawingBufferWidth,gl.drawingBufferHeight]};}
   receipt.frame=renderer.info.render.frame;
   if(f&&f.armed&&f.frame===before&&f.gl===gl&&f.key===key&&f.geo===receipt.geo&&same(f.q.r,r)&&
      doc?.hasFocus?.()!==false&&lesson?.state().current===f.current&&matchesTeachingInspection()&&renderer.info.render.triangles>0&&fresh()&&
      pick(f.point.x,f.point.y,r,true)==='model'){const next=propose(r);if(next)begin(next);}
  }
  function fresh(){const q=receipt,gl=live();if(!q||!scope()||!close()||!available()||!gl||q.gl!==gl||q.frame!==renderer.info.render.frame||!same(q.r,layout())||q.key!==stamp()||q.buf[0]!==gl.drawingBufferWidth||q.buf[1]!==gl.drawingBufferHeight||q.geo!==geometry()){receipt=null;return false;}return true;}
  function free(v){return campus.colliders.every(q=>!(v.x>q.minX-r0&&v.x<q.maxX+r0&&v.z>q.minZ-r0&&v.z<q.maxZ+r0));}
  function route(a,b){if(!free(a)||!free(b)||![a.x,a.y,a.z,b.x,b.y,b.z].every(Number.isFinite))return false;
   let p={x:a.x,z:a.z};const n=Math.max(1,Math.ceil(a.distanceTo(b)/.035));for(let i=1;i<=n;i++){const q=V().lerpVectors(a,b,i/n),x=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},campus.colliders,campus.bounds,r0);if(!free(q)||Math.hypot(x.x-q.x,x.z-q.z)>1e-7)return false;p=x;}return true;}
  function pose(){return {p:camera.position.clone(),q:camera.quaternion.clone(),u:camera.up.clone(),fov:camera.fov,near:camera.near,far:camera.far,zoom:camera.zoom,focus:camera.focus,filmOffset:camera.filmOffset,filmGauge:camera.filmGauge,aspect:camera.aspect,view:camera.view?{...camera.view}:null};}
  function focal(){return Math.tan(camera.fov*Math.PI/360)/camera.zoom;}
  function here(){return {p:camera.position.clone(),q:camera.quaternion.clone(),f:focal()};}
  function world(p){return camera.parent?camera.parent.localToWorld(p.clone()):p.clone();}
  function restore(s){const r=layout();camera.position.copy(s.p);camera.quaternion.copy(s.q);camera.up.copy(s.u);for(const k of ['fov','near','far','zoom','focus','filmOffset','filmGauge'])camera[k]=s[k];camera.aspect=r?r.width/r.height:s.aspect;camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
  function corners(b){return [b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>[b.min.z,b.max.z].map(z=>V(x,y,z))));}
  function propose(r){if(camera.parent&&camera.parent!==scene||camera.view?.enabled||camera.filmOffset!==0||camera.zoom!==1||Math.abs(camera.aspect-r.width/r.height)>.005)return null;
   const b=island.bounds();if(!b)return null;const start=camera.getWorldPosition(V()),dx=start.x-site.x,dz=start.z-site.z,L=Math.hypot(dx,dz),m=Math.max(Math.abs(dx),Math.abs(dz));if(!m||!L)return null;
   const size=b.getSize(V()),wide=Math.max(size.x,size.y,size.z)>.90,dist=wide?site.outer:site.inner*L/m,eye=V(site.x+dx/L*dist,1.65,site.z+dz/L*dist),target=b.getCenter(V());
   if(!route(start,eye)||!route(eye,start))return null;
   const turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,V(0,1,0))),inv=turn.clone().invert();let sx=0,sy=0;
   for(const p of corners(b)){const v=p.sub(eye).applyQuaternion(inv);if(v.z>=-.06)return null;sx=Math.max(sx,Math.abs(v.x/v.z));sy=Math.max(sy,Math.abs(v.y/v.z));}
   const f=Math.max(sx*r.height/Math.min(r.width*.78,640),sy*r.height/Math.min(r.height*.61,460)),fov=2*Math.atan(f)*180/Math.PI;if(!Number.isFinite(fov)||fov<8||fov>viewFovLimit(r))return null;
   return {p:camera.parent?camera.parent.worldToLocal(eye.clone()):eye,q:turn,f};
  }
  function readyVisible(){const r=layout(),b=island.bounds();if(!r||!b||!available())return null;const cs=corners(b).map(p=>p.project(camera));if(cs.some(v=>v.z<=-1||v.z>=1||!v.toArray().every(Number.isFinite)))return null;
   const xx=cs.map(v=>v.x),yy=cs.map(v=>v.y),x0=Math.min(...xx),x1=Math.max(...xx),y0=Math.min(...yy),y1=Math.max(...yy);if(Math.max(...xx.map(Math.abs))>.84||Math.max(...yy.map(Math.abs))>.72)return null;
   let n=0,bad=0;const tested=new Set(),sample=(u,v)=>{const x=r.left+(u+1)*r.width/2,y=r.top+(1-v)*r.height/2,k=Math.round(x*2)+':'+Math.round(y*2);if(tested.has(k))return;tested.add(k);
    if(pick(x,y,r,false,true)!=='model')return;n++;if(!uncovered(x,y)||pick(x,y,r,true)!=='model')bad++;};
   for(let i=0;i<7;i++)for(let j=0;j<7;j++)sample(x0+(x1-x0)*(i+.5)/7,y0+(y1-y0)*(j+.5)/7);
   // Sparse original focus states can occupy only six samples on the coarse
   // lattice. Sample the actual projected atom/rod geometry, never weaken
   // the eight distinct real rays or ignore an opaque obstruction.
   if(n<8&&!bad){const atoms=[],frames=[];
    model.traverseVisible(o=>{if(!o.isMesh)return;if(o.name==='atom-shell'||o.name==='atom-cut-faces'||o.name==='coordination-center'||o.name==='coordination-neighbor'){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b0=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld),v=corners(b0).map(p=>p.project(camera));if(v.some(p=>p.z<=-1||p.z>=1))return;const xx=v.map(p=>p.x),yy=v.map(p=>p.y),a=[Math.min(...xx),Math.max(...xx),Math.min(...yy),Math.max(...yy)];atoms.push({a,size:(a[1]-a[0])*(a[3]-a[2])});}
     else if(o.isInstancedMesh&&o.userData?.reference===true)frames.push(o);});
    atoms.sort((a,b)=>b.size-a.size);for(const {a}of atoms.slice(0,3))for(const u of [.25,.5,.75])for(const v of [.25,.5,.75])sample(a[0]+(a[1]-a[0])*u,a[2]+(a[3]-a[2])*v);
    if(n<8&&!bad){const m=new T.Matrix4(),w=new T.Matrix4();for(const o of frames)for(let i=0;i<o.count&&n<12&&!bad;i++){o.getMatrixAt(i,m);w.multiplyMatrices(o.matrixWorld,m);for(const y of [-.35,0,.35]){const p=V(0,y,0).applyMatrix4(w).project(camera);if(p.z>-1&&p.z<1)sample(p.x,p.y);}}}
   }
   return n>=8&&!bad?Object.freeze({points:n,span:[(x1-x0)*r.width/2,(y1-y0)*r.height/2]}):null;
  }
  // Only the committed (or pending, actually shown) exact original shell may own a coordination frame.
  function coordMarkers(){
   const conf=shown?.options?.inspection,actual=island.model.inspection?.();
   if(!conf)return actual==null?[]:null;
   if(conf.mode!=='coord'||actual?.mode!=='coord'||actual.center?.primarySiteId!==conf.siteId||!inspectCore?.coordination)return null;
   const shell=inspectCore.coordination(shown.solution,conf.siteId),nodes=[],guides=[];
   if(!shell?.ok||shell.center.id!==actual.center.id||shell.nearest.length!==actual.nearest?.length||shell.nearest.some((x,i)=>x.id!==actual.nearest[i].id||x.element!==actual.nearest[i].element||x.position.some((v,j)=>v!==actual.nearest[i].position[j])))return null;
   model.traverseVisible(o=>{if(o.isMesh&&(o.name==='coordination-center'||o.name==='coordination-neighbor'))nodes.push(o);if(o.isMesh&&o.name==='nearest-neighbor-guide')guides.push(o);});
   const entries=[shell.center,...shell.nearest],scale=shown.solution.a*stage.WORLD_PER_NM,seen=new Set();
   if(!(scale>0)||nodes.length!==entries.length||guides.length!==shell.count)return null;
   for(const entry of entries){const node=nodes.find(o=>o.userData.site===entry.id&&o.userData.element===entry.element&&o.name===(entry===shell.center?'coordination-center':'coordination-neighbor'));if(!node||seen.has(node)||!node.visible||node.position.distanceTo(V(...entry.position).multiplyScalar(scale))>1e-7)return null;seen.add(node);}
   const center=V(...shell.center.position).multiplyScalar(scale),taken=new Set();
   for(const entry of shell.nearest){const b=V(...entry.position).multiplyScalar(scale),mid=center.clone().lerp(b,.5),dv=b.clone().sub(center),len=dv.length();
    const g=guides.find(o=>!taken.has(o)&&o.position.distanceTo(mid)<1e-7&&Math.abs(o.scale.y-len)<1e-7);
    if(!g||V(0,1,0).applyQuaternion(g.quaternion).dot(dv.normalize())<1-1e-7)return null;taken.add(g);}
   return nodes;
  }
  function matchesTeachingInspection(){return coordMarkers()!==null;}
  function coordVisible(nodes,r){
   if(!nodes.length)return true;const all=objects();
   function seen(o){const v=o.getWorldPosition(V()).project(camera);if(!v.toArray().every(Number.isFinite)||v.z<=-1||v.z>=1)return false;
    const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2;
    for(const [dx,dy] of [[0,0],[3,0],[-3,0],[0,3],[0,-3]]){if(!rectPoint(x+dx,y+dy,r))continue;
     ray.setFromCamera({x:(x+dx-r.left)*2/r.width-1,y:1-(y+dy-r.top)*2/r.height},camera);ray.near=camera.near;ray.far=camera.far;const hit=ray.intersectObject(o,false).find(solidHit);if(!hit)continue;ray.far=Math.min(ray.far,hit.distance+1e-6);if(ray.intersectObjects(all,false).find(solidHit)?.object===o)return true;}
    return false;
   }
   return seen(nodes.find(o=>o.name==='coordination-center'))&&nodes.some(o=>o.name==='coordination-neighbor'&&seen(o));
  }
  function certifyReady(gl){const nodes=coordMarkers();if(nodes===null){readyWitness=readyProof=null;return false;}const proof=readyVisible(),geo=proof?geometry():null,r=layout();if(!proof||!geo||!r||!coordVisible(nodes,r)){readyWitness=readyProof=null;return false;}readyProof=proof;readyWitness={geo,r,gl,key:stamp(),frame:renderer.info.render.frame,buf:[gl.drawingBufferWidth,gl.drawingBufferHeight]};return true;}
  function readyFresh(){const w=readyWitness,gl=live();return mode==='ready'&&!orbitPress&&!hidden()&&scope()&&available()&&matchesTeachingInspection()&&!!readyProof&&!!w&&!!gl&&gl===w.gl&&w.frame===renderer.info.render.frame&&same(w.r,layout())&&w.key===stamp()&&w.buf[0]===gl.drawingBufferWidth&&w.buf[1]===gl.drawingBufferHeight&&w.geo===geometry();}
  function canEdit(){const w=drawWitness,gl=live();return !!lesson&&!!panel&&mode==='ready'&&image&&!press&&!orbitPress&&scope()&&available()&&matchesTeachingInspection()&&!!w&&!!gl&&w.gl===gl&&w.frame===renderer.info.render.frame&&w.key===stamp()&&same(w.r,layout());}
  function verifyTeaching(proof,target,purpose){return !!actualTicket&&proof===actualTicket&&proof.purpose===purpose&&proof.target===target&&proof.frame===renderer.info.render.frame&&target===shown&&panel?.collapsed()===true&&readyFresh();}
  function ticket(target,purpose){return actualTicket=Object.freeze({target,purpose,frame:renderer.info.render.frame});}
  function cancelDraft(){if(lesson&&!applying)lesson.draft(false);}
  function verifyCurrent(){if(image&&mode==='ready'){readyWitness=readyProof=null;mode='verify';}}
  function rollback(){directSite=null;siteReceipt=null;if(!lesson||!applying)return true;const old=lesson.state().current;applying=null;actualTicket=null;lesson.draft(false);shown=old;readyWitness=readyProof=null;try{return island.update(old.options);}catch(_){return false;}}
  function applyTeaching(patch,direct=false){
   if(!canEdit()||applying)return {ok:false,message:'当前画面未提交，稍后再应用。'};
   const o=lesson.propose(patch);if(!o.ok)return o;const old=lesson.state().current,r=layout();
   applying=o;directSite=direct?o.next:null;siteReceipt=null;shown=o.next;let next=null;
   try{if(island.update(o.next.options))next=propose(r);}catch(_){}
   if(!next){const ok=rollback();lesson.draft(true);if(!ok)back();return {ok:false,message:'展示视角或退距被阻挡；保留上一次已应用模型。'};}
   panel.compact();readyProof=readyWitness=drawWitness=null;from=here();dest=next;mode='enter';phaseAt=null;elapsed=0;resetKeys();viewport.focus({preventScroll:true});return {ok:true};
  }
  function recordTeaching(){if(!canEdit()||!panel.collapsed()||!lesson.state().recordEligible||!readyFresh())return false;const q=lesson.state().current,t=ticket(q,'record');const ok=lesson.record(t);actualTicket=null;return ok;}
  function paintPanel(){if(panel)panel.paint(['orbit','observe','orbit-return'].includes(mode)?'verify':mode,canEdit());}
  function release(){const p=press;press=null;if(p&&viewport.hasPointerCapture?.(p.id))try{viewport.releasePointerCapture(p.id);}catch(_){}}
  function begin(next){orbitUsed=false;orbitPress=null;orbitReturn=null;orbitRing=null;saved=pose();oldUI={hidden:returnButton.hidden,text:span?.textContent,aria:viewport.getAttribute('aria-label'),hostData:viewport.parentElement?.getAttribute('data-crystal-view')};if(panel){viewport.parentElement?.setAttribute('data-crystal-view','true');panel.compact();}from=here();dest=next;mode='enter';image=true;phaseAt=null;elapsed=0;readyProof=readyWitness=null;receipt=null;resetKeys();
   if(span)span.textContent='返回漫游';returnButton.hidden=false;viewport.setAttribute('aria-label','晶胞模型近看，横向拖动绕看，单胞全部位置时可点真实格点看配位，按 Escape 或返回漫游退出');viewport.focus({preventScroll:true});}
  function uiRestore(){if(panel){panel.compact();panel.paint('idle',false);if(oldUI?.hostData==null)viewport.parentElement?.removeAttribute('data-crystal-view');else viewport.parentElement?.setAttribute('data-crystal-view',oldUI.hostData);}if(oldUI){if(span)span.textContent=oldUI.text;returnButton.hidden=oldUI.hidden;if(oldUI.aria==null)viewport.removeAttribute('aria-label');else viewport.setAttribute('aria-label',oldUI.aria);}oldUI=null;}
  function returnSafe(){return returnPlan()!==null;}
  function park(){releaseOrbit();orbitReturn=null;if(applying)rollback();if(lesson?.state().dirty)lesson.draft(false);panel?.compact();mode='blocked';from=dest=null;phaseAt=null;receipt=null;readyProof=readyWitness=null;elapsed=0;return false;}
  function back(){cancelFinder();release();releaseOrbit();receipt=siteReceipt=null;readyProof=readyWitness=null;if(applying)rollback();if(lesson?.state().dirty)lesson.draft(false);panel?.compact();if(!image)return false;if(mode==='return'||mode==='restored'||mode==='orbit-return')return true;const plan=returnPlan();if(plan===null)return park(),true;
   if(plan.length){orbitReturn=plan;mode='orbit-return';phaseAt=null;elapsed=0;invalidateView();resetKeys();}else startReturn();return true;}
  function retire(){cancelFinder();release();releaseOrbit();receipt=null;if(image)back();}
  function valid(e,buttons){return e.isPrimary===true&&e.button===0&&e.buttons===buttons&&typeof e.pointerType==='string'&&e.pointerType.length>0&&Number.isFinite(e.pointerId)&&Number.isFinite(e.timeStamp);}
  function down(e){cancelFinder();if(image){
   if(orbitPress){if(viewport.hasPointerCapture?.(orbitPress.id)||!valid(e,1)||e.timeStamp<orbitPress.last)return true;releaseOrbit();if(mode==='orbit')mode='observe';invalidateView();return true;}const r=layout();
   if(!['ready','observe'].includes(mode)||!panel?.collapsed()||applying||!scope()||!available()||!drawnFresh()||!valid(e,1)||!rectPoint(e.clientX,e.clientY,r)||pick(e.clientX,e.clientY,r,true)!=='model')return true;
   const p=camera.getWorldPosition(V()),ring=ringFor(p);if(!ring)return true;try{viewport.setPointerCapture(e.pointerId);}catch(_){return true;}if(!viewport.hasPointerCapture?.(e.pointerId))return true;
   const target=mode==='ready'&&siteMode(lesson?.state().current)&&readyFresh()&&mods(e)&&['mouse','touch','pen'].includes(e.pointerType)?firstSite(e.clientX,e.clientY,r):null;
   orbitTheta=angle(p);orbitTarget=orbitTheta;orbitRing=ring;orbitPress={id:e.pointerId,kind:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY,last:e.timeStamp,r,moved:false,tap:target?{id:target.id,o:target.o,q:shown,x:e.clientX,y:e.clientY,last:e.timeStamp,key:stamp()}:null};
   if(orbitPress.tap&&!tapPacket(e,orbitPress,1,0))orbitPress.tap=null;resetKeys();return true;
   }if(press){if(e.pointerId!==press.id)press.bad=true;return true;}
   const r=layout();if(!scope()||!valid(e,1)||!rectPoint(e.clientX,e.clientY,r)||!pick(e.clientX,e.clientY,r))return false;
   if(!fresh())return true;const id=pick(e.clientX,e.clientY,r,true);if(!id||!propose(r))return true;
   try{viewport.setPointerCapture(e.pointerId);}catch(_){return true;}if(!viewport.hasPointerCapture?.(e.pointerId))return true;
   press={id:e.pointerId,kind:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY,key:stamp(),owner:id,bad:false};resetKeys();return true;
  }
  function secondContact(e){cancelFinder();if(orbitPress&&e.pointerId!==orbitPress.id){if(!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||e.timeStamp<orbitPress.last)return true;releaseOrbit();if(mode==='orbit')mode='observe';invalidateView();return true;}if(!press||e.pointerId===press.id)return false;press.bad=true;return true;}
  function interrupt(){cancelFinder();if(orbitPress){releaseOrbit();if(mode==='orbit')mode='observe';invalidateView();}if(press)press.bad=true;}
  function move(e){if(orbitPress){const p=orbitPress;if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.last){p.tap=null;return true;}if(e.pointerId!==p.id||e.isPrimary!==true||e.buttons!==1||e.pointerType!==p.kind||!Number.isFinite(e.timeStamp)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||!same(p.r,layout())||!viewport.hasPointerCapture?.(p.id)||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey){releaseOrbit();if(mode==='orbit')mode='observe';invalidateView();return true;}
   if(p.tap&&!tapPacket(e,p,1,-1))p.tap=null;
   p.last=e.timeStamp;const dx=e.clientX-p.x;if(!p.moved&&Math.abs(dx)<=5)return true;p.moved=true;orbitTarget+=clamp(dx*.013,-tau,tau);p.x=e.clientX;mode='orbit';invalidateView();return true;}if(!press)return image;if(e.pointerId!==press.id||e.isPrimary!==true||e.buttons!==1||e.pointerType!==press.kind||!Number.isFinite(e.timeStamp)||e.timeStamp<press.at||Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press.bad=true;return true;}
  function end(e,type){if(orbitPress){const p=orbitPress;if(e.pointerId!==p.id){p.tap=null;return true;}if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.last){p.tap=null;return true;}if(type==='lostpointercapture'&&viewport.hasPointerCapture?.(p.id))return true;
   const ok=type==='pointerup'&&valid(e,0)&&e.pointerType===p.kind&&same(p.r,layout())&&viewport.hasPointerCapture?.(p.id)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey;
   const tap=ok&&!p.moved&&p.tap&&tapPacket(e,p,0,0)&&p.tap.q===shown&&p.tap.key===stamp()?p.tap:null;
   releaseOrbit(!ok);if(!ok&&mode==='orbit'){mode='observe';invalidateView();}
   if(tap&&mode==='ready'&&doc?.hasFocus?.()!==false&&readyFresh()&&canEdit()){
    const selected=firstSite(e.clientX,e.clientY,p.r);if(selected?.o===tap.o&&selected.id===tap.id&&!(shown.config.mode==='coord'&&shown.config.siteId===tap.id))applyTeaching({layout:'single',mode:'coord',focus:'all',siteId:tap.id,expansion:0},true);
   }return true;}const p=press;if(!p)return image;if(e.pointerId!==p.id)return true;
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.at)return true;if(type==='lostpointercapture'&&viewport.hasPointerCapture?.(p.id))return true;
   const r=layout(),ok=type==='pointerup'&&valid(e,0)&&e.pointerType===p.kind&&!p.bad&&viewport.hasPointerCapture?.(p.id)&&rectPoint(e.clientX,e.clientY,r)&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=5&&p.key===stamp()&&fresh()&&pick(e.clientX,e.clientY,r,true)===p.owner;
   const next=ok?propose(r):null;release();if(next)begin(next);return true;
  }
  function advance(t){if(!image)return;if(hidden()){if(mode!=='return'&&mode!=='restored'&&mode!=='orbit-return')back();phaseAt=null;return;}
   if(!live()){phaseAt=null;if(mode!=='return'&&mode!=='restored'&&mode!=='orbit-return')back();return;}
   if(mode==='blocked'){if(returnSafe())back();return;}
   if(mode==='orbit'){orbitStep();return;}if(mode==='orbit-return'){returnOrbitStep();return;}
   if(mode==='observe'||mode==='ready'||mode==='restored'||mode==='verify')return;
   if(mode==='enter'&&(!available()||!scope()||!layout())){back();return;}
   const a=camera.getWorldPosition(V()),b=world(dest.p);if(!route(a,b)){park();return;}
   const dt=phaseAt===null?0:clamp((t-phaseAt)/1000,0,.12);phaseAt=t;elapsed=Math.min(.46,elapsed+(reduced()===true?.46:dt));const f=smooth(elapsed/.46);
   camera.position.copy(from.p).lerp(dest.p,f);camera.quaternion.copy(from.q).slerp(dest.q,f);camera.up.set(0,1,0);camera.fov=2*Math.atan(from.f+(dest.f-from.f)*f)*180/Math.PI;camera.zoom=1;camera.filmOffset=0;camera.clearViewOffset();camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   if(elapsed>=.46){if(mode==='return'){restore(saved);mode='restored';}else mode='verify';}
  }
  function tick(t){if(!image)return false;if(hidden())return advance(t),true;const step=(mode==='enter'||mode==='return')?{mode,from,dest,elapsed,eye:pose()}:null,orbitStepState=['orbit','orbit-return'].includes(mode)?{mode,eye:pose(),theta:orbitTheta,used:orbitUsed,queue:orbitReturn,from,dest,elapsed}:null;advance(t);paintPanel();
   // A frame that never submitted must not consume any camera movement.
   // Roll back only the unpresented interpolation; never undo a real block,
   // change in route ownership, or a newly closed aisle.
   const unshown=()=>{if(orbitStepState&&mode!=='blocked'&&(mode===orbitStepState.mode||(orbitStepState.mode==='orbit-return'&&mode==='return'))){if(route(camera.getWorldPosition(V()),world(orbitStepState.eye.p))){restore(orbitStepState.eye);mode=orbitStepState.mode;orbitTheta=orbitStepState.theta;orbitUsed=orbitStepState.used;orbitReturn=orbitStepState.queue;from=orbitStepState.from;dest=orbitStepState.dest;elapsed=orbitStepState.elapsed;phaseAt=t;}else park();}if(step&&from===step.from&&dest===step.dest&&(mode===step.mode||mode===(step.mode==='enter'?'verify':'restored'))){if(route(camera.getWorldPosition(V()),world(step.eye.p))){restore(step.eye);mode=step.mode;elapsed=step.elapsed;phaseAt=t;}else park();}readyProof=readyWitness=drawWitness=null;paintPanel();};
   const gl=live();if(!gl){unshown();return true;}const before=renderer.info.render.frame;
   try{siteDraw(gl,before);}catch(_){siteReceipt=null;unshown();return true;}if(live()!==gl||renderer.info.render.frame!==before+1){unshown();return true;}drawCount++;drawWitness={gl,frame:renderer.info.render.frame,key:stamp(),r:layout(),buf:[gl.drawingBufferWidth,gl.drawingBufferHeight],geo:null};
   if(mode==='orbit'&&!orbitPress&&Math.abs(orbitTarget-orbitTheta)<1e-8){mode=certifyReady(gl)?'ready':'observe';}
   else if(mode==='observe'&&!orbitPress&&!applying){if(certifyReady(gl))mode='ready';}
   else if(mode==='verify'){if(certifyReady(gl)&&(!directSite||directSite===shown&&siteFresh()?.coord)){mode='ready';if(applying){const o=applying,t=ticket(o.next,'apply');if(lesson.commit(o,t)){applying=null;directSite=null;panel.compact();}else{rollback();back();}actualTicket=null;}}else back();}
   else if(mode==='ready'&&(!panel||panel.collapsed())){if(!readyWitness||readyWitness.key!==stamp()||readyWitness.gl!==gl||!same(readyWitness.r,layout())){if(!certifyReady(gl)){if(orbitUsed)mode='observe';else back();}}else readyWitness.frame=renderer.info.render.frame;}
   else if(mode==='restored'){mode='idle';image=false;saved=from=dest=null;phaseAt=null;elapsed=0;uiRestore();receipt=null;resetKeys();}
   if(mode==='observe'&&drawWitness)drawWitness.geo=geometry();paintPanel();return true;
  }
  function claimed(){return !dead&&(!!press||image);}
  function abandon(){if(dead)return;cancelFinder();release();releaseOrbit();receipt=readyProof=readyWitness=drawWitness=siteReceipt=null;if(applying)rollback();lesson?.invalidate();dead=true;image=false;uiRestore();panel?.dispose();const i=campus.colliders.indexOf(solid);if(i>=0)campus.colliders.splice(i,1);island.dispose();}
  return Object.freeze({island,down,move,end,back,retire,tick,ordinary,claimed,secondContact,interrupt,finderAvailable,requestFinder,cancelFinder,finderFrame,allowControlKey:e=>panel?.allows(e)===true,owns:()=>!dead&&image,held:()=>!!press||!!orbitPress,abandon,
   snapshot:()=>{const ready=(!panel||panel.collapsed())&&readyFresh();return {phase:mode,image,holding:!!press||!!orbitPress,ready,proof:ready?readyProof:null,drawCount,teaching:lesson?.state()??null};}});
 }
 return Object.freeze({install});
});