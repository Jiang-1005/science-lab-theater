/* Virtual classroom display of the existing ideal teaching model.
 * Original simulation controls and calculated-model observations only; no real device operation. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTransformerHallDisplay=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...v)=>v.every(Number.isFinite),same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),
 visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;},defaultPose=()=>({azimuth:0,elevation:24});
function install({T,world,circuit,donor,core,orbit,renderer,root,canvas,scope,retireCircuit,returnFocus}={}){
 if(!T?.OrthographicCamera||!world?.isScene||!circuit?.station||!donor?.buildApparatus||!core?.initial||!orbit?.turn||
    renderer?.domElement!==canvas||typeof scope!=='function'||typeof retireCircuit!=='function'||typeof returnFocus!=='function')return null;
 const table=circuit.root,board=table?.getObjectByName('Original series board coordinate scale'),inlay=table?.getObjectByName('Inset nonconductive board'),
  d=root?.ownerDocument,main=root?.parentElement,V=(...x)=>new T.Vector3(...x);
 if(!table?.isGroup||board?.parent!==table||inlay?.parent!==table||!d||!main)return null;
 let q=core.initial();if(!q?.ok)return null;
 const recordLimit=32;let records=[],recordEpoch=0,recordIntent=null,recordMessage='',historyOpen=false,clearArmed=false;
 const mount=new T.Group(),datum=new T.Group();mount.name='transformer | read-only display cradle';datum.name='transformer | original teaching model datum';datum.scale.setScalar(.075);mount.add(datum);
 const owned=new Set(),proofs=new Map(),originalInk=new Map();
 let model=null,active=false,image=false,disposed=false,boardWas=true,pose=defaultPose(),held=null,pending=null,receipt=null,queued=null,finder=null;
 const node=(tag,id,txt)=>{const e=d.createElement(tag);if(id)e.id=id;if(txt!=null)e.textContent=txt;return e;};
 const button=(id,txt,fn)=>{const b=node('button',id,txt);b.type='button';b.addEventListener('click',fn);return b;};
 const entry=button('transformer-display-entry','观察变压器',()=>enter()),panel=node('section','transformer-display-controls');
 panel.setAttribute('aria-label','变压器，虚拟模型观察、设置与记录');const caption=node('strong',null,'变压器 · 虚拟模型'),nav=node('div');
 const views=[['front','正面'],['top','俯视'],['bottom','底视']].map(([k,t])=>button('transformer-display-'+k,t,()=>setView(k)));
 const leave=button('transformer-display-return','返回电路台',()=>suspend(true));nav.append(...views,leave);
 const setup=node('div','transformer-display-setup'),hint=node('small','transformer-display-guide');hint.setAttribute('aria-live','polite');
 const fields=[];for(const [key,title,unit] of [['n1','原匝','匝'],['n2','副匝','匝'],['u1','输入',' V']]){
  const label=node('label',null,title),select=node('select','transformer-display-'+key);select.setAttribute('aria-label',title);
  for(const value of core.limits[key]){const o=node('option',null,String(value)+unit);o.value=String(value);select.append(o);}
  label.append(select);setup.append(label);fields.push({key,select});select.addEventListener('change',()=>request({[key]:select.value}));
 }
 const power=button('transformer-display-power','',()=>request({powered:!q.params.powered}));power.setAttribute('role','switch');setup.append(power);
 const recordBar=node('div','transformer-display-record-bar'),save=button('transformer-display-save','记一组',e=>saveRecord(e)),show=button('transformer-display-history-toggle','记录 0/32',()=>toggleHistory());
 show.setAttribute('aria-expanded','false');show.setAttribute('aria-controls','transformer-display-history');recordBar.append(hint,save,show);
 const history=node('section','transformer-display-history');history.hidden=true;history.setAttribute('aria-label','理想空载模型计算记录，非实测');
 const historyHeader=node('div'),historyTitle=node('strong','transformer-display-history-title','模型计算记录 · 非实测'),historyClose=button('transformer-display-history-close','关闭',()=>closeHistory(true));historyHeader.append(historyTitle,historyClose);
 const historyText=node('small','transformer-display-history-summary',''),list=node('ol','transformer-display-history-list'),historyFoot=node('div'),erase=button('transformer-display-history-clear','清空记录',()=>armClear()),confirm=button('transformer-display-history-confirm','确认清空',()=>clearRecords()),cancel=button('transformer-display-history-cancel','取消',()=>cancelClear());
 confirm.hidden=cancel.hidden=true;historyFoot.append(erase,confirm,cancel);history.append(historyHeader,historyText,list,historyFoot);
 panel.append(caption,nav,setup,recordBar,history);entry.hidden=panel.hidden=true;main.append(entry,panel);
 save.addEventListener('pointerdown',e=>armRecord(e,'pointer'));save.addEventListener('pointerup',e=>releaseRecord(e,'pointer'));save.addEventListener('pointercancel',invalidateRecordIntent);save.addEventListener('lostpointercapture',()=>{if(recordIntent?.source==='pointer'&&!recordIntent.released)invalidateRecordIntent();});
 save.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')armRecord(e,'keyboard');});save.addEventListener('keyup',e=>{if(e.key===' ')releaseRecord(e,'keyboard');});save.addEventListener('blur',invalidateRecordIntent);
 renderHistory();
 function mounted(){return table.parent&&board.parent===table&&inlay.parent===table&&world.getObjectById(table.id)===table&&visible(table)&&
  (!active||mount.parent===table&&datum.parent===mount&&model?.root.parent===datum&&visible(mount));}
 function eligible(){const s=scope();return !disposed&&mounted()&&s.eligible&&s.renderer===renderer&&s.scene===world&&s.focused!==false&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving;}
 const rect=e=>{const r=e?.getBoundingClientRect?.();return r&&finite(r.left,r.top,r.width,r.height)&&r.width>0&&r.height>0?{left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}:null;},
 rectKey=r=>[r.left,r.top,r.width,r.height].join('|');
 function surface(requireActive=true){
  if(d.hidden||d.visibilityState==="hidden"||requireActive&&(!active||!eligible())||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||
     renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
  const r=rect(root),c=rect(canvas),p=rect(panel),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight,v=d.defaultView?.visualViewport;
  if(!r||!c||rectKey(r)!==rectKey(c)||r.width<90||r.height<90||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(frame)||!finite(w,h)||w<=0||h<=0||v&&(v.scale!==1||v.offsetLeft||v.offsetTop))return null;
  return {r,p,gl,frame,w,h,key:[rectKey(r),requireActive&&p?rectKey(p):'',w,h].join('|')};
 }
 function clear(){pending=receipt=null;queued=null;recordEpoch++;}
 function retire(){const x=held;held=null;finder=null;if(x)try{if(root.hasPointerCapture(x.id))root.releasePointerCapture(x.id);}catch(_){}clear();}
 function cameraPose(c){return [...c.matrixWorld.elements,...c.projectionMatrix.elements];}
 function valid(){const s=surface(),p=receipt;return !!(s&&p&&!queued&&p.plan.solution===q&&model.current(p.plan)&&p.surface.key===s.key&&p.surface.gl===s.gl&&p.surface.frame===s.frame&&same(p.pose,cameraPose(p.cam)));}
 function meters(p,s,blocking=false,requireInk=blocking){
  if(!p?.front||!model.current(p.plan))return false;
  if(blocking){for(let e=canvas;e&&e!==d;e=e.parentElement){const style=d.defaultView?.getComputedStyle?.(e);if(!style||style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)<.98)return false;}}
  const solution=p.plan.solution,external=[];
  if(blocking){world.updateMatrixWorld(true);world.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry?.attributes?.position?.count||!o.layers.test(p.cam.layers))return;
   external.push(o);
  });}
  for(const side of ['primary','secondary']){
   const m=model.root.getObjectByName('transformer-'+side+'-display'),u=m?.userData;
   if(!m||!visible(m)||!p.submitted.has(m)||u.volts!==solution[side+'Rms']||u.voltsExact!==solution[side+'RmsExact']||u.powered!==solution.params.powered||u.turns!==solution.params[side==='primary'?'n1':'n2'])return false;
   const tex=m.material?.map;if(requireInk&&(!tex?.isCanvasTexture||tex.version<2||!(tex.image?.width>0&&tex.image?.height>0)||m.material.visible===false||m.material.colorWrite===false||m.material.opacity<.999))return false;
   const b=m.geometry.boundingBox;if(!b)return false;const mid=b.getCenter(V()),size=b.getSize(V());
   for(const [a,b] of [[0,0],[-.39,-.36],[.39,-.36],[-.39,.36],[.39,.36]]){
    const target=m.localToWorld(mid.clone().add(V(size.x*a,size.y*b,0))),pt=target.clone().project(p.cam);
    if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>=1||!onCanvas(s.r.left+(pt.x+1)*s.r.width*.5,s.r.top+(1-pt.y)*s.r.height*.5,s))return false;
    if(blocking){const ray=new T.Raycaster();ray.setFromCamera({x:pt.x,y:pt.y},p.cam);ray.near=p.cam.near;ray.far=p.cam.far;
     const hit=ray.intersectObject(m,false)[0];if(!hit)return false;ray.far=hit.distance-1e-6;
     if(ray.intersectObjects(external,false).some(solid))return false;
    }
   }
  }
  return true;
 }
 function solid(h){const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&visible(o)&&m?.visible!==false&&m?.colorWrite!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&!m?.transparent&&m?.opacity>=.999;}
 function canEdit(blocking=false){const s=surface();return !!(!historyOpen&&s&&valid()&&meters(receipt,s,blocking,true));}
 function inkReceiptCurrent(p){if(!p?.recordInk)return false;for(const side of ['primary','secondary']){const m=model.root.getObjectByName('transformer-'+side+'-display'),snap=p.recordInk.get(m),original=originalInk.get(m),u=m?.userData,tex=m?.material?.map;if(!m||!snap||!original||original.parent!==m.parent||original.material!==m.material||original.texture!==tex||original.geometry!==m.geometry||snap.material!==m.material||snap.texture!==tex||snap.version!==tex?.version||snap.image!==tex?.image||snap.geometry!==m.geometry||snap.geometryVersion!==m.geometry?.attributes?.position?.version||!same(snap.reading,[u.volts,u.voltsExact,u.powered,u.turns]))return false;m.updateWorldMatrix(true,false);if(!same(original.local,m.matrix.elements)||!same(snap.matrix,m.matrixWorld.elements))return false;}return true;}
 function canRecord(blocking=false){return !held&&canEdit(blocking)&&inkReceiptCurrent(receipt);}
 function equalSettings(a,b){return !!(a&&b&&['n1','n2','u1','powered'].every(k=>a.params[k]===b.params[k]));}
 function invalidateRecordIntent(){if(recordIntent)recordIntent.invalid=true;}
 function armRecord(e,source){
  // A native button press can straddle a geometry/parameter transition.
  // Keep its original observation, not merely whichever solution exists
  // when a delayed click reaches the handler.
  const s=surface(),p=receipt;
  const ok=!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.repeat&&finite(e.timeStamp)&&s&&canRecord(true)&&records.length<recordLimit&&
   (source==='keyboard'||e.isPrimary===true&&e.button===0&&e.buttons===1&&finite(e.pointerId)&&['mouse','touch','pen'].includes(e.pointerType));
  recordIntent={source,invalid:!ok,q,epoch:recordEpoch,stamp:e.timeStamp,id:e.pointerId,pointerType:e.pointerType,nativeKey:e.key,released:source==='keyboard'&&e.key==='Enter',key:s?.key,gl:s?.gl,pose:p?.pose};
 }
 function releaseRecord(e,source){const i=recordIntent;if(!i||i.source!==source)return;
  if(i.invalid||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!finite(e.timeStamp)||e.timeStamp<i.stamp||
    (source==='pointer'?e.pointerId!==i.id||e.pointerType!==i.pointerType||e.isPrimary!==true||e.button!==0||e.buttons!==0:e.key!==i.nativeKey)){i.invalid=true;return;}
  i.released=true;i.stamp=e.timeStamp;
 }
 function recordActivation(e){
  const intent=recordIntent;recordIntent=null;
  if(e?.defaultPrevented||e?.isComposing||e?.altKey||e?.ctrlKey||e?.metaKey||e?.shiftKey)return false;
  if(!canRecord(true))return false;const s=surface(),p=receipt;
  if(intent){if(intent.invalid||!intent.released||intent.q!==q||intent.epoch!==recordEpoch||intent.key!==s.key||intent.gl!==s.gl||!same(intent.pose,p.pose)||!finite(e?.timeStamp)||e.timeStamp<intent.stamp)return false;
   if(intent.source==='pointer'){if(!(e.detail>0)||finite(e.pointerId)&&e.pointerId>=0&&e.pointerId!==intent.id||e.pointerType&&e.pointerType!==intent.pointerType)return false;}else if(e.detail!==0)return false;
   return true;
  }
  // Screen-reader/native semantic button activation can arrive with no
  // pointer or keyboard press. A raw pointer click cannot claim that path.
  return e?.detail===0;
 }
 function saveRecord(e){
  if(!recordActivation(e)){if(active&&!historyOpen)recordMessage='当前画面未确认，未记录';updateNav();return false;}
  if(records.length>=recordLimit){recordMessage='记录已满，保留已有各组';updateNav();return false;}
  if(equalSettings(records.at(-1),q)){recordMessage='与上次相同，保留原记录';updateNav();return false;}
  const saved=core.capture(q);if(!saved?.ok||saved.record!==q){recordMessage='当前模型未确认，未记录';updateNav();return false;}
  // Capture the original immutable model solution only. No independent
  // calculation, measured-hardware claim, storage or science mutation.
  records=[...records,saved.record];recordMessage='已记第 '+records.length+' 组';renderHistory();updateNav();return true;
 }
 function shown(v,exact){if(String(v)===exact)return exact+' V';const rounded=Number(v.toFixed(2));return exact+' V（'+(rounded===v?'':'约 ')+rounded+' V）';}
 function renderHistory(){
  const count=records.length;show.textContent='记录 '+count+'/'+recordLimit;
  historyText.textContent=count?'共 '+count+' 组 · 上限 '+recordLimit+'，不覆盖已有记录':'暂无记录。正面两块仪表完整显示后可记录。';
  const rows=records.map((q,i)=>{const row=node('li');row.setAttribute('data-observation',String(i+1));
   const state=node('strong',null,'第 '+(i+1)+' 组 · 虚拟电源 '+(q.params.powered?'开':'关')),
    condition=node('span',null,'原匝 '+q.params.n1+' 匝 · 副匝 '+q.params.n2+' 匝 · 输入设定 '+q.params.u1+' V'),
    reading=node('span',null,'原侧有效值 '+shown(q.primaryRms,q.primaryRmsExact)+' · 副侧有效值 '+shown(q.secondaryRms,q.secondaryRmsExact)),
    ratio=node('small',null,'匝数比（副/原） '+q.turns.ratioExact+(q.voltageEvidence?'':' · 断开状态，不作匝数对照'));
   row.append(state,condition,reading,ratio);return row;});list.replaceChildren(...rows);syncClear();
 }
 function syncClear(){erase.disabled=!records.length||clearArmed;confirm.hidden=cancel.hidden=!clearArmed;}
 function toggleHistory(){if(historyOpen){closeHistory(true);return;}if(!active||!eligible())return;retire();historyOpen=true;clearArmed=false;history.hidden=false;show.setAttribute('aria-expanded','true');syncClear();fitHistory();historyClose.focus({preventScroll:true});updateNav();}
 function closeHistory(refocus=false){if(!historyOpen)return false;retire();historyOpen=false;clearArmed=false;history.hidden=true;show.setAttribute('aria-expanded','false');syncClear();if(refocus)show.focus({preventScroll:true});if(active)updateNav();return true;}
 function armClear(){if(!historyOpen||!active||!eligible()||!records.length)return;clearArmed=true;syncClear();confirm.focus({preventScroll:true});}
 function cancelClear(){if(!historyOpen)return;clearArmed=false;syncClear();erase.focus({preventScroll:true});}
 function clearRecords(){if(!historyOpen||!active||!eligible()||!clearArmed||!records.length)return false;records=[];clearArmed=false;recordMessage='已清空模型记录';renderHistory();historyClose.focus({preventScroll:true});return true;}
 function request(claim){
  if(!canEdit(true)){updateNav();return false;}
  const n=core.solve({...q.params,...claim});if(!n.ok){updateNav();return false;}
  retire();if(Object.keys(q.params).every(k=>q.params[k]===n.params[k])){updateNav();return true;}
  // A current, visible two-meter image can request **one** original model
  // change. Only its subsequent actually submitted image owns the new state.
  recordMessage='';queued={from:q,to:n};updateNav();return true;
 }
 function updateNav(){
  if(finder&&!finderCurrent(finder,false))finder=null;
  const can=!active&&!image&&eligible()&&!!circuit.state?.()&&!!surface(false);
  if(!can&&d.activeElement===entry&&!active)returnFocus();
  entry.hidden=!can;entry.disabled=!can;panel.hidden=!active;for(const b of views)b.disabled=historyOpen||!valid();
  const edit=canEdit();for(const {key,select} of fields){const value=String(q.params[key]);if(select.value!==value)select.value=value;if(select.disabled===edit)select.disabled=!edit;}
  if(power.disabled===edit)power.disabled=!edit;const checked=String(q.params.powered),label=q.params.powered?'虚拟电源：开':'虚拟电源：关';if(power.getAttribute('aria-checked')!==checked)power.setAttribute('aria-checked',checked);if(power.textContent!==label)power.textContent=label;
  const ready=canRecord();if(!ready)invalidateRecordIntent();if(save.disabled===(ready&&records.length<recordLimit))save.disabled=!(ready&&records.length<recordLimit);
  show.disabled=!active||!eligible();
  const text=historyOpen?'查看记录中':queued?'等待当前仪表画面':held?'结束当前操作再记录':edit?(records.length>=recordLimit?'已满，保留原记录':recordMessage):active?receipt?.front?'两块仪表未完整呈现':'正面仪表完整显示后可记录':'';
  if(hint.textContent!==text)hint.textContent=text;
 }
 function disposeModel(){for(const [o,orig] of proofs)o.onAfterRender=orig;proofs.clear();originalInk.clear();model?.destroy();model=null;
  for(const o of [...mount.children])if(o!==datum)o.removeFromParent();
  for(const o of owned)o.dispose?.();owned.clear();mount.removeFromParent();}
 // The open supports here are virtual display geometry, not a physical
 // transformer construction. They keep the original four model feet seated
 // on the existing desk while leaving its real central underside accessible.
 function localBox(o){const b=new T.Box3().setFromObject(o,true),r=new T.Box3();for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])r.expandByPoint(table.worldToLocal(V(x,y,z)));return r;}
 function makeCradle(){
  const base=localBox(inlay),lift=.70,top=base.max.y+lift;
  // The existing model's full horizontal diagonal and a slanted close
  // orthographic viewing plane need a genuinely open eye-level display bay.
  // This is museum scene geometry only; the original desk remains untouched.
  datum.position.y=top+.52*datum.scale.x;
  model=donor.buildApparatus(T,{parent:datum,document:d,orbit,maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1});
  if(!model||!model.prepare({solution:q,view:'front',camera:defaultPose()},{width:400,height:300}))return false;
  for(const side of ['primary','secondary']){const m=model.root.getObjectByName('transformer-'+side+'-display');if(m){m.updateMatrix();originalInk.set(m,{parent:m.parent,material:m.material,texture:m.material?.map,geometry:m.geometry,local:[...m.matrix.elements]});}}
  table.updateWorldMatrix(true,true);
  const b=localBox(model.root);
  if(b.min.x<base.min.x||b.max.x>base.max.x||b.min.z<base.min.z||b.max.z>base.max.z||Math.abs(b.min.y-top)>1e-6)return false;
  const feet=[];model.root.traverse(o=>{if(o.name==='transformer-chassis-foot')feet.push(o);});if(feet.length!==4)return false;
  const mat=(color,roughness,metalness)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});owned.add(m);return m;};
  const soft=mat(0x445b50,.86,.08),steel=mat(0x9db5b3,.38,.45),cap=mat(0x59786c,.72,.16);
  function disk(name,x,y,z,r,h,m){const g=new T.CylinderGeometry(r,r,h,40),o=new T.Mesh(g,m);owned.add(g);o.name=name;o.position.set(x,y,z);mount.add(o);return o;}
  const ends=[[],[]];
  for(const f of feet){
   const b=localBox(f),c=b.getCenter(V()),half=.032;
   ends[c.x<0?0:1].push(c.clone());if(Math.abs(b.min.y-top)>1e-6||c.x-half<base.min.x||c.x+half>base.max.x||c.z-half<base.min.z||c.z+half>base.max.z)return false;
   disk('transformer | virtual display floor pad',c.x,base.max.y+.011,c.z,.032,.022,soft);
   disk('transformer | open display post',c.x,(base.max.y+.022+top-.024)*.5,c.z,.024,lift-.046,steel);
   disk('transformer | actual foot contact pad',c.x,top-.012,c.z,.032,.024,cap);
  }
  // Two low decorative base links physically join the virtual end
  // supports below the observation bay. No mid-plane, real deck or
  // invisible pad masking the central model underside.
  for(const side of ends){
   if(side.length!==2)return false;
   const [a,b]=side,g=new T.BoxGeometry(.027,.015,Math.abs(a.z-b.z)+.018),m=new T.Mesh(g,soft);
   owned.add(g);m.name='transformer | low open display link';m.position.set((a.x+b.x)*.5,base.max.y+.017,(a.z+b.z)*.5);mount.add(m);
  }
  return true;
 }
 // The exact catalogue mode is available only at the original circuit
 // seat. The modal itself may retire the current circuit frame: queue
 // one intention and require the very next shared ordinary draw.
 function finderAvailable(){
  const s=scope();return !active&&!image&&!finder&&!held&&!disposed&&mounted()&&board.visible&&
   s.finderEligible===true&&s.renderer===renderer&&s.scene===world&&s.focused!==false&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving&&!!surface(false);
 }
 function requestFinder(){
  if(!finderAvailable()||!eligible())return false;
  const s=surface(false),t=scope();if(!s||!Array.isArray(t.seat))return false;
  finder={gl:s.gl,key:s.key,frame:s.frame,seat:[...t.seat],q};return true;
 }
 function finderCurrent(f,after){
  const s=surface(false),t=scope();
  return !!(s&&f&&!active&&!image&&!held&&eligible()&&board.visible&&f.q===q&&f.gl===s.gl&&f.key===s.key&&same(f.seat,t.seat)&&
    (after?s.frame>f.frame:s.frame===f.frame));
 }
 function cancelFinder(){finder=null;}
 function finishFinder(presented,beforeFrame){
  const f=finder;finder=null;
  return !!(f&&presented&&beforeFrame===f.frame&&finderCurrent(f,true)&&circuit.state?.()&&enter());
 }
 function enter(){
  if(active||image||!eligible()||!circuit.state?.()||!surface(false))return false;
  retire();boardWas=board.visible;if(!boardWas)return false;
  table.add(mount);table.updateWorldMatrix(true,true);
  if(!model){try{if(!makeCradle()){disposeModel();return false;}}catch(e){disposeModel();return false;}}
  if(!model||model.root.parent!==datum){disposeModel();return false;}
  retireCircuit();board.visible=false;active=true;image=true;pose=defaultPose();
  root.classList.add('transformer-display-near');entry.hidden=entry.disabled=true;panel.hidden=false;returnFocus();updateNav();return true;
 }
 function suspend(refocus=false){
  cancelFinder();if(!active&&!held)return false;
  closeHistory();retire();active=false;mount.removeFromParent();if(board.parent===table)board.visible=boardWas;
  root.classList.remove('transformer-display-near');panel.hidden=true;entry.hidden=entry.disabled=true;
  if(refocus)returnFocus();return true;
 }
 function fitHistory(){if(!historyOpen)return;const s=surface(),a=s&&area(s);if(a){const value=a.h+'px';if(history.style.maxHeight!==value)history.style.maxHeight=value;}}
 function adjustLayout(){retire();if(active){fitHistory();updateNav();}}
 function ordinaryDraw(){if(!active){image=false;updateNav();}}
 function area(s){const r=s.r,p=s.p,bar=rect(main.querySelector('.topbar'));if(!p)return null;
  const l=9,t=bar?Math.max(9,Math.ceil(bar.bottom-r.top+6)):9,right=r.width-9,b=Math.min(r.height-9,Math.floor(p.top-r.top-7));
  return right-l>=90&&b-t>=84?{l,t,right,b,w:right-l,h:b-t}:null;}
 function eye(plan,s,a){
  const c=plan.camera.clone(),f=c.getWorldDirection(V());let nearest=Infinity;
  model.root.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position?.count)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const b=o.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
    nearest=Math.min(nearest,o.localToWorld(V(x,y,z)).sub(c.position).dot(f));});
  if(!Number.isFinite(nearest))return null;c.position.addScaledVector(f,Math.max(0,nearest-.065));
  // The original solid tabletop remains below the close underside eye.
  if(c.position.y<=new T.Box3().setFromObject(inlay,true).max.y+.008)return null;
  const ux=(c.right-c.left)/a.w,uy=(c.top-c.bottom)/a.h;
  c.left-=a.l*ux;c.right=c.left+s.r.width*ux;c.top+=a.t*uy;c.bottom=c.top-s.r.height*uy;c.near=.005;c.far=3;
  c.updateMatrixWorld(true);c.updateProjectionMatrix();return c;
 }
 function bind(){model.root.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position?.count||proofs.has(o))return;const before=o.onAfterRender;proofs.set(o,before);
  o.onAfterRender=function(display,scene,eye,...args){before?.call(this,display,scene,eye,...args);if(pending&&display===renderer&&scene===world&&eye===pending.cam&&model.current(pending.plan)){pending.submitted.add(o);if(o.name==='transformer-primary-display'||o.name==='transformer-secondary-display'){const material=args[1]??o.material,tex=material?.map,u=o.userData;if(material===o.material&&tex?.isCanvasTexture)pending.recordInk.set(o,{material,texture:tex,version:tex.version,image:tex.image,geometry:o.geometry,geometryVersion:o.geometry?.attributes?.position?.version,matrix:[...o.matrixWorld.elements],reading:[u.volts,u.voltsExact,u.powered,u.turns]});}}};});}
 function prepare(){
  if(!active)return null;const s=surface(),a=s&&area(s);if(!s||!a){suspend();return null;}
  const plan=model.prepare({solution:queued?.to??q,view:'orbit',camera:{...pose,zoom:1}},{width:a.w,height:a.h});const cam=plan&&eye(plan,s,a);
  if(!cam){suspend();return null;}bind();const sight=orbit.angles(pose),front=Math.abs(sight.azimuth)<1e-8&&Math.abs(sight.elevation-24)<1e-8;
  const p={plan,cam,surface:s,pose:cameraPose(cam),front,submitted:new Set(),recordInk:new Map()};pending=p;return p;
 }
 function onCanvas(x,y,s){if(!finite(x,y)||x<s.r.left||y<s.r.top||x>=s.r.right||y>=s.r.bottom)return false;const layer=d.elementFromPoint?.(x,y);return layer===canvas||layer===root;}
 function present(p){
  const s=surface();if(!s||pending!==p||!model.current(p.plan)||s.key!==p.surface.key||s.gl!==p.surface.gl||s.frame<=p.surface.frame||
    !same(p.pose,cameraPose(p.cam))||!(renderer.info?.render?.triangles>0)||!p.submitted.size){retire();updateNav();return false;}
  function inFrame(o){if(!visible(o)||!o.geometry?.attributes?.position?.count)return false;const b=o.geometry.boundingBox;if(!b)return false;
   const x=o.localToWorld(b.getCenter(V())).project(p.cam);return Math.abs(x.z)<1&&onCanvas(s.r.left+(x.x+1)*s.r.width*.5,s.r.top+(1-x.y)*s.r.height*.5,s);}
  if(![...p.submitted].some(inFrame)||p.front&&!meters(p,s,!!queued)){retire();updateNav();return false;}
  if(queued){if(!p.front||queued.from!==q||queued.to!==p.plan.solution){retire();updateNav();return false;}q=queued.to;queued=null;}
  receipt={...p,surface:s};pending=null;updateNav();return true;
 }
 function setView(k){if(historyOpen||!valid())return false;retire();pose=k==='top'?{azimuth:0,elevation:90}:k==='bottom'?{azimuth:0,elevation:-90}:defaultPose();returnFocus();updateNav();return true;}
 function rotate(dx,dy){pose=orbit.turn(pose,dx,dy);clear();}
 function rayFor(e,s,p=receipt){const ray=new T.Raycaster();ray.setFromCamera({x:(e.clientX-s.r.left)*2/s.r.width-1,y:1-(e.clientY-s.r.top)*2/s.r.height},p.cam);ray.near=p.cam.near;ray.far=p.cam.far;return ray;}
 function plain(e){return !e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.defaultPrevented&&!e.isComposing;}
 function modelControl(e,s){
  if(!plain(e)||!canEdit())return null;const p=receipt,ray=rayFor(e,s,p),plan=p.plan;
  const powerHit=model.pickPower(ray,plan),grip=powerHit?null:model.pickTurnsGrip(ray,plan,p.cam,s.r),dial=powerHit||grip?null:model.pickSelector(ray,plan);
  if(!powerHit&&!grip&&dial==null)return null;
  // Reject external object occlusion; the shared API itself tests actual
  // model mesh occlusion, while this host owns the remainder of the world.
  const hit=ray.intersectObject(model.root,true).find(solid);if(!hit)return null;
  const worldMeshes=[];world.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count&&o.layers.test(p.cam.layers))worldMeshes.push(o);});
  ray.far=hit.distance-1e-6;if(ray.intersectObjects(worldMeshes,false).some(solid))return null;
  if(!canEdit(true))return null;
  if(powerHit)return {kind:'power',wanted:powerHit.powered,lease:q,pose:p.pose};
  if(grip)return {kind:'grip',grip,from:(q.params[grip.key]-100)/50,lease:q,pose:p.pose};
  const i=core.limits.u1.indexOf(q.params.u1);return {kind:'dial',index:i,travel:i,last:dial,lease:q,pose:p.pose};
 }
 function pointerDown(e){
  if(finder)cancelFinder();
  if(!active)return image;if(historyOpen)return true;if(held){if(e.pointerId!==held.id)retire();return true;}const s=surface();
  if(!s||!valid()||!onCanvas(e.clientX,e.clientY,s)||e.isPrimary!==true||!['mouse','touch','pen'].includes(e.pointerType)||e.button!==0||e.buttons!==1||!finite(e.pointerId,e.timeStamp))return true;
  const control=modelControl(e,s);if(control?.grip?.locked||control?.kind==='power'&&typeof control.wanted!=='boolean')return true;
  try{root.focus({preventScroll:true});root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
  held={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,stamp:e.timeStamp,key:s.key,gl:s.gl,control};return true;
 }
 function owns(e,g,up=false){const s=surface();let cap=false;try{cap=root.hasPointerCapture(g.id);}catch(_){}return held===g&&cap&&s&&s.key===g.key&&s.gl===g.gl&&e.pointerId===g.id&&e.pointerType===g.type&&e.isPrimary===true&&finite(e.clientX,e.clientY,e.timeStamp)&&e.timeStamp>=g.stamp&&e.buttons===(up?0:1)&&onCanvas(e.clientX,e.clientY,s);}
 function controlSample(e,g,up){
  const c=g.control,p=receipt,s=surface();if(!plain(e)||!s||!canEdit()||c.lease!==q||!same(c.pose,p.pose))return false;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;g.stamp=e.timeStamp;
  if(c.kind==='power'){
   if(Math.hypot(dx,dy)>5)return false;
   if(up){const current=modelControl(e,s);if(current?.kind!=='power'||current.wanted!==c.wanted)return false;request({powered:c.wanted});}
  }else if(c.kind==='grip'){
   if(q.params.powered)return false;const step=c.grip.deltaPixels(dx,dy);if(step==null)return false;
   const j=Math.max(0,Math.min(core.limits[c.grip.key].length-1,c.from+step));
   if(up&&Math.hypot(dx,dy)>=2.3&&Math.abs(j-c.from)>=.59)request({[c.grip.key]:core.limits[c.grip.key][Math.round(j)]});
  }else{
   const a=model.selectorCoords(rayFor(e,s,p),p.plan);if(a==null){c.reacquire=true;return !up;}
   if(c.reacquire){c.last=a;c.reacquire=false;return true;}
   const delta=Math.atan2(Math.sin(a-c.last),Math.cos(a-c.last));c.last=a;
   if(Math.abs(delta)<=5*Math.PI/6)c.travel=Math.max(0,Math.min(core.limits.u1.length-1,c.travel+delta/(55*Math.PI/180)));
   if(Math.hypot(dx,dy)>=2)c.travelled=true;
   if(up&&c.travelled&&Math.abs(c.travel-c.index)>=.58)request({u1:core.limits.u1[Math.round(c.travel)]});
  }
  return true;
 }
 function sample(e,g,up=false){if(!owns(e,g,up))return false;if(g.control)return controlSample(e,g,up);const dx=e.clientX-g.x,dy=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;g.stamp=e.timeStamp;if(dx||dy)rotate(-dx*.5,dy*.4);return true;}
 function pointerMove(e){const g=held;if(!g)return active||image;if(e.pointerId!==g.id)return true;if(e.pointerType!==g.type||e.timeStamp<g.stamp)return true;if(!sample(e,g))retire();return true;}
 function pointerEnd(e,type){const g=held;if(!g)return active||image;if(e.pointerId!==g.id)return true;
  if(type==='lostpointercapture'){try{if(root.hasPointerCapture(g.id))return true;}catch(_){}retire();return true;}
  if(e.pointerType!==g.type||e.timeStamp<g.stamp)return true;if(type==='pointerup'&&e.button===0)sample(e,g,true);if(held===g)retire();return true;}
 function secondContact(e){if(held&&e.pointerId!==held.id){retire();return true;}return false;}
 function key(e){if(finder&&!e.defaultPrevented&&!e.isComposing)cancelFinder();if(!active&&!image)return false;const ownsPanel=!!(e.target&&panel.contains(e.target));if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return ownsPanel;
  const k=String(e.key||'').toLowerCase();if(k==='escape'&&!e.shiftKey){if(historyOpen)closeHistory(true);else if(held)retire();else if(active)suspend(true);e.preventDefault();return true;}
  if(ownsPanel)return true; // Preserve native control default; never hand its keys to the old walking scene.
  if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
  if(!['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown','home','+','=','-',' '].includes(k))return false;e.preventDefault();if(!active||historyOpen||!valid()||held)return true;
  const n=e.shiftKey?30:15,axis={arrowleft:[n,0],arrowright:[-n,0],arrowup:[0,n],arrowdown:[0,-n]};
  if(k==='home')setView('front');else if(axis[k])rotate(...axis[k]);return true;
 }
 function dispose(){if(disposed)return;suspend();disposed=true;disposeModel();entry.remove();panel.remove();}
 return F({enter,suspend,adjustLayout,ordinaryDraw,updateNav,prepare,present,key,pointerDown,pointerMove,pointerEnd,secondContact,dispose,finderAvailable,requestFinder,cancelFinder,finishFinder,
  get active(){return active;},get image(){return image;},get blocks(){return active||image;},get holding(){return !!held;},get root(){return mount;},get model(){return model;},get solution(){return q;},get records(){return F(records.slice());},get recordLimit(){return recordLimit;}});
}
return F({install});
});
