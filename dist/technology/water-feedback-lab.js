(function(){
'use strict';
const C=window.WaterFeedbackCore,S=window.WaterFeedbackStage,E=window.WaterFeedbackEvidence,Q=window.ReactionRateClock,O=window.ReactionRateOrbit;
const $=k=>document.getElementById('wf-'+k), canvas=$('canvas'), viewport=$('viewport'), objError=$('error'), lab=$('lab'), fallback=$('fallback');
if(!C||!S||!E||!Q){objError.hidden=false;objError.textContent='教具组件未加载完整，刷新后再试。';return;}
const inputNames={area:'area',initial:'initial',target:'target',flow:'flow',loss:'loss',openStart:'open-start',openDuration:'open-duration',
  disturbanceTime:'disturbance-time',disturbanceDepth:'disturbance-depth',band:'band',sensorFaultAt:'sensor-fault-at'};
const fields=Object.fromEntries(Object.entries(inputNames).map(([k,v])=>[k,$(v)]));
const numericNames={area:'槽截面积',initial:'起始水位',target:'目标水位',flow:'泵流量',loss:'持续流失需求',openStart:'开环开始',
  openDuration:'开环开启时长',disturbanceTime:'抽低时间',disturbanceDepth:'抽低深度',band:'回差宽度',sensorFaultAt:'断线时刻'};
const norm=x=>String(x).trim().normalize('NFKC').replaceAll('−','-'), frac=n=>n===0?'0':Math.abs(n)<.001?n.toExponential(3):String(Number(n.toPrecision(6)));
const guesses=[...document.querySelectorAll('[name="wf-guess"]')], notebook=E.create(), stageNote=$('stage-note'), visibleNote=stageNote.textContent;
let solution=C.solve(), basis=C.series();
let stage=null;
try{stage=S.create(canvas);}catch(_){/* the same numerical lesson remains available */}
let view=stage?'orbit':'front', orbit=null, clock=null, playing=false, contextLost=false, evidenceReceipt=null;
let pageAway=false,returnPending=false,nativePending=false,retryFrame=0,retryBudget=0;
const sceneReady=()=>Boolean(stage&&!contextLost);
let camera={azimuth:344,elevation:23,zoom:1,allowCrop:false}, prediction=null, checked=false, seekSnapshot=null,targetDrag=null;
function rawInputs(){
  return Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,k==='sensorFaultAt'&&!$('fault-enabled').checked?null:norm(n.value)]));
}
function activeConfig(){
  const p={...solution.paramsExact};delete p.t;return p;
}
let draftKey=null,canonicalDraft=null;
function dirty(){
  const a=activeConfig(),b=rawInputs(),keys=Object.keys(a);
  if(keys.every(k=>a[k]===b[k]))return false;
  // A different spelling is not necessarily a different experiment.
  // Reuse the model's exact decimal validation (never Number equality),
  // keeping the last input result so animation frames do not reparse it.
  const key=JSON.stringify(b);
  if(key!==draftKey){draftKey=key;canonicalDraft=C.canonicalParams({...b,t:0});}
  return !canonicalDraft||keys.some(k=>a[k]!==canonicalDraft[k]);
}
function syncFault(){fields.sensorFaultAt.disabled=!$('fault-enabled').checked;}
function syncFields(){
  const ps=activeConfig();
  for(const [k,n] of Object.entries(fields)){
    if(k==='sensorFaultAt'){
      $('fault-enabled').checked=ps[k]!==null&&ps[k]!==undefined;
      n.value=$('fault-enabled').checked?ps[k]:'8';
    }else n.value=ps[k];
  }
  syncFault();
}
function clearPrediction(){
  prediction=null;checked=false;for(const r of guesses)r.checked=false;
}
function cancelError(){
  objError.hidden=true;objError.textContent='';
  for(const n of Object.values(fields))n.removeAttribute('aria-invalid');
}
const labelFor={open:'开环 · 按时钟',feedback:'闭环 · 看水位'};
function status(id,g){
  if(id==='feedback'&&g.sensor?.status==='disconnected')return '传感器断线 · 探头无读数 · 泵已关';
  if(g.pumpOn&&g.inflowRate<=0)return '泵命令开 · 实际无入流';
  if(g.pumpOn)return '泵开 · 入流 '+frac(g.inflowRate)+' mL/s';
  return '泵关';
}
function readingsMarkup(){
  return ['open','feedback'].map(id=>{
    const g=solution.groups[id];
    return '<div data-water-group="'+id+'" data-water-height="'+g.height+'" data-water-pump="'+String(g.pumpOn)+'" data-water-sensor="'+(g.sensor?.status||'not-used')+'"><strong>'+
       labelFor[id]+' · '+frac(g.height)+' cm</strong><span>'+status(id,g)+(solution.params.loss>0?
         ' · <span data-water-live-loss="'+g.actualLossRate+'">实际流失 '+frac(g.actualLossRate)+' mL/s</span>':'')+
       (frac(g.height)===frac(solution.params.target)&&Number(g.targetDeficitExact)>0?'。读数经舍入，水位仍略低于目标。':'')+'</span></div>';
  }).join('');
}
// A missing native submission is not a new visible apparatus. While the
// existing numerical/curve view remains authoritative, keep the canvas
// layout for a recovery render and retire any grip belonging to the old view.
function cancelSceneRetry(){if(retryFrame)cancelAnimationFrame(retryFrame);retryFrame=0;}
function clearNativePending(){
  if(!nativePending)return;
  nativePending=false;retryBudget=0;cancelSceneRetry();
  canvas.style.visibility='';canvas.tabIndex=0;fallback.style.position='';fallback.style.inset='';
}
function retryScene(){
  if(!nativePending||!sceneReady()||playing||pageAway||document.hidden||retryFrame||retryBudget<=0)return;
  retryFrame=requestAnimationFrame(()=>{
    retryFrame=0;if(!nativePending||!sceneReady()||playing||pageAway||document.hidden)return;
    retryBudget--;drawScene();
  });
}
function pendingScene(){
  if(!nativePending){nativePending=true;retryBudget=8;}
  finishTarget(false,false);orbit?.cancel();
  canvas.style.visibility='hidden';canvas.tabIndex=-1;
  const viewKeys=['orbit','front','yaw','pitch','view-reset'];
  if(document.activeElement===canvas||viewKeys.some(k=>document.activeElement===$(k)))
    $(dirty()?'apply':'run').focus();
  fallback.hidden=false;fallback.style.position='absolute';fallback.style.inset='0';
  stageNote.textContent='三维台架暂停，可用同一数模的水位和曲线继续。';$('angle').textContent='';
  for(const k of viewKeys)$(k).disabled=true;
  for(const k of ['orbit','front'])$(k).setAttribute('aria-pressed','false');
  fallback.innerHTML='<p class="hint">三维画面不可用；两槽的水位、读数与记录不变。</p>';
  retryScene();
}
function drawScene(){
  const available=sceneReady(),isOrbit=available&&view==='orbit',clip=x=>((Math.round(x)%360)+360)%360;
  // Comparing the printed rulers is a full-instrument view. Keep the teacher's
  // free camera untouched, so returning to an inspected part restores it exactly.
  const shownCamera=isOrbit?camera:{...camera,zoom:1,allowCrop:false};
  $('orbit').disabled=$('front').disabled=!available;
  for(const k of ['yaw','pitch','view-reset'])$(k).disabled=!isOrbit||!orbit;
  $('orbit').setAttribute('aria-pressed',String(isOrbit));$('front').setAttribute('aria-pressed',String(available&&!isOrbit));
  canvas.hidden=!available;fallback.hidden=available;
  stageNote.textContent=available?(shownCamera.allowCrop&&shownCamera.zoom>1?visibleNote+' 近看隐藏状态牌，读数仍在下方；复位可恢复。':visibleNote)+(typeof stage.beginTarget==='function'&&solution.paramsExact.t==='0'&&!playing&&!dirty()&&$('mark').checked?' 0 秒可拖橙色尺标。':''):(contextLost?'三维台架暂停，可用同一数模的水位和曲线继续。':'此浏览器没有开启 3D，可用同一数模的水位和曲线继续。');
  $('angle').textContent=isOrbit?'横 '+clip(camera.azimuth)+'° · 竖 '+clip(camera.elevation)+'°':'';
  if(available){
    try{
      const presented=stage.render({snapshot:solution,camera:shownCamera,view,showTarget:$('mark').checked,targetPreview:targetDrag?.value});
      if(presented===false)throw new Error('stage presentation unavailable');
      if(presented===null){pendingScene();return;}
      clearNativePending();
    }catch(_){
      // A renderer can fail before dispatching a WebGL loss event. Do not
      // let a failed projection halt the model, turn a preview into an
      // applied goal, or leave its previous readings beside a newer trial.
      contextLost=true;clearNativePending();finishTarget(false,false);orbit?.cancel();drawScene();
    }
  }else {clearNativePending();fallback.innerHTML='<p class="hint">三维画面不可用；两槽的水位、读数与记录不变。</p>';}
}
const atEnd=()=>solution.paramsExact.t==='120';
const observationKey=()=>JSON.stringify(solution.paramsExact);
function draw(){
  // A success/duplicate receipt belongs only to the exact observation
  // that was saved. A later frame or different trial keeps the notebook
  // entry, but must not claim that the newly displayed state was saved.
  if(evidenceReceipt!==null&&evidenceReceipt!==observationKey()){
    evidenceReceipt=null;$('evidence-status').textContent='';
  }
  drawScene();$('readings').innerHTML=readingsMarkup();
  const d=dirty(),t=solution.t,end=atEnd(),notes=notebook.getRecords(solution);
  const printed=t.toFixed(2),timeLabel=t>0&&t<.01?frac(t):!end&&printed==='120.00'?'≈120':printed;
  // The range is coarse, but its end positions must still leave a
  // native change for Home/End or a tap after a precise interior seek.
  const step=Math.max(1,Math.min(1199,Math.round(t*10)));
  const time=$('time');
  $('time-now').textContent=timeLabel+' s';$('time-now').title=solution.paramsExact.t+' s';
  time.value=solution.paramsExact.t==='0'?'0':end?'120':String(step/10);
  time.setAttribute('aria-valuetext',timeLabel+' 秒');
  $('run').textContent=playing?'暂停':end?'从头播放':'开始';
  for(const k of ['run','step','t0','time','jump-disturb','time-value','seek'])$(k).disabled=d;
  $('step').disabled=d||end;
  for(const g of guesses)g.disabled=d;
  $('check').disabled=d||!prediction;$('check').textContent=checked?'收起核对':'核对当前对照';
  $('check').setAttribute('aria-expanded',String(checked&&!d));
  $('clear').disabled=d||!notes.length;$('save').disabled=d;
  if(typeof notebook.render==='function')notebook.render($('evidence'),{solution,series:basis,prediction,checked:checked&&!d});
  else E.render($('evidence'),{solution,series:basis,prediction,checked:checked&&!d,records:notes});
}
function refreshTime(t,state){
  playing=state.running;
  const q=seekSnapshot?.t===t?seekSnapshot:C.solve({...activeConfig(),t:String(t)});
  if(q.ok)solution=q;
  draw();
}
// Rendering observes published transport state; reading a wall-time getter
// here could advance the controller and replace the very snapshot being drawn.
clock=Q.create({onTime:refreshTime,onStatus:state=>{playing=state.running;draw();}});
function jump(raw){
  finishTarget(false);
  if(dirty())return false;
  const q=C.solve({...activeConfig(),t:String(raw)});
  if(!q.ok)return false;
  clock.suspend();
  seekSnapshot=q;
  try{clock.seek(q.t);solution=q;}finally{seekSnapshot=null;}
  draw();return true;
}
function updateDraft(){
  finishTarget(false);
  const changed=dirty();
  if(changed)clock.suspend();
  syncFault();cancelError();
  if(changed)clearPrediction();
  $('param-status').textContent=changed?'有参数未应用，两槽仍用原来的设置。':'参数与台架一致。';
  draw();
}
for(const n of Object.values(fields))n.addEventListener('input',updateDraft);
$('fault-enabled').addEventListener('change',updateDraft);
function applyForm(){
  cancelError();
  const raw=rawInputs(),next=C.solve({...raw,t:0});
  if(!next.ok){
    const fld=fields[next.field];if(fld){const d=fld.closest('details');if(d)d.open=true;fld.setAttribute('aria-invalid','true');fld.focus();}
    objError.hidden=false;objError.textContent=(numericNames[next.field]||'参数')+'：'+(next.message||'输入不在模型范围。');
    draw();return;
  }
  clock.pause();solution=next;basis=C.series({...raw,t:0});syncFields();clearPrediction();clock.reset();draw();
  $('param-status').textContent='两槽已应用同一条件，回到 0 秒。';
}
$('form').addEventListener('submit',ev=>{ev.preventDefault();finishTarget(false);applyForm();});
$('reset').addEventListener('click',()=>{
  finishTarget(false);clock.pause();solution=C.solve();basis=C.series();syncFields();cancelError();clearPrediction();clock.reset();draw();
  $('param-status').textContent='已恢复示例；主动保存的旧记录没有删除。';
});
$('run').addEventListener('click',()=>{
  finishTarget(false);if(dirty()||pageAway||document.hidden)return;
  // The teacher is pausing the last displayed observation, not seeking.
  // Don't cross an unseen draw-off, fault or sampling event on the click.
  if(playing){clock.suspend();return;}
  if(atEnd())clock.reset();
  // A precise value immediately below 120 can project to the same Number.
  // The next representable step is the real end, not the start of a new run.
  else if(solution.t===120){jump('120');return;}
  clock.start();
});
$('time').addEventListener('input',e=>jump(e.currentTarget.value));
$('jump-disturb').addEventListener('click',()=>jump(solution.paramsExact.disturbanceTime));
function manualSeek(){
  if(dirty())return;
  const field=$('time-value');
  const moved=jump(norm(field.value));
  evidenceReceipt=null;
  if(moved){field.removeAttribute('aria-invalid');$('evidence-status').textContent='已跳到指定时刻。';}
  else{field.setAttribute('aria-invalid','true');$('evidence-status').textContent='请输入 0 至 120 的十进制秒数。';}
}
$('seek').addEventListener('click',manualSeek);
$('time-value').addEventListener('input',e=>e.currentTarget.removeAttribute('aria-invalid'));
$('time-value').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();manualSeek();}});
$('step').addEventListener('click',()=>{
  if(dirty()||atEnd())return;
  const [whole,tail]=solution.paramsExact.t.split('.'),next=BigInt(whole)+1n;
  jump(next>=120n?'120':String(next)+(tail?'.'+tail:''));
});
$('t0').addEventListener('click',()=>{finishTarget(false);if(!dirty())clock.reset();});
$('speed').addEventListener('change',e=>clock.setSpeed(+e.currentTarget.value));
for(const g of guesses)g.addEventListener('change',e=>{if(!dirty()){prediction=e.currentTarget.value;checked=false;draw();}});
$('check').addEventListener('click',()=>{if(!dirty()&&prediction){checked=!checked;draw();}});
$('save').addEventListener('click',()=>{
  finishTarget(false);if(dirty())return;const r=notebook.record(solution);
  evidenceReceipt=r.ok||r.code==='duplicate'?observationKey():null;
  $('evidence-status').textContent=r.ok?'已保存两槽在此刻的水位和控制状态。':r.code==='duplicate'?'这个时刻已记过。':'这一刻不能保存。';draw();
});
$('clear').addEventListener('click',()=>{finishTarget(false);if(!dirty()){notebook.clear(solution);evidenceReceipt=null;$('evidence-status').textContent='已清除这组设置的记录。';draw();}});
function switchView(next){
  finishTarget(false);if(!sceneReady())return;
  orbit?.cancel();view=next;drawScene();
}
$('orbit').addEventListener('click',()=>switchView('orbit'));
$('front').addEventListener('click',()=>switchView('front'));
$('yaw').addEventListener('click',()=>{finishTarget(false);orbit?.turn(30,0);});
$('pitch').addEventListener('click',()=>{finishTarget(false);orbit?.turn(0,30);});
$('view-reset').addEventListener('click',()=>{finishTarget(false);orbit?.reset();});
$('mark').addEventListener('change',()=>{finishTarget(false);drawScene();});
canvas.addEventListener('webglcontextlost',ev=>{
  if(!stage)return;
  ev.preventDefault();if(contextLost)return;
  contextLost=true;clearNativePending();finishTarget(false,false);orbit?.cancel();drawScene();
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!contextLost)return;
  // Three's own restore listener (installed by create) renews GPU resources
  // first. The original scene, selected view and current solution stay ours.
  contextLost=false;drawScene();
});
function canSetTarget(){return sceneReady()&&!nativePending&&!pageAway&&!document.hidden&&!playing&&solution.paramsExact.t==='0'&&
  !dirty()&&$('mark').checked;}
function finishTarget(commit,redraw=true){
  const d=targetDrag;if(!d)return;
  targetDrag=null;
  try{if(canvas.hasPointerCapture?.(d.id))canvas.releasePointerCapture(d.id);}catch(_){}
  $('param-status').textContent=d.status;
  if(commit&&d.moved&&d.exactValue!==d.base.paramsExact.target&&canSetTarget()&&solution===d.base){
    fields.target.value=d.exactValue;applyForm();return;
  }
  if(redraw)drawScene();
}
const staleTarget=e=>targetDrag?.id===e.pointerId&&((e.pointerType&&e.pointerType!==targetDrag.type)||
  Number.isFinite(e.timeStamp)&&Number.isFinite(targetDrag.stamp)&&e.timeStamp<targetDrag.stamp);
canvas.addEventListener('pointerdown',e=>{
  if(targetDrag){if(e.pointerId!==targetDrag.id){finishTarget(false);e.stopImmediatePropagation?.();e.preventDefault();}return;}
  if(!canSetTarget()||e.button!==0||e.isPrimary===false||Number.isFinite(e.buttons)&&e.buttons!==1||
    e.ctrlKey||e.altKey||e.metaKey)return;
  const grip=stage.beginTarget?.(e.clientX,e.clientY,solution);if(!grip)return;
  orbit?.cancel();
  try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId))return;}catch(_){return;}
  targetDrag={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,grip,base:solution,x:e.clientX,y:e.clientY,
    value:solution.params.target,exactValue:solution.paramsExact.target,moved:false,status:$('param-status').textContent};
  canvas.focus?.({preventScroll:true});e.preventDefault();
});
function slideTarget(e){
  const d=targetDrag;if(!d||d.id!==e.pointerId||staleTarget(e))return false;
  if(!canSetTarget()||solution!==d.base||!canvas.hasPointerCapture?.(d.id)||!d.grip.valid()){
    finishTarget(false);return false;
  }
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<(d.type==='touch'?2:1))return true;
  const exact=typeof d.grip.sampleExact==='function'?d.grip.sampleExact(e.clientX,e.clientY):
    (()=>{const value=d.grip.sample(e.clientX,e.clientY);return value===null?null:String(value);})();
  if(exact===null||!Number.isFinite(Number(exact))){finishTarget(false);return false;}
  d.moved=true;
  if(exact!==d.exactValue){
    d.value=Number(exact);d.exactValue=exact;
    $('param-status').textContent='目标预设 '+(String(d.value)===exact?'':'≈')+d.value+' cm，松开应用。';
    drawScene();
  }
  return true;
}
canvas.addEventListener('pointermove',e=>{
  if(targetDrag?.id!==e.pointerId||staleTarget(e))return;
  if(Number.isFinite(e.buttons)&&!(e.buttons&1)){finishTarget(false);return;}
  if(slideTarget(e))e.preventDefault();
});
canvas.addEventListener('pointerup',e=>{
  if(targetDrag?.id!==e.pointerId||staleTarget(e))return;
  if(e.button!==0||Number.isFinite(e.buttons)&&e.buttons!==0){finishTarget(false);return;}
  if(slideTarget(e)){finishTarget(true);e.preventDefault();}
});
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(targetDrag?.id!==e.pointerId||staleTarget(e)||type==='lostpointercapture'&&canvas.hasPointerCapture?.(e.pointerId))return;
  finishTarget(false);
});
canvas.addEventListener('blur',()=>finishTarget(false));
canvas.addEventListener('keydown',e=>{if(targetDrag&&e.key==='Escape'){finishTarget(false);e.preventDefault();}});
window.addEventListener?.('blur',()=>finishTarget(false));
if(O&&stage)orbit=O.mount(canvas,{getCamera:()=>camera,onCamera:c=>{camera=c;drawScene();},enabled:()=>sceneReady()&&!nativePending&&!pageAway&&view==='orbit'&&!targetDrag});
function suspendObservation(){
  finishTarget(false);clock.suspend();cancelSceneRetry();
}
function restoreObservation(){
  if(pageAway||document.hidden||!returnPending&&!nativePending)return;
  returnPending=false;if(nativePending)retryBudget=8;draw();
}
// A cached history entry can leave without a visibility notification.
// Park at the last published water/sensor sample and abandon the active
// ruler preview before the page leaves; returning never spends absent time.
window.addEventListener?.('pagehide',()=>{
  pageAway=true;returnPending=false;suspendObservation();orbit?.cancel();
});
window.addEventListener?.('pageshow',()=>{
  if(!pageAway)return;
  pageAway=false;returnPending=true;restoreObservation();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendObservation();else restoreObservation();});
$('full').addEventListener('click',async()=>{try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='当前窗口无法进入全屏，可用浏览器全屏。';}});
$('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{finishTarget(false);const full=document.fullscreenElement===lab;$('exit').hidden=!full;(full?$('exit'):$('full')).focus();drawScene();});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(()=>{finishTarget(false);drawScene();});size.observe(viewport);}else window.addEventListener('resize',()=>{finishTarget(false);drawScene();});
syncFields();draw();
})();
