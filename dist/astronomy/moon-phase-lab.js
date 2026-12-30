(function(){
'use strict';
const C=window.MoonPhaseCore,S=window.MoonPhaseStage,E=window.MoonPhaseEvidence,O=window.ReactionRateOrbit,Q=window.ReactionRateClock;
const $=k=>document.getElementById('mp-'+k), lab=$('lab'), canvas=$('canvas'), viewport=$('viewport'),input=$('number'),evidence=$('evidence');
const fallback=$('fallback'),note=$('stage-note'),norm=x=>String(x).trim().normalize('NFKC').replaceAll('−','-');
if(!C||!S||!E||!Q){$('input-note').textContent='教具组件未加载完整，刷新后再试。';return;}
const home={azimuth:22,elevation:41,zoom:1,allowCrop:false,...S.defaults};
const guess=[...document.querySelectorAll('[name="mp-guess"]')], history=E.create();
let solution=C.solve(),stage=S.create(canvas),view=stage?'orbit':'front',camera={...home},clock=null,orbit=null,prediction=null,checked=false;
let replaying=false,contextLost=false,restoreReady=false,restoreEpoch=0,observationReceipt=null,frameWithheld=false;
// A retained document needs a real pageshow, not an ordinary visibility event,
// to regain observation authority after pagehide.
let pageParked=false,mirrorShown=$('mirror').checked,observationEpoch=0;
const orbitStarts=new WeakMap();
const pageInactive=()=>pageParked||document.hidden;
// An observation receipt describes the displayed Earth disk, not the free
// camera or a later angle. Keep the saved entries when the view changes.
const observationKey=q=>q.angleExact+'|'+String(mirrorShown);

let moonHold=null,quarantined=false;
const shown=()=>moonHold?.preview||solution;
function releaseMoon(redraw=true,restoreInput=true){
  const a=moonHold;if(!a)return;
  moonHold=null;if(a.raf!=null)cancelAnimationFrame(a.raf);
  if(restoreInput&&input.value===a.preview.angleExact)input.value=solution.angleExact;
  try{if(canvas.hasPointerCapture?.(a.id))canvas.releasePointerCapture(a.id);}catch(_){}
  if(redraw)draw();
}
function startMoon(e){
  orbitStarts.set(e,observationEpoch);
  if(pageInactive()){parkObservation();return;}
  quarantined=false;
  if(moonHold){if(e.pointerId!==moonHold.id){quarantined=true;e.stopImmediatePropagation?.();releaseMoon();}return;}
  if(dirty()||replaying||clock?.getState().running||contextLost||restoreReady||canvas.hidden||pageInactive()||
    !stage||e.isPrimary!==true||e.button!==0||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||
    !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return;
  const source=stage,base=solution,sourceView=view,epoch=observationEpoch;
  const track=source.grabMoon?.(base,e.clientX,e.clientY);if(!track)return;
  const sameScope=()=>epoch===observationEpoch&&!pageInactive()&&stage===source&&solution===base&&view===sourceView&&
    !contextLost&&!restoreReady&&!replaying&&!dirty()&&!canvas.hidden;
  const liveTrack=()=>sameScope()&&track.map(e.clientX,e.clientY)!==null&&sameScope();
  const releaseAttempt=()=>{try{if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}};
  const rejectStale=attempt=>{
    if(attempt)releaseAttempt();
    if(pageInactive())parkObservation();
    // The old press had a real Moon hit; don't hand it to the new camera.
    e.stopImmediatePropagation?.();e.preventDefault();
  };
  orbit?.cancel();
  if(!liveTrack()){rejectStale(false);return;}
  let got=false;
  try{canvas.setPointerCapture(e.pointerId);got=canvas.hasPointerCapture(e.pointerId);}catch(_){}
  if(!liveTrack()){rejectStale(true);return;}
  if(!got||!canvas.hasPointerCapture(e.pointerId)){releaseAttempt();return;}
  if(!sameScope()){rejectStale(true);return;}
  moonHold={id:e.pointerId,kind:e.pointerType,base,preview:base,want:base.angleExact,
    track,view,t:e.timeStamp,x:e.clientX,y:e.clientY,previous:track.angle,delta:0,moved:false,raf:null};
  for(const k of ['play','step','store','clear','check'])$(k).disabled=true;
  syncReviewButtons();
  canvas.focus?.({preventScroll:true});e.stopImmediatePropagation?.();e.preventDefault();
}
function paintHeld(a){
  if(moonHold!==a||a.preview.angleExact===a.want)return;
  if(pageInactive()){parkObservation();return;}
  const next=a.want===a.base.angleExact?a.base:C.solve({angle:a.want});if(!next.ok){releaseMoon();return;}
  a.preview=next;input.value=next.angleExact;draw();
}
function moveMoon(e,up){
  const a=moonHold;if(!a||e.pointerId!==a.id)return;
  if(a.base!==solution||a.view!==view||contextLost||restoreReady||dirty()||canvas.hidden||pageInactive()||
    !canvas.hasPointerCapture?.(a.id)||e.isPrimary!==true||e.pointerType!==a.kind||e.ctrlKey||e.metaKey||e.altKey||!Number.isFinite(e.timeStamp)||e.timeStamp<a.t||
    (up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))){releaseMoon();return;}
  // Native input may deliver a quick curved stroke as one pointermove.
  // Follow its actual ordered same-pointer points on the photographed orbit
  // plane. An unseen chord is not a path: keep the 105° refusal per step.
  let previous=a.previous,advance=0,travelled=a.moved,stamp=a.t,list=null;
  if(!up&&typeof e.getCoalescedEvents==='function'){
    try{list=e.getCoalescedEvents();}catch(_){list=null;} // unavailable: ordinary single event
    if(moonHold!==a)return;
    if(list!=null&&!Array.isArray(list)){releaseMoon();return;}
  }
  function take(point){
    const angle=a.track.map(point.clientX,point.clientY);if(angle===null)return false;
    const step=(angle-previous+540)%360-180;if(Math.abs(step)>105)return false;
    advance+=step;previous=angle;
    if(Math.hypot(point.clientX-a.x,point.clientY-a.y)>=(a.kind==='touch'?3:1.5))travelled=true;
    return true;
  }
  if(list)for(const p of list){
    if(!p||p.pointerId!==a.id||p.pointerType!==a.kind||p.isPrimary!==true||p.ctrlKey||p.metaKey||p.altKey||
      p.buttons!==1||![-1,0].includes(p.button)||!Number.isFinite(p.timeStamp)||
      p.timeStamp<stamp||p.timeStamp>e.timeStamp||!take(p)){
      if(moonHold===a)releaseMoon();return;
    }
    stamp=p.timeStamp;
  }
  if(moonHold!==a)return;
  if(!take(e)){if(moonHold===a)releaseMoon();return;}
  if(moonHold!==a)return;
  a.delta+=advance;a.previous=previous;a.t=e.timeStamp;
  if(travelled){
    a.moved=true;const total=a.base.params.angle+a.delta,rounded=Math.round(total),within=((rounded%360)+360)%360;
    a.want=Math.abs(a.delta)<.00001?a.base.angleExact:String(!within&&total>180?360:within);
  }
  e.stopImmediatePropagation?.();e.preventDefault();
  if(up){
    if(a.raf!=null)cancelAnimationFrame(a.raf);a.raf=null;paintHeld(a);if(moonHold!==a)return;
    const final=a.preview,epoch=observationEpoch,source=stage,base=solution,sourceView=view;
    releaseMoon(false);
    // Releasing real capture may synchronously run a lifecycle callback. A
    // pointerup from the previous observation epoch cannot commit afterwards.
    const current=()=>epoch===observationEpoch&&!pageInactive()&&!moonHold&&
      stage===source&&solution===base&&view===sourceView&&!contextLost&&!restoreReady&&
      !canvas.hidden&&!replaying&&!dirty();
    if(!current()||canvas.hasPointerCapture?.(a.id)||a.track.map(e.clientX,e.clientY)===null||!current()){
      if(pageInactive())parkObservation();else draw();
      return;
    }
    solution=final;input.value=final.angleExact;draw();
  }else if(a.raf==null&&a.want!==a.preview.angleExact){
    a.raf=requestAnimationFrame(()=>{a.raf=null;if(moonHold===a){if(pageInactive())parkObservation();else if(a.track.map(e.clientX,e.clientY)===null)releaseMoon();else paintHeld(a);}});
  }
}
// A second touch outside the canvas ends the existing lunar grip too.
// Preserve the outside control's own event and the original cancellation.
document.addEventListener('pointerdown',e=>{
  const a=moonHold;
  if(a?.kind==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&
     Number.isInteger(e.pointerId)&&e.pointerId>=0&&e.pointerId!==a.id&&
     Number.isFinite(e.timeStamp)&&e.timeStamp>=a.t&&e.target&&!canvas.contains(e.target)&&
     canvas.hasPointerCapture?.(a.id)){
    quarantined=true;releaseMoon();
  }
},true);
canvas.addEventListener('pointerdown',startMoon);
canvas.addEventListener('pointermove',e=>moveMoon(e,false));
canvas.addEventListener('pointerup',e=>{moveMoon(e,true);quarantined=false;});
canvas.addEventListener('pointercancel',e=>{if(e.pointerId===moonHold?.id)releaseMoon();quarantined=false;});
canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===moonHold?.id&&!canvas.hasPointerCapture(e.pointerId))releaseMoon();});
canvas.addEventListener('keydown',e=>{if(e.key==='Escape'&&moonHold&&!e.defaultPrevented&&!e.isComposing&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey){releaseMoon();e.preventDefault();e.stopImmediatePropagation?.();}});
window.addEventListener('blur',()=>{quarantined=false;releaseMoon();});
// The stage has already created this canvas' context. Get that same existing
// context for recovery checks, never replace the scene or its renderer.
function existingGL(){
  if(!stage||typeof canvas.getContext!=='function')return null;
  for(const type of ['webgl2','webgl','experimental-webgl']){
    try{const g=canvas.getContext(type);if(typeof g?.isContextLost==='function')return g;}catch(_){}
  }
  return null;
}
const gl=existingGL(),hasDimension=n=>!Number.isFinite(n)||n>1;
const stageArgs=(zoomAnchor,q=shown())=>({solution:q,camera,view,showEarth:$('earth').checked,showRays:$('rays').checked,showOrbit:$('track').checked,zoomAnchor});
// Playback is a classroom demonstration on the current displayed device.
// Keep the last observed angle if a 3D submission fails; the existing
// independent Earth-view diagram remains available without a stale scene.
function withholdPlayback(){
  frameWithheld=true;replaying=false;
  if(!clock?.suspend())draw();
}
function playbackFrame(q){
  if(!stage||contextLost||frameWithheld)return true;
  const source=stage,base=solution,pose=camera,sourceView=view,epoch=observationEpoch,wasRunning=replaying;
  let ok=false;
  try{ok=source.render(stageArgs(undefined,q))===true;}catch(_){}
  if(epoch!==observationEpoch||pageInactive()||stage!==source||solution!==base||camera!==pose||view!==sourceView||
     contextLost||frameWithheld||wasRunning&&!replaying)return false;
  if(ok)return true;
  withholdPlayback();return false;
}
function retryPlaybackFrame(){
  if(!frameWithheld||!stage||contextLost||pageInactive())return;
  const source=stage,base=solution,pose=camera,sourceView=view,epoch=observationEpoch;canvas.hidden=false;
  let ok=false;try{ok=source.render(stageArgs())===true;}catch(_){}
  if(ok&&stage===source&&solution===base&&camera===pose&&view===sourceView&&epoch===observationEpoch&&!pageInactive()&&!contextLost){frameWithheld=false;return;}
  canvas.hidden=true;
}
function zoomOnCanvas(p){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
  const r=canvas.getBoundingClientRect();
  if(!(r.width>1&&r.height>1))return;
  const limit=n=>Math.max(-1,Math.min(1,n));
  return [limit(2*(p.x-r.left)/r.width-1),limit(1-2*(p.y-r.top)/r.height)];
}
function dirty(){return norm(input.value)!==shown().angleExact;}
function say(s){$('input-note').textContent=s;}
function perspective({zoomAnchor,submitted=false}={}){
  if(pageInactive())return;
  let recovered=false;
  if(stage&&restoreReady&&!document.hidden&&!gl?.isContextLost()){
    const epoch=restoreEpoch;
    // A hidden canvas has zero CSS size. Measure only while laying out the
    // real stage, but leave its controls and fallback alone until it draws.
    canvas.hidden=false;
    if(canvas.clientWidth>1&&canvas.clientHeight>1){
      try{
        recovered=stage.render(stageArgs())===true&&epoch===restoreEpoch&&
          !gl?.isContextLost()&&hasDimension(canvas.width)&&hasDimension(canvas.height)&&
          hasDimension(gl?.drawingBufferWidth)&&hasDimension(gl?.drawingBufferHeight);
      }catch(_){}
    }
    if(recovered){contextLost=false;restoreReady=false;frameWithheld=false;}
  }
  const available=!!stage&&!contextLost&&!frameWithheld,isOrbit=available&&view==='orbit',angle=x=>((Math.round(x)%360)+360)%360;
  $('orbit').disabled=$('front').disabled=!available;
  for(const k of ['yaw','pitch','view-reset'])$(k).disabled=!isOrbit||!orbit;
  $('orbit').setAttribute('aria-pressed',String(isOrbit));
  $('front').setAttribute('aria-pressed',String(!isOrbit||view==='front'));
  canvas.hidden=!available;fallback.hidden=available;
  $('angle-camera').textContent=isOrbit?'横 '+angle(camera.azimuth)+'° · 竖 '+angle(camera.elevation)+'°':'';
  note.textContent=available?('示意尺寸与距离不按实际比例。'+($('earth').checked&&$('track').checked?'蓝虚箭示意地球视线，不是光线。':'')+'走动全景相机，不会改变地球上看见的月相。拖月球改变位置，拖空白环视；轨道侧对你时可切到俯视。'):'3D 暂不可用，仍可在下方看同一模型的地球视图。';
  if(available){if(!recovered&&!submitted){
    let ok;try{ok=stage.render(stageArgs(zoomAnchor));}catch(err){if(!replaying)throw err;}
    if(replaying&&ok!==true){withholdPlayback();return;}
  }}
  else fallback.innerHTML='<p class="hint">可以继续调整月球角度，用下面的观察窗比较受到照亮的部分。</p>';
  syncCounterpartButton();
}
// A saved observation is only a recall target, never a fresh receipt.
function canReview(){return !pageInactive()&&!moonHold&&!quarantined&&!dirty()&&!replaying&&(!restoreReady||contextLost&&canvas.hidden&&!fallback.hidden)&&!orbit?.hasActiveContacts?.();}
function syncCounterpartButton(enabled=canReview()){
  const button=$('counterpart');
  button.hidden=solution.view.brightSide==='none';
  button.disabled=!enabled||button.hidden;
}
function syncReviewButtons(){const enabled=canReview();for(const b of evidence.querySelectorAll('[data-moon-review-slot]'))b.disabled=!enabled;syncCounterpartButton(enabled);}
function draw({submitted=false}={}){
  perspective({submitted});
  const q=shown(),d=dirty(),guard=!!moonHold,inactive=pageInactive(),a=q.params.angle,n=history.getRecords().length;
  // A retained form can restore properties without a change event; keep the
  // displayed checkbox bound to the same mirror state as the observed disk.
  if(!inactive)$('mirror').checked=mirrorShown;
  if(observationReceipt!==null&&observationReceipt!==observationKey(q)){
    observationReceipt=null;$('evidence-status').textContent='';
  }
  $('now').textContent=q.angleExact+'°';
  $('range').value=String(Math.round(a));
  $('range').setAttribute('aria-valuetext',q.angleExact+' 度');
  // A draw presents the published angle. Reading a wall-time getter here
  // can publish 360° reentrantly, then let the old outer evidence overwrite it.
  $('play').textContent=replaying?'暂停绕行':'播放绕行';
  $('range').disabled=d||inactive;for(const k of ['step','play','store'])$(k).disabled=d||guard||inactive;
  $('clear').hidden=!n;$('clear').disabled=d||guard||inactive||!n;
  $('check').disabled=d||guard||inactive||!prediction;
  for(const k of ['number','apply','reset','mirror','replace','earth','rays','track','full'])$(k).disabled=inactive;
  if(inactive)for(const k of ['orbit','front','yaw','pitch','view-reset'])$(k).disabled=true;
  $('check').textContent=checked?'收起解释':'核对解释';
  $('check').setAttribute('aria-expanded',String(checked&&!d&&!guard&&!inactive));
  $('replace-label').hidden=n<2;
  if(n<2)$('replace').value='';
  for(const r of guess)r.disabled=d||guard||inactive;
  const opts={solution:q,mirror:mirrorShown,prediction,checked:checked&&!d&&!guard,showMethod:true,review:canReview(),sphericalLight:true};
  if(history.render)history.render(evidence,opts);else E.render(evidence,{...opts,records:history.getRecords()});
  syncCounterpartButton();
}
function setAngle(raw,{focus=false,requireFrame=false,mirror}={}){
  releaseMoon(false);
  const next=C.solve({angle:raw});
  if(!next.ok){
    input.setAttribute('aria-invalid','true');
    say((next.message||'请输入 0 至 360 的角度。')+' 画面仍保留原角度。');
    if(focus)input.focus();
    draw();return false;
  }
  const submitted=requireFrame&&!!stage&&!contextLost&&!frameWithheld;
  if(submitted&&!playbackFrame(next))return false;
  solution=next;if(typeof mirror==='boolean')mirrorShown=mirror;input.removeAttribute('aria-invalid');input.value=solution.angleExact;
  draw({submitted});return true;
}
clock=Q.create({
  // Gate the queued callback before the transport samples an unseen wall time.
  request:fn=>requestAnimationFrame(()=>{if(pageInactive())parkObservation();else fn();}),
  onTime:t=>{
    if(!replaying||pageInactive())return;
    // This playback angle is a visual transport, not a real lunar ephemeris.
    const a=Math.max(0,Math.min(360,t*3));
    setAngle(String(Number(a.toFixed(4))),{requireFrame:true});
  },
  onStatus:state=>{if(!state.running&&state.time>=120)replaying=false;draw();}
});
function pause(){replaying=false;clock.pause();}
function parkObservation(){
  observationEpoch++;replaying=false;quarantined=false;releaseMoon(false);orbit?.cancel();
  // suspend() keeps the last published time rather than sampling wall time.
  if(!clock?.suspend())draw();
}
input.addEventListener('input',()=>{
  if(pageInactive())return;
  releaseMoon(false,false);pause();input.removeAttribute('aria-invalid');
  say(dirty()?'有角度还没应用，画面保持原来的位置。':'角度与画面已同步。');
  draw();
});
$('form').addEventListener('submit',ev=>{
  ev.preventDefault();if(pageInactive())return;pause();
  if(setAngle(norm(input.value),{focus:true}))say('已应用角度。全景和地球观察图显示的是同一个月球。');
});
$('range').addEventListener('input',ev=>{
  if(pageInactive())return;
  const val=ev.currentTarget.value;releaseMoon(false);pause();if(!dirty())setAngle(val);
});
$('range').addEventListener('keydown',ev=>{
  if(pageInactive()||dirty()||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
  // The original slider is in whole degrees. Its thumb rounds a typed
  // fraction for display; the next key must step from the shown exact
  // angle, not from that rounded thumb (89.6° → 90°, not 91°).
  const [whole,fraction]=solution.angleExact.split('.');
  if(!fraction)return;
  const n=Number(whole), next={ArrowDown:n,ArrowLeft:n,ArrowRight:n+1,ArrowUp:n+1,Home:0,End:360};
  if(!Object.hasOwn(next,ev.key))return;
  ev.preventDefault();
  pause();setAngle(String(next[ev.key]));
});
$('step').addEventListener('click',()=>{
  if(pageInactive())return;
  pause();if(dirty())return;
  // Both the 15° step and the full turn are integers: keep the
  // submitted decimal tail unchanged rather than re-reading a rounded double.
  const [whole,fraction]=solution.angleExact.split('.');
  let degrees=Number(whole)+15;
  if(degrees>360||(degrees===360&&fraction))degrees-=360;
  setAngle(fraction?degrees+'.'+fraction:String(degrees));
});
// The other side of the same visible portion is 360° - the exact
// submitted angle. Subtract its canonical decimal rather than a rounded
// double, which can erase the very thin crescent or its physical side.
function counterpart(q){
  if(!q?.ok||q.view.brightSide==='none')return null;
  const [whole,fraction='']=q.angleExact.split('.'),scale=10n**BigInt(fraction.length);
  const n=360n*scale-BigInt(whole+fraction),digits=n.toString().padStart(fraction.length+1,'0');
  const raw=fraction?digits.slice(0,-fraction.length)+'.'+digits.slice(-fraction.length):digits;
  const next=C.solve({angle:raw});
  if(!next.ok||next.view.brightSide==='none'||next.view.brightSide===q.view.brightSide||
     next.visibleFraction!==q.visibleFraction||next.darkFraction!==q.darkFraction)return null;
  return next;
}
$('counterpart').addEventListener('click',e=>{
  const button=$('counterpart');
  if(button.hidden||button.disabled||e.defaultPrevented||!canReview())return;
  const next=counterpart(solution);if(!next)return;
  // The new position is an actual angle edit, not a mirror or a new record.
  // Require the original current-frame submission just like record recall.
  if(setAngle(next.angleExact,{requireFrame:true}))
    say('亮面比例不变，亮侧相反。原观察记录保留。');
});
$('play').addEventListener('click',()=>{
  if(pageInactive()||dirty())return;
  // Preserve the visible angle if the frame clock stalls at the end
  // of the orbit. Sampling it here can change Pause into a new orbit.
  if(replaying){pause();return;}
  retryPlaybackFrame();if(pageInactive())return;
  if(solution.angleExact==='360'){if(!setAngle('0',{requireFrame:true}))return;}
  else if(solution.params.angle===360){
    // The final decimal interval can share the endpoint's Number.
    setAngle('360',{requireFrame:true});return;
  }else if(!playbackFrame(solution))return;
  const a=solution.params.angle;
  replaying=false;clock.seek(a/3);replaying=true;clock.start();
});
$('reset').addEventListener('click',()=>{
  if(pageInactive())return;
  pause();setAngle(C.solve().angleExact);say('已恢复示例。主动保存的观察仍在。');
});
function changeView(next){if(!pageInactive()&&stage&&!contextLost){releaseMoon();orbit?.cancel();view=next;perspective();}}
$('orbit').addEventListener('click',()=>changeView('orbit'));
$('front').addEventListener('click',()=>changeView('front'));
$('yaw').addEventListener('click',()=>orbit?.turn(30,0));
$('pitch').addEventListener('click',()=>orbit?.turn(0,30));
$('view-reset').addEventListener('click',()=>{if(pageInactive())return;orbit?.cancel();camera={...home};perspective();});
for(const t of ['earth','rays','track'])$(t).addEventListener('change',perspective);
$('mirror').addEventListener('change',()=>{
  if(pageInactive()){$('mirror').checked=mirrorShown;return;}
  mirrorShown=$('mirror').checked;draw();
});
for(const g of guess)g.addEventListener('change',ev=>{if(pageInactive()){for(const r of guess)r.checked=r.value===prediction;return;}if(!moonHold&&!dirty()){prediction=ev.currentTarget.value;checked=false;draw();}});
$('check').addEventListener('click',()=>{if(!pageInactive()&&!moonHold&&!dirty()&&prediction){checked=!checked;draw();}});
$('store').addEventListener('click',()=>{
  if(pageInactive()||moonHold||dirty())return;
  const slot=Number($('replace').value)||undefined,r=history.record(solution,{mirror:mirrorShown,slot});
  observationReceipt=r.ok||r.code==='duplicate'||r.code==='invalid'?observationKey(solution):null;
  $('evidence-status').textContent=r.ok?'已记下这个角度的地球所见。':r.code==='duplicate'?'这一角度和朝向已经记过。':r.code==='full'?'两条记录已满。可选一条替换，或先清空。':'这个状态不能保存。';
  if(r.ok)$('replace').value='';draw();
});
$('clear').addEventListener('click',()=>{if(!pageInactive()&&!moonHold&&!dirty()){const restoreFocus=document.activeElement===$('clear');history.clear();observationReceipt=null;$('evidence-status').textContent='观察记录已清空。';draw();if(restoreFocus&&$('clear').hidden)$('store').focus({preventScroll:true});}});
evidence.addEventListener('click',ev=>{
  const control=ev.target?.closest?.('[data-moon-review-slot]');
  if(!control||control.disabled||ev.defaultPrevented||!evidence.contains(control)||!canReview())return;
  const slot=Number(control.getAttribute('data-moon-review-slot')),r=history.getRecords().find(q=>q.slot===slot);
  if(!r||control.getAttribute('data-moon-review-angle')!==r.angle||
     control.getAttribute('data-moon-review-mirror')!==String(r.mirror)||
     evidence.querySelector('[data-moon-review-slot="'+slot+'"]')!==control)return;
  const keepFocus=document.activeElement===control;
  if(setAngle(r.angle,{requireFrame:true,mirror:r.mirror})){
    say('已回看记录 '+r.slot+'；原记录不变。');
    if(keepFocus)evidence.querySelector('[data-moon-review-slot="'+slot+'"]')?.focus({preventScroll:true});
  }
});
if(stage&&O)orbit=O.mount(canvas,{homePose:home,getCamera:()=>camera,anchorZoom:true,onCamera:(c,p)=>{
  if(pageInactive())return;releaseMoon();camera=c;perspective({zoomAnchor:zoomOnCanvas(p)});
},enabled:()=>!pageInactive()&&!!stage&&!contextLost&&!moonHold&&!quarantined&&view==='orbit'});
// The shared orbit acquires a pointer synchronously before remembering it.
// Recheck after its original down listener, without changing shared code.
canvas.addEventListener('pointerdown',e=>{
  const epoch=orbitStarts.get(e);orbitStarts.delete(e);
  if(epoch===undefined||(epoch===observationEpoch&&!pageInactive()))return;
  orbit?.cancel();
  try{if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}
  e.preventDefault();
});
// Keep the small conditional actions in sync with the original capture
// lifecycle. The original camera and moon pointer handlers remain in charge.
for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,syncReviewButtons);
canvas.addEventListener('webglcontextlost',e=>{
  if(!stage)return;
  e.preventDefault();
  ++restoreEpoch;contextLost=true;restoreReady=false;releaseMoon();orbit?.cancel();
  if(replaying){replaying=false;clock?.suspend();}
  if(!pageInactive()&&(document.activeElement===canvas||['orbit','front','yaw','pitch','view-reset'].some(k=>document.activeElement===$(k))))
    input.focus({preventScroll:true});
  perspective();
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!stage||!contextLost)return;
  const epoch=++restoreEpoch;
  // Three restores its own state first. A later loss invalidates this attempt.
  requestAnimationFrame(()=>{
    if(epoch!==restoreEpoch||!contextLost)return;
    restoreReady=true;perspective();
  });
});
document.addEventListener('visibilitychange',()=>{if(pageInactive())parkObservation();else draw();});
window.addEventListener('pagehide',()=>{pageParked=true;parkObservation();});
window.addEventListener('pageshow',()=>{pageParked=false;if(pageInactive())parkObservation();else draw();});
$('full').addEventListener('click',async()=>{if(pageInactive())return;try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='此窗口无法进入全屏，可用浏览器全屏。';}});
$('exit').addEventListener('click',()=>{if(!pageInactive()&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{const open=document.fullscreenElement===lab;$('exit').hidden=!open;if(!pageInactive())(open?$('exit'):$('full')).focus();perspective();});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(perspective);size.observe(viewport);}else window.addEventListener('resize',perspective);
input.value=solution.angleExact;draw();
})();
