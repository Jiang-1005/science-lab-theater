(function(){
'use strict';
const C=window.PlaceValueCore,S=window.PlaceValueStage,E=window.PlaceValueEvidence,O=window.ReactionRateOrbit;
const $=k=>document.getElementById('pv-'+k), canvas=$('canvas'),lab=$('lab'),board=$('board'),viewport=$('viewport'),fallback=$('fallback'),ghost=$('ghost'),drop=$('drop-target'),
  numBundles=$('input-bundles'),numLoose=$('input-loose');
if(!C||!S||!E){$('status').textContent='教具组件未加载完整，刷新后再试。';return;}
const normal=x=>String(x).trim().normalize('NFKC').replaceAll('−','-');
const init={bundles:2,loose:13},home={azimuth:329,elevation:44,zoom:1,allowCrop:false,...S.defaults};
const store=E.create(), sticks=new Set();
const stage=S.create(canvas);
let state=C.initial(init),model=C.model(state),selectedBundle=null,transition=null,camera={...home},
    orbit=null,view=stage?'orbit':'tips',mode='orbit',drag=null,ready=false,contextLost=false,generation=0,transfer=null,
    resetShowsDraft=false,resetAfterDraft=false;
let keyFollow=null;
function allSelected(){return new Set(selectedBundle?[...sticks,selectedBundle]:sticks);}
function dirty(){return normal(numBundles.value)!==String(model.bundleCount)||normal(numLoose.value)!==String(model.looseCount);}
function status(message){$('status').textContent=message;}
function removeValidity(){
  $('input-error').hidden=true;$('input-error').textContent='';
  for(const x of [numBundles,numLoose])x.removeAttribute('aria-invalid');
}
function syncNumbers(){numBundles.value=String(model.bundleCount);numLoose.value=String(model.looseCount);}
function cleanChoice(){endDrag();sticks.clear();selectedBundle=null;}
function repaintStage(){
  if(transfer){
    if(!sameTransferSurface(transfer.surface))cancelMoving('画面位置改变，已取消转移；原小棒与数量保留。');
    return;
  }
  const previous=document.activeElement,revision=generation;
  let available=false;
  if(stage&&!contextLost){
    // Show the canvas only for the synchronous layout and draw attempt; the
    // fallback and pointer ownership change only on a usable new frame.
    canvas.hidden=false;
    try{
      // Count the whole tray end-on without losing the teacher's orbit zoom.
      const frameCamera=view==='tips'?home:camera;
      available=stage.render({state:model,model,camera:frameCamera,view,selected:allSelected(),selectedBundle,selectedBundleId:selectedBundle,showSelection:true})===true
        &&!contextLost&&generation===revision;
    }catch{}
  }
  if(ready&&!available){endDrag();orbit?.cancel();}
  else if(available&&drag)keepDragSurface();
  ready=available;
  const isOrbit=available&&view==='orbit',angle=x=>((Math.round(x)%360)+360)%360;
  $('orbit').disabled=$('tips').disabled=!available;
  for(const k of ['yaw','pitch','turn','view-reset'])$(k).disabled=!isOrbit||!orbit;
  $('pick').disabled=!available||dirty();
  $('turn').setAttribute('aria-pressed',String(mode==='orbit'));
  $('pick').setAttribute('aria-pressed',String(mode==='pick'));
  $('orbit').setAttribute('aria-pressed',String(isOrbit));
  $('tips').setAttribute('aria-pressed',String(!isOrbit));
  $('angle').textContent=isOrbit?'横 '+angle(camera.azimuth)+'° · 竖 '+angle(camera.elevation)+'°':'';
  canvas.hidden=!available;fallback.hidden=available;viewport.dataset.mode=mode;
  $('view-note').textContent=!available?'三维画面暂不可用，仍能在盘里挑棒、扎、拆和比较。':
      mode==='pick'?'点一根或一捆，也可以拖入选中区。':'转视角不会改变捆数或根数。';
  if(!available){
    fallback.textContent='下方盘里的小棒仍可以逐根选择。';
    if(previous===canvas||['orbit','tips','yaw','pitch','turn','view-reset','pick'].some(k=>previous===$(k)))
      (board.querySelector('button[data-place-value-stick]')??board.querySelector('button[data-place-value-bundle]')??$('full'))?.focus();
  }
}
function draw(){
  model=C.model(state);repaintStage();
  const d=dirty(),n=sticks.size,t=transfer;
  resetShowsDraft=d;
  const resetLabel=d?'还原输入':'恢复示例';
  if($('reset').textContent!==resetLabel)$('reset').textContent=resetLabel;
  $('selected-now').textContent=t?'正在移动原十根':selectedBundle?'选中第 '+(model.bundles.findIndex(b=>b.id===selectedBundle)+1)+' 捆':'选中 '+n+' 根';
  const standard=model.digits?'十位 '+model.digits.tens+'，个位 '+model.digits.ones:'散棒还未整理，不能直接当个位。';
  $('live').innerHTML='<div><strong>'+model.bundleCount+'</strong>'+(t?'原摆法 · ':'')+'捆</div><div><strong>'+model.looseCount+
        '</strong>'+(t?'原摆法 · ':'')+'根散棒</div><div><strong data-pv-total="'+model.total+'">'+model.total+'</strong>根，一共有这么多。<p class="hint">'+(t?'移动中，合计不变；完成后可记下。':standard)+'</p></div>';
  $('bundle').disabled=t?t.action.kind!=='bundle':d||!n;$('unbundle').disabled=t?t.action.kind!=='unbundle':d||!selectedBundle;
  $('bundle').textContent=t?.action.kind==='bundle'?'完成扎捆':'扎成一捆';$('unbundle').textContent=t?.action.kind==='unbundle'?'完成拆捆':'拆开这一捆';
  $('fill').disabled=!!t||d||!model.canBundle;$('clear-pick').disabled=!t&&!selectedBundle&&!n;
  $('clear-pick').textContent=t?'取消移动':'清掉选择';
  $('save').disabled=!!t||d;$('clear-notes').disabled=!!t||store.getRecords().length===0;
  E.renderBoard(board,{solution:model,selected:allSelected(),selectedBundle,selectedBundleId:selectedBundle,interactive:!t&&!d});
  E.render($('evidence'),{solution:model,transition:t?null:transition,records:store.getRecords(),showMethod:true});
}
function showError(action){
  const field=action.field==='bundles'?numBundles:action.field==='loose'?numLoose:null;
  $('input-error').textContent=(action.message||'这组小棒摆不出来。')+' 保留原来的小棒。';$('input-error').hidden=false;
  if(field){field.setAttribute('aria-invalid','true');field.focus();}
}
function choose(kind,id,selectOnly=false){
  if(transfer||dirty())return false;
  if(kind==='loose'){
    if(!model.loose.includes(id))return false;
    selectedBundle=null;if(sticks.has(id)&&!selectOnly)sticks.delete(id);else sticks.add(id);
    status(sticks.size===10?'刚好十根，可以扎一捆。':'已选 '+sticks.size+' 根。');
  }else if(kind==='bundle'){
    if(!model.bundles.some(b=>b.id===id))return false;
    sticks.clear();selectedBundle=selectedBundle===id&&!selectOnly?null:id;
    status(selectedBundle?'已选一捆，拆开会拿回原来的十根。':'取消选择。');
  }else return false;
  draw();return true;
}
function commitArrangement(next,action=null){
  // A save receipt describes the visible arrangement and its comparison, not just the total.
  if(next!==state||transition||action)$('note-status').textContent='';
  const before=model;state=next;model=C.model(state);
  transition=action?{before,after:model,action}:null;
}
function applyTransform(action){
  commitArrangement(action.state,action);
  cleanChoice();syncNumbers();
  // Keep the actual piece(s) in hand after a completed tie or untie.
  // No reverse operation is performed here; the teacher must activate
  // the existing opposite button. The cancelled transfer path stays as-is.
  const ids=action.stickIds;
  let retained=false;
  if(Array.isArray(ids)&&ids.length===C.bundleSize&&new Set(ids).size===C.bundleSize){
    if(action.kind==='bundle'){
      const tied=model.bundles.find(b=>b.id===action.bundleId&&b.stickIds.length===ids.length&&
        b.stickIds.every((id,i)=>id===ids[i]));
      if(tied){selectedBundle=tied.id;retained=true;}
    }else if(action.kind==='unbundle'&&!model.bundles.some(b=>b.id===action.bundleId)&&
      ids.every(id=>model.loose.includes(id))){
      for(const id of ids)sticks.add(id);
      retained=true;
    }
  }
  const message=action.kind==='bundle'?'扎成了一捆，根数没有变。':'拆开这一捆，还是原来的十根。';
  status(message+(retained?(action.kind==='bundle'?' 这捆已选中，可直接拆回。':' 这十根已选中，可直接扎回。'):''));
  draw();return true;
}
const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
function transferSurface(){
  const b=canvas.getBoundingClientRect();const a=[b.left,b.top,b.width,b.height];
  return a.every(Number.isFinite)&&a[2]>0&&a[3]>0?a:null;
}
function sameTransferSurface(a){const b=transferSurface();return a&&b&&b.every((x,i)=>Math.abs(x-a[i])<.25);}
function cancelMoving(message='已取消移动；原来的小棒和选择都保留。'){
  if(!transfer)return false;
  const t=transfer;transfer=null;if(t.raf!==null)cancelAnimationFrame(t.raf);
  if(keyFollow?.from===t.focusFrom)keyFollow=null;
  stage?.cancelTransfer?.();
  status(message);draw();return true;
}
function finishMoving(t){
  if(transfer!==t)return false;
  if(t.raf!==null)cancelAnimationFrame(t.raf);t.raf=null;
  if(document.hidden||contextLost||dirty()||state!==t.before||!sameTransferSurface(t.surface)||
     !stage.drawTransfer(1,{camera,view})){
    cancelMoving('移动没有完整呈现，原来十根和记录保留；可重新操作。');return false;
  }
  transfer=null;
  const ok=applyTransform(t.action),from=t.focusFrom;
  if(ok&&from)followCommittedTransform(from);
  return ok;
}
function tickMoving(t,ts){
  if(transfer!==t)return;
  t.raf=null;
  if(!Number.isFinite(ts)||ts<t.last||ts-t.last>160||document.hidden||contextLost||
     dirty()||state!==t.before||!sameTransferSurface(t.surface)){
    cancelMoving('移动已暂停并复原，根数不变。');return;
  }
  t.last=ts;
  if(reduce()||ts-t.start>=820){finishMoving(t);return;}
  if(!stage.drawTransfer((ts-t.start)/820,{camera,view})){
    cancelMoving('移动没有完整呈现，原来十根和记录保留；可重新操作。');return;
  }
  t.raf=requestAnimationFrame(now=>tickMoving(t,now));
}
function transform(action,focusFrom=null){
  if(!action.ok){status(action.message||'这一步还做不了。');draw();return false;}
  // The original direct action remains for reduced motion and the actual
  // flat fallback; the scene transfer is optional and never writes early.
  if(!ready||reduce()||!stage?.beginTransfer)return applyTransform(action);
  const surface=transferSurface(),start=performance.now(),after=C.model(action.state);
  endDrag();orbit?.cancel();
  if(!surface||!Number.isFinite(start)||!stage.beginTransfer(model,after,action)){
    status('原小棒仍在。可重新操作，或在下方盘里完成。');draw();return false;
  }
  const t={action,before:state,surface,start,last:start,raf:null,focusFrom};transfer=t;
  if(!stage.drawTransfer(0,{camera,view})){cancelMoving('移动没有完整呈现，原来的小棒保留。');return false;}
  status(action.kind==='bundle'?'移动这十根去成捆；可直接完成或取消。':'拆开原十根再放回散棒盘；可直接完成或取消。');
  draw();if(transfer===t)t.raf=requestAnimationFrame(now=>tickMoving(t,now));
  return true;
}
board.addEventListener('click',e=>{
  const r=e.target.closest('[data-place-value-stick]'),b=e.target.closest('[data-place-value-bundle]');
  if(r){endDrag();choose('loose',r.dataset.placeValueStick);}else if(b){endDrag();choose('bundle',b.dataset.placeValueBundle);}
});
const activationKey=e=>e.isTrusted&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&(e.key==='Enter'||e.key===' ');
const stillAtControl=from=>!document.activeElement||document.activeElement===from||
  document.activeElement===document.body||document.activeElement===document.documentElement;
function deliverReverseFocus(){
  const p=keyFollow;if(!p?.after||!p.released)return;
  keyFollow=null;
  if(p.after!==state||dirty()||document.hidden||document.hasFocus?.()===false||!p.from.disabled||p.target.disabled||p.target.hidden||
     !stillAtControl(p.from)||selectedBundle!==p.bundle||sticks.size!==p.ids.length||p.ids.some(id=>!sticks.has(id)))return;
  p.target.focus({preventScroll:true});
}
function followCommittedTransform(from){
  if(!from.disabled||!stillAtControl(from))return;
  const p=keyFollow,target=from===$('bundle')?$('unbundle'):$('bundle');
  if(p?.from===from&&!target.disabled&&!target.hidden){
    // Do not focus the inverse while Enter is physically down: an auto-
    // repeated activation would otherwise undo the just-completed action.
    p.after=state;p.target=target;p.bundle=selectedBundle;p.ids=[...sticks];deliverReverseFocus();return;
  }
  const ten=$('fill');(ten.disabled?$('form').parentElement.querySelector('summary'):ten)?.focus();
}
window.addEventListener('keyup',e=>{
  if(keyFollow&&e.isTrusted&&e.key===keyFollow.key){keyFollow.released=true;deliverReverseFocus();}
},true);
window.addEventListener('keydown',e=>{
  if(keyFollow&&e.isTrusted&&(e.key!==keyFollow.key||!e.repeat))keyFollow=null;
},true);
window.addEventListener('pointerdown',()=>{keyFollow=null;},true);
for(const name of ['blur','pagehide'])window.addEventListener(name,()=>{keyFollow=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)keyFollow=null;});
function bindTransform(id,action){
  const from=$(id);
  let key=null;
  const endKey=()=>{key=null;};
  from.addEventListener('keydown',e=>{
    if(e.target!==from||document.activeElement!==from||from.disabled||!activationKey(e)){endKey();return;}
    if(!e.repeat)key={state,down:e,up:null};
  });
  from.addEventListener('keyup',e=>{
    if(key?.down.key===' '&&e.key===' '&&e.target===from&&activationKey(e))key.up=e;
    else endKey();
  });
  from.addEventListener('blur',endKey);
  from.addEventListener('pointerdown',endKey);
  from.addEventListener('click',e=>{
    const ticket=key;endKey();
    if(transfer){if((id==='bundle')===(transfer.action.kind==='bundle'))finishMoving(transfer);return;}
    if(dirty())return;
    const event=ticket?.down.key===' '?ticket.up:ticket?.down;
    const elapsed=e.timeStamp-(event?.timeStamp??NaN);
    // Follow the disabled action only for its browser-generated key click.
    const follow=e.isTrusted&&!e.defaultPrevented&&e.detail===0&&e.button===0&&!e.pointerType&&
      !e.sourceCapabilities?.firesTouchEvents&&e.target===from&&document.activeElement===from&&!from.disabled&&
      ticket?.state===state&&event&&activationKey(ticket.down)&&activationKey(event)&&elapsed>=0&&elapsed<=1000;
    const result=action();
    keyFollow=follow?{from,key:ticket.down.key,released:ticket.down.key===' '}:null;
    if(!result||!transform(result,follow?from:null)){keyFollow=null;return;}
    if(follow)followCommittedTransform(from);
  });
}
bindTransform('bundle',()=>C.bundle(state,[...sticks]));
bindTransform('unbundle',()=>selectedBundle?C.unbundle(state,selectedBundle):null);
$('fill').addEventListener('click',()=>{
  if(transfer||dirty()||!model.canBundle)return;
  const a=[...sticks],wanted=[...a,...model.loose.filter(id=>!sticks.has(id))].slice(0,10);
  cleanChoice();for(const id of wanted)sticks.add(id);
  status('用快捷方式选好了十根；也可以在盘中自己选。');draw();
});
$('clear-pick').addEventListener('click',()=>{if(transfer){cancelMoving();return;}cleanChoice();status('已取消选择，小棒不变。');draw();});
function endDrag(){
  ghost.hidden=true;drop.dataset.dropping='false';
  if(!drag)return;
  const id=drag.pointer;drag=null;
  try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch{}
}
function configDraft(){
  if(transfer)cancelMoving();
  endDrag();removeValidity();status(dirty()?'输入未应用，先前摆好的小棒仍在。':'输入已与小棒盘一致。');draw();
}
numBundles.addEventListener('input',configDraft);numLoose.addEventListener('input',configDraft);
$('form').addEventListener('submit',e=>{
  e.preventDefault();if(transfer)cancelMoving();removeValidity();
  const result=C.configure(state,{bundles:normal(numBundles.value),loose:normal(numLoose.value)});
  if(!result.ok){showError(result);draw();return;}
  const changed=result.state!==state;
  // A same-count confirmation keeps the very same rods and the latest
  // measured tie/untie. It still retires any live selection or drag.
  if(changed)commitArrangement(result.state);
  cleanChoice();syncNumbers();
  status(changed?'已经摆好新一组小棒。捆一捆再数。':'数没变，小棒还在原位。');draw();
});
// A dirty setup is only an input draft. Restore it without changing the
// physical arrangement or the teacher's last observation. A repeated key
// or multi-click must not turn that same action into a reset of the example.
$('reset').addEventListener('keydown',e=>{
  if(resetAfterDraft&&e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
});
$('reset').addEventListener('click',e=>{
  if(dirty()||resetShowsDraft){
    syncNumbers();removeValidity();resetAfterDraft=true;
    status('已还原输入，原小棒、选择和记录不变。');draw();return;
  }
  if(resetAfterDraft&&e.detail>1)return;
  resetAfterDraft=false;
  if(transfer)cancelMoving();endDrag();commitArrangement(C.initial(init));cleanChoice();syncNumbers();removeValidity();
  status('回到两捆和十三根散棒；记录没有删。');draw();
});
$('save').addEventListener('click',()=>{
  if(transfer||dirty())return;const r=store.record(model,{transition});
  $('note-status').textContent=r.ok?'已经记下这一组。':r.code==='duplicate'?'这一组已经记过。':
    r.code==='full'?'已记满 '+E.MAX_RECORDS+' 组，原记录保留。清空后可继续记录。':'这次未保存。';draw();
});
$('clear-notes').addEventListener('click',()=>{if(transfer)return;store.clear();$('note-status').textContent='已清空手动记录。';draw();});
function switchView(next){if(transfer)cancelMoving();if(ready){endDrag();orbit?.cancel();view=next;repaintStage();}}
function switchMode(next){if(transfer)cancelMoving();if(ready){endDrag();orbit?.cancel();mode=next;repaintStage();}}
$('orbit').addEventListener('click',()=>switchView('orbit'));
$('tips').addEventListener('click',()=>switchView('tips'));
$('turn').addEventListener('click',()=>switchMode('orbit'));
$('pick').addEventListener('click',()=>switchMode('pick'));
$('yaw').addEventListener('click',()=>{if(transfer)cancelMoving();orbit?.turn(30,0);});
$('pitch').addEventListener('click',()=>{if(transfer)cancelMoving();orbit?.turn(0,30);});
$('view-reset').addEventListener('click',()=>{if(transfer)cancelMoving();endDrag();orbit?.cancel();camera={...home};repaintStage();});
if(stage&&O)orbit=O.mount(canvas,{getCamera:()=>camera,onCamera:c=>{camera=c;repaintStage();},enabled:()=>!transfer&&ready&&view==='orbit'&&mode==='orbit'});
function dragSurface(){
  const read=element=>{
    const b=element.getBoundingClientRect(),r=[b.left,b.top,b.width,b.height];
    return b.width>0&&b.height>0&&r.every(Number.isFinite)?r:null;
  };
  const source=read(canvas),target=read(drop);
  return source&&target?[...source,...target]:null;
}
function keepDragSurface(){
  if(!drag)return false;
  const now=dragSurface();
  // Ignore rounding noise; a real move or resize invalidates the old
  // gesture. A stationary release must not activate the relocated tray.
  if(now&&now.every((x,i)=>Math.abs(x-drag.surface[i])<.25))return true;
  endDrag();return false;
}
function insideDrop(x,y){
  const b=drop.getBoundingClientRect();return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
}
canvas.addEventListener('pointerdown',e=>{
  if(transfer)return;
  if(drag){
    // A mixed primary contact or an additional touch cannot finish the
    // original one-piece selection. Keep all earlier selected pieces.
    if((drag.pointer===e.pointerId&&drag.kind===e.pointerType&&
        (e.button!==0||(e.buttons!==undefined&&e.buttons!==1)))||
      (drag.kind==='touch'&&e.pointerType==='touch'&&drag.pointer!==e.pointerId))endDrag();
    return;
  }
  if(!ready||dirty()||mode!=='pick'||document.hidden||canvas.hidden||!e.isPrimary||e.button!==0||
    (e.buttons!==undefined&&e.buttons!==1)||(e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp)))return;
  const surface=dragSurface();if(!surface)return;
  const grab=stage.pick(e.clientX,e.clientY);if(!grab)return;
  try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)return;}catch{return;}
  drag={pointer:e.pointerId,kind:e.pointerType,grab,x:e.clientX,y:e.clientY,surface,moved:false,stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null};canvas.focus?.({preventScroll:true});e.preventDefault();
});
// A second touch outside the canvas does not reach its down handler.
// Retire only the held pick; the external target keeps its own input.
window.addEventListener('pointerdown',e=>{
  if(drag?.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==drag.pointer&&!canvas.contains(e.target))endDrag();
},true);
function ownedDrag(e,up=false){
  if(!drag||e.pointerId!==drag.pointer)return false;
  // A stale drop must not select the tenth rod after focus or capture is lost.
  if(!ready||dirty()||mode!=='pick'||document.hidden||canvas.hidden||e.isPrimary===false||
    (drag.kind!==undefined&&e.pointerType!==undefined&&e.pointerType!==drag.kind)||
    (e.buttons!==undefined&&e.buttons!==(up?0:1))||
    (e.button!==undefined&&(up?e.button!==0:e.button!==0&&e.button!==-1))||
    canvas.hasPointerCapture?.(drag.pointer)===false){endDrag();return false;}
  return keepDragSurface();
}
// A coalesced packet is a path, not merely its last position. A valid
// same-contact excursion must stay a drag even if it ends at the grasp.
function rememberDrag(e,up=false){
  if(!ownedDrag(e,up))return false;
  const d=drag,end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
  if((e.timeStamp!==undefined&&end===null)||![e.clientX,e.clientY].every(Number.isFinite)){endDrag();return false;}
  if(end!==null&&d.stamp!==null&&end<d.stamp){if(up)endDrag();return false;}
  let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){endDrag();return false;}
  if(!Array.isArray(samples)||samples.length&&end===null){endDrag();return false;}
  let stamp=-Infinity,moved=d.moved;
  for(const s of samples){
    if(!s||s.pointerId!==d.pointer||s.pointerType!==d.kind||s.isPrimary!==true||
       s.buttons!==1||(s.button!==-1&&s.button!==0)||
       ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>end){endDrag();return false;}
    stamp=s.timeStamp;
    if(d.stamp===null||stamp>=d.stamp)moved=moved||Math.hypot(s.clientX-d.x,s.clientY-d.y)>=5;
  }
  d.moved=moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>=5;
  if(end!==null)d.stamp=end;
  return true;
}
canvas.addEventListener('pointermove',e=>{
  if(!rememberDrag(e))return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
    if(drag.moved){ghost.hidden=true;drop.dataset.dropping='false';}
    return;
  }
  // Once a real drag was shown, returning to its origin is a cancelled
  // drag rather than a fresh tap on the same piece.
  drag.moved=true;
  const b=viewport.getBoundingClientRect(),x=Math.max(2,Math.min(b.width-98,e.clientX-b.x+8)),y=Math.max(1,Math.min(b.height-43,e.clientY-b.y+8));
  ghost.textContent=drag.grab.kind==='bundle'?'一捆小棒':'一根小棒';ghost.style.transform='translate('+x+'px,'+y+'px)';ghost.hidden=false;
  drop.dataset.dropping=String(insideDrop(e.clientX,e.clientY));
});
canvas.addEventListener('pointerup',e=>{
  if(!rememberDrag(e,true))return;
  const d=drag,distance=Math.hypot(e.clientX-d.x,e.clientY-d.y),land=insideDrop(e.clientX,e.clientY);
  endDrag();
  if(distance<5){
    if(d.moved)return;
    const hit=stage?.pick(e.clientX,e.clientY);
    if(hit?.kind===d.grab.kind&&hit.id===d.grab.id)choose(hit.kind,hit.id);
  }else if(land)choose(d.grab.kind,d.grab.id,true);
});
for(const e of ['pointercancel','lostpointercapture'])canvas.addEventListener(e,x=>{if(x.pointerId===drag?.pointer)endDrag();});
canvas.addEventListener('keydown',e=>{
  // Cancel only the currently uncommitted pick; keep all earlier selections.
  if(e.key==='Escape'&&drag&&!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){endDrag();e.preventDefault();}
});
document.addEventListener('keydown',e=>{
  if(transfer&&e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229&&
     !e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){cancelMoving();e.preventDefault();}
});
function suspendPick(){if(transfer)cancelMoving();endDrag();orbit?.cancel();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendPick();});
window.addEventListener('blur',suspendPick);
window.addEventListener('pagehide',suspendPick);
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();contextLost=true;generation++;if(transfer)cancelMoving();endDrag();orbit?.cancel();repaintStage();
});
canvas.addEventListener('webglcontextrestored',()=>{
  // Three restores this same renderer. Keep the wooden meshes, previous view,
  // and the latest board/notes, including actions taken in the 2D fallback.
  contextLost=false;generation++;repaintStage();
});
$('full').addEventListener('click',async()=>{try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='此窗口无法进入全屏，可用浏览器全屏。';}});
$('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{const open=document.fullscreenElement===lab;$('exit').hidden=!open;(open?$('exit'):$('full')).focus();repaintStage();});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(repaintStage);size.observe(viewport);}else window.addEventListener('resize',repaintStage);
syncNumbers();draw();
})();
