(()=>{
'use strict';
const $=id=>document.getElementById('accel-'+id);
const C=globalThis.AccelerationCore,O=globalThis.BuoyancyOrbit,E=globalThis.AccelerationEvidence;
if(!C||!O)return;
const keys=['mass','force','x0','v0','duration'],field=$('viewport'),canvas=$('canvas'),flat=$('flat'),aim=$('aim-cart');
const home=()=>({azimuth:341,elevation:32}), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const normal=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6,useGrouping:false});
const nice=(n)=>n!==0&&Number(normal.format(n))===0?(n<0?'−':'')+'<0.000001':normal.format(n);
const report=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t;};
const defaults=()=>Object.fromEntries(keys.map(k=>[k,String(C.defaults[k])]));
let raw=defaults(),live=C.solve(raw,0),observed=null,other=null,shot=null,dirty=false,frame=0;
let referenceDetail='';
let stage=null,camera=home(),zoom=1,view='orbit',mode='v',graphKey='',sideKey='',anchor=null;
let drawnCurrent=null,drawnReference=null;
const ptr=new Map();
let seating=null,drawnSetup=null;
// Only a cart from the actually presented setup and camera can be picked.
// The pointer's frozen rail axis survives later preview paints during one drag.
const sameSetupFrame=()=>drawnSetup&&drawnSetup.stage===stage&&drawnSetup.q===live&&drawnSetup.view===view&&
 drawnSetup.yaw===camera.azimuth&&drawnSetup.pitch===camera.elevation&&drawnSetup.zoom===zoom&&drawnSetup.anchor===anchor;
const canSeat=()=>!!stage&&!document.hidden&&!shot&&!dirty&&!observed&&live.time===0&&measured(field)&&measured(canvas);
function sameSize(d){
 const r=canvas.getBoundingClientRect(),f=field.getBoundingClientRect();
 return [r.left,r.top,r.width,r.height,f.left,f.top,f.width,f.height].every((v,i)=>Number.isFinite(v)&&Math.abs(v-(i<4?d.axis.rect[i]:d.field[i-4]))<.1);
}
function clearSeat(commit=false,keepInput=false){
 const d=seating;if(!d)return;seating=null;stage?.freeCart?.(commit&&d.moved?d.next:undefined);
 if(d.moved){
   if(commit&&!d.atStart){raw={...raw,x0:String(d.next)};live=C.solve(raw,0);sync();}
   else{live=d.before;if(!keepInput)$('x0').value=raw.x0;}
   panel();schedule();
 }
}
// A real cart placement is a single primary contact transaction. An
// invalid sample ends it without committing any unconfirmed preview.
function badSeatButton(e,final=false,initial=false){
 return e.isPrimary!==true||e.ctrlKey||e.metaKey||e.altKey||
   e.buttons!==(final?0:1)||(final||initial?e.button!==0:e.button!==-1&&e.button!==0);
}
function badSeatOwner(e,d,final,initial=false){
 const [left,top,w,h]=d.axis.rect;
 const sample=(q,ending=false,starting=false)=>!!q&&q.pointerId===d.id&&
   Number.isFinite(d.id)&&['mouse','pen','touch'].includes(d.kind)&&q.pointerType===d.kind&&
   [q.clientX,q.clientY,q.timeStamp].every(Number.isFinite)&&!badSeatButton(q,ending,starting)&&
   q.clientX>=left&&q.clientX<=left+w&&q.clientY>=top&&q.clientY<=top+h;
 // This is a single legitimate contact, even when a browser batches its
 // historical samples. A past departure from the real rail viewport or
 // a foreign/stale sample is not permission to commit the last coordinate.
 if(!sample(e,final,initial)||e.timeStamp<d.stamp)return true;
 let rows;try{rows=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];}catch(_){return true;}
 if(!Array.isArray(rows))return true;
 let stamp=d.stamp;
 for(const q of rows){
   const duplicate=!!q&&q.timeStamp===e.timeStamp&&q.clientX===e.clientX&&q.clientY===e.clientY;
   const ending=final&&duplicate&&q?.button===0&&q?.buttons===0;
   if(initial&&!duplicate||!sample(q,ending,initial)||q.timeStamp<stamp||q.timeStamp>e.timeStamp)return true;
   stamp=q.timeStamp;
 }
 d.stamp=e.timeStamp;return false;
}
function slideSeat(e,final=false){
 const d=seating;if(!d||d.id!==e.pointerId)return false;
 const sx=e.clientX-d.x,sy=e.clientY-d.y;
 const [left,top,w,h]=d.axis.rect;
 if(badSeatOwner(e,d,final)||
    !canSeat()||field.hasPointerCapture?.(d.id)!==true||!sameSize(d)||!Number.isFinite(sx)||!Number.isFinite(sy)||e.clientX<left||e.clientX>left+w||e.clientY<top||e.clientY>top+h){
   clearSeat();releasePointer(e.pointerId);return true;
 }
 if(!d.moved&&Math.hypot(sx,sy)<(e.pointerType==='touch'?5:3))return true;
 const ax=d.axis.dx,ay=d.axis.dy,along=sx*ax+sy*ay,across=sy*ax-sx*ay;
 if(!d.moved&&Math.abs(along)<Math.abs(across)){
   // A perpendicular swipe on the car still orbits from the original press.
   clearSeat();return false;
 }
 // Returning to the original rail coordinate restores the exact accepted
 // position. Only numerical zero, not an extra snap region, is special.
 const displacement=along/(ax*ax+ay*ay),atStart=Math.abs(displacement)<=1e-9;
 const x=atStart?d.before.params.x0:Math.max(.25,Math.min(3.75,Math.round((d.before.params.x0+displacement)*100)/100));
 if(x!==d.next||atStart!==d.atStart){d.next=x;d.atStart=atStart;d.moved=true;live=atStart?d.before:C.solve({...raw,x0:x},0);$('x0').value=atStart?raw.x0:String(x);panel();schedule();}
 if(final)clearSeat(d.moved);
 return true;
}

function releaseCapture(id){
  try{if(field.hasPointerCapture(id))field.releasePointerCapture(id);}catch(_){}
}
function releasePointer(id){
  if(seating?.id===id)clearSeat();
  if(!ptr.delete(id))return;
  releaseCapture(id);
}
function releasePointers(){
  // Clear ownership first: lostpointercapture may arrive during release.
  clearSeat();const ids=[...ptr.keys()];ptr.clear();
  for(const id of ids)releaseCapture(id);
}
try{stage=globalThis.AccelerationStage?.create(canvas)??null;}catch(_){}
const get=()=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
function sync(){for(const k of keys)$(k).value=raw[k];}
const timeEnd=r=>r?.frames?.at(-1)?.time??0;
// Keep the accepted setup with the saved B observation, not with the
// subsequently edited inputs. Both the actual end and the planned window
// can matter when the cart touched the rail before the intended time.
function referenceCondition(record,input){
  const checked=C.validate(input),p=checked.ok&&C.sameSettings(checked.params,record.params)?input:record.params;
  const end=timeEnd(record),sameEnd=C.validate({...p,duration:String(end)});
  return '起点 '+String(p.x0).trim()+' m、初速 '+String(p.v0).trim()+' m/s，'+
    (sameEnd.ok&&C.sameSettings(sameEnd.params,record.params)?'':'设定 '+String(p.duration).trim()+' s，')+
    '有效时长 '+nice(end)+' s。';
}

let lastPair,referencePair,comparison='';
function massComparison(){
  if(!observed||!other||dirty||shot)return '';
  if(observed===lastPair&&other===referencePair)return comparison;
  lastPair=observed;referencePair=other;comparison='';
  const a=observed.params,b=other.params;
  // Same one-second interval must already have been visibly recorded
  // in both trials; never supply data after the first rail contact.
  if(a.mass===b.mass||a.force===0||C.sameSettingsExceptMass?.(a,b)!==true||
    timeEnd(observed)<1||timeEnd(other)<1)return comparison;
  const t={t1:0,t2:1,mode:'v'},now=E?.read(observed,t),baseline=E?.read(other,t);
  if(!now?.ok||!baseline?.ok||Math.min(Math.abs(now.delta),Math.abs(baseline.delta))<1e-5)return comparison;
  const ratio=Math.abs(now.delta/baseline.delta);
  if(!Number.isFinite(ratio))return comparison;
  return comparison='只改质量：前 1 秒内，本组速度变化量的大小约为对照组的 '+nice(ratio)+' 倍。';
}
function panel(){
  for(const k of keys)$(k).disabled=!!shot;
  $('apply').disabled=!!shot||!dirty;$('restore').disabled=!!shot||!dirty;
  $('run').disabled=dirty||!!shot;$('cancel').disabled=!shot;
  $('time').disabled=dirty||!!shot||!observed;
  $('pin').disabled=dirty||!!shot||!observed;
  $('clear-ref').disabled=!other;
  $('time').max=String(timeEnd(observed));$('time').value=String(Math.min(live.time,timeEnd(observed)));
  $('probe-record').querySelector('option[value=reference]').disabled=!other;
  if(!other)$('probe-record').value='current';
  $('mode-v').setAttribute('aria-pressed',String(mode==='v'));$('mode-x').setAttribute('aria-pressed',String(mode==='x'));
  $('live-time').dataset.observedTime=String(live.time);
  report('live-time',nice(live.time)+' s');report('live-x',nice(live.x)+' m');report('live-v',nice(live.v)+' m/s');
  const displacement=live.x-live.params.x0;
  report('view-note','沿刻度 0 → 4 m 为正。相对起点位移 '+(displacement>0?'+':'')+nice(displacement)+' m。');
  report('reference',other?'对照组：'+nice(other.params.mass)+' kg、净力 '+nice(other.params.force)+' N，'+referenceDetail+massComparison():'还没有保存对照组。');
}
function realGraph(){
  const q=shot?.observed??observed;
  const setting={mode,current:q,reference:other,probe:{t1:$('t1').value,t2:$('t2').value,record:$('probe-record').value},showTheory:$('theory').checked};
  // Rounded inputs and the final time do not identify an observation:
  // an exact end contact and a non-contact can share both display values.
  const signature=JSON.stringify([mode,setting.probe,setting.showTheory,$('graph').clientWidth]);
  if(signature!==graphKey||drawnCurrent!==q||drawnReference!==other){
    graphKey=signature;drawnCurrent=q;drawnReference=other;
    E?.render($('graph'),setting);
  }
}
// A physical tape mark belongs to an actual selected observation, not the
// live car, the v–t graph or a future part of the ideal trajectory.
function readFlags(){
  if(mode!=='x'||!E?.read)return null;
  const ref=$('probe-record').value==='reference';
  const data=ref?other:shot?shot.observed:observed;
  const q=E.read(data,{t1:$('t1').value,t2:$('t2').value,mode:'x'});
  return q.ok?{one:q.value1,two:q.value2,ref}:null;
}
function diagram(flags){
  const z=84+live.x*134, force=live.params.force;
  const terminal=live.status==='track-end';
  const key=[z,live.v,force,terminal,$('vectors').checked,flags?.one,flags?.two,flags?.ref].join('|');
  if(key===sideKey)return;sideKey=key;
  const marks=Array.from({length:9},(_,i)=>'<path d="M'+(84+i*67)+' 158v'+(i%2?8:15)+'"/>'+(i%2?'':'<text x="'+(84+i*67)+'" y="191" text-anchor="middle">'+(i/2)+'</text>')).join('');
  function vector(k,value,y,unit,title,ink){
    if(value===0)return '';
    // Distinct gains for N and m/s, in the same ratio as the 3D
    // arrows. Scale both down uniformly to fit the fastest legal
    // approach at either end of this 720-unit schematic.
    const s=Math.sign(value),len=Math.abs(value)*(k==='force'?6.1:3.7),x=z+s*len,
      head=Math.min(8,len*.46),rise=Math.min(6,len*.36),stroke=Math.min(3,len*.34),
      tag=Math.max(94,Math.min(626,z+s*62));
    return '<g data-vector="'+k+'"><path d="M'+z+' '+y+'H'+x+'m'+(-s*head)+' '+(-rise)+'l'+(s*head)+' '+rise+'l'+(-s*head)+' '+rise+'" fill="none" stroke="'+ink+'" stroke-width="'+stroke+'"/><text x="'+tag+'" y="'+(y-9)+'" text-anchor="middle" fill="'+ink+'" font-size="13">'+title+' '+nice(value)+' '+unit+'</text></g>';
  }
  const arrow=$('vectors').checked?vector('force',force,71,'N',terminal?'入端前净力':'净力','#924819')+vector('velocity',live.v,111,'m/s',terminal?'入端速度':'速度','#136377'):'';
  const ink=flags?.ref?'#185e83':'#954614';
  const tags=flags?[flags.one,flags.two].map((v,i)=>{
    const x=84+v*134,h=206+i*23;
    return '<g data-observed-mark="'+(i+1)+'"><path d="M'+x+' '+(h-9)+'v-5" stroke="'+ink+'" stroke-width="2"/>'+
      (i?'<path d="M'+x+' '+(h-7)+'l7 7 -7 7 -7 -7z"':'<circle cx="'+x+'" cy="'+h+'" r="6"')+' fill="'+ink+'"/></g>';
  }).join(''):'';
  flat.innerHTML='<rect x="18" y="20" width="684" height="207" rx="12" fill="#e8f3f5"/><text x="42" y="49" fill="#183a46" font-size="19">轨道参考位置（m）</text><rect x="82" y="145" width="540" height="18" rx="5" fill="#9bb5bb"/><g stroke="#527982" fill="#183a46" font-size="14">'+marks+'</g><rect x="'+(z-17)+'" y="115" width="34" height="24" rx="4" fill="#196c79"/><path d="M'+z+' 106v42" stroke="#f2ac62" stroke-width="3"/>'+arrow+tags;
  flat.setAttribute('aria-label','虚拟轨道 0 到 4 米，小车中心在 '+nice(live.x)+' 米。'+(flags?(flags.ref?'对照':'本组')+'的位置读点：圆标 '+nice(flags.one)+' 米，菱标 '+nice(flags.two)+' 米。':''));
}
function unavailable(){
  try{stage?.destroy();}catch(_){}
  stage=null;view='side';releasePointers();schedule();
}
function showAim(){
  if(!aim)return;
  if(!stage){if(document.activeElement===aim)field.focus({preventScroll:true});aim.hidden=true;return;}
  // Availability is a passive hint. It must not move focus when the
  // teacher is using the viewport or is already on this button.
  const offer=stage?.needsAim===true;
  aim.hidden=!offer&&document.activeElement!==aim;
  if(offer)aim.dataset.dock=stage.aimDock;
}
function currentSurface(){
  const flatMode=!stage;
  if(canvas.hidden!==flatMode)canvas.hidden=flatMode;
  if(flatMode&&flat.hasAttribute('hidden'))flat.removeAttribute('hidden');
  if(!flatMode&&!flat.hasAttribute('hidden'))flat.setAttribute('hidden','');
  return flatMode?flat:canvas;
}
function measured(node){
  const r=node.getBoundingClientRect();
  return !node.hidden&&Number.isFinite(r.width)&&Number.isFinite(r.height)&&r.width>=1&&r.height>=1;
}
function holdObservation(){
  if(!shot)return;
  shot.lastFrame=null;shot.slowPaint=false;
  if(!shot.layoutWaiting)report('status','画面暂不可见，保留已经观察的运动。');
  shot.layoutWaiting=true;
}
function draw(){
  const front=!stage,side=view==='side';
  field.dataset.view=front||side?'data':'orbit';
  $('orbit').disabled=front;$('view-reset').disabled=front;
  $('orbit').setAttribute('aria-pressed',String(!front&&!side));$('side').setAttribute('aria-pressed',String(front||side));
  const angles=O.angles(camera);
  report('angle',front?'示意读尺':side?'正侧读尺':Math.round(angles.azimuth)%360+'° · 俯仰 '+Math.round(angles.elevation)+'°');
  const flags=readFlags();
  if(front)diagram(flags);
  else try{
    const active=stage,paint=active.render({result:live,camera:{...camera,zoom,anchor},showVectors:$('vectors').checked,view,recording:!!shot,observedFlags:flags});
    if(stage!==active)return false;
    if(paint===false){unavailable();return false;}
  }catch(_){unavailable();return false;}
  drawnSetup=stage&&!front&&!shot&&!observed&&!dirty&&live.time===0?
    {stage,q:live,view,yaw:camera.azimuth,pitch:camera.elevation,zoom,anchor}:null;
  showAim();
  field.dataset.renderedTime=String(live.time);
  realGraph();
  return true;
}
// A backing buffer can survive reflow or an iframe handoff. Only commit a
// trial frame (and its graph, controls and status) to a measurable surface.
function tick(now){
  frame=0;if(document.hidden)return;
  const active=currentSurface();
  if(!measured(field)||!measured(active)){
    releasePointers();
    holdObservation();
    if(shot&&typeof ResizeObserver!=='function')schedule();
    return;
  }
  const previous=shot&&{shot:{...shot},live,observed};
  let note;
  if(shot){
    if(shot.layoutWaiting){shot.layoutWaiting=false;note='从上次可见位置继续记录。';}
    if(shot.pending){
      const first=shot.plan.frames[0];
      shot.pending=false;live=first;shot.observed={ok:true,params:shot.plan.params,frames:[first],terminal:null};
    }
    note=(shot.still?endRun():observe(now))??note;
  }
  if(!draw()){
    if(previous){({shot,live,observed}=previous);holdObservation();}
    return;
  }
  if(previous){if(note)report('status',note);panel();}
  if(shot)schedule();
}
function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);}
function consume(text){report('status',text);panel();schedule();}
function apply(){
  const next=get(),first=C.solve(next,0);
  if(!first.ok){
    for(const k of keys)$(k).removeAttribute('aria-invalid');
    if(keys.includes(first.field)){
      const input=$(first.field),section=input.closest('details');
      if(section)section.open=true;
      input.setAttribute('aria-invalid','true');input.focus();
    }
    consume((first.message??'请检查参数。')+' 未应用，保留上一次。');return;
  }
  // Different input notation is not a new physical trial. Compare every
  // exact validated parameter before deciding to discard an observation.
  const unchanged=C.sameSettings?.(live.params,first.params)===true;
  raw=next;dirty=false;
  if(!unchanged){live=first;observed=null;}
  for(const k of keys)$(k).removeAttribute('aria-invalid');
  consume(unchanged?'参数未变，保留当前观察。':'参数已应用。先预测再开始。');
}
$('form').addEventListener('submit',e=>{e.preventDefault();if(!shot&&dirty)apply();});
for(const k of keys)$(k).addEventListener('input',()=>{if(shot)return;if(seating){clearSeat(false,k==='x0');releasePointers();}dirty=true;$(k).removeAttribute('aria-invalid');consume('有参数未应用，画面仍显示上一组。');});
$('restore').addEventListener('click',()=>{if(shot)return;dirty=false;sync();for(const k of keys)$(k).removeAttribute('aria-invalid');consume('已还原未应用的参数。');});
function endRun(){
  observed=shot.plan;shot=null;live=observed.frames.at(-1);
  return live.status==='track-end'?'小车已到轨端。记录在此结束，保留入端速度。':'观察结束。可以回看曲线或存作对照。';
}
function observe(now){
  if(!Number.isFinite(now))return;
  const last=shot.lastFrame;
  if(last===null){shot.lastFrame=now;return;}
  if(now<=last)return;
  const delta=now-last;shot.lastFrame=now;
  // One late callback might follow sleep or a blocked page. Never spend
  // that missing time. If the next visible paint is late too, the browser
  // is still drawing: permit one capped playback step per shown frame.
  // Otherwise low frame rates can leave the cart at 0 s indefinitely.
  let note;
  if(delta>=250){
    if(!shot.slowPaint){shot.slowPaint=true;return '从上次可见位置继续记录。';}
    note='绘制较慢，按可见画面记录。';
  } else if(shot.slowPaint){
    shot.slowPaint=false;note='正在记录小车的运动…';
  }
  shot.elapsed+=Math.min(80,delta)/1000;
  if(shot.elapsed>=timeEnd(shot.plan))return endRun();
  const point=C.solve(shot.plan.params,shot.elapsed);
  if(!point.ok){
    live=shot.previous.live;observed=shot.previous.observed;shot=null;
    return '没有继续取得有效数据，恢复上一组。';
  }
  if(point.status==='track-end'||point.status==='window-end')return endRun();
  live=point;
  const at=shot.plan.frames.filter(f=>f.time<=point.time);
  if(at.at(-1)?.time!==point.time)at.push(point);
  shot.observed={ok:true,params:point.params,frames:at,terminal:null};
  return note;
}
$('run').addEventListener('click',()=>{
  if(shot||dirty)return;
  if(seating)releasePointers();
  const plan=C.series(raw,101);
  if(!plan.ok||plan.frames.length<1){consume(plan.message??'参数未形成有效记录。');return;}
  shot={lastFrame:null,slowPaint:false,elapsed:0,plan,previous:{live,observed},observed:null,pending:true,still:reduced.matches||!timeEnd(plan)};
  consume('正在记录小车的运动…');
});
$('cancel').addEventListener('click',()=>{
  if(!shot)return;
  live=shot.previous.live;observed=shot.previous.observed;shot=null;
  consume(observed?'已取消，恢复上一趟。':'已取消，回到当前起点。');
});
document.addEventListener('visibilitychange',()=>{
  if(shot){shot.lastFrame=null;shot.slowPaint=false;}
  if(document.hidden){
    releasePointers();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(shot)report('status','页面不可见，保留已观察的运动。');
    return;
  }
  if(shot)report('status','从上次可见位置继续记录。');
  schedule();
});
$('time').addEventListener('input',()=>{
  if(shot||dirty||!observed)return;
  const rawTime=Number($('time').value),end=timeEnd(observed);
  if(!Number.isFinite(rawTime)||rawTime<0||rawTime>end)return;
  const exact=rawTime===end?observed.frames.at(-1):C.solve(raw,rawTime);
  if(exact?.ok){live=exact;panel();schedule();}
});
$('pin').addEventListener('click',()=>{if(!dirty&&!shot&&observed){other=observed;referenceDetail=referenceCondition(other,raw);consume('已存为对照。下一趟只改一个条件。');}});
$('clear-ref').addEventListener('click',()=>{other=null;referenceDetail='';consume('已清除对照组。当前记录不变。');});
for(const k of ['v','x'])$('mode-'+k).addEventListener('click',()=>{mode=k;panel();schedule();});
for(const id of ['t1','t2','probe-record','theory','vectors'])$(id).addEventListener('input',schedule);
const zoomBy=z=>{zoom=Math.min(2.55,Math.max(.76,zoom*z));if(Math.abs(zoom-1)<1e-10)zoom=1;if(zoom<=1)anchor=null;schedule();};
function resetView(){releasePointers();camera=home();zoom=1;anchor=null;schedule();}
aim?.addEventListener('pointerdown',e=>e.stopPropagation());
aim?.addEventListener('blur',()=>{
  if(stage?.needsAim!==true&&aim)aim.hidden=true;
});
aim?.addEventListener('click',()=>{
  if(seating)releasePointers();
 const target=stage?.presentedAim;
  if(!target)return;
  anchor=target;field.focus({preventScroll:true});schedule();
});
const turn=(x,y)=>{camera=O.turn(camera,x,y);schedule();};
const distance=()=>{const p=[...ptr.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
field.addEventListener('pointerdown',e=>{
 if(document.hidden||!stage||!measured(field)||!measured(canvas)||ptr.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
 // Fixed read-the-ruler view: only the single, physical cart may take
 // the stroke. A second contact cancels an uncommitted placement.
 if(view==='side'){
   if(ptr.size){releasePointers();return;}
   if(e.isPrimary===false||e.ctrlKey||e.metaKey||e.altKey||e.button!==0)return;
 }
 if(ptr.size&&seating)clearSeat();
 if(!ptr.size&&canSeat()){
   // Do not reinterpret a touch on an old painted cart as either a
   // different starting coordinate or an orbit from a new camera.
   if(stage.cartSeat&&!sameSetupFrame())return;
   const axis=stage.cartSeat?.(e.clientX,e.clientY);
   if(axis){
     const r=field.getBoundingClientRect(),next={axis,field:[r.left,r.top,r.width,r.height],
       id:e.pointerId,x:e.clientX,y:e.clientY,before:live,next:live.params.x0,atStart:true,moved:false,kind:e.pointerType,stamp:e.timeStamp};
     if(badSeatOwner(e,next,false,true)){stage.freeCart?.();return;}
     seating=next;
   }
 }
 if(view==='side'&&!seating)return;
 ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});try{field.focus({preventScroll:true});}catch(_){}
 try{field.setPointerCapture(e.pointerId);}catch(_){}
 if(seating?.id===e.pointerId&&field.hasPointerCapture?.(e.pointerId)!==true){releasePointer(e.pointerId);return;}
 e.preventDefault();
});
field.addEventListener('pointermove',e=>{
 const prev=ptr.get(e.pointerId);if(!prev)return;
 // A second mouse button can retain a pointer after the primary drag
 // ends. Neither that move nor a hidden-view move owns this camera.
 if(document.hidden||!stage||!measured(field)||!measured(canvas)){releasePointers();return;}
 if(e.pointerType==='mouse'&&Number.isFinite(e.buttons)&&!(e.buttons&1)){releasePointer(e.pointerId);return;}
 if(seating?.id===e.pointerId&&slideSeat(e)){
   if(seating?.moved)ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
   e.preventDefault();return;
 }
 if(view==='side'){releasePointer(e.pointerId);return;} // Blank or cross-rail drag never orbits the fixed ruler.
 const before=distance();ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptr.size===2){if(before>5)zoomBy(distance()/before);}else turn((prev.x-e.clientX)*.5,(prev.y-e.clientY)*.4);
});
field.addEventListener('pointerup',e=>{
 // A quick throw can carry its first above-threshold coordinate on the
 // actual release. Process it on the same rail, with the same capture,
 // before clearing the handle; cancellation never supplies a coordinate.
 if(seating?.id===e.pointerId){slideSeat(e,true);clearSeat();}releasePointer(e.pointerId);
});
for(const id of ['pointercancel','lostpointercapture'])field.addEventListener(id,e=>releasePointer(e.pointerId));
field.addEventListener('blur',releasePointers);window.addEventListener('blur',releasePointers);
field.addEventListener('wheel',e=>{if(view==='orbit'&&stage&&!ptr.size){e.preventDefault();zoomBy(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));}},{passive:false});
field.addEventListener('keydown',e=>{
 if(!stage||e.ctrlKey||e.metaKey||e.altKey)return;
 if(seating&&e.key==='Escape'){releasePointers();e.preventDefault();return;}
 if(seating&&(e.key==='Home'||e.key.startsWith('Arrow')||['+','=','-'].includes(e.key)))releasePointers();
 if(view!=='orbit')return;
 const n=e.shiftKey?30:15;
 if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);
 else if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);
 else if(e.key==='='||e.key==='+')zoomBy(1.1);else if(e.key==='-')zoomBy(1/1.1);
 else if(e.key==='Home')resetView();else return;e.preventDefault();
});
$('orbit').addEventListener('click',()=>{if(stage){if(view!=='orbit')releasePointers();view='orbit';schedule();}});
$('side').addEventListener('click',()=>{view='side';releasePointers();schedule();});
$('view-reset').addEventListener('click',resetView);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();holdObservation();unavailable();});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch(_){consume('当前浏览器不允许页面全屏。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{$('exit-full').hidden=!document.fullscreenElement;schedule();});
if(typeof ResizeObserver==='function'){
  const layout=new ResizeObserver(()=>{if(seating&&!sameSize(seating))releasePointers();schedule();});
  for(const node of [field,canvas,flat])layout.observe(node);
}else window.addEventListener('resize',schedule);
sync();panel();schedule();
})();
