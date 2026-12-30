(() => {
  'use strict';
  const {SampleFreshnessCore:C,SensorSampleStage:G,SensorSampleEvidence:E,BuoyancyOrbit:O}=globalThis;
  const by=id=>document.getElementById(id);
  const els=Object.fromEntries(['sensor-canvas','sensor-diagram','sensor-viewport','current-temperature','current-origin','last-arrived','max-reading','delivery-message','sensor-reset','show-reverse','show-forward','view-front','view-top','view-receiver','view-source','sensor-orientation','view-tools','diagram-status','ledger'].map(id=>[id,by(id)]));
  if(Object.values(els).some(x=>!x))return;
  const [canvas,svg,box]=['sensor-canvas','sensor-diagram','sensor-viewport'].map(x=>els[x]);
  const buttons=Object.fromEntries(Array.from(document.querySelectorAll('[data-packet]')).map(e=>[e.dataset.packet,e]));
  const buttonsForDemo={'show-reverse':['C','B','A','B'],'show-forward':['A','B','C']};
  // The fixed front is gently tilted so its cards stay legible. The first
  // free-orbit frame must start from the same physical camera pose.
  const poseFor={front:{azimuth:0,elevation:17,zoom:1},top:{azimuth:0,elevation:90,zoom:1},receiver:{azimuth:0,elevation:.15*180/Math.PI,zoom:1},source:{azimuth:0,elevation:90,zoom:1}};
  const media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let pageAway=false;
  const visible=()=>!pageAway&&document.hidden!==true&&document.visibilityState!=='hidden'&&document.visibilityState!=='prerender';
  const now=()=>globalThis.performance?.now?.(), flightMs=470;
  let generation=0,job=null,timer=0,frame=0,stage=null,retained=null,drag=null,demo=null,diagramPainted=false;
  let camera={...poseFor.front},view='front',state=null,paintEpoch=0,sourceReturn=null;
  const phase=x=>Math.round(((x+180)%360+360)%360-180), yaw=x=>Math.round((x%360+360)%360)%360;
  const write=(id,t)=>{const e=els[id];if(e.textContent!==t)e.textContent=t;};
  const show=(id,val)=>{els[id].hidden=!val;};
  const announce=text=>write('delivery-message',text);
  const showDiagram=on=>{
    // SVGElement does not reflect HTMLElement.hidden. Update the actual
    // attribute so the fallback is painted, not merely marked in JS.
    svg.toggleAttribute?.('hidden',!on);svg.hidden=!on;
  };
  function parameters(){
    return {solution:state,model:state,selected:job?.id??null,camera,view,motion:job?
      {id:job.id,progress:job.motion,duplicate:job.duplicate}:null};
  }
  // The fallback uses real keyboard controls rather than native buttons.
  // Preserve their focus and data, but give them the same busy semantics.
  function syncDiagramControls(){
    if(stage)return;
    const busy=String(Boolean(job||demo));
    for(const packet of svg.querySelectorAll('[data-sensor-packet]')){
      if(packet.getAttribute('role')==='button'&&packet.getAttribute('aria-disabled')!==busy)
        packet.setAttribute('aria-disabled',busy);
    }
  }
  function fallback(keep=false,display=parameters()) {
    retireSourceReturn();retireDrag();
    const old=stage;stage=null;
    if(old){if(keep)retained=old;else old.destroy?.();}
    if(document.activeElement===canvas||els['view-tools'].contains(document.activeElement))buttons.A?.focus();
    canvas.hidden=true;canvas.tabIndex=-1;showDiagram(true);
    show('view-tools',false);show('diagram-status',true);
    try{diagramPainted=E?.renderDiagram(svg,display)===true;}catch(_){diagramPainted=false;}
    syncDiagramControls();
    return diagramPainted&&observable();
  }
  function paintModel(display=parameters()){
    const ticket=++paintEpoch;
    if(stage){
      const active=stage;
      try{
        const rendered=active.render(display);
        if(active!==stage||ticket!==paintEpoch)return false;
        if(rendered===false)return fallback(false,display);
        return rendered===true&&observable();
      }catch(_){if(active!==stage||ticket!==paintEpoch)return false;return fallback(false,display);}
    }
    let painted=false;
    try{painted=E?.renderDiagram(svg,display)===true;}catch(_){}
    if(ticket!==paintEpoch||stage)return false;
    diagramPainted=painted;
    syncDiagramControls();
    return diagramPainted&&observable();
  }
  // A visible page can still have a collapsed/unpainted 3D canvas (or
  // an unavailable diagram). Only a drawable, actually prepared surface
  // can advance the virtual transfer or sign a receiver's new receipt.
  function observable(){
    const surface=stage?canvas:svg,r=surface.getBoundingClientRect?.();
    return visible()&&!surface.hidden&&r?.width>=30&&r?.height>=30&&
      (stage?stage.interactionReady?.()!==false:diagramPainted);
  }
  function updatePose(){
    const a=yaw(camera.azimuth),e=phase(camera.elevation),el=els['sensor-orientation'];
    el.dataset.azimuth=String(a);el.dataset.elevation=String(e);
    write('sensor-orientation',view==='front'?'正面':view==='top'?'俯视':view==='receiver'?(job?'送达中':'接收屏'):view==='source'?(job?'送达中':sourceReturn?(sourceReturn.attempts>0?'返回发端':'发端待重绘'):'发端近看'):'自由视角');
    for(const k of ['front','top','receiver','source'])els['view-'+k].setAttribute('aria-pressed',String(k===view));
  }
  function startStage(){
    if(!G||!O){fallback();return;}
    // The fallback packet is a real keyboard control. Move its focus to
    // the corresponding native send button only after 3D is available.
    const activePacket=svg.contains?.(document.activeElement)?
      document.activeElement?.closest?.('[data-sensor-packet]')?.getAttribute('data-sensor-packet'):null;
    canvas.hidden=false;canvas.tabIndex=0;
    show('view-tools',true);show('diagram-status',false);
    try{stage=retained||G.create(canvas)||null;}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    if(Object.hasOwn(buttons,activePacket))buttons[activePacket].focus?.();
    showDiagram(false);updatePose();paintModel();
  }
  function paintControls(){
    if(view==='receiver'||view==='source')updatePose();
    for(const [id,b] of Object.entries(buttons)){
      const received=state.received.includes(id);b.dataset.received=String(received);
      const t=(received?'重送 ':'送 ')+id;
      if(b.textContent!==t)b.textContent=t;
      b.setAttribute('aria-label',(received?'重送样本 ':'送达样本 ')+id);
      // Busy input is rejected without shifting keyboard focus to page body.
      b.setAttribute('aria-disabled',String(Boolean(job||demo)));
    }
    for(const k of Object.keys(buttonsForDemo)){
      const el=els[k], playing=demo?.key===k;
      if(!el.dataset.normal)el.dataset.normal=el.textContent;
      el.textContent=playing?'停止演示':el.dataset.normal;
      el.setAttribute('aria-pressed',String(playing));
      el.disabled=!!demo&&!playing;
    }
    syncDiagramControls();
  }
  const formatted=s=>s.value.toFixed(1)+' °C';
  const msgBy={first:'首次收到',newer:'采样更晚，更新读数',older:'到得更晚，采得更早',duplicate:'重到，不算新样本'};
  function panel(){
    if(!state)return;
    write('current-temperature',state.latest?formatted(state.latest):'—');
    write('current-origin',state.latest?'样本 '+state.latest.id+' · 采于 '+state.latest.sampledAt+' ms':'还没收到样本');
    const latestArrival=state.deliveries.at(-1);
    write('last-arrived',state.lastArrived?'样本 '+state.lastArrived.id+(latestArrival?.duplicate?' · 重到':''):'—');
    write('max-reading',state.maxReading?formatted(state.maxReading)+' · '+state.maxReading.id:'—');
    paintControls();
    try{ E?.render(els.ledger,{solution:state,checked:true}); }catch(_){}
  }
  function fresh(){
    const s=C.dispatch(C.create(),{type:'prepare'});
    return s?.ok?s.state:null;
  }
  const stopFrame=()=>{if(frame){cancelAnimationFrame(frame);frame=0;}};
  const stopTimer=()=>{if(timer){clearTimeout(timer);timer=0;}};
  function retireSourceReturn(keep=false){
    const pending=sourceReturn;
    if(pending?.frame){cancelAnimationFrame(pending.frame);pending.frame=0;}
    if(!keep)sourceReturn=null;
  }
  function restoreSourceFrame(){
    const pending=sourceReturn;
    if(!pending||pending.frame||!visible()||pending.attempts<=0)return;
    const owns=()=>sourceReturn===pending&&pending.token===generation&&!job&&view==='source'&&
      stage===pending.stage&&camera===pending.pose&&state.lastReceipt===pending.receipt;
    const sameSurface=()=>{
      const rect=canvas.getBoundingClientRect();
      return !canvas.hidden&&rect.width>=30&&rect.height>=30&&
        rect.width===pending.size[0]&&rect.height===pending.size[1];
    };
    const ticket=requestAnimationFrame(()=>{
      if(sourceReturn!==pending||pending.frame!==ticket)return;
      pending.frame=0;
      if(!visible())return;
      if(!owns()){retireSourceReturn();updatePose();return;}
      // The first return belongs to a genuine whole-station receipt. A
      // failed source redraw revokes that stage's pick lease, but may retry
      // its view only, never the already committed delivery.
      if(!sameSurface()||!pending.attempted&&!observable()){pending.attempts=0;updatePose();return;}
      const epoch=paintEpoch;
      retireDrag();
      if(!owns()||!visible())return;
      if(epoch!==paintEpoch||!sameSurface()){pending.attempts=0;updatePose();return;}
      pending.attempted=true;pending.attempts--;
      const painted=paintModel();
      if(!owns()||!visible())return;
      if(!sameSurface()){pending.attempts=0;updatePose();return;}
      if(painted){retireSourceReturn();updatePose();return;}
      // Keep the real near-view label pending until it is actually shown.
      // At most three draws; an exhausted transaction owns no new input.
      updatePose();restoreSourceFrame();
    });
    pending.frame=ticket;
  }
  function retireDrag(){
    const old=drag;drag=null;
    if(old)try{if(canvas.hasPointerCapture?.(old.id))canvas.releasePointerCapture(old.id);}catch(_){}
    return old;
  }
  function cancel(){
    // A hold belongs to the current trial, just like a flight. Its late
    // movement or release cannot act on the fresh rack after reset.
    generation++;stopTimer();stopFrame();retireSourceReturn();retireDrag();job=null;demo=null;
  }
  function reset({forDemo=false}={}){
    cancel(); state=fresh();
    announce(forDemo?'本轮还没收到样本。':'先试试送 C，再送 B。');
    panel();paintModel();
  }
  function tell(delivery){
    if(!delivery)return;
    const note=msgBy[delivery.decision]??'已收到';
    announce(delivery.id+'：'+note+'。');
  }
  function scheduleDemo(token){
    if(!demo||token!==generation)return;
    if(demo.index>=demo.sequence.length){demo=null;paintControls();return;}
    if(timer||!visible())return;
    const trial=demo, delay=trial.remaining??(media?.matches?480:660);
    trial.remaining=delay;trial.started=now();
    const ticket=setTimeout(()=>{
      if(timer!==ticket||demo!==trial||token!==generation)return;
      timer=0;trial.started=null;
      if(!visible())return;
      trial.remaining=null;
      send(trial.sequence[trial.index++],true);
    },delay);
    timer=ticket;
  }
  function complete(token){
    if(!job||token!==generation||!visible())return;
    if(!observable()){job.anchor=null;paintModel();request(job);return;}
    const prev=job;
    const r=C.dispatch(state,{type:prev.duplicate?'resend':'deliver',id:prev.id});
    if(r.ok){
      // Prepare the received state without publishing its receipt. The
      // original receiver must actually present the proposed arrival.
      const proposed={...parameters(),solution:r.state,model:r.state,selected:null,motion:null};
      // From the new sender close-up, sign the receipt in the original whole
      // station view, where the actual receiver is in frame. Return one RAF later.
      const sourceStage=proposed.view==='source'?stage:null;
      if(sourceStage)proposed.view='front';
      if(!paintModel(proposed)){
        prev.anchor=null;request(prev);return;
      }
      if(job!==prev||token!==generation||!visible())return;
      stopFrame();job=null;state=r.state;
      if(sourceStage&&stage===sourceStage&&view==='source'){
        const rect=canvas.getBoundingClientRect();
        sourceReturn={token,stage,receipt:state.lastReceipt,pose:camera,size:[rect.width,rect.height],frame:0,attempts:3,attempted:false};
      }
      tell(state.deliveries.at(-1));panel();restoreSourceFrame();scheduleDemo(token);
    }else{
      stopFrame();job=null;announce(r.message??'这个样本没有送达。');
      panel();paintModel();scheduleDemo(token);
    }
  }
  function request(packet){
    if(frame||!visible())return;
    const ticket=requestAnimationFrame(t=>{
      if(frame!==ticket)return;
      frame=0;animate(t,packet);
    });
    frame=ticket;
  }
  function animate(t,packet){
    if(job!==packet||packet.token!==generation)return;
    if(!visible()){packet.anchor=null;return;}
    if(!observable()){packet.anchor=null;paintModel();request(packet);return;}
    if(media?.matches){complete(packet.token);return;}
    // Only continue from the last visible progress; a long RAF gap across
    // tab hiding cannot skip physical motion or sign a receipt.
    const previousElapsed=packet.elapsed,previousMotion=packet.motion;
    if(packet.anchor===null||t>=packet.anchor){
      if(packet.anchor!==null)packet.elapsed=Math.min(flightMs,packet.elapsed+(t-packet.anchor));
      packet.anchor=t;
    }
    packet.motion=packet.elapsed/flightMs;
    // Time and the final physical packet position belong to a successful
    // submission. A temporarily absent frame cannot spend flight time.
    if(!paintModel()){
      packet.elapsed=previousElapsed;packet.motion=previousMotion;packet.anchor=null;
      request(packet);return;
    }
    if(job!==packet||packet.token!==generation)return;
    if(packet.motion>=1){complete(packet.token);return;}
    request(packet);
  }
  function send(id,fromDemo=false){
    if(!visible()||job||(!fromDemo&&demo)||!Object.hasOwn(buttons,id))return false;
    const duplicate=state.received.includes(id);
    // Validate an offered transfer before drawing a card that cannot be
    // admitted. This pure Core result is not committed or cached as a receipt.
    const admission=C.dispatch(state,{type:duplicate?'resend':'deliver',id});
    if(!admission.ok){announce(admission.message??'这个样本没有送达。');return false;}
    // Starting any transfer invalidates a pick made in the preceding idle
    // state. It need not interrupt a teacher who is simply orbiting the rack.
    if(drag)drag.packet=null;
    retireSourceReturn();
    job={id,motion:0,elapsed:0,duplicate,anchor:null,token:generation};
    // The receiver still displays its last signed receipt; identify the
    // actual pending transfer separately instead of reusing that receipt.
    announce(duplicate?'正在重送样本 '+id+'，尚未新增到达记录。':'正在送达样本 '+id+'，尚未收到。');
    paintControls();
    if(media?.matches)complete(generation);
    else {paintModel();request(job);}
    return true;
  }
  function makeDemo(key){
    if(demo?.key===key){
      const interrupted=job;
      cancel();
      announce(interrupted?(interrupted.duplicate?'演示已停；本次重送样本 '+interrupted.id+' 未新增到达记录。':
        '演示已停；样本 '+interrupted.id+' 尚未收到。'):'演示已停。');
      panel();paintModel();return;
    }
    if(demo||!visible())return;
    reset({forDemo:true});
    demo={key,sequence:buttonsForDemo[key],index:0,started:null,remaining:null};
    paintControls();
    send(demo.sequence[demo.index++],true);
  }
  function fixed(which){
    if(!stage)return;retireSourceReturn();retireDrag();camera={...poseFor[which]};view=which;updatePose();paintModel();
  }
  function orbit(horizontal,vertical){
    if(!stage||!O)return;
    retireSourceReturn();
    if(view==='receiver'){
      if(job)return;
      camera={...camera,azimuth:Math.max(-28,Math.min(28,camera.azimuth+horizontal)),
        elevation:Math.max(-3,Math.min(24,camera.elevation+vertical))};
    }else if(view==='source'){
      if(job)return;
      camera={...camera,azimuth:Math.max(-18,Math.min(18,camera.azimuth+horizontal)),elevation:Math.max(70,Math.min(110,camera.elevation+vertical))};
    }else{camera={...camera,...O.turn(camera,horizontal,vertical)};view='orbit';}
    updatePose();paintModel();
  }
  for(const [id,b] of Object.entries(buttons))b.addEventListener('click',()=>send(id));
  for(const k of Object.keys(buttonsForDemo))els[k].addEventListener('click',()=>makeDemo(k));
  els['sensor-reset'].addEventListener('click',()=>reset());
  els['view-front'].addEventListener('click',()=>fixed('front'));
  els['view-top'].addEventListener('click',()=>fixed('top'));
  els['view-receiver'].addEventListener('click',()=>fixed('receiver'));
  els['view-source'].addEventListener('click',()=>fixed('source'));
  media?.addEventListener?.('change',()=>{if(job&&media.matches)complete(generation);});
  function suspendObservation(){
    stopFrame();retireSourceReturn(true);retireDrag();
    if(job)job.anchor=null;
    if(timer&&demo){
      const stamp=now();
      if(Number.isFinite(stamp)&&Number.isFinite(demo.started))
        demo.remaining=Math.max(0,demo.remaining-Math.max(0,stamp-demo.started));
      demo.started=null;
    }
    stopTimer();
  }
  function resumeObservation(){
    if(!visible())return;
    restoreSourceFrame();
    if(job){
      if(media?.matches)complete(generation);
      else request(job);
    }else if(demo)scheduleDemo(generation);
  }
  document.addEventListener('visibilitychange',()=>{
    if(!visible())suspendObservation();else resumeObservation();
  });
  // History return is independent of the visibility event order. Never
  // spend a page-away interval on virtual flight or the next demo packet.
  globalThis.addEventListener?.('pagehide',()=>{pageAway=true;suspendObservation();});
  globalThis.addEventListener?.('pageshow',()=>{pageAway=false;resumeObservation();});
  function packetAt(e){
    const hit=stage?.pickPacket?.(e.clientX,e.clientY);
    return typeof hit==='string'?hit:hit?.id;
  }
  const layout=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
  const sameLayout=(a,b)=>a.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b[i])&&Math.abs(v-b[i])<.5);
  const sameEvent=(d,e)=>!!d&&d.id===e.pointerId&&e.isPrimary!==false&&
    (d.kind==null||e.pointerType==null||d.kind===e.pointerType)&&
    (!Number.isFinite(d.time)||!Number.isFinite(e.timeStamp)||e.timeStamp>=d.time);
  function usableDrag(d){
    return d&&stage===d.stage&&visible()&&!canvas.hidden&&stage?.interactionReady?.()!==false&&
      (!canvas.hasPointerCapture||canvas.hasPointerCapture(d.id))&&sameLayout(d.layout,layout());
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag&&drag.id!==e.pointerId){retireDrag();return;}
    if(!stage||!visible()||canvas.hidden||stage.interactionReady?.()===false||!e.isPrimary||e.button!==0||drag||
      (Number.isFinite(e.buttons)&&e.buttons!==1))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,
      stage,layout:layout(),kind:e.pointerType,time:e.timeStamp,packet:job||demo||view==='receiver'?null:packetAt(e)};
    try{canvas.setPointerCapture?.(e.pointerId);}catch(_){retireDrag();return;}
    if(canvas.hasPointerCapture&&!canvas.hasPointerCapture(e.pointerId))retireDrag();
  });
  // A second touch outside the canvas ends its existing single-contact
  // grip as well. Do not consume the outside control's own pointer event.
  document.addEventListener('pointerdown',e=>{
    const d=drag;
    if(d?.kind==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&
       Number.isInteger(e.pointerId)&&e.pointerId>=0&&e.pointerId!==d.id&&
       Number.isFinite(e.timeStamp)&&(!Number.isFinite(d.time)||e.timeStamp>=d.time)&&
       e.target&&!canvas.contains(e.target)&&canvas.hasPointerCapture?.(d.id)&&usableDrag(d))retireDrag();
  },true);
  const singlePrimary=e=>!(Number.isInteger(e.buttons)&&e.buttons!==1||Number.isInteger(e.button)&&e.button>0);
  function moveOrbit(e){
    if(!sameEvent(drag,e))return;
    // Only samples belonging to the active primary contact can cancel a
    // card tap or establish its true swept 5px movement.
    const moving=e.type==='pointermove';
    if(!usableDrag(drag)||moving&&Number.isFinite(e.buttons)&&!(e.buttons&1)){retireDrag();return;}
    const samples=moving?(e.getCoalescedEvents?.()??[]).filter(s=>
      s.pointerId===drag.id&&s.pointerType===drag.kind&&s.isPrimary===true&&
      Number.isFinite(s.timeStamp)&&s.timeStamp<=e.timeStamp&&
      (!Number.isFinite(drag.time)||s.timeStamp>=drag.time)):[];
    if(moving&&(!singlePrimary(e)||samples.some(s=>!singlePrimary(s)))){retireDrag();return;}
    const swept=samples.some(s=>Math.hypot(s.clientX-drag.startX,s.clientY-drag.startY)>=5);
    if(Number.isFinite(e.timeStamp))drag.time=e.timeStamp;
    if(!drag.moved&&!swept&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return;
    drag.moved=true;
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y;
    if(dx||dy)orbit(dx*.60,dy*.60);
    if(drag?.id!==e.pointerId)return;
    drag.x=e.clientX;drag.y=e.clientY;
  }
  canvas.addEventListener('pointermove',moveOrbit);
  function dragEnd(e,tap=false){
    if(!tap){
      if(!drag||drag.id!==e.pointerId||Number.isFinite(drag.time)&&Number.isFinite(e.timeStamp)&&e.timeStamp<drag.time)return;
      // A delayed loss notification from the previous gesture must not
      // cancel a new capture of the same native pointer.
      if(e.type==='lostpointercapture'&&canvas.hasPointerCapture?.(drag.id))return;
      retireDrag();return;
    }
    if(!sameEvent(drag,e))return;
    // A lost or stale capture cannot create an immutable packet receipt.
    // Cancelling never consumes the original sampler state or clock.
    if(!usableDrag(drag)||(e.button!==0&&e.button!=null)||(Number.isFinite(e.buttons)&&e.buttons!==0)){retireDrag();return;}
    // Apply any final movement delivered only with pointerup. A short
    // gesture must still begin and end on the same exposed sample.
    if(tap)moveOrbit(e);
    if(drag?.id!==e.pointerId)return;
    const {moved,packet}=retireDrag();
    if(tap&&!moved&&packet&&packet===packetAt(e))send(packet);
  }
  canvas.addEventListener('pointerup',e=>dragEnd(e,true));
  for(const n of ['pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>dragEnd(e));
  canvas.addEventListener('blur',retireDrag);
  globalThis.addEventListener?.('blur',retireDrag);
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drag){retireDrag();e.preventDefault();return;}
    if(!stage)return;
    const keys={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(e.key==='Home'){e.preventDefault();fixed('front');}
    else if(Object.hasOwn(keys,e.key)){e.preventDefault();retireDrag();orbit(...keys[e.key]);}
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>queueMicrotask(startStage));
  if(E?.bindDiagram)E.bindDiagram(svg,id=>send(id));
  else svg.addEventListener('click',e=>{
    const id=e.target.closest?.('[data-sensor-packet]')?.getAttribute('data-sensor-packet');if(id)send(id);
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
    if(drag&&!sameLayout(drag.layout,layout()))retireDrag();
    if(job&&!observable())job.anchor=null;
    if(sourceReturn){
      // A resize retires the old-size return ticket. The ordinary resize
      // draw alone may now end the pending view, never its old retry.
      const pending=sourceReturn;retireSourceReturn(true);retireDrag();pending.attempts=0;
      const painted=paintModel();
      if(sourceReturn===pending&&painted)retireSourceReturn();
      updatePose();return;
    }
    paintModel();
  }).observe(box);
  if(!C?.create||!C?.dispatch||!(state=fresh())){
    announce('教具没有完整加载，请刷新。');
    for(const b of Object.values(buttons))b.disabled=true;
    return;
  }
  startStage();panel();
})();
