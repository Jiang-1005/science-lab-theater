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
  let mode='prism',retired=false,session=null,oldVisibility=null,preset='reflection',model=E.normalize(E.presets.reflection()),selected=model.objects[1]?.id??model.objects[0]?.id??null,result=null,history=[],revision=0,receipt=null,press=null,nearId=null,nearMemo=null,ui=null;
  const chosen=()=>model.objects.find(o=>o.id===selected)??null;
  const active=()=>mode==='workbench'&&!retired;
  const fieldText=(o,k)=>{const v=o?.[k];if(k==='angle'&&o&&['glass','prism','slit','lens'].includes(o.type)&&finite(v)){for(let d=0;d<=15;d++){const n=Number(v.toFixed(d));if(((n%360+540)%360)-180===v)return String(n);}}return String(v??'');};
  const visible=()=>active()&&scope();
  const clear=()=>{receipt=null;nearMemo=null;revision++;};
  const invalidate=()=>{clear();retirePointer(true);refresh();};
  function drawModel(){result=stage.apply(model,preset,selected);parent.updateWorldMatrix(true,true);clear();onDirty();refresh();return result;}
  try{drawModel();stage.setVisible(false);support.show(false);}catch(_){support.dispose();stage.dispose();holder.removeFromParent();return null;}
  function snapshots(){return {preset,model:clone(model),selected};}
  function push(s){history.push(s);if(history.length>40)history.shift();}
  function update(value,nextPreset=preset,id=selected,record=true){
   const next=E.normalize(value),nextId=next.objects.some(o=>o.id===id)?id:next.objects[0]?.id??null;
   if(equal(next,model)&&nextPreset===preset&&nextId===selected)return false;
   if(record)push(snapshots());model=next;preset=nextPreset;selected=nextId;
   if(nearId!==null&&!model.objects.some(o=>o.id===nearId&&o.type==='screen'))nearId=null;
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
   if(!active())return false;retirePointer(true);nearId=null;clear();mode='prism';stage.setVisible(false);support.show(false);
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
  function present(w){const f=frameInput(w);if(!f){receipt=null;refresh();return false;}receipt=f;refresh();return true;}
  function actual(w){const r=receipt,f=frameInput(w);return !!(r&&f&&r.revision===f.revision&&r.stageRevision===f.stageRevision&&r.renderer===f.renderer&&r.scene===f.scene&&r.camera===f.camera&&r.gl===f.gl&&r.canvas===f.canvas&&r.frame===f.frame&&r.near===f.near&&surfaceKey(r.rect)===surfaceKey(f.rect)&&r.world.equals(f.world)&&r.lens.equals(f.lens));}
  function applyField(key,value){const o=chosen();if(!o||!keys(o).includes(key)||!receipt||!visible())return false;
   if(key==='mode'){if(!['white','red','violet','fan'].includes(value))return false;}else{const c=controls[key];if(!c||!finite(value)||value<c[2]||value>c[3]||(key==='f'&&Math.abs(value)<1)||(key==='aperture'&&value>o.size))return false;if(o.type==='source'&&key==='size'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]))return false;}
   return update({...model,objects:model.objects.map(v=>v.id===o.id?{...v,[key]:value}:v)});
  }
  function command(action,value,w){
   if(!actual(w)||!visible()||press)return false;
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
  function requestNear(id,w){if(nearId!==null){nearId=null;invalidate();onDirty();return true;}const proposal=near(w,id);if(!proposal)return false;nearId=+id;invalidate();rememberNear(proposal,w.camera,w.rect,w.scene);onDirty();return true;}
  function closeView({camera,rect,scene}={}){
   if(nearId===null||!visible()||!camera||!rect||!scene)return null;parent.updateWorldMatrix(true,true);
   const m=nearMemo;if(m&&m.id===nearId&&m.stageRevision===stage.revision()&&m.scene===scene&&m.width===rect.width&&m.height===rect.height&&m.far===camera.far&&m.root.equals(parent.matrixWorld)&&m.support.equals(support.root.matrixWorld)&&support.root.visible)return m.proposal;
   return rememberNear(stage.nearReceiver(camera,{id:nearId,width:rect.width,height:rect.height,opaqueRoots:[scene],inside:p=>prism.door.classify(p)==='inside'}),camera,rect,scene);
  }
  function leaveNear(){if(nearId===null)return false;nearId=null;invalidate();onDirty();return true;}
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
   const live=add('div','',drawer);live.className='optical-hall-evidence';const nearBack=add('button','回原台');nearBack.type='button';nearBack.className='optical-hall-near-return';nearBack.hidden=true;nearBack.addEventListener('click',()=>{leaveNear();returnFocus();});live.setAttribute('aria-live','polite');
   let stamp='',partsKey='',screenKey='';const fields=new Map();
   function sync(){el.hidden=!visible();if(!active())return;const isNear=nearId!==null;row.hidden=isNear;drawer.hidden=isNear;nearBack.hidden=!isNear;if(isNear)el.setAttribute('data-near','');else el.removeAttribute('data-near');if(isNear&&drawer.contains(d.activeElement))nearBack.focus({preventScroll:true});const ready=!!receipt&&visible(),o=chosen(),ps=model.objects.map(v=>[v.id,v.type]);const pKey=JSON.stringify(ps),sKey=JSON.stringify(ps.filter(v=>v[1]==='screen'));
    presetSelect.value=preset;presetSelect.disabled=!ready||!!press;
    if(partsKey!==pKey){parts.replaceChildren();for(const v of model.objects){const opt=add('option',`${names[v.type]} ${v.id}`,parts);opt.value=String(v.id);}partsKey=pKey;}parts.value=String(selected??'');parts.disabled=!ready||!!press;plus.disabled=!ready||!!press||model.objects.length>=E.limits.objects;
    undo.disabled=!ready||!!press||!history.length;remove.disabled=!ready||!!press||!o;reset.disabled=!ready||!!press;
    const next=JSON.stringify([o?.id,keys(o)]);if(stamp!==next){params.replaceChildren();fields.clear();stamp=next;for(const k of keys(o)){const label=add('label','',params);add('span',k==='mode'?'光源类型':(k==='size'?sizeLabels[o.type]:controls[k][0])+(controls[k][1]?' '+controls[k][1]:''),label);const input=add(k==='mode'?'select':'input','',label);input.setAttribute('aria-label',k==='mode'?'光源类型':controls[k][0]);if(k==='mode')for(const [m,txt] of Object.entries({white:'白光',red:'红光',violet:'紫光',fan:'可调光束'})){const opt=add('option',txt,input);opt.value=m;}else{input.type='number';input.min=String(controls[k][2]);input.max=String(controls[k][3]);input.step='any';}
      input.addEventListener('change',()=>{const value=k==='mode'?input.value:input.value.trim()===''?NaN:Number(input.value);if(!command('field',{key:k,value},witness())){input.value=fieldText(chosen(),k);sync();}});fields.set(k,input);}}
    for(const [k,input] of fields){if(d.activeElement!==input||!ready)input.value=fieldText(o,k);if(k==='aperture')input.max=String(o?.size??22);const inactive=k==='size'&&o?.type==='source'&&o.mode==='fan'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]);input.disabled=!ready||!!press||inactive;if(inactive)input.title='张角为 0° 的平行束才可调宽度';else input.removeAttribute?.('title');}
    if(screenKey!==sKey){screen.replaceChildren();for(const v of model.objects.filter(o=>o.type==='screen')){const opt=add('option',`光屏 ${v.id}`,screen);opt.value=String(v.id);}screenKey=sKey;}
    screen.disabled=!ready||!!press||nearId!==null;closer.textContent=nearId!==null?'回原台':'看光屏';closer.setAttribute('aria-pressed',String(nearId!==null));closer.disabled=nearId===null&&(!ready||!!press||!screen.value||!(result?.hits?.some(x=>x.id===+screen.value)));const hits=(result?.hits||[]).filter(x=>x.id===+screen.value);
    const spots=hits.length?hits.map(x=>`${x.nm} nm · ${Number(x.offset.toFixed(3))} cm`).join('；'):'当前光屏未落光点';
    const read=ready&&preset!=='workbench'?observation?.describe?.({result,preset,screenId:+screen.value,selectedId:selected}):null;
    const msg=read?.text?read.text+'\n'+spots:spots;if(live.textContent!==msg)live.textContent=msg;
   }
   screen.addEventListener('change',sync);parent.append(el);ui={element:el,sync};sync();return ui;
  }
  function refresh(){ui?.sync();}
  return freeze({active,visible,safe,activeColliders,begin,end,dispose,invalidate,present,actual,command,pointerDown,pointerMove,pointerEnd,retirePointer,competing,requestNear,closeView,leaveNear,nearId:()=>nearId,mountControls,stage,support,holder,root:parent,get state(){return freeze({preset,model:clone(model),selected,result,history:history.length,mode,revision});},isHeld:()=>!!press,receipt:()=>receipt,controls:()=>ui});
 }
 return freeze({install,names,presets,keys});
});
