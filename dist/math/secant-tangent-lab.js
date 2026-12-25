(function(){
'use strict';
const C=window.SecantCore,S=window.SecantStage,E=window.SecantTangentEvidence;
const $=id=>document.getElementById('st-'+id);
const els={a:$('a'),h:$('h'),r:$('h-range'),zeroTick:$('zero-tick'),record:$('record'),recordStatus:$('record-status'),stage:$('stage'),geometry:$('geometry'),evidence:$('evidence'),toggle:$('toggle'),theory:$('theory'),clear:$('clear'),err:$('error')};
if(!C||!S||!E){els.err.hidden=false;els.err.textContent='教具组件没有加载完整，刷新后再试。';return;}
const stage=S.mount(els.stage), store=E.create(), init={kind:'square',a:'1',h:'0.5'};
let input={...init}, solution=C.solve(input), revealed=false, drag=null;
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
  stage.render({solution,theory,showTheory:revealed&&theory.ok});
  $('p-a').textContent=point(solution.points.a);
  $('p-b').textContent=point(solution.points.b);
  $('slope').textContent=solution.secant.exists?show(solution.secant.slope):'两点重合，没有割线';
  els.geometry.textContent='拖动 B 或用滑条移动；横纵轴每一单位一样长。';
  E.render(els.evidence,{solution,records,revealed:false,showMethod:false});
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
function releaseDrag(){
  const id=drag?.id;
  drag=null;
  if(id!==undefined&&els.stage.hasPointerCapture?.(id)){try{els.stage.releasePointerCapture(id);}catch{}}
}
function plotAxis(){
  const rect=els.stage.querySelector('[data-plot="equal-unit"]')?.getBoundingClientRect?.();
  return rect&&Number.isFinite(rect.left)&&Number.isFinite(rect.width)&&rect.width>0?
    {left:rect.left,width:rect.width}:null;
}
els.stage.addEventListener('pointerdown',e=>{
  if(drag||document.hidden||document.visibilityState==='hidden'||dirty()||e.button!==0||!e.isPrimary||!e.target.closest('[data-b-grip]')||
    (e.pointerType==='mouse'||e.pointerType==='pen')&&Number.isInteger(e.buttons)&&!(e.buttons&1))return;
  const axis=plotAxis();
  if(!axis)return;
  try{els.stage.setPointerCapture(e.pointerId);if(els.stage.hasPointerCapture?.(e.pointerId)===false)return;}catch{return;}
  drag={id:e.pointerId,pointerType:e.pointerType,clientX:e.clientX,axis,h:solution.params.h.value,x:input.a,kind:input.kind,engaged:false};
  e.preventDefault();
});
function sampleDrag(e,ending=false){
  if(e.pointerId!==drag?.id)return;
  // A hidden document can deliver a queued pointer sample before its
  // visibilitychange callback. Keep the last applied classroom value.
  if(document.hidden||document.visibilityState==='hidden'){releaseDrag();return;}
  // A chorded secondary button can keep a pointer active after the primary
  // grab has ended. Only the same captured primary drag may move the point.
  const mouse=drag.pointerType==='mouse'||drag.pointerType==='pen';
  const wrongButton=mouse&&(ending?
    (Number.isInteger(e.button)&&e.button!==0)||(Number.isInteger(e.buttons)&&e.buttons!==0):
    Number.isInteger(e.buttons)&&!(e.buttons&1));
  if(els.stage.hasPointerCapture?.(drag.id)===false||e.isPrimary===false||
    e.pointerType&&drag.pointerType&&e.pointerType!==drag.pointerType||wrongButton){releaseDrag();return;}
  if(!Number.isFinite(e.clientX))return;
  const dx=e.clientX-drag.clientX;
  if(!drag.engaged&&Math.abs(dx)<4)return;
  // The same drawing host can move or rescale while the pointer is still
  // captured. Do not turn a new screen registration into a mathematical step.
  const axis=plotAxis();
  if(!axis||Math.abs(axis.left-drag.axis.left)>.02||Math.abs(axis.width-drag.axis.width)>.02){releaseDrag();return;}
  drag.engaged=true;
  const legal=Math.max(-1,Math.min(1,drag.h+dx/(drag.axis.width/6)));
  const draft=String(Math.round(legal*1000)/1000);
  if(draft!==input.h)apply({a:drag.x,kind:drag.kind,h:draft},{syncH:true,fromDrag:true});
}
els.stage.addEventListener('pointermove',sampleDrag);
els.stage.addEventListener('pointerup',e=>{
  const owner=drag;
  if(!owner||e.pointerId!==owner.id)return;
  // The release can be farther than the last motion event. Sample the
  // same registered plot once for a real established, still captured drag.
  // A lone release does not start a drag or round an exact input.
  if(owner.engaged&&document.visibilityState!=='hidden'&&els.stage.hasPointerCapture?.(owner.id))sampleDrag(e,true);
  if(drag===owner)releaseDrag();
});
const stopDrag=e=>{if(e.pointerId===drag?.id)drag=null;};
for(const event of ['pointercancel','lostpointercapture'])els.stage.addEventListener(event,stopDrag);
// The diagram retains its last applied observation, but a pointer from the
// old document/view must never apply a finite step when it returns.
window.addEventListener('pagehide',releaseDrag);
window.addEventListener('blur',releaseDrag);
window.addEventListener('keydown',e=>{
  // Escape cancels only the still-held B grip, not the applied coordinate
  // or its records. A queued sample from that physical press cannot change h.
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
