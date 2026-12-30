(function(){
'use strict';
const C=window.MeiosisCore,S=window.MeiosisStage,E=window.MeiosisEvidence,O=window.ReactionRateOrbit;
const $=k=>document.getElementById('me-'+k),canvas=$('canvas'),lab=$('lab'),viewport=$('viewport');
if(!C||!S||!E){$('message').textContent='教具组件未加载完整，刷新后再试。';return;}
const titles={'before-copy':'复制前','division-i':'第一轮','division-ii':'第二轮',complete:'两轮完成'};
const positions={center:'母细胞',left:'左细胞',right:'右细胞','left-1':'左 1','left-2':'左 2','right-1':'右 1','right-2':'右 2'};
const nMenu=$('n'),units=$('units'),targets=$('targets'),notebook=E.create(),guess=[...document.querySelectorAll('[name="me-guess"]')];
const home={azimuth:25,elevation:30,zoom:1,allowCrop:false,...S.defaults};
let state=C.initial(),model=C.model(state),stage=S.create(canvas),parked=null,camera={...home},view=stage?'orbit':'front',mode='orbit',
  selected=null,orbit=null,press=null,showStable=false,lastRejection=null,feedbackRound=null,inspectionZoom=home.zoom,secondInspectionCamera={...home},inspectionScope=null;
let predictionByRound={i:null,ii:null},checkedByRound={i:false,ii:false};
let paintedPlaceWidth=0,paintedPlaceHeight=0,pageAway=false;
const safe=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const during=()=>model.phase==='division-i'||model.phase==='division-ii';
const live=()=>during()&&!showStable;
// The confirmed first split has its own visible review interval. Core has
// already prepared round II, but the teacher has not started it yet.
const currentRound=()=>!showStable&&(model.phase==='division-ii'||model.phase==='complete')?'ii':'i';
const itemLabel=u=>'第 '+String(u.pair).replace(/^p/,'')+' 对 · '+u.origin+(u.sister?' · 姐妹 '+u.sister:'');
function say(s,err=false){$('message').textContent=s;$('message').dataset.error=String(err);}
const current=()=>model.units.find(u=>u.id===selected);
function inspectionTarget(){
  const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
  if(w>=480||mode!=='orbit'||model.n!==3)return null;
  if(model.phase==='division-i'){
    const loc=current()?.location;
    return loc==='left'||loc==='right'?loc:'center';
  }
  // Round II's two source trays sit above four separate destinations.
  // A chosen sister needs a nearby view of her actual current tray/cell,
  // not a zoom towards the center of that entire arrangement.
  if(model.phase==='division-ii'&&!showStable){
    const loc=current()?.location;
    if(['left','right','left-1','left-2','right-1','right-2'].includes(loc))return loc;
  }
  return null;
}
function syncInspectionScope(){
  const local=inspectionTarget();
  if(local===inspectionScope)return false;
  // Update first. Releasing a captured pointer can dispatch lostcapture
  // while the old drag is unwinding; it must not restart this transition.
  // Changing the actual round-II tray starts with its full readable frame;
  // its zoom never becomes the separate global placement camera.
  if(local&&local!=='center')secondInspectionCamera={...camera,zoom:home.zoom,allowCrop:false};
  inspectionScope=local;
  orbit?.cancel();
  cancelPress();
  return true;
}
const activeCamera=()=>{
  const local=inspectionTarget();
  if(local==='center')return {...camera,zoom:inspectionZoom,allowCrop:false};
  if(local)return {...secondInspectionCamera,allowCrop:false};
  if(mode!=='place')return camera;
  // The physical source tray accepts a returned chromosome on its upper
  // face only. In explicit placement mode reflect a below-table orbit
  // across the nearest horizon, preserving its horizontal direction and
  // the stored free pose. At the horizon use the original safe magnitude.
  if(view==='orbit'){
    const horizon=180*Math.round(camera.elevation/180),edge=camera.elevation-horizon,
      upperSign=Math.cos(horizon*Math.PI/180)>=0?1:-1,
      elevation=horizon+upperSign*(Math.abs(edge)<=2?37:Math.abs(edge));
    if(elevation!==camera.elevation)return {...camera,elevation,allowCrop:false};
  }
  // Every real destination must still fit while placing; the inspection
  // zoom and requested pose remain available upon returning to orbit.
  return camera.allowCrop?{...camera,allowCrop:false}:camera;
};
function orbitCamera(next){
  // A pending input can cross the breakpoint before ResizeObserver.
  // Its captured starting zoom belongs only to the old lens.
  if(syncInspectionScope()){refreshScene();return;}
  if(inspectionScope){
    // The shared input handler still rotates the same camera. Only the
    // inspection lens has a separate zoom, so lifting a gesture or exiting
    // never borrows its framing in the original assignment view.
    if(inspectionScope==='center'){
      inspectionZoom=next.zoom;camera={...camera,azimuth:next.azimuth,elevation:next.elevation};
    }else secondInspectionCamera={...next,allowCrop:false};
  }else camera=next;
  refreshScene();
}
function cancelPress(){
  const ghost=$('ghost');
  ghost.hidden=true;ghost.textContent='';ghost.dataset.cell='false';ghost.dataset.rejected='false';
  if(!press)return;
  const id=press.id;press=null;
  stage?.previewDrop?.(null);
  try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch{}
}
function placementBox(){
  const {left,top,width,height}=canvas.getBoundingClientRect(),layoutWidth=canvas.clientWidth,layoutHeight=canvas.clientHeight;
  const box=[left,top,width,height,layoutWidth,layoutHeight];
  return width>0&&height>0&&layoutWidth>0&&layoutHeight>0&&box.every(Number.isFinite)?box:null;
}
function retireReflowedPress(){
  if(!press)return false;
  const box=placementBox();
  // The same release pixel can point into the other daughter cell after a
  // reflow. A press belongs only to the projection on which it was begun.
  if(box&&press.box.every((x,i)=>x===box[i]))return false;
  cancelPress();return true;
}
function refreshScene(){
  syncInspectionScope();
  const available=!!stage,isOrbit=available&&view==='orbit';
  $('orbit').disabled=$('front').disabled=!available;
  for(const k of ['yaw','pitch','view-reset'])$(k).disabled=!isOrbit||!orbit;
  const canPlace=available&&live(),placeButton=$('mode-place'),frontPlacement=available&&view==='front'&&mode==='place';
  // One explicit free-orbit action must actually return the hand to orbit,
  // rather than changing only the camera while placement remains armed.
  // The front-placement view still has a one-action return to 3D placement.
  if(!canPlace&&document.activeElement===placeButton&&available)$('orbit').focus({preventScroll:true});
  placeButton.disabled=!canPlace;placeButton.hidden=!canPlace;
  $('orbit').setAttribute('aria-pressed',String(isOrbit&&mode==='orbit'));
  $('front').textContent=frontPlacement?'正视摆放':'正视';
  $('front').setAttribute('aria-pressed',String(!isOrbit));
  placeButton.textContent=frontPlacement?'3D摆放':'摆放';
  placeButton.setAttribute('aria-pressed',String(isOrbit&&mode==='place'));
  viewport.dataset.mode=mode;canvas.hidden=!available;$('fallback').hidden=available;
  retireReflowedPress();
  const rendered=activeCamera();
  if(available&&!pageAway&&!document.hidden&&document.visibilityState!=='hidden'){
    const W=canvas.clientWidth,H=canvas.clientHeight;
    const submitted=stage.render({state:model,model,camera:rendered,view,selected,showStable,inspection:inspectionScope==='center',inspectionTarget:inspectionScope==='center'?null:inspectionScope});
    paintedPlaceWidth=submitted===true?W:0;paintedPlaceHeight=submitted===true?H:0;
  }else{
    paintedPlaceWidth=paintedPlaceHeight=0;
    if(!available)$('fallback').textContent='三维画面暂不可用；仍可逐个选择、放置并核对每格计数。';
  }
  const degree=x=>((Math.round(x)%360)+360)%360;
  $('angle').textContent=isOrbit?'横 '+degree(rendered.azimuth)+'° · 竖 '+degree(rendered.elevation)+'°':'';
  $('view-note').textContent=!available?'用染色体和目标格按钮摆放。':mode==='place'?'拖入目标格；已放置的可拖回原托盘。':inspectionScope&&inspectionScope!=='center'?'近看已选染色体所在'+(model.phase==='division-i'?positions[inspectionScope]:inspectionScope==='left'?'左待分配托盘':inspectionScope==='right'?'右待分配托盘':positions[inspectionScope]+' 细胞')+'；切回摆放恢复全局。此模式拖动环视。':'此模式拖动环视。';
}
function swapList(el,markup,selector,field){
  if(el.getAttribute('data-markup')===markup)return;
  const old=document.activeElement,key=old?.dataset?.[field];
  el.setAttribute('data-markup',markup);el.innerHTML=markup;
  if(key){const next=[...el.querySelectorAll(selector)].find(b=>b.dataset[field]===key);next?.focus({preventScroll:true});}
}
let lastCounts='';
function drawCounts(){
  const host=$('readings'),cells=model.stableCells,
    signature=cells.map(c=>[c.id,c.chromosomeCount,c.chromatidCount].join(',')).join(';')+'|'+model.phase;
  if(signature===lastCounts)return;
  lastCounts=signature;
  const basis=document.createElement('small'),row=document.createElement('div');
  basis.className='basis';basis.textContent='稳定计数：染色体 / 染色单体';
  row.className='row';
  for(const c of cells){
    const tag=document.createElement('span');
    tag.dataset.cellCount=c.id;tag.dataset.chromosomes=String(c.chromosomeCount);tag.dataset.chromatids=String(c.chromatidCount);
    tag.textContent=positions[c.id]+' '+c.chromosomeCount+' / '+c.chromatidCount;
    row.append(tag);
  }
  host.replaceChildren(basis,row);
}
function syncControls(){
  const d=model.phase,working=live(),r=currentRound();
  $('phase').textContent=showStable?'第一轮完成':titles[d];
  drawCounts();
  $('copy').hidden=d!=='before-copy';
  // Still one phase action: after completing both rounds, repeat the
  // second without rebuilding the already confirmed first split.
  const repeating=d==='complete';
  $('commit').textContent=repeating?'重做第二轮':'确认本轮';
  $('commit').hidden=!working&&!repeating;
  $('commit').disabled=!repeating&&(!working||!model.canCommit);
  $('next-round').hidden=!showStable;
  $('undo').hidden=!working;$('undo').disabled=!working||!current()?.target;
  nMenu.value=String(model.n);
  $('selection').textContent=working?(current()?'已选 '+itemLabel(current())+' · ':'')+'待放 '+model.remaining:'';
  units.hidden=targets.hidden=!working;units.dataset.long=String(working&&model.units.length>8);
  swapList(units,working?model.units.map(u=>'<button type="button" data-me-unit="'+safe(u.id)+'" data-origin="'+safe(u.origin)+'" aria-label="'+safe(itemLabel(u)+'，'+(u.target?positions[u.target]:'待放'))+'" aria-pressed="'+(u.id===selected)+'">'+safe(u.pair+' 对 '+u.origin+(u.sister||''))+
     '<small>'+safe(u.target?(positions[u.target]||u.target):'待放')+'</small></button>').join(''):'','[data-me-unit]','meUnit');
  swapList(targets,working?model.targets.map(t=>'<button type="button" data-me-target="'+safe(t.id)+'"'+(!selected?' disabled':'')+'>'+
     safe(positions[t.id]||t.label||t.id)+'<small>'+t.assignedCount+' / '+t.capacity+'</small></button>').join(''):'','[data-me-target]','meTarget');
  const legend=lab.querySelector('.guess legend');
  if(legend)legend.textContent='第'+(r==='i'?'一':'二')+'轮正常应分开什么？';
  for(const g of guess){g.checked=predictionByRound[r]===g.value;g.disabled=d==='before-copy';}
  $('check').disabled=d==='before-copy'||!predictionByRound[r];
  $('check').textContent=checkedByRound[r]?'收起核对':'核对分开的对象';
  $('clear').disabled=notebook.getRecords().length===0;
  $('save-rejection').hidden=!lastRejection;
}
// A receipt describes the specific stable reading or refusal actually
// recorded, not the next stage or the next rejected attempt. Keep it on
// camera changes and partial assignments that leave that reading unchanged.
let evidenceReceipt=null;
const evidenceScope=()=>JSON.stringify([model.n,model.phase,model.stableCells.map(c=>[c.id,c.unitIds])]);
function sayEvidence(text,kind=null){
  $('evidence-status').textContent=text;
  evidenceReceipt=kind?{stable:evidenceScope(),refusal:kind==='rejection'?lastRejection:null}:null;
}
function retireEvidence(){
  if(evidenceReceipt&&(evidenceReceipt.stable!==evidenceScope()||
    (evidenceReceipt.refusal&&evidenceReceipt.refusal!==lastRejection)))sayEvidence('');
}
function draw(){
  model=C.model(state);retireEvidence();refreshScene();syncControls();
  E.render($('evidence'),{solution:model,predictionByRound,checkedByRound,feedbackRound,lastRejection,records:notebook.getRecords(),showMethod:true});
}
function apply(next,message){
  if(!next.ok){
    lastRejection={...next,phase:model.phase};
    say(next.message||'这一放法不符合当前分裂阶段。',true);draw();return false;
  }
  // A button can place or withdraw a piece while the canvas still
  // holds a pointer. That held gesture belongs to the prior arrangement.
  if(press&&next.state!==state)cancelPress();
  state=next.state;lastRejection=null;
  say(message||'');
  draw();return true;
}
function select(id){
  if(!live()||!model.units.some(x=>x.id===id))return false;
  // A pending slot tap targets the selected piece at press time. A drag
  // from a real piece already owns that specific piece, not the selection.
  if(press?.hit.kind==='slot'&&selected!==id)cancelPress();
  selected=id;lastRejection=null;say('');draw();return true;
}
function place(id){
  if(!live()||!selected)return false;
  return apply(C.assign(state,selected,id));
}
function setInteraction(nextView,nextMode){
  if(!stage||(nextMode==='place'&&!live()))return;
  cancelPress();orbit?.cancel();
  view=nextView;mode=nextMode;refreshScene();
}
$('copy').addEventListener('click',()=>{cancelPress();orbit?.cancel();selected=null;mode=stage||parked?'place':'orbit';inspectionZoom=home.zoom;apply(C.copy(state));});
$('commit').addEventListener('click',()=>{
  if(model.phase==='complete'){
    const out=C.repeatSecond(state);
    if(!out.ok)return;
    retirePresentation();
    selected=null;showStable=false;feedbackRound=null;
    mode=stage||parked?'place':'orbit';
    // Rehearsal clears only this round's answer and transient feedback.
    // The confirmed first round and manually saved notebook stay intact.
    predictionByRound={...predictionByRound,ii:null};
    checkedByRound={...checkedByRound,ii:false};
    apply(out);
    units.querySelector('[data-me-unit]')?.focus({preventScroll:true});
    return;
  }
  if(!live())return;
  const prev=currentRound(),out=C.commit(state);
  if(!out.ok){apply(out);return;}
  cancelPress();selected=null;feedbackRound=prev;
  showStable=out.state.phase==='division-ii';mode='orbit';
  apply(out);
  (showStable?$('next-round'):$('readings')).focus({preventScroll:true});
});
$('next-round').addEventListener('click',()=>{
  if(!showStable)return;
  showStable=false;mode='place';selected=null;feedbackRound=null;
  say('');draw();
  units.querySelector('[data-me-unit]')?.focus({preventScroll:true});
});
$('undo').addEventListener('click',()=>place(null));
// Each existing chromosome kit keeps its own unfinished worksheet in
// this page session. The notebook and free camera remain shared.
const kitDrafts=new Map();
function startKit(next){
  state=next;selected=null;showStable=false;lastRejection=null;feedbackRound=null;mode='orbit';inspectionZoom=home.zoom;
  predictionByRound={i:null,ii:null};checkedByRound={i:false,ii:false};
  say('');
}
function reset(){
  retirePresentation();startKit(C.initial(model.n));draw();
}
function switchKit(){
  const next=C.initial(nMenu.value);
  if(!next||next.n===model.n){nMenu.value=String(model.n);return;}
  retirePresentation();
  kitDrafts.set(model.n,{state,selected,showStable,lastRejection,feedbackRound,mode,inspectionZoom,
    secondInspectionCamera,inspectionScope,predictionByRound,checkedByRound,
    message:$('message').textContent,error:$('message').dataset.error==='true'});
  const saved=kitDrafts.get(next.n);
  kitDrafts.delete(next.n);
  if(saved){
    ({state,selected,showStable,lastRejection,feedbackRound,mode,inspectionZoom,
      secondInspectionCamera,inspectionScope,predictionByRound,checkedByRound}=saved);
    say(saved.message,saved.error);
  }else startKit(next);
  draw();
}
$('reset').addEventListener('click',reset);nMenu.addEventListener('change',switchKit);
units.addEventListener('click',e=>{const b=e.target.closest('[data-me-unit]');if(b)select(b.dataset.meUnit);});
targets.addEventListener('click',e=>{const b=e.target.closest('[data-me-target]');if(b)place(b.dataset.meTarget);});
$('orbit').addEventListener('click',()=>setInteraction('orbit','orbit'));
$('front').addEventListener('click',()=>setInteraction('front',mode));
$('mode-place').addEventListener('click',()=>setInteraction(view==='front'&&mode==='place'?'orbit':view,'place'));
$('yaw').addEventListener('click',()=>orbit?.turn(30,0));
$('pitch').addEventListener('click',()=>orbit?.turn(0,30));
$('view-reset').addEventListener('click',()=>{cancelPress();orbit?.cancel();const local=inspectionTarget();
  if(local==='center'){inspectionZoom=home.zoom;camera={...camera,azimuth:home.azimuth,elevation:home.elevation};}
  else if(local)secondInspectionCamera={...home};
  else{inspectionZoom=home.zoom;secondInspectionCamera={...home};camera={...home};}
  refreshScene();});
for(const g of guess)g.addEventListener('change',e=>{const r=currentRound();predictionByRound[r]=e.currentTarget.value;checkedByRound[r]=false;feedbackRound=r;draw();});
$('check').addEventListener('click',()=>{
  const r=currentRound();if(!predictionByRound[r]||model.phase==='before-copy')return;
  checkedByRound[r]=!checkedByRound[r];feedbackRound=r;draw();
});
$('save').addEventListener('click',()=>{
  const r=notebook.record(model);
  sayEvidence(r.ok?'已保存这个稳定阶段的每格读数。':r.code==='duplicate'?'这个阶段已经记过。':'这次未保存。','observation');
  draw();
});
$('save-rejection').addEventListener('click',()=>{
  if(!lastRejection)return;
  const r=notebook.record(model,{kind:'rejection',lastRejection});
  sayEvidence(r.ok?'已记下这次被拒的分配；原计数不改。':r.code==='duplicate'?'这个反例已经记过。':'这个反例未保存。','rejection');
  draw();
});
$('clear').addEventListener('click',()=>{notebook.clear();sayEvidence('已清除手动记录。');draw();});
// Placement owns one concrete input device and its ordered contact. The
// mouse/stylus primary button alone may preview or commit a chromosome.
const placementDevices=['mouse','pen','touch'];
function placementCoordinates(e){return Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);}
function placementTime(e){return Number.isFinite(e.timeStamp)&&e.timeStamp>=0;}
function placementEventOwner(e){
  return !!press&&e.pointerId===press.id&&e.pointerType===press.device&&placementTime(e)&&e.timeStamp>=press.lastTime;
}
function placementInput(e,release=false){
  if(e.isPrimary!==true||!placementCoordinates(e)||
    (release?e.button!==0||e.buttons!==0:!(e.button===0||e.button===-1)||e.buttons!==1))return false;
  return !(e.getCoalescedEvents?.()??[]).some(p=>
    !placementCoordinates(p)||p.isPrimary===false||
    (p.pointerType&&p.pointerType!==e.pointerType)||
    (Number.isFinite(p.pointerId)&&p.pointerId!==e.pointerId)||
    (Number.isInteger(p.button)&&p.button!==-1&&p.button!==0)||
    (Number.isInteger(p.buttons)&&!(release?[0,1]:[1]).includes(p.buttons)));
}
canvas.addEventListener('pointerdown',e=>{
  // A physical placement has one owner. A second contact consumes the
  // first preview/gesture instead of letting its later release move a piece.
  // The independent orbit mode keeps its original two-finger camera path.
  if(press){
    if(placementTime(e)&&e.timeStamp>=press.lastTime&&e.pointerId!==press.id){cancelPress();}
    else if(placementEventOwner(e)&&!placementInput(e)){cancelPress();}
    return;
  }
  if(pageAway||!stage?.hasPresentedFrame?.()||!live()||mode!=='place'||
     !placementDevices.includes(e.pointerType)||!Number.isFinite(e.pointerId)||!placementTime(e)||e.button!==0||!placementInput(e))return;
  const box=placementBox();
  // A resize can precede its observer. Do not pick from an old camera
  // using a freshly resized CSS box, even for a new press.
  if(!box||box[4]!==paintedPlaceWidth||box[5]!==paintedPlaceHeight)return;
  const destinationFor=current()?.target===null?selected:null;
  const hit=stage.pick(e.clientX,e.clientY,{destinationFor});if(!hit)return;
  try{canvas.setPointerCapture(e.pointerId);}catch{return;}
  press={id:e.pointerId,device:e.pointerType,lastTime:e.timeStamp,hit,box,x:e.clientX,y:e.clientY,moved:false,destinationFor};
  canvas.focus({preventScroll:true});e.preventDefault();
});
function ownsPlacement(e,release=false){return canvas.hasPointerCapture?.(e.pointerId)===true&&placementInput(e,release);}
function pastSlop(e,start){
  const moved=p=>Math.hypot(p.clientX-start.x,p.clientY-start.y)>=5;
  return moved(e)||(e.getCoalescedEvents?.()??[]).some(moved);
}
canvas.addEventListener('pointermove',e=>{
  if(!placementEventOwner(e)||!live()||retireReflowedPress())return;
  // Releasing the tip/left button while another button remains held is not a placement.
  if(!stage?.hasPresentedFrame?.()||!ownsPlacement(e)){cancelPress();return;}
  press.lastTime=e.timeStamp;
  // Travel is latched even if the pointer eventually returns to its
  // starting point. A sweep starting on a goal can never become a tap.
  press.moved||=pastSlop(e,press);
  if(!press.moved||press.hit.kind!=='token')return;
  const u=model.units.find(x=>x.id===press.hit.id),b=viewport.getBoundingClientRect();
  if(!u)return;
  const to=stage.pick(e.clientX,e.clientY,{prefer:'slot',returning:u.id}),ghost=$('ghost'),returning=to?.kind==='return-tray',target=returning||to?.kind==='slot'?to.id:null;
  // Preview the same pure gate as drop, without assigning, splitting or logging anything.
  // Keep the verdict only for this gesture, exact state and currently hit slot.
  if(!press.preview||press.preview.state!==state||press.preview.target!==target||press.preview.returning!==returning){
    const allowed=returning?u.target!==null&&target===u.source&&C.assign(state,u.id,null).ok:target!==null&&C.assign(state,u.id,target).ok;
    press.preview={state,target,returning,allowed};
    if(stage.previewDrop?.(target,allowed,returning)!==true){cancelPress();return;}
  }
  const {allowed}=press.preview,rejected=target!==null&&!allowed;
  ghost.textContent=itemLabel(u)+(returning?(allowed?' ↩ 原托盘':' × 非原托盘'):target?(allowed?' → ':' × ')+(positions[target]||target):'');
  ghost.dataset.cell=String(allowed);ghost.dataset.rejected=String(rejected);
  const x=Math.max(2,Math.min(b.width-140,e.clientX-b.x+8)),y=Math.max(2,Math.min(b.height-52,e.clientY-b.y+8));
  ghost.style.transform='translate('+x+'px,'+y+'px)';ghost.hidden=false;
});
canvas.addEventListener('pointerup',e=>{
  if(!placementEventOwner(e)||retireReflowedPress())return;
  if(!stage?.hasPresentedFrame?.()||!ownsPlacement(e,true)){cancelPress();return;}
  const start=press,moved=start.moved||pastSlop(e,start);
  const hit=stage?.pick(e.clientX,e.clientY,moved&&start.hit.kind==='token'?{prefer:'slot',returning:start.hit.id}:{destinationFor:start.destinationFor});
  cancelPress();
  if(!stage?.hasPresentedFrame?.())return;
  if(start.hit.kind==='token'){
    if(moved&&hit?.kind==='slot'){selected=start.hit.id;place(hit.id);}
    else if(moved&&hit?.kind==='return-tray'){
      const u=model.units.find(x=>x.id===start.hit.id);
      if(u?.target!=null&&u.source===hit.id){selected=u.id;place(null);}
      else if(u?.target!=null){lastRejection=null;say('只能放回这枚模型的原托盘。',true);draw();}
    }else if(!moved)select(start.hit.id);
  }else if(!moved&&hit?.kind==='slot'&&hit.id===start.hit.id)place(hit.id);
});
for(const k of ['pointercancel','lostpointercapture'])canvas.addEventListener(k,e=>{if(placementEventOwner(e))cancelPress();});
canvas.addEventListener('keydown',e=>{if(e.key==='Escape'&&press){cancelPress();e.preventDefault();}});
window.addEventListener('blur',()=>{cancelPress();orbit?.cancel();});
function retirePresentation(){cancelPress();orbit?.cancel();stage?.invalidatePresentation?.();paintedPlaceWidth=paintedPlaceHeight=0;}
window.addEventListener('pagehide',()=>{pageAway=true;retirePresentation();});
window.addEventListener('pageshow',()=>{pageAway=false;if(!document.hidden)refreshScene();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||document.visibilityState==='hidden')retirePresentation();
  else if(!pageAway)refreshScene();
});
if(O&&stage)orbit=O.mount(canvas,{getCamera:activeCamera,onCamera:orbitCamera,enabled:()=>!!stage&&view==='orbit'&&mode==='orbit'});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(!stage)return;
  cancelPress();orbit?.cancel();
  parked=stage;stage=null;
  const active=document.activeElement;
  if(active===canvas||['orbit','front','mode-place','yaw','pitch','view-reset'].some(k=>$(k)===active)){
    const target=units.querySelector('[aria-pressed="true"]')||units.querySelector('[data-me-unit]')||$('readings');
    target.focus({preventScroll:true});
  }
  refreshScene();
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!parked||stage)return;
  // Three's context listener is registered when the stage is constructed
  // (before this listener). Reuse that restored renderer and the existing
  // orbit. Refresh from the current model, including flat-panel edits.
  stage=parked;parked=null;
  try{refreshScene();}catch(_){
    try{stage.destroy();}catch(_){}
    orbit?.destroy();orbit=null;stage=null;
    refreshScene();
  }
});
$('full').addEventListener('click',async()=>{try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='此窗口无法进入全屏，可用浏览器全屏。';}});
$('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{const open=document.fullscreenElement===lab;$('exit').hidden=!open;(open?$('exit'):$('full')).focus();refreshScene();});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(refreshScene);size.observe(viewport);}else window.addEventListener('resize',refreshScene);
draw();
})();
