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
const cal=window.WaterFeedbackCaliper,bandHome=()=>({azimuth:0,elevation:0,zoom:1,allowCrop:false});
let bandCamera=bandHome(),bandBack='orbit',adjuster=null;
let stage=null;
try{stage=S.create(canvas);}catch(_){/* the same numerical lesson remains available */}
let view=stage?'orbit':'front', orbit=null, clock=null, playing=false, contextLost=false, evidenceReceipt=null;
let pageAway=false,returnPending=false,nativePending=false,retryFrame=0,retryBudget=0,readerPress=null,readerBackView='orbit';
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
    return '<div data-water-group="'+id+'" data-water-height="'+g.height+'" data-water-pump="'+String(g.pumpOn)+'" data-water-sensor="'+(g.sensor?.status||'not-used')+'" data-water-live-overflow="'+g.overflowRate+'"><strong>'+
       labelFor[id]+' · '+frac(g.height)+' cm</strong><span>'+status(id,g)+' · 当前溢出 '+frac(g.overflowRate)+' mL/s'+(solution.params.loss>0?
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
  adjuster?.cancel(false);finishReader(false);finishTarget(false,false);orbit?.cancel();
  canvas.style.visibility='hidden';canvas.tabIndex=-1;
  const viewKeys=['orbit','front','yaw','pitch','view-reset'];
  if(document.activeElement===canvas||viewKeys.some(k=>document.activeElement===$(k)))
    $(dirty()?'apply':'run').focus();
  fallback.hidden=false;fallback.style.position='absolute';fallback.style.inset='0';
  stageNote.textContent='三维台架暂停，可用同一数模的水位和曲线继续。';$('angle').textContent='';
  for(const k of viewKeys)$(k).disabled=true;
  for(const k of ['orbit','front'])$(k).setAttribute('aria-pressed','false');
  fallback.innerHTML='<p class="hint">三维画面不可用；两槽的水位、读数与记录不变。</p>';
  showBand();retryScene();
}
function drawScene(){
  const available=sceneReady(),isOrbit=available&&view==='orbit',isReader=available&&view==='sample',clip=x=>((Math.round(x)%360)+360)%360;
  // Comparing the printed rulers is a full-instrument view. Keep the teacher's
  // free camera untouched, so returning to an inspected part restores it exactly.
  const detail=available&&view==='band';
  const shownCamera=detail?bandCamera:isOrbit?camera:{...camera,zoom:1,allowCrop:false};
  $('orbit').disabled=$('front').disabled=!available;
  for(const k of ['yaw','pitch','view-reset'])$(k).disabled=!(isOrbit||detail)||!orbit;
  $('orbit').setAttribute('aria-pressed',String(isOrbit));$('front').setAttribute('aria-pressed',String(available&&view==='front'));
  canvas.hidden=!available;fallback.hidden=available;
  stageNote.textContent=available?(isReader?'探头采样屏：同一台架，暂停点屏或自由 3D 返回。':
    (shownCamera.allowCrop&&shownCamera.zoom>1?visibleNote+' 近看隐藏状态牌，读数仍在下方；复位可恢复。':visibleNote)+
    (typeof stage.beginReader==='function'?' 暂停时点闭环读数屏（或 Enter）近看。':'')+
    (typeof stage.beginPump==='function'&&canInspectPump()?' 点泵壳调共同供水量。':'')+
    (typeof stage.beginTarget==='function'&&solution.paramsExact.t==='0'&&!playing&&!dirty()&&$('mark').checked?' 0 秒可拖橙色尺标。':'')):
    (contextLost?'三维台架暂停，可用同一数模的水位和曲线继续。':'此浏览器没有开启 3D，可用同一数模的水位和曲线继续。');
  if(detail)stageNote.textContent='回差尺与闭环槽共用刻度。拖空白处环视，点正对尺面复位。';
  $('angle').textContent=isOrbit||detail?'横 '+clip(shownCamera.azimuth)+'° · 竖 '+clip(shownCamera.elevation)+'°':'';
  if(available){
    try{
      const presented=stage.render({snapshot:solution,camera:shownCamera,view,showTarget:$('mark').checked,targetPreview:targetDrag?.value,bandPreview:adjuster?.preview});
      if(presented===false)throw new Error('stage presentation unavailable');
      if(presented===null){pendingScene();return;}
      clearNativePending();
    }catch(_){
      // A renderer can fail before dispatching a WebGL loss event. Do not
      // let a failed projection halt the model, turn a preview into an
      // applied goal, or leave its previous readings beside a newer trial.
      contextLost=true;adjuster?.cancel(false);clearNativePending();finishReader(false);finishTarget(false,false);orbit?.cancel();drawScene();
    }
  }else {clearNativePending();fallback.innerHTML='<p class="hint">三维画面不可用；两槽的水位、读数与记录不变。</p>';}
  showBand();
}
function showBand(){
  if(!cal||!$('calibrate'))return;
  const active=view==='band',available=sceneReady()&&!!stage.beginBand;
  $('calibrate').hidden=!available;
  $('calibrate').disabled=nativePending;
  $('calibrate').setAttribute('aria-pressed',String(available&&active&&!nativePending));
  $('calibrate').textContent=active?'回双槽':'回差尺';
  $('gauge').hidden=!active||!available||nativePending;
  if($('gauge').hidden)return;
  const p=solution.paramsExact,band=adjuster?.preview??p.band,preview=band!==p.band;
  const start=cal.threshold(p.target,band),blocked=dirty();
  $('band-values').textContent=(preview?'预设 · ':'')+'回差 '+band+' cm　低至 '+start+' 启，达到 '+p.target+' cm 停';
  $('band-help').textContent=preview?'松开应用，按 Esc 撤销。下方记录仍为原条件。':
    blocked?'有参数未应用。先应用参数或恢复原值。':
    playing||p.t!=='0'?'回到 0 秒可调回差。比较相同时间内发出了几次启动命令。':
    '拖紫色滑块调回差，每格 0.25 cm。恒流示例会重设参数，供水 200、流失 100 mL/s，无抽低。';
  $('window').disabled=blocked||playing;
  $('window').textContent=p.t==='0'?'看 16 s':'回到 0 s';
  $('trial').disabled=blocked||playing;
}
function showCounts(disabled){
  if(!E.cycles||!$('cycle'))return;
  const info=E.cycles(solution,basis);
  $('cycle').hidden=!info;if(!info)return;
  const {starts,stops,inflow,last}=info.observed;
  $('count').textContent='闭环泵命令 · 启 '+starts+' 次，停 '+stops+' 次';
  $('measure').textContent='累计供水 '+inflow+' mL'+(last?' · 上次'+(last.fault?'断线停泵':last.on?'启动':'停止')+' '+last.time+' s':'');
  $('edge').disabled=disabled||playing||atEnd();
}
const atEnd=()=>solution.paramsExact.t==='120';
// This shortcut identifies an actual configured event. A sensor-only
// lesson must not jump to a dormant disturbance time.
function quickEvent(){
  const p=solution.paramsExact;
  if(p.disturbanceDepth!=='0')return {time:p.disturbanceTime,label:'看扰动时刻'};
  if(p.sensorFaultAt!==null)return {time:p.sensorFaultAt,label:'看断线时刻'};
  return null;
}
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
  const exactTime=solution.paramsExact.t,[whole,tail='']=exactTime.split('.');
  const printed=t.toFixed(2),usual=t>0&&t<.01?frac(t):!end&&printed==='120.00'?'≈120':printed;
  // A rounded clock must not label both sides of an exact disturbance or
  // switch as the same instant. Keep ordinary two-place readings; a paused
  // precise seek keeps its decimal prefix and the exact accessible value.
  let timeLabel=usual;
  if(tail.length>2){
    if(playing)timeLabel=usual===exactTime||usual.startsWith('≈')?usual:'≈'+usual;
    else if(tail.length<=4)timeLabel=exactTime;
    else if(whole==='0'&&/^0{4}/.test(tail)){
      const i=tail.search(/[1-9]/),digits=tail.slice(i,i+4);
      timeLabel=digits[0]+(digits.length>1?'.'+digits.slice(1):'')+(tail.length>i+4?'…':'')+'e-'+(i+1);
    }else timeLabel=whole+'.'+tail.slice(0,4)+'…';
  }
  // The range is coarse, but its end positions must still leave a
  // native change for Home/End or a tap after a precise interior seek.
  const step=Math.max(1,Math.min(1199,Math.round(t*10)));
  const time=$('time');
  $('time-now').textContent=timeLabel+' s';$('time-now').title=solution.paramsExact.t+' s';
  time.value=solution.paramsExact.t==='0'?'0':end?'120':String(step/10);
  time.setAttribute('aria-valuetext',(tail.length>2?exactTime:timeLabel)+' 秒');
  $('run').textContent=playing?'暂停':end?'从头播放':'开始';
  for(const k of ['run','step','t0','time','jump-disturb','time-value','seek'])$(k).disabled=d;
  const event=quickEvent(),eventButton=$('jump-disturb');
  eventButton.textContent=event?.label??'未设事件';eventButton.disabled=d||!event;
  $('step').disabled=d||end;showCounts(d);
  for(const g of guesses)g.disabled=d;
  $('check').disabled=d||!prediction;$('check').textContent=checked?'收起核对':'核对当前对照';
  $('check').setAttribute('aria-expanded',String(checked&&!d));
  $('clear').disabled=d||!notes.length;$('save').disabled=d;
  if(typeof notebook.render==='function')notebook.render($('evidence'),{solution,series:basis,prediction,checked:checked&&!d});
  else E.render($('evidence'),{solution,series:basis,prediction,checked:checked&&!d,records:notes});
  describeChart();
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
  cancelChartTap();finishTarget(false);
  if(dirty())return false;
  const q=C.solve({...activeConfig(),t:String(raw)});
  if(!q.ok)return false;
  clock.suspend();
  seekSnapshot=q;
  try{clock.seek(q.t);solution=q;}finally{seekSnapshot=null;}
  draw();return true;
}
// The existing numerical timeline remains the only source of time. On this
// independent page, a tap inside the *presented plot* is a second shortcut
// to the same jump(). It cannot write an observation, alter a trial, or grant
// 3D measurement authority. Do not consume a pointer used for page scrolling.
let chartTap=null;
const chartSelector='[data-water-evidence-plot="true"]';
const currentChart=()=>$('evidence').querySelector(chartSelector);
function cancelChartTap(){chartTap=null;}
function canSeekChart(){return typeof window.PointerEvent==='function'&&!dirty()&&!pageAway&&!document.hidden&&!targetDrag&&!readerPress&&!adjuster?.busy&&!orbit?.hasActiveContacts?.();}
function describeChart(){
  const plot=currentChart();if(!plot)return;
  const enabled=canSeekChart()&&typeof plot.getScreenCTM==='function',
    suffix=' 点选绘图区可跳至对应时刻；键盘仍用上方时间滑条。';
  const label=plot.getAttribute('aria-label')||'';
  if(plot.getAttribute('data-water-chart-seek')!==String(enabled)){
    plot.setAttribute('data-water-chart-seek',String(enabled));
    plot.setAttribute('aria-label',label.replace(suffix,'')+(enabled?suffix:''));
    if(enabled)plot.style.cursor='crosshair';else plot.style.cursor='';
  }
  const axis=[...plot.querySelectorAll('text')].find(o=>o.textContent==='时间（s）'||o.textContent==='点图选时（s）');
  const title=enabled?'点图选时（s）':'时间（s）';
  if(axis&&axis.textContent!==title)axis.textContent=title;
}
function chartPoint(plot,x,y){
  if(!plot||!Number.isFinite(x)||!Number.isFinite(y)||!$('evidence').contains(plot)||
     plot.getAttribute('data-water-time-domain')!=='0 120'||plot.getAttribute('data-water-height-domain')!=='0 80')return null;
  let rect,m;try{rect=plot.getBoundingClientRect();m=plot.getScreenCTM?.();}catch(_){return null;}
  if(!m||m.is2D===false||!rect||![rect.left,rect.top,rect.width,rect.height,m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite)||
     rect.width<30||rect.height<30||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
  const det=m.a*m.d-m.b*m.c;if(Math.abs(det)<1e-9)return null;
  const dx=x-m.e,dy=y-m.f,u=(m.d*dx-m.c*dy)/det,v=(m.a*dy-m.b*dx)/det;
  const keys=['data-water-x-origin','data-water-x-unit','data-water-y-origin','data-water-y-unit'];
  const rawAxes=keys.map(k=>plot.getAttribute(k));
  if(rawAxes.some(s=>s===null||s===''))return null;
  const [left,step,bottom,unit]=rawAxes.map(Number);
  if(![left,step,bottom,unit].every(Number.isFinite)||step<=0||unit<=0)return null;
  const right=left+step*120,top=bottom-unit*80,slack=1e-7;
  if(!Number.isFinite(u+v)||u<left-slack||u>right+slack||v<top-slack||v>bottom+slack)return null;
  let seconds=String(Math.max(0,Math.min(1200,Math.round((u-left)*10/step)))/10);
  // At the visible orange event line use its existing exact decimal, not
  // a tenth-second rounding that might land before the actual withdrawal.
  const event=plot.querySelector('[data-water-disturbance-time]'),
    eventX=Number(event?.getAttribute('x1')),eventTime=event?.getAttribute('data-water-disturbance-time'),
    across=Math.abs(det)/Math.hypot(m.c,m.d);
  // The two exact plot edges remain the ordinary start/end even if an
  // interior decimal event projects within the same subpixel. Its original
  // exact-event button still applies that otherwise indistinguishable instant.
  const edge=Math.abs(u-left)<=slack?'0':Math.abs(u-right)<=slack?'120':null;
  if(event&&Number.isFinite(eventX)&&Number.isFinite(across)&&
     eventTime===solution.paramsExact.disturbanceTime&&(!edge||eventTime===edge)&&Math.abs(u-eventX)*across<=2)seconds=eventTime;
  return {seconds,frame:[rect.left,rect.top,rect.width,rect.height,m.a,m.b,m.c,m.d,m.e,m.f,left,step,bottom,unit]};
}
const chartConfig=()=>JSON.stringify(activeConfig());
const sameChart=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-4);
const chartOwned=(d,e)=>e&&e.pointerId===d.id&&e.pointerType===d.type&&e.isPrimary===true&&
  [e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)&&e.timeStamp>=d.stamp;
const nearContact=(d,e)=>Math.hypot(e.clientX-d.x,e.clientY-d.y)<=d.slop;
document.addEventListener('pointerdown',e=>{
  if(chartTap){cancelChartTap();return;} // another contact never inherits this tap
  if(!canSeekChart()||e.button!==0||e.buttons!==1||e.isPrimary!==true||
     !['mouse','touch','pen'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return;
  const plot=currentChart();if(!plot||e.target?.closest?.(chartSelector)!==plot)return;
  const p=chartPoint(plot,e.clientX,e.clientY);
  if(!p)return;
  chartTap={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,x:e.clientX,y:e.clientY,
    slop:e.pointerType==='touch'?7:4,config:chartConfig(),panel:plot.parentElement,frame:p.frame};
},true);
document.addEventListener('pointermove',e=>{
  const d=chartTap;if(!d||e.pointerId!==d.id)return;
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<d.stamp)return; // stale sample from another contact
  let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){cancelChartTap();return;}
  if(!Array.isArray(samples)){cancelChartTap();return;}
  let previous=d.stamp;
  for(const p of [...samples,e]){
    if(!chartOwned(d,p)||p.timeStamp<previous||p.timeStamp>e.timeStamp||p.buttons!==1||
       (p.button!==-1&&p.button!==0)||!nearContact(d,p)){cancelChartTap();return;}
    previous=p.timeStamp;
  }
  d.stamp=e.timeStamp;
},true);
document.addEventListener('pointerup',e=>{
  const d=chartTap;if(!d||e.pointerId!==d.id)return;
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<d.stamp)return;
  cancelChartTap();
  let terminal;try{terminal=e.getCoalescedEvents?.()??[];}catch(_){return;}
  if(!Array.isArray(terminal)||terminal.length)return;
  if(!chartOwned(d,e)||e.button!==0||e.buttons!==0||!nearContact(d,e)||!canSeekChart()||
     d.config!==chartConfig())return;
  // The SVG may have been refreshed while playing; the stable plot slot,
  // exact trial, screen transform and actual plotted axes must still match.
  const plot=currentChart();if(!plot||plot.parentElement!==d.panel||e.target?.closest?.(chartSelector)!==plot)return;
  const p=chartPoint(plot,e.clientX,e.clientY);
  if(p&&sameChart(p.frame,d.frame))jump(p.seconds);
},true);
for(const k of ['pointercancel','lostpointercapture'])document.addEventListener(k,e=>{
  const d=chartTap;if(d&&e.pointerId===d.id&&(!Number.isFinite(e.timeStamp)||e.timeStamp>=d.stamp))cancelChartTap();
},true);
// A graph tap legitimately moves focus off a previously focused button or
// input after pointerdown. Element blur is non-bubbling but reaches a
// capturing window listener. Only a real window blur cancels this tap.
window.addEventListener?.('blur',cancelChartTap,{passive:true});
for(const k of ['pagehide','scroll','resize'])window.addEventListener?.(k,cancelChartTap,{capture:true,passive:true});
for(const k of ['keydown','visibilitychange','fullscreenchange'])document.addEventListener(k,cancelChartTap,true);

function updateDraft(){
  cancelChartTap();finishTarget(false);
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
  cancelChartTap();cancelError();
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
  cancelChartTap();finishTarget(false);clock.pause();solution=C.solve();basis=C.series();syncFields();cancelError();clearPrediction();clock.reset();draw();
  $('param-status').textContent='已恢复示例；主动保存的旧记录没有删除。';
});
$('run').addEventListener('click',()=>{
  cancelChartTap();finishTarget(false);if(dirty()||pageAway||document.hidden)return;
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
$('jump-disturb').addEventListener('click',()=>{const event=quickEvent();if(event)jump(event.time);});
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
$('t0').addEventListener('click',()=>{cancelChartTap();finishTarget(false);if(!dirty())clock.reset();});
$('speed').addEventListener('change',e=>clock.setSpeed(+e.currentTarget.value));
for(const g of guesses)g.addEventListener('change',e=>{if(!dirty()){prediction=e.currentTarget.value;checked=false;draw();}});
$('check').addEventListener('click',()=>{if(!dirty()&&prediction){checked=!checked;draw();}});
$('save').addEventListener('click',()=>{
  finishTarget(false);if(dirty())return;const r=notebook.record(solution,basis);
  evidenceReceipt=r.ok||r.code==='duplicate'?observationKey():null;
  $('evidence-status').textContent=r.ok?'已保存两槽在此刻的水位和控制状态。':r.code==='duplicate'?'这个时刻已记过。':'这一刻不能保存。';draw();
});
$('clear').addEventListener('click',()=>{finishTarget(false);if(!dirty()){notebook.clear(solution);evidenceReceipt=null;$('evidence-status').textContent='已清除这组设置的记录。';draw();}});
function switchView(next){
  cancelChartTap();adjuster?.cancel(false);finishReader(false);finishTarget(false);if(!sceneReady())return;
  orbit?.cancel();view=next;drawScene();
}
$('orbit').addEventListener('click',()=>switchView('orbit'));
$('front').addEventListener('click',()=>switchView('front'));
$('yaw').addEventListener('click',()=>{finishTarget(false);orbit?.turn(30,0);});
$('pitch').addEventListener('click',()=>{finishTarget(false);orbit?.turn(0,30);});
$('view-reset').addEventListener('click',()=>{finishTarget(false);if(view==='band')resetBandView();else orbit?.reset();});
$('mark').addEventListener('change',()=>{finishTarget(false);drawScene();});
canvas.addEventListener('webglcontextlost',ev=>{
  if(!stage)return;
  ev.preventDefault();if(contextLost)return;
  contextLost=true;clearNativePending();finishReader(false);finishTarget(false,false);orbit?.cancel();drawScene();
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!contextLost)return;
  // Three's own restore listener (installed by create) renews GPU resources
  // first. The original scene, selected view and current solution stay ours.
  contextLost=false;drawScene();
});
function canSetTarget(){return view!=='band'&&view!=='sample'&&sceneReady()&&!nativePending&&!pageAway&&!document.hidden&&!playing&&solution.paramsExact.t==='0'&&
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
// The readout is a physical selection, not an overlay. A primary
// click leases the exact last submitted native scene and stays distinct
// from ruler dragging or the existing free-orbit gesture.
function canInspectReader(){return view!=='band'&&sceneReady()&&!nativePending&&!pageAway&&!document.hidden&&!playing&&!dirty()&&!targetDrag;}
function canInspectPump(){return view!=='sample'&&canInspectReader()&&typeof stage.beginPump==='function';}
function pumpPoint(p){const css=window.getComputedStyle?.(canvas);return !canvas.hidden&&css?.display!=='none'&&css?.visibility!=='hidden'&&css?.visibility!=='collapse'&&css?.opacity!=='0'&&Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&document.elementFromPoint?.(p.clientX,p.clientY)===canvas&&document.hasFocus?.()!==false;}
const plainPump=p=>!p.altKey&&!p.ctrlKey&&!p.metaKey&&!p.shiftKey&&p.isPrimary===true;
function pumpPacket(d,p,up=false){
  if(!canInspectPump()||solution!==d.base||!d.lease.valid()||!canvas.hasPointerCapture?.(d.id)||!Number.isFinite(p.timeStamp)||p.timeStamp<d.stamp)return false;
  const valid=(s,end=false)=>s.pointerId===d.id&&s.pointerType===d.type&&plainPump(s)&&pumpPoint(s)&&
    s.buttons===(end?0:1)&&(end?s.button===0:s.button===0||s.button===-1)&&
    Math.hypot(s.clientX-d.x,s.clientY-d.y)<(d.type==='touch'?5:3);
  let t=d.stamp;
  try{
    const path=p.getCoalescedEvents?.()||[];if(!Array.isArray(path)||!valid(p,up))return false;
    for(const [i,s] of path.entries()){
      const terminal=up&&i===path.length-1&&s.timeStamp===p.timeStamp&&s.clientX===p.clientX&&s.clientY===p.clientY&&s.buttons===0;
      if(!valid(s,terminal)||!Number.isFinite(s.timeStamp)||s.timeStamp<t||s.timeStamp>p.timeStamp)return false;t=s.timeStamp;
    }
    d.stamp=p.timeStamp;return true;
  }catch(_){return false;}
}
function openPumpSetting(){
  const f=fields.flow,d=f.closest('details');if(d)d.open=true;
  f.focus({preventScroll:true});f.scrollIntoView?.({block:'nearest'});f.select?.();
  $('param-status').textContent='两槽共用泵供水量；修改后应用参数，从 0 秒开始。';
}
function toggleReader(){
  finishTarget(false);orbit?.cancel();
  if(view==='sample')view=readerBackView;else{readerBackView=view;view='sample';}
  drawScene();
}
function finishReader(commit,evt){
  const d=readerPress;if(!d)return;readerPress=null;
  const go=commit&&!d.cancelled&&evt&&(d.action==='pump'?canInspectPump():canInspectReader())&&solution===d.base&&d.lease.valid()&&d.lease.hit(evt.clientX,evt.clientY);
  const sharedOrbit=d.action==='pump'&&orbit?.hasActiveContacts?.();
  // A canceled pump tap leaves an ordinary orbit or pinch contact to its original owner.
  if(sharedOrbit&&go)orbit.cancel();else if(!sharedOrbit)try{if(canvas.hasPointerCapture?.(d.id))canvas.releasePointerCapture(d.id);}catch(_){}
  if(go){if(d.action==='pump')openPumpSetting();else toggleReader();}
}
const staleReader=e=>readerPress?.id===e.pointerId&&((e.pointerType&&e.pointerType!==readerPress.type)||
  Number.isFinite(e.timeStamp)&&Number.isFinite(readerPress.stamp)&&e.timeStamp<readerPress.stamp);
canvas.addEventListener('pointerdown',e=>{
  if(readerPress){if(e.pointerId!==readerPress.id){if(readerPress.action==='pump'){finishReader(false);return;}readerPress.cancelled=true;e.stopImmediatePropagation?.();e.preventDefault();}return;}
  if(!canInspectReader()||typeof stage.beginReader!=='function'||e.button!==0||e.isPrimary===false||
     Number.isFinite(e.buttons)&&e.buttons!==1||e.ctrlKey||e.altKey||e.metaKey)return;
  let lease=stage.beginReader(e.clientX,e.clientY,solution),action='reader';
  if(!lease&&canInspectPump()&&!orbit?.hasActiveContacts?.()&&plainPump(e)&&pumpPoint(e)&&Number.isFinite(e.timeStamp)&&e.buttons===1&&['mouse','pen','touch'].includes(e.pointerType)){
    lease=stage.beginPump(e.clientX,e.clientY,solution);action='pump';
  }
  if(!lease)return;
  if(action!=='pump')orbit?.cancel();
  try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId))return;}catch(_){return;}
  readerPress={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,base:solution,lease,action,x:e.clientX,y:e.clientY,cancelled:false};
  canvas.focus?.({preventScroll:true});e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
  const d=readerPress;if(!d||d.id!==e.pointerId)return;
  if(d.action==='pump'){if(!pumpPacket(d,e))d.cancelled=true;e.preventDefault();return;}
  if(staleReader(e))return;
  const invalid=s=>s.isPrimary===false||Number.isFinite(s.buttons)&&s.buttons!==1||Number.isFinite(s.button)&&s.button>0||
    Math.hypot(s.clientX-d.x,s.clientY-d.y)>(d.type==='touch'?6:4);
  const owned=s=>s.pointerId===d.id&&s.pointerType===d.type&&Number.isFinite(s.timeStamp)&&
    (!Number.isFinite(d.stamp)||s.timeStamp>=d.stamp)&&s.timeStamp<=e.timeStamp;
  if(!canInspectReader()||solution!==d.base||!d.lease.valid()||!canvas.hasPointerCapture?.(d.id)||
    invalid(e)||e.getCoalescedEvents?.().some(s=>owned(s)&&invalid(s)))d.cancelled=true;
  e.preventDefault();
});
canvas.addEventListener('pointerup',e=>{
  const d=readerPress;if(!d||d.id!==e.pointerId)return;
  if(d.action==='pump'){finishReader(pumpPacket(d,e,true),e);e.preventDefault();return;}
  if(staleReader(e))return;
  const close=Math.hypot(e.clientX-d.x,e.clientY-d.y)<=(d.type==='touch'?6:4);
  finishReader(close&&e.button===0&&(!Number.isFinite(e.buttons)||e.buttons===0),e);e.preventDefault();
});
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(readerPress?.id!==e.pointerId||staleReader(e)||type==='lostpointercapture'&&canvas.hasPointerCapture?.(e.pointerId))return;
  finishReader(false);
});
canvas.addEventListener('blur',()=>finishReader(false));
canvas.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&readerPress){finishReader(false);e.preventDefault();return;}
  if(e.key==='Enter'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!readerPress&&canInspectReader()&&typeof stage.beginReader==='function'){
    toggleReader();e.preventDefault();
  }
});
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons&&!readerPress&&!targetDrag&&!orbit?.hasActiveContacts?.()){canvas.style.cursor=canInspectPump()&&pumpPoint(e)&&stage.beginPump(e.clientX,e.clientY,solution)?'pointer':'';} });
canvas.addEventListener('pointerleave',()=>{canvas.style.cursor='';});
window.addEventListener?.('blur',()=>finishReader(false));
window.addEventListener?.('pointerdown',e=>{if(readerPress?.action==='pump'&&readerPress.id!==e.pointerId&&e.target!==canvas)finishReader(false);},true);
for(const event of ['resize','scroll'])window.addEventListener?.(event,()=>{if(readerPress?.action==='pump')finishReader(false);},true);
canvas.addEventListener('pointerdown',e=>{
  if(readerPress)return;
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
function targetSample(d,e){
  return typeof d.grip.sampleExact==='function'?d.grip.sampleExact(e.clientX,e.clientY):
    (()=>{const value=d.grip.sample(e.clientX,e.clientY);return value===null?null:String(value);})();
}
function slideTarget(e){
  const d=targetDrag;if(!d||d.id!==e.pointerId||staleTarget(e))return false;
  if(!canSetTarget()||solution!==d.base||!canvas.hasPointerCapture?.(d.id)||!d.grip.valid()){
    finishTarget(false);return false;
  }
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<(d.type==='touch'?2:1))return true;
  const exact=targetSample(d,e);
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
  // The target preview changes both experiments. Keep the original
  // exclusive primary contact throughout the drag, not just at its ends.
  const d=targetDrag,invalid=s=>s.isPrimary===false||Number.isFinite(s.buttons)&&s.buttons!==1||
    Number.isFinite(s.button)&&s.button>0;
  const owned=s=>s.pointerId===d.id&&s.pointerType===d.type&&Number.isFinite(s.timeStamp)&&
    (!Number.isFinite(d.stamp)||s.timeStamp>=d.stamp)&&s.timeStamp<=e.timeStamp;
  // The exact physical grip also rejects samples that leave its canvas.
  // A merged event must not conceal a departure that separate moves
  // would cancel. Preserve the first real crossing of the grab slop.
  let moved=d.moved;
  if(invalid(e)||e.getCoalescedEvents?.().some(s=>{
    if(!owned(s))return false;
    if(invalid(s))return true;
    if(!moved&&Math.hypot(s.clientX-d.x,s.clientY-d.y)<(d.type==='touch'?2:1))return false;
    moved=true;
    const exact=targetSample(d,s);
    return exact===null||!Number.isFinite(Number(exact));
  })){finishTarget(false);return;}
  d.moved=moved;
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
function resetBandView(){
  adjuster?.cancel(false);orbit?.cancel();bandCamera=bandHome();drawScene();
}
function bandIdle(){
  return view==='band'&&sceneReady()&&!nativePending&&!pageAway&&!document.hidden&&!playing&&!dirty()&&!targetDrag&&!readerPress;
}
if(cal&&$('calibrate')){
  if(stage?.beginBand)adjuster=cal.bind(canvas,{
    can:()=>bandIdle()&&solution.paramsExact.t==='0',owner:()=>solution,begin:stage.beginBand,
    render:drawScene,stopOrbit:()=>orbit?.cancel(),
    commit:value=>{fields.band.value=value;applyForm()}
  });
  $('calibrate').addEventListener('click',()=>{
    if(!sceneReady()||nativePending||pageAway||document.hidden)return;
    if(view==='band')switchView(bandBack);
    else{bandBack=view;bandCamera=bandHome();switchView('band')}
  });
  $('band-home').addEventListener('click',resetBandView);
  $('trial').addEventListener('click',()=>{
    if(!bandIdle()||adjuster?.busy)return;
    const preset={...C.defaults,loss:100,disturbanceDepth:0};
    for(const [k,n] of Object.entries(fields))if(k!=='sensorFaultAt')n.value=String(preset[k]);
    $('fault-enabled').checked=false;syncFault();bandCamera=bandHome();applyForm();
    $('param-status').textContent='恒流示例 · 供水 200、流失 100 mL/s，无抽低。改回差后比较 16 秒内的启停。';
  });
  $('window').addEventListener('click',()=>{
    if(bandIdle()&&!adjuster?.busy)jump(solution.paramsExact.t==='0'?'16':'0');
  });
}
$('edge')?.addEventListener('click',()=>{
  if(dirty()||pageAway||document.hidden||playing||atEnd()||adjuster?.busy||targetDrag||readerPress)return;
  const info=E.cycles?.(solution,basis);if(!info)return;
  jump(info.next??'120');
  if(info.next===null)$('measure').textContent+=' · 到 120 s 未再切换';
});
if(O&&stage)orbit=O.mount(canvas,{
  getCamera:()=>view==='band'?bandCamera:camera,
  onCamera:c=>{if(view==='band')bandCamera=c;else camera=c;drawScene()},
  enabled:()=>sceneReady()&&!nativePending&&!pageAway&&(view==='orbit'||view==='band')&&!targetDrag&&(!readerPress||readerPress.action==='pump')&&!adjuster?.busy
});
function suspendObservation(){
  finishReader(false);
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
document.addEventListener('fullscreenchange',()=>{finishReader(false);finishTarget(false);const full=document.fullscreenElement===lab;$('exit').hidden=!full;(full?$('exit'):$('full')).focus();drawScene();});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(()=>{adjuster?.cancel(false);finishReader(false);finishTarget(false);drawScene();});size.observe(viewport);}else window.addEventListener('resize',()=>{finishReader(false);finishTarget(false);drawScene();});
syncFields();draw();
})();
