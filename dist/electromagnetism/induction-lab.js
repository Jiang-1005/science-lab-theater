(()=>{
'use strict';
const $=id=>document.getElementById('ind-'+id);
const C=globalThis.InductionCore,O=globalThis.BuoyancyOrbit,E=globalThis.InductionEvidence;
if(!C||!O)return;
const keys=['distance','speed','radius','turns','polarity'],canvas=$('canvas'),stageBox=$('viewport'),flat=$('flat');
const NOTEBOOK_LIMIT=10;
const FULL_NOTEBOOK='已满 '+NOTEBOOK_LIMIT+' 条，再记将替换最早一条。';
const baseViewLabel=stageBox.getAttribute('aria-label');
const home=()=>({azimuth:344,elevation:27});
const coilView=()=>({azimuth:317,elevation:23});
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const decimals=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6,useGrouping:false});
const exactText=(n)=>n!==0&&Number(decimals.format(n))===0?n.toExponential(5):decimals.format(n);
const say=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t;};
const configuration=()=>Object.fromEntries(keys.map(k=>[k,String(C.defaults[k])]));
let raw=configuration(),live=C.solve({...raw,speed:'0'}),dirty=false,play=null,history=[],rows=[];
let heldTick=null;
let stage=null,view='orbit',focusCoil=false,focusRuler=false,rulerReturn=null,meterReturn=null,meterSide=1,camera=home(),zoom=1,drawId=0,anim=0,graphKey='',diagramKey='';
let gpuPaused=false,disposed=false,pageAway=false;
const owns3D=()=>Boolean(stage)&&!gpuPaused&&!disposed;
const pointers=new Map(),HOLD_MS=85;
let hand=null,handFrame=0,painted=null,meterTap=null,meterEpoch=0;
try{stage=globalThis.InductionStage?.create(canvas)??null;}catch(_){}
function sync(){for(const k of keys)$(k).value=String(raw[k]);}
function panel(){
  const busy=!!play||!!hand;
  for(const k of keys)$(k).disabled=busy;
  $('apply').disabled=busy||!dirty;$('reset').disabled=busy;
  $('start').disabled=dirty||busy;$('stop').disabled=!busy&&(heldTick===null||live.status!=='moving');
  $('freeze').disabled=dirty||busy;
  $('step').disabled=dirty||busy||heldTick===null||live.status!=='moving'||heldTick>=25;
  const held=heldTick!==null;
  $('sample-note').hidden=!held;
  if(held)say('sample-note',live.status==='blocked'?'到达边界，实际速度与感应读数已归零。':
    live.status==='still'?'设定速度为零，磁铁保持静止。':'定格保留该时刻的速度和偏转。按「停住」再看同一位置的零读数。');
  say('reading-title',held?'相对感应 · 定格 '+exactText(live.motion.elapsed)+' s':'相对感应');
  $('near').disabled=dirty||!!hand||play?.direction===-1;$('far').disabled=dirty||!!hand||play?.direction===1;
  $('clear-history').disabled=busy||!history.length;$('save').disabled=dirty;
  $('near').setAttribute('aria-pressed',String(play?.direction===-1));
  $('far').setAttribute('aria-pressed',String(play?.direction===1));
  say('actual-distance',exactText(live.params.distance)+' cm');
  say('actual-speed',exactText(live.effectiveSpeed)+' cm/s');
  say('per-flux',exactText(live.perTurnFlux));say('linked-flux',exactText(live.linkedFlux));
  const dir=Math.sign(live.reading);
  $('reading').dataset.needle=dir<0?'negative':dir>0?'positive':'zero';
  say('reading',(dir>0?'+':'')+exactText(live.reading));
  say('direction',dir<0?'负向':dir>0?'正向':'无偏转');
}
function tell(t,bad=false){
  const status=$('status');status.dataset.error=String(bad);
  status.classList.toggle('sr-only',!dirty&&!bad);say('status',t);
}
function renderFlat(){
  const {distance,radius,turns,polarity}=live.params,ox=116,cy=114,unit=16,d=ox+unit*distance,ry=unit*radius;
  const k=[distance,radius,turns,polarity].join('|');
  if(k===diagramKey)return;diagramKey=k;
  const left=polarity===1?'#ab442e':'#285b91',right=polarity===1?'#285b91':'#ab442e';
  // This is a side-on distance schematic, not an extra field model. Match
  // the main scene's radius and distance scale; suggest winding density
  // without asking the teacher to count densely overlapping rings.
  const ringsShown=Math.min(turns,Math.max(3,Math.min(9,Math.round(3+Math.log2(turns)*.9))));
  const rings=Array.from({length:ringsShown},(_,i)=>'<ellipse data-ind-coil-ring cx="'+(ox+(ringsShown===1?0:((i/(ringsShown-1))-.5)*10.4))+'" cy="'+cy+'" rx="4" ry="'+ry+'"/>').join('');
  const half=unit*5.72/2, top=cy-unit;
  $('flat-svg').innerHTML='<rect x="13" y="12" width="674" height="238" rx="12" fill="#eff6f8"/>'+
    '<path d="M54 '+cy+'H654" stroke="#a6b8bd" stroke-dasharray="4 5"/>'+
    '<g stroke="#a97243" fill="none" stroke-width="2.3">'+rings+'</g>'+
    '<text x="164" y="54" font-size="26" font-weight="650" fill="#183743">半径 '+exactText(radius)+' cm · '+turns+' 匝</text>'+
    '<rect data-ind-facing-pole x="'+d+'" y="'+top+'" width="'+half+'" height="'+(2*unit)+'" rx="3" fill="'+left+'"/>'+
    '<rect data-ind-far-pole x="'+(d+half)+'" y="'+top+'" width="'+half+'" height="'+(2*unit)+'" rx="3" fill="'+right+'"/>'+
    '<g fill="#fff" font-size="22" text-anchor="middle" dominant-baseline="central"><text x="'+(d+half/2)+'" y="'+cy+'">'+(polarity===1?'N':'S')+'</text><text x="'+(d+half*1.5)+'" y="'+cy+'">'+(polarity===1?'S':'N')+'</text></g>'+
    '<path d="M'+ox+' 212V222H'+d+'V212" fill="none" stroke="#566c75" stroke-width="1.8"/>'+
    '<text x="'+((ox+d)/2)+'" y="244" text-anchor="middle" font-size="25" fill="#214552">'+exactText(distance)+' cm</text>';
  $('flat-svg').setAttribute('aria-label','线圈轴距 '+exactText(distance)+' 厘米，'+(polarity===1?'N':'S')+'极朝向线圈。线圈半径 '+exactText(radius)+' 厘米，'+turns+' 匝，匝数线条为示意。');
}
function queue(){if(!disposed&&!drawId)drawId=requestAnimationFrame(draw);}
function pause3D(){
  if(!stage||gpuPaused||disposed)return;
  gpuPaused=true;painted=null;cancelPointers();queue();
}
function drop3D(){
  painted=null;cancelPointers();
  const lastStage=stage;stage=null;gpuPaused=false;
  try{lastStage?.destroy();}catch(_){}
  queue();
}
function renderFailed(){
  if(stage?.contextAvailable?.()===false)pause3D();
  else drop3D();
}
function closeWindingNote(turns){
  // The rail plate is outside the coil close-up. Explain the same physical
  // packs here, from the very grouping that the 3D conductor uses.
  const g=globalThis.InductionStage?.windingGrouping?.(turns);
  if(!g)return '拖空处，从不同方向看线圈。';
  const {full,perGroup,remainder}=g;
  if(!full)return '绕组示意：1 组代表 '+remainder+' 匝';
  return '绕组示意：'+full+' 组 × '+perGroup+' 匝'+(remainder?'，末组 '+remainder+' 匝':'');
}
// A comparison close-up has a physical field in centimetres. Shrinking
// the coil must not magnify it automatically; a larger coil may widen the
// field enough to restore its original full teaching envelope.
function coilFrame(rig,radius){
  const nominal=globalThis.InductionStage?.coilSpanFor?.(radius);
  if(!Number.isFinite(nominal)||nominal<=0)return rig;
  if(!Number.isFinite(rig.coilSpan)||!Number.isFinite(rig.coilRadius)||!Number.isFinite(rig.coilMaxSpan))
    return {...rig,coilRadius:radius,coilSpan:nominal/Math.max(.76,Math.min(2.45,zoom)),coilMaxSpan:nominal/.76};
  if(radius===rig.coilRadius)return rig;
  // The existing winding/holder and raised radius-pointer envelope must
  // still fit through an ordinary 360-degree view. Do not enlarge merely
  // because a modestly larger coil changes its old padded auto-fit.
  const envelope=globalThis.InductionStage?.coilEnvelopeFor?.(radius)??nominal;
  return {...rig,coilRadius:radius,coilSpan:radius>rig.coilRadius&&rig.coilSpan<envelope?Math.max(rig.coilSpan,nominal):rig.coilSpan,
    coilMaxSpan:Math.max(rig.coilMaxSpan,nominal/.76)};
}
function draw(){
  drawId=0;painted=null;if(disposed||pageAway||document.hidden)return;
  if(owns3D()&&stage.contextAvailable?.()===false)pause3D();
  const available=owns3D(),fallback=!available||view==='front', meter=!fallback&&!!meterReturn, close=!fallback&&!meter&&focusCoil, ruler=!fallback&&!meter&&focusRuler, a=O.angles(camera);
  canvas.hidden=fallback;flat.hidden=!fallback;stageBox.dataset.view=fallback?'data':meter?'meter':ruler?'ruler':'orbit';
  $('orbit').disabled=!available;$('view-reset').disabled=!available;$('field').disabled=fallback;
  $('coil-close').disabled=$('ruler-close').disabled=$('meter-close').disabled=!available||!!hand;
  $('orbit').setAttribute('aria-pressed',String(!fallback&&!close&&!ruler&&!meter));$('front').setAttribute('aria-pressed',String(fallback));
  $('coil-close').setAttribute('aria-pressed',String(close));$('ruler-close').setAttribute('aria-pressed',String(ruler));$('meter-close').setAttribute('aria-pressed',String(meter));
  if(ruler)stageBox.setAttribute('aria-label','刻尺近看。拖动实际滑座沿轴移动，Esc 返回原视角。');
  else if(meter)stageBox.setAttribute('aria-label','表针近看。用靠近、远离观察，点表盘或按 Esc 返回原视角。');
  else if(stageBox.getAttribute('aria-label')!==baseViewLabel)stageBox.setAttribute('aria-label',baseViewLabel);
  say('angle',fallback?'正面读数':meter?'表针近看':ruler?'正面刻尺近看':Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°');
  const fieldKey=!fallback&&!ruler&&!meter&&$('field').checked?'孔中心箭头是磁场方向，不是表针方向。':'';
  say('view-note',fieldKey+(!available?'3D 不可用，仍可改参数和记录。':fallback?'用「靠近」「远离」移动磁铁。':meter?'用靠近、远离观察表针；点表盘或 Esc 返回。':ruler?'拖滑座移动，松手后刻尺重新居中。':close?closeWindingNote(live.params.turns)+' · 半径标记 '+exactText(live.params.radius)+' cm':'拖动侧面的握柄或磁铁，拖空处转视角。'));
  if(fallback){canvas.style.visibility='';renderFlat();}
  else try{
    const drawCamera=close?coilFrame(camera,live.params.radius):camera;
    const ok=stage.render({result:live,camera:{...drawCamera,zoom,...(meter?{meterSide}:ruler?{rulerAnchor:hand?.rulerAnchor??live.params.distance}:{})},view:meter?'meter':ruler?'ruler':close?'coil':'orbit',showField:$('field').checked});
    if(ok===false)renderFailed();
    else if(stage.hasPresented?.(live)===true){
      canvas.style.visibility='';camera=drawCamera;
      painted={live,camera,zoom,view,focusCoil,focusRuler,meterReturn,field:$('field').checked,rect:meterRect()};
    }else{
      // Hide only the previous apparatus image, not the live calculation
      // or its layout. A later actual frame reveals the same renderer.
      canvas.style.visibility='hidden';
      if(pointers.size||hand||meterTap)cancelPointers();
    }
  }catch(_){renderFailed();}
  const key=JSON.stringify([live.params,live.effectiveSpeed,heldTick,history.length,history.at(-1)?.time,history.at(-1)?.result?.reading,$('theory').checked,$('graph').clientWidth]);
  if(key!==graphKey){graphKey=key;E?.render($('graph'),{result:live,history,showTheory:$('theory').checked});}
  return fallback?$('flat-svg'):painted?.live===live&&stage?.hasPresented?.(live)===true?canvas:null;
}
function apply(next,reset=false){
  const q=C.solve(next);
  for(const k of keys)$(k).removeAttribute('aria-invalid');
  if(!q.ok){
    dirty=true;
    if(keys.includes(q.field)){$(q.field).setAttribute('aria-invalid','true');$(q.field).focus();}
    tell((q.message??'请检查参数。')+' 未应用，仍在上一组。',true);panel();return false;
  }
  const previous=C.validate(raw);
  // Equal decimal settings are not a new physical observation. Keep the
  // current magnet, sampled curve and stationary/blocked state in place.
  if(!reset&&previous.ok&&C.sameSettings(previous.params,q.params)){
    raw={...next};dirty=false;
    tell('参数未变，保留当前观察。');panel();queue();return true;
  }
  // The configured replay origin is not the current magnet position.
  // Only a genuinely different origin (or explicit reset) repositions it.
  const reposition=reset||!previous.ok||!C.sameSettings(previous.params,q.params,'distance');
  const stationary=C.solve({...next,distance:reposition?next.distance:live.params.distance,speed:'0'});
  if(!stationary.ok)return false;
  // Geometry/placement is newly committed, but the old visible face is
  // not authority for a new direct observation. A pending tap cannot carry
  // across this boundary even if a later real frame is delivered before up.
  if(meterTap)cancelPointers();painted=null;
  raw={...next};dirty=false;live=stationary;history=[];heldTick=null;
  if(reset)sync();
  tell(reposition?'已放在设定轴距，尚未运动。':'新设置已应用，磁铁留在当前轴距，实际速度为 0。');
  panel();queue();return true;
}
$('form').addEventListener('submit',e=>{e.preventDefault();if(dirty&&!play&&!hand)apply(Object.fromEntries(keys.map(k=>[k,$(k).value])));});
for(const k of keys)$(k).addEventListener('input',()=>{if(play||hand)return;dirty=true;$(k).removeAttribute('aria-invalid');tell('有参数未应用，当前图和读数仍属于上一组。');panel();});
$('reset').addEventListener('click',()=>{if(!play&&!hand)apply(configuration(),true);});
function append(t,q,boundaryEstimate){
  if(!Number.isFinite(t)||t<0||!q?.ok)return;
  const last=history.at(-1);
  if(!last||t>last.time)history.push({time:t,result:q,...(boundaryEstimate?{boundaryEstimate}: {})});
  else if(t===last.time&&(last.result.status!==q.status||last.result.effectiveSpeed!==q.effectiveSpeed||last.result.reading!==q.reading))
    history.push({time:t,result:q});
  if(history.length>400)history=history.slice(-400);
}
function preContactEstimate(input,stop,time){
  if(!stop.motion?.stoppedAt||!(stop.motion.elapsed>0))return;
  const half=stop.motion.elapsed/2,midTime=time-half,mid=C.advance(input,half);
  if(midTime>=0&&midTime<time&&mid.ok&&mid.status==='moving')return {time:midTime,result:mid};
}
function finish(t,message,q=live,boundaryEstimate){
  // A queued replay may have a different origin (including t=0).
  // Until it presents, stop the held sample on its own time axis.
  const stopHeld=play?.start===null&&heldTick!==null&&q.status==='moving';
  if(stopHeld)t=q.motion.elapsed;
  heldTick=null;
  const sawMotionFrame=!play||play.start!==null;
  cancelAnimationFrame(anim);anim=0;play=null;
  if(sawMotionFrame||stopHeld){
    if(q.status==='blocked')live=q;
    else{
      const stationary=C.solve({...q.params,speed:0});
      live=stationary.ok?stationary:q;
    }
    append(t,live,boundaryEstimate);
  }
  tell(message);panel();queue();
}
function drawPlaybackFrame(){
  // tick already runs inside RAF. Queueing again would show next-sample
  // readouts before the magnet, needle and plot from that same sample.
  if(drawId)cancelAnimationFrame(drawId);
  return draw();
}
function tick(now){
  if(!play)return;
  const first=play.start===null, start=first?now:play.start;
  const t=Math.min(2.5,(now-start)/1000);
  const next=C.advance(play.input,t);
  if(!next.ok){finish(play.at,'运动未能继续，保留到这一步。');drawPlaybackFrame();return;}
  if(first){
    play.start=start;heldTick=null;
    // Replace only when the first valid new observation commits. A Stop
    // or window blur before this callback leaves the observed run intact.
    if(play.replace)history=[];
  }
  const at=play.base+(next.motion?.stoppedAt?next.motion.elapsed:t);
  if(next.motion?.stoppedAt){
    // No drawing frame sampled the displaced magnet before the stop. Use
    // the same separate (non-sampled) model point as the hand-driven stroke.
    const estimate=!first&&play.at===play.base&&live.status==='moving'&&next.params.distance!==live.params.distance
      ?preContactEstimate(play.input,next,at):undefined;
    finish(at,'到达轴距边界，磁铁已停。读数回到 0。',next,estimate);drawPlaybackFrame();return;
  }
  live=next;play.at=at;append(at,live);
  if(t>=2.5){finish(at,'本轮观察结束，磁铁停在此处；再次开始会回到设定的起点。');drawPlaybackFrame();return;}
  panel();drawPlaybackFrame();
  anim=requestAnimationFrame(tick);
}
function run(input,{replace=false,direction=0}={}){
  if(dirty||hand)return;
  if(play)finish(play.at,'磁铁停住。');
  const start=C.solve(input);if(!start.ok)return;
  const base=replace?0:(history.at(-1)?.time??0);
  if(start.status==='blocked'||start.status==='still'){
    if(replace)history=[];
    live=start;heldTick=null;
    append(base,start);
    tell(start.status==='blocked'?'磁铁到达轴距边界，请反向移动。':'设定速度是 0；磁铁未移动。');
    panel();queue();return;
  }
  // The quick buttons are intentional motion, even with optional animations
  // reduced. The classic "replay setup" path can still generate nonmoving data.
  if(replace&&motionPreference.matches){
    history=[];
    live=start;append(base,start);
    const next=C.advance(input,2.5);
    if(next.ok){
      const end=next.motion?.stoppedAt?next.motion.elapsed:2.5;
      for(let i=1;i<49;i++){
        const time=end*i/49,x=C.advance(input,time);
        if(x.ok)append(base+time,x);
      }
      finish(base+end,'已生成本次观察记录；磁铁停在最后位置。',next);
    }else finish(base,'本次无法开始，保留起点。',start);
    return;
  }
  // The first delivered tick presents and records the new direction. Until
  // then, Stop or Save must refer to the sample the teacher already saw.
  play={start:null,at:base,base,input,direction,replace};
  tell(start.effectiveSpeed<0?'磁铁正在靠近。':'磁铁正在远离。');panel();queue();anim=requestAnimationFrame(tick);
}
// Use the same validated trajectory as continuous playback. Re-evaluate
// at integer tenths from the configured origin, never from a rounded display.
function freezeAt(tick){
  if(dirty||play||hand||pageAway||document.hidden||disposed||tick>25)return;
  if(tick!==0&&(heldTick===null||tick!==heldTick+1||live.status!=='moving'))return;
  const sample=C.advance(raw,tick/10);
  if(!sample.ok)return;
  cancelPointers();
  if(tick===0)history=[];
  heldTick=tick;live=sample;
  append(sample.motion.elapsed,sample);
  panel();drawPlaybackFrame();
}
$('freeze').addEventListener('click',()=>freezeAt(0));
$('step').addEventListener('click',()=>{if(heldTick!==null)freezeAt(heldTick+1);});
$('start').addEventListener('click',()=>{if(!play)run(raw,{replace:true});});
for(const [id,direction] of [['near',-1],['far',1]])$(id).addEventListener('click',()=>{
   if(!hand&&play?.direction!==direction)run({...raw,distance:live.params.distance,speed:direction*5},{direction});
});
$('stop').addEventListener('click',()=>{
  if(hand)cancelPointers();
  else if(play)finish(play.at,'磁铁停在当前位置。磁通链可以非零，感应读数回到 0。');
  else if(heldTick!==null)finish(live.motion.elapsed,'停止运动，感应读数回到 0。');
});
$('clear-history').addEventListener('click',()=>{if(!play&&!hand){history=[];tell('已清空本次曲线；保存的观察记录仍在。');panel();queue();}});
function journal(){
 const body=$('records');body.replaceChildren();for(const record of rows){const tr=document.createElement('tr');for(const col of record){const td=document.createElement('td');td.textContent=col;tr.append(td);}body.append(tr);}
}
function measurable(el){
 if(!el||el.hidden||el.style?.visibility==='hidden')return false;
 const rect=el.getBoundingClientRect();
 return rect.width>0&&rect.height>0;
}
$('save').addEventListener('click',()=>{
 if(dirty)return;
 // A Stop/Apply event can commit a sample before the scheduled paint. Draw
 // that same sample now, without ticking transport, before archiving it.
 if(disposed||pageAway||document.hidden||!measurable(stageBox)||!measurable(drawPlaybackFrame())){
   say('save-note','未记录：请先显示实验画面，再记录这一刻。'+(rows.length===NOTEBOOK_LIMIT?FULL_NOTEBOOK:''));return;
 }
 const p=live.params;rows.unshift([p.polarity===1?'N 极':'S 极',exactText(p.distance)+' cm',exactText(live.effectiveSpeed)+' cm/s',String(p.turns),exactText(p.radius)+' cm',exactText(live.linkedFlux),exactText(live.reading)]);
 const replaced=rows.length>NOTEBOOK_LIMIT;
 if(replaced)rows.pop();journal();
 say('save-note',replaced?'已记录这一刻，已替换最早一条。':rows.length===NOTEBOOK_LIMIT?'已记录这一刻；'+FULL_NOTEBOOK:'已记录这一刻。');
});
$('jump').addEventListener('click',()=>{$('settings').open=true;});
$('theory').addEventListener('change',queue);
$('field').addEventListener('change',()=>{cancelPointers();queue();});
$('graph').closest('.evidence')?.addEventListener('toggle',queue);
const turn=(x,y)=>{camera=O.turn(camera,x,y);queue();};
const scale=z=>{
  if(focusCoil&&!focusRuler&&!meterReturn&&view==='orbit'&&Number.isFinite(z)&&z>0){
    const nominal=globalThis.InductionStage?.coilSpanFor?.(live.params.radius);
    if(Number.isFinite(nominal)&&nominal>0){
      const rig=coilFrame(camera,live.params.radius),span=rig.coilSpan;
      // Keep the session's previous physical zoom-out limit, not a moving
      // limit derived from the current (smaller) winding. Plus and minus
      // remain reciprocal until a real limit is reached, and the current
      // smaller winding can still reach its original close range.
      const next=Math.max(Math.min(span,nominal/2.45),Math.min(rig.coilMaxSpan,span/z));
      camera=next===span?rig:{...rig,coilSpan:next};queue();return;
    }
  }
  zoom=Math.min(2.45,Math.max(.74,zoom*z));queue();
};
const distance=()=>{const p=[...pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
const point=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function handRest(h){
  if(live.status!=='moving')return false;
  live=C.solve({...live.params,speed:0});
  append(h?.last??history.at(-1)?.time??0,live);
  tell('磁铁停住。');panel();queue();return true;
}
function discardHand(){
  const h=hand;if(!h)return;
  hand=null;if(handFrame){cancelAnimationFrame(handFrame);handFrame=0;}
  handRest(h);panel();if(focusRuler)queue();
}
function release(id){
  try{if(stageBox.hasPointerCapture?.(id)!==false)stageBox.releasePointerCapture?.(id);}
  catch(_){}
}
function cancelPointers(){
  meterTap=null;meterEpoch++;discardHand();
  const ids=[...pointers.keys()];pointers.clear();delete stageBox.dataset.gesture;
  ids.forEach(release);
}
function takeHandSample(h,now,released=false){
  if(!h.delta)return false;
  // A released stroke, or one already held still, ended at its last accepted
  // axial move. A late release/paint is not time spent moving the magnet.
  if(released||now-h.lastChanged>=HOLD_MS){
    now=h.lastChanged;
    // No elapsed movement sample means no physically inferable pulse.
    if(now<=h.sample){h.delta=0;return false;}
  }
  const dt=(now-h.sample)/1000;
  if(!(dt>0))return false;
  const velocity=clamp(h.delta/dt,...C.limits.speed),t=h.base+(now-h.origin)/1000;
  h.delta=0;
  const start={...live.params,speed:velocity},step=C.advance(start,Math.min(60,dt));
  const priorSample=h.sample;h.sample=now;
  if(!step.ok||step.params.distance===live.params.distance&&step.status===live.status)return false;
  h.last=step.motion?.stoppedAt?Math.min(t,h.base+(priorSample-h.origin)/1000+step.motion.elapsed):t;
  const boundaryEstimate=step.params.distance!==live.params.distance?preContactEstimate(start,step,h.last):undefined;
  live=step;append(h.last,live,boundaryEstimate);
  tell(step.status==='blocked'?'磁铁到达轴距边界，请反向移动。':step.effectiveSpeed<0?'磁铁正在靠近。':'磁铁正在远离。');
  return true;
}
function sampleHand(now){
  handFrame=0;
  const h=hand;if(!h)return;
  if(stageBox.hasPointerCapture?.(h.id)!==true){cancelPointers();return;}
  const changed=h.started&&takeHandSample(h,now);
  let rested=false;
  if(now-h.lastChanged>=HOLD_MS){
    if(h.started)rested=handRest(h);
    // Observe the same position while held, without appending or painting.
    // The next real motion is sampled from this recent stationary observation,
    // not averaged over the classroom pause. The plot keeps its original clock.
    h.sample=now;
  }
  handFrame=requestAnimationFrame(sampleHand);
  if(changed||rested){
    if(!rested)panel();
    // Both motion and the first held-zero frame show the same model, graph and readout.
    if(drawId)cancelAnimationFrame(drawId);
    draw();
  }
}
function handOwns(h,e,up=false){
  return h&&e.pointerId===h.id&&e.pointerType===h.pointerType&&e.isPrimary===true&&Number.isFinite(e.timeStamp)&&
    !e.ctrlKey&&!e.metaKey&&!e.altKey&&e.timeStamp>=h.time&&stageBox.hasPointerCapture?.(h.id)===true&&
    (up?e.button===0&&e.buttons===0:e.buttons===1&&[-1,0].includes(e.button));
}
function handBatchOwns(h,e,up=false){
  if(typeof e.getCoalescedEvents!=='function')return true;
  let batch;try{batch=e.getCoalescedEvents();}catch(_){return false;}
  if(!Array.isArray(batch))return false;
  let previous=h.time;
  for(const sample of batch){
    if(!sample||sample.pointerId!==h.id||sample.pointerType!==h.pointerType||sample.isPrimary!==true||
      !Number.isFinite(sample.timeStamp)||sample.timeStamp<previous||sample.timeStamp>e.timeStamp||
      !point(sample)||sample.ctrlKey||sample.metaKey||sample.altKey)return false;
    // Coalesced moves precede the current event. An optional terminal
    // sample must describe this exact primary release, never a new move.
    const final=up&&sample.timeStamp===e.timeStamp&&sample.clientX===e.clientX&&sample.clientY===e.clientY&&sample.button===0&&sample.buttons===0;
    if(!final&&(sample.buttons!==1||![-1,0].includes(sample.button)))return false;
    previous=sample.timeStamp;
  }
  return true;
}
function meterRect(){const r=canvas.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?[r.left,r.top,r.width,r.height]:null;}
function meterFrame(){
 const r=meterRect(),b=painted?.rect;
 if(pageAway||canvas.hidden||canvas.style.visibility==='hidden'||document.hidden||!r||!b||!r.every((x,i)=>Math.abs(x-b[i])<.5)){painted=null;return false;}
 return painted.camera===camera&&painted.zoom===zoom&&painted.view===view&&painted.focusCoil===focusCoil&&painted.focusRuler===focusRuler&&painted.meterReturn===meterReturn&&owns3D();
}
function meterTapOwns(t,e,up=false){return t&&e.pointerType===t.kind&&e.isPrimary===true&&Number.isFinite(e.timeStamp)&&e.timeStamp>=t.time&&stageBox.hasPointerCapture?.(e.pointerId)===true&&
  (up?e.buttons===0&&e.button===0:e.buttons===1&&[-1,0].includes(e.button));}
// A physical dial tap is an entire short held path, not just two nearby
// endpoints. A real ordered drag may leave and return in one browser event.
function meterTapPath(t,e,up=false){
  if(!meterTapOwns(t,e,up)||e.pointerId!==t.id||!point(e)||e.ctrlKey||e.metaKey||e.altKey)return null;
  let batch;try{batch=e.getCoalescedEvents?.()??[];}catch(_){return null;}
  if(!Array.isArray(batch))return null;
  let previous=t.time,swept=false,held=null;
  const threshold=t.kind==='touch'?6:4;
  const observe=s=>{held=s;if(Math.hypot(s.clientX-t.x,s.clientY-t.y)>=threshold)swept=true;};
  for(let i=0;i<batch.length;i++){
    const s=batch[i],release=up&&i===batch.length-1&&s?.timeStamp===e.timeStamp&&s.clientX===e.clientX&&
      s.clientY===e.clientY&&s.button===0&&s.buttons===0;
    if(!s||s.pointerId!==t.id||s.pointerType!==t.kind||s.isPrimary!==true||!point(s)||
      s.ctrlKey||s.metaKey||s.altKey||!Number.isFinite(s.timeStamp)||s.timeStamp<previous||s.timeStamp>e.timeStamp||
      (!release&&(s.buttons!==1||![-1,0].includes(s.button))))return null;
    previous=s.timeStamp;if(!release)observe(s);
  }
  // A release position alone is not an observed drag sample.
  if(!up)observe(e);
  return {swept,held};
}
stageBox.addEventListener('pointerdown',e=>{
  if(pageAway||document.hidden||view!=='orbit'||!owns3D()||!point(e)||!Number.isFinite(e.pointerId)||
    pointers.has(e.pointerId)||pointers.size>=2||e.button!==0||e.ctrlKey||e.metaKey||e.altKey)return;
  // Do not give an unseen contact the first new physical carriage lease.
  // A fresh frame after a dropped submission can restore later contacts.
  if(!painted||painted.live!==live||stage.hasPresented?.(live)!==true||canvas.style.visibility==='hidden'){queue();return;}
  if(painted.focusRuler!==focusRuler||painted.meterReturn!==meterReturn)return;
  if((focusRuler||meterReturn)&&pointers.size){cancelPointers();return;}
  if(pointers.size&&e.pointerType!=='touch')return;
  try{
    stageBox.setPointerCapture(e.pointerId);
    if(stageBox.hasPointerCapture?.(e.pointerId)===false)return;
  }catch(_){return;}
  stageBox.focus({preventScroll:true});
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
    meterTap=null;discardHand();stageBox.dataset.gesture='pinch';e.preventDefault();return;
  }
  const valid=painted?.live===live&&painted.camera===camera&&painted.zoom===zoom&&painted.focusRuler===focusRuler&&painted.field===$('field').checked;
  const grip=!meterReturn&&!dirty&&valid?stage.grip?.(e.clientX,e.clientY):null;
  // Short deliberate contact with the real dial; a drag starting there
  // still orbits the normal bench. No interaction is granted by a rectangle.
  const face=!grip&&!focusRuler&&meterFrame()?stage.meterFace?.(e.clientX,e.clientY):null;
  if((face===1||face===-1)&&e.isPrimary===true&&e.buttons===1&&Number.isFinite(e.timeStamp)&&stageBox.hasPointerCapture?.(e.pointerId)===true){
    meterTap={id:e.pointerId,kind:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,face,epoch:meterEpoch,close:meterReturn,cam:camera};
    if(!meterReturn)stageBox.dataset.gesture='orbit';e.preventDefault();return;
  }
  if(meterReturn){pointers.delete(e.pointerId);release(e.pointerId);return;}
  if(focusRuler&&!grip){pointers.delete(e.pointerId);release(e.pointerId);return;}
  if(grip){
    if(e.isPrimary!==true||e.buttons!==1||!Number.isFinite(e.timeStamp)||stageBox.hasPointerCapture?.(e.pointerId)!==true){cancelPointers();return;}
    const rulerAnchor=focusRuler?painted.live.params.distance:null;
    if(play)finish(play.at,'磁铁停住，改为手动。');
    if(heldTick!==null)finish(live.motion.elapsed,'从定格位置开始手动移动。');
    const m=performance.now();
    hand={...grip,rulerAnchor,id:e.pointerId,pointerType:e.pointerType,time:e.timeStamp,prevX:e.clientX,prevY:e.clientY,delta:0,
      origin:m,sample:m,lastChanged:m,base:history.at(-1)?.time??0,started:false,
      threshold:e.pointerType==='touch'?3:2,last:null};
    stageBox.dataset.gesture='magnet';panel();
    handFrame=requestAnimationFrame(sampleHand);
  }else stageBox.dataset.gesture='orbit';
  e.preventDefault();
});
stageBox.addEventListener('pointermove',e=>{
  const prev=pointers.get(e.pointerId);if(!prev||!point(e))return;
  if(meterTap?.id===e.pointerId){
    const m=meterTap,path=meterTapPath(m,e);if(!path||!meterFrame()){cancelPointers();return;}
    m.time=e.timeStamp;if(!path.swept)return;
    meterTap=null;if(meterReturn){cancelPointers();return;}
  }
  const d=distance();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){if(d>5)scale(distance()/d);return;}
  if(hand?.id===e.pointerId){
    const h=hand;
    if(!handOwns(h,e)||!handBatchOwns(h,e)){cancelPointers();return;}
    h.time=e.timeStamp;
    const mag=h.ax*h.ax+h.ay*h.ay,
      along=((e.clientX-h.prevX)*h.ax+(e.clientY-h.prevY)*h.ay)/mag;
    // Track real along-axis displacement, not subpixel noise from an
    // almost perpendicular motion. The next sample keeps accumulating from
    // the previous accepted point, so a deliberate slow drag still moves.
    if(!Number.isFinite(along)||Math.abs(along)*Math.sqrt(mag)<(h.started ? .18 : h.threshold))return;
    h.started=true;h.delta+=along;h.prevX=e.clientX;h.prevY=e.clientY;h.lastChanged=performance.now();
    return;
  }
  turn((prev.x-e.clientX)*.5,(prev.y-e.clientY)*.4);
});
for(const t of ['pointerup','pointercancel','lostpointercapture'])stageBox.addEventListener(t,e=>{
  if(!pointers.has(e.pointerId))return;
  if(t!=='pointerup'){cancelPointers();return;}
  if(meterTap?.id===e.pointerId){
    const m=meterTap;meterTap=null;
    const path=meterTapPath(m,e,true),current=path&&meterFrame(),owner=m.epoch===meterEpoch&&meterReturn===m.close&&camera===m.cam;
    const accepted=current&&owner&&!path.swept&&Math.hypot(e.clientX-m.x,e.clientY-m.y)<(m.kind==='touch'?6:4)&&stage.meterFace?.(e.clientX,e.clientY)===m.face;
    // As on ordinary separated moves, a swept full-bench contact orbits
    // from the original tap point to the last actual held sample. A close
    // instrument stays put; neither turns a drag or a release into a tap.
    if(current&&owner&&path.swept&&!m.close&&path.held)turn((m.x-path.held.clientX)*.5,(m.y-path.held.clientY)*.4);
    pointers.delete(e.pointerId);delete stageBox.dataset.gesture;release(e.pointerId);
    if(accepted&&m.epoch===meterEpoch&&meterReturn===m.close&&camera===m.cam&&meterFrame())toggleMeter(m.face);
    return;
  }
  pointers.delete(e.pointerId);
  if(hand?.id===e.pointerId){
    if(!handOwns(hand,e,true)||!handBatchOwns(hand,e,true)){cancelPointers();release(e.pointerId);return;}
    // A captured move immediately followed by release may precede the RAF;
    // consume the observed position, never the release event's coordinates.
    const changed=takeHandSample(hand,performance.now(),true);
    discardHand();if(changed)queue();
  }
  release(e.pointerId);
  if(!pointers.size)delete stageBox.dataset.gesture;
  else stageBox.dataset.gesture='orbit';
});
function suspend(){
  cancelPointers();
  if(play)finish(play.at,'视窗离开，磁铁停在最后观察的位置。');
}
stageBox.addEventListener('blur',cancelPointers);
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else queue();});
stageBox.addEventListener('wheel',e=>{
  if(view==='orbit'&&!focusRuler&&!meterReturn&&owns3D()&&!pointers.size&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    e.preventDefault();scale(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));
  }
},{passive:false});
stageBox.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&hand&&!e.ctrlKey&&!e.metaKey&&!e.altKey){cancelPointers();e.preventDefault();return;}
 if(!owns3D()||view!=='orbit'||pointers.size||e.ctrlKey||e.metaKey||e.altKey)return;
 if(meterReturn){if(e.key==='Escape'||e.key==='Home'){leaveMeter();queue();e.preventDefault();}return;}
 if(focusRuler){if(e.key==='Escape'||e.key==='Home'){leaveRuler();queue();e.preventDefault();}return;}
 const n=e.shiftKey?30:15;
 if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);else if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);else if(e.key==='+'||e.key==='=')scale(1.12);else if(e.key==='-')scale(1/1.12);else if(e.key==='Home'){restoreBench();queue();}else return;e.preventDefault();
});
function leaveRuler(){
 if(!focusRuler)return;
 focusRuler=false;
 if(rulerReturn){({view,focusCoil,camera,zoom}=rulerReturn);rulerReturn=null;}
}
function leaveMeter(){
 if(!meterReturn)return;
 ({view,focusCoil,focusRuler,rulerReturn,camera,zoom}=meterReturn);meterReturn=null;
}
function toggleMeter(side){
 if(!owns3D()||hand||pointers.size)return;
 if(meterReturn)leaveMeter();else{
   meterReturn={view,focusCoil,focusRuler,rulerReturn,camera,zoom};meterSide=side===-1?-1:1;
   view='orbit';focusCoil=false;focusRuler=false;
 }
 queue();
}
$('meter-close').addEventListener('click',()=>{
 if(!owns3D()||hand||pointers.size)return;
 toggleMeter(focusRuler?1:Math.cos(O.angles(camera).azimuth*Math.PI/180)>=0?1:-1);
});
function restoreBench(){leaveMeter();leaveRuler();focusCoil=false;camera=home();zoom=1;}
$('orbit').addEventListener('click',()=>{if(owns3D()){cancelPointers();leaveMeter();leaveRuler();if(focusCoil)restoreBench();view='orbit';queue();}});
$('coil-close').addEventListener('click',()=>{
 if(!owns3D()||hand||pointers.size)return;
 leaveMeter();leaveRuler();
 if(focusCoil&&view==='orbit')restoreBench();else{focusCoil=true;camera=coilView();zoom=1;}
 view='orbit';queue();
});
$('ruler-close').addEventListener('click',()=>{
 if(!owns3D()||hand||pointers.size)return;
 leaveMeter();if(focusRuler)leaveRuler();else{rulerReturn={view,focusCoil,camera,zoom};focusRuler=true;focusCoil=false;view='orbit';}
 queue();
});
$('front').addEventListener('click',()=>{cancelPointers();leaveMeter();leaveRuler();view='front';queue();});
$('view-reset').addEventListener('click',()=>{if(owns3D()){cancelPointers();restoreBench();queue();}});
canvas.addEventListener('webglcontextlost',e=>{
  if(!stage||disposed||e.isTrusted===false&&stage.contextAvailable?.()!==false)return;
  // Three restores the same renderer; keep the current camera and view
  // preference instead of disposing their still-recoverable scene.
  e.preventDefault();pause3D();
});
canvas.addEventListener('webglcontextrestored',e=>{
  if(!e.isTrusted||!stage||!gpuPaused||disposed||stage.contextAvailable?.()===false)return;
  gpuPaused=false;queue();
});
window.addEventListener('pagehide',e=>{
  pageAway=true;painted=null;
  if(e.persisted){suspend();return;}
  disposed=true;
  if(drawId)cancelAnimationFrame(drawId);drawId=0;
  if(anim)cancelAnimationFrame(anim);anim=0;play=null;
  drop3D();
});
window.addEventListener('pageshow',e=>{if(e.persisted){pageAway=false;queue();}});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch(_){tell('当前浏览器不允许页面全屏。',true);}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{cancelPointers();$('exit-full').hidden=!document.fullscreenElement;queue();});
function resized(){cancelPointers();painted=null;queue();}
if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe(stageBox);else window.addEventListener('resize',resized);
sync();panel();queue();
})();
