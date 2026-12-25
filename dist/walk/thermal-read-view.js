/* One original physical readout, one host perspective lens. No canvas/renderer,
 * second camera, overlay, model clock, listener, local controls or teleport.
 * The caller owns pointer routing, lifecycle and freeze of its walking state. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceThermalReadView=api;})(globalThis,function(){'use strict';
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=x=>x*x*(3-2*x),eps=1e-7;
 function create({THREE:T,court,scene,camera,renderer,canvas,motion,obstacles,bounds,isUncovered,reduced=()=>false}={}){
  if(!T?.Raycaster||!court?.experiment?.root||!scene?.isScene||!camera?.isPerspectiveCamera||!renderer||
    renderer.domElement!==canvas||!canvas?.getBoundingClientRect||!motion?.step||typeof obstacles!=='function'||!bounds||typeof isUncovered!=='function')return null;
  const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4();
  const model=court.experiment.root, names=['front-a','front-b','back-a','back-b'],map=new Map(names.map(x=>[x,model.getObjectByName('readout-'+x)]));
  if([...map.values()].some(n=>!n?.isMesh||!n.material?.map?.image))return null;
  const labels=[...map.values()],dials=['a','b'].map(k=>model.getObjectByName('heater-power-dial-'+k));
  const faces=new Map(dials.map((n,i)=>[n,n?.getObjectByName('heater-engraved-scale-'+['a','b'][i])]));
  if(dials.some(n=>!n?.isGroup||!faces.get(n)?.isMesh))return null;
  const targets=[...labels,...dials],surface=n=>faces.get(n)??n,observed=targets.map(surface);
  const ray=new T.Raycaster(),p=V(),normal=V(),vec=V(),projection=V(),ndc=new T.Vector2();
  let mode='idle',saved=null,entryRect=null,from=null,dest=null,selected=null,elapsed=0,authorized=null,pending=null,seal=0,closed=false;
  function mounted(n){for(let a=n;a;a=a.parent){if(a.visible===false)return false;if(a===scene)return true;}return false;}
  const sane=v=>Number.isFinite(v);
  function layout(){
   const c=canvas.getBoundingClientRect();if(!c||![c.width,c.height,c.left,c.top].every(sane)||c.width<270||c.height<250)return null;
   const {left,top,width,height}=c;return {left,top,width,height};
  }
  function within(r,x,y,pad=0){return !!r&&x>=r.left+pad&&x<=r.left+r.width-pad&&y>=r.top+pad&&y<=r.top+r.height-pad;}
  function uncovered(r,x,y){return within(r,x,y)&&isUncovered(x,y)===true;}
  const same=(a,b)=>!!a&&!!b&&Math.abs(a.left-b.left)<.01&&Math.abs(a.top-b.top)<.01&&Math.abs(a.width-b.width)<.01&&Math.abs(a.height-b.height)<.01;
  function live(){
   let gl;try{gl=renderer.getContext();}catch(_){return null;}
   if(!gl||!gl.canvas||gl.canvas!==canvas||typeof gl.isContextLost!=='function'||gl.isContextLost()||
      !sane(gl.drawingBufferWidth)||!sane(gl.drawingBufferHeight)||gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0||
      renderer.getRenderTarget()!==null||renderer.getScissorTest()!==false||!sane(renderer.info?.render?.frame))return null;
   return gl;
  }
  function available(){return !closed&&mounted(model)&&mounted(court.root)&&targets.every(n=>model.getObjectById(n.id)===n&&mounted(surface(n)));}
  function location(){
   court.root.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);return court.root.worldToLocal(camera.getWorldPosition(V()));
  }
  function closeTo(n){const l=location(),f=dials.includes(n)||n.name.includes('-front-')?1:-1;return Math.abs(l.x)<=1.65&&l.z*f>=1.045&&l.z*f<=2.25&&Math.abs(l.y-1.65)<.035;}
  function capture(){camera.updateWorldMatrix(true,false);return {position:camera.position.clone(),rotation:camera.quaternion.clone(),up:camera.up.clone(),
    fov:camera.fov,near:camera.near,far:camera.far,focus:camera.focus,aspect:camera.aspect,zoom:camera.zoom,filmOffset:camera.filmOffset,filmGauge:camera.filmGauge,view:camera.view?{...camera.view}:null};}
  function restore(s){
   if(!s)return;
   camera.position.copy(s.position);camera.quaternion.copy(s.rotation);camera.up.copy(s.up);
   camera.fov=s.fov;camera.near=s.near;camera.far=s.far;camera.focus=s.focus;camera.aspect=s.aspect;camera.zoom=s.zoom;camera.filmOffset=s.filmOffset;camera.filmGauge=s.filmGauge;camera.view=s.view?{...s.view}:null;
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function walkPose(){camera.updateWorldMatrix(true,false);return {position:camera.position.clone(),rotation:camera.quaternion.clone(),focal:Math.tan(camera.fov*Math.PI/360)/camera.zoom};}
  function apply(from,to,n){
   camera.position.copy(from.position).lerp(to.position,n);camera.up.set(0,1,0);camera.quaternion.copy(from.rotation).slerp(to.rotation,n);
   camera.fov=2*Math.atan(from.focal+(to.focal-from.focal)*n)*180/Math.PI;camera.zoom=1;camera.filmOffset=0;camera.clearViewOffset();
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function point(n,u,v){n.geometry.computeBoundingBox();const b=n.geometry.boundingBox;return n.localToWorld(V(b.min.x+(b.max.x-b.min.x)*u,b.min.y+(b.max.y-b.min.y)*v,(b.min.z+b.max.z)*.5));}
  function screen(p,r){const v=p.clone().project(camera);if(v.z<=-1||v.z>=1||!v.toArray().every(sane))return null;return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};}
  function opaque(hit){
   const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
   return !!m&&m.visible!==false&&m.opacity>0&&(!m.transparent||m.opacity>=.80)&&m.depthTest!==false;
  }
  function objects(){const out=[];scene.traverseVisible(n=>{if(n.isMesh&&n.layers.test(camera.layers))out.push(n);});return out;}
  function cast(x,y,r,obs){if(!within(r,x,y)||!mounted(model))return null;ndc.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
   ray.setFromCamera(ndc,camera);ray.near=camera.near;ray.far=camera.far;return ray.intersectObjects(obs,false).find(opaque)||null;
  }
  function faceShown(n,r){
   if(!mounted(n))return false;scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const obs=objects();for(const [u,v] of [[.12,.12],[.88,.12],[.12,.88],[.88,.88],[.5,.5]]){
    const xy=screen(point(n,u,v),r);if(!xy||!within(r,xy.x,xy.y,4)||!uncovered(r,xy.x,xy.y)||cast(xy.x,xy.y,r,obs)?.object!==n)return false;
   }return true;
  }
  function signature(control=true){
   camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
   const hull=new T.Box3().setFromPoints([camera.getWorldPosition(V()),...observed.flatMap(n=>[point(n,0,0),point(n,1,1)])]).expandByScalar(.007);
   const b=new T.Box3(),env=[];
   // Retire the image if independently changed or removed opaque geometry could
   // invert the pick. Inspect only the sight envelope, not the whole campus.
   for(const o of objects()){
    const shape=o.isInstancedMesh?o:o.geometry;if(!shape?.boundingBox)shape?.computeBoundingBox?.();if(!shape?.boundingBox)continue;
    b.copy(shape.boundingBox).applyMatrix4(o.matrixWorld);if(!b.intersectsBox(hull))continue;
    const materials=[o.material].flat(),g=o.geometry;
    if(!materials.some(m=>m.visible!==false&&m.opacity>0&&(!m.transparent||m.opacity>=.80)&&m.depthTest!==false))continue;
    env.push(o.id,g?.id,g?.index?.version,g?.attributes?.position?.version,o.instanceMatrix?.version,
      g?.drawRange?.start,g?.drawRange?.count,...o.matrixWorld.elements,...materials.flatMap(m=>[m.id,m.visible,m.opacity,m.transparent,m.side,m.depthTest,m.alphaTest]));
   }
   return [...(control?[mode,seal]:[]),model.visible,model.userData?.t,...camera.matrixWorld.elements,...camera.projectionMatrix.elements,
    ...observed.flatMap(n=>[n.visible,n.material.map?.version,n.material.map?.image?.width,n.material.map?.image?.height,...n.matrixWorld.elements]),...env].join('|');
  }
  function prepare(){
   authorized=null;pending=null;if(!available())return null;const r=layout(),gl=live();if(!r||!gl)return null;
   if(mode==='blocked')return null;
   if(mode!=='idle'&&!same(r,entryRect)){cancel();return null;}
   if(mode==='idle'&&!targets.some(closeTo))return null;
   pending={id:++seal,rect:r,gl,frame:renderer.info.render.frame,buf:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
   pending.sign=signature();return pending.id;
  }
  function present(id,{scene:renderScene,camera:renderCamera,renderer:draw,gl}={}){
   authorized=null;const t=pending;pending=null;const now=live();
   if(!t||id!==t.id||renderScene!==scene||renderCamera!==camera||draw!==renderer||now!==gl||gl!==t.gl||
    !available()||renderer.info.render.frame!==t.frame+1||!same(layout(),t.rect)||now.drawingBufferWidth!==t.buf[0]||now.drawingBufferHeight!==t.buf[1]||signature()!==t.sign)return false;
   authorized={...t,frame:renderer.info.render.frame};return true;
  }
  function fresh(){
   const a=authorized,gl=live();return a&&gl===a.gl&&available()&&renderer.info.render.frame===a.frame&&
    same(layout(),a.rect)&&gl.drawingBufferWidth===a.buf[0]&&gl.drawingBufferHeight===a.buf[1]&&signature()===a.sign;
  }
  function route(a,b){
   const R=obstacles();if(!Array.isArray(R))return false;const n=Math.ceil(a.distanceTo(b)/.045)||1;let step={x:a.x,z:a.z};
   // camera never flies or crosses the original table or columns. Same height
   // as the stationary walker, same radius/collision resolution.
   const free=q=>R.every(r=>!(q.x>r.minX-.38&&q.x<r.maxX+.38&&q.z>r.minZ-.38&&q.z<r.maxZ+.38));
   if(!free(a)||!free(b))return false;
   for(let i=1;i<=n;i++){const q=V().lerpVectors(a,b,i/n),next=motion.step(step,{dx:q.x-step.x,dz:q.z-step.z},R,bounds,.38);
    if(Math.hypot(next.x-q.x,next.z-q.z)>eps||!free(q))return false;step=next;
   }return true;
  }
  function propose(n,r){
   if(!closeTo(n)||!surface(n).isMesh||camera.parent&&camera.parent!==scene||camera.view?.enabled||camera.filmOffset!==0||camera.zoom!==1||Math.abs(camera.aspect-r.width/r.height)>.005)return null;
   const plate=surface(n),target=point(plate,.5,.5),inCourt=court.root.worldToLocal(target.clone()),localEye=V(inCourt.x,1.65,(dials.includes(n)||n.name.includes('front')?1:-1)*1.13),
    eye=court.root.localToWorld(localEye),position=camera.getWorldPosition(V());
   if(!route(position,eye)||!route(eye,position))return null;
   normal.set(0,0,1).transformDirection(plate.matrixWorld);if(normal.dot(eye.clone().sub(target).normalize())<.60)return null;
   const rotation=Q().setFromRotationMatrix(M().lookAt(eye,target,V(0,1,0))),inv=rotation.clone().invert();
   // Fit the original enamel label, including its complete border, to a
   // modest portion of the view. No change to panel scale, draw texture or data.
   let mx=0,my=0;for(const u of [0,1])for(const v of [0,1]){
    const z=point(plate,u,v).sub(eye).applyQuaternion(inv);if(z.z>=-.05)return null;
    mx=Math.max(mx,Math.abs(z.x/z.z));my=Math.max(my,Math.abs(z.y/z.z));}
   const isDial=dials.includes(n),desiredW=Math.min(r.width*.82,isDial?328:298),desiredH=Math.min(r.height*(isDial?.49:.63),isDial?250:125);
   const focal=Math.max(mx*r.height/desiredW,my*r.height/desiredH);
   const fov=2*Math.atan(focal)*180/Math.PI;
   if(!sane(fov)||fov<8||fov>55||my*r.height/focal<86)return null;
   return {position:camera.parent?camera.parent.worldToLocal(eye.clone()):eye,rotation,focal};
  }
  function invalidate(){authorized=pending=null;seal++;}
  function ownerOf(node){
   for(let n=node;n&&n!==scene;n=n.parent)if(targets.includes(n))return n;
   return null;
  }
  // Only a ray of the true engraved face/downstream rotor, with the exact
  // donor 270-degree sweep in 5 W detents. Preview is not model authority.
  function dialGeometry(x,y){
   if(mode!=='ready'||!dials.includes(selected))return null;
   const r=layout();if(!r||!uncovered(r,x,y)||!available()||!live())return null;
   scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const hit=cast(x,y,r,objects());if(ownerOf(hit?.object)!==selected)return null;
   const ctr=selected.getWorldPosition(V()),n=V(0,0,1).transformDirection(selected.matrixWorld);
   if(n.dot(ray.ray.direction)>-.2)return null;
   const q=ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n,ctr),V());if(!q)return null;
   const k=selected.worldToLocal(q),rho=Math.hypot(k.x,k.y),theta=Math.atan2(k.x,k.y)*180/Math.PI;
   return Object.freeze({id:selected.userData.powerTarget,w:rho<.16||rho>.82||Math.abs(theta)>139?null:Math.max(0,Math.min(500,Math.round((theta+135)/270*100)*5))});
  }
  function dialAt(x,y){return fresh()?dialGeometry(x,y):null;}
  function choice(x,y){
   if(mode!=='idle'||!fresh()||!uncovered(authorized.rect,x,y))return null;
   const r=authorized.rect;scene.updateMatrixWorld(true);const hit=cast(x,y,r,objects()),picked=ownerOf(hit?.object);
   if(!targets.includes(picked)||!closeTo(picked))return null;
   const next=propose(picked,r);return next?{r,picked,next}:null;
  }
  // Geometry-only directory offer. The modal can cover canvas, but this
  // never authorizes a pointer or a model. Actual pointer use requires
  // reader.prepare/present and choice() on the subsequent ordinary draw.
  function finderPoint(menu=false,expected=null){
   if(mode!=='idle'||!available()||!live())return null;const r=layout();if(!r)return null;
   scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const obs=objects(),points=[];
   for(const n of labels){if(expected&&n.name!==expected.name||!closeTo(n))continue;
    const xy=screen(point(n,.5,.5),r);
    if(!xy||!within(r,xy.x,xy.y,4)||!menu&&!uncovered(r,xy.x,xy.y)||ownerOf(cast(xy.x,xy.y,r,obs)?.object)!==n||!propose(n,r))continue;
    points.push({x:xy.x,y:xy.y,name:n.name,d:(xy.x-r.left-r.width/2)**2+(xy.y-r.top-r.height/2)**2});
   }
   if(!points.length)return null;points.sort((a,b)=>a.d-b.d);
   const {x,y,name}=points[0],geo=signature(false)+'/'+JSON.stringify([bounds,obstacles().map(a=>[a.minX,a.maxX,a.minZ,a.maxZ])]);
   if(expected&&(name!==expected.name||x!==expected.x||y!==expected.y||geo!==expected.geo))return null;
   return Object.freeze({x,y,name,geo});
  }
  function retireFinderFrame(){if(mode==='idle')invalidate();}
  function target(x,y){return choice(x,y)?.picked.name??null;}
  function pointer(x,y,expected=null){
   const result=choice(x,y);if(!result||expected!==null&&result.picked.name!==expected)return false;const {r,picked,next}=result;
   saved=capture();entryRect={...r};selected=picked;from=walkPose();dest=next;elapsed=0;mode='enter';invalidate();
   if(reduced()===true)advance(.48);
   return true;
  }
  function worldPosition(p){return camera.parent?camera.parent.localToWorld(p.clone()):p.clone();}
  function canReturn(){return !!saved&&route(camera.getWorldPosition(V()),worldPosition(saved.position));}
  function park(){mode='blocked';selected=null;from=dest=null;elapsed=0;invalidate();return false;}
  function advance(dt){
   if(closed||!sane(dt)||dt<0||mode==='idle')return false;
   if(mode==='blocked'){if(!live()||!layout()||!canReturn())return false;return leave();}
   const recovering=mode==='return'&&selected===null;
   if((!recovering&&!available())||!same(layout(),entryRect)||!live()){cancel();return false;}
   if(mode==='ready')return false;
   const now=camera.getWorldPosition(V()),goal=worldPosition(dest.position);
   // Do not jump through a newly closed aisle, even on a lost frame or an
   // exit request. Stay at the last verified position until the way out opens.
   if(!route(now,goal))return park();
   invalidate();const duration=.46;elapsed=Math.min(duration,elapsed+(reduced()===true?dt:Math.min(.12,dt)));apply(from,dest,smooth(elapsed/duration));
   if(elapsed>=duration){if(mode==='return'){const after=layout();restore(saved);if(recovering&&after&&Math.abs(camera.aspect-after.width/after.height)>.005){camera.aspect=after.width/after.height;camera.updateProjectionMatrix();}saved=entryRect=from=dest=selected=null;mode='idle';}else mode='ready';}
   return true;
  }
  function leave(){
   if(mode!=='enter'&&mode!=='ready'&&mode!=='blocked')return false;
   if(!canReturn())return park();
   if(mode==='blocked'){const box=layout();if(!box||!live())return false;entryRect={...box};camera.aspect=box.width/box.height;camera.updateProjectionMatrix();}
   from=walkPose();dest={position:saved.position.clone(),rotation:saved.rotation.clone(),focal:Math.tan(saved.fov*Math.PI/360)/saved.zoom};
   mode='return';elapsed=0;invalidate();if(reduced()===true)advance(.48);return true;
  }
  function cancel(){if(mode==='blocked'||mode==='return'&&selected===null)return park();if(mode!=='idle'){if(!canReturn())return park();restore(saved);}mode='idle';elapsed=0;saved=entryRect=selected=from=dest=null;invalidate();return true;}
  return Object.freeze({prepare,present,target,pointer,finderPoint,retireFinderFrame,dialAt,dialGeometry,advance,leave,cancel,
   active:()=>mode!=='idle',phase:()=>mode,focusId:()=>selected?.name??null,
   readingReady:()=>mode==='ready'&&labels.includes(selected)&&!!fresh()&&faceShown(selected,authorized.rect),
   destroy(){if(closed)return true;if(!cancel())return false;closed=true;return true;}});
 }
 return Object.freeze({create});
});
