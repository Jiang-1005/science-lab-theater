/* The original math table, the original rods and the original Core.
 * This module has no renderer, route, clock or automatic record of its own.
 * The host must exclusively own its active tool and submit this one scene. */
(function(g){'use strict';
const freeze=Object.freeze,SCALE=.019,GROUND=-1.15,
  MAX=freeze({min:freeze([-13.38249999642372,-1.15,-23.355000005960463]),max:freeze([13.38249999642372,4.449545339345932,24.447])}),
  STATIC=/^(floor-seated plinth pad|metal plinth upright|front and rear apron under the stage|stone stage bottom apron|matte wood stage top)$/,
  modes=new Set(['overview','bundles','loose','bundle','row','label']);
const overview=()=>freeze({kind:'overview',id:null});
// Real mounted rods use the same three ordered lifting/translation/landing phases as the independent apparatus, without a second renderer or changing its source.
function captureTransfer(T,app,core,donor,state,selected,bundleId,action){
 const before=core.model(state),after=core.model(action.state),flight=app.root.getObjectByName('actual-ten-rod-transfer'),ids=[...action.stickIds],
 all=q=>[...q.bundles.flatMap(b=>b.stickIds),...q.loose],sorted=q=>all(q).sort().join('|');
 if(!flight?.isGroup||flight.children.length||before?.ok!==true||after?.ok!==true||before.total!==after.total||sorted(before)!==sorted(after)||ids.length!==10||new Set(ids).size!==10)return null;
 const tie=(action.kind==='bundle'?after:before).bundles.find(b=>b.id===action.bundleId);
 if(!tie||tie.stickIds.some((id,i)=>id!==ids[i]))return null;
 const local=q=>{app.root.updateWorldMatrix(true,true);return new Map(all(q).map(id=>{const o=app.rod(id);return [id,{rod:o,center:app.root.worldToLocal(o.getWorldPosition(new T.Vector3()))}];}));};
 const start=local(before),bounds0=app.localBounds();if(!bounds0||[...start.values()].some(a=>!a.rod?.isMesh))return null;
 let goal,bounds1;try{if(!app.applyState(action.state,{showSelection:false}))return null;goal=local(after);bounds1=app.localBounds();}finally{app.applyState(state,{selected,selectedBundle:bundleId});}
 if(!bounds1||start.size!==goal.size||[...start].some(([id,v])=>goal.get(id)?.rod!==v.rod))return null;
 const R=donor.stickRadius,L=donor.stickLength,lift=Math.max(bounds0.max[1],bounds1.max[1])+R+1.55,spacing=2*Math.fround(R)+.095,
 paths=ids.map((id,i)=>({id,rod:start.get(id).rod,source:start.get(id).center,target:goal.get(id).center,lane:lift+i*spacing}));
 const min=bounds0.min.map((x,i)=>Math.min(x,bounds1.min[i])),max=bounds0.max.map((x,i)=>Math.max(x,bounds1.max[i]));
 for(const p of paths){min[0]=Math.min(min[0],p.source.x-R,p.target.x-R);max[0]=Math.max(max[0],p.source.x+R,p.target.x+R);min[2]=Math.min(min[2],p.source.z-L/2,p.target.z-L/2);max[2]=Math.max(max[2],p.source.z+L/2,p.target.z+L/2);max[1]=Math.max(max[1],p.lane+R);}
 return {before,after,paths,flight,start,goal,bounds:{min,max}};
}
const transferSmooth=t=>t*t*(3-2*t);
function transferPosition(T,p,t){
 if(t<.30){const k=transferSmooth(t/.30);return new T.Vector3(p.source.x,p.source.y+(p.lane-p.source.y)*k,p.source.z);}
 if(t<.68){const k=transferSmooth((t-.30)/.38);return new T.Vector3(p.source.x+(p.target.x-p.source.x)*k,p.lane,p.source.z+(p.target.z-p.source.z)*k);}
 const k=transferSmooth((t-.68)/.32);return new T.Vector3(p.target.x,p.lane+(p.target.y-p.lane)*k,p.target.z);
}
function unbindTransfer(app,id){const node=app.root.getObjectByName('bundle-'+id);if(!node)return false;for(const o of node.children)if(!o.userData.physicalStick&&!o.name.startsWith('selected-bundle-outline-'))o.visible=false;return true;}
function poseTransfer(T,app,m,state,a,t){
 if(t>=1){app.applyState(state,{showSelection:false});return app.applyState(a.state,{showSelection:false});}
 if(t>=.68&&!m.placed){if(!app.applyState(a.state,{showSelection:false}))return false;m.placed=true;if(a.kind==='bundle'&&!unbindTransfer(app,a.bundleId))return false;}
 if(t<.68&&a.kind==='unbundle')unbindTransfer(app,a.bundleId);
 for(const p of m.paths){if(p.rod.parent!==m.flight)m.flight.add(p.rod);p.rod.position.copy(transferPosition(T,p,t));}
 return true;
}
function restoreTransfer(app,state,selection,bundleId,a){app.applyState(a.state,{showSelection:false});return app.applyState(state,{selected:selection,selectedBundle:bundleId});}
function build(T,table,{core=g.PlaceValueCore,evidence=g.PlaceValueEvidence,donor=g.PlaceValueStage,
  makeCanvas=()=>g.document?.createElement?.('canvas'),readHost}={}){
  if(!T?.Box3||!table?.isObject3D||!core?.initial||!evidence?.create||!donor?.createApparatus||typeof readHost!=='function')return null;
  const top=table.getObjectByName('matte wood stage top');
  if(!top?.isMesh||!top.geometry)return null;
  table.updateWorldMatrix(true,true);top.geometry.computeBoundingBox();
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),M=()=>new T.Matrix4(),
    tb=top.geometry.boundingBox.clone().applyMatrix4(M().copy(table.matrixWorld).invert().multiply(top.matrixWorld)),
    app=donor.createApparatus({THREE:T,core,makeCanvas,maxAnisotropy:1});
  if(!app)return null;
  const root=app.root;root.scale.setScalar(SCALE);root.rotation.y=Math.PI/2;
  root.position.set(-(MAX.min[2]+MAX.max[2])*SCALE/2,tb.max.y-GROUND*SCALE,(MAX.min[0]+MAX.max[0])*SCALE/2);
  root.updateMatrix();
  const fitted=new T.Box3(V(...MAX.min),V(...MAX.max)).applyMatrix4(root.matrix);
  if(fitted.min.x<tb.min.x+.024||fitted.max.x>tb.max.x-.024||
     fitted.min.z<tb.min.z+.024||fitted.max.z>tb.max.z-.024||
     Math.abs(fitted.min.y-tb.max.y)>1e-8){app.dispose();return null;}
  const store=evidence.create(),ray=new T.Raycaster(),viewport=new T.Vector4();
  let state=core.initial(),selected=freeze([]),bundleId=null,transition=null,
    focus=overview(),pending=null,motion=null,lease=null,receipt=null,trial=null,planned=null,revision=0,dead=false;
  if(!core.model(state)?.ok||!app.applyState(state)){app.dispose();return null;}
  const visibleChain=(o,s)=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===s)return true;}return false;};
  const descends=(o,s)=>{for(let p=o;p;p=p.parent)if(p===s)return true;return false;};
  const visual=()=>pending??motion?.view??{state,selected,bundleId,transition,focus};
  const model=()=>core.model(visual().state);
  function getHost(){try{return readHost()??null;}catch(_){return null;}}
  function hostCurrent(){
    const h=getHost();
    if(dead||!h||h.active!==true||!h.token||!h.scene?.isScene||!h.renderer||!h.camera?.isPerspectiveCamera||
       h.table!==table||h.legacyControlsHidden!==true||!['cube','fraction','circle','radius'].includes(h.legacyTool)||!Object.hasOwn(h,'legacyState')||
       !descends(table,h.scene)||h.hidden===true||g.document?.hidden===true)return null;
    if(lease&&(h.token!==lease.token||h.scene!==lease.scene||h.renderer!==lease.renderer||
       h.legacyState!==lease.legacyState||h.legacyTool!==lease.legacyTool))return null;
    return h;
  }
  function exclusive(){
    if(!lease||root.parent!==table||!root.visible||table.children.length!==lease.members.length+1)return false;
    return lease.members.every(p=>p.o.parent===table&&
      (p.fixed?p.o.visible===p.visible:p.o.visible===false));
  }
  function inventory(v=visual()){
    const q=core.model(v.state);
    if(q?.ok!==true||app.getState()!==v.state||app.getModel()!==q||
       root.userData.total!==q.total||root.userData.actualMeshCount!==q.total)return false;
    const expected=new Set(allIds(q)),seen=new Set();let valid=true;
    root.traverseVisible(o=>{
      if(!o.userData.physicalStick)return;
      const id=o.userData.id;
      if(!expected.has(id)||seen.has(id)||app.rod(id)!==o)valid=false;
      seen.add(id);
    });
    return valid&&seen.size===expected.size;
  }
  function restoreHooks(t){
    if(!t)return;
    for(const [o,old,hook] of t.hooks)if(o.onAfterRender===hook)o.onAfterRender=old;
    if(t.h.scene.onAfterRender===t.sceneHook)t.h.scene.onAfterRender=t.sceneOld;
    if(t.h.renderer.renderBufferDirect===t.directHook)t.h.renderer.renderBufferDirect=t.directOld;
  }
  function retire(){const t=trial;trial=null;restoreHooks(t);receipt=null;planned=null;}
  function rollback(){
    retire();
    if(motion){const m=motion;motion=null;revision++;
      restoreTransfer(app,state,selected,bundleId,m.action);
      return true;
    }
    if(!pending)return false;
    pending=null;revision++;
    app.applyState(state,{selected,selectedBundle:bundleId});
    return true;
  }
  function enter(){
    if(lease||dead||pending||motion||root.parent)return false;
    const h=hostCurrent();if(!h)return false;
    const members=table.children.map(o=>({o,visible:o.visible,fixed:STATIC.test(o.name)}));
    if(!members.some(p=>p.o===top&&p.fixed&&p.visible))return false;
    lease={token:h.token,scene:h.scene,renderer:h.renderer,legacyState:h.legacyState,legacyTool:h.legacyTool,members};
    try{
      for(const p of members)if(!p.fixed)p.o.visible=false;
      table.add(root);focus=overview();revision++;receipt=null;planned=null;
      if(!app.applyState(state,{selected,selectedBundle:bundleId})||!app.setVisible(true)||!exclusive())throw Error('math table not exclusive');
      return true;
    }catch(_){
      app.setVisible(false);root.removeFromParent();for(const p of members)if(p.o.parent===table)p.o.visible=p.visible;lease=null;return false;
    }
  }
  function leave(){
    if(!lease)return false;
    const old=lease,h=getHost();
    rollback();app.setVisible(false);root.removeFromParent();lease=null;focus=overview();revision++;
    // The caller must leave before another original math tool takes over.
    // Never impose a previous visibility map on a newly selected legacy tool.
    const same=h&&h.token===old.token&&h.legacyState===old.legacyState&&h.legacyTool===old.legacyTool;
    if(same)for(const p of old.members)if(p.o.parent===table)p.o.visible=p.visible;
    return !!same;
  }
  const allIds=q=>[...q.bundles.flatMap(b=>b.stickIds),...q.loose];
  function rows(q=model()){
    root.updateWorldMatrix(true,true);const by=new Map();
    for(const id of q.loose){const rod=app.rod(id);if(!rod)return [];
      const z=root.worldToLocal(rod.getWorldPosition(V())).z,k=Math.round(z*1e6);
      if(!by.has(k))by.set(k,[]);by.get(k).push(id);
    }
    return [...by.values()].map(a=>freeze(a.slice()));
  }
  function targetIds(f,q){
    if(f.kind==='overview')return allIds(q);
    if(f.kind==='bundles')return q.bundles.flatMap(b=>b.stickIds);
    if(f.kind==='loose')return q.loose.slice();
    if(f.kind==='bundle')return q.bundles.find(b=>b.id===f.id)?.stickIds.slice()??null;
    if(f.kind==='row')return rows(q)[f.id]?.slice()??null;
    if(f.kind==='label')return [];
    return null;
  }
  function labelFace(which){return root.getObjectByName('tray-name-'+which)?.children[2]??null;}
  function frameParts(v){
    const f=v.focus,q=core.model(v.state),ids=targetIds(f,q);if(!ids)return null;
    const meshes=ids.map(id=>app.rod(id));
    const trays=f.kind==='overview'?['bundle','loose']:f.kind==='bundles'?['bundle']:f.kind==='loose'?['loose']:[];
    for(const id of trays)meshes.push(root.getObjectByName('clear-tray-floor-'+id),labelFace(id));
    if(f.kind==='label')meshes.push(labelFace(f.id));
    if(!meshes.length||meshes.some(o=>!o?.isMesh)||new Set(meshes).size!==meshes.length)return null;
    return meshes;
  }
  function slot(w,h,opt){
    const a=opt??(w<680?[12,52,w-12,h-100]:[20,55,w-304,h-22]);
    return Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&a[0]>=0&&a[1]>=0&&a[2]<=w&&a[3]<=h&&a[2]-a[0]>=100&&a[3]-a[1]>=100?a:null;
  }
  function meshCorners(node,points){
    if(!node)return;node.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||o.name==='soft-background-shadow')return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      const b=o.geometry.boundingBox;if(!b||b.isEmpty())return;
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(o.localToWorld(V(x,y,z)));
    });
  }
  function viewPoints(f,q){
    const points=[];
    if(motion){
      const b=motion.bounds;
      for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]])points.push(root.localToWorld(V(x,y,z)));
    }else if(f.kind==='overview'){
      const b=app.localBounds();if(!b)return null;
      for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]])points.push(root.localToWorld(V(x,y,z)));
    }else if(f.kind==='bundles'||f.kind==='loose'){
      const which=f.kind==='bundles'?'bundle':'loose';
      meshCorners(root.getObjectByName(which+'-tray'),points);
      if(which==='bundle')for(const b of q.bundles)meshCorners(root.getObjectByName('bundle-'+b.id),points);
      else for(const id of q.loose)meshCorners(app.rod(id),points);
    }else if(f.kind==='bundle'||f.kind==='row'){
      const ids=targetIds(f,q);if(!ids?.length)return null;
      for(const id of ids){const rod=app.rod(id);if(!rod)return null;
        for(const x of [-donor.stickRadius,donor.stickRadius])for(const y of [-donor.stickRadius,donor.stickRadius])
          points.push(rod.localToWorld(V(x,y,donor.stickLength/2)));
      }
    }else if(f.kind==='label')meshCorners(labelFace(f.id),points);
    return points.length?points:null;
  }
  function makeView(walker,{width:w,height:h,safeRect=null}={}){
    if(!lease||!hostCurrent()||!exclusive()||trial||!walker?.isPerspectiveCamera||![w,h].every(n=>Number.isFinite(n)&&n>0))return null;
    const s=slot(w,h,safeRect);if(!s)return null;
    const v=visual(),q=core.model(v.state),f=v.focus,points=viewPoints(f,q);if(!points)return null;
    const at=new T.Box3().setFromPoints(points).getCenter(V()),here=table.worldToLocal(at.clone());
    let pos;
    if(f.kind==='bundle'||f.kind==='row')pos=V(Math.max(tb.max.x+.18,here.x+.16),here.y+.012,here.z);
    else if(f.kind==='label')pos=V(here.x+.12,here.y+.36,here.z+.12);
    else pos=V(.50,1.47,.77);
    const eye=walker.clone();eye.clearViewOffset();eye.position.copy(table.localToWorld(pos));eye.up.set(0,1,0);eye.lookAt(at);eye.updateMatrixWorld(true);
    const p=points.map(x=>x.clone().applyMatrix4(eye.matrixWorldInverse));
    if(p.some(x=>x.z>=-eye.near))return null;
    const xx=p.map(x=>x.x/-x.z),yy=p.map(x=>x.y/-x.z),lx=Math.min(...xx),rx=Math.max(...xx),by=Math.min(...yy),ty=Math.max(...yy);
    const hy=Math.max(Math.tan(Math.PI/120),Math.max((rx-lx)*h/(2*(s[2]-s[0])),(ty-by)*h/(2*(s[3]-s[1])))*1.12),
      hx=hy*w/h,tx=(s[0]+s[2])/w-1,cy=1-(s[1]+s[3])/h,
      ox=(lx+rx)/2-tx*hx,oy=(by+ty)/2-cy*hy;
    if(!Number.isFinite(hy)||hy<=0||hy>Math.tan(Math.PI/3))return null;
    eye.fov=2*Math.atan(hy)*180/Math.PI;eye.aspect=w/h;eye.filmOffset=0;
    eye.setViewOffset(w,h,ox*w/(2*hx),-oy*h/(2*hy),w,h);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
    planned={camera:eye,focus:f,revision,state:v.state,width:w,height:h,eyeWorld:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone()};receipt=null;
    return freeze({camera:eye,focus:f,slots:freeze(s.slice())});
  }
  function surface(h){try{
    const r=h.renderer,canvas=r.domElement,gl=r.getContext?.(),rect=canvas?.getBoundingClientRect?.(),
      f=r.info?.render?.frame,v=r.getCurrentViewport?.(viewport);
    if(!gl||gl.canvas!==canvas||gl.isContextLost?.()||canvas.hidden||!rect||
       ![rect.left,rect.top,rect.width,rect.height,canvas.width,canvas.height].every(Number.isFinite)||
       rect.width<=0||rect.height<=0||!Number.isSafeInteger(f)||
       gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height||
       canvas.width<=0||canvas.height<=0||r.getRenderTarget?.()!==null||r.getScissorTest?.()!==false||
       !v||v.x!==0||v.y!==0||v.z!==canvas.width||v.w!==canvas.height)return null;
    return {gl,canvas,f,rect:[rect.left,rect.top,rect.width,rect.height],width:canvas.width,height:canvas.height};
  }catch(_){return null;}}
  function sameSurface(a,b){return !!a&&!!b&&a.gl===b.gl&&a.canvas===b.canvas&&a.width===b.width&&a.height===b.height&&a.rect.every((n,i)=>n===b.rect[i]);}
  // These are ordinary renderer JS state getters, not synchronous GPU
  // readback. The actual drawing-buffer/scene/eye is checked at the two
  // submission callbacks as well as before and after the complete frame.
  function drawingSurface(t){try{
    const r=t.h.renderer,c=t.surface.canvas,gl=r.getContext?.(),v=r.getCurrentViewport?.(viewport);
    return r.domElement===c&&!c.hidden&&gl===t.surface.gl&&!gl.isContextLost?.()&&
      c.width===t.surface.width&&c.height===t.surface.height&&
      gl.drawingBufferWidth===c.width&&gl.drawingBufferHeight===c.height&&
      r.getRenderTarget?.()===null&&r.getScissorTest?.()===false&&v&&v.x===0&&v.y===0&&v.z===c.width&&v.w===c.height;
  }catch(_){return false;}}
  function part(o,h){
    const geom=o.geometry,mat=o.material,attr=geom?.attributes?.position,index=geom?.index??null,range=geom?.drawRange;
    if(!attr||!mat||Array.isArray(mat)||!range||!visibleChain(o,h.scene)||mat.visible===false||mat.colorWrite===false||!(mat.opacity>0)||
       !o.layers.test(h.camera.layers)||!Number.isFinite(range.start)||!(Math.min(index?.count??attr.count,range.start+range.count)-range.start>=3))return null;
    return {o,geom,mat,attr,index,start:range.start,count:range.count,positionVersion:attr.version,indexVersion:index?.version,map:mat.map??null,image:mat.map?.image??null,mapVersion:mat.map?.version,matVersion:mat.version,opacity:mat.opacity,transparent:mat.transparent,side:mat.side,world:o.matrixWorld.clone()};
  }
  function samePart(p,h){
    const a=part(p.o,h);return !!a&&a.geom===p.geom&&a.mat===p.mat&&a.attr===p.attr&&a.index===p.index&&a.start===p.start&&a.count===p.count&&
      a.positionVersion===p.positionVersion&&a.indexVersion===p.indexVersion&&a.map===p.map&&a.image===p.image&&a.mapVersion===p.mapVersion&&a.matVersion===p.matVersion&&a.opacity===p.opacity&&a.transparent===p.transparent&&a.side===p.side&&a.world.equals(p.world);
  }
  function sameOwner(h,t){return !!h&&h.token===t.h.token&&h.scene===t.h.scene&&h.renderer===t.h.renderer&&h.camera===t.h.camera;}
  function current(t,h,after){
    if(!sameOwner(h,t)||planned!==t.plan||!exclusive()||!inventory()||revision!==t.revision||visual().state!==t.state||visual().focus!==t.focus||visual().selected!==t.selection||
       visual().bundleId!==t.bundleId)return false;
    root.updateWorldMatrix(true,true);h.camera.updateMatrixWorld(true);
    const s=surface(h);return sameSurface(s,t.surface)&&s.f===after&&
      h.camera.matrixWorld.equals(t.eyeWorld)&&h.camera.projectionMatrix.equals(t.proj)&&t.parts.every(p=>samePart(p,h));
  }
  function prepareFrame(){
    if(trial){rollback();return null;}
    receipt=null;
    const h=hostCurrent();if(!h||!exclusive()||!inventory()){rollback();return null;}
    const s=surface(h),v=visual(),nodes=frameParts(v),plan=planned;
    if(!s||!nodes||!plan||plan.camera!==h.camera||plan.revision!==revision||plan.state!==v.state||plan.focus!==v.focus||
       plan.width!==s.rect[2]||plan.height!==s.rect[3]||!h.camera.matrixWorld.equals(plan.eyeWorld)||!h.camera.projectionMatrix.equals(plan.projection)||
       typeof h.renderer.renderBufferDirect!=='function'){rollback();return null;}
    root.updateWorldMatrix(true,true);h.camera.updateMatrixWorld(true);
    const ps=nodes.map(n=>part(n,h));if(ps.some(x=>!x)){rollback();return null;}
    const frustum=new T.Frustum().setFromProjectionMatrix(M().multiplyMatrices(h.camera.projectionMatrix,h.camera.matrixWorldInverse));
    if(ps.some(p=>!frustum.intersectsObject(p.o))){rollback();return null;}
    const t={h,plan,surface:s,revision,state:v.state,focus:v.focus,selection:v.selected,bundleId:v.bundleId,
      eyeWorld:h.camera.matrixWorld.clone(),proj:h.camera.projectionMatrix.clone(),parts:ps,byObject:new Map(ps.map(p=>[p.o,p])),
      direct:new Set(),seen:new Set(),hooks:[],sceneOld:h.scene.onAfterRender,directOld:h.renderer.renderBufferDirect,ended:false,ticket:freeze({})};
    t.directHook=function(c,s,g,m,o,group){
      const p=t.byObject.get(o),r=t.h.renderer;
      if(trial!==t||!p||this!==r||s!==t.h.scene||c!==t.h.camera||g!==p.geom||m!==p.mat)return t.directOld.apply(this,arguments);
      const before=r.info.render.triangles,f=r.info.render.frame,was=drawingSurface(t),result=t.directOld.apply(this,arguments);
      if(was&&drawingSurface(t)&&f===t.surface.f+1&&r.info.render.frame===f&&Number.isFinite(before)&&r.info.render.triangles>before)t.direct.add(o);return result;
    };
    h.renderer.renderBufferDirect=t.directHook;
    for(const p of ps){
      const o=p.o,old=o.onAfterRender,hook=function(r,s,c,g,m,...rest){
        old?.call(this,r,s,c,g,m,...rest);
        if(trial===t&&r===t.h.renderer&&s===t.h.scene&&c===t.h.camera&&g===p.geom&&m===p.mat&&
           r.info.render.frame===t.surface.f+1&&t.direct.has(o)&&drawingSurface(t)&&samePart(p,t.h))t.seen.add(o);
      };t.hooks.push([o,old,hook]);o.onAfterRender=hook;
    }
    t.sceneHook=function(r,s,c,...rest){t.sceneOld?.call(this,r,s,c,...rest);
      if(trial===t&&r===t.h.renderer&&s===t.h.scene&&c===t.h.camera&&r.info.render.frame===t.surface.f+1)t.ended=true;};
    h.scene.onAfterRender=t.sceneHook;trial=t;return t.ticket;
  }
  function finishFrame(ticket){
    const t=trial;
    if(!t||ticket!==t.ticket){rollback();return false;}
    trial=null;restoreHooks(t);
    const h=hostCurrent(),f=t.surface.f+1;
    if(!t.ended||t.seen.size!==t.parts.length||t.direct.size!==t.parts.length||!current(t,h,f)){rollback();return false;}
    if(motion){
      const m=motion;m.lastFrame=f;m.presented=m.progress;
      if(!m.final){receipt=null;return true;}
      state=m.action.state;selected=t.selection;bundleId=null;transition=m.change;focus=t.focus;motion=null;
    }else if(pending){state=pending.state;selected=pending.selected;bundleId=pending.bundleId;transition=pending.transition;focus=pending.focus;pending=null;}
    receipt={...t,frame:f};return true;
  }
  function ready(){const h=hostCurrent();if(!receipt||trial||pending||motion||!current(receipt,h,receipt.frame)){receipt=null;return false;}return true;}
  const reduceMotion=()=>g.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function beginTransfer(action){
    const after=core.model(action.state),before=core.model(state),change={before,after,action};
    if(reduceMotion())return stageChange(action.state,[],null,change,overview());
    const h=hostCurrent(),s=h&&surface(h);
    if(!s||!receipt||receipt.frame!==s.f||motion||pending||trial)return false;
    const m=captureTransfer(T,app,core,donor,state,selected,bundleId,action),fresh=surface(h),now=g.performance?.now?.();
    if(!m||!sameSurface(s,fresh)||s.f!==fresh.f||!Number.isFinite(now)||!exclusive())return false;
    // The fixed whole-flight envelope must be inside the authored tabletop.
    const footprint=new T.Box3(V(...m.bounds.min),V(...m.bounds.max)).applyMatrix4(root.matrix);
    if(footprint.min.x<tb.min.x+.024||footprint.max.x>tb.max.x-.024||footprint.min.z<tb.min.z+.024||footprint.max.z>tb.max.z-.024)return false;
    retire();revision++;
    motion=Object.assign(m,{action,change,surface:s,start:now,last:now,lastFrame:s.f,progress:0,presented:0,final:false,
      view:{state,selected:freeze([]),bundleId:null,transition,focus:overview()}});
    if(!app.applyState(state,{showSelection:false})||!poseTransfer(T,app,m,state,action,0)){rollback();return false;}
    return true;
  }
  function advanceTransfer(now){
    const m=motion;if(!m)return false;
    const h=hostCurrent(),s=h&&surface(h);
    if(!s||!sameSurface(s,m.surface)||s.f!==m.lastFrame||!Number.isFinite(now)||now<m.last||now-m.last>160||reduceMotion()||!exclusive()){
      rollback();return false;
    }
    const t=Math.max(0,Math.min(1,(now-m.start)/820));
    if(!poseTransfer(T,app,m,state,m.action,t)){rollback();return false;}
    m.last=now;m.progress=t;m.final=t===1;m.view.state=app.getState();return true;
  }
  function stageChange(next,sel,bid,change,mode){
    if(!core.model(next)?.ok||!app.applyState(next,{selected:sel,selectedBundle:bid}))return false;
    pending={state:next,selected:freeze(sel.slice()),bundleId:bid,transition:change,focus:mode};receipt=null;planned=null;revision++;return true;
  }
  function setFocus(kind,id=null){
    if(!lease||!hostCurrent()||!exclusive()||pending||motion||trial||!modes.has(kind))return false;
    if(kind!=='overview'&&!ready())return false;
    const f=freeze({kind,id:['bundle','row','label'].includes(kind)?id:null}),q=core.model(state);
    if(kind==='label'&&!['bundle','loose'].includes(id)||kind==='row'&&!Number.isSafeInteger(id)||!targetIds(f,q))return false;
    receipt=null;planned=null;focus=f;revision++;return true;
  }
  function actualPick(x,y){
    if(!ready()||!Number.isFinite(x)||!Number.isFinite(y)||focus.kind==='label')return null;
    const t=receipt,h=t.h,r=t.surface.rect;if(x<r[0]||y<r[1]||x>r[0]+r[2]||y>r[1]+r[3])return null;
    ray.setFromCamera(new T.Vector2((x-r[0])*2/r[2]-1,1-(y-r[1])*2/r[3]),h.camera);
    const objects=[];h.scene.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position&&o.layers.test(h.camera.layers))objects.push(o);});
    for(const hit of ray.intersectObjects(objects,false)){
      const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
      if(!m||m.visible===false||m.transparent||m.colorWrite===false||m.opacity<.98)continue;
      if(!t.byObject.has(o)||!o.userData.physicalStick||app.rod(o.userData.id)!==o)return null;
      return o.userData.kind==='loose'?freeze({kind:'loose',id:o.userData.id}):
        o.userData.kind==='bundle'?freeze({kind:'bundle',id:o.userData.bundleId}):null;
    }
    return null;
  }
  function selectAt(x,y){
    const hit=actualPick(x,y);if(!hit)return false;const sel=new Set(selected);let bid=bundleId;
    if(hit.kind==='bundle'){sel.clear();bid=bid===hit.id?null:hit.id;}
    else{bid=null;if(sel.has(hit.id))sel.delete(hit.id);else sel.add(hit.id);}
    return stageChange(state,[...sel],bid,transition,focus);
  }
  function selectExact(kind,id){ // same authored IDs for keyboard/teacher board; host still owns the frame
    if(!ready()||focus.kind==='label')return false;
    const ids=targetIds(focus,core.model(state)),q=core.model(state),sel=new Set(selected);let bid=bundleId;
    if(kind==='loose'&&q.loose.includes(id)&&ids.includes(id)){bid=null;if(sel.has(id))sel.delete(id);else sel.add(id);}
    else if(kind==='bundle'&&q.bundles.some(b=>b.id===id&&b.stickIds.every(z=>ids.includes(z)))){sel.clear();bid=bid===id?null:id;}
    else return false;
    return stageChange(state,[...sel],bid,transition,focus);
  }
  function fillTen(){
    if(!ready()||!['overview','loose'].includes(focus.kind))return false;
    const q=core.model(state);if(!q.canBundle)return false;const keep=[...selected,...q.loose.filter(x=>!selected.includes(x))].slice(0,10);
    return stageChange(state,keep,null,transition,focus);
  }
  function clearSelection(){return ready()&&stageChange(state,[],null,transition,focus);}
  function configure(values){
    if(!ready()||focus.kind!=='overview')return false;const a=core.configure(state,values);
    return a.ok&&stageChange(a.state,[],null,a.state===state?transition:null,overview());
  }
  function tie(){
    if(!ready()||!['overview','loose'].includes(focus.kind))return false;const a=core.bundle(state,selected.slice());
    return a.ok&&beginTransfer(a);
  }
  function untie(){
    if(!ready()||!['overview','bundles','bundle'].includes(focus.kind)||!bundleId)return false;
    const a=core.unbundle(state,bundleId);return a.ok&&beginTransfer(a);
  }
  function save(){return ready()&&focus.kind==='overview'?store.record(core.model(state),{transition}):freeze({ok:false,code:'not-observed'});}
  function clearRecords(){return ready()&&focus.kind==='overview'?store.clear():false;}
  function snapshot(){return freeze({state,model:core.model(state),selected,bundleId,transition,focus,pending:!!pending||!!motion,moving:!!motion,motionProgress:motion?.presented??null,records:store.getRecords(),active:!!lease});}
  function dispose(){if(dead)return;leave();retire();dead=true;app.dispose();}
  return freeze({root,rod:id=>app.rod(id),physicalBounds:()=>app.localBounds(),enter,leave,dispose,snapshot,rows:()=>freeze(rows()),setFocus,makeView,prepareFrame,finishFrame,ready,
    actualPick,selectAt,selectExact,fillTen,clearSelection,configure,tie,untie,save,clearRecords,advanceTransfer,cancelPending:rollback});
}
g.SciencePlaceValueHall=freeze({build});
})(globalThis);