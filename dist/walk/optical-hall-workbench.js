/* Same-table optical workbench mode, with the real original model and
 * dependency-injected hall owner. The hall retains its scene, renderer,
 * walker, existing prism session and the original stone table. */
(function(root,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceOpticalHallWorkbench=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';
 const freeze=Object.freeze,clone=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),finite=Number.isFinite;
 const names={source:'光源',lens:'薄透镜',prism:'三棱镜',glass:'平行玻璃',mirror:'平面镜',screen:'光屏',slit:'狭缝'},presets={reflection:'平面镜反射',slab:'平行玻璃折射',tir:'全反射',focus:'会聚成像',dispersion:'三棱镜色散',workbench:'自由搭建'};
 const sizeLabels={source:'平行束宽度',lens:'镜片直径',prism:'棱边长度',glass:'玻璃长度',mirror:'镜面宽度',screen:'光屏宽度',slit:'挡板宽度'};
 const controls={angle:['朝向','°',-180,180],x:['X','cm',-24,24],y:['Y','cm',-16,16],size:['尺寸','cm',.5,22],f:['焦距','cm',-24,24],nm:['波长','nm',400,700],spread:['张角','°',0,110],index:['折射率 n₅₈₉','',1.01,2.15],dispersion:['色散系数','μm²',0,.025],thickness:['厚度','cm',.5,18],aperture:['缝宽','cm',0,22]};
 function keys(o){if(!o)return [];if(o.type==='source')return [...(o.mode==='fan'?['mode','angle','nm','size','spread']:['mode','angle']),'x','y'];if(o.type==='lens')return ['angle','size','f','x','y'];if(o.type==='prism')return ['angle','size','index','dispersion','x','y'];if(o.type==='glass')return ['angle','size','thickness','index','dispersion','x','y'];if(o.type==='slit')return ['angle','size','aperture','x','y'];return ['angle','size','x','y'];}
 function install({T,E,Factory,Support,sourceAssembly,observation,prism,makeCanvas,canEnter=()=>false,scope=()=>false,onDirty=()=>{},retireHost=()=>{},returnFocus=()=>{}}={}){
  const old=prism?.stage,stone=old?.root?.getObjectByName('continuous stone worktop'),parent=old?.root;
  if(!T||!E?.normalize||!Factory?.create||!Support?.mount||!stone||!parent||typeof makeCanvas!=='function')return null;
  const kept=new Set(['original-envelope grounded stage foot','original-envelope real steel table leg','physical base apron','optical bench lower timber apron','continuous stone worktop']);
  const originalChildren=parent.children.slice(),tableChildren=originalChildren.filter(o=>kept.has(o.name));if(tableChildren.length!==12)return null;
  const stage=Factory.create({T,E,sourceAssembly,observation,makeCanvas}),holder=new T.Group();holder.name='Hall optical workbench actual original model mount';holder.position.x=Support.shift;holder.scale.setScalar(Support.scale);parent.add(holder);
  try{if(!stage.attach(holder,{maxAnisotropy:4}))throw Error('model attach');parent.updateWorldMatrix(true,true);holder.position.y=new T.Box3().setFromObject(stone,true).max.y-new T.Box3().setFromObject(stage.board(),true).min.y;parent.updateWorldMatrix(true,true);}catch(_){stage.dispose();holder.removeFromParent();return null;}
  const support=Support.mount(T,parent,stone,stage,holder);if(!support){stage.dispose();holder.removeFromParent();return null;}
  let mode='prism',retired=false,session=null,oldVisibility=null,preset='reflection',model=E.normalize(E.presets.reflection()),selected=model.objects[1]?.id??model.objects[0]?.id??null,result=null,history=[],revision=0,receipt=null,press=null,nearId=null,nearMemo=null,ui=null,nearFace=null,nearOwner=null,nearCapture=null,nearProof=null,nearReading=null,nearMessage='';
  const chosen=()=>model.objects.find(o=>o.id===selected)??null;
  const active=()=>mode==='workbench'&&!retired;
  const fieldText=(o,k)=>{const v=o?.[k];if(k==='angle'&&o&&['glass','prism','slit','lens'].includes(o.type)&&finite(v)){for(let d=0;d<=15;d++){const n=Number(v.toFixed(d));if(((n%360+540)%360)-180===v)return String(n);}}return String(v??'');};
  const visible=()=>active()&&scope();
  const clear=()=>{receipt=null;nearMemo=null;retireReadCapture();nearProof=null;nearReading=null;nearMessage='';revision++;};
  const invalidate=()=>{clear();retirePointer(true);refresh();};
  function drawModel(){result=stage.apply(model,preset,selected);parent.updateWorldMatrix(true,true);clear();onDirty();refresh();return result;}
  try{drawModel();stage.setVisible(false);support.show(false);}catch(_){support.dispose();stage.dispose();holder.removeFromParent();return null;}
  function snapshots(){return {preset,model:clone(model),selected};}
  function push(s){history.push(s);if(history.length>40)history.shift();}
  function update(value,nextPreset=preset,id=selected,record=true){
   const next=E.normalize(value),nextId=next.objects.some(o=>o.id===id)?id:next.objects[0]?.id??null;
   if(equal(next,model)&&nextPreset===preset&&nextId===selected)return false;
   if(record)push(snapshots());model=next;preset=nextPreset;selected=nextId;
   if(nearId!==null&&!model.objects.some(o=>o.id===nearId&&o.type==='screen')){nearId=null;nearFace=nearOwner=null;}
   drawModel();return true;
  }
  function safe(p,door,r=.42){if(!p||door?.classify(p)!=='inside')return false;const q=support.rect;return !(p.x>q.minX-r&&p.x<q.maxX+r&&p.z>q.minZ-r&&p.z<q.maxZ+r);}
  function activeColliders(rects,bench){if(!active()||!Array.isArray(rects))return rects;if(!bench||!rects.some(q=>q===bench||equal(q,bench)))return [...rects,support.rect];return rects.map(q=>q===bench||equal(q,bench)?support.rect:q);}
  function begin({walker,door}={}){
   if(retired||active()||!prism.session||!prism.controls||!canEnter()||!door?.bench||!Array.isArray(door.rects)||!door.rects.some(q=>q===door.bench||equal(q,door.bench))||!safe(walker,door)||!originalChildren.every(o=>o.parent===parent))return false;
   retireHost();retirePointer(false);clear();session=prism.session;oldVisibility=new Map(originalChildren.map(o=>[o,o.visible]));
   try{old.deactivate();for(const o of originalChildren)if(!kept.has(o.name)&&o!==prism.anchor)o.visible=false;support.show(true);stage.setVisible(true);mode='workbench';drawModel();}
   catch(_){mode='prism';support.show(false);stage.setVisible(false);for(const [o,v] of oldVisibility)o.visible=v;old.update(session.getState());session=null;oldVisibility=null;return false;}
   prism.controls.setVisible(false);refresh();return true;
  }
  function end({restoreControls=true}={}){
   if(!active())return false;retirePointer(true);nearId=null;nearFace=nearOwner=null;clear();mode='prism';stage.setVisible(false);support.show(false);
   // The old teacher session and every original physical object stay the
   // same object. Retire the held workbench interaction before restoring.
   if(oldVisibility)for(const [o,v] of oldVisibility)o.visible=v;
   const prior=session;session=null;oldVisibility=null;parent.updateWorldMatrix(true,true);
   if(prior===prism.session){old.update(prior.getState());prism.controls?.update?.(prior.getState());if(restoreControls)prism.controls?.setVisible?.(true);}
   refresh();onDirty();return true;
  }
  function dispose(){if(retired)return;end({restoreControls:false});retired=true;support.dispose();stage.dispose();holder.removeFromParent();ui?.element.remove();}
  function surfaceKey(r){return r&&[r.left,r.top,r.width,r.height].join('|');}
  function frameInput(w){
   if(!w)return null;const {renderer,scene,camera,rect,gl,canvas,frame}=w;
   if(!visible()||!renderer||renderer.domElement!==canvas||!scene?.isScene||!camera?.isPerspectiveCamera||!gl||!rect||!(rect.width>0&&rect.height>0)||!Number.isSafeInteger(frame)||renderer.info?.render?.frame!==frame)return null;
   camera.updateMatrixWorld(true);return{revision,stageRevision:stage.revision(),renderer,scene,camera,rect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},gl,canvas,frame,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),near:nearId};
  }
  function present(w){const f=frameInput(w);if(!f){receipt=null;retireReadCapture();nearProof=nearReading=null;refresh();return false;}receipt=f;
   if(nearId!==null)finishReadCapture(f);else{retireReadCapture();nearProof=nearReading=null;}
   refresh();return true;}
  function actual(w){const r=receipt,f=frameInput(w);return !!(r&&f&&r.revision===f.revision&&r.stageRevision===f.stageRevision&&r.renderer===f.renderer&&r.scene===f.scene&&r.camera===f.camera&&r.gl===f.gl&&r.canvas===f.canvas&&r.frame===f.frame&&r.near===f.near&&surfaceKey(r.rect)===surfaceKey(f.rect)&&r.world.equals(f.world)&&r.lens.equals(f.lens));}
  function applyField(key,value){const o=chosen();if(!o||!keys(o).includes(key)||!receipt||!visible())return false;
   if(key==='mode'){if(!['white','red','violet','fan'].includes(value))return false;}else{const c=controls[key];if(!c||!finite(value)||value<c[2]||value>c[3]||(key==='f'&&Math.abs(value)<1)||(key==='aperture'&&value>o.size))return false;if(o.type==='source'&&key==='size'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]))return false;}
   return update({...model,objects:model.objects.map(v=>v.id===o.id?{...v,[key]:value}:v)});
  }
  function command(action,value,w){
   if(!actual(w)||!visible()||press||nearId!==null)return false;
   if(action==='preset'&&Object.hasOwn(presets,value)){const m=value==='workbench'?E.normalize({objects:[]}):E.normalize(E.presets[value]());return update(m,value,m.objects[1]?.id??m.objects[0]?.id??null);}
   if(action==='select'&&model.objects.some(o=>o.id===+value))return update(model,preset,+value,false);
   if(action==='field')return applyField(value?.key,value?.value);
   if(action==='add'&&Object.hasOwn(names,value)&&model.objects.length<E.limits.objects){const id=Math.max(0,...model.objects.map(o=>o.id))+1;return update({...model,objects:[...model.objects,{type:value,id,x:0,y:0}]},preset,id);}
   if(action==='delete'&&chosen())return update({...model,objects:model.objects.filter(o=>o.id!==selected)});
   if(action==='undo'&&history.length){const h=history.pop();return update(h.model,h.preset,h.selected,false);}
   if(action==='reset'){const m=preset==='workbench'?E.normalize({objects:[]}):E.normalize(E.presets[preset]());return update(m,preset,m.objects[1]?.id??m.objects[0]?.id??null);}
   return false;
  }
  const ray=new T.Raycaster(),native=stage.root(),rad=Math.PI/180;
  const point=(e,w)=>{const r=w?.rect;if(!r||!finite(e.clientX)||!finite(e.clientY)||e.clientX<r.left||e.clientX>=r.left+r.width||e.clientY<r.top||e.clientY>=r.top+r.height)return null;ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),w.camera);const d=ray.ray.direction.dot(w.camera.getWorldDirection(new T.Vector3()));if(!(d>0))return null;ray.near=w.camera.near/d;ray.far=w.camera.far/d;return ray;};
  const sameEvent=(p,e)=>e.pointerId===p.id&&e.pointerType===p.device&&e.isPrimary===true&&finite(e.timeStamp)&&e.timeStamp>=p.time&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
  function pointerDown(e,w,capture){if(!actual(w)||nearId!==null||press||!e.isPrimary||e.button!==0||e.buttons!==1||!finite(e.timeStamp)||!finite(e.pointerId)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return false;const cast=point(e,w);if(!cast)return false;
   const hit=stage.pick(cast,{opaqueRoots:[w.scene]});if(!hit||!stage.currentPick(hit))return false;
   const o=model.objects.find(o=>o.id===hit.id),part=stage.shapes.get(hit.id);if(!o||!part)return false;
   const local=native.worldToLocal(hit.point.clone()),level=local.y,plane=new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0,1,0).transformDirection(native.matrixWorld),hit.point.clone());
   const kind=part.slitGrips.has(hit.object)?'aperture':part.turnTargets.includes(hit.object)?'angle':'move',at={x:local.x,y:-local.z},side=part.slitGrips.get(hit.object),world=receipt.world.clone(),lens=receipt.lens.clone();
   try{capture.setPointerCapture(e.pointerId);}catch(_){return false;}if(!capture.hasPointerCapture?.(e.pointerId))return false;
   press={id:e.pointerId,device:e.pointerType,time:e.timeStamp,part:o.id,origin:clone(o),snapshot:snapshots(),plane,at,level,kind,side,world,lens,rect:surfaceKey(w.rect),renderer:w.renderer,gl:w.gl,camera:w.camera,capture,changed:false};
   if(selected!==o.id)update(model,preset,o.id,false);refresh();return true;
  }
  function retirePointer(record=true){const p=press;press=null;if(!p)return false;if(record&&p.changed)push(p.snapshot);try{if(p.capture.hasPointerCapture?.(p.id))p.capture.releasePointerCapture(p.id);}catch(_){}refresh();return true;}
  // A new pointer-down is a competing contact even outside the apparatus
  // viewport. The older grab cannot authorize scientific motion after it.
  // Ignore delayed/duplicate contact notices; keep any already legal move.
  function competing(e){const p=press;if(!p||!finite(e?.pointerId)||e.pointerId===p.id||!finite(e.timeStamp)||e.timeStamp<p.time)return false;return retirePointer(true);}
  function pointerMove(e,w,release=false){const p=press;if(!p||e.pointerId!==p.id)return false;
   // A delayed event cannot retire or change the newer physical contact.
   if(finite(e.timeStamp)&&e.timeStamp<p.time)return true;
   // Once the current contact becomes a chord, modified or no longer
   // primary, its old grab no longer owns another scientific move. Retain
   // the last genuinely submitted model (and its single undo transaction).
   if(!sameEvent(p,e)||(release?(e.button!==0||e.buttons!==0):(e.buttons!==1||e.button!==-1&&e.button!==0))){retirePointer(true);return true;}
   const same=w&&w.renderer===p.renderer&&w.gl===p.gl&&w.camera===p.camera&&surfaceKey(w.rect)===p.rect&&w.camera.matrixWorld.equals(p.world)&&w.camera.projectionMatrix.equals(p.lens);
   if(!visible()||!p.capture.hasPointerCapture?.(p.id)||!same){retirePointer(true);return true;}
   if(!actual(w))return true; // no unpresented intervening native state may be moved again
   p.time=e.timeStamp;const cast=point(e,w),v=cast?.ray.intersectPlane(p.plane,new T.Vector3());if(!v)return true;
   const q=native.worldToLocal(v),dx=q.x-p.at.x,dy=-q.z-p.at.y,o=p.origin;let fields;
   if(p.kind==='aperture'){const a=o.angle*rad,d=-Math.sin(a)*dx+Math.cos(a)*dy;fields={aperture:Math.min(o.size,Math.max(0,o.aperture+p.side*2*d))};}
   else if(p.kind==='angle'){const a=Math.atan2(p.at.y-o.y,p.at.x-o.x),b=Math.atan2(-q.z-o.y,q.x-o.x);fields={angle:o.angle+Math.atan2(Math.sin(b-a),Math.cos(b-a))/rad};}
   else fields={x:Math.max(E.bounds.minX,Math.min(E.bounds.maxX,o.x+dx)),y:Math.max(E.bounds.minY,Math.min(E.bounds.maxY,o.y+dy))};
   if(update({...model,objects:model.objects.map(v=>v.id===o.id?{...v,...fields}:v)},preset,o.id,false))p.changed=true;
   return true;
  }
  function pointerEnd(e,w,type){if(!press||e.pointerId!==press.id)return false;if(type==='lostpointercapture'&&press.capture.hasPointerCapture?.(press.id))return true;if(type==='pointerup'&&sameEvent(press,e))pointerMove(e,w,true);retirePointer(true);return true;}
  function near(w,id){if(!actual(w)||press||!visible())return null;const target=+id;if(!model.objects.some(o=>o.id===target&&o.type==='screen'))return null;return stage.nearReceiver(w.camera,{id:target,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:p=>prism.door.classify(p)==='inside'});}
  function rememberNear(proposal,camera,rect,scene){
   if(!proposal)return null;parent.updateWorldMatrix(true,true);nearMemo={proposal,id:nearId,stageRevision:stage.revision(),scene,width:rect.width,height:rect.height,far:camera.far,root:parent.matrixWorld.clone(),support:support.root.matrixWorld.clone()};return proposal;
  }
  function requestNear(id,w){if(nearId!==null)return leaveNear();const proposal=near(w,id);if(!proposal)return false;
   const face=faceAt(+id,proposal);if(!face)return false;
   nearId=+id;nearFace=face.name;nearOwner=freeze({renderer:w.renderer,scene:w.scene,gl:w.gl,canvas:w.canvas});invalidate();rememberNear(proposal,w.camera,w.rect,w.scene);onDirty();return true;}
  function closeView({camera,rect,scene}={}){
   if(nearId===null||!visible()||!camera||!rect||!scene)return null;parent.updateWorldMatrix(true,true);
   const m=nearMemo;const proposal=m&&m.id===nearId&&m.stageRevision===stage.revision()&&m.scene===scene&&m.width===rect.width&&m.height===rect.height&&m.far===camera.far&&m.root.equals(parent.matrixWorld)&&m.support.equals(support.root.matrixWorld)&&support.root.visible?m.proposal:
     rememberNear(stage.nearReceiver(camera,{id:nearId,width:rect.width,height:rect.height,opaqueRoots:[scene],inside:p=>prism.door.classify(p)==='inside',faceName:nearFace}),camera,rect,scene);
   if(proposal)armReadCapture(proposal,scene);return proposal;
  }
  function leaveNear(){if(nearId===null)return false;nearId=null;nearFace=nearOwner=null;invalidate();onDirty();return true;}
  // Read the actual receiving plane selected by the original physical
  // camera proposal, not a screen-space colour chart or the opposite side.
  const V=(a=0,b=0,z=0)=>new T.Vector3(a,b,z),shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return !!o;},
   norm=o=>V().fromBufferAttribute(o.geometry.attributes.normal,0).applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrixWorld)).normalize(),
   centre=o=>{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();return o.localToWorld(o.geometry.boundingBox.getCenter(V()));};
  function faceAt(id,p){const r=stage.receiver(id);if(!r||!p?.position)return null;parent.updateWorldMatrix(true,true);const eye=V(...p.position);
   const faces=r.faces.filter(f=>shown(f)&&eye.clone().sub(centre(f)).dot(norm(f))>0);return faces.length===1?faces[0]:null;}
  function faceParts(id,name){const r=stage.receiver(id);if(!r)return null;const face=r.faces.find(f=>f.name===name&&shown(f));if(!face)return null;
   const n=norm(face),c=centre(face),marks=r.spots.filter(m=>shown(m)&&norm(m).dot(n)>.90&&centre(m).sub(c).dot(n)>-1e-5);
   const ruler=stage.shapes.get(id)?.g.children.find(o=>o.receiverRulerTexture&&shown(o)&&norm(o).dot(n)>.90);return {face,marks,ruler};}
  function otherNearFace(){const r=stage.receiver(nearId);if(!r)return null;const other=r.faces.find(f=>f.name!==nearFace),parts=other&&faceParts(nearId,other.name);return parts?.marks.length?other.name:null;}
  function retireReadCapture(){const a=nearCapture;nearCapture=null;if(!a)return;for(const x of a.hooks)if(x.o.onAfterRender===x.hook)x.o.onAfterRender=x.old;}
  const posStamp=o=>[o,o.parent,o.geometry,o.geometry?.attributes?.position?.version,o.geometry?.attributes?.normal?.version,o.geometry?.index?.version,o.material,o.material?.map,o.material?.map?.version,...o.matrixWorld.elements];
  const sameStamp=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function armReadCapture(proposal,scene){
   retireReadCapture();const host=nearOwner,parts=faceParts(nearId,nearFace),seq=host?.renderer?.info?.render?.frame;
   if(!host||host.scene!==scene||!parts?.marks.length||!parts.ruler||!Number.isSafeInteger(seq)||faceAt(nearId,proposal)!==parts.face)return;
   const objects=[parts.face,parts.ruler,...parts.marks];const a={host,parts,proposal,before:seq,stageRevision:stage.revision(),revision,objects,stamps:objects.map(posStamp),hooks:[],seen:new Map()};
   for(const o of objects){const old=o.onAfterRender,hook=function(draw,origin,cam,...extra){
     old?.call(this,draw,origin,cam,...extra);if(nearCapture===a&&draw===host.renderer&&origin===host.scene&&shown(o))a.seen.set(o,cam);
    };a.hooks.push({o,old,hook});o.onAfterRender=hook;}nearCapture=a;
  }
  function cameraPoseMatches(camera,p,rect){
   if(!camera?.isPerspectiveCamera||!p||!rect)return false;
   const q=camera.clone();q.position.fromArray(p.position);q.up.fromArray(p.up);q.fov=p.fov;q.aspect=rect.width/rect.height;q.near=p.near;q.far=p.far;q.clearViewOffset();q.lookAt(V(...p.target));q.updateMatrixWorld(true);q.updateProjectionMatrix();
   const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-9);
   return same(camera.matrixWorld.elements,q.matrixWorld.elements)&&same(camera.projectionMatrix.elements,q.projectionMatrix.elements);
  }
  function finishReadCapture(f){
   const a=nearCapture;retireReadCapture();const r=receipt;
   const ok=a&&r===f&&a.revision===revision&&a.stageRevision===stage.revision()&&a.host===nearOwner&&f.renderer===a.host.renderer&&f.scene===a.host.scene&&f.gl===a.host.gl&&f.canvas===a.host.canvas&&f.frame===a.before+1&&
     cameraPoseMatches(f.camera,a.proposal,f.rect)&&a.objects.every((o,i)=>a.seen.get(o)===f.camera&&shown(o)&&sameStamp(posStamp(o),a.stamps[i]));
   if(!ok){nearProof=nearReading=null;return;}
   if(nearReading&&(nearReading.face!==nearFace||nearReading.stageRevision!==a.stageRevision||!nearReading.world.equals(f.world)||!nearReading.lens.equals(f.lens)||surfaceKey(nearReading.rect)!==surfaceKey(f.rect)))nearReading=null;
   nearProof={...a,frame:f.frame,camera:f.camera};
  }
  function turnNear(w){
   if(!actual(w)||nearId===null||!nearProof||nearProof.frame!==w.frame)return false;
   const other=otherNearFace();if(!other)return false;
   const proposal=stage.nearReceiver(w.camera,{id:nearId,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:p=>prism.door.classify(p)==='inside',faceName:other});
   if(!proposal||faceAt(nearId,proposal)?.name!==other){nearReading=null;nearMessage='另一面不可见';refresh();return false;}
   nearFace=other;invalidate();rememberNear(proposal,w.camera,w.rect,w.scene);onDirty();return true;
  }
  function pictureRows(parts){
   const screen=model.objects.find(o=>o.id===nearId&&o.type==='screen');if(!screen)return null;
   const {u}=stage.directions(screen),tolerance=32*Number.EPSILON*Math.max(1,...Object.values(E.bounds).map(Math.abs)),native=stage.root();
   const painted=stage.receiverSurfaceMarks(result).filter(v=>v.h.id===nearId);
   const faceDirection=norm(parts.face),used=new Set(),rows=[];
   // Retain all original wavelength samples of a coincident mark. Never
   // infer brightness, multiply a ray, or combine opposite incident faces.
   const candidates=(result.rays||[]).flatMap((r,index)=>{
     const h=r.segments.at(-1);if(h?.event!=='screen'||h.id!==nearId)return[];
     const facing=Math.sign((h.a[0]-h.b[0])*u[0]+(h.a[1]-h.b[1])*u[1]);return facing?[{r,h,index,facing}]:[];
   });
   for(const mark of parts.marks){
     const worldLocal=native.worldToLocal(mark.getWorldPosition(V())),pos=mark.position,meta=mark.userData;
     // The original flare layer is an untransformed child of the model.
     // Use the exact solver-authored anchor for coincidence (avoid world
     // coordinate cancellation); the actual world transform must agree.
     if(mark.parent?.parent!==native||mark.parent.position.lengthSq()!==0||mark.parent.quaternion.x!==0||mark.parent.quaternion.y!==0||mark.parent.quaternion.z!==0||mark.parent.quaternion.w!==1||mark.parent.scale.x!==1||mark.parent.scale.y!==1||mark.parent.scale.z!==1||worldLocal.distanceTo(pos)>1e-8||meta.screen!==nearId||norm(mark).dot(faceDirection)<.90)return null;
     const matches=painted.filter(v=>Math.abs(pos.x-v.h.b[0])<=tolerance*4&&Math.abs(pos.z+v.h.b[1])<=tolerance*4&&
       (v.mixed?meta.source===null&&equal(meta.mixed,v.mixed):meta.source===v.r.source&&(v.white?meta.nm===null&&equal(meta.wavelengths,v.waves):meta.nm===v.r.nm))&&
       V(u[0],0,-u[1]).multiplyScalar(v.facing).transformDirection(native.matrixWorld).dot(faceDirection)>.90);
     if(matches.length!==1)return null;const p=matches[0],lamps=p.mixed?.sources??null;
     const all=candidates.filter(v=>v.facing===p.facing&&Math.abs(v.h.offset-p.h.offset)<=tolerance&&
        (lamps?lamps.some(l=>l.id===v.r.source&&l.waves.includes(v.r.nm)):v.r.source===p.r.source&&(p.white?p.waves.includes(v.r.nm):v.r.nm===p.r.nm)));
     if(!all.length||all.some(v=>used.has(v.index)))return null;
     for(const a of all){used.add(a.index);rows.push(freeze({spotId:mark.id,source:a.r.source,nm:a.r.nm,offsetCm:a.h.offset,point:freeze(a.h.b.slice()),face:parts.face.name,illustration:p.mixed?'mixed':p.white?'white':'single'}));}
   }
   return freeze(rows.sort((a,b)=>a.offsetCm-b.offsetCm||a.source-b.source||a.nm-b.nm));
  }
  function readableLayout(parts,q,w){
   // No new dock may cover the actual point or the original signed print.
   // Check real DOM boxes, not guessed CSS or a fabricated ruler preview.
   const el=ui?.element,d=el?.ownerDocument,r=w.rect;
   if(!el||!d||el.hidden||typeof el.getBoundingClientRect!=='function')return false;
   const boxes=[el,d.querySelector?.('.topbar')].filter(n=>n&&!n.hidden).map(n=>n.getBoundingClientRect()).filter(b=>b&&finite(b.left)&&finite(b.top)&&b.width>0&&b.height>0);
   if(!boxes.length)return false;
   const xy=v=>{const p=v.clone().project(w.camera);return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2];};
   const clearBox=(x0,y0,x1,y1)=>[x0,y0,x1,y1].every(finite)&&!boxes.some(b=>x1+1>=b.left&&x0-1<=b.left+b.width&&y1+1>=b.top&&y0-1<=b.top+b.height);
   for(const m of parts.marks){const a=m.geometry.attributes.position,ps=[];for(let i=0;i<a.count;i++)ps.push(xy(m.localToWorld(V().fromBufferAttribute(a,i))));if(!ps.length||!clearBox(Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))))return false;}
   const ruler=parts.ruler,image=ruler?.receiverRulerTexture?.image,geo=ruler?.geometry?.parameters;
   if(q.labelPixels.length&&(!image||!geo||!ruler.userData?.ticks))return false;
   const toWorld=(x,y)=>ruler.localToWorld(V((x/image.width-.5)*geo.width,(.5-y/image.height)*geo.height,0));
   for(const v of q.labelPixels){
    const tick=ruler.userData.ticks.find(t=>t.label===v.label&&t.offsetCm===v.offsetCm);if(!tick)return false;
    const p=xy(toWorld(tick.pixelX,62)),s=xy(toWorld(tick.pixelX,image.height*(133/188))),t=xy(toWorld(tick.pixelX,image.height*(181/188)));
    if(!clearBox(p[0]-v.pixels[0]/2,p[1]-v.pixels[1]/2,p[0]+v.pixels[0]/2,p[1]+v.pixels[1]/2)||!clearBox(Math.min(s[0],t[0]),Math.min(s[1],t[1]),Math.max(s[0],t[0]),Math.max(s[1],t[1])))return false;
   }
   return true;
  }
  function readNear(w){
   nearMessage='';nearReading=null;
   if(!actual(w)||nearId===null||!nearProof||nearProof.frame!==w.frame||nearProof.camera!==w.camera){nearMessage='等待实际光屏画面';refresh();return false;}
   const p=nearProof;
   // Re-run the original complete physical film/mark/ink ray proof at the
   // actual current pose. A new obstruction may find another feasible
   // camera, but that camera has not been submitted: refuse this reading.
   const q=stage.nearReceiver(w.camera,{id:nearId,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:v=>prism.door.classify(v)==='inside',faceName:nearFace});
   if(!q||!cameraPoseMatches(w.camera,q,w.rect)||!actual(w)||!p.objects.every((o,i)=>shown(o)&&sameStamp(posStamp(o),p.stamps[i]))){nearMessage='当前受光面被遮挡或尚未显示';refresh();return false;}
   if(!readableLayout(p.parts,q,w)){nearMessage='读数区域被界面遮住';refresh();return false;}
   const rows=pictureRows(p.parts);if(!rows?.length){nearMessage='当前落点无有效读数';refresh();return false;}
   nearReading=freeze({screenId:nearId,face:nearFace,submittedFrame:w.frame,stageRevision:stage.revision(),rows,measurement:false,model:true,world:receipt.world.clone(),lens:receipt.lens.clone(),rect:freeze({...receipt.rect})});
   refresh();return true;
  }
  const frontFace=name=>name==='optical-receiving-film-front';
  const signed=n=>n===0?'0':Math.abs(n)<.001?(n<0?'−':'＋')+'＜0.001':(n<0?'−':'＋')+String(Number(Math.abs(n).toFixed(3)));
  // The compact dock uses the native current model, no independent canvas
  // or fake data. Build ordinary DOM controls only once; keep old prism UI.
  function mountControls(parent,onRequest,witness){if(ui)return ui;if(!parent?.ownerDocument||typeof onRequest!=='function'||typeof witness!=='function')return null;
   const d=parent.ownerDocument,el=d.createElement('section');el.className='optical-hall-controls';el.hidden=true;el.setAttribute('aria-label','光路工坊');
   const add=(tag,label,p=el)=>{const n=d.createElement(tag);if(label)n.textContent=label;p.append(n);return n;};
   const row=add('div');row.className='optical-hall-row';const back=add('button','返回三棱镜',row);back.type='button';back.addEventListener('click',()=>onRequest('prism'));
   const presetSelect=add('select','',row);presetSelect.setAttribute('aria-label','光路实验预设');for(const [key,label] of Object.entries(presets)){const o=add('option',label,presetSelect);o.value=key;}
   presetSelect.addEventListener('change',()=>{if(!command('preset',presetSelect.value,witness()))refresh();});
   const drawer=add('details');drawer.className='optical-hall-drawer';add('summary','器材与参数',drawer);const row2=add('div','',drawer);row2.className='optical-hall-row';const parts=add('select','',row2);parts.setAttribute('aria-label','选择实体器材');parts.addEventListener('change',()=>{if(!command('select',parts.value,witness()))refresh();});
   const plus=add('select','',row2);plus.setAttribute('aria-label','添加实体器材');const blank=add('option','添加器材',plus);blank.value='';for(const [key,label] of Object.entries(names)){const opt=add('option',label,plus);opt.value=key;}
   plus.addEventListener('change',()=>{if(plus.value)command('add',plus.value,witness());plus.value='';refresh();});
   const undo=add('button','撤销',row2),remove=add('button','移除',row2);for(const x of [undo,remove])x.type='button';undo.addEventListener('click',()=>command('undo',null,witness()));remove.addEventListener('click',()=>command('delete',null,witness()));
   const detail=add('details','',drawer);add('summary','调节所选器材',detail);const params=add('div','',detail);params.className='optical-hall-param';
   const row3=add('div','',drawer);row3.className='optical-hall-row';const screen=add('select','',row3);screen.setAttribute('aria-label','实际光屏');const closer=add('button','看光屏',row3);closer.type='button';closer.addEventListener('click',()=>requestNear(screen.value,witness()));
   const reset=add('button','复位',row3);reset.type='button';reset.addEventListener('click',()=>command('reset',null,witness()));
   const live=add('div','',drawer);live.className='optical-hall-evidence';const nearRow=add('div');nearRow.className='optical-hall-near-row';nearRow.hidden=true;
   const nearBack=add('button','回原台',nearRow);nearBack.type='button';nearBack.className='optical-hall-near-return';nearBack.hidden=true;nearBack.addEventListener('click',()=>{leaveNear();returnFocus();});
   const swap=add('button','看另一面',nearRow);swap.id='optical-near-face-swap';swap.type='button';swap.addEventListener('click',()=>{turnNear(witness());});
   const read=add('button','读此面',nearRow);read.id='optical-near-face-read';read.type='button';read.addEventListener('click',()=>{readNear(witness());});
   const nearChip=add('label','',nearRow);nearChip.className='optical-hall-near-chip';nearChip.setAttribute('data-empty','');
   const nearOffset=add('strong','未读取',nearChip);nearOffset.id='optical-near-face-offset';
   const nearMeta=add('span','',nearChip);nearMeta.className='optical-hall-near-chip-meta';
   const nearWave=add('span','',nearMeta);nearWave.id='optical-near-face-wave';
   const nearSource=add('span','',nearMeta);nearSource.id='optical-near-face-source';
   // Transparent native select covers the full 44px chip: ordinary keyboard
   // or touch picker, no faux list or extra overlay on the optical film.
   const nearValues=add('select','',nearChip);nearValues.id='optical-near-face-values';nearValues.setAttribute('aria-label','本次模型计算落点（非实测）');
   const nearSpeech=add('span','',nearRow);nearSpeech.className='optical-hall-sr';nearSpeech.setAttribute('role','status');nearSpeech.setAttribute('aria-live','polite');
   const text=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
   function paintChip(rows,summary){
    const n=Number(nearValues.value),r=rows[Number.isInteger(n)?n:0];
    if(!r){nearChip.setAttribute('data-empty','');text(nearOffset,summary);text(nearWave,'');text(nearSource,'');return;}
    nearChip.removeAttribute('data-empty');const wave=Number(r.nm.toFixed(1));
    text(nearOffset,signed(r.offsetCm)+' cm');text(nearWave,(wave!==r.nm?'≈':'')+String(wave)+' nm');text(nearSource,'光源 '+r.source);
   }
   nearValues.addEventListener('change',()=>{const rows=nearReading?.rows??[];paintChip(rows,nearMessage||'未读取');const n=nearValues.options?.[Number(nearValues.value)];if(n)nearSpeech.textContent=n.textContent;});
   live.setAttribute('aria-live','polite');
   let stamp='',partsKey='',screenKey='',nearKey='';const fields=new Map();
   function sync(){el.hidden=!visible();if(!active())return;const isNear=nearId!==null;row.hidden=isNear;drawer.hidden=isNear;nearRow.hidden=nearBack.hidden=!isNear;if(isNear)el.setAttribute('data-near','');else el.removeAttribute('data-near');if(isNear&&drawer.contains(d.activeElement))nearBack.focus({preventScroll:true});const ready=!!receipt&&visible(),o=chosen(),ps=model.objects.map(v=>[v.id,v.type]);
    if(isNear){
     const proof=!!nearProof&&nearProof.frame===receipt?.frame,other=otherNearFace();
     swap.disabled=!ready||!proof||!other;swap.textContent=other?(frontFace(other)?'看正面':'看背面'):'无另一面';
     read.disabled=!ready||!proof;read.textContent=frontFace(nearFace)?'读正面':'读背面';
     const rows=nearReading?.rows??[],summary=nearMessage||(!proof?'待实际画面':'未读取'),k=JSON.stringify([nearReading?.submittedFrame??null,nearFace,summary,rows]);
     if(k!==nearKey){nearValues.replaceChildren();if(rows.length){rows.forEach((r,i)=>{const opt=add('option',signed(r.offsetCm)+' cm · '+r.nm+' nm · 光源 '+r.source,nearValues);opt.value=String(i);opt.setAttribute('title','实际受光面落点 · 台面坐标 ('+r.point.map(signed).join(', ')+') cm · 模型计算');});nearValues.value='0';nearSpeech.textContent='已读取当前受光面的 '+rows.length+' 个模型光线样本';}
      else{const opt=add('option',summary,nearValues);opt.value='';nearValues.value='';nearSpeech.textContent=summary;}
      nearKey=k;
     }
     paintChip(rows,summary);nearValues.disabled=!rows.length;nearValues.setAttribute('data-face',nearFace??'');nearValues.setAttribute('data-submitted-frame',nearReading?String(nearReading.submittedFrame):'');
    }const pKey=JSON.stringify(ps),sKey=JSON.stringify(ps.filter(v=>v[1]==='screen'));
    presetSelect.value=preset;presetSelect.disabled=!ready||!!press;
    if(partsKey!==pKey){parts.replaceChildren();for(const v of model.objects){const opt=add('option',`${names[v.type]} ${v.id}`,parts);opt.value=String(v.id);}partsKey=pKey;}parts.value=String(selected??'');parts.disabled=!ready||!!press;plus.disabled=!ready||!!press||model.objects.length>=E.limits.objects;
    undo.disabled=!ready||!!press||!history.length;remove.disabled=!ready||!!press||!o;reset.disabled=!ready||!!press;
    const next=JSON.stringify([o?.id,keys(o)]);if(stamp!==next){params.replaceChildren();fields.clear();stamp=next;for(const k of keys(o)){const label=add('label','',params);add('span',k==='mode'?'光源类型':(k==='size'?sizeLabels[o.type]:controls[k][0])+(controls[k][1]?' '+controls[k][1]:''),label);const input=add(k==='mode'?'select':'input','',label);input.setAttribute('aria-label',k==='mode'?'光源类型':controls[k][0]);if(k==='mode')for(const [m,txt] of Object.entries({white:'白光',red:'红光',violet:'紫光',fan:'可调光束'})){const opt=add('option',txt,input);opt.value=m;}else{input.type='number';input.min=String(controls[k][2]);input.max=String(controls[k][3]);input.step='any';}
      input.addEventListener('change',()=>{const value=k==='mode'?input.value:input.value.trim()===''?NaN:Number(input.value);if(!command('field',{key:k,value},witness())){input.value=fieldText(chosen(),k);sync();}});fields.set(k,input);}}
    for(const [k,input] of fields){if(d.activeElement!==input||!ready)input.value=fieldText(o,k);if(k==='aperture')input.max=String(o?.size??22);const inactive=k==='size'&&o?.type==='source'&&o.mode==='fan'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]);input.disabled=!ready||!!press||inactive;if(inactive)input.title='张角为 0° 的平行束才可调宽度';else input.removeAttribute?.('title');}
    if(screenKey!==sKey){screen.replaceChildren();for(const v of model.objects.filter(o=>o.type==='screen')){const opt=add('option',`光屏 ${v.id}`,screen);opt.value=String(v.id);}screenKey=sKey;}
    screen.disabled=!ready||!!press||nearId!==null;closer.textContent=nearId!==null?'回原台':'看光屏';closer.setAttribute('aria-pressed',String(nearId!==null));closer.disabled=nearId===null&&(!ready||!!press||!screen.value||!(result?.hits?.some(x=>x.id===+screen.value)));const hits=(result?.hits||[]).filter(x=>x.id===+screen.value);
    const spots=hits.length?hits.map(x=>`${x.nm} nm · ${Number(x.offset.toFixed(3))} cm`).join('；'):'当前光屏未落光点';
    const readDesc=ready&&preset!=='workbench'?observation?.describe?.({result,preset,screenId:+screen.value,selectedId:selected}):null;
    const msg=readDesc?.text?readDesc.text+'\n'+spots:spots;if(live.textContent!==msg)live.textContent=msg;
   }
   screen.addEventListener('change',sync);parent.append(el);ui={element:el,sync};sync();return ui;
  }
  function refresh(){ui?.sync();}
  return freeze({active,visible,safe,activeColliders,begin,end,dispose,invalidate,present,actual,command,pointerDown,pointerMove,pointerEnd,retirePointer,competing,requestNear,closeView,leaveNear,nearId:()=>nearId,nearFace:()=>nearFace,nearReading:()=>nearReading?freeze({screenId:nearReading.screenId,face:nearReading.face,rows:nearReading.rows,submittedFrame:nearReading.submittedFrame,measurement:false,model:true}):null,mountControls,stage,support,holder,root:parent,get state(){return freeze({preset,model:clone(model),selected,result,history:history.length,mode,revision});},isHeld:()=>!!press,receipt:()=>receipt,controls:()=>ui});
 }
 return freeze({install,names,presets,keys});
});
