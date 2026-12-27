/* Same-scene virtual mathematical balance observation. No chemical instructions,
 * laboratory procedure, new solver, real measurement, audio, second renderer,
 * room registration, or publication. Host calls prepare before its existing
 * draw and present after that exact draw, never as a simulated observation. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceMassHallVisit=a;})(globalThis,function(){'use strict';
const F=Object.freeze,limit=12,close=(a,b,e=1e-7)=>Math.abs(a-b)<=e;
function install({T,scene,renderer,camera,canvas,viewport,controlsHost,document:d,owner,core,donor,tableTrial,scope,oldReceipt,returnFocus=()=>{},hostAuthority=null,requestReturn=null}={}){
 if(!T?.Raycaster||!scene?.isScene||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||!viewport||!controlsHost||
  !owner?.station||!core?.scaleChange||!donor?.createApparatus||!tableTrial?.install||!d?.createElement||typeof scope!=='function'||typeof oldReceipt!=='function')return null;
 const token=F({massTrial:true});let mounted=false,dead=false,activating=false,savedCamera=null,oldControlVisible=false,oldState=null,oldRows=null,gesture=null,pending=null,lease=null,screenProof=null;
 let params=F({progress:0,escape:100}),ref=null,rows=F([]),angle=90,mode='orbit',history=false,revision=0,notice='',viewRefusal='';
 const V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
 const shown=(o)=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return !!o;};
 const within=(o,root)=>{for(let n=o;n;n=n.parent)if(n===root)return true;return false;};
 const opaque=o=>o.isMesh&&[].concat(o.material??[]).every(m=>m&&m.transparent!==true&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false);
 const node=(tag,text,cls)=>{const n=d.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const panel=node('section',null,'mass-hall-visit');panel.hidden=true;panel.setAttribute('aria-label','质量守恒虚拟模型');
 const nav=node('div',null,'mass-act'),buttons={};
 for(const [id,text] of [['turnLeft','↶'],['turnRight','↷'],['pair','双秤读数'],['orbit','看全台'],['zero','同刻置零'],['absolute','绝对质量'],['record','记录终态'],['history','历史'],['return','返回']]){
   const b=node('button',text);b.type='button';b.setAttribute('data-mass-action',id);if(id==='turnLeft'||id==='turnRight')b.setAttribute('aria-label',id==='turnLeft'?'向左绕看':'向右绕看');buttons[id]=b;nav.append(b);
 }
 const settings=node('div',null,'mass-param'),fields={},outputs={};
 for(const [k,label] of [['progress','模型进度'],['escape','账外归属']]){
  const l=node('label',label),i=node('input'),o=node('output','0%');i.type='range';i.min='0';i.max='100';i.step='1';i.setAttribute('data-mass-field',k);i.setAttribute('aria-label',label+'（虚拟百分比）');l.append(i,o);settings.append(l);fields[k]=i;outputs[k]=o;
 }
 const status=node('p',null,'mass-status');status.setAttribute('role','status');const journal=node('ol',null,'mass-rows');journal.hidden=true;panel.append(nav,settings,status,journal);controlsHost.append(panel);
 function outer(){const s=scope();return s&&s.room===owner.station&&s.scene===scene&&s.renderer===renderer&&s.inRoom===true&&s.atBench===true&&s.hidden!==true&&s.focused!==false&&s.traveling!==true&&s.busy!==true&&s.moving!==true&&s.drag!==true&&s.screenDrag!==true&&s.inspection!==true;}
 const trial=tableTrial.install({T,scene,renderer,document:d,core,donor,owner,scope:()=>({explicitTrial:(mounted||activating)&&outer()?token:null,scene,renderer,oldRetired:owner.station.controls?.element?.hidden===true,noTravel:outer()===true,noPointer:outer()===true})});
 if(!trial){panel.remove();return null;}
 function snapshotCamera(){return {p:camera.position.clone(),q:camera.quaternion.clone(),up:camera.up.clone(),near:camera.near,far:camera.far,fov:camera.fov,aspect:camera.aspect,zoom:camera.zoom,filmOffset:camera.filmOffset,view:camera.view?{...camera.view}:null};}
 function restoreCamera(s){if(!s)return;camera.position.copy(s.p);camera.quaternion.copy(s.q);camera.up.copy(s.up);camera.near=s.near;camera.far=s.far;camera.fov=s.fov;camera.aspect=s.aspect;camera.zoom=s.zoom;camera.filmOffset=s.filmOffset;camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 const rect=()=>{const r=viewport.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>=32&&r.height>=32?F([r.left,r.top,r.width,r.height]):null;};
 const pose=()=>F([...camera.matrixWorld.elements,...camera.projectionMatrix.elements]);
 const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
 const sync=()=>{for(const [k,n] of Object.entries(fields)){const v=String(k==='progress'?Math.round(params.progress*100):params.escape),t=v+'%';if(n.value!==v)n.value=v;if(outputs[k].textContent!==t)outputs[k].textContent=t;}};
 // Draw witnesses expire synchronously on any accepted action. Expiry
 // must not dismantle focus or an ongoing native range gesture; the
 // scientific handlers still refuse every unobserved input/record.
 function availability(n,ready,hard=false){if(n.disabled!==hard)n.disabled=hard;const v=String(!ready);if(n.getAttribute('aria-disabled')!==v)n.setAttribute('aria-disabled',v);}

 function drawRows(){journal.replaceChildren();for(const x of rows){const li=node('li','账外 '+x.boundary+'% · 甲 '+fmt(x.retained)+' g · 乙 '+fmt(x.onScale)+' g · 总计 '+fmt(x.accounted)+' g');journal.append(li);}}
 const fmt=x=>String(Number(x.toPrecision(7)));
 function paint(){
  panel.hidden=!mounted;settings.hidden=history;sync();journal.hidden=!history;
  const rec=lease&&lease.readable&&mode==='pair'&&params.progress===1&&!history&&rows.length<limit&&!rows.some(x=>x.boundary===params.escape);
  const ok=!!lease&&!history;
  availability(buttons.record,!!rec,!mounted);availability(buttons.zero,ok&&mode==='pair'&&lease.readable,!mounted);
  availability(buttons.absolute,ok&&!!ref,!mounted);
  for(const k of ['turnLeft','turnRight'])availability(buttons[k],ok&&mode==='orbit'&&!gesture,!mounted);
  for(const k of ['pair','orbit'])availability(buttons[k],mounted&&!history&&!gesture,!mounted);
  for(const n of Object.values(fields))availability(n,ok&&!history&&!gesture,!mounted||history);
  for(const k of ['history','return'])availability(buttons[k],mounted,!mounted);
  const expanded=String(history);if(buttons.history.getAttribute('aria-expanded')!==expanded)buttons.history.setAttribute('aria-expanded',expanded);
  const msg=notice||(!mounted?'':history?'本次参观 · 原模型计算，非实测':mode==='pair'?(lease?.readable?'同帧双秤可读 · 非实测':'等待双秤同帧清晰可读'):'自由绕看 · 真实读数请切换双秤视角');
  if(status.textContent!==msg)status.textContent=msg;
 }
 function clearLease(){pending=lease=screenProof=null;}
 function revoke(){clearLease();paint();}
 const installed=()=>!dead&&scene.getObjectById(trial.table.id)===trial.table&&
  (mounted||activating?trial.carrier.parent===trial.table&&scene.getObjectById(trial.root.id)===trial.root:
   trial.carrier.parent===null&&trial.root.parent===trial.carrier&&scene.getObjectById(trial.root.id)==null);
 function healthy(){if(!installed())return false;if(!mounted)return !!outer()&&owner.holding()===false&&!!oldReceipt();return !!outer()&&(!hostAuthority||hostAuthority('active')===true)&&trial.current(token)&&owner.state()===oldState&&owner.records()===oldRows;}
 function glSurface(){
  const gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,layout=rect();
  if(!layout||!gl||gl.isContextLost?.()||gl.canvas&&gl.canvas!==canvas||!(gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0)||
    !(canvas.width>0&&canvas.height>0)||!Number.isSafeInteger(frame)||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
  return {gl,frame,layout,extent:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]};
 }
 function targetBox(){
  const box=new T.Box3(),f=trial.proof?.fittedEnvelope;if(!f)return null;trial.table.updateWorldMatrix(true,true);
  for(const x of [f[0][0],f[1][0]])for(const y of [f[0][1],f[1][1]])for(const z of [f[0][2],f[1][2]])box.expandByPoint(trial.table.localToWorld(V(x,y,z)));return box;
 }
 function frontFaces(){
  const worldFront=trial.table.localToWorld(V(0,0,1)).sub(trial.table.localToWorld(V(0,0,0))).normalize();
  const results=['retained','open'].map(k=>[-1,1].map(side=>trial.root.getObjectByName('display-'+k+'-'+side)?.children.find(o=>o.material?.map?.name==='mass-'+k)).find(o=>o&&o.getWorldDirection(V()).dot(worldFront)>.45));
  return results.every(o=>o?.isMesh)?results:null;
 }
 function faceCorners(mesh){mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;return [b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].map(y=>mesh.localToWorld(V(x,y,0))));}
 function aim(which,moveRail=false){
  viewRefusal='';const layout=rect(),box=targetBox(),old=snapshotCamera();if(!layout||!box){viewRefusal='layout';return false;}
  let points=[],target=box.getCenter(V()),offset;
  const theta=angle*Math.PI/180,rear=Math.max(0,-Math.sin(theta)),rr=.84-.55*rear,raise=1.26+.05*rear,zero=trial.table.localToWorld(V(0,0,0));
  if(which==='pair'){
   const faces=frontFaces();if(!faces)return false;
   points=faces.flatMap(faceCorners);target=points.reduce((a,b)=>a.add(b),V()).multiplyScalar(1/points.length);
   offset=trial.table.localToWorld(V(0,.32,1.00)).sub(zero);
  }else{
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(V(x,y,z));
   offset=trial.table.localToWorld(V(rr*Math.cos(theta),raise,rr*Math.sin(theta))).sub(zero);
  }
  camera.position.copy(target).add(offset);camera.up.set(0,1,0);camera.lookAt(target);camera.aspect=layout[2]/layout[3];camera.zoom=1;camera.filmOffset=0;camera.clearViewOffset();camera.updateMatrixWorld(true);
  let slope=0;const pad=which==='pair'?.90:.82;
  for(const p of points){const c=p.clone().applyMatrix4(camera.matrixWorldInverse);if(c.z>=-.02){viewRefusal='near plane';restoreCamera(old);return false;}
   slope=Math.max(slope,Math.abs(c.y)/(-c.z*pad),Math.abs(c.x)/(-c.z*camera.aspect*pad));}
  const overlay=panel.getBoundingClientRect?.();
  let visibleHeight=layout[3];
  if(which==='pair'&&overlay?.width>0&&overlay?.height>0&&overlay.top>layout[1]+70&&overlay.top<layout[1]+layout[3]){
    visibleHeight=overlay.top-layout[1];
  }
  // Actual dock space changes the lens, not the semantic source. Compose
  // the same two physical screens above the measured native dock.
  if(which==='pair'&&visibleHeight<layout[3]){
    for(const p of points){const c=p.clone().applyMatrix4(camera.matrixWorldInverse);
      slope=Math.max(slope,Math.abs(c.y)/(-c.z*pad*(visibleHeight/layout[3])));}
    camera.setViewOffset(layout[2],layout[3],0,(layout[3]-visibleHeight)/2,layout[2],layout[3]);
  }
  camera.fov=Math.max(16,2*Math.atan(slope)*180/Math.PI);camera.near=.018;camera.far=Math.max(30,old.far);
  // A tall portrait viewport can need an excessive FOV even for the
  // original unobstructed orbit. Keep its exact sight direction and find
  // the least retreat that just fits the actual envelope at the old limit.
  // Other valid orbit poses, and the separate dual-face lens, are untouched.
  if(which==='orbit'&&camera.fov>112){
   const limit=Math.tan(112*Math.PI/360),start=camera.position.clone();
   let extra=0;
   for(const p of points){const c=p.clone().applyMatrix4(camera.matrixWorldInverse);
    extra=Math.max(extra,c.z+Math.abs(c.x)/(camera.aspect*pad*limit),c.z+Math.abs(c.y)/(pad*limit));}
   if(!(extra>0)||!Number.isFinite(extra)){viewRefusal='portrait retreat';restoreCamera(old);return false;}
   const end=start.clone().addScaledVector(offset.clone().normalize(),extra+1e-6),
    door=owner.station.door;
   if(door?.classify(end)!=='inside'){viewRefusal='portrait outside original room';restoreCamera(old);return false;}
   const meshes=blockers(),distance=start.distanceTo(end);
   for(const [a,b] of [[start,end],[end,start]]){
    ray.set(a,b.clone().sub(a).normalize());ray.far=distance-1e-7;
    if(ray.intersectObjects(meshes,false).length){viewRefusal='portrait retreat obstruction';restoreCamera(old);return false;}
   }
   camera.position.copy(end);camera.updateMatrixWorld(true);slope=0;
   for(const p of points){const c=p.clone().applyMatrix4(camera.matrixWorldInverse);if(c.z>=-.02){viewRefusal='near plane';restoreCamera(old);return false;}
    slope=Math.max(slope,Math.abs(c.y)/(-c.z*pad),Math.abs(c.x)/(-c.z*camera.aspect*pad));}
   camera.fov=Math.max(16,2*Math.atan(slope)*180/Math.PI);
  }
  if(camera.fov>(which==='orbit'?112:137)){viewRefusal='lens field '+camera.fov.toFixed(2);restoreCamera(old);return false;}camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  if(which==='orbit'){
   const meshes=blockers();
   for(const key of ['retained','open']){
    const pan=trial.root.getObjectByName('pan-contact-'+key),hit=pan&&rayHits(pan.getWorldPosition(V()),meshes);
    if(!hit||!within(hit.object,trial.root)){viewRefusal='real obstruction '+key;restoreCamera(old);return false;}
   }
   if(moveRail){
    const a=old.p,b=camera.position.clone(),dist=a.distanceTo(b);
    if(dist>1e-5)for(const [p,q] of [[a,b],[b,a]]){
      ray.set(p,q.clone().sub(p).normalize());ray.far=dist-1e-6;
      if(ray.intersectObjects(meshes,false).length){viewRefusal='physical track obstruction';restoreCamera(old);return false;}
    }
   }
  }
  return true;
 }
 const callbacks=new Map();
 function attachFaces(){
  trial.root.traverse(o=>{if(!o.isMesh||!/^mass-(retained|open)$/.test(o.material?.map?.name??''))return;
   const old=o.onAfterRender;const hook=function(display,world,eye,geometry,material,group){
    old?.call(this,display,world,eye,geometry,material,group);
    if(pending&&display===renderer&&world===scene&&eye===camera&&this===o&&shown(o)&&scene.getObjectById(o.id)===o&&material===o.material)pending.seen.add(o);
   };callbacks.set(o,{old,hook});o.onAfterRender=hook;
  });
  return callbacks.size===4;
 }
 function detachFaces(){for(const [o,{old,hook}]of callbacks)if(o.onAfterRender===hook)o.onAfterRender=old;callbacks.clear();}
 function releaseGesture(){if(gesture){const k=gesture;gesture=null;trial.key(token,null);if(k.id!=null)try{viewport.releasePointerCapture(k.id)}catch(_){};}}
 function activate(){
  if(mounted||dead||!glSurface()||renderer.localClippingEnabled!==true)return false;
  // A managed visit activates only under its genuine opening lease. The
  // source receipt was consumed by the host; never substitute an old receipt.
  if(hostAuthority?!(installed()&&outer()&&owner.holding()===false&&hostAuthority('opening')===true):!healthy())return false;
  const controls=owner.station.controls;if(!controls?.element||controls.element.hidden)return false;
  oldControlVisible=true;oldState=owner.state();oldRows=owner.records();savedCamera=snapshotCamera();activating=true;owner.cancelPointer?.();owner.revoke?.();controls.setVisible(false);
  angle=90;mode='orbit';const info=trial.begin(token);mounted=!!info&&!info.rejected;activating=false;
  if(!mounted||!trial.update(token,params.progress,params.escape)||(ref&&!trial.reference(token,ref))||!attachFaces()||!aim('orbit')){
   deactivate();return false;}
  mode='orbit';angle=90;history=false;notice='';revision++;revoke();return true;
 }
 function deactivate(){
  if(!mounted&&!activating&&!savedCamera)return false;
  releaseGesture();detachFaces();trial.close();mounted=false;activating=false;clearLease();history=false;
  restoreCamera(savedCamera);savedCamera=null;if(oldControlVisible){owner.station.controls?.setVisible(true);oldControlVisible=false;}
  const intact=owner.state()===oldState&&owner.records()===oldRows;oldState=oldRows=null;returnFocus();paint();return intact;
 }
 function blockers(){const a=[];scene.traverseVisible(o=>{if(opaque(o))a.push(o);});return a;}
 function rayHits(target,objects){
  const q=target.clone().project(camera);if(![q.x,q.y,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.y))>=.98||q.z<=-1||q.z>=1)return null;
  ray.setFromCamera(new T.Vector2(q.x,q.y),camera);ray.far=ray.ray.origin.distanceTo(target)+.008;return ray.intersectObjects(objects,false)[0]??null;
 }
 function checkScreens(layout,source){
  if(mode!=='pair')return null;const faces=frontFaces();if(!faces)return null;const objects=blockers(),samples=[];
  for(const face of faces){
   if(!shown(face)||!within(face,trial.root)||callbacks.get(face)?.hook!==face.onAfterRender)return null;
   const center=face.getWorldPosition(V()),normal=face.getWorldDirection(V());if(normal.dot(camera.position.clone().sub(center))<=0)return null;
   const points=faceCorners(face),coords=points.map(p=>p.clone().project(camera));if(coords.some(p=>Math.max(Math.abs(p.x),Math.abs(p.y))>=.98||p.z<=-1||p.z>=1))return null;
   const width=(Math.max(...coords.map(p=>p.x))-Math.min(...coords.map(p=>p.x)))*layout[2]/2,height=(Math.max(...coords.map(p=>p.y))-Math.min(...coords.map(p=>p.y)))*layout[3]/2;
   if(width<44||height<16)return null;
   const overlay=panel.getBoundingClientRect?.();
   for(const p of [center,...points.map(p=>p.clone().lerp(center,.18))]){
    const v=p.clone().project(camera),x=layout[0]+(v.x+1)*layout[2]/2,y=layout[1]+(1-v.y)*layout[3]/2;
    if(overlay?.width>0&&overlay?.height>0&&x>=overlay.left&&x<=overlay.right&&y>=overlay.top&&y<=overlay.bottom)return null;
    if(rayHits(p,objects)?.object!==face)return null;
   }
   const map=face.material.map,g=trial.root.getObjectByName('scale-'+(map?.name==='mass-retained'?'retained':'open')),key=map?.name==='mass-retained'?'retained':'open',q=trial.snapshot(token);
   if(!q||!g||g.userData.reading!==q[key].onScale||!map?.image)return null;
   samples.push(F({face,m:face.matrixWorld.clone(),geo:face.geometry,material:face.material,map,image:map.image,version:map.version,width,height}));
  }
  return F(samples);
 }
 function prepare(display=renderer,world=scene){
  clearLease();if(!mounted)return null;if(!healthy()){deactivate();return null;}
  const s=glSurface(),data=trial.prepare(token,camera);if(!s||display!==renderer||world!==scene||!data){paint();return null;}
  const screens=checkScreens(s.layout,data);
  pending={key:F({kind:'mass-preparation',sequence:s.frame}),data,q:data.model,ref:data.reference,revision,pose:pose(),s,screens,mode,seen:new Set(),display,world};
  return pending.key;
 }
 function present(ticket,display=renderer,world=scene){
  const s=glSurface(),p=pending;pending=null;if(!mounted||!healthy()){if(mounted)deactivate();return false;}
  const d=trial.prepare(token,camera);
  if(!ticket||!p||ticket!==p.key||!s||!d||display!==renderer||world!==scene||s.gl!==p.s.gl||s.frame!==p.s.frame+1||
     !same(s.layout,p.s.layout)||!same(s.extent,p.s.extent)||!same(pose(),p.pose)||d.model!==p.q||d.reference!==p.ref||
     p.revision!==revision||p.mode!==mode||p.seen.size===0||!(renderer.info?.render?.triangles>0)){lease=null;paint();return false;}
  const now=checkScreens(s.layout,d),readable=!!now&&!!p.screens&&now.every((x,i)=>p.seen.has(x.face)&&x.face===p.screens[i].face&&x.geo===p.screens[i].geo&&x.material===p.screens[i].material&&x.map===p.screens[i].map&&x.image===p.screens[i].image&&x.version===p.screens[i].version&&x.m.equals(p.screens[i].m));
  lease=F({q:d.model,ref:d.reference,revision,pose:p.pose,layout:s.layout,extent:s.extent,gl:s.gl,seq:s.frame,mode,readable,screens:readable?now:null});screenProof=lease;paint();return true;
 }
 function actual(requireRead=false){
  const l=lease,s=glSurface();if(!mounted||!healthy()||!l||!s||s.gl!==l.gl||s.frame!==l.seq||!same(s.layout,l.layout)||!same(s.extent,l.extent)||!same(pose(),l.pose)||l.revision!==revision||trial.snapshot(token)!==l.q||trial.currentReference(token)!==l.ref)return null;
  if(requireRead){
   const screens=checkScreens(s.layout,l);if(!l.readable||!screens||!screens.every((x,i)=>x.face===l.screens[i].face&&x.geo===l.screens[i].geo&&x.material===l.screens[i].material&&x.map===l.screens[i].map&&x.image===l.screens[i].image&&x.version===l.screens[i].version&&x.m.equals(l.screens[i].m)))return null;
  }return l;
 }
 function change(k,v){
  if(!['progress','escape'].includes(k)||!actual()||history||gesture)return false;
  const n=Number(v);if(!Number.isInteger(n)||n<0||n>100)return false;
  const next=F({...params,[k]:k==='progress'?n/100:n});if(!trial.update(token,next.progress,next.escape))return false;
  params=next;ref=trial.currentReference(token);revision++;notice='';revoke();return true;
 }
 function chooseView(v){
  if(!mounted||!healthy()||history||gesture)return false;const old=mode;if(!aim(v))return false;mode=v;revision++;notice='';revoke();return true;
 }
 function turn(delta){
  if(!actual()||history||mode!=='orbit'||gesture)return false;const old=angle;angle=(angle+delta+360)%360;
  if(!aim(mode,true)){angle=old;return false;}revision++;notice='';revoke();return true;
 }
 function zero(fromKey=false){
  const a=actual(!fromKey);if(!a||history||gesture)return false;const q=a.q;if(!trial.reference(token,q))return false;ref=q;revision++;notice='同刻双秤参考已设 · 非实测';revoke();return true;
 }
 function absolute(){
  if(!actual()||!ref||!trial.reference(token,null))return false;ref=null;revision++;notice='绝对模型读数';revoke();return true;
 }
 function save(){
  const a=actual(true);if(!a||history||gesture||params.progress!==1||rows.length>=limit||rows.some(x=>x.boundary===params.escape))return false;
  const q=a.q,row=F({kind:'virtual-mass-accounting',sequence:rows.length+1,progress:q.progress,boundary:params.escape,before:q.before,retained:q.retained.onScale,onScale:q.open.onScale,offBoundary:q.open.escaped,accounted:q.open.accounted,reference:a.ref?core.scaleChange(a.ref,q):null,source:q,frame:a.seq,measurement:false});
  rows=F([...rows,row]);drawRows();notice='原模型记录 '+rows.length+'/'+limit+' · 非实测';paint();return true;
 }
 function hitKey(e){
  const a=actual(),layout=rect();if(!a||!layout||!Number.isFinite(e?.clientX)||!Number.isFinite(e?.clientY))return null;
  ray.setFromCamera(new T.Vector2((e.clientX-layout[0])/layout[2]*2-1,1-(e.clientY-layout[1])/layout[3]*2),camera);ray.far=Infinity;
  let hit=ray.intersectObjects(blockers(),false)[0]?.object;for(let n=hit;n&&within(n,trial.root);n=n.parent)if(n.userData?.linkedZeroKey)return n.userData.linkedZeroKey;return null;
 }
 // A physical zero key owns a short, uninterrupted primary press. Check
 // every actual coalesced point, not just the outer event that can return
 // to the key after a drag. The independent orbit gesture is unchanged.
 function keyPacket(g,e,phase){
  const plain=p=>p&&p.pointerId===g.id&&p.pointerType===g.pointerType&&p.isPrimary===true&&
   !p.altKey&&!p.ctrlKey&&!p.metaKey&&!p.shiftKey&&
   [p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)&&Math.hypot(p.clientX-g.x,p.clientY-g.y)<=9;
  const held=p=>plain(p)&&(p.button===-1||p.button===0)&&p.buttons===1;
  if(!Number.isFinite(g.id)||!['mouse','pen','touch'].includes(g.pointerType)||!Number.isFinite(g.lastTime)||
    !plain(e)||e.timeStamp<g.lastTime||
    (phase==='down'?(e.button!==0||e.buttons!==1):phase==='up'?(e.button!==0||e.buttons!==0):!held(e)))return false;
  let packet;try{packet=e.getCoalescedEvents?.()??[];}catch(_){return false;}
  if(!Array.isArray(packet))return false;
  let last=g.lastTime;
  for(const p of packet){if(!held(p)||p.timeStamp<last||p.timeStamp>e.timeStamp)return false;last=p.timeStamp;}
  return true;
 }
 function pointerDown(e){
  if(gesture?.kind==='key'){if(!Number.isFinite(e.timeStamp)||e.timeStamp>=gesture.lastTime){releaseGesture();revoke();}return false;}
  if(!actual()||history||gesture||e.button!==0||e.isPrimary===false)return false;const k=hitKey(e);if(!k&&mode!=='orbit')return false;
  const g={id:e.pointerId,kind:k?'key':'orbit',key:k,x:e.clientX,y:e.clientY,angle,pointerType:e.pointerType,lastTime:e.timeStamp};
  if(k&&!keyPacket(g,e,'down'))return false;gesture=g;
  try{viewport.setPointerCapture(e.pointerId);if(viewport.hasPointerCapture?.(e.pointerId)!==true)throw Error('pointer capture not held');}
  catch(_){releaseGesture();return false;}
  if(k)trial.key(token,k);return true;}
 function pointerMove(e){if(!gesture||e.pointerId!==gesture.id)return false;
  if(gesture.kind==='orbit'){
   const old=angle,desired=(gesture.angle+(e.clientX-gesture.x)*.33+36000)%360;
   const step=((desired-angle+540)%360)-180;angle=(old+Math.max(-15,Math.min(15,step))+360)%360;
   if(!aim(mode,true))angle=old;revision++;revoke();
  }else if(!viewport.hasPointerCapture?.(gesture.id)||!keyPacket(gesture,e,'move')){releaseGesture();revoke();}
  else gesture.lastTime=e.timeStamp;return true;}
 function pointerEnd(e){if(!gesture||e.pointerId!==gesture.id)return false;
  const g=gesture;
  if(g.kind==='key'&&(Number.isFinite(e.timeStamp)&&e.timeStamp<g.lastTime||e.type==='lostpointercapture'&&viewport.hasPointerCapture?.(g.id)))return false;
  const commit=g.kind==='key'&&e.type==='pointerup'&&viewport.hasPointerCapture?.(g.id)===true&&keyPacket(g,e,'up')&&hitKey(e)===g.key;releaseGesture();if(commit)return zero(true);revoke();return true;}
 for(const [k,input]of Object.entries(fields))input.addEventListener('input',()=>{if(!change(k,input.value))sync();});
 const actions={turnLeft:()=>turn(-15),turnRight:()=>turn(15),pair:()=>chooseView('pair'),orbit:()=>chooseView('orbit'),zero:()=>zero(false),absolute,record:save,history:()=>{if(!mounted)return;history=!history;notice='';revoke();},return:()=>requestReturn?requestReturn('return'):deactivate()};
 for(const [k,b]of Object.entries(buttons))b.addEventListener('click',()=>{if(!b.disabled&&b.getAttribute('aria-disabled')!=='true')actions[k]();});
 function destroy(){if(dead)return false;if(mounted||savedCamera)deactivate();trial.dispose();panel.remove();dead=true;return true;}
 sync();paint();
 return F({activate,deactivate,prepare,present,revoke,healthy,actual,change,chooseView,turn,zero:()=>zero(false),absolute,save,pointerDown,pointerMove,pointerEnd,destroy,element:panel,trial,get active(){return mounted},get mode(){return mode},get viewRefusal(){return viewRefusal},get rows(){return rows},get settings(){return params}});
}
return F({install});
});
