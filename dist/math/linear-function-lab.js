(() => {
'use strict';
const $=id=>document.getElementById('lf-'+id),C=globalThis.LinearFunctionCore,
 D=globalThis.LinearFunctionDiagram,E=globalThis.LinearFunctionEvidence;
const modes=['coefficients','points'],fieldIds={coefficients:['k','b','x'],points:['x1','y1','x2','y2']};
const coefficientGraphNote='竖拖 b 平移直线，点坐标纸读 x；也可精确输入。横、纵每格一样长。';
const defaults={coefficients:{k:'2',b:'1',x:'2'},points:{x1:'-2',y1:'5',x2:'2',y2:'-3',x:'2'}};
const radios=[...document.querySelectorAll('input[name="lf-guess"]')],paper=$('diagram');
const selected={coefficients:{...defaults.coefficients},points:{...defaults.points}};
const keys=()=>fieldIds[mode];
const raw=()=>Object.fromEntries(keys().map(k=>[k,$(k).value]));
const isChanged=()=>keys().some(k=>$(k).value!==selected[mode][k]);
const shape=(m,z)=>m==='coefficients'?{mode:m,k:z.k,b:z.b,x:z.x}:{mode:m,p1:{x:z.x1,y:z.y1},p2:{x:z.x2,y:z.y2}};
const write=(id,t)=>{const n=$(id);if(n.textContent!==t)n.textContent=t;};
const set=(id,k,v)=>$(id).setAttribute(k,String(v));
let mode='coefficients',current=C.solve(C.defaults),reference=null,dirty=false,guess='',checked=false,frame=0,inFull=false,feedback='',graphPress=null;
let pointDrag=null,lastDrawn=null,pageAway=false;
const visiblePage=()=>!pageAway&&!document.hidden&&document.visibilityState!=='hidden'&&document.visibilityState!=='prerender';
function retirePointDrag(){
 const held=pointDrag;pointDrag=null;
 try{if(held&&paper.hasPointerCapture?.(held.id))paper.releasePointerCapture(held.id);}catch(_){}
}
const samePose=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=1e-7);
const reveal=()=>mode==='points'&&checked&&!dirty&&!!guess;
const expected=()=>current.kind==='linear'?Number(current.k.value)>0?'increasing':'decreasing':current.kind;
function fill(){for(const k of keys())$(k).value=selected[mode][k];}
const sameComparison=()=>mode==='coefficients'&&reference!==null&&['k','b'].every(k=>$(k).value===selected.coefficients[k]);
function clearGuess(keepMethod=false){guess='';checked=false;if(!keepMethod)$('method').checked=false;feedback='';}
function options(){
 const r=mode==='coefficients'?reference:null;
 const refProbe=r?C.evaluate(r,selected[mode].x):null;
 const a=current.probe;
 return {mode,current,reference:r,points:current.points,probe:mode==='coefficients'&&a?{...a,referenceY:refProbe?.ok?refProbe.y:null}:null,
    solution:current,revealed:reveal(),checked:reveal(),prediction:guess,showMethod:$('method').checked&&!dirty,
    showProbe:mode==='coefficients',interactiveIntercept:mode==='coefficients'&&!dirty,interactivePoints:mode==='points'&&!dirty,comparison:r?C.compare(current,r,selected[mode].x):null,
    probeVisibility:{current:a?.inViewport===true,reference:refProbe?.inViewport===true}};
}
function draw(){
 frame=0;
 const h=$('diagram'),s=options();
 const drawn=D?.render?.(h,{...s,compact:h.clientWidth<440});lastDrawn=drawn&&visiblePage()?current:null;
 if(mode==='coefficients')write('graph-note',drawn?.linesUnresolved?
   '图上两线难分，精确系数不同。点坐标纸移动探针，或输入 x。':coefficientGraphNote);
}
const queue=()=>{if(!frame)frame=requestAnimationFrame(draw);};
function refresh(keepPointDrag=false){
 graphPress=null;if(keepPointDrag!==true)retirePointDrag();
 for(const m of modes)set(m,'aria-pressed',m===mode);
 $('coeff-fields').hidden=mode!=='coefficients';$('pin-actions').hidden=mode!=='coefficients';
 $('points-fields').hidden=mode!=='points';$('guess-area').hidden=mode!=='points';$('probe-field').hidden=mode!=='coefficients';
 $('pin').disabled=dirty;$('unpin').disabled=reference===null;$('apply').disabled=!dirty;$('check').disabled=dirty||!guess;
 $('method-toggle').hidden=!reveal()&&!(mode==='coefficients'&&!!reference&&!dirty);
 for(const e of radios){e.checked=e.value===guess;e.disabled=dirty;}
 write('title',mode==='coefficients'?'先固定一个量':'让两点决定直线');
 write('graph-note',mode==='coefficients'?coefficientGraphNote:dirty?'先应用精确输入，再拖动图中的点。':reveal()?'拖动 A、B 点或字母再试一次；精确值可在右侧输入。':'拖动 A、B 点或字母。先判断，再点核对。');
 write('note',dirty?'改动还未进图。先应用。':feedback|| (mode==='coefficients'?reference?'两条线用同一个 x 读数。试着只改 k 或只改 b。':'先留当前线，再只改 k 或只改 b。':guess?'已选判断，点核对看看。':'先判断这两个点会确定哪一种线。'));
 if(E?.render){
  if(dirty&&mode==='points')E.render($('evidence'),{...options(),checked:false});
  else E.render($('evidence'),options());
 }
 queue();
}
const activityDrafts={coefficients:null,points:null};
function switchTo(m){
 if(mode===m)return;
 // Each activity retains only its actual unapplied inputs. Its drawn line
 // and comparison still come from that activity's committed parameters.
 activityDrafts[mode]=dirty&&isChanged()?raw():null;
 mode=m;dirty=false;clearGuess();fill();
 const pending=activityDrafts[mode];activityDrafts[mode]=null;
 if(pending){for(const k of keys())$(k).value=pending[k];dirty=isChanged();}
 current=C.solve(shape(mode,selected[mode]));write('input-note',dirty?'待应用。图仍显示上一次有效输入。':'');refresh();
}
for(const m of modes)$(m).addEventListener('click',()=>switchTo(m));
for(const k of ['k','b','x1','y1','x2','y2','x'])$(k).addEventListener('input',()=>{
 if(!keys().includes(k))return;
 dirty=isChanged();clearGuess(k==='x'&&sameComparison());write('input-note',dirty?'待应用。图仍显示上一次有效输入。':'');refresh();
});
$('form').addEventListener('submit',e=>{
 e.preventDefault();
 if(!dirty)return;
 const input=raw(),sol=C.solve(shape(mode,input));
 if(!sol.ok){
  write('input-note',sol.message??'这组数据没有应用。');
  const target={p1x:'x1',p1y:'y1',p2x:'x2',p2y:'y2','p1.x':'x1','p1.y':'y1','p2.x':'x2','p2.y':'y2'}[sol.field]??sol.field;
  if(keys().includes(target))$(target).focus();return;
 }
 const keepMethod=sameComparison();
 selected[mode]=input;current=sol;dirty=false;clearGuess(keepMethod);write('input-note','');refresh();
});
$('reset').addEventListener('click',()=>{
 selected[mode]={...defaults[mode]};fill();current=C.solve(shape(mode,selected[mode]));
 dirty=false;clearGuess();write('input-note','这组数据已复位。');refresh();
});
$('pin').addEventListener('click',()=>{
 if(mode!=='coefficients'||dirty)return;
 reference=current;feedback='已留参考线。只改一个量，再在同一处读数。';refresh();
});
$('unpin').addEventListener('click',()=>{reference=null;$('method').checked=false;feedback='参考线已移除。';refresh();});
for(const e of radios)e.addEventListener('change',()=>{
 if(e.checked&&!dirty){guess=e.value;checked=false;feedback='';$('method').checked=false;refresh();}
});
$('check').addEventListener('click',()=>{
 if(dirty||!guess)return;
 checked=true;
 feedback=guess===expected()?'你的判断与核对一致。':'两点给出的结果与你的判断不同。';
 refresh();
});
$('method').addEventListener('change',refresh);
function paperPoint(e,allowOutside=false){
 const root=paper.querySelector('svg'),box=root?.querySelector('[data-plot]');
 if(!box||typeof root.createSVGPoint!=='function')return null;
 try{
  const p=root.createSVGPoint(),m=root.getScreenCTM();p.x=e.clientX;p.y=e.clientY;
  const xy=p.matrixTransform(m.inverse()),rx=Number(box.getAttribute('x')),ry=Number(box.getAttribute('y')),
   w=Number(box.getAttribute('width')),h=Number(box.getAttribute('height')),unit=Number(box.getAttribute('data-unit'));
  // Inverting a screen CTM can put an exact plot edge a few ulps
  // outside its SVG bounds. This tolerance is far below one CSS pixel.
  const edgeEps=1e-7;
  if(![xy.x,xy.y,rx,ry,w,h,unit,m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite)||unit<=0||
   (!allowOutside&&(xy.x<rx-edgeEps||xy.x>rx+w+edgeEps||xy.y<ry-edgeEps||xy.y>ry+h+edgeEps)))return null;
  return{x:Math.max(-6,Math.min(6,Math.round(((xy.x-rx)/unit-6)*4)/4)),
   realX:(xy.x-rx)/unit-6,realY:6-(xy.y-ry)/unit,pose:[m.a,m.b,m.c,m.d,m.e,m.f,rx,ry,w,h,unit]};
 }catch{return null;}
}
function moved(e,press){return Math.hypot(e.clientX-press.x,e.clientY-press.y)>press.slop;}
function pointHandle(e,p){
 if(!paper.contains(e.target)||!(e.target?.closest?.('[data-point-grip]')||e.target?.closest?.('[data-point]')))return null;
 const byScreen=(x,y)=>[p.pose[0]*x+p.pose[2]*y+p.pose[4],p.pose[1]*x+p.pose[3]*y+p.pose[5]];
 // Overlapping transparent hit areas must not steal the nearer actual
 // handle. Exact coincidence is separable by the distinct A/B letters.
 const candidates=[...paper.querySelectorAll('[data-point-grip]')].map(h=>{
  const [x,y]=byScreen(Number(h.getAttribute('cx')),Number(h.getAttribute('cy')));
  const side=h.getAttribute('data-point-grip'),kind=h.getAttribute('data-grip-kind');
  return {side,kind,d:Math.hypot(e.clientX-x,e.clientY-y)};
 }).filter(h=>['a','b'].includes(h.side)&&Number.isFinite(h.d)&&h.d<=22.5);
 candidates.sort((a,b)=>a.d-b.d||(a.kind===b.kind?(a.side==='b'?-1:1):a.kind==='label'?-1:1));
 return candidates[0]?.side??null;
}
paper.addEventListener('pointerdown',e=>{
 graphPress=null;
 if(pointDrag){if(e.pointerId!==pointDrag.id)retirePointDrag();return;}
 if(dirty||e.button!==0||e.isPrimary===false)return;
 if(mode==='points'){
  if(!visiblePage()||lastDrawn!==current||![e.pointerId,e.timeStamp,e.clientX,e.clientY].every(Number.isFinite)||
   e.isPrimary!==true||!['mouse','pen','touch'].includes(e.pointerType)||
   ((e.pointerType==='mouse'||e.pointerType==='pen')&&e.buttons!==1))return;
  const p=paperPoint(e,true),side=p&&pointHandle(e,p);
  if(!side)return;
  try{paper.setPointerCapture(e.pointerId);if(paper.hasPointerCapture?.(e.pointerId)!==true)return;}catch(_){return;}
  const index=side==='a'?0:1,kx=index?'x2':'x1',ky=index?'y2':'y1',z=selected.points;
  pointDrag={id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,kx,ky,point:current.points[index],
   inputX:z[kx],inputY:z[ky],x:e.clientX,y:e.clientY,origin:p,slop:e.pointerType==='touch'?8:4,engaged:false};
  e.preventDefault();return;
 }
 if(mode!=='coefficients')return;
 const grip=paper.contains(e.target)&&e.target?.closest?.('[data-intercept-grip]');
 if(grip){
  if(!visiblePage()||lastDrawn!==current||![e.pointerId,e.timeStamp,e.clientX,e.clientY].every(Number.isFinite)||e.isPrimary!==true||
   !['mouse','pen','touch'].includes(e.pointerType)||((e.pointerType==='mouse'||e.pointerType==='pen')&&e.buttons!==1))return;
  const p=paperPoint(e,true),group=grip.closest?.('[data-intercept-point]');
  if(!p||!group||Number(group.getAttribute('data-world-y'))!==current.b.value||Number(group.getAttribute('data-world-x'))!==0)return;
  // The actual authored circle/label must contain the registered sample.
  // An old or synthetic event merely naming the handle is insufficient.
  const px=p.pose[6]+(p.realX+6)*p.pose[10],py=p.pose[7]+(6-p.realY)*p.pose[10],kind=grip.getAttribute('data-intercept-grip'),n=(o,k)=>Number(o?.getAttribute(k));
  if(kind==='center'){
   if(Math.hypot(px-n(grip,'cx'),py-n(grip,'cy'))>n(grip,'r')+1.01)return;
  }else if(kind==='label'){
   const face=grip.querySelector('rect');if(!face||px<n(face,'x')-.7||px>n(face,'x')+n(face,'width')+.7||py<n(face,'y')-.7||py>n(face,'y')+n(face,'height')+.7)return;
  }else return;
  try{paper.setPointerCapture(e.pointerId);if(paper.hasPointerCapture?.(e.pointerId)!==true)return;}catch(_){return;}
  const z=selected.coefficients;
  pointDrag={intercept:true,gripKind:kind,id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,started:e.timeStamp,origin:p,
   x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?8:4,engaged:false,
   original:current.b.value,inputB:z.b,k:z.k,probeX:z.x,reference,current};
  e.preventDefault();return;
 }
 const point=paperPoint(e);
 if(point)graphPress={id:e.pointerId,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?8:5,pose:point.pose};
});
const staleDrag=(h,e)=>h?.id===e.pointerId&&(
 (h.kind&&e.pointerType&&h.kind!==e.pointerType)||
 (Number.isFinite(h.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<h.stamp));
function dragPoint(e,ending=false){
 const h=pointDrag;if(!h||h.id!==e.pointerId||staleDrag(h,e))return;
 // A queued event from an abandoned contact cannot change either point.
 const mouse=h.kind==='mouse'||h.kind==='pen';
 const wrong=mouse&&(ending?
   (Number.isFinite(e.button)&&e.button!==0)||(Number.isFinite(e.buttons)&&e.buttons!==0):
   Number.isFinite(e.buttons)&&e.buttons!==1);
 if(!visiblePage()||mode!==(h.intercept?'coefficients':'points')||dirty||e.isPrimary===false||wrong||paper.hasPointerCapture?.(h.id)!==true){retirePointDrag();return;}
 if(h.intercept){
  const z=selected.coefficients;
  // No authority after an external edit or a missing draw. Our own
  // queued frame may still be pending while a single valid drag moves.
  if(h.current!==current||h.reference!==reference||z.k!==h.k||z.x!==h.probeX||!lastDrawn){retirePointDrag();return;}
  if(e.isPrimary!==true||e.pointerType!==h.kind||
     ![e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)||
     (mouse&&(ending?e.button!==0||e.buttons!==0:e.buttons!==1))){retirePointDrag();return;}
  let samples=[];try{samples=e.getCoalescedEvents?.()??[];}catch(_){retirePointDrag();return;}
  if(!Array.isArray(samples)){retirePointDrag();return;}
  // Keep valid repeated history from this original drag, but never let a
  // delayed outer packet undo a newer applied b or reacquire another press.
  let tail=h.started;
  for(const sample of samples){
   if(!sample||sample.pointerId!==h.id||sample.pointerType!==h.kind||sample.isPrimary!==true||
      ![sample.clientX,sample.clientY,sample.timeStamp].every(Number.isFinite)||
      (mouse&&sample.buttons!==1)||sample.timeStamp<tail||sample.timeStamp>e.timeStamp){
    retirePointDrag();return;
   }
   tail=sample.timeStamp;
  }
  const p=paperPoint(e,true);if(!p||!samePose(h.origin.pose,p.pose)){retirePointDrag();return;}
  h.stamp=e.timeStamp;
  if(!h.engaged&&Math.abs(e.clientY-h.y)<h.slop)return;
  h.engaged=true;
  const tick=v=>Math.max(-24,Math.min(24,Math.round(v*4))),next=tick(h.original+p.realY-h.origin.realY);
  const b=next===tick(h.original)?h.inputB:String(next/4);
  if(z.b===b)return;
  const input={...z,b},solution=C.solve(shape('coefficients',input));if(!solution.ok)return;
  selected.coefficients=input;current=solution;h.current=solution;fill();clearGuess();write('input-note','');refresh(true);return;
 }
 // The same primary contact owns every sample in a two-point drag.
 // A later button chord must not turn an invalid historical segment into
 // a new A/B observation. Valid repeated older samples cannot roll back
 // the last applied point; a genuinely newer same-contact packet can.
 if(e.isPrimary!==true||e.pointerType!==h.kind||
    ![e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)||
    (mouse&&(ending?e.button!==0||e.buttons!==0:e.buttons!==1))){retirePointDrag();return;}
 let samples=[];try{samples=e.getCoalescedEvents?.()??[];}catch(_){retirePointDrag();return;}
 if(!Array.isArray(samples)){retirePointDrag();return;}
 let tail=-Infinity;
 for(const sample of samples){
  if(!sample||sample.pointerId!==h.id||sample.pointerType!==h.kind||sample.isPrimary!==true||
     ![sample.clientX,sample.clientY,sample.timeStamp].every(Number.isFinite)||
     (mouse&&sample.buttons!==1)||sample.timeStamp<tail||sample.timeStamp>e.timeStamp){
   retirePointDrag();return;
  }
  tail=sample.timeStamp;
 }
 const p=paperPoint(e,true);
 if(!p||!samePose(h.origin.pose,p.pose)){retirePointDrag();return;}
 // staleDrag compares this lease to the last usable main packet; the
 // ordered prefix above may include already-applied historical samples.
 h.stamp=e.timeStamp;
 if(!h.engaged&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<h.slop)return;
 h.engaged=true;
 // Move relative to the held point (no jump from a nearby letter), snap
 // only genuinely changed grid axes, preserve the original exact decimal
 // on an untouched axis or when returning to its starting grid tick.
 const axis=(original,input,delta)=>{
  const tick=v=>Math.max(-24,Math.min(24,Math.round(v*4)));
  const next=tick(original+delta);
  return next===tick(original)?input:String(next/4);
 };
 const x=axis(h.point.x.value,h.inputX,p.realX-h.origin.realX),y=axis(h.point.y.value,h.inputY,p.realY-h.origin.realY),z=selected.points;
 if(z[h.kx]===x&&z[h.ky]===y)return;
 const input={...z,[h.kx]:x,[h.ky]:y},solution=C.solve(shape('points',input));
 if(!solution.ok)return;
 selected.points=input;current=solution;fill();clearGuess();write('input-note','');refresh(true);
}
paper.addEventListener('pointermove',e=>dragPoint(e));
paper.addEventListener('pointerup',e=>{
 const h=pointDrag;if(!h||h.id!==e.pointerId||staleDrag(h,e))return;
 if(h.engaged||(h.intercept&&Math.abs(e.clientY-h.y)>=h.slop))dragPoint(e,true);
 // A stationary click on the true crossing remains the original x probe
 // observation, not a b edit. The distinct label is an edit grip only.
 const tap=h.intercept&&!h.engaged&&h.gripKind==='center'&&pointDrag===h&&visiblePage()&&lastDrawn===current&&h.current===current&&h.reference===reference&&!dirty&&mode==='coefficients'&&e.isPrimary===true&&e.pointerType===h.kind&&e.button===0&&e.buttons===0&&paper.hasPointerCapture?.(h.id)===true&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<=h.slop;
 const at=tap?paperPoint(e,true):null;
 if(pointDrag===h)retirePointDrag();
 if(at&&samePose(h.origin.pose,at.pose))graphPress={id:h.id,x:h.x,y:h.y,slop:h.slop,pose:h.origin.pose};
});
const endPointDrag=e=>{if(pointDrag?.id===e.pointerId&&!staleDrag(pointDrag,e))retirePointDrag();};
for(const type of ['pointercancel','lostpointercapture'])paper.addEventListener(type,endPointDrag);
window.addEventListener('pointercancel',endPointDrag,true);
window.addEventListener('pointerdown',e=>{if(pointDrag&&e.pointerId!==pointDrag.id)retirePointDrag();},true);
window.addEventListener('keydown',e=>{
 if(pointDrag&&e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing){retirePointDrag();e.preventDefault();}
},true);
window.addEventListener('pagehide',()=>{pageAway=true;retirePointDrag();graphPress=null;lastDrawn=null;});
window.addEventListener('pageshow',()=>{if(pageAway){pageAway=false;retirePointDrag();lastDrawn=null;queue();}});
document.addEventListener('visibilitychange',()=>{if(!visiblePage()){retirePointDrag();graphPress=null;lastDrawn=null;}else queue();});
window.addEventListener('pointermove',e=>{
 if(graphPress&&graphPress.id===e.pointerId&&moved(e,graphPress))graphPress=null;
},true);
window.addEventListener('pointercancel',e=>{if(graphPress?.id===e.pointerId)graphPress=null;},true);
window.addEventListener('blur',()=>{graphPress=null;retirePointDrag();});
paper.addEventListener('click',e=>{
 const press=graphPress;graphPress=null;
 if(!press||mode!=='coefficients'||dirty||e.detail===0||moved(e,press))return;
 // A click tail is not a tap after a drag or a change of the actual plot registration.
 const point=paperPoint(e);
 if(!point||point.pose.some((v,i)=>Math.abs(v-press.pose[i])>1e-7))return;
 const x=String(point.x),data={...selected.coefficients,x},sol=C.solve(shape('coefficients',data));
 if(!sol.ok)return;
 selected.coefficients=data;current=sol;fill();feedback='探针移到 x = '+x+'。也可输入更精确的 x。';refresh();
});
$('full').addEventListener('click',async()=>{write('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{write('full-note','当前浏览器不允许全屏，可以直接投屏或放大页面。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{graphPress=null;retirePointDrag();lastDrawn=null;const now=document.fullscreenElement===$('lab');$('exit-full').hidden=!now;if(now){inFull=true;$('exit-full').focus();}else if(inFull){inFull=false;$('full').focus();}queue();});
const resized=()=>{
 const h=pointDrag;if(h?.intercept){const p=paperPoint({clientX:h.x,clientY:h.y},true);if(!p||!samePose(h.origin.pose,p.pose))retirePointDrag();}
 queue();
};
if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe($('diagram'));else window.addEventListener('resize',resized);
fill();refresh();
})();
