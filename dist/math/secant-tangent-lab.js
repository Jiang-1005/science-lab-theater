(function(){
'use strict';
const C=window.SecantCore,S=window.SecantStage,E=window.SecantTangentEvidence;
const $=id=>document.getElementById('st-'+id);
const els={a:$('a'),h:$('h'),r:$('h-range'),zeroTick:$('zero-tick'),record:$('record'),recordStatus:$('record-status'),stage:$('stage'),geometry:$('geometry'),evidence:$('evidence'),toggle:$('toggle'),theory:$('theory'),clear:$('clear'),err:$('error')};
if(!C||!S||!E){els.err.hidden=false;els.err.textContent='教具组件没有加载完整，刷新后再试。';return;}
const stage=S.mount(els.stage), store=E.create(), init={kind:'square',a:'1',h:'0.5'};
let input={...init}, solution=C.solve(input), revealed=false, drag=null,pageAway=false,replayLinks=new WeakMap(),removeLinks=new WeakMap();
let removedAt=-Infinity,removalClock=-Infinity;
const show=r=>r.exact;
const point=p=>'（'+show(p.x)+'，'+show(p.y)+'）';
const reading=el=>el.value.trim().normalize('NFKC').replaceAll('−','-').replaceAll('⁄','/');
const dirty=()=>reading(els.a)!==input.a||reading(els.h)!==input.h;
function actions(records){
  const prevent=dirty();
  els.record.disabled=prevent||!solution.secant.exists;
  els.toggle.disabled=prevent;
  els.r.disabled=prevent;
  els.clear.disabled=prevent||!hasRecords(records);
  for(const b of els.evidence.querySelectorAll('[data-secant-evidence-replay]'))b.disabled=prevent||!replayLinks.has(b);
  for(const b of els.evidence.querySelectorAll('[data-secant-evidence-remove]'))b.disabled=prevent||!removeLinks.has(b);
}
function message(s){els.recordStatus.textContent=s;}
const noSecantMessage='这次没有割线，不记入左右记录。';
function clearError(){
  els.err.hidden=true;els.err.textContent='';
  for(const el of [els.a,els.h])el.removeAttribute('aria-invalid');
}
function figureTheory(t){
  if(!t.exists)return '左极限 '+show(t.left)+'，右极限 '+show(t.right)+'。两侧不一样，这里没有唯一切线。';
  const why=input.kind==='square'?'平方函数的割线斜率可化为 2a + h。h 从任一侧趋向 0，结果都趋向 2a。':'当 B 足够靠近 A、且不跨过拐点时，两点在同一条直线上。';
  return '左、右极限都是 '+show(t.slope)+'。'+why+' 这是理论切线的斜率，不是 h = 0 时测得的割线。';
}
function toggle(){
  if(dirty())return;
  revealed=!revealed; paint();
}
function selectChoice(){
  for(const b of document.querySelectorAll('[data-function]'))b.setAttribute('aria-pressed',String(b.dataset.function===input.kind));
}
function hasRecords(r){return Array.isArray(r)?r.length>0:((r?.left?.length||0)+(r?.right?.length||0)>0);}
function paint(){
  const theory=revealed?C.limit(input):null, records=store.getRecords(solution);
  stage.render({solution,theory,showTheory:revealed&&theory.ok,interactiveBase:true});
  $('p-a').textContent=point(solution.points.a);
  $('p-b').textContent=point(solution.points.b);
  $('slope').textContent=solution.secant.exists?show(solution.secant.slope):'两点重合，没有割线';
  els.geometry.textContent='拖 A 沿曲线移动基点（h 不变）；拖 B 改 h。横纵轴每单位一样长。';
  E.render(els.evidence,{solution,records,revealed:false,showMethod:false,interactiveReplay:true});
  replayLinks=new WeakMap();removeLinks=new WeakMap();
  for(const b of els.evidence.querySelectorAll('[data-secant-evidence-remove]')){
    const r=records.find(x=>x.h.exact===b.getAttribute('data-secant-evidence-remove'));
    if(r)removeLinks.set(b,r);
  }
  for(const b of els.evidence.querySelectorAll('[data-secant-evidence-replay]')){
    const r=records.find(x=>x.h.exact===b.getAttribute('data-secant-evidence-replay'));
    if(r)replayLinks.set(b,r);
  }
  actions(records);
  els.toggle.setAttribute('aria-expanded',String(revealed));els.toggle.textContent=revealed?'收起理论核对':'核对左右极限';
  els.theory.hidden=!revealed;
  els.theory.textContent=revealed&&theory.ok?figureTheory(theory):'';
  selectChoice();
}
function apply(next,{focus=false,syncA=false,syncH=false,fromDrag=false}={}){
  if(!fromDrag)releaseDrag();
  const s=C.solve(next);
  clearError();
  if(!s.ok){
    const bad=s.field==='a'?els.a:els.h;
    bad.setAttribute('aria-invalid','true');
    els.err.hidden=false;els.err.textContent=s.message+' 图仍保留上次应用的数据。';
    actions(store.getRecords(solution));
    message('数值尚未应用，不能记录或核对。');
    if(focus)bad.focus();
    return false;
  }
  if(s.params.kind!==solution.params.kind||s.params.a.exact!==solution.params.a.exact)revealed=false;
  input=next;solution=s;
  if(syncA)els.a.value=input.a;
  if(syncH)els.h.value=input.h;
  els.r.value=String(s.params.h.value);
  els.r.setAttribute('aria-valuetext','间距 '+show(s.params.h));
  // Native range rounds to its step. A zero thumb is not necessarily an exact zero step.
  els.zeroTick.textContent=s.secant.exists&&els.r.valueAsNumber===0?'刻度 0 · 未重合':'重合 0';
  const draftA=reading(els.a)!==input.a;
  message(draftA?'基点输入尚未应用，图用上次应用的基点。':s.secant.exists?'可以记录这次斜率。':noSecantMessage);
  paint();
  return true;
}
for(const field of [els.a,els.h])field.addEventListener('input',()=>{
  releaseDrag();clearError();actions(store.getRecords(solution));
  message(dirty()?'有数值尚未应用，图还在用上一次的值。':solution.secant.exists?'可记录图上这次斜率。':noSecantMessage);
});
$('form').addEventListener('submit',e=>{e.preventDefault();apply({kind:input.kind,a:reading(els.a),h:reading(els.h)},{focus:true,syncA:true,syncH:true});});
for(const b of document.querySelectorAll('[data-function]'))b.addEventListener('click',()=>apply({kind:b.dataset.function,a:reading(els.a),h:reading(els.h)},{focus:true,syncA:true,syncH:true}));
els.r.addEventListener('input',e=>apply({...input,h:e.currentTarget.value},{syncH:true}));
els.r.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||dirty())return;
  const forward=e.key==='ArrowUp'||e.key==='ArrowRight';
  if(!forward&&e.key!=='ArrowDown'&&e.key!=='ArrowLeft')return;
  // The thumb rounds to .001. Start from exact h (even a fraction or a
  // subpixel step near 0), so the first reachable tick is not skipped.
  const h=solution.params.h,d=BigInt(h.denominator),scaled=BigInt(h.numerator)*1000n,
    whole=scaled/d,rest=scaled%d;
  if(rest===0n)return; // Keep the normal native range behavior on its grid.
  const next=whole+(forward&&rest>0n?1n:!forward&&rest<0n?-1n:0n);
  e.preventDefault();
  apply({...input,h:String(Number(next)/1000)},{syncH:true});
});
$('zero').addEventListener('click',()=>apply({...input,a:reading(els.a),h:'0'},{focus:true,syncA:true,syncH:true}));
$('reset').addEventListener('click',()=>{revealed=false;apply({...init},{syncA:true,syncH:true});});
els.toggle.addEventListener('click',toggle);
els.record.addEventListener('click',()=>{
  if(dirty())return;
  const result=store.record(solution);
  message(result.ok?'已记下这次斜率。':solution.secant.exists?'这个间距已经记过。':'两点重合，没有斜率可记录。');
  paint();
});
els.clear.addEventListener('click',()=>{if(dirty())return;store.clear(solution);paint();message('已清空当前函数和基点的记录。');});
els.evidence.addEventListener('click',e=>{
  const remove=e.target?.closest?.('[data-secant-evidence-remove]');
  if(remove){
    const entry=removeLinks.get(remove),clock=performance.now(),stamp=Number.isFinite(e.timeStamp)?e.timeStamp:clock;
    // A second click on a reflowed row must not delete a second sample.
    if(!entry||remove.disabled||dirty()||drag||pageAway||document.hidden||document.visibilityState==='hidden'||e.defaultPrevented||
       e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.detail>1||e.detail>0&&e.isPrimary===false||
       Number.isFinite(e.button)&&e.button!==0||Number.isFinite(e.buttons)&&e.buttons!==0||
       !Number.isFinite(clock)||!Number.isFinite(stamp)||stamp<=removedAt||clock-removalClock<400||
       !store.getRecords(solution).includes(entry)||remove.getAttribute('data-secant-evidence-remove')!==entry.h.exact)return;
    const index=[...els.evidence.querySelectorAll('[data-secant-evidence-remove]')].indexOf(remove),focused=document.activeElement===remove;
    if(index<0||!store.remove(solution,entry))return;
    removedAt=stamp;removalClock=clock;paint();message('已删除间距 '+entry.h.exact+' 的一条记录，图上割线不变。');
    if(focused){
      const targets=[...els.evidence.querySelectorAll('[data-secant-evidence-replay]')];
      (targets[Math.min(index,targets.length-1)]??els.h).focus?.({preventScroll:true});
    }
    return;
  }
  const b=e.target?.closest?.('[data-secant-evidence-replay]'),entry=b&&replayLinks.get(b);
  if(!entry||b.disabled||dirty()||drag||pageAway||document.hidden||document.visibilityState==='hidden'||
     !store.getRecords(solution).includes(entry)||b.getAttribute('data-secant-evidence-replay')!==entry.h.exact)return;
  // Replay the already-committed rational, not a displayed rounded number.
  // A valid long terminating fraction may have a decimal representation
  // longer than the original parser allows; its reduced ratio is still
  // a legal exact input.
  const same=(x,y)=>x?.numerator===y?.numerator&&x?.denominator===y?.denominator;
  let text=entry.h.exact,next={...input,h:text},s=C.solve(next);
  if(!s.ok||!same(s.params.h,entry.h)){
    text=entry.h.numerator+'/'+entry.h.denominator;next={...input,h:text};s=C.solve(next);
  }
  if(!s.ok||!same(s.params.h,entry.h)||!same(s.params.a,solution.params.a)||s.params.kind!==solution.params.kind||!same(s.secant.slope,entry.slope))return;
  if(apply(next,{syncH:true})){
    message('已回看这次记录，未新增记录。');
    const sameButton=[...els.evidence.querySelectorAll('[data-secant-evidence-replay]')].find(n=>replayLinks.get(n)===entry);
    sameButton?.focus({preventScroll:true});
  }
});
function releaseDrag(){
  const id=drag?.id;
  drag=null;
  if(id!==undefined&&els.stage.hasPointerCapture?.(id)){try{els.stage.releasePointerCapture(id);}catch{}}
}
function plotAxis(){
  const plot=els.stage.querySelector('[data-plot="equal-unit"]'),rect=plot?.getBoundingClientRect?.();
  return rect&&Number.isFinite(rect.left)&&Number.isFinite(rect.width)&&rect.width>0?
    {left:rect.left,width:rect.width,top:rect.top,height:rect.height,svgLeft:Number(plot.getAttribute('x')),svgTop:Number(plot.getAttribute('y')),
      svgWidth:Number(plot.getAttribute('width')),svgHeight:Number(plot.getAttribute('height'))}:null;
}
// A captured pointer may outlive the graph it started on. Keep B's
// horizontal conversion strict and ignore subpixel vertical scroll jitter.
function plotMoved(held){
  const now=plotAxis(),was=held.axis,tol=held.key==='a'?.02:1;
  return !now||Math.abs(now.left-was.left)>.02||Math.abs(now.width-was.width)>.02||
    Math.abs(now.top-was.top)>tol||Math.abs(now.height-was.height)>.02;
}
function gripAt(e,axis){
  const target=e.target,actual=target?.closest?.('[data-a-grip]')||target?.closest?.('[data-b-grip]')||target?.closest?.('[data-point]');
  if(!actual||(typeof els.stage.contains==='function'&&!els.stage.contains(actual)))return null;
  // Keep the existing explicit B-only x-axis event path. New A and
  // letter handles need a real two-dimensional hit registration.
  if(!Number.isFinite(e.clientY))return target.closest('[data-b-grip]')&&target.closest('[data-b-grip]').getAttribute('data-grip-kind')!=='label'?'b':null;
  if(![axis.top,axis.height,axis.svgLeft,axis.svgTop,axis.svgWidth,axis.svgHeight].every(Number.isFinite)||
      !(axis.height>0&&axis.svgWidth>0&&axis.svgHeight>0))return null;
  const all=Array.from(els.stage.querySelectorAll('[data-a-grip]')).concat(Array.from(els.stage.querySelectorAll('[data-b-grip]')));
  const hits=all.map(node=>{
    const x=axis.left+(Number(node.getAttribute('cx'))-axis.svgLeft)*axis.width/axis.svgWidth,
      y=axis.top+(Number(node.getAttribute('cy'))-axis.svgTop)*axis.height/axis.svgHeight;
    return {key:node.hasAttribute('data-a-grip')?'a':'b',kind:node.getAttribute('data-grip-kind'),distance:Math.hypot(x-e.clientX,y-e.clientY)};
  }).filter(v=>Number.isFinite(v.distance)&&v.distance<=22.5);
  // At exact coincidence B keeps its historical priority. Both separately
  // placed letters remain individually pickable, regardless of drawing order.
  hits.sort((a,b)=>a.distance-b.distance||(a.kind===b.kind?(a.key==='b'?-1:1):a.kind==='label'?-1:1));
  return hits[0]?.key??null;
}
els.stage.addEventListener('pointerdown',e=>{
  if(drag){if(drag.id!==e.pointerId)releaseDrag();return;}
  if(pageAway||document.hidden||document.visibilityState==='hidden'||dirty()||e.button!==0||!e.isPrimary||
    (e.pointerType==='mouse'||e.pointerType==='pen')&&Number.isInteger(e.buttons)&&e.buttons!==1)return;
  const axis=plotAxis(),key=axis&&gripAt(e,axis);
  if(!key||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||
    !['mouse','touch','pen'].includes(e.pointerType)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
  try{
    els.stage.setPointerCapture(e.pointerId);
    if(key==='a'?els.stage.hasPointerCapture?.(e.pointerId)!==true:els.stage.hasPointerCapture?.(e.pointerId)===false)return;
  }catch{return;}
  drag={key,id:e.pointerId,pointerType:e.pointerType,stamp:e.timeStamp,clientX:e.clientX,axis,h:solution.params.h.value,
    exactH:input.h,a:solution.params.a.value,x:input.a,kind:input.kind,engaged:false};
  e.preventDefault();
});
// On SVG children a browser pan can cancel the gesture after the first
// move. Reserve only the single touch already captured on a real grip.
els.stage.addEventListener('touchstart',e=>{
  if(drag?.pointerType==='touch'&&e.touches?.length===1&&e.cancelable&&els.stage.hasPointerCapture?.(drag.id))e.preventDefault();
},{passive:false});
function dragIdentity(h,e){
  return e.pointerId===h.id&&e.pointerType===h.pointerType&&e.isPrimary===true&&
    Number.isFinite(e.timeStamp)&&e.timeStamp>=h.stamp&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
}
function dragButtons(h,e,ending){
  return !['mouse','pen'].includes(h.pointerType)||(ending?
    e.button===0&&e.buttons===0:e.buttons===1&&(e.button===-1||e.button===0));
}
// Coalesced history belongs to the same still-held primary gesture or
// the whole sample is denied. Keep the last already applied coordinate.
function dragStream(h,e,ending){
  if(!dragIdentity(h,e)||!dragButtons(h,e,ending))return false;
  if(typeof e.getCoalescedEvents!=='function')return true;
  try{
    const samples=e.getCoalescedEvents();if(!Array.isArray(samples))return false;
    let last=h.stamp;
    for(const sample of samples){
      const terminal=ending&&sample.timeStamp===e.timeStamp&&sample.button===0&&sample.buttons===0;
      if(!dragIdentity(h,sample)||sample.timeStamp<last||sample.timeStamp>e.timeStamp||!dragButtons(h,sample,terminal))return false;
      last=sample.timeStamp;
    }
    return true;
  }catch(_){return false;}
}
function sampleDrag(e,ending=false){
  if(!drag||e.pointerId!==drag.id||staleBase(drag,e))return;
  // A hidden document can deliver a queued pointer sample before its
  // visibilitychange callback. Keep the last applied classroom value.
  if(document.hidden||document.visibilityState==='hidden'||pageAway){releaseDrag();return;}
  // A chorded secondary button can keep a pointer active after the primary
  // grab has ended. Only the same captured primary drag may move the point.
  if(els.stage.hasPointerCapture?.(drag.id)!==true||!dragStream(drag,e,ending)){releaseDrag();return;}
  drag.stamp=e.timeStamp;
  const dx=e.clientX-drag.clientX;
  const slop=drag.key==='a'&&drag.pointerType==='touch'?8:4;
  if(!drag.engaged&&Math.abs(dx)<slop)return;
  // The same drawing host can move or rescale while the pointer is still
  // captured. Do not turn a new screen registration into a mathematical step.
  if(plotMoved(drag)){releaseDrag();return;}
  drag.engaged=true;
  const delta=dx/(drag.axis.width/6);
  if(drag.key==='a'){
    // The base point moves along the original function; h remains exact,
    // including fractions or h=0. A return to the original grid tick
    // restores the starting exact rational, rather than rounding it.
    const tick=v=>Math.max(-1500,Math.min(1500,Math.round(v*1000)));
    const next=tick(drag.a+delta),draft=next===tick(drag.a)?drag.x:String(next/1000);
    if(draft!==input.a)apply({a:draft,kind:drag.kind,h:drag.exactH},{syncA:true,fromDrag:true});
  }else{
    const legal=Math.max(-1,Math.min(1,drag.h+delta));
    // Returning to the exact starting screen coordinate is a return to
    // the same mathematical point, including a non-millistep rational.
    // Every distinct new coordinate retains the original millistep rule.
    const draft=dx===0?drag.exactH:String(Math.round(legal*1000)/1000);
    if(draft!==input.h)apply({a:drag.x,kind:drag.kind,h:draft},{syncH:true,fromDrag:true});
  }
}
const staleBase=(h,e)=>h?.id===e.pointerId&&(
  (h.pointerType&&e.pointerType&&h.pointerType!==e.pointerType)||
  (Number.isFinite(h.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<h.stamp));
els.stage.addEventListener('pointermove',sampleDrag);
els.stage.addEventListener('pointerup',e=>{
  const owner=drag;
  if(!owner||e.pointerId!==owner.id||staleBase(owner,e))return;
  // The release can be farther than the last motion event. Sample the
  // same registered plot once for a real established, still captured drag.
  // A lone release does not start a drag or round an exact input.
  if(owner.engaged&&document.visibilityState!=='hidden'&&els.stage.hasPointerCapture?.(owner.id))sampleDrag(e,true);
  if(drag===owner)releaseDrag();
});
const stopDrag=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(e.type==='lostpointercapture'){
    if(!els.stage.hasPointerCapture?.(drag.id))releaseDrag();
  }else if(!staleBase(drag,e))releaseDrag();
};
for(const event of ['pointercancel','lostpointercapture'])els.stage.addEventListener(event,stopDrag);
// The diagram retains its last applied observation, but a pointer from the
// old document/view must never apply a finite step when it returns.
window.addEventListener('pagehide',()=>{pageAway=true;releaseDrag();});
window.addEventListener('pageshow',()=>{pageAway=false;});
window.addEventListener('pointerdown',e=>{if(drag&&drag.id!==e.pointerId)releaseDrag();},true);
window.addEventListener('pointercancel',e=>{if(drag)stopDrag(e);},true);
// Do not let a scroll away and back revive an old grab.
window.addEventListener('scroll',()=>{if(drag&&plotMoved(drag))releaseDrag();},true);
window.addEventListener('blur',releaseDrag);
window.addEventListener('keydown',e=>{
  // Escape cancels the held grip, not the applied coordinate or records.
  // A queued sample from that old physical press cannot change a or h.
  if(!drag||e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
  releaseDrag();e.preventDefault();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden||document.visibilityState==='hidden')releaseDrag();});
const lab=$('lab'), full=$('full'), exit=$('exit');
let wasFullscreen=false;
function fs(){
  const active=document.fullscreenElement===lab;
  if(active===wasFullscreen)return;
  wasFullscreen=active;releaseDrag();
  exit.hidden=!active;
  if(active)exit.focus();else full.focus();
}
document.addEventListener('fullscreenchange',fs);
full.addEventListener('click',async()=>{try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='此窗口不能进入全屏，可用浏览器全屏投屏。';}});
exit.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
apply({...init},{syncA:true,syncH:true});
})();
