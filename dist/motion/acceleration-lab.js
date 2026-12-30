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
let referenceDetail='',referenceRaw=null,referenceView=null,referenceAway=false;
let stage=null,camera=home(),zoom=1,view='orbit',mode='v',graphKey='',sideKey='',anchor=null;
let drawnCurrent=null,drawnReference=null;
let plotPaint=null,probeHold=null,plotPageLive=true,plotFocused=true;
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
  releaseCapture(id);syncRestoreRole();
}
function releasePointers(){
  // Clear ownership first: lostpointercapture may arrive during release.
  clearSeat();const ids=[...ptr.keys()];ptr.clear();
  for(const id of ids)releaseCapture(id);syncRestoreRole();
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
  // Both trials must have visibly recorded the same interval. Prefer one
  // second, otherwise compare a shorter familiar interval before rail contact.
  if(a.mass===b.mass||a.force===0||C.sameSettingsExceptMass?.(a,b)!==true)return comparison;
  const commonEnd=Math.min(timeEnd(observed),timeEnd(other));
  const until=[1,.5,.25,.1,.05].find(t=>t<=commonEnd);
  if(!until)return comparison;
  const t={t1:0,t2:until,mode:'v'},now=E?.read(observed,t),baseline=E?.read(other,t);
  if(!now?.ok||!baseline?.ok||Math.min(Math.abs(now.delta),Math.abs(baseline.delta))<1e-5)return comparison;
  const ratio=Math.abs(now.delta/baseline.delta);
  if(!Number.isFinite(ratio))return comparison;
  return comparison='只改质量：前 '+nice(until)+' 秒内，本组速度变化量的大小约为对照组的 '+nice(ratio)+' 倍。';
}
// The optional reuse action is a form shortcut, not a new observation.
// Keep the exact accepted input strings from the teacher's own saved trial.
function reusableReference(){
  const shown=referenceView,surface=stage?canvas:flat;
  if(shot||dirty||!other||!referenceRaw||!shown||referenceAway||document.hidden||
     document.hasFocus?.()===false||seating||ptr.size||shown.live!==live||
     shown.observed!==observed||shown.other!==other||shown.stage!==stage||shown.surface!==surface||
     !measured(field)||!measured(surface)||C.sameSettings(live.params,other.params))return null;
  const box=surface.getBoundingClientRect();
  if([box.left,box.top,box.width,box.height].some((v,i)=>!Number.isFinite(v)||v!==shown.box[i]))return null;
  return referenceRaw;
}
function restoreRole(){return shot?null:dirty?'draft':reusableReference()?'reference':null;}
function syncRestoreRole(){
  const button=$('restore'),role=restoreRole(),reuse=role==='reference';
  if(button.disabled!==!role)button.disabled=!role;
  if(button.hidden!==!role){const focused=document.activeElement===button;button.hidden=!role;
    if(focused&&!role&&!shot)$('mass').focus({preventScroll:true});}
  const text=reuse?'用对照':'还原';
  if(button.textContent!==text)button.textContent=text;
  const label=reuse?'把对照组的原参数填入草稿，应用前保留本组':'还原未应用参数';
  if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
  const title='只填入精确对照参数，应用前保留本组观察';
  if(reuse&&button.getAttribute('title')!==title)button.setAttribute('title',title);
  else if(!reuse&&button.hasAttribute('title'))button.removeAttribute('title');
}
function stampReferenceView(){
  const surface=stage?canvas:flat,box=surface.getBoundingClientRect();
  referenceView=!shot&&!dirty&&other&&referenceRaw&&measured(surface)?
    {live,observed,other,stage,surface,box:[box.left,box.top,box.width,box.height]}:null;
  syncRestoreRole();
}
function panel(){
  for(const k of keys)$(k).disabled=!!shot;
  const focus=document.activeElement,runButton=$('run'),cancelButton=$('cancel'),applyButton=$('apply');
  applyButton.disabled=!!shot||!dirty;applyButton.hidden=applyButton.disabled;syncRestoreRole();
  runButton.disabled=dirty;cancelButton.disabled=!shot;
  runButton.hidden=false;cancelButton.hidden=!shot;
  report('run',shot?(shot.paused?'继续':'暂停'):'开始一趟');
  if(focus===cancelButton&&cancelButton.hidden&&!runButton.disabled)runButton.focus({preventScroll:true});
  else if(focus===applyButton&&applyButton.hidden&&!runButton.disabled)runButton.focus({preventScroll:true});
  $('observation-tools').hidden=!observed&&!other;
  $('time').disabled=dirty||!!shot||!observed;
  $('pin').disabled=dirty||!!shot||!observed;$('pin').hidden=!observed;
  $('clear-ref').disabled=!other;$('clear-ref').hidden=!other;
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
// These existing time fields become useful only after a real nonzero
// interval has been drawn. One optional record selector is unnecessary
// until an actual comparison exists. No new observation or pick is granted.
function syncProbeControls(){
  const controls=$('probes'),source=$('probe-source'),focus=document.activeElement;
  const interval=(id,record)=>{
    if(record?.ok!==true||!Array.isArray(record.frames)||record.frames.length<2)return false;
    const line=plot.querySelector('[data-motion-line="'+id+'"]'),
      first=record.frames[0]?.time,last=timeEnd(record);
    return !!(line&&Number.isFinite(first)&&last>first&&
      Number(line.getAttribute('data-start'))===first&&Number(line.getAttribute('data-end'))===last);
  };
  const visible=interval('current',shot?.observed??observed)||interval('reference',other),
    comparison=visible&&!!other,retireAll=!visible&&!controls.hidden&&controls.contains(focus),
    retireSource=visible&&!comparison&&!source.hidden&&source.contains(focus);
  if(controls.hidden===visible)controls.hidden=!visible;
  if(source.hidden===comparison)source.hidden=!comparison;
  if(controls.dataset.reference!==String(comparison))controls.dataset.reference=String(comparison);
  if(retireAll)$('mode-'+mode).focus?.({preventScroll:true});
  else if(retireSource)$('t1').focus?.({preventScroll:true});
}
// Directly manipulate only the two probes already drawn by the original
// evidence renderer. A probe is not a new motion frame or stored observation.
const plot=$('graph'),plotHost=plot.parentElement,probeValues=()=>({t1:$('t1').value,t2:$('t2').value}),
  selectedPlot=()=>$('probe-record').value==='reference'?other:observed,
  finitePlot=a=>a.every(Number.isFinite);
function plotGeometry(){
  if(!measured(plot)||plot.getAttribute('data-motion-status')!=='ready'||plot.getAttribute('data-motion-mode')!==mode)return null;
  for(let p=plot;p&&p!==document;p=p.parentElement){
    const s=window.getComputedStyle?.(p);
    if(!s||p.hidden||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||s.opacity==='0')return null;
  }
  const m=plot.getScreenCTM?.(),r=plot.getBoundingClientRect();
  if(!m||!finitePlot([m.a,m.b,m.c,m.d,m.e,m.f,r.left,r.top,r.width,r.height]))return null;
  const det=m.a*m.d-m.b*m.c;if(!Number.isFinite(det)||Math.abs(det)<1e-10)return null;
  const world=(x,y)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f}),
    local=(x,y)=>({x:(m.d*(x-m.e)-m.c*(y-m.f))/det,y:(-m.b*(x-m.e)+m.a*(y-m.f))/det});
  const ticks=[...plot.querySelectorAll('[data-motion-time-tick]')],values=[...plot.querySelectorAll('[data-motion-value-tick]')];
  if(ticks.length<2||values.length<2)return null;
  const t0=Number(ticks[0].getAttribute('data-motion-time-tick')),t1=Number(ticks.at(-1).getAttribute('data-motion-time-tick')),
    x0=Number(ticks[0].getAttribute('x1')),x1=Number(ticks.at(-1).getAttribute('x1')),
    y0=Math.min(...values.map(t=>Number(t.getAttribute('y1')))),y1=Math.max(...values.map(t=>Number(t.getAttribute('y1')))),
    domain=plot.getAttribute('data-motion-time-domain')?.split(' ').map(Number),range=plot.getAttribute('data-motion-value-domain')?.split(' ').map(Number);
  if(!domain||!range||domain.length!==2||range.length!==2||!finitePlot([t0,t1,x0,x1,y0,y1,...domain,...range])||
    t0!==domain[0]||t1!==domain[1]||!(x1>x0&&y1>y0&&t1>t0&&range[1]>range[0]))return null;
  const axis=[...Object.values(world(x0,y1)),...Object.values(world(x1,y1))];
  return {world,local,rect:[r.left,r.top,r.width,r.height],axis,matrix:[m.a,m.b,m.c,m.d],x0,x1,y0,y1,t0,t1,range,
    unit:Math.hypot(m.a,m.b),heightUnit:Math.hypot(m.c,m.d)};
}
function liveProbePaint(){
  return plotPageLive&&plotFocused&&!document.hidden&&document.hasFocus?.()!==false&&!shot&&!dirty&&!ptr.size&&!seating&&
    plotPaint&&plotPaint.stage===stage&&plotPaint.live===live&&plotPaint.mode===mode&&plotPaint.view===view&&
    plotPaint.current===observed&&plotPaint.reference===other&&drawnCurrent===observed&&drawnReference===other&&
    plotPaint.selected===$('probe-record').value&&selectedPlot()===plotPaint.record;
}
function actualPlotMarks(g){
  const q=E?.read(selectedPlot(),{...probeValues(),mode}),nodes=[...plot.querySelectorAll('[data-motion-probe]')];
  if(!q?.ok||nodes.length!==2)return null;
  const result=[];
  for(const key of ['t1','t2']){
    const n=nodes.find(z=>z.getAttribute('data-motion-probe')===key),v=key==='t1'?q.value1:q.value2,t=q[key],b=n?.getBBox?.();
    if(n)for(let p=n;p&&p!==plot;p=p.parentElement){const s=window.getComputedStyle?.(p);if(!s||p.hidden||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||s.opacity==='0')return null;}
    if(!n||!plot.contains(n)||
      !b||!finitePlot([b.x,b.y,b.width,b.height])||!(b.width>0&&b.height>0)||
      Number(n.getAttribute('data-time'))!==t||Number(n.getAttribute('data-value'))!==v)return null;
    const x=b.x+b.width/2,y=b.y+b.height/2,expectedX=g.x0+(g.x1-g.x0)*(t-g.t0)/(g.t1-g.t0),
      expectedY=g.y1-(g.y1-g.y0)*(v-g.range[0])/(g.range[1]-g.range[0]);
    if(Math.abs(x-expectedX)>1e-5||Math.abs(y-expectedY)>1e-5)return null;
    const p=g.world(x,y),radius=Math.max(b.width*g.unit,b.height*g.heightUnit)/2,
      [L,T,W,H]=g.rect;
    if(!finitePlot([p.x,p.y,radius])||p.x-radius<L||p.x+radius>L+W||p.y-radius<T||p.y+radius>T+H)return null;
    result.push({key,t,value:v,x:p.x,y:p.y,radius});
  }
  return result;
}
function clearProbe(restore=true,keep=null){
  const d=probeHold;if(!d)return;
  probeHold=null;plot.removeAttribute('data-probe-dragging');
  if(restore&&keep!==d.key&&$(d.key).value===d.last&&d.last!==d.base){$(d.key).value=d.base;schedule();}
  try{if(plot.hasPointerCapture?.(d.id))plot.releasePointerCapture(d.id);}catch(_){}
}
function samePlot(d,g){
  // The readout can make its own card taller at a narrow viewport. The
  // horizontal time basis and the card's origin/width must be unchanged.
  return g&&[0,1,2].every(i=>Math.abs(g.rect[i]-d.geom.rect[i])<.1)&&
    Math.abs((g.axis[2]-g.axis[0])-(d.geom.axis[2]-d.geom.axis[0]))<.1&&
    Math.abs((g.axis[3]-g.axis[1])-(d.geom.axis[3]-d.geom.axis[1]))<.1&&
    Math.abs(g.axis[0]-d.geom.axis[0])<.1&&
    (Math.abs(d.geom.matrix[2])<1e-9||Math.abs(g.axis[1]-d.geom.axis[1])<.1)&&g.t0===d.geom.t0&&g.t1===d.geom.t1;
}
function plotPacket(e,d,final=false,initial=false){
  const sample=(p,ending,starting)=>!!p&&p.pointerId===d.id&&p.pointerType===d.kind&&p.isPrimary===true&&
    finitePlot([p.clientX,p.clientY,p.timeStamp])&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!p.shiftKey&&
    p.buttons===(ending?0:1)&&(ending||starting?p.button===0:p.button===-1||p.button===0);
  if(!sample(e,final,initial)||e.timeStamp<d.stamp)return null;
  let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return null;}
  if(!Array.isArray(samples))return null;
  let stamp=d.stamp,out=[];
  for(const p of samples){
    const duplicate=p?.timeStamp===e.timeStamp&&p?.clientX===e.clientX&&p?.clientY===e.clientY;
    if(initial&&!duplicate||!sample(p,final&&duplicate&&p.button===0&&p.buttons===0,initial)||p.timeStamp<stamp||p.timeStamp>e.timeStamp)return null;
    stamp=p.timeStamp;out.push(p);
  }
  out.push(e);d.stamp=e.timeStamp;return out;
}
function startProbe(e){
  if(probeHold){clearProbe();return;}
  if(!liveProbePaint()||!['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||
    plotPaint.t1!==$('t1').value||plotPaint.t2!==$('t2').value)return;
  const geom=plotGeometry(),marks=geom&&actualPlotMarks(geom);
  if(!marks)return;
  const [L,T,W,H]=geom.rect;
  if(e.clientX<L||e.clientX>L+W||e.clientY<T||e.clientY>T+H)return;
  const found=marks.filter(p=>Math.hypot(e.clientX-p.x,e.clientY-p.y)<=Math.max(p.radius+1,e.pointerType==='touch'?12:6));
  if(found.length!==1)return; // Two neighbouring probes never borrow one another's grip.
  const p=found[0],key=p.key,record=selectedPlot();
  const d={id:e.pointerId,kind:e.pointerType,key,base:$(key).value,last:$(key).value,t:p.t,otherKey:key==='t1'?'t2':'t1',
    other:$(key==='t1'?'t2':'t1').value,record,selection:$('probe-record').value,mode,geom,
    origin:geom.local(e.clientX,e.clientY),sx:e.clientX,sy:e.clientY,stamp:e.timeStamp,moved:false,ending:false};
  if(!plotPacket(e,d,false,true))return;
  try{plot.setPointerCapture(d.id);}catch(_){return;}
  if(plot.hasPointerCapture?.(d.id)!==true)return;
  probeHold=d;plot.setAttribute('data-probe-dragging','true');e.preventDefault();
}
function moveProbe(e,final=false){
  const d=probeHold;if(!d||d.id!==e.pointerId||d.ending)return;
  const geom=plotGeometry(),samples=plotPacket(e,d,final);
  if(!samples||!liveProbePaint()||selectedPlot()!==d.record||mode!==d.mode||$('probe-record').value!==d.selection||
    $(d.otherKey).value!==d.other||$(d.key).value!==d.last||!samePlot(d,geom)||plot.hasPointerCapture?.(d.id)!==true){clearProbe();return;}
  let value=d.last;
  const min=d.record.frames[0].time,max=timeEnd(d.record);
  for(const p of samples){
    const current=geom.local(p.clientX,p.clientY),origin=d.geom.local(p.clientX,p.clientY),
      tolerance=(d.kind==='touch'?12:6)/Math.max(geom.heightUnit,.001);
    const [L,T,W,H]=geom.rect;
    if(!finitePlot([current.x,current.y,origin.x])||p.clientX<L||p.clientX>L+W||p.clientY<T||p.clientY>T+H||
      current.y<geom.y0-tolerance||current.y>geom.y1+tolerance){clearProbe();return;}
    if(!d.moved&&Math.hypot(p.clientX-d.sx,p.clientY-d.sy)<(d.kind==='touch'?5:3))continue;
    d.moved=true;
    const dt=(origin.x-d.origin.x)*(d.geom.t1-d.geom.t0)/(d.geom.x1-d.geom.x0),t=d.t+dt;
    // The authored SVG positions are rounded at 1e-9 units; only that
    // numerical uncertainty can land exactly on an observed endpoint.
    const eps=2e-9*(d.geom.t1-d.geom.t0)/(d.geom.x1-d.geom.x0);
    if(t<min-eps||t>max+eps){clearProbe();return;}
    value=Math.abs(dt)<=eps?d.base:Math.abs(t-min)<=eps?String(min):Math.abs(t-max)<=eps?String(max):String(Math.round(t*1e6)/1e6);
    if(!E.read(d.record,{...probeValues(),[d.key]:value,mode}).ok){clearProbe();return;}
  }
  if(value!==d.last){d.last=value;$(d.key).value=value;schedule();}
  if(final){
    if(!d.moved){clearProbe(false);return;}
    d.ending=true;try{if(plot.hasPointerCapture(d.id))plot.releasePointerCapture(d.id);}catch(_){}
    schedule(); // Even a release has no final authority until actually drawn.
  }
  e.preventDefault();
}
function probePainted(){
  const d=probeHold;
  if(!d)return;
  const g=plotGeometry();
  if(!liveProbePaint()||selectedPlot()!==d.record||mode!==d.mode||$(d.otherKey).value!==d.other||
    $(d.key).value!==d.last||!samePlot(d,g)||!actualPlotMarks(g)){clearProbe();return;}
  if(d.ending)clearProbe(false);
}
// The HTML wrapper also receives a near-mark touch when the SVG actually
// targets its parent instead of a small filled path. Authorization remains
// entirely the true visible SVG geometry; capture belongs to the SVG.
plotHost.addEventListener('pointerdown',startProbe);
plotHost.addEventListener('pointermove',e=>moveProbe(e));
plotHost.addEventListener('pointerup',e=>moveProbe(e,true));
plotHost.addEventListener('pointercancel',()=>clearProbe());
plotHost.addEventListener('lostpointercapture',e=>{if(probeHold?.id===e.pointerId&&!probeHold.ending)clearProbe();});
document.addEventListener('pointerdown',e=>{if(probeHold&&e.pointerId!==probeHold.id)clearProbe();},true);
window.addEventListener('keydown',e=>{if(probeHold&&e.key==='Escape'){clearProbe();e.preventDefault();}});
window.addEventListener('blur',()=>{plotFocused=false;clearProbe();});
window.addEventListener('focus',()=>{plotFocused=true;});
window.addEventListener('pagehide',()=>{plotPageLive=false;clearProbe();});
window.addEventListener('pageshow',()=>{plotPageLive=true;plotFocused=document.hasFocus?.()!==false;schedule();});
window.addEventListener('scroll',()=>clearProbe(),true);
window.addEventListener('resize',()=>clearProbe());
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
  plotPaint=null;clearProbe();try{stage?.destroy();}catch(_){}
  stage=null;view='side';referenceView=null;retireRestore();syncRestoreRole();releasePointers();schedule();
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
function pauseStatus(){return shot?.pending?'尚未取得本趟画面，保留原读数。':'已暂停，保留当前读数。';}
function holdObservation(){
  if(!shot)return;
  shot.lastFrame=null;shot.slowPaint=false;
  if(!shot.layoutWaiting)report('status','画面暂不可见，保留已经观察的运动。');
  shot.layoutWaiting=true;
}
function draw(){
  plotPaint=null;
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
  syncProbeControls();
  plotPaint={stage,live,mode,view,current:observed,reference:other,selected:$('probe-record').value,record:selectedPlot(),...probeValues()};
  probePainted();
  const probeReady=!shot&&!dirty&&selectedPlot()&&plot.querySelectorAll('[data-motion-probe]').length===2;
  if(probeReady&&plot.getAttribute('data-probe-ready')!=='true')plot.setAttribute('data-probe-ready','true');else if(!probeReady&&plot.hasAttribute('data-probe-ready'))plot.removeAttribute('data-probe-ready');
  stampReferenceView();
  return true;
}
// A backing buffer can survive reflow or an iframe handoff. Only commit a
// trial frame (and its graph, controls and status) to a measurable surface.
function tick(now){
  frame=0;if(document.hidden){clearProbe();return;}
  const active=currentSurface();
  if(!measured(field)||!measured(active)){
    referenceView=null;retireRestore();syncRestoreRole();
    releasePointers();clearProbe();plotPaint=null;
    holdObservation();
    if(shot&&!shot.paused&&typeof ResizeObserver!=='function')schedule();
    return;
  }
  const previous=shot&&{shot:{...shot},live,observed};
  let note;
  if(shot){
    if(shot.layoutWaiting){shot.layoutWaiting=false;note=shot.paused?pauseStatus():'从上次可见位置继续记录。';}
    if(!shot.paused){
      if(shot.pending){
        const first=shot.plan.frames[0];
        shot.pending=false;live=first;shot.observed={ok:true,params:shot.plan.params,frames:[first],terminal:null};
      }
      note=(shot.still?endRun():observe(now))??note;
    }
  }
  if(!draw()){
    clearProbe();if(previous){({shot,live,observed}=previous);holdObservation();}
    return;
  }
  if(previous){if(note)report('status',note);panel();}
  if(shot&&!shot.paused)schedule();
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
$('form').addEventListener('submit',e=>{clearProbe();e.preventDefault();if(!shot&&dirty)apply();});
for(const k of keys)$(k).addEventListener('input',()=>{clearProbe();if(shot)return;if(seating){clearSeat(false,k==='x0');releasePointers();}dirty=true;$(k).removeAttribute('aria-invalid');consume('有参数未应用，画面仍显示上一组。');});
// A press started on the old draft role must never activate the new role
// after another action, nor may a stale reference press discard a new draft.
let restorePress=null,restoreKey=null;
const restoreButton=$('restore');
function retireRestore(){if(restorePress)restorePress.valid=false;if(restoreKey)restoreKey.valid=false;}
const restoreToken=()=>({role:restoreRole(),shown:referenceView,source:referenceRaw});
const sameRestore=(a,b)=>a.role===b.role&&(b.role!=='reference'||a.shown===b.shown&&a.source===b.source);
restoreButton.addEventListener('pointerdown',p=>{
  restoreKey=null;
  restorePress={...restoreToken(),id:p.pointerId,kind:p.pointerType,stamp:p.timeStamp,ended:false,
    valid:p.isPrimary===true&&p.button===0&&p.buttons===1&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!restoreButton.disabled};
});
restoreButton.addEventListener('pointerup',p=>{
  if(!restorePress)return;
  const a=restorePress;
  a.ended=a.id===p.pointerId&&a.kind===p.pointerType&&p.button===0&&p.buttons===0&&p.isPrimary===true&&
    !p.ctrlKey&&!p.metaKey&&!p.altKey&&p.timeStamp>=a.stamp&&restoreButton.contains(document.elementFromPoint?.(p.clientX,p.clientY));
});
restoreButton.addEventListener('pointercancel',retireRestore);
restoreButton.addEventListener('blur',retireRestore);
for(const k of ['pointerleave','lostpointercapture'])restoreButton.addEventListener(k,()=>{if(!restorePress?.ended)retireRestore();});
document.addEventListener('pointerdown',p=>{if(restorePress&&p.pointerId!==restorePress.id)retireRestore();},true);
restoreButton.addEventListener('keydown',p=>{
  if(p.key!=='Enter'&&p.key!==' ')return;
  restorePress=null;
  restoreKey={...restoreToken(),valid:!p.repeat&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!restoreButton.disabled};
  if(!restoreKey.valid)p.preventDefault();
});
restoreButton.addEventListener('keyup',p=>{
  if(p.key==='Enter'||p.key===' '){const a=restoreKey;setTimeout(()=>{if(restoreKey===a)restoreKey=null;},0);}
});
restoreButton.addEventListener('click',event=>{
  clearProbe();
  const token=restoreToken(),press=restorePress,key=restoreKey,physical=(event.detail??0)>0||!!event.pointerType;
  restorePress=restoreKey=null;
  if(!token.role)return;
  if(token.role==='draft'){
    // Preserve the original explicit draft restore, but a held reference
    // button must not discard inputs if its role changed before release.
    if(press&&press.role!=='draft'||key&&(!key.valid||key.role!=='draft'))return;
    dirty=false;sync();for(const k of keys)$(k).removeAttribute('aria-invalid');consume('已还原未应用的参数。');return;
  }
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(physical&&press&&(!press.valid||!press.ended||!sameRestore(press,token)))return;
  if(physical&&token.role==='reference'&&!press)return;
  if(!physical&&key&&(!key.valid||!sameRestore(key,token)))return;
  if(!physical&&press&&(!press.valid||!press.ended||!sameRestore(press,token)))return;
  if(token.role==='reference'){
    const saved=reusableReference();
    if(!saved)return;
    for(const k of keys){$(k).value=saved[k];$(k).removeAttribute('aria-invalid');}
    dirty=true;
    consume('已填入对照组的原参数。应用前仍显示本组，对照与已有记录不变，可继续改一个条件。');
  }
});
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
// One visible primary action changes role while a trial runs. A press
// begun on an earlier role must not activate a later role on release.
const transport=$('run');
let transportPress=null,transportKey=null;
const transportToken=()=>({shot,paused:!!shot?.paused,valid:true});
const sameTransport=t=>t.valid&&t.shot===shot&&t.paused===!!shot?.paused;
function retireTransport(){if(transportPress)transportPress.valid=false;if(transportKey)transportKey.valid=false;}
const transportModified=e=>e.ctrlKey||e.metaKey||e.altKey;
transport.addEventListener('pointerdown',e=>{
  transportKey=null;transportPress={...transportToken(),id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,ended:false,
    valid:e.isPrimary===true&&e.button===0&&e.buttons===1&&!transportModified(e)&&!transport.disabled};
});
transport.addEventListener('pointerup',e=>{
  const t=transportPress;if(!t)return;
  t.ended=t.id===e.pointerId&&t.kind===e.pointerType&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
    !transportModified(e)&&e.timeStamp>=t.stamp;
});
transport.addEventListener('pointercancel',retireTransport);
for(const k of ['pointerleave','lostpointercapture'])transport.addEventListener(k,()=>{if(!transportPress?.ended)retireTransport();});
transport.addEventListener('blur',retireTransport);
document.addEventListener('pointerdown',e=>{if(transportPress&&e.pointerId!==transportPress.id)retireTransport();},true);
transport.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;
  if(e.repeat){
    e.preventDefault();
    if(e.key==='Enter')transportKey={...transportToken(),valid:false};
    return;
  }
  transportPress=null;transportKey={...transportToken(),valid:!transportModified(e)&&!transport.disabled};
  if(!transportKey.valid)e.preventDefault();
});
transport.addEventListener('keyup',e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;
  const token=transportKey;setTimeout(()=>{if(transportKey===token)transportKey=null;},0);
});
transport.addEventListener('click',e=>{
  const physical=(e.detail??0)>0||!!e.pointerType,press=transportPress,key=transportKey;
  transportPress=transportKey=null;
  if(transportModified(e)||physical&&(!press||!press.ended||!sameTransport(press))||
     !physical&&key&&!sameTransport(key)||!physical&&press&&(!press.ended||!sameTransport(press)))return;
  clearProbe();if(dirty||document.hidden)return;
  if(shot){
    shot.paused=!shot.paused;shot.lastFrame=null;shot.slowPaint=false;
    consume(shot.paused?pauseStatus():'继续记录小车的运动…');return;
  }
  if(seating)releasePointers();
  const plan=C.series(raw,101);
  if(!plan.ok||plan.frames.length<1){consume(plan.message??'参数未形成有效记录。');return;}
  shot={lastFrame:null,slowPaint:false,elapsed:0,plan,previous:{live,observed},observed:null,pending:true,paused:false,still:reduced.matches||!timeEnd(plan)};
  consume('正在记录小车的运动…');
});
$('cancel').addEventListener('click',()=>{
  clearProbe();if(!shot)return;
  live=shot.previous.live;observed=shot.previous.observed;shot=null;
  consume(observed?'已取消，恢复上一趟。':'已取消，回到当前起点。');
});
document.addEventListener('visibilitychange',()=>{
  if(shot){shot.lastFrame=null;shot.slowPaint=false;}
  if(document.hidden){
    retireTransport();clearProbe();plotPaint=null;referenceView=null;retireRestore();syncRestoreRole();
    releasePointers();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(shot)report('status','页面不可见，保留已观察的运动。');
    return;
  }
  if(shot)report('status',shot.paused?pauseStatus():'从上次可见位置继续记录。');
  schedule();
});
$('time').addEventListener('input',()=>{
  clearProbe();if(shot||dirty||!observed)return;
  const rawTime=Number($('time').value),end=timeEnd(observed);
  if(!Number.isFinite(rawTime)||rawTime<0||rawTime>end)return;
  const exact=rawTime===end?observed.frames.at(-1):C.solve(raw,rawTime);
  if(exact?.ok){live=exact;panel();schedule();}
});
$('pin').addEventListener('click',()=>{clearProbe();if(!dirty&&!shot&&observed){
  other=observed;referenceDetail=referenceCondition(other,raw);
  const checked=C.validate(raw);
  referenceRaw=checked.ok&&C.sameSettings(checked.params,other.params)?Object.freeze({...raw}):null;
  consume('已存为对照。下一趟只改一个条件。');
}});
$('clear-ref').addEventListener('click',()=>{clearProbe();other=null;referenceDetail='';referenceRaw=null;referenceView=null;consume('已清除对照组。当前记录不变。');});
for(const k of ['v','x'])$('mode-'+k).addEventListener('click',()=>{clearProbe();mode=k;panel();schedule();});
for(const id of ['t1','t2','probe-record','theory','vectors'])$(id).addEventListener('input',()=>{clearProbe(true,id);schedule();});
const zoomBy=z=>{clearProbe();zoom=Math.min(2.55,Math.max(.76,zoom*z));if(Math.abs(zoom-1)<1e-10)zoom=1;if(zoom<=1)anchor=null;schedule();};
function resetView(){clearProbe();releasePointers();camera=home();zoom=1;anchor=null;schedule();}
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
const turn=(x,y)=>{clearProbe();camera=O.turn(camera,x,y);schedule();};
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
 ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});syncRestoreRole();try{field.focus({preventScroll:true});}catch(_){}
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
window.addEventListener('blur',()=>{referenceView=null;retireRestore();syncRestoreRole();});
window.addEventListener('focus',()=>{if(other&&referenceRaw)schedule();});
window.addEventListener('pagehide',()=>{referenceAway=true;referenceView=null;retireRestore();syncRestoreRole();});
window.addEventListener('pageshow',()=>{if(referenceAway){referenceAway=false;if(other&&referenceRaw)schedule();}});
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
$('orbit').addEventListener('click',()=>{clearProbe();if(stage){if(view!=='orbit')releasePointers();view='orbit';schedule();}});
$('side').addEventListener('click',()=>{clearProbe();view='side';releasePointers();schedule();});
$('view-reset').addEventListener('click',resetView);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();holdObservation();unavailable();});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch(_){consume('当前浏览器不允许页面全屏。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{clearProbe();$('exit-full').hidden=!document.fullscreenElement;schedule();});
if(typeof ResizeObserver==='function'){
  const layout=new ResizeObserver(()=>{if(seating&&!sameSize(seating))releasePointers();schedule();});
  for(const node of [field,canvas,flat])layout.observe(node);
}else window.addEventListener('resize',schedule);
sync();panel();schedule();
})();
