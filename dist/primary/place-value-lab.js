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
    orbit=null,view=stage?'orbit':'tips',mode='orbit',drag=null,ready=false,contextLost=false,generation=0;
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
  const previous=document.activeElement,revision=generation;
  let available=false;
  if(stage&&!contextLost){
    // Show the canvas only for the synchronous layout and draw attempt; the
    // fallback and pointer ownership change only on a usable new frame.
    canvas.hidden=false;
    try{
      available=stage.render({state:model,model,camera,view,selected:allSelected(),selectedBundle,selectedBundleId:selectedBundle,showSelection:true})===true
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
  const d=dirty(),n=sticks.size;
  $('selected-now').textContent=selectedBundle?'选中第 '+(model.bundles.findIndex(b=>b.id===selectedBundle)+1)+' 捆':'选中 '+n+' 根';
  const standard=model.digits?'十位 '+model.digits.tens+'，个位 '+model.digits.ones:'散棒还未整理，不能直接当个位。';
  $('live').innerHTML='<div><strong>'+model.bundleCount+'</strong>捆</div><div><strong>'+model.looseCount+
        '</strong>根散棒</div><div><strong data-pv-total="'+model.total+'">'+model.total+'</strong>根，一共有这么多。<p class="hint">'+standard+'</p></div>';
  $('bundle').disabled=d||!n;$('unbundle').disabled=d||!selectedBundle;
  $('fill').disabled=d||!model.canBundle;$('clear-pick').disabled=!selectedBundle&&!n;
  $('save').disabled=d;$('clear-notes').disabled=store.getRecords().length===0;
  E.renderBoard(board,{solution:model,selected:allSelected(),selectedBundle,selectedBundleId:selectedBundle,interactive:!d});
  E.render($('evidence'),{solution:model,transition,records:store.getRecords(),showMethod:true});
}
function showError(action){
  const field=action.field==='bundles'?numBundles:action.field==='loose'?numLoose:null;
  $('input-error').textContent=(action.message||'这组小棒摆不出来。')+' 保留原来的小棒。';$('input-error').hidden=false;
  if(field){field.setAttribute('aria-invalid','true');field.focus();}
}
function choose(kind,id,selectOnly=false){
  if(dirty())return false;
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
function transform(action){
  if(!action.ok){status(action.message||'这一步还做不了。');draw();return false;}
  commitArrangement(action.state,action);
  cleanChoice();syncNumbers();
  status(action.kind==='bundle'?'扎成了一捆，根数没有变。':'拆开这一捆，还是原来的十根。');
  draw();return true;
}
board.addEventListener('click',e=>{
  const r=e.target.closest('[data-place-value-stick]'),b=e.target.closest('[data-place-value-bundle]');
  if(r){endDrag();choose('loose',r.dataset.placeValueStick);}else if(b){endDrag();choose('bundle',b.dataset.placeValueBundle);}
});
const activationKey=e=>e.isTrusted&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&(e.key==='Enter'||e.key===' ');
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
    if(dirty())return;
    const event=ticket?.down.key===' '?ticket.up:ticket?.down;
    const elapsed=e.timeStamp-(event?.timeStamp??NaN);
    // Follow the disabled action only for its browser-generated key click.
    const follow=e.isTrusted&&!e.defaultPrevented&&e.detail===0&&e.button===0&&!e.pointerType&&
      !e.sourceCapabilities?.firesTouchEvents&&e.target===from&&document.activeElement===from&&!from.disabled&&
      ticket?.state===state&&event&&activationKey(ticket.down)&&activationKey(event)&&elapsed>=0&&elapsed<=1000;
    const result=action();
    if(!result||!transform(result)||!follow||!from.disabled)return;
    const focused=document.activeElement;
    if(focused&&focused!==from&&focused!==document.body&&focused!==document.documentElement)return;
    const ten=$('fill');
    (ten.disabled?$('form').parentElement.querySelector('summary'):ten)?.focus();
  });
}
bindTransform('bundle',()=>C.bundle(state,[...sticks]));
bindTransform('unbundle',()=>selectedBundle?C.unbundle(state,selectedBundle):null);
$('fill').addEventListener('click',()=>{
  if(dirty()||!model.canBundle)return;
  const a=[...sticks],wanted=[...a,...model.loose.filter(id=>!sticks.has(id))].slice(0,10);
  cleanChoice();for(const id of wanted)sticks.add(id);
  status('用快捷方式选好了十根；也可以在盘中自己选。');draw();
});
$('clear-pick').addEventListener('click',()=>{cleanChoice();status('已取消选择，小棒不变。');draw();});
function endDrag(){
  ghost.hidden=true;drop.dataset.dropping='false';
  if(!drag)return;
  const id=drag.pointer;drag=null;
  try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch{}
}
function configDraft(){
  endDrag();removeValidity();status(dirty()?'输入未应用，先前摆好的小棒仍在。':'输入已与小棒盘一致。');draw();
}
numBundles.addEventListener('input',configDraft);numLoose.addEventListener('input',configDraft);
$('form').addEventListener('submit',e=>{
  e.preventDefault();removeValidity();
  const result=C.configure(state,{bundles:normal(numBundles.value),loose:normal(numLoose.value)});
  if(!result.ok){showError(result);draw();return;}
  const changed=result.state!==state;
  // A same-count confirmation keeps the very same rods and the latest
  // measured tie/untie. It still retires any live selection or drag.
  if(changed)commitArrangement(result.state);
  cleanChoice();syncNumbers();
  status(changed?'已经摆好新一组小棒。捆一捆再数。':'数没变，小棒还在原位。');draw();
});
$('reset').addEventListener('click',()=>{
  endDrag();commitArrangement(C.initial(init));cleanChoice();syncNumbers();removeValidity();
  status('回到两捆和十三根散棒；记录没有删。');draw();
});
$('save').addEventListener('click',()=>{
  if(dirty())return;const r=store.record(model,{transition});
  $('note-status').textContent=r.ok?'已经记下这一组。':r.code==='duplicate'?'这一组已经记过。':
    r.code==='full'?'已记满 '+E.MAX_RECORDS+' 组，原记录保留。清空后可继续记录。':'这次未保存。';draw();
});
$('clear-notes').addEventListener('click',()=>{store.clear();$('note-status').textContent='已清空手动记录。';draw();});
function switchView(next){if(ready){endDrag();orbit?.cancel();view=next;repaintStage();}}
function switchMode(next){if(ready){endDrag();orbit?.cancel();mode=next;repaintStage();}}
$('orbit').addEventListener('click',()=>switchView('orbit'));
$('tips').addEventListener('click',()=>switchView('tips'));
$('turn').addEventListener('click',()=>switchMode('orbit'));
$('pick').addEventListener('click',()=>switchMode('pick'));
$('yaw').addEventListener('click',()=>orbit?.turn(30,0));
$('pitch').addEventListener('click',()=>orbit?.turn(0,30));
$('view-reset').addEventListener('click',()=>{endDrag();orbit?.cancel();camera={...home};repaintStage();});
if(stage&&O)orbit=O.mount(canvas,{getCamera:()=>camera,onCamera:c=>{camera=c;repaintStage();},enabled:()=>ready&&view==='orbit'&&mode==='orbit'});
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
  if(drag){
    // A mixed primary contact or an additional touch cannot finish the
    // original one-piece selection. Keep all earlier selected pieces.
    if((drag.pointer===e.pointerId&&drag.kind===e.pointerType&&
        (e.button!==0||(e.buttons!==undefined&&e.buttons!==1)))||
      (drag.kind==='touch'&&e.pointerType==='touch'&&drag.pointer!==e.pointerId))endDrag();
    return;
  }
  if(!ready||dirty()||mode!=='pick'||document.hidden||canvas.hidden||!e.isPrimary||e.button!==0||
    (e.buttons!==undefined&&e.buttons!==1))return;
  const surface=dragSurface();if(!surface)return;
  const grab=stage.pick(e.clientX,e.clientY);if(!grab)return;
  try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)return;}catch{return;}
  drag={pointer:e.pointerId,kind:e.pointerType,grab,x:e.clientX,y:e.clientY,surface,moved:false};canvas.focus?.({preventScroll:true});e.preventDefault();
});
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
canvas.addEventListener('pointermove',e=>{
  if(!ownedDrag(e)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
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
  if(!ownedDrag(e,true))return;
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
function suspendPick(){endDrag();orbit?.cancel();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendPick();});
window.addEventListener('blur',suspendPick);
window.addEventListener('pagehide',suspendPick);
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();contextLost=true;generation++;endDrag();orbit?.cancel();repaintStage();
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
