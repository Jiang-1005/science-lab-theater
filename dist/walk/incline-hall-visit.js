/* A local walk/visit of the actual original wood incline. This phase only
 * enters and inspects the original source with the same physical hall camera,
 * exact solver inputs, committed virtual timeline and actual stable model comparison. */
(function(g,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallVisit=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>!!o&&(()=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;})();
const same=(a,b)=>a?.length===b?.length&&a?.every((v,i)=>v===b[i]);
function install({T,scene,mount,prism,lens,circuit,buoy,pendulum,cart,renderer,canvas,root,controlsHost,radius=.38,core,nearFactory,parametersFactory,clockFactory,motionControlsFactory,recordsFactory,scope,requestRoute,returnFocus}={}){
 const d=root?.ownerDocument,hall=mount?.table?.root?.parent,peers=[prism,lens,circuit?.station,buoy?.station,pendulum?.station,cart?.station];let q=mount?.initialSolution;
 if(!T?.Raycaster||!d||!controlsHost||!root.parentElement||!mount?.healthy()||!hall||!within(hall,scene)||!q?.ok||renderer?.domElement!==canvas||
    !core?.commit||!nearFactory?.create||!parametersFactory?.create||!clockFactory?.create||!motionControlsFactory?.create||!recordsFactory?.create||!recordsFactory?.eligible||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function'||peers.some(r=>!r||r.door!==prism.door))return null;
 const clock=clockFactory.create(q);if(!clock)return null;
 const model=mount.model,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),world=()=>mount.anchor.getWorldPosition(V());
 const stage=F({root:mount.table.root,anchor:mount.anchor,getWorldAnchor:world});
 const station={name:prism.name,stationId:'physics-incline',labName:'斜面木箱',stage,anchor:mount.anchor,stationObject:mount.table.root,
   get door(){return prism.door;},view:mount.seat,approach:[],benchReach:p=>point(p)&&dist(p,mount.seat)<.43,narrowFov:76,transactionalTransfer:true,
   get pitch(){const p=world();return Math.atan2(p.y-1.65,dist(p,mount.seat));}};
 const refs=new Map([station,...peers].map(r=>[r,{root:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}]));
 const names=['inclined-board-solid','box-body','release-handbar'];const watched=names.map(n=>model.roots.map(r=>r.getObjectByName(n)).find(Boolean));
 const caps=['release-thumb-cap','release-thumb-mark'].map(n=>model.arm.getObjectByName(n));
 if([...watched,...caps].some(o=>!o?.isMesh||!within(o,mount.carrier))||caps.some(o=>!model.releasePick.has(o)))return null;
 let dead=false,active=false,parked=false,home=null,ticket=null,receipt=null,viewFrame=null,image=false,pending=null,staged=null,press=null;
 const remembered=new Map(),ray=new T.Raycaster();
 const target=o=>{
   const g=o.geometry,a=g.attributes.position,i=g.index,N=i?.count??a.count,samples=[];
   for(let j=0;j<N;j+=3){const v=[0,1,2].map(k=>V().fromBufferAttribute(a,i?i.getX(j+k):j+k));samples.push(v[0].add(v[1]).add(v[2]).multiplyScalar(1/3));}
   return {o,samples};};const targets=watched.map(target),capTargets=caps.map(target).map(({o,samples})=>({o,samples:samples.length>32?Array.from({length:32},(_,i)=>samples[Math.floor(i*(samples.length-1)/31)]):samples}));
 const hooks=[...watched,...caps].map(o=>{const old=o.onAfterRender,hook=function(draw,origin,cam,...args){old?.call(this,draw,origin,cam,...args);
   if(ticket&&draw===renderer&&origin===scene&&cam===ticket.camera&&shown(o)&&within(o,mount.carrier))ticket.drawn.add(o);};o.onAfterRender=hook;return {o,old,hook};});
 const el=(tag,id,txt)=>{const n=d.createElement(tag);if(id)n.id=id;if(txt!=null)n.textContent=txt;return n;};
 const btn=(id,label,action)=>{const n=el('button',id,label);n.type='button';n.addEventListener('click',()=>{if(!n.hidden&&!n.disabled)action();});return n;};
 const panel=el('section','incline-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','斜面木箱原模型');
 const head=el('div',null);head.className='incline-hall-row';const title=el('strong',null,'斜面木箱');const back=btn('incline-hall-return','返回上一个实验台',()=>go(home));head.append(title,back);
 const status=el('small','incline-hall-status','等待实际画面');status.setAttribute('role','status');
 const toggle=btn('incline-hall-near','自由观察',()=>near.active?leaveNear():enterNear());head.insertBefore?.(toggle,back);if(!head.contains(toggle))head.append(toggle);
 const views=el('div','incline-hall-views');views.hidden=true;
 const buttons={};for(const [k,label,f] of [['all','全台',()=>orient({focus:null,zoom:1})],['front','正',()=>{cancelPress();rollback();paramCancel();revoke();const ok=near.front();returnFocus();return ok;}],['top','顶',()=>orient({pitch:90})],['bottom','底',()=>orient({pitch:-90})],['minus','−',()=>orient({zoom:near.look.zoom-.15})],['plus','+',()=>orient({zoom:near.look.zoom+.15})]]){buttons[k]=btn('incline-hall-'+k,label,f);views.append(buttons[k]);}
 const near=nearFactory.create({T,mount,region:root,camera:scope().camera,scene,document:d});if(!near)return null;
 panel.append(head,views);
 const motionUI=motionControlsFactory.create({d,parent:panel,sample:()=>clock.sample,command:(kind,value)=>command(kind,value),can:kind=>can(kind)});if(!motionUI){near.end();return null;}
 const recordUI=recordsFactory.create({d,parent:panel,canRecord:()=>!!recordCurrent(),witness:()=>recordWitness(),canOpen:()=>canCompare(),onChange:()=>{revoke();sync();},returnFocus});if(!recordUI){near.end();return null;}
 const params=parametersFactory.create({d,core,parent:panel,getQ:()=>q,canEdit:()=>authority(),request:next=>request(next)});if(!params){near.end();return null;}panel.append(status);controlsHost.append(panel);
 const entry=btn('physics-incline-entry','斜面实验台',()=>go(station));entry.hidden=true;entry.disabled=true;root.parentElement.append(entry);
 function mounted(r){const f=refs.get(r);return !dead&&!!f&&within(hall,scene)&&r.stage?.root===f.root&&r.anchor===f.anchor&&f.root.parent===f.parent&&f.anchor.parent===f.anchorParent&&shown(f.root)&&shown(f.anchor)&&within(f.root,hall)&&within(f.anchor,hall);}
 function connected(a,b){return a===station&&peers.includes(b)||b===station&&peers.includes(a);}
 function healthy(a=null,b=null){const ok=!dead&&mount.healthy()&&mounted(station)&&watched.every(o=>shown(o)&&within(o,mount.carrier)&&scene.getObjectById(o.id)===o)&&peers.every(r=>mounted(r)&&r.door===station.door);return ok&&(!a&&!b||connected(a,b)&&mounted(a)&&mounted(b)&&a.door===b.door);}
 function free(p,hull){return point(p)&&hull?.classify(p)==='inside'&&!hull.rects.some(a=>p.x>a.minX-radius-.04+1e-8&&p.x<a.maxX+radius+.04-1e-8&&p.z>a.minZ-radius-.04+1e-8&&p.z<a.maxZ+radius+.04-1e-8);}
 function context(){const gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
     ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;return {gl,seq};}
 function scopeOK(s,allowMenu=false){return healthy()&&!parked&&!!context()&&s?.inRoom&&!s.hidden&&(!s.busy||allowMenu===true&&s.menu===true)&&!s.traveling&&!s.inspection&&!s.optical&&!s.drag&&!s.screenDrag&&!s.moving&&s.focused!==false&&s.renderer===renderer&&s.scene===scene&&mounted(s.room);}
 // Menu exception authorizes only a local collision-checked walk/return; never a source receipt.
 function canRoute(menu=false){const s=scope();if(menu===true&&(pending||staged||recordUI.open||params.draft||params.requested))return false;return !near.active&&!image&&!press&&scopeOK(s,menu)&&free(s.position,s.room.door);}
 function validSeat(){const s=scope();return active&&!panel.hidden&&scopeOK(s)&&s.room===station&&s.atBench&&station.benchReach(s.position);}
 function stateMatches(f=clock.sample){const z=f.solution,held=f.stage==='ready',push=held?0:.019;return model.board.rotation.z===z.rad&&model.crate.position.x===model.reach-f.travel*model.dTravel&&model.arm.rotation.y===(held?0:Math.PI/2)&&caps[0].position.y===.329-push&&caps[1].position.y===.3606-push&&watched.every(o=>shown(o)&&within(o,mount.carrier));}
 function rectangle(n){const r=n?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?{left:r.left,top:r.top,right:r.left+r.width,bottom:r.top+r.height,width:r.width,height:r.height}:null;}
 function area(){if(!validSeat()||root.hidden||canvas.hidden||panel.hidden||root.isConnected===false||canvas.isConnected===false||panel.isConnected===false)return null;
   const s=scope(),c=context(),r=rectangle(root),cr=rectangle(canvas),p=rectangle(panel),bar=rectangle(root.parentElement.querySelector('.topbar'));
   if(!c||!s.camera?.isCamera||!r||!cr||!p||!bar||r.left!==cr.left||r.top!==cr.top||r.width!==cr.width||r.height!==cr.height||r.width<280||r.height<260)return null;
   const win=d.defaultView,vv=win?.visualViewport;
   if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const cs=win?.getComputedStyle?.(n);if(cs&&(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0))return null;}
   const px=c.gl.drawingBufferWidth/r.width,py=c.gl.drawingBufferHeight/r.height;if(![px,py].every(Number.isFinite)||Math.min(px,py)<.5||Math.abs(px/py-1)>.035)return null;
   return {...c,r,p,bar,camera:s.camera,key:[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,canvas.width,canvas.height,c.gl.drawingBufferWidth,c.gl.drawingBufferHeight].join('|')};}
 const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&shown(o)&&!o.userData.decoration&&m?.visible!==false&&!m?.transparent&&m?.depthWrite!==false&&m?.colorWrite!==false;};
 function hitPoint(o,lp,cam,s,meshes){const w=o.localToWorld(lp.clone()),p=w.clone().project(cam);if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)return null;
   const x=s.r.left+(1+p.x)*s.r.width/2,y=s.r.top+(1-p.y)*s.r.height/2;
   if([s.p,s.bar].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return null;
   if(typeof d.elementFromPoint==='function'){const el=d.elementFromPoint(x,y);if(el!==root&&el!==canvas)return null;}
   ray.setFromCamera({x:p.x,y:p.y},cam);ray.near=cam.near;ray.far=Math.min(cam.far,w.clone().sub(ray.ray.origin).dot(ray.ray.direction)+.04);
   const h=ray.intersectObjects(meshes,false).find(solid);return h?.object===o?F({name:o.name,point:F(h.point.toArray()),local:lp,screen:F([x,y])}):null;}
 const actualMeshes=()=>{const a=[];scene.traverseVisible(o=>{if(o.isMesh&&!o.userData.decoration)a.push(o);});return a;};
 function visibility(cam,s,previous=null){const meshes=actualMeshes(),results=[];
   for(let i=0;i<targets.length;i++){const {o,samples}=targets[i];let p=null;
     if(previous){const old=previous.find(x=>x.name===o.name);if(old)p=hitPoint(o,old.local,cam,s,meshes);}
     else {const cached=remembered.get(o);if(cached)p=hitPoint(o,cached,cam,s,meshes);if(!p)for(const lp of samples){p=hitPoint(o,lp,cam,s,meshes);if(p)break;}}
     if(!p){continue;}remembered.set(o,p.local);results.push(p);
   }return !near.active&&!physicalSource(results)?null:F(results);}
 function capEvidence(cam,s,prior=null){const meshes=actualMeshes(),out=[];
   for(const {o,samples} of capTargets){let x=null;if(prior){const v=prior.find(v=>v.name===o.name);if(v)x=hitPoint(o,v.local,cam,s,meshes);}
     else{const cached=remembered.get(o);if(cached)x=hitPoint(o,cached,cam,s,meshes);if(!x)for(const lp of samples){x=hitPoint(o,lp,cam,s,meshes);if(x)break;}}
     if(x){remembered.set(o,x.local);out.push(x);}}
   return F(out);}
 function matches(r,a=area()){return !!r&&!!a&&a.gl===r.gl&&a.seq===r.seq&&a.key===r.key&&a.camera===r.camera&&same(pose(a.camera),r.pose)&&r.version===(near.active?near.version:null);}
 function current(){if(!receipt)return false;const ok=matches(receipt)&&receipt.solution===q&&receipt.sample===clock.sample&&stateMatches()&&!pending;if(!ok){receipt=null;clock.park();}return ok;}
 function viewCurrent(){if(!viewFrame)return false;const a=area(),ok=matches(viewFrame,a)&&viewFrame.solution===q&&viewFrame.sample===clock.sample&&stateMatches()&&!pending;if(!ok){viewFrame=null;clock.park();}return ok;}
 function physicalSource(points){return names.slice(0,2).every(name=>points?.some(x=>x.name===name));}
 function authority(){return near.active&&!recordUI.open&&current()&&physicalSource(receipt.source)&&!pending;}
 function canCompare(){return near.active&&validSeat()&&!pending&&!press&&clock.sample.stage!=='run';}
 function recordCurrent(){const f=clock.sample;if(!authority()||recordUI.open||pending||press||params.draft||!recordsFactory.eligible(f)||receipt.source.length!==names.length||receipt.sample!==f||!motionUI.current(f)||!params.current(f))return null;return receipt;}
 function recordWitness(){const x=recordCurrent(),s=area();if(!x||!s)return null;
   const invalidate=()=>{revoke();sync();return null;};
   // Just before a deliberate record, test the same actual submitted
   // source rays against current real mesh/world and UI state again.
   // A changed opaque object, layout or source identity cannot reuse an
   // earlier good frame's geometry claim or shown numbers.
   scene.updateMatrixWorld(true);s.camera.updateMatrixWorld(true);if(!current()||receipt!==x)return invalidate();
   const meshes=actualMeshes();for(const v of x.source){const o=watched.find(z=>z.name===v.name);if(!o)return invalidate();
     const lp=o.worldToLocal(V(...v.point)),h=hitPoint(o,lp,s.camera,s,meshes);
     if(!h||h.point.some((n,i)=>Math.abs(n-v.point[i])>1e-8)||h.screen.some((n,i)=>Math.abs(n-v.screen[i])>1e-6))return invalidate();}
   return recordCurrent()===x?x:invalidate();}
 function rollback(){if(staged||pending){const f=clock.sample;model.sync(f.solution,f.travel,f.stage);}staged=null;pending=null;clock.park();}
 function queue(next,kind){if(!next||pending)return false;pending={q:next.solution,frame:next,kind,lease:receipt};revoke();return true;}
 function request(next){if(!authority()||!next?.ok)return false;return queue(clock.action('params',next),'params');}
 function latchSeen(){return authority()&&(receipt.source.some(v=>v.name===names[2])||receipt.caps?.length>0);}
 function can(kind){const f=clock.sample;if(!near.active||!validSeat()||press||recordUI.open)return false;
   if(pending){const l=pending.lease;return kind==='seek'&&pending.kind==='seek'&&!staged&&l?.sample===f&&matches(l)&&stateMatches(f);}
   if(kind==='toggle'&&f.stage==='run')return true; // stop even when view is occluded
   if(!authority()||params.draft)return false;
   if(kind==='toggle')return f.stage!=='ready'||latchSeen();
   if(kind==='seek')return f.stage!=='ready'&&f.solution.slides;
   return kind==='speed'||kind==='reset';}
 function command(kind,value){if(!can(kind))return false;
   if(kind==='seek'&&pending?.kind==='seek'){const next=clock.action('seek',value);if(!next)return false;pending={...pending,frame:next};return true;}
   if(kind==='toggle'&&clock.sample.stage==='run'){
     if(!clock.halt())return false;revoke();sync();return true; // same exact already committed physical pose
   }
   return queue(clock.action(kind,value),kind);}
 function capHit(h){return !!h&&caps.includes(h.object)&&receipt?.caps?.some(x=>x.name===h.object.name);}
 function liftHit(h){return ['ready','rest'].includes(clock.sample.stage)&&authority()&&!params.draft&&h?.object.parent===model.board&&model.board.worldToLocal(h.point.clone()).x>=5.90;}
 function enterNear(focus=null){if(!validSeat()||!current()||near.active||!near.begin(focus))return false;revoke();image=true;root.classList.add('incline-hall-near');returnFocus();sync();return true;}
 function leaveNear(focus=true){if(!near.active)return false;recordUI.close(false);cancelPress();rollback();paramCancel();near.end();root.classList.remove('incline-hall-near');revoke();if(focus)returnFocus();sync();return true;}
 function paramCancel(){params.cancel();}
 function orient(p){if(!near.active||!validSeat())return false;cancelPress();rollback();paramCancel();revoke();const ok=near.view(p);returnFocus();sync();return ok;}
 function screen(e,a=area()){if(!e||!a||![e.clientX,e.clientY].every(Number.isFinite))return false;const x=e.clientX,y=e.clientY;
   if(x<a.r.left||x>=a.r.right||y<a.r.top||y>=a.r.bottom||[a.p,a.bar].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return false;
   const el=d.elementFromPoint?.(x,y);return !el||el===root||el===canvas;}
 function pointerRay(e,a=area()){if(!screen(e,a))return null;ray.setFromCamera({x:2*(e.clientX-a.r.left)/a.r.width-1,y:1-2*(e.clientY-a.r.top)/a.r.height},a.camera);ray.near=a.camera.near;ray.far=a.camera.far;return ray;}
 function hit(e,a=area()){const rr=pointerRay(e,a);return rr?.intersectObjects(actualMeshes(),false).find(solid)??null;}
 function part(h){if(!h||!within(h.object,mount.carrier))return null;return within(h.object,model.crate)?model.crate:within(h.object,model.arm)?model.arm:within(h.object,model.board)?model.board:null;}
 function localRay(){return ray.ray.clone().applyMatrix4(mount.carrier.matrixWorld.clone().invert());}
 function cancelPress(){const p=press;if(!p)return false;press=null;if(p.kind==='lift')near.release();if(root.hasPointerCapture?.(p.id))try{root.releasePointerCapture(p.id);}catch(_){}root.style.cursor='';return true;}
 function pointerDown(e){if(press&&press.id!==e.pointerId){cancelPress();rollback();paramCancel();revoke();e.preventDefault();return true;}
   if(!near.active||!validSeat()||!viewCurrent()||press||!e.isPrimary||e.button!==0||e.buttons!==1||e.ctrlKey||e.altKey||e.metaKey||!Number.isFinite(e.timeStamp))return false;
   const a=area();if(!screen(e,a))return false;const h=hit(e,a),pick=part(h),ph=pose(a.camera);let lift=null;
   const latch=clock.sample.stage==='ready'&&can('toggle')&&capHit(h);
   if(!latch&&liftHit(h)){
     const lr=localRay(),v=mount.carrier.worldToLocal(h.point.clone()),hinge=model.board.position;
     if(Math.abs(lr.direction.z)>=.30&&near.hold(a))lift={plane:new T.Plane(new T.Vector3(0,0,1),-v.z),anchor:Math.atan2(v.y-hinge.y,v.x-hinge.x)/Math.PI*180,start:q.params.angle,exact:q.paramsExact.angle};
   }
   try{root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture?.(e.pointerId)){if(lift)near.release();return false;}}catch(_){if(lift)near.release();return false;}
   press={kind:latch?'latch':lift?'lift':'orbit',lift,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:e.timeStamp,key:a.key,pose:ph,part:pick,cap:latch?h.object:null,sample:clock.sample,moved:false};
   clock.park();root.style.cursor=latch?'pointer':lift?'grabbing':'move';returnFocus();e.preventDefault();return true;}
 function validPress(e,p,up=false){const a=area();return !!a&&a.key===p.key&&validSeat()&&near.active&&e.isPrimary&&e.pointerType===p.type&&(!up||e.button===0)&&e.buttons===(up?0:1)&&root.hasPointerCapture?.(p.id)&&Number.isFinite(e.timeStamp)&&e.timeStamp>=p.time&&screen(e,a)&&
   ((p.kind!=='lift'&&p.kind!=='latch')||same(pose(a.camera),p.pose));}
 function liftMove(e,p){if(!authority()||params.draft||pending||!pointerRay(e))return false;const v=localRay().intersectPlane(p.lift.plane,V()),h=model.board.position;if(!v||Math.hypot(v.x-h.x,v.y-h.y)<.2)return false;
   const raw=p.lift.start+Math.atan2(v.y-h.y,v.x-h.x)/Math.PI*180-p.lift.anchor,ang=Math.abs(raw-p.lift.start)<1e-6?p.lift.exact:String(Math.round(10*Math.max(0,Math.min(50,raw)))/10);
   if(ang===q.paramsExact.angle)return true;const next=core.commit(q,{angle:ang});return next.ok&&request(next.solution);}
 function pointerMove(e){const p=press;if(!p||e.pointerId!==p.id){if(!p&&near.active&&viewCurrent()&&e.pointerType!=='touch'&&e.buttons===0){const h=hit(e);root.style.cursor=clock.sample.stage==='ready'&&can('toggle')&&capHit(h)?'pointer':liftHit(h)&&Math.abs(localRay().direction.z)>=.30?'ns-resize':'move';}return false;}if(!validPress(e,p)){cancelPress();rollback();paramCancel();revoke();e.preventDefault();return true;}
   p.time=e.timeStamp;const drift=Math.hypot(e.clientX-p.x,e.clientY-p.y);
   if(p.kind==='latch'){if(drift>6||!current()||clock.sample!==p.sample||hit(e)?.object!==p.cap){cancelPress();rollback();revoke();}e.preventDefault();return true;}
   if(!p.moved&&drift>(p.kind==='lift'?1.4:6))p.moved=true;
   if(p.moved&&p.kind==='lift')liftMove(e,p);else if(p.moved){const x=e.clientX-p.lastX,y=e.clientY-p.lastY;near.view({yaw:near.look.yaw-x*.55,pitch:near.look.pitch+y*.55});revoke();}
   p.lastX=e.clientX;p.lastY=e.clientY;e.preventDefault();return true;}
 function pointerEnd(e,type){const p=press;if(!p||e.pointerId!==p.id)return false;const ok=type==='pointerup'&&validPress(e,p,true),drift=Math.hypot(e.clientX-p.x,e.clientY-p.y);
   if(p.kind==='latch'){const fire=ok&&drift<=6&&current()&&clock.sample===p.sample&&capHit(hit(e))&&hit(e)?.object===p.cap;
     cancelPress();if(fire)command('toggle');else{rollback();revoke();}e.preventDefault();return true;}
   if(ok&&p.kind==='lift'&&drift>1.4&&!pending)liftMove(e,p);
   const focus=ok&&!p.moved&&drift<=6&&viewCurrent()&&same(pose(area().camera),p.pose)&&part(hit(e))===p.part?p.part:null;
   cancelPress();if(focus)orient({focus,zoom:1});else if(!ok){rollback();paramCancel();revoke();}
   e.preventDefault();return true;}
 function key(e,k){if(!near.active&&!image)return false;if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(k==='escape'){if(press){cancelPress();rollback();revoke();}else leaveNear();e.preventDefault();return true;}
   if(near.active&&validSeat()&&!e.altKey&&!e.ctrlKey&&!e.metaKey){const p=near.look,next={arrowleft:{yaw:p.yaw-15},arrowright:{yaw:p.yaw+15},arrowup:{pitch:p.pitch+15},arrowdown:{pitch:p.pitch-15},'+':{zoom:p.zoom+.15},'=':{zoom:p.zoom+.15},'-':{zoom:p.zoom-.15}}[k];if(next){orient(next);e.preventDefault();return true;}if(k==='home'){cancelPress();rollback();revoke();near.front();e.preventDefault();return true;}}
   if(['w','a','s','d','e','home','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)){e.preventDefault();return true;}return false;}
 function wheel(e){if(!near.active||!validSeat()||!Number.isFinite(e.deltaY))return false;if(!press)orient({zoom:near.look.zoom-Math.sign(e.deltaY)*.12});e.preventDefault();return true;}
 function sync(){const s=scope(),show=scopeOK(s)&&peers.includes(s.room)&&free(s.position,s.room.door);if(!show&&d.activeElement===entry)returnFocus();entry.hidden=!show;entry.disabled=!show;
   back.hidden=near.active;back.disabled=!canRoute()||s.room!==station||!home||!healthy(station,home);
   toggle.textContent=near.active?'返回漫游':'自由观察';toggle.setAttribute('aria-pressed',String(near.active));toggle.disabled=!validSeat()||!near.active&&!current();views.hidden=!near.active;
   for(const [k,b] of Object.entries(buttons))b.disabled=!near.active||!validSeat()||!!press||k==='minus'&&near.look.zoom<=.72||k==='plus'&&near.look.zoom>=1.65;
   const seen=current(),full=seen&&receipt.source.length===3;
   const canPredict=seen&&physicalSource(receipt.source);
   const text=full?'已看到原斜面模型':canPredict?'板与木箱可见；挡杆未见':near.active&&viewCurrent()?'未同时看到板与木箱；可转回全台':'等待实际画面';if(status.textContent!==text)status.textContent=text;
   params.sync(near.active&&!recordUI.open,!!canPredict,!!pending,clock.sample);motionUI.sync(near.active&&!recordUI.open,!!canPredict,pending?.kind??null);recordUI.sync(near.active);}
 function revoke(park=true){ticket=null;receipt=null;viewFrame=null;if(park)clock.park();}
 function suspend(){recordUI.close(false);cancelPress();rollback();paramCancel();if(near.active){near.end();root.classList.remove('incline-hall-near');}revoke();sync();}
 function park(){parked=true;suspend();}function resume(){parked=false;suspend();}function adjustLayout(){suspend();}
 function setVisible(yes){if(!yes)suspend();revoke();active=!!yes;panel.hidden=!yes;sync();}
 station.controls=F({element:panel,setVisible});station.cancelBenchAction=suspend;
 function activate(){const s=scope();if(!healthy()||s.room!==station||!s.atBench){setVisible(false);return false;}parked=false;setVisible(true);return true;}
 function updateNav(){if(!validSeat()){if(near.active||press||pending)suspend();else revoke();}sync();}
 function go(to){const s=scope();if(!canRoute()||!healthy(s.room,to))return false;
   if(!requestRoute(to))return false;revoke();returnFocus();return true;}
 function onTransfer(a,b){if(b===station&&peers.includes(a))home=a;}
 function nearPeer(r,p){if(!healthy()||!mounted(r)||!free(p,r.door))return null;
   if(peers.includes(r)&&station.benchReach(p))return station;
   return r===station&&home&&healthy(r,home)&&dist(p,home.view)<.40?home:null;}
 function plan(from,to,p){if(!healthy(from,to)||!free(p,from.door))return null;const r=mount.plan(p,to.view);return r?r.slice():null;}
 function prepare(camera,now=d.defaultView?.performance?.now?.()){
   const prior=near.active&&current()&&physicalSource(receipt.source)&&!press;if(!prior)clock.park();
   const offered=pending?.frame??(prior?clock.advance(now):null),f=offered??clock.sample,z=f.solution;
   revoke(false);const s=area();if(!s||camera!==s.camera){rollback();sync();return null;}
   if(offered){staged=f;if(!model.sync(z,f.travel,f.stage)){rollback();sync();return null;}}
   if(near.active&&!near.apply(s,z,f)){rollback();sync();return null;}
   if(!stateMatches(f)){rollback();sync();return null;}scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const seen=visibility(camera,s);if(!seen||offered&&!physicalSource(seen)){rollback();if(near.active)near.apply(s,q,clock.sample);sync();return null;}
   const cap=near.active&&f.stage==='ready'&&physicalSource(seen)?capEvidence(camera,s):F([]);
   ticket={camera,pose:F(pose(camera)),s,seen,cap,z,frame:f,offered,now,version:near.active?near.version:null,drawn:new Set()};return ticket;}
 function prepareNear(now){return near.active?prepare(scope().camera,now):null;}
 function ordinaryDraw(gl,seq){if(near.active||!image)return false;const c=context();if(!c||c.gl!==gl||c.seq!==seq+1||!(renderer.info?.render?.triangles>0))return false;image=false;sync();return true;}
 function present(t){const s=area();if(!t||t!==ticket||!s||s.camera!==t.camera||s.gl!==t.s.gl||s.seq!==t.s.seq+1||s.key!==t.s.key||!same(pose(s.camera),t.pose)||
   !(renderer.info?.render?.triangles>0)||!stateMatches(t.frame)||t.version!==(near.active?near.version:null)||!t.seen.every(x=>t.drawn.has(watched.find(o=>o.name===x.name)))){cancelPress();rollback();revoke();sync();return false;}
   const after=visibility(s.camera,s,t.seen);if(!after||after.length!==t.seen.length||after.some((v,i)=>v.name!==t.seen[i].name||v.point.some((x,j)=>Math.abs(x-t.seen[i].point[j])>1e-8))){cancelPress();rollback();revoke();sync();return false;}
   if(t.offered){if(!physicalSource(after)||staged!==t.frame||pending&&pending.frame!==t.frame||!clock.commit(t.frame)){rollback();revoke();sync();return false;}q=t.z;pending=null;staged=null;}
   const actualCaps=near.active&&clock.sample.stage==='ready'&&t.cap.length?capEvidence(s.camera,s,t.cap).filter(v=>t.drawn.has(caps.find(o=>o.name===v.name))&&t.cap.some(old=>old.name===v.name&&old.point.every((x,j)=>Math.abs(x-v.point[j])<=1e-8))):[];
   const base={solution:q,sample:clock.sample,gl:s.gl,seq:s.seq,key:s.key,camera:s.camera,pose:t.pose,version:t.version,measurement:false};
   if(near.active){image=true;viewFrame=F(base);}
   const witness=v=>F({name:v.name,point:v.point,screen:v.screen});
   receipt=after.length?F({...base,source:F(after.map(witness)),caps:F(actualCaps.map(witness))}):null;ticket=null;
   clock.observe(t.now,near.active&&physicalSource(after)&&!press);sync();return true;}
 function dispose(){if(dead)return false;suspend();dead=true;active=false;for(const {o,old,hook} of hooks)if(o.onAfterRender===hook)o.onAfterRender=old;panel.remove();entry.remove();return true;}
 return F({station,healthy,mounted,connected,canRoute,plan,nearPeer,onTransfer,activate,updateNav,prepare,prepareNear,present,ordinaryDraw,suspend,park,resume,adjustLayout,dispose,key,wheel,pointerDown,pointerMove,pointerEnd,blocksCanvas:()=>near.active||image||!!press,
   get near(){return near.active;},get image(){return image;},get look(){return near.look;},get solution(){return q;},get sample(){return clock.sample;},get rows(){return recordUI.rows;},get pending(){return pending?.q??null;},get viewFrame(){return viewCurrent()?viewFrame:null;},get home(){return home;},get receipt(){return current()?receipt:null;}});
}
return F({install});
});
