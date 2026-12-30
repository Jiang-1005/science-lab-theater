(() => {
  'use strict';
  const id=k=>document.getElementById('fm-'+k);
  const Core=globalThis.ForceMeterCore, Evidence=globalThis.ForceMeterEvidence, Zoom=globalThis.OpticsOrbit,Orbit=globalThis.BuoyancyOrbit;
  const node=id('viewport'),canvas=id('canvas'),svg=id('diagram'),lab=id('experiment');
  const note=id('status'),msg=id('read-feedback'),explain=id('explain'),proto={azimuth:345,elevation:10,zoom:1};
  const N=x=>Number(x).toFixed(1);
  const range={two:'0–2 N',five:'0–5 N'};
  if(!Core||!Evidence||!Orbit||!Zoom){note.textContent='测力计未加载完整，请重开这页。';return;}
  let state=Core.initial(),q=Core.solve(state),stage=null,view='orbit',camera={...Zoom.DEFAULT,...proto};
  let frame=0,drag=null,show=false,rows=[],parked=null,webglEpoch=0,viewBeforeLoss='orbit',presented=null,scaleClose=false;
  const pointers=new Map();
  let massViewBack=null,tagDown=null,tagTap=null,lastTagAction=null;
  function leaveMassView(){
    tagDown=tagTap=null;
    if(!massViewBack)return false;
    camera=massViewBack;massViewBack=null;presented=null;return true;
  }
  function toggleMassView(tag){
    if(!tag||!pageActive()||!stage||view!=='orbit'||drag||pointers.size)return false;
    if(!leaveMassView()){
      massViewBack=camera;
      camera={azimuth:tag.azimuth,elevation:6,zoom:1,massTag:tag};presented=null;
    }
    sync();queue();return true;
  }
  const tTime=e=>Number.isFinite(e.timeStamp)?e.timeStamp:performance.now();
  function beginTag(e){
    const end=()=>{tagDown=tagTap=null;};
    if(!pageActive()||view!=='orbit'||!stage||drag||pointers.size||e.isPrimary===false||e.button!==0||
       (Number.isFinite(e.buttons)&&e.buttons!==1)||e.ctrlKey||e.metaKey||e.altKey){end();return;}
    const tag=stage.tagAt?.(e.clientX,e.clientY,q,camera,selectedLoad());
    if(!tag){end();return;}
    tagDown={tag,owner:e.pointerId,source:e.pointerType||'mouse',x:e.clientX,y:e.clientY,time:tTime(e),
      q,camera,body:selectedLoad(),rect:zeroRect(),full:ownFullscreen()};
  }
  function collectTag(e){
    const d=tagDown;
    if(e?.type==='lostpointercapture'&&d?.owner===e.pointerId&&node.hasPointerCapture?.(d.owner))return null;
    if(!d){if(!e||e.type==='pointercancel')tagTap=null;return null;}
    if(!e||e.pointerId!==d.owner||e.type!=='pointerup'){tagDown=tagTap=null;return null;}
    tagDown=null;
    const end=tTime(e),r=zeroRect();
    if(e.isPrimary===false||e.button!==0||(Number.isFinite(e.buttons)&&e.buttons!==0)||
       d.q!==q||d.camera!==camera||d.full!==ownFullscreen()||d.body!==selectedLoad()||
       !d.rect||!r||d.rect.some((v,i)=>v!==r[i])||!pageActive()||
       end<d.time||end-d.time>390||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6){tagTap=null;return null;}
    const a=tagTap;
    if(a&&a.q===q&&a.camera===camera&&a.body===d.body&&a.tag.side===d.tag.side&&a.source===d.source&&
       a.full===d.full&&a.rect.every((v,i)=>v===r[i])&&end>=a.end&&end-a.end<=440&&Math.hypot(a.x-d.x,a.y-d.y)<=12){
      tagTap=null;return {tag:d.tag,q,camera,body:d.body,x:e.clientX,y:e.clientY,time:end};
    }
    tagTap={...d,end};return null;
  }
  let pageAway=false,pageEpoch=0;
  const pageActive=()=>!pageAway&&!document.hidden&&document.visibilityState!=='hidden'&&document.visibilityState!=='prerender';
  try{stage=globalThis.ForceMeterStage?.create(canvas)??null;}catch(_){}
  if(!stage)view='side';
  const surface=()=>stage&&view==='orbit'?canvas:svg;
  const ownFullscreen=()=>document.fullscreenElement===lab;
  const removing=()=>drag?.kind==='pickup'&&drag.remove===true;
  // D is the existing sub-division comparison specimen; the native label
  // and option key identify it without giving away its reference force.
  const selectedLoad=()=>id('load').value==='refD'?'force2_01':id('load').value;
  // An old backing buffer is not a visible pointer observation.
  const measurable=()=>{
    const r=surface()?.getBoundingClientRect?.();
    return !!r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
  };
  // A reading is certified only from the current actually submitted pose.
  // The pupil can still explore parallax, but not certify an edge-on or
  // cropped ruler whose count is not visible.
  function observed(){
    const valid=q.recordable&&!removing()&&presented?.q===q&&presented.surface===surface()&&presented.steady&&pageActive()&&measurable()&&
      (presented.surface!==canvas||presented.camera===camera&&presented.stage===stage&&stage?.presented?.(q,camera)===true);
    // The controller can reject before calling the stage (for example a
    // collapsed surface). Retire that old receipt here as well.
    if(!valid)presented=null;
    return valid;
  }
  const canRead=()=>observed()&&presented.risk!=='edge'&&presented.risk!=='cropped'&&presented.risk!=='occluded';
  function readout(){
    if(!q.recordable||!Number.isFinite(q.needle)||!Number.isFinite(q.estimate))return '';
    const steps=q.needle/q.division,near=Math.abs(steps-Math.round(steps))<1e-7;
    if(near)return '从 0 数 '+Math.round(steps)+' 小格，每小格 '+N(q.division)+' N，读数 '+N(q.estimate)+' N。';
    const low=Math.max(0,Math.floor(steps)*q.division),high=low+q.division;
    return '指针在 '+N(low)+' N 与 '+N(high)+' N 之间，约读 '+N(q.estimate)+' N。';
  }
  function noteFor(){
    if(q.overload)return [q.meter==='five'?'超过这只表的量程，已阻止挂接。请清除尝试，换较轻挂件。':'超过这只表的量程，已阻止挂接。先清除尝试，再试大量程。','caution'];
    if(q.offScale)return [q.loaded?'指针越过刻线。先取下挂件，检查空载零点和量程。':'空载指针越过刻线。用调零按钮把指针移回 0。','caution'];
    if(!q.calibrated)return [q.loaded?'先取下挂件，再把空载指针对到 0。':'先看空载指针，用上移或下移把它对到 0。','caution'];
    if(!q.loaded)return ['指针已对到 0。拿一个挂件，挂到测力计下方。','ready'];
    if(stage&&view==='orbit'){
      const risk=stage.readingRisk?.(q,camera);
      if(risk==='cropped')return ['零刻度或指针已不在画内。点「正面读针」再数格。','ready'];
      if(risk==='occluded')return ['台面挡住了刻度和针尖。转回表盘，或点「正面读针」。','caution'];
      if(risk==='edge')return ['这个角度看不清刻度。点「正面读针」再数格。','ready'];
      if(risk==='parallax'||Math.abs(Orbit.angles(camera).elevation)>=32)
        return ['斜看有视差。点「正面读针」再数格。','ready'];
    }
    return ['挂件已停稳。数一数，指针离 0 几个小格？','ready'];
  }
  function reword(element,words){if(element.textContent!==words)element.textContent=words;}
  function sync(){
    const ready=canRead();
    // Don't call a load steady until the corresponding pointer is drawn.
    if(removing()&&q.recordable){reword(note,'挂件移动中，松手后再读数。');note.dataset.tone='caution';}
    else if(q.recordable&&!measurable()){reword(note,'画面暂不可见，恢复后再读数。');note.dataset.tone='caution';}
    else if(!q.recordable||observed()){const [t,tone]=noteFor();reword(note,t);note.dataset.tone=tone;}
    const step=q.overload?'load':(!q.calibrated||q.offScale)?'zero':ready?'read':'load';
    for(const k of ['zero','load','read'])if(k===step)id('step-'+k).setAttribute('aria-current','step');else id('step-'+k).removeAttribute('aria-current');
    id('meter').value=q.meter;id('meter').disabled=q.loaded;id('load').disabled=q.loaded;
    id('zero-minus').disabled=id('zero-plus').disabled=q.loaded;
    id('attach').disabled=q.loaded;
    id('detach').disabled=!q.loaded;
    reword(id('detach'),q.overload?'清除尝试':'取下');
    for(const k of ['read-input','check-reading','reveal'])id(k).disabled=!ready;
    id('reveal').checked=show&&ready;explain.hidden=!(show&&ready);
    if(!explain.hidden)reword(explain,readout());
    id('orbit').disabled=id('view-reset').disabled=!stage;
    id('orbit').setAttribute('aria-pressed',String(view==='orbit'));
    // The front button becomes a direct view action once the teacher is on the front.
    if(view==='side')id('side').removeAttribute('aria-pressed');else id('side').setAttribute('aria-pressed','false');
    reword(id('side'),view==='side'?(scaleClose?'返回整表':'近看刻度'):'正面读针');
    const actual=Orbit.angles(camera);
    reword(id('angle'),stage?(view==='orbit'?Math.round(actual.azimuth)%360+'° · 俯仰 '+Math.round(actual.elevation)+'°':scaleClose?'正面刻度近看':'固定正面'):scaleClose?'2D 刻度近看':'2D 正面');
    const physical=!!stage&&view==='orbit';canvas.hidden=!physical;svg.toggleAttribute('hidden',physical);
    const hint=id('hint');
    if(hint)reword(hint,physical?(massViewBack?'挂件铭牌 · 双击牌或按 Esc 返回':Math.abs(actual.elevation)>82?'拖画面环视 · 用按钮操作挂件':'拖挂件上钩 · 双击铭牌近看'):(scaleClose?'刻度近看 · 返回整表可拖动调零':stage?'固定正面 · 适合读针':'3D 未启用 · 正面可操作'));
    const label=physical?(massViewBack?'挂件铭牌近观。方向键环视；再次双击铭牌、按回车或 Esc 返回原机位。':'弹簧测力计观察台。拖画面或用方向键环视；挂件可拖到挂钩。双击可见的铭牌，或按回车近看。'):scaleClose?'弹簧测力计刻度近看。用选表、调零、挂上和取下按钮操作；返回整表或按 Esc 查看挂件及拖动调零。':'弹簧测力计正面。用选表、调零、挂上和取下按钮操作。';
    if(node.getAttribute('aria-label')!==label)node.setAttribute('aria-label',label);
  }
  function emit(){
    frame=0;
    if(drag?.kind==='pickup'&&!ownsPickup(drag))release();
    if(!pageActive())return;
    if(!measurable()){presented=null;sync();return;}
    const wasReady=canRead(),visit=pageEpoch;
    if(surface()===canvas){
      const owner=stage,requested=q,pose=camera,epoch=webglEpoch;
      let accepted=false;
      presented=null;
      try{accepted=owner.render({solution:requested,camera:pose,view,drag:drag?.kind==='pickup'?{gesture:drag,clientX:drag.x,clientY:drag.y,load:selectedLoad()}:null,selectedLoad:selectedLoad()})===true;}
      catch(_){if(owner===stage){try{owner.destroy();}catch(__){}stage=null;view='side';release();sync();}}
      // Only the same real current 3D submission may certify a reading.
      // Actual context-loss fallback can still paint the genuine fixed SVG.
      if(surface()===canvas&&(!accepted||owner!==stage||epoch!==webglEpoch||visit!==pageEpoch||!pageActive()||q!==requested||camera!==pose||
        owner.presented?.(requested,pose)!==true)){
        presented=null;sync();
        if(pageActive()&&q.recordable){reword(note,'当前画面未更新。点「正面读针」或复位视角后再读数。');note.dataset.tone='caution';}
        return;
      }
    }
    const delivered=surface();
    if(!pageActive()||visit!==pageEpoch||!measurable()){presented=null;sync();return;}
    if(delivered===svg)Evidence.render(svg,q,{showReading:false,interactiveZero:!q.loaded&&!scaleClose,scaleClose});
    if(!pageActive()||visit!==pageEpoch||!measurable()){presented=null;sync();return;}
    // A removal preview keeps the last static force, but no longer
    // depicts that hanging sample. It must not certify an observation.
    presented={q,surface:delivered,steady:!removing(),camera:delivered===canvas?camera:null,
      stage:delivered===canvas?stage:null,risk:delivered===canvas?stage?.readingRisk?.(q,camera):null};
    const ready=canRead();
    if(wasReady!==ready||id('read-input').disabled===ready)sync();
    else if(observed()&&stage&&view==='orbit'){
      // Camera-only changes must refresh the existing guidance after paint.
      const [t,tone]=noteFor();reword(note,t);note.dataset.tone=tone;
    }
  }
  function queue(){if(!frame&&pageActive())frame=requestAnimationFrame(emit);}
  function clearFeedback(){msg.hidden=true;id('read-input').value='';show=false;}
  function step(type,value){
    const next=Core.step(state,{type,value});
    if(next!==state){leaveMassView();state=next;q=Core.solve(state);clearFeedback();}
    sync();queue();
  }
  const zero=(n)=>step('trim',Math.round((q.trim+n*(q.trimStep??q.division))*10)/10);
  const attach=()=>{if(!q.loaded)step('load',selectedLoad());};
  const detach=()=>{if(q.loaded)step('load','empty');};
  function checkReading(e){
    e.preventDefault();
    if(!canRead()){sync();return;}
    const a=id('read-input').value.normalize('NFKC').trim().replace(/\s*N$/i,'');
    let words;
    if(!/^\d+(?:\.\d+)?$/.test(a)){words='填一个数字，按要求读到小数点后一位。不用输入单位。';msg.dataset.tone='caution';}
    else if(Math.abs(Number(a)-q.estimate)>1e-8){words='再找相邻的两条有数字的长线，看看中间每小格表示多少。';msg.dataset.tone='caution';}
    else {
      words='这次读对了。'+readout();msg.dataset.tone='ready';const title=id('load').selectedOptions[0]?.textContent??'挂件';
      const key=q.meter+'|'+q.load;rows=rows.filter(x=>x.key!==key);rows.push({key,title,range:range[q.meter],division:N(q.division),n:N(q.estimate),approx:Math.abs(q.needle/q.division-Math.round(q.needle/q.division))>=1e-7});
      id('log').replaceChildren(...rows.map(row=>{const li=document.createElement('li');li.textContent=row.title+' · '+row.range+' 表 · 每格 '+row.division+' N · '+(row.approx?'约 ':'')+row.n+' N';return li;}));
      id('journal').hidden=false;
    }
    reword(msg,words);msg.hidden=false;
  }
  function rotate(x,y){camera=Orbit.turn(camera,x,y);sync();queue();}
  function mode(next){leaveMassView();release();if(parked)viewBeforeLoss=next;view=stage?next:'side';scaleClose=false;sync();queue();}
  function setScaleClose(next){
    if(!pageActive()||view!=='side'||scaleClose===next)return;
    release();presented=null;scaleClose=next;sync();queue();
  }
  // The zero handle has one primary captured contact. An extra button in
  // any sample disqualifies the packet, including a seemingly ordinary end.
  const zeroSample=(d,s,ending=false)=>s?.pointerId===d.id&&s.pointerType===d.source&&
    ['mouse','pen','touch'].includes(d.source)&&s.isPrimary===true&&
    [s.clientX,s.clientY].every(Number.isFinite)&&
    (ending?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1));
  function zeroPacket(d,e,ending=false){
    if(!zeroSample(d,e,ending))return false;
    try{
      const samples=e.getCoalescedEvents?.()??[];
      return Array.isArray(samples)&&samples.every(s=>zeroSample(d,s,ending&&s?.button===0&&s.buttons===0&&
        s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY));
    }catch(_){return false;}
  }
  function start(e){
    beginTag(e);
    if(!pageActive()||e.button!==0||drag||pointers.size>=2)return;
    const p=[e.clientX,e.clientY],kind=view==='side'?(!scaleClose&&!q.loaded&&e.target.closest?.('[data-zero]')?'zero':null):stage&&!pointers.size?stage.pick?.(...p):null;
    if(kind==='pickup'&&(!q.loaded||q.attached)){
      if(e.isPrimary===false||Number.isFinite(e.buttons)&&e.buttons!==1)return;
      const rect=zeroRect();if(!rect)return;
      drag={id:e.pointerId,kind:'pickup',remove:!!q.attached,fullscreen:ownFullscreen(),x:p[0],y:p[1],
        source:e.pointerType,surface:surface(),rect,camera,state:q,specimen:selectedLoad()};
    }
    else if(kind==='zero'&&!q.loaded){
      const lease={id:e.pointerId,kind:'zero',x:p[0],y:p[1],anchor:p,originTrim:q.trim,detents:0,source:e.pointerType,surface:surface(),rect:zeroRect(),camera};
      if(!lease.rect||!zeroPacket(lease,e))return;
      drag=lease;
    }
    else if(view==='orbit'&&stage)pointers.set(e.pointerId,p);else return;
    try{node.focus({preventScroll:true});node.setPointerCapture(e.pointerId);}catch(_){}
    if(drag&&node.hasPointerCapture?.(e.pointerId)!==true){release();return;}
    node.classList.add('is-holding');
    if(removing())sync();
    e.preventDefault();queue();
  }
  function zeroRect(){
    const r=surface()?.getBoundingClientRect?.();
    return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0
      ?[r.left,r.top,r.width,r.height]:null;
  }
  // A weight is owned by its original visible projection and captured pointer.
  // A responsive layout or camera change can move a different target under a still hand.
  function ownsPickup(d,e,ending=false){
    const rect=zeroRect();
    if(!stage||view!=='orbit'||!pageActive()||d.surface!==surface()||!rect||!d.rect||
       !rect.every((n,i)=>n===d.rect[i])||camera!==d.camera||q!==d.state||selectedLoad()!==d.specimen||
       d.fullscreen!==ownFullscreen()||node.hasPointerCapture?.(d.id)!==true)return false;
    return !e||(e.pointerType===d.source&&e.isPrimary!==false&&[e.clientX,e.clientY].every(Number.isFinite)&&
      (ending?(!Number.isFinite(e.button)||e.button===0)&&(!Number.isFinite(e.buttons)||e.buttons===0):!Number.isFinite(e.buttons)||e.buttons===1));
  }
  // An accepted zero adjustment includes its final pointerup position.
  // Some touch drivers deliver only a coalesced move, or no move before
  // release. Use the same original detent coordinate in both cases, and
  // never calibrate a frame whose actual pointer or camera was lost.
  function applyZero(d,e,ending=false){
    const p=[e.clientX,e.clientY],rect=zeroRect();
    if(!pageActive()||q.loaded||d.surface!==surface()||!rect||!d.rect||
       !rect.every((n,i)=>n===d.rect[i])||(view==='orbit'&&camera!==d.camera)||
       node.hasPointerCapture?.(d.id)!==true||!zeroPacket(d,e,ending))return false;
    const raw=view==='side'?Evidence.zeroDelta?.(svg,d.anchor[1],p[1]):stage?.zeroDelta?.(...d.anchor,...p);
    if(!Number.isFinite(raw))return false;
    const n=Math.trunc(raw+Math.sign(raw)*1e-8);
    if(n!==d.detents){
      d.detents=n;
      step('trim',Math.round((d.originTrim+n*(q.trimStep??q.division))*10)/10);
    }
    d.x=p[0];d.y=p[1];return true;
  }
  function move(e){
    if(tagDown&&e.pointerId===tagDown.owner&&Math.hypot(e.clientX-tagDown.x,e.clientY-tagDown.y)>6)tagDown=tagTap=null;
    const p=[e.clientX,e.clientY];
    if(drag?.id===e.pointerId){
      if(drag.kind==='zero'){
        if(!applyZero(drag,e)){release();return;}
      }else{
        if(!ownsPickup(drag,e)){release();return;}
        drag.x=p[0];drag.y=p[1];
      }
      queue();e.preventDefault();return;
    }
    if(!pointers.has(e.pointerId))return;
    const prior=pointers.get(e.pointerId),other=[...pointers].find(([key])=>key!==e.pointerId)?.[1];
    if(other){const a=Math.hypot(prior[0]-other[0],prior[1]-other[1]),b=Math.hypot(p[0]-other[0],p[1]-other[1]);if(a>2){camera=Zoom.magnify(camera,b/a);queue();}}
    else rotate((p[0]-prior[0])*.5,(prior[1]-p[1])*.35);
    pointers.set(e.pointerId,p);e.preventDefault();
  }
  function release(e){
    // A view or focus handoff may happen before the browser's implicit pointerup release.
    const tagResult=collectTag(e);
    const relinquish=e?[]:[...pointers.keys(),...(drag?[drag.id]:[])];
    if(drag&&(!e||drag.id===e.pointerId)){
      const d=drag;
      if(e?.type==='lostpointercapture'&&node.hasPointerCapture?.(d.id))return;
      if(d.kind==='zero'&&e?.type==='pointerup')applyZero(d,e,true);
      const hit=e?.type==='pointerup'&&d.kind==='pickup'&&ownsPickup(d,e,true)
        ?stage.pick?.(e.clientX,e.clientY):null;
      drag=null;
      if(d.remove){
        if(hit==='tray')detach();
        else sync();
      }else if(hit==='hook')attach();
    }
    if(e)pointers.delete(e.pointerId);else pointers.clear();
    if(!drag&&!pointers.size)node.classList.remove('is-holding');
    for(const id of relinquish){try{if(node.hasPointerCapture?.(id))node.releasePointerCapture(id);}catch(_){}}
    if(tagResult&&tagResult.q===q&&tagResult.camera===camera&&tagResult.body===selectedLoad()&&toggleMassView(tagResult.tag))lastTagAction=tagResult;
    queue();
  }
  function yieldGesture(){tagDown=tagTap=null;if(drag||pointers.size)release();}
  node.addEventListener('blur',yieldGesture);
  // A scroll changes the canvas position without notifying ResizeObserver.
  // Keep the submitted-frame check strict and draw at the new coordinates
  // before accepting another reading, including inside the fullscreen lab.
  function scrollMeter(){
    if(!pageActive()||view!=='orbit'||!stage)return;
    yieldGesture();queue();
  }
  window.addEventListener('scroll',scrollMeter,{passive:true});
  lab.addEventListener('scroll',scrollMeter,{passive:true});
  id('meter').addEventListener('change',e=>{yieldGesture();step('meter',e.target.value);});
  id('load').addEventListener('change',()=>{leaveMassView();yieldGesture();if(q.loaded)detach();else queue();});
  id('attach').addEventListener('click',attach);id('detach').addEventListener('click',detach);
  id('zero-minus').addEventListener('click',()=>zero(-1));id('zero-plus').addEventListener('click',()=>zero(1));
  id('read-form').addEventListener('submit',checkReading);
  id('reveal').addEventListener('change',e=>{show=canRead()&&e.target.checked;sync();queue();});
  id('clear').addEventListener('click',()=>{rows=[];id('log').replaceChildren();id('journal').hidden=true;(canRead()?id('read-input'):q.loaded?id('detach'):id('attach')).focus();});
  id('orbit').addEventListener('click',()=>mode('orbit'));id('side').addEventListener('click',()=>{if(view==='side')setScaleClose(!scaleClose);else mode('side');});
  id('view-reset').addEventListener('click',()=>{if(leaveMassView()){sync();queue();return;}camera={...Zoom.DEFAULT,...proto};mode('orbit');});
  id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){reword(note,'当前浏览器不允许全屏。');}});
  id('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  let inOwnFullscreen=ownFullscreen();
  document.addEventListener('fullscreenchange',()=>{
    const current=ownFullscreen();
    if(current!==inOwnFullscreen){inOwnFullscreen=current;release();}
    id('exit').hidden=!document.fullscreenElement;queue();
  });
  node.addEventListener('pointerdown',start);node.addEventListener('pointermove',move);
  for(const k of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(k,release);
  // Pointer pairs cover touch and pen even when pointerdown suppressed
  // native dblclick. An accessibility/native-only double activation also works.
  node.addEventListener('dblclick',e=>{
    if(!pageActive()||view!=='orbit'||!stage||drag||pointers.size||e.button!==0||e.ctrlKey||e.altKey||e.metaKey)return;
    const t=tTime(e),a=lastTagAction;
    if(a&&t>=a.time&&t-a.time<460&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<=12){e.preventDefault();return;}
    const tag=stage.tagAt?.(e.clientX,e.clientY,q,camera,selectedLoad());
    if(tag&&toggleMassView(tag)){lastTagAction={time:t,x:e.clientX,y:e.clientY};e.preventDefault();}
  });
  window.addEventListener('keydown',e=>{
    if(view==='side'&&scaleClose&&pageActive()&&e.key==='Escape'&&!e.repeat&&!e.defaultPrevented&&!e.isComposing&&
       !e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();setScaleClose(false);}
  });
  window.addEventListener('blur',()=>release());
  function retirePageObservation(){
    pageEpoch++;presented=null;release();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    sync();
  }
  window.addEventListener('pagehide',()=>{pageAway=true;retirePageObservation();});
  window.addEventListener('pageshow',()=>{pageAway=false;retirePageObservation();queue();});
  document.addEventListener('visibilitychange',()=>{
    if(!pageActive())retirePageObservation();
    else {sync();queue();}
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();webglEpoch++;presented=null;leaveMassView();
    if(stage){parked=stage;viewBeforeLoss=view;stage=null;}
    const focused=document.activeElement;
    release();view='side';sync();queue();
    if(focused===id('orbit')||focused===id('view-reset'))id('side').focus({preventScroll:true});
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const ticket=webglEpoch;if(!parked)return;
    requestAnimationFrame(()=>{
      if(ticket!==webglEpoch||!parked)return;
      release();stage=parked;parked=null;view=viewBeforeLoss;
      // Reuse Three's restored renderer, canvas and calibrated instrument.
      sync();queue();
    });
  });
  node.addEventListener('keydown',e=>{
    if(!stage||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'&&massViewBack&&!e.repeat){if(leaveMassView()){e.preventDefault();sync();queue();}return;}
    if(e.key==='Enter'&&!e.repeat&&!drag&&!pointers.size){
      if(massViewBack){leaveMassView();sync();queue();e.preventDefault();return;}
      const tag=stage.visibleTag?.(q,camera,selectedLoad());if(tag&&toggleMassView(tag))e.preventDefault();return;
    }
    const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key];
    if(d){rotate(...d);e.preventDefault();}
  });
  node.addEventListener('wheel',e=>{if(!stage||view!=='orbit'||document.activeElement!==node||e.ctrlKey)return;camera=Zoom.magnify(camera,Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.0017));e.preventDefault();queue();},{passive:false});
  new ResizeObserver(queue).observe(node);sync();queue();
})();
