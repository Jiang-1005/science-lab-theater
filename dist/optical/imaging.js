(() => {
 'use strict';
 const core=globalThis.ImagingCore, rules=globalThis.ImagingParameters, orbit=globalThis.BuoyancyOrbit, zoom=globalThis.OpticsOrbit, diagramApi=globalThis.ImagingDiagram;
 const $=id=>document.getElementById(id);
 const viewport=$('imaging-viewport'), canvas=$('imaging-canvas'), diagram=$('imaging-diagram');
 const renderNote=$('renderer-status'), lab=$('experiment');
 if(!core||!rules||!orbit||!zoom||!diagramApi){
  renderNote.hidden=false;renderNote.textContent='教具未加载完整，请刷新这一页。';
  $('light-toggle').disabled=true;return;
 }
 const params=new URLSearchParams(location.search);
 const embedded=params.get('embed')==='1';
 let focalChoiceFold=null;
 if(embedded)document.body.classList.add('imaging-embed');
 else{
  // Keep the live homepage's compact layout and tab order intact.
  document.body.classList.add('imaging-lesson');
  const actions=$('evidence-controls'),quick=lab.querySelector('.case-switch'),lightRow=lab.querySelector('.light-row'),
    settings=lab.querySelector('.settings'),actionStrip=document.createElement('div'),quickFold=document.createElement('details'),
    quickSummary=document.createElement('summary'),narrow=matchMedia('(max-width:675px)');
  actionStrip.setAttribute('class','imaging-lesson-actions');
  lightRow.after(actionStrip);actionStrip.append(lightRow,actions,$('record-status'));
  actions.append(actions.querySelector('label'));
  // Keep the desktop/projection panel's established canvas dimensions.
  // On a narrow display, put these same real controls by the apparatus,
  // ahead of the parameter panel. Never clone or proxy an action.
  const placeActions=()=>{
    const parent=narrow.matches?viewport.parentElement:settings;
    if(actionStrip.parentElement===parent)return;
    const focused=actionStrip.contains(document.activeElement)?document.activeElement:null;
    if(narrow.matches)viewport.after(actionStrip);else settings.prepend(actionStrip);
    focused?.focus?.({preventScroll:true});
  };
  placeActions();narrow.addEventListener?.('change',placeActions);
  quickFold.setAttribute('class','imaging-quick-fold');quickSummary.textContent='物距快设';
  // All object-distance presets belong to the same real quick-setting fold.
  quickFold.append(quickSummary,quick,$('focal-quick-wrap'));focalChoiceFold=quickFold;lab.querySelector('.object-field').after(quickFold);
  quick.querySelector('span').textContent='快设';
  $('reset-view').textContent='复位视角';
  $('imaging-custom').querySelector('summary').textContent='焦距、物高与恢复预设';
 }
 const defaultCamera={...zoom.DEFAULT,azimuth:326,elevation:24};
 let state={...core.defaults,...(embedded?{s:12}:{})}, run=rules.solve(state), solution=run.solution, camera={...defaultCamera};
 const filmButton=$('inspect-film'),filmScale=$('film-scale');
 const ruleButton=$('film-rule');
 const virtualButton=$('inspect-virtual'),eyeCompare=$('eye-compare');
 let inspection=null,observer=null,rememberedFilm=null;
 let stage=null, parkedStage=null, returnView=null, view='orbit', mode='orbit', evidence=params.get('show')==='1', guides=false;
 let records=[], pending=false, pointer=null, pendingParameters=null, invalidPosition=false, gpuGeneration=0;
 const positionErrors=new Map();
 const focalWrap=$('focal-quick-wrap'),focalSelect=$('focal-quick'),focalFold=$('imaging-custom');
 let focalPlan=null,focalEpoch=0;const focalOptions=new Map();
 let frameRequest=null,presented=null;
 const touches=new Map();
 let fitFirst=false,firstStop=null,virtualHome=true;
 const noWebGL='当前设备无法开启三维，正侧测量与光路仍可操作。';
 const armName={object:'物体',screen:'光屏'},JOURNAL_LIMIT=12;
 const numeral=(x,d=1)=>Number.isFinite(x)?Number(x).toFixed(d):'—';
 const cm=(x,d=1)=>numeral(x,d)+' cm';
 const positionCm=x=>cm(x,Number.isFinite(x)&&Math.abs(x-Number(x.toFixed(1)))>.001?2:1);
 const pretty=x=>String(Number(numeral(x,5)));
 // Typing between ruler divisions is permitted; do not make u look
 // equal to f at the exact boundary between virtual and real images.
 const objectCm=u=>(u===Number(u.toFixed(1))?u.toFixed(1):String(u))+' cm';
 // Only the separate ruler readout rounds. A typed or aligned setup must be replayable.
 const positionInput=(_key,value)=>String(value);
 const order=[['u','object'],['s','screen']];
 const put=(id,txt)=>{$(id).textContent=txt;};
 // For the ideal thin lens, the exact model's two-focal-length
 // relation decides equal size; a rounding tolerance is not that relation.
 const unequalNearUnit=q=>q.kind==='real'&&q.u!==2*q.f&&numeral(Math.abs(q.m),2)==='1.00';
 function shortScale(q){
  if(q.kind==='virtual')return '放大';
  if(q.u===2*q.f)return '等大';
  return (unequalNearUnit(q)?'略':'')+(q.u<2*q.f?'放大':'缩小');
 }
 const magnificationText=q=>(unequalNearUnit(q)?'≈':'')+numeral(Math.abs(q.m),2)+'×';
 const isWholeOnScreen=q=>run.screen?.status==='focused-whole'||(run.screen?.status!=='focused-cropped'&&Math.abs(q.height??0)<=5.5);
 function onScreen(q){
  if(q.kind==='parallel')return '没有有限像';
  if(q.kind==='virtual')return '接不到虚像';
  if(q.reach==='beyond')return '像在导轨外';
  if(run.screen?.status==='near-image-plane')return '接近像面，未完全合焦';
  if(!q.focus)return '未对焦';
  if(isWholeOnScreen(q))return '已对焦';
  const frame=run.screen?.frame;
  if(run.screen?.exactPlane&&frame?.sides.bottom){
   const excess=frame.visible.bottom-frame.bounds.bottom;
   if(excess>0){
    // Compare at the display boundary, not against a falsely exact
    // subtraction of the signed image and film extents.
    const atBoundary=Math.abs(excess-.01)<=8*Number.EPSILON*Math.max(1,Math.abs(frame.visible.bottom),Math.abs(frame.bounds.bottom));
    const depth=atBoundary?'约 0.01 cm':excess<.01?'＜0.01 cm':cm(excess,2);
    return '已对焦，下缘超屏'+(atBoundary||excess>=.01?' ':'')+depth;
   }
  }
  return '已对焦，像部分超屏';
 }
 function surfaceReading(q){
  const screen=run.screen;
  const where=screen?.status==='near-image-plane'?(screen.placement==='after'?'（已越过像面）':'（尚未到像面）'):'';
  return onScreen(q)+where;
 }
 function imagePos(q){
  if(q.kind==='parallel')return '无有限位置';
  const d=Math.abs(q.v), side=q.v<0?'左 ':'右 ';
  if(d>1000)return side+'＞1000 cm';
  if(q.kind==='real'&&q.reach==='beyond'&&d>24&&d<24.05)return '右侧略超 24 cm';
  return side+positionCm(d);
 }
 function imageProperties(q){
  if(q.kind==='parallel')return '无有限像';
  return [q.kind==='real'?'倒立实像':'正立虚像',shortScale(q)].join('、');
 }
 function explain(q){
  if(q.kind==='parallel')return '物体在焦点上。同一物点的出射光平行，移动光屏也不会出现有限距离的清晰像。';
  if(q.kind==='virtual')return '虚像在透镜左侧，右侧的光屏接不到。打开辅助线，沿出射光向后找交点。';
  if(q.reach==='beyond')return '这是倒立实像。像面在'+imagePos(q)+'，超出光屏导轨。没接到像，不等于虚像。';
  if(run.screen?.status==='near-image-plane'){
   const where=run.screen.placement==='after'?'光屏刚越过像面。':'光屏还差一点才到像面。';
   return where+'尺上读数近似，不等于完全合焦。';
  }
  if(q.focus)return isWholeOnScreen(q)?imageProperties(q)+'，光屏正对着像面。':'光屏已到像面，但画幅不够大，部分像落在光屏外。';
  const where=run.screen?.placement==='after'||q.s>q.v?'光屏已经越过像面':'光屏还没到像面';
  return '理想像面在右侧 '+positionCm(q.v)+'。'+where+'，把屏移到像面再比较。';
 }
 function safeRenderer(){
  try {stage=globalThis.ImagingStage?.create(canvas)??null;}catch(_){stage=null;}
  if(!stage){view='side';mode='screen';renderNote.hidden=false;renderNote.textContent=noWebGL;}
 }
 function leaveHeightFocus(){
  if(camera.heightFocus){const {heightFocus,...base}=camera;camera=base;}
 }
 function setView(which,retainFilm=true){
  if(retainFilm)rememberFilm();else rememberedFilm=null;
  stop();leaveHeightFocus();inspection=null;observer=null;
  view=stage?which:'side';
  mode=stage?'orbit':'screen';
  if(!stage&&returnView)returnView={view,mode};
  syncControls();queue();
 }
 function setMode(which){
  rememberFilm();stop();leaveHeightFocus();inspection=null;observer=null;
  mode=!stage&&which==='orbit'?'screen':which;
  if(mode!=='orbit')view='side';
  else if(stage)view='orbit';
  if(!stage&&returnView)returnView={view,mode};
  syncControls();queue();
 }
 let suggestedAction=null;
 function suggestAction(){
  if(embedded)return;
  let next=null;
  if(evidence&&!pendingParameters&&!invalidPosition){
   if(inspection)next=filmButton;
   else if(observer||(solution.kind==='virtual'&&stage))next=virtualButton;
   else if(!$('focus-screen').disabled&&!run.screen.exactPlane)next=$('focus-screen');
   else next=$('record-case');
  }
  if(suggestedAction===next)return;
  suggestedAction?.classList.remove('suggested');
  next?.classList.add('suggested');
  suggestedAction=next;
 }
 // Follow an already-applied focal length without changing the six
 // ordinary fixed-distance buttons or the original optical solver.
 function focalKind(q){
  if(q.kind==='parallel'&&q.u===q.f)return 'parallel';
  if(q.kind==='virtual'&&q.u<q.f)return 'virtual';
  if(q.kind!=='real')return null;
  if(q.u===2*q.f&&q.reach==='on-stage')return 'equal';
  if(q.u>2*q.f&&q.reach==='on-stage')return 'reduced';
  if(q.u<2*q.f)return q.reach==='on-stage'?'enlarged':q.reach==='beyond'?'beyond':null;
  return null;
 }
 function focalChoices(){
  const f=state.f,round=x=>Math.round(x*10)/10;
  const kinds=new Set([...document.querySelectorAll('[data-distance]')].map(b=>{
   const q=rules.solve({...state,u:Number(b.dataset.distance)});return q.ok?focalKind(q.solution):null;
  }));
  const lo=rules.limits.u.min,hi=rules.limits.u.max;
  const near=(x)=>[Math.max(lo,Math.min(hi,round(x))),Math.max(lo,Math.min(hi,x))];
  const specs=[
   ['reduced','2F 外 · 缩小实像',near(3*f)],
   ['equal','2F · 等大实像',[2*f]],
   ['enlarged','F 与 2F 间 · 像面在导轨内',near(1.5*f)],
   ['beyond','靠近 F · 有限实像在导轨外',near(7*f/6)],
   ['parallel','F · 无有限像',[f]],
   ['virtual','F 内 · 正立虚像',near(2*f/3)]
  ];
  if(specs.every(([kind])=>kinds.has(kind)))return [];
  const choices=[];
  for(const [kind,label,values] of specs){
   const u=values.find(value=>{
    const r=rules.solve({...state,u:value});return r.ok&&r.params.u===value&&focalKind(r.solution)===kind;
   });
   if(u!==undefined)choices.push({kind,label,u});
  }
  return choices;
 }
 const focalAllowed=()=>!embedded&&focalChoiceFold?.open===true&&focalWrap?.parentElement===focalChoiceFold&&!pendingParameters&&!invalidPosition&&!pointer&&!touches.size&&
  !inspection&&!observer&&!document.hidden&&document.hasFocus?.()!==false;
 function syncFocalQuick(force=false){
  if(!focalSelect||!focalWrap)return;
  const f=state.f,allowed=focalAllowed();
  if(!focalPlan||focalPlan.f!==f){
   focalPlan={f,choices:(!embedded&&f!==core.defaults.f)?focalChoices():[],allowed:null};
  }
  const visible=focalPlan.choices.length>0;
  focalWrap.hidden=!visible;focalSelect.disabled=!visible||!allowed;
  if(!force&&focalPlan.allowed===allowed)return;
  focalPlan.allowed=allowed;focalOptions.clear();focalSelect.replaceChildren();
  const add=(value,label)=>{
   const o=document.createElement('option');o.value=value;o.textContent=label;focalSelect.append(o);
  };
  add('','选择关键物距');
  if(visible)for(const v of focalPlan.choices){
   const token=(++focalEpoch)+':'+v.kind;focalOptions.set(token,{...v,f});
   add(token,v.label+' · '+String(v.u)+' cm');
  }
  focalSelect.value='';
 }
 function chooseFocalQuick(){
  const offer=focalOptions.get(focalSelect.value);focalSelect.value='';
  if(!offer||focalSelect.disabled||!focalAllowed()||offer.f!==state.f)return;
  const check=rules.solve({...state,u:offer.u});
  if(check.ok&&check.params.u===offer.u&&focalKind(check.solution)===offer.kind)change('u',offer.u,true);
 }
 // The automatic screen motion depends on the applied focal length and
 // object distance, not object height. An explicit screen-position action
 // may still replace its own invalid value; never align from another draft.
 function alignmentSourceIssue(){
  const focal=$('imaging-custom-f'),object=$('object-number');
  if(focal.getAttribute('aria-invalid')==='true'||focal.value.trim()===''||Number(focal.value)!==state.f)return '先应用焦距';
  if(object.getAttribute('aria-invalid')==='true'||object.value.trim()===''||Number(object.value)!==state.u)return '先确认物距';
  return '';
 }
 function syncControls(){
  if(observer&&(!evidence||!stage||solution.kind!=='virtual')){stop();observer=null;}
  for(const k of ['orbit','side','top'])$('view-'+k).setAttribute('aria-pressed',String(!inspection&&!observer&&view===k));
  $('view-orbit').disabled=$('view-top').disabled=$('mode-orbit').disabled=!stage;
  lab.dataset.gpuReady=String(!!stage);
  lab.dataset.renderMode=stage&&(inspection||observer||view!=='side')?'3d':'2d';
  for(const k of ['orbit','object','screen'])$('mode-'+k).setAttribute('aria-pressed',String(mode===k));
  const orbitApply=view==='orbit'&&!!stage;
  const hf=camera.heightFocus;
  $('zoom-in').disabled=observer?true:inspection?inspection.span<=.750001:!orbitApply||(hf?hf.scale<=hf.minScale+1e-9:camera.zoom>=3.1999);
  $('zoom-out').disabled=observer?true:inspection?inspection.span>=12.1999:!orbitApply||(hf?hf.scale>=hf.startScale-1e-9:camera.zoom<=.720001);
  $('reset-view').disabled=!stage;
  $('light-toggle').setAttribute('aria-pressed',String(evidence));
  put('light-toggle',evidence?'关闭光路':'点亮光路');
  $('evidence-controls').hidden=!evidence;
  $('case-explanation').hidden=!evidence;
  const focusScreen=$('focus-screen'),recordCase=$('record-case');
  const canAlign=evidence&&solution.kind==='real'&&solution.reach==='on-stage',alignIssue=canAlign?alignmentSourceIssue():'';
  focusScreen.disabled=!canAlign||!!alignIssue;
  if(focusScreen.textContent!==(alignIssue||'对准像面'))focusScreen.textContent=alignIssue||'对准像面';
  if(alignIssue)focusScreen.setAttribute('aria-label','对准像面，'+alignIssue);
  else focusScreen.removeAttribute('aria-label');
  recordCase.disabled=!evidence||!!pendingParameters||invalidPosition;
  if(!embedded){
    const hideFocus=!canAlign||run.screen.exactPlane===true;
    if(focusScreen.hidden!==hideFocus){
      const focused=document.activeElement===focusScreen;focusScreen.hidden=hideFocus;
      if(focused&&hideFocus&&!recordCase.disabled)recordCase.focus({preventScroll:true});
    }
  }
  viewport.dataset.mode=mode;
  lab.dataset.evidence=evidence?'on':'off';
  const a=orbit.angles(camera);
  put('camera-angle',orbitApply?(Math.round(a.azimuth)%360)+'° · 俯仰 '+Math.round(a.elevation)+'°':view==='top'?'固定俯视':stage?'固定正侧':'2D 正侧');
  $('stage-hint').hidden=view==='side';
  put('stage-hint',mode==='orbit'?(orbitApply?'拖器材 · 拨物高尺 · 空白处旋转':view==='top'?'拖物体或光屏':''):('沿导轨拖动'+armName[mode]));
  viewport.setAttribute('aria-label',mode==='orbit'?(orbitApply?'光具座。拖物体或光屏，拖光源旁的物高尺滑块调整物高，拖空白处或按方向键转视角。也可用滑尺调整距离。':view==='top'?'光具座俯视。拖物体或光屏，或用滑尺调整距离。':'光具座正侧图。选择拖物体或拖光屏。'):'光具座，拖动或左右方向键调整'+armName[mode]);
  if(filmButton){filmButton.hidden=!stage||!evidence;filmButton.setAttribute('aria-pressed',String(!!inspection));filmButton.textContent=inspection?'返回实验':'近看光屏';}
  if(filmScale)filmScale.hidden=!inspection;
  if(ruleButton){ruleButton.hidden=!inspection;ruleButton.setAttribute('aria-pressed',String(!!inspection?.rule));}
  if(virtualButton){virtualButton.hidden=!stage||!evidence||solution.kind!=='virtual';virtualButton.setAttribute('aria-pressed',String(!!observer));virtualButton.textContent=observer?'返回光具座':'透镜后看';}
  if(eyeCompare){eyeCompare.hidden=!observer;eyeCompare.setAttribute('aria-pressed',String(!!observer?.bare));}
  syncFocalQuick();suggestAction();
  if(inspection){
   viewport.dataset.mode='film';
   viewport.setAttribute('aria-label','光屏正面。拖动或用方向键平移，使用加减调整视野。Esc 返回实验。');
   put('camera-angle','正面读光屏');$('stage-hint').hidden=false;put('stage-hint',inspection.rule?'拖尺靠近像边 · 每小格 1 mm':'拖动读屏 · ＋/− 调视野');
   if(inspection.rule)viewport.setAttribute('aria-label','屏上毫米尺：拖尺或按 Shift 加左右方向键横移刻度；一小格一毫米。拖空白平移。');
  }
  if(observer){
   viewport.dataset.mode='eye';
   const d=Number(Math.min(3.5,state.s-.4).toFixed(2)),name=observer.bare?'同眼位裸眼':'透镜后观察';
   put('camera-angle',name);$('stage-hint').hidden=false;put('stage-hint',name+' · 眼距 '+d+' cm · 中央 Ø6 cm');
   viewport.setAttribute('aria-label',name+'。从镜后同一眼位观察原发光字，中央直径 6 厘米。按 Esc 返回光具座。');
  }
 }
 function setObserver(active){
  rememberedFilm=null;stop();inspection=null;observer=active&&stage&&evidence&&solution.kind==='virtual'?{bare:false}:null;
  syncControls();queue();
 }
 // Preserve only the teacher's explicit millimetre-rule comparison setup.
 // These are physical camera coordinates, never a previous observation
 // receipt. A new solution must draw its own film before it can be recorded.
 function filmMemorySize(){
  const r=canvas.getBoundingClientRect(),size=[r.width,r.height,canvas.clientWidth,canvas.clientHeight,globalThis.devicePixelRatio||1];
  return size.every(n=>Number.isFinite(n)&&n>0)?size:null;
 }
 function filmMemoryReady(){
  return !embedded&&!pending&&!pointer&&!touches.size&&!pendingParameters&&!invalidPosition&&
   !canvas.hidden&&canvas.getAttribute?.('hidden')===null&&presented?.surface===canvas&&canvas.style.visibility!=='hidden'&&stage?.hasPresented?.()===true&&presentationReady();
 }
 function rememberFilm(){
  if(!inspection)return;
  rememberedFilm=null;
  if(!inspection.rule||!filmMemoryReady()||!(inspection.perPx>0))return;
  const size=filmMemorySize(),{span,y,z,ruleAt}=inspection;
  if(size&&[span,y,z,ruleAt].every(Number.isFinite))
   rememberedFilm={stage,size,pose:{span,y,z,ruleAt,rule:true}};
 }
 function recallFilm(){
  const old=rememberedFilm;rememberedFilm=null;
  const size=filmMemorySize();
  if(old?.stage===stage&&size&&old.size.every((n,i)=>n===size[i])&&filmMemoryReady())
   return {...old.pose,perPx:0};
  return null;
 }
 function setInspection(active){
  const resume=active&&stage&&evidence?recallFilm():null;
  if(!active)rememberFilm();
  stop();observer=null;
  if(active&&stage&&evidence){
   if(resume){inspection=resume;syncControls();queue();return;}
   // Choose a useful initial field once. Subsequent changes keep this physical
   // magnification: doubling object height must not shrink the camera to match.
   const central=solution.h*solution.s/solution.u;
   const radius=rules.apparatus.aperture*Math.abs(1+solution.s/solution.u-solution.s/solution.f);
   inspection={span:Math.min(12.2,Math.max(1.4,1.38*(central+2*radius))),y:-central/2,z:0,perPx:0,rule:false,ruleAt:.33};
  }else inspection=null;
  syncControls();queue();
 }
 function syncReadings(){
  put('imaging-f-read',state.f+' cm');put('imaging-h-read',String(state.h)+' cm');
  put('value-u',objectCm(state.u));
  put('value-s',positionCm(state.s));
  put('value-v',evidence?imagePos(solution):'未观察');
  put('value-image-type',evidence?imageProperties(solution)+(Number.isFinite(solution.m)?' · '+magnificationText(solution):''):'未观察');
  put('value-surface',evidence?surfaceReading(solution):'未观察');
  put('case-explanation',evidence?explain(solution):'');
 }
 function syncSliders(){
  for(const [key,prefix] of order){
   const control=$(prefix+'-number');
   if(document.activeElement!==control&&!positionErrors.has(key))control.value=positionInput(key,state[key]);
   $(prefix+'-distance').value=state[key];
  }
  for(const b of document.querySelectorAll('[data-distance]')){
   b.setAttribute('aria-pressed',String(Number(b.dataset.distance)===state.u));
  }
 }
 function change(key,value,precise=false,grip=null){
  if(!Number.isFinite(value))return;
  const min=key==='u'?3:2,max=key==='u'?20:24;
  const n=Math.max(min,Math.min(max,precise?value:Math.round(value*10)/10));
  const next=rules.solve({...state,[key]:n});if(!next.ok)return;
  // An explicit setting of the same instrument wins over a previously
  // captured hand. Its late release must not reapply the old rail zero.
  if((pointer?.key===key&&pointer!==grip)||pointer?.key==='h')stop();
  state=next.params;run=next;solution=run.solution;
  if(positionErrors.has(key))clearPositionError(key);
  syncSliders();syncReadings();syncControls();queue();
 }
 function message(words,bad=false){
  const e=$('imaging-parameter-status');e.hidden=!words;e.dataset.tone=bad?'error':'ready';e.textContent=words;
 }
 function deferParameters(words,bad=false){
  // Retain the remaining blocker while the shared status is showing a distance error.
  pendingParameters={words,bad};
  if(!invalidPosition)message(words,bad);
 }
 function positionErrorStatus(){
  invalidPosition=positionErrors.size>0;
  if(invalidPosition)message([...positionErrors.values()].join(' '),true);
  else message(pendingParameters?.words??'',pendingParameters?.bad??false);
 }
 // Each physical carriage owns only its own distance draft. Moving the
 // other instrument or applying an optical parameter must not silently
 // replace a still-invalid typed distance with the previous model value.
 function clearPositionError(key){
  for(const [field,p] of order){
   if(key!==field&&key!=='all')continue;
   positionErrors.delete(field);$(p+'-number').removeAttribute('aria-invalid');
  }
  positionErrorStatus();
 }
 function customize(reset=false){
  const fields={f:$('imaging-custom-f'),h:$('imaging-custom-h')};
  for(const e of Object.values(fields))e.removeAttribute('aria-invalid');
  if(pointer?.key==='h')stop();
  const candidate=reset?{...core.defaults}:{...state,f:fields.f.value.trim(),h:fields.h.value.trim()};
  const next=rules.solve(candidate);
  if(!next.ok){
   if(fields[next.field])fields[next.field].setAttribute('aria-invalid','true');
   deferParameters((next.message||'请检查焦距和物高。')+' 未应用，光具座保持原值。',true);syncControls();return;
  }
  // Restoring the classroom preset resets both rail coordinates; changing
  // only optical fields does not take ownership of either carriage.
  if(reset){rememberedFilm=null;if(pointer)stop();}
  state=next.params;run=next;solution=run.solution;pendingParameters=null;
  if(reset){
   clearPositionError('all');fields.f.value=pretty(state.f);fields.h.value=pretty(state.h);
   for(const [key,prefix] of order)$(prefix+'-number').value=positionInput(key,state[key]);
  }
  if(invalidPosition)positionErrorStatus();
  else message(reset?'已恢复课堂预设。':'焦距和物高已应用。');
  syncSliders();syncReadings();syncControls();queue();
 }
 function paintSide(frame){
  diagramApi.render(diagram,frame);
  const {f,u,kind}=frame.solution;
  if(!frame.evidence||kind==='parallel'||f.toFixed(2)!==u.toFixed(2))return;
  const label=diagram.getAttribute('aria-label');
  // Keep the existing description, but do not announce equal distances
  // when this actual limit comparison has resolved opposite sides.
  if(label)diagram.setAttribute('aria-label',label.replace(/(焦距 )[^，]+(，物距 )[^，]+/u,
    (_match,focal,object)=>focal+f+object+u));
 }
 function visibleSurface(){
  const surface=canvas.hidden?diagram:canvas,box=surface.getBoundingClientRect?.();
  return !document.hidden&&!surface.hidden&&surface.getAttribute?.('hidden')==null&&
   box?.width>0&&box?.height>0?{surface,width:box.width,height:box.height}:null;
 }
 // A renderer can retire the two active virtual-eye controls. Only return
 // a genuinely owned keyboard focus to the existing, visible side viewport;
 // never use this UI handoff as an observation/presentation receipt.
 function observerFocusVisible(el){
  if(!el?.isConnected||el.disabled||el.closest('[hidden],[inert]'))return false;
  const box=el.getBoundingClientRect(),style=window.getComputedStyle(el);
  return box.width>0&&box.height>0&&style.display!=='none'&&style.visibility==='visible'&&style.opacity!=='0';
 }
 function observerLossFocus(){
  const el=document.activeElement;
  return observer&&!document.hidden&&document.hasFocus?.()===true&&
   (el===virtualButton||el===eyeCompare)&&observerFocusVisible(el)?el:null;
 }
 function restoreObserverLossFocus(el){
  if(!el||!el.hidden||document.hidden||document.hasFocus?.()!==true||
   (document.activeElement!==el&&document.activeElement!==document.body))return;
  if(!stage&&view==='side'&&canvas.hidden&&visibleSurface()?.surface===diagram&&
   observerFocusVisible(diagram)&&observerFocusVisible(viewport))viewport.focus({preventScroll:true});
 }
 function paintFrame(){
   pending=false;frameRequest=null;presented=null;
   const use3=!!stage&&(!!inspection||!!observer||view!=='side');
   canvas.hidden=!use3;
   diagram.toggleAttribute('hidden',use3);
   const sceneState={state,solution,screen:run.screen,foci:run.foci,view,camera,evidence,guides,holdFrame:!!pointer?.axis,fitVirtualHome:virtualHome,inspection,observer};
   const protect=fitFirst;fitFirst=false;
   try{
    if(use3){
     if(protect)sceneState.fitFirst=true;
     const fitted=stage.render(sceneState);
     if(stage.hasPresented?.()===false){
      rememberedFilm=null;
      // An unavailable drawing buffer is not a completed observation.
      // Keep the existing 3D apparatus for context recovery and reserve its
      // layout, but do not leave the previous film visible under new values.
      fitFirst=protect;
      // Retire the physical grab with its failed visual receipt. A later
      // recovered frame must not resume a hand calibrated to the lost pose.
      if(pointer?.film)retireFilm();else if(pointer?.axis||touches.size)stop();
      canvas.style.visibility='hidden';renderNote.hidden=false;
      renderNote.textContent='三维画面暂未完成呈现。';
      return;
     }
     canvas.style.visibility='';renderNote.hidden=true;
     if(inspection&&fitted?.perPx){
      Object.assign(inspection,fitted);
      if(pointer?.film)pointer.presentedFilm={ruleAt:inspection.ruleAt,z:inspection.z,y:inspection.y};
      if(filmScale){$('film-scale-bar').style.width=fitted.barPx+'px';put('film-scale-value',fitted.barMm+' mm');}
     }
     if(protect&&fitted>1&&fitted<1.18){firstStop=fitted;camera={...camera,zoom:fitted};}
    }
    else {canvas.style.visibility='';if(stage)renderNote.hidden=true;paintSide(sceneState);}
   }catch(_){
    const retiredFocus=observerLossFocus();
    try{stage?.destroy?.();}catch(_){}
    rememberedFilm=null;observer=null;inspection=null;stage=null;parkedStage=null;returnView=null;stop();leaveHeightFocus();view='side';if(mode==='orbit')mode='screen';
    canvas.hidden=true;diagram.removeAttribute('hidden');renderNote.hidden=false;renderNote.textContent=noWebGL;
    syncControls();paintSide({...sceneState,view});restoreObserverLossFocus(retiredFocus);
   }
   const bounds=visibleSurface();
   if(bounds)presented={...bounds,run,evidence,view,stage,inspection,observer,camera};
 }
 function queue(){
  if(pending)return;pending=true;
  frameRequest=requestAnimationFrame(paintFrame);
 }
 function presentationReady(){
  const bounds=visibleSurface();
  return !!bounds&&(bounds.surface!==canvas||!!stage&&stage.hasPresented?.()!==false)&&
   presented?.run===run&&presented.evidence===evidence&&
   presented.stage===stage&&presented.view===view&&presented.inspection===inspection&&presented.observer===observer&&
   presented.surface===bounds.surface&&presented.width===bounds.width&&presented.height===bounds.height;
 }
 function toggleEvidence(){
  evidence=!evidence;if(!evidence){rememberedFilm=null;if(inspection||observer){stop();inspection=null;observer=null;}}
  syncControls();syncReadings();queue();
 }
 function adjustCamera(deltaYaw,deltaPitch){
  if(deltaYaw||deltaPitch)leaveHeightFocus();
  const next=orbit.turn(camera,deltaYaw,deltaPitch);
  if(next.azimuth!==camera.azimuth||next.elevation!==camera.elevation)virtualHome=false;
  camera=next;syncControls();queue();
 }
 function zoomBy(scale,step=false){
  if(observer)return;
  if(inspection){if(pointer?.film)stop();inspection.span=Math.min(12.2,Math.max(.75,inspection.span/(step?(scale>1?1.5:2/3):scale)));syncControls();queue();return;}
  if(view!=='orbit'||!stage)return;
  const hf=camera.heightFocus;
  if(hf){
   if(!Number.isFinite(scale)||scale<=0)return;
   const next=Math.max(hf.minScale,Math.min(hf.startScale,hf.scale/scale));
   if(next>=hf.startScale-1e-10)leaveHeightFocus();
   else camera={...camera,heightFocus:{...hf,scale:next}};
   syncControls();queue();return;
  }
  // Buttons keep their original second stop and exact inverse. Continuous
  // gestures always start from the magnification that is actually on screen.
  const from=step&&firstStop&&camera.zoom===firstStop?{...camera,zoom:1.18}:camera;
  const next=zoom.magnify(from,scale);
  // A horizontal wheel or two fingers pivoting at constant separation
  // must not erase a pending fit or a painted first stop. Ignore roundoff only.
  if(!step&&Math.abs(next.zoom-camera.zoom)<=8*Number.EPSILON*Math.max(1,camera.zoom))return;
  if(next.zoom!==camera.zoom)virtualHome=false;
  const first=step&&scale>1&&Math.abs(from.zoom-1)<1e-8;
  const rail=rules.limits.s;
  fitFirst=first&&!embedded&&evidence&&!pointer?.axis&&(guides||state.s>=rail.max-rail.step);
  if(first||!step)firstStop=null;
  camera=next;
  if(firstStop&&Math.abs(camera.zoom-1.18)<1e-8)camera.zoom=firstStop;
  syncControls();queue();
 }
 function reset(){
  fitFirst=false;firstStop=null;virtualHome=true;
  camera={...defaultCamera};setView('orbit',false);
 }
 function svgX(ev,frame){
  if(!frame||![ev.clientX,ev.clientY].every(Number.isFinite))return null;
  const x=frame[0]*ev.clientX+frame[1]*ev.clientY+frame[2];
  return Number.isFinite(x)?x:null;
 }
 // The old pointer start is expressed in the side diagram's own units.
 // A different viewBox/letterbox/client matrix must never become rail motion.
 function sideGripFrame(){
  if(view!=='side'||document.hidden||diagram.hidden||diagram.getAttribute('hidden')!==null)return null;
  try{
   const M=diagram.getScreenCTM(),r=diagram.getBoundingClientRect();
   if(!M||!(r.width>0&&r.height>0))return null;
   const cm=Number(diagram.dataset.cmScale),det=M.a*M.d-M.b*M.c;
   if(!(cm>0&&Math.abs(det)>1e-12))return null;
   const I=M.inverse();
   // Only horizontal calibration matters. Pure vertical relocation with
   // unchanged inverse x and rail origin must not cancel a legal side drag.
   const frame=[I.a,I.c,I.e,cm,Number(diagram.dataset.originX)];
   return frame.every(Number.isFinite)?frame:null;
  }catch(_){return null;}
 }
 function staleSide(p,ev){
  return ev.isPrimary===false||(p.type&&ev.pointerType&&p.type!==ev.pointerType)||
   (Number.isFinite(p.at)&&Number.isFinite(ev.timeStamp)&&ev.timeStamp<p.at);
 }
 function capture(ev){
  viewport.focus({preventScroll:true});
  try{viewport.setPointerCapture(ev.pointerId);}catch(_){}
  viewport.classList.add('active');ev.preventDefault();
 }
 function point(ev){return [ev.clientX,ev.clientY];}
 // The captured projected rail is calibrated in client coordinates. A
 // page scroll or layout translation can move the whole bench, although
 // ResizeObserver sees no change in size. Do not turn that into optics.
 function gripRect(){
  const {left,top,width,height}=canvas.getBoundingClientRect();
  return [left,top,width,height];
 }
 function gripFrameChanged(){
  if(pointer?.side){
   const frame=sideGripFrame();
   return !frame||frame.some((n,i)=>Math.abs(n-pointer.frame[i])>1e-9*Math.max(1,Math.abs(n),Math.abs(pointer.frame[i])));
  }
  if(!pointer?.axis&&!pointer?.rule)return false;
  const box=gripRect(), prior=pointer.rect;
  return box.some((n,i)=>!Number.isFinite(n)||Math.abs(n-prior[i])>.01)||
   !(box[2]>0&&box[3]>0);
 }
 // The 3D physical axis uses the same primary-only mouse/pen policy as
 // the side diagram. A secondary button must not write a new rail value.
 // Preserve the existing touch/pinch contact test.
 function axisPrimary(ev,type=ev.pointerType){
  return type==='mouse'||type==='pen'?ev.buttons===1:!Number.isFinite(ev.buttons)||!!(ev.buttons&1);
 }
 function axisPacket(owner,ev,released){
  const valid=(s,last)=>s&&s.pointerId===owner.id&&s.pointerType===owner.type&&s.isPrimary===true&&
   Number.isFinite(s.timeStamp)&&s.timeStamp>=owner.at&&s.timeStamp<=ev.timeStamp&&
   Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&!s.ctrlKey&&!s.altKey&&!s.metaKey&&
   (last?s.button===0&&s.buttons===0:s.buttons===1&&[-1,0].includes(s.button));
  if(!valid(ev,released))return false;
  let history;
  try{history=typeof ev.getCoalescedEvents==='function'?ev.getCoalescedEvents():[];}catch(_){return false;}
  if(!Array.isArray(history))return false;
  let stamp=owner.at;
  for(let i=0;i<history.length;i++){
   const s=history[i],last=released&&i===history.length-1&&s?.timeStamp===ev.timeStamp&&
    s.clientX===ev.clientX&&s.clientY===ev.clientY&&s.button===0&&s.buttons===0;
   if(!valid(s,last)||s.timeStamp<stamp)return false;
   stamp=s.timeStamp;
  }
  return true;
 }
 // The empty-space camera, unlike a rail or film grip, may have two
 // simultaneous touch contacts. Each still needs its own live capture.
 const cameraSurface=()=>!!stage&&view==='orbit'&&!inspection&&!observer&&!document.hidden&&
   !canvas.hidden&&canvas.style.visibility!=='hidden'&&stage.hasPresented?.()!==false;
 const cameraCaptured=id=>viewport.hasPointerCapture?.(id)===true;
 const cameraContact=ev=>['mouse','touch','pen'].includes(ev.pointerType)&&
   [ev.pointerId,ev.timeStamp,ev.clientX,ev.clientY].every(Number.isFinite)&&ev.buttons===1;
 const cameraPacket=(owner,ev)=>ev.pointerType===owner.type&&ev.isPrimary===owner.primary&&
   Number.isFinite(ev.timeStamp)&&ev.timeStamp>=owner.at;
 const cameraOwner=ev=>({type:ev.pointerType,primary:ev.isPrimary,at:ev.timeStamp,point:point(ev)});
 function start(ev){
  if(ev.button!==0||observer)return;
  if(inspection){
   if(pointer||ev.isPrimary===false||!inspection.perPx||pending||!presentationReady()||canvas.style.visibility==='hidden')return;
   const presentedFilm={ruleAt:inspection.ruleAt,z:inspection.z,y:inspection.y};
   const ruled=inspection.rule?stage?.pickFilmRule?.(ev.clientX,ev.clientY):null;
   if(Number.isFinite(ruled)&&ruled>0){
    pointer={film:true,rule:true,ruleAt:inspection.ruleAt,id:ev.pointerId,type:ev.pointerType,
      start:point(ev),rect:gripRect(),scale:ruled,at:ev.timeStamp,presentedFilm};
    capture(ev);if(!viewport.hasPointerCapture?.(ev.pointerId))stop();return;
   }
   pointer={film:true,id:ev.pointerId,type:ev.pointerType,start:point(ev),rect:gripRect(),z:inspection.z,y:inspection.y,scale:inspection.perPx,at:ev.timeStamp,presentedFilm};
   capture(ev);if(!viewport.hasPointerCapture?.(ev.pointerId))stop();return;
  }
  if(view==='side'){
   if(pointer||ev.isPrimary===false||!Number.isFinite(ev.pointerId)||
     (Number.isFinite(ev.buttons)&&ev.buttons!==1)||!presentationReady())return;
   const frame=sideGripFrame();
   if(!frame)return;
   const part=ev.target.closest?.('[data-part]')?.dataset.part;
   const target=part==='object'||part==='screen'?part:mode;
   if(!(target==='object'||target==='screen'))return;
   const p=svgX(ev,frame);if(p===null)return;
   const key=target==='object'?'u':'s';
   pointer={side:true,id:ev.pointerId,type:ev.pointerType,at:ev.timeStamp,frame,start:p,key,value:state[key]};
   capture(ev);if(!viewport.hasPointerCapture?.(ev.pointerId)){stop();return;}
   if(mode!==target){mode=target;if(!stage&&returnView)returnView={view,mode};syncControls();}
   return;
  }
  if(!stage||touches.size>=2||touches.has(ev.pointerId))return;
  if(pointer){
   // Keep the existing physical rail-to-pinch transfer, but only when
   // both actual touch captures are valid; do not surrender the rail to
   // a refused capture or a foreign device.
   if(view!=='orbit'||!pointer.axis||pointer.type!=='touch'||ev.pointerType!=='touch'||ev.pointerId===pointer.id||
     ev.isPrimary!==false||!cameraContact(ev))return;
   if(!cameraCaptured(pointer.id)){stop();return;}
   if(!cameraSurface()||ev.timeStamp<pointer.at)return;
   capture(ev);if(!cameraCaptured(ev.pointerId))return;
   touches.set(pointer.id,{type:pointer.type,primary:true,at:pointer.at,point:pointer.last});
   pointer=null;delete lab.dataset.grip;
   touches.set(ev.pointerId,cameraOwner(ev));queue();return;
  }
  if(touches.size){
   const [id,owner]=touches.entries().next().value;
   if(!cameraCaptured(id)||!cameraSurface()){stop();return;}
   if(owner.type!=='touch'||ev.pointerType!=='touch'||ev.isPrimary!==false||!cameraContact(ev)||ev.timeStamp<owner.at)return;
  }
  if(!touches.size){
   const axis=stage.pickRail?.(ev.clientX,ev.clientY);
   // A physical instrument owns its ray hit, even when a new pose has
   // not been presented or the caller cannot establish a real primary
   // pointer lease. Do not reinterpret a rejected grip as camera motion.
   if(axis){
    const key=axis.part==='height'?'h':axis.part==='object'?'u':'s';
    if(pending||!presentationReady()||!Number.isFinite(ev.pointerId)||ev.isPrimary!==true||
      !Number.isFinite(ev.timeStamp)||ev.ctrlKey||ev.altKey||ev.metaKey||
      ![ev.clientX,ev.clientY].every(Number.isFinite)||ev.buttons!==1||
      (key==='h'&&(pendingParameters||invalidPosition))){ev.preventDefault();return;}
    pointer={id:ev.pointerId,type:ev.pointerType,start:point(ev),last:point(ev),axis,rect:gripRect(),key,value:state[key],at:ev.timeStamp};
    lab.dataset.grip=axis.part;
    capture(ev);if(!viewport.hasPointerCapture?.(ev.pointerId))stop();return;
   }
  }
  if(!cameraSurface()||!cameraContact(ev)||(!touches.size&&ev.isPrimary!==true))return;
  capture(ev);
  if(!cameraCaptured(ev.pointerId)){if(!touches.size)viewport.classList.remove('active');return;}
  touches.set(ev.pointerId,cameraOwner(ev));
 }
 function retireFilm(){
  const p=pointer;if(!p?.film)return;
  // A lost visual lease must not move the measurement ruler or the pan
  // from the last submitted film. Keep the older deliberate cancel rule.
  if(inspection&&p.presentedFilm){
   const seen=p.presentedFilm;inspection.z=seen.z;inspection.y=seen.y;
   if(p.rule)inspection.ruleAt=p.ruleAt=seen.ruleAt;
  }
  stop();queue();
 }
 function filmPan(ev,end=false){
  const p=pointer;if(!p?.film)return;
  if(!inspection||document.hidden||!stage||canvas.hidden||canvas.getAttribute?.('hidden')!==null||
    canvas.style.visibility==='hidden'||stage.hasPresented?.()===false){retireFilm();return;}
  if(!viewport.hasPointerCapture?.(p.id)||(!end&&ev.buttons===0)||
    gripRect().some((n,i)=>!Number.isFinite(n)||Math.abs(n-p.rect[i])>.01)){stop();return;}
  if(ev.isPrimary===false||p.type&&ev.pointerType&&p.type!==ev.pointerType||
    Number.isFinite(ev.timeStamp)&&Number.isFinite(p.at)&&ev.timeStamp<p.at)return;
  if(![ev.clientX,ev.clientY].every(Number.isFinite))return;
  if(Number.isFinite(ev.timeStamp))p.at=ev.timeStamp;
  if(p.rule){inspection.ruleAt=Math.max(-5.44,Math.min(4.98,p.ruleAt+(ev.clientX-p.start[0])*p.scale));ev.preventDefault();queue();return;}
  inspection.z=p.z-(ev.clientX-p.start[0])*p.scale;
  inspection.y=p.y+(ev.clientY-p.start[1])*p.scale;
  ev.preventDefault();queue();
 }
 function move(ev){
  if(pointer?.id===ev.pointerId){
   if(pointer.film){filmPan(ev);return;}
   if(pointer.axis){
    // All three physical handles use the same real current capture, not
    // a hover or an earlier queued event. Only the height handle is blocked
    // by unapplied parameters or invalid fields; the distance carriages may
    // still intentionally repair an invalid typed distance.
    if(ev.isPrimary===false||pointer.type&&ev.pointerType&&pointer.type!==ev.pointerType||
      Number.isFinite(pointer.at)&&Number.isFinite(ev.timeStamp)&&ev.timeStamp<pointer.at)return;
    // A held carriage can continue between ordinary queued draws, but
    // not after its actual WebGL frame/buffer ceased to be current.
    if(gripFrameChanged()||document.hidden||canvas.hidden||canvas.getAttribute?.('hidden')!==null||
      canvas.style.visibility==='hidden'||!stage||stage.hasPresented?.()===false||
      !viewport.hasPointerCapture?.(ev.pointerId)||(pointer.key==='h'&&(pendingParameters||invalidPosition))||
      !axisPacket(pointer,ev,ev.type==='pointerup')){stop();return;}
    if(![ev.clientX,ev.clientY].every(Number.isFinite))return;
    // A stale sample cannot rewind the last genuine actual carriage motion
    // or cancel a still-current held hand, even between painted frames.
    if(Number.isFinite(ev.timeStamp))pointer.at=ev.timeStamp;
    if(pointer.key==='h'){
     const dx=(ev.clientX-pointer.start[0])*pointer.axis.x+(ev.clientY-pointer.start[1])*pointer.axis.y;
     const h=Math.abs(dx)<.08?pointer.value:Math.max(.75,Math.min(3,Math.round((pointer.value+dx)*4)/4));
     pointer.last=point(ev);
     if(h!==state.h){const next=rules.solve({...state,h});if(next.ok){state=next.params;run=next;solution=run.solution;$('imaging-custom-h').value=pretty(h);syncReadings();syncControls();queue();}}
     ev.preventDefault();return;
    }
    const {start,axis,key,value}=pointer;
    pointer.last=point(ev);
    const dx=(ev.clientX-start[0])*axis.x+(ev.clientY-start[1])*axis.y;
    // A tap (or motion across the rail, rather than along it) keeps an
    // exact typed position, even if the ruler ticks are less precise.
    const still=Math.abs(dx)<.05;
    const next=still?value:Math.round((value+(key==='u'?-dx:dx))*10)/10;
    if(next!==state[key])change(key,next,true,pointer);
    ev.preventDefault();return;
   }
   if(pointer.side){
    if(staleSide(pointer,ev))return;
    if(gripFrameChanged()||!viewport.hasPointerCapture?.(ev.pointerId)||
      (ev.type==='pointermove'&&Number.isFinite(ev.buttons)&&ev.buttons!==1)){stop();return;}
    if(Number.isFinite(ev.timeStamp))pointer.at=ev.timeStamp;
   }
   const q=svgX(ev,pointer.frame);if(q===null)return;
   const dx=(q-pointer.start)/pointer.frame[3];
   // Use the same ruler tolerance as the 3D grab. The side view must not
   // change an exact setup (or its optical regime) on vertical motion.
   const next=Math.abs(dx)<.05?pointer.value:Math.round((pointer.value+(pointer.key==='u'?-dx:dx))*10)/10;
   if(next!==state[pointer.key])change(pointer.key,next,true,pointer);
   ev.preventDefault();return;
  }
  const contact=touches.get(ev.pointerId);if(!contact)return;
  if(!cameraSurface()||[...touches.keys()].some(id=>!cameraCaptured(id))){stop();return;}
  if(!cameraPacket(contact,ev))return;
  if(ev.buttons!==1){stop();return;}
  if(![ev.clientX,ev.clientY].every(Number.isFinite))return;
  const old=contact.point,now=point(ev);
  const partner=[...touches].find(([id])=>id!==ev.pointerId)?.[1]?.point;
  if(partner){
   const d=(p)=>Math.hypot(p[0]-partner[0],p[1]-partner[1]);
   if(d(old)>1)zoomBy(d(now)/d(old));
  }else adjustCamera((now[0]-old[0])*.5,(old[1]-now[1])*.36);
  contact.point=now;contact.at=ev.timeStamp;
  ev.preventDefault();
 }
 function stop(ev){
  const contact=ev&&touches.get(ev.pointerId);
  if(contact&&cameraCaptured(ev.pointerId)){
   // A delayed lost-capture event cannot revoke the current lease, nor
   // can a previous or foreign owner's terminal event end this contact.
   if(ev.type==='lostpointercapture'||!cameraPacket(contact,ev))return;
  }
  const active=ev?[(pointer?.id===ev.pointerId||touches.has(ev.pointerId))?ev.pointerId:null]:
   [pointer?.id,...touches.keys()];
  if(!ev||ev.pointerId===pointer?.id){
   if(pointer?.side&&ev){
    // A genuine lost capture ends ownership even if its event timestamp is
    // old; a delayed notification cannot cancel a still-owned contact.
    const lost=ev.type==='lostpointercapture';
    if(lost?viewport.hasPointerCapture?.(pointer.id):staleSide(pointer,ev))return;
    if(ev.type==='pointerup'&&ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0))move(ev);
   }
   if(pointer?.axis&&ev){
    // Capture itself is authoritative: a delayed notification while the
    // current hand still owns capture is noise, but an already lost
    // capture must release the grip even if its reported time is older.
    if(ev.type==='lostpointercapture'){
     if(viewport.hasPointerCapture?.(pointer.id))return;
    }else if(ev.isPrimary===false||pointer.type&&ev.pointerType&&pointer.type!==ev.pointerType||
      Number.isFinite(pointer.at)&&Number.isFinite(ev.timeStamp)&&ev.timeStamp<pointer.at)return;
   }
   if(pointer?.film&&ev){
    if(ev.type==='lostpointercapture'&&viewport.hasPointerCapture?.(ev.pointerId)||ev.isPrimary===false||
      pointer.type&&ev.pointerType&&pointer.type!==ev.pointerType||
      Number.isFinite(ev.timeStamp)&&Number.isFinite(pointer.at)&&ev.timeStamp<pointer.at)return;
    if(ev.type==='pointerup'&&ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0))filmPan(ev,true);
   }
   if(pointer?.rule&&inspection&&!(ev?.type==='pointerup'&&ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0))){inspection.ruleAt=pointer.ruleAt;queue();}
   const refit=!!pointer?.axis;
   if(refit&&ev?.type==='pointerup'&&ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0)&&
     Number.isFinite(ev.clientX)&&Number.isFinite(ev.clientY))move(ev);
   pointer=null;delete lab.dataset.grip;
   if(refit)queue();
  }
  if(ev)touches.delete(ev.pointerId);
  else touches.clear();
  for(const id of new Set(active))if(id!=null){
   try{if(viewport.hasPointerCapture?.(id))viewport.releasePointerCapture(id);}catch(_){}
  }
  if(!pointer&&!touches.size)viewport.classList.remove('active');
  syncFocalQuick();
 }
 function press(ev){
  if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
  if(observer){
   if(ev.key==='Escape'||ev.key==='Home'){ev.preventDefault();setObserver(false);virtualButton?.focus({preventScroll:true});}
   return;
  }
  if(inspection){
   if(ev.key==='Escape'||ev.key==='Home'){ev.preventDefault();setInspection(false);return;}
   if(['+','=','-','_'].includes(ev.key)){ev.preventDefault();zoomBy(['+','='].includes(ev.key)?1.18:1/1.18,true);return;}
   if(inspection.rule&&ev.shiftKey&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){
    ev.preventDefault();stop();inspection.ruleAt=Math.max(-5.44,Math.min(4.98,inspection.ruleAt+(ev.key==='ArrowRight'?.1:-.1)));queue();return;
   }
   const d=inspection.span*.15,dirs={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,d],ArrowDown:[0,-d]};
   if(dirs[ev.key]){ev.preventDefault();stop();inspection.z+=dirs[ev.key][0];inspection.y+=dirs[ev.key][1];queue();}
   return;
  }
  if(pointer?.axis)stop();
  if(mode!=='orbit'&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){
   const k=mode==='object'?'u':'s', step=ev.shiftKey?1:.1, direction=ev.key==='ArrowRight'?1:-1;
   change(k,state[k]+(k==='s'?direction:-direction)*step);ev.preventDefault();return;
  }
  if(view!=='orbit'||!stage)return;
  const shift=({ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,8],ArrowDown:[0,-8]})[ev.key];
  if(shift){adjustCamera(...shift);ev.preventDefault();return;}
  if(['+','=','-','_'].includes(ev.key)){zoomBy(ev.key==='+'||ev.key==='='?1.18:1/1.18,true);ev.preventDefault();}
  if(ev.key==='Home'){reset();ev.preventDefault();}
 }
 function record(){
  if(!evidence||pendingParameters||invalidPosition||!visibleSurface())return;
  // A numeric change or alignment can precede the next actual 3D/side
  // drawing. Sign off only the same receiver and observation that has been
  // presented, not a new reading over the previous clear/blurred film.
  if(pending||!presentationReady()){
   if(frameRequest!==null)cancelAnimationFrame(frameRequest);
   try{paintFrame();}catch(_){queue();put('record-status','光具座尚未完成呈现，请稍后再记录。');return;}
  }
  if(!evidence||pendingParameters||invalidPosition)return;
  if(!presentationReady()){put('record-status','光具座尚未完成呈现，请稍后再记录。');return;}
  // The physical ruler display may round; the notebook must replay the
  // actual accepted screen coordinate, not another position on that ruler.
  const q=solution, key=JSON.stringify([q.u,q.s,q.f,q.h,q.kind,q.reach,run.screen?.status,run.screen?.placement,numeral(q.v)]);
  const item={key,u:q.u,s:q.s,f:q.f,h:q.h,img:Number.isFinite(q.height)?cm(Math.abs(q.height),2):'—',v:imagePos(q),property:imageProperties(q),seen:surfaceReading(q),near:run.screen?.status==='near-image-plane'};
  const current=records.findIndex(r=>r.key===key);
  if(current>=0)records.splice(current,1);
  records.push(item);
  // Retain the original recent-observation window and duplicate recency.
  // Announce replacement only when a genuinely new row retires the oldest.
  const replaced=records.length>JOURNAL_LIMIT;
  if(replaced)records.shift();
  renderRecords();
  put('record-status','已记录物距 '+objectCm(q.u)+' 的一组对照。'+
    (replaced?'本次替换最早一组，仍保留最近'+JOURNAL_LIMIT+'组。':'')+
    (document.fullscreenElement===lab?'下方对照表可查看。':''));
 }
 function renderRecords(){
  const title='对照记录（最近'+JOURNAL_LIMIT+'组）';
  if($('journal-title').textContent!==title)put('journal-title',title);
  const has=records.length>0;
  $('journal').hidden=!has;$('journal-empty').hidden=has;$('journal-table').hidden=!has;$('clear-records').disabled=!has;
  const rows=records.slice().sort((a,b)=>b.u-a.u||a.s-b.s).map(r=>{
   const row=document.createElement('tr');
   for(const [column,txt] of [objectCm(r.u),r.v,r.property,objectCm(r.s),r.seen,r.f+' cm',String(r.h)+' cm',r.img].entries()){
    const td=document.createElement('td');td.textContent=txt;
    if((column===3&&String(r.s).length>8)||(column===6&&String(r.h).length>8)){
     td.style.whiteSpace='normal';td.style.overflowWrap='anywhere';td.style.minWidth='6em';td.style.maxWidth='11em';
    }
    if(column===4&&r.near)td.dataset.imagePlaneSide='';
    row.append(td);
   }
   return row;
  });
  $('journal-rows').replaceChildren(...rows);
 }
 for(const [key,prefix] of order){
  $(prefix+'-distance').addEventListener('input',e=>change(key,e.target.valueAsNumber));
  $(prefix+'-number').addEventListener('change',e=>{
   const el=e.target,n=el.valueAsNumber,low=key==='u'?3:2,high=key==='u'?20:24;
   if(!Number.isFinite(n)||n<low||n>high){
    el.setAttribute('aria-invalid','true');
    positionErrors.set(key,(key==='u'?'物距':'光屏位置')+'可填 '+low+'–'+high+' cm。该距离未应用。');
    positionErrorStatus();syncControls();return;
   }
   change(key,n,true);el.value=positionInput(key,state[key]);
  });
  $(prefix+'-number').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur();}});
 }
 for(const k of ['f','h'])$('imaging-custom-'+k).addEventListener('input',e=>{
  if(pointer?.key==='h')stop();
  e.target.removeAttribute('aria-invalid');
  // Explicitly returning both text fields to the accepted optical values
  // withdraws this draft, not a new optical change or a frame receipt.
  const f=$('imaging-custom-f'),h=$('imaging-custom-h');
  const restoring=pendingParameters&&e.isComposing!==true&&!document.hidden&&document.hasFocus?.()===true&&
    document.activeElement===e.target&&f.getAttribute('aria-invalid')!=='true'&&h.getAttribute('aria-invalid')!=='true';
  const exact=restoring?rules.validate({...state,f:f.value.trim(),h:h.value.trim()}):null;
  if(exact?.ok&&Object.is(exact.params.f,state.f)&&Object.is(exact.params.h,state.h)){
   pendingParameters=null;positionErrorStatus();
  }else deferParameters('自由参数未应用，点「应用」继续。');
  syncControls();
 });
 $('imaging-custom-form').addEventListener('submit',e=>{e.preventDefault();customize();});
 $('imaging-custom-default').addEventListener('click',()=>customize(true));
 for(const b of document.querySelectorAll('[data-distance]'))b.addEventListener('click',()=>change('u',Number(b.dataset.distance)));
 (focalChoiceFold??focalFold).addEventListener('toggle',()=>syncFocalQuick(true));
 focalSelect?.addEventListener('change',chooseFocalQuick);
 for(const k of ['orbit','side','top'])$('view-'+k).addEventListener('click',()=>setView(k));
 for(const k of ['orbit','object','screen'])$('mode-'+k).addEventListener('click',()=>setMode(k));
 $('zoom-in').addEventListener('click',()=>zoomBy(1.18,true));$('zoom-out').addEventListener('click',()=>zoomBy(1/1.18,true));
 $('reset-view').addEventListener('click',reset);
 $('light-toggle').addEventListener('click',toggleEvidence);
 $('show-guides').addEventListener('change',e=>{guides=e.target.checked;queue();});
 virtualButton?.addEventListener('click',()=>{setObserver(!observer);if(observer)viewport.focus({preventScroll:true});});
 eyeCompare?.addEventListener('click',()=>{if(observer){observer.bare=!observer.bare;syncControls();queue();}});
 ruleButton?.addEventListener('click',()=>{
  if(!inspection)return;stop();inspection.rule=!inspection.rule;syncControls();queue();viewport.focus({preventScroll:true});
 });
 filmButton?.addEventListener('click',()=>{setInspection(!inspection);if(inspection)viewport.focus({preventScroll:true});});
 viewport.addEventListener('dblclick',e=>{
  // A double tap is a physical shortcut, not a pick against the
  // previous carriage or camera while a new view is queued. An idle
  // refit of exactly the same presented setup is still a legitimate tap.
  if(!inspection&&!observer&&stage&&evidence&&view!=='side'&&presented?.camera===camera&&
    presented.surface===canvas&&canvas.style.visibility!=='hidden'&&presentationReady()&&stage.hitFilm?.(e.clientX,e.clientY)){
   e.preventDefault();setInspection(true);viewport.focus({preventScroll:true});
  }
 });
 $('focus-screen').addEventListener('click',()=>{
  if(!evidence||solution.kind!=='real'||solution.reach!=='on-stage')return;
  if(alignmentSourceIssue()){syncControls();return;}
  change('s',run.screen?.alignPosition??solution.v,true);
 });
 $('record-case').addEventListener('click',record);
 $('clear-records').addEventListener('click',()=>{
  const clear=$('clear-records'),awake=()=>!document.hidden&&document.hasFocus?.()!==false;
  const usable=el=>{
   if(!el.isConnected||el.disabled||el.closest('[hidden],[inert]'))return false;
   const bounds=el.getBoundingClientRect(),style=window.getComputedStyle(el);
   return bounds.width>0&&bounds.height>0&&style.display!=='none'&&style.visibility==='visible';
  };
  const owned=!embedded&&records.length>0&&awake()&&document.activeElement===clear&&usable(clear);
  records=[];renderRecords();put('record-status','已清空对照记录。');
  // The clear button disappears with its journal; preserve an owned keyboard
  // focus at an existing classroom action without stealing external focus.
  if(owned&&awake()&&(document.activeElement===clear||document.activeElement===document.body)){
   const next=[$('record-case'),$('light-toggle')].find(usable);
   next?.focus();
  }
 });
 $('fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}
  catch(_){put('record-status','当前浏览器不支持页面内全屏。');}
 });
 $('exit-fullscreen')?.addEventListener('click',()=>document.fullscreenElement&&document.exitFullscreen());
 document.addEventListener('fullscreenchange',()=>{rememberedFilm=null;if($('exit-fullscreen'))$('exit-fullscreen').hidden=!document.fullscreenElement;queue();});
 viewport.addEventListener('pointerdown',e=>{start(e);syncFocalQuick();});viewport.addEventListener('pointermove',move);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,stop);
 viewport.addEventListener('keydown',press);
 viewport.addEventListener('wheel',e=>{
  if(observer||document.activeElement!==viewport||(!inspection&&view!=='orbit')||e.ctrlKey||pointer?.axis)return;
  e.preventDefault();
  const scale=Math.exp(-Math.max(-220,Math.min(220,e.deltaY))*.002);
  if(scale>1&&!embedded&&!inspection&&!camera.heightFocus&&!pending&&!pointer&&!touches.size&&
      !document.hidden&&canvas.style.visibility!=='hidden'&&presentationReady()){
   const focus=stage?.heightGaugeFocusAt?.(solution,e.clientX,e.clientY);
   if(focus)camera={...camera,heightFocus:focus};
  }
  zoomBy(scale);
 },{passive:false});
 document.addEventListener('visibilitychange',()=>{
  syncFocalQuick(true);if(document.hidden){rememberedFilm=null;if(pointer?.side||pointer?.film||pointer?.axis||touches.size)stop();}
  // A hidden document can invalidate the presented frame before its
  // visibility notification arrives. On return, paint a current apparatus
  // so a legitimate new hand may acquire its actual geometry again.
  else queue();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&observer&&!e.defaultPrevented){e.preventDefault();setObserver(false);virtualButton?.focus({preventScroll:true});return;}
  if(e.key==='Escape'&&inspection&&!e.defaultPrevented){e.preventDefault();setInspection(false);filmButton?.focus({preventScroll:true});}});
 window.addEventListener('blur',()=>{rememberedFilm=null;stop();syncFocalQuick(true);});
 window.addEventListener('pagehide',()=>{rememberedFilm=null;if(touches.size)stop();});
 window.addEventListener('focus',()=>syncFocalQuick(true));
 window.addEventListener('scroll',()=>{if(gripFrameChanged())stop();},true);
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();gpuGeneration++;
  const retiredFocus=observerLossFocus();
  if(stage){parkedStage=stage;returnView={view,mode};}
  rememberedFilm=null;observer=null;inspection=null;stage=null;stop();leaveHeightFocus();view='side';if(mode==='orbit')mode='screen';
  renderNote.hidden=false;renderNote.textContent=noWebGL;
  canvas.hidden=true;diagram.removeAttribute('hidden');
  syncControls();queue();restoreObserverLossFocus(retiredFocus);
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  const generation=gpuGeneration;
  requestAnimationFrame(()=>{
   // A hidden tab can defer this frame past a newer loss. Keep the
   // working side diagram until the most recent loss really recovers.
   if(generation!==gpuGeneration||!parkedStage)return;
   stop();stage=parkedStage;parkedStage=null;
   if(returnView){view=returnView.view;mode=returnView.mode;}
   returnView=null;renderNote.hidden=true;
   syncControls();queue();
  });
 });
 new ResizeObserver(()=>{rememberedFilm=null;if(pointer?.axis||pointer?.film||(pointer?.side&&gripFrameChanged()))stop();if(camera.heightFocus){leaveHeightFocus();syncControls();}queue();}).observe(viewport);
 safeRenderer();syncSliders();syncControls();syncReadings();queue();
})();

