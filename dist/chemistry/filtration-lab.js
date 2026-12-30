(() => {
  'use strict';
  const C=globalThis.WaterFiltrationCore, Clock=globalThis.ReactionRateClock, Orbit=globalThis.ReactionRateOrbit;
  const Stage=globalThis.WaterFiltrationStage, E=globalThis.WaterFiltrationEvidence;
  const at=id=>document.getElementById('wf-'+id);
  const canvas=at('canvas'),viewport=at('viewport'),lab=at('lab');
  const fields=['water','salt','mineral','pore','d1','d2','d3'], views=['orbit','front','top'], turns=['yaw','pitch','view-reset'].map(at);
  const camBase=Object.freeze({azimuth:345,elevation:22,zoom:1,allowCrop:false});
  const asNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
  const percentage=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1,useGrouping:false});
  const fmt=n=>n>0&&n<.001 ? '<0.001' : asNumber.format(n);
  let q=C?.solve(), params=q&&configOf(q), camera={...camBase},view='orbit',stage=null,frame=0,fullFrom=null;
  // Looking along the tilted face hides a small plug after it passes.
  // Start just below the lip so the stopped and passed plugs are both visible.
  const gaugeHome=Object.freeze({azimuth:25,elevation:-12,zoom:1,allowCrop:false});
  let gaugeCamera={...gaugeHome},gaugeView='orbit';
  let parkedStage=null,contextEpoch=0,cards=[],closeTraces=null;
  let dirty=false,running=false,prediction=null,checked=false;
  const journal=E?.create?.(), saveReceipt='已保存此刻三处的物料。', failedReceipt='这次没有新增记录，可能已存过或已满。';
  let duplicateProgress=null;
  let settlingSeek=false,pumpPress=null,receiverOut=false,gaugeChoice='overview',retainingReceiverSample=false;
  let receiverCamera=null,receiverView=null;
  let pageParked=false,retiringInactiveSample=false;
  const pageInactive=()=>pageParked||document.hidden;
  let selectedParticles=at('particles').checked;
  const examining=()=>gaugeChoice!=='overview'&&at('particles').checked&&q?.initial?.containsParticles;
  // The extracted sample can borrow a complete view without overwriting the
  // teacher's earlier close-up. Its own free camera remains fully adjustable.
  const benchCamera=()=>receiverCamera||camera,benchView=()=>receiverCamera?receiverView:view;
  const seenView=()=>examining()?gaugeView:benchView();
  const seenCamera=()=>examining()?gaugeCamera:benchCamera();
  function setBenchCamera(next){if(receiverCamera)receiverCamera=next;else camera=next;}
  function setBenchView(next){if(receiverCamera)receiverView=next;else view=next;}
  function dockReceiver(){
    receiverOut=false;
    if(receiverCamera){cancelGestures();receiverCamera=null;receiverView=null;syncView();}
  }
  function syncView(){
    const current=seenView();
    for(const v of views)at(v).setAttribute('aria-pressed',String(v===current));
    turns.forEach(b=>{b.disabled=!stage||current!=='orbit';});
  }
  function clearPumpPress(){
    const press=pumpPress;pumpPress=null;
    if(canvas.style.cursor==='pointer')canvas.style.cursor='';
    if(press?.ownCapture&&canvas.hasPointerCapture?.(press.id)){
      try{canvas.releasePointerCapture(press.id);}catch(_){}
    }
  }

  function configOf(s){const {progress,...p}=s.paramsExact;return p;}
  function noStage(message='当前设备未能开启 3D；进度与物料记录仍可用。',recoverable=false){
    clearPumpPress();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    dockReceiver();syncDrawer(true);syncGauge(true);
    const previous=stage;stage=null;
    if(recoverable){if(previous)parkedStage=previous;}
    else{previous?.destroy?.();parkedStage?.destroy?.();parkedStage=null;}
    canvas.hidden=true;at('fallback').hidden=false;at('fallback').textContent=message;
    closeTraces=null;refreshCardInfo();
    [...views.map(at),...turns,at('particles')].forEach(el=>{el.disabled=true;});at('angle').textContent='';
  }
  if(!q?.ok||!Clock){
    noStage('未能载入过滤模型。请重新加载页面。');
    for(const el of lab.querySelectorAll('input,button'))el.disabled=true;
    return;
  }
  try{stage=Stage?.create?.(canvas)||null;}catch(err){console.warn('Filtration stage initialization failed.',err);}
  if(!stage)noStage();
  cards=[['feed','投料杯'],['filter','滤纸'],['filtrate','滤液']].map(([key,title])=>{
    const card=document.createElement('article'),label=document.createElement('strong'),
      amount=document.createElement('span'),info=document.createElement('small');
    label.textContent=title;amount.className='local-time';
    if(key==='filter')info.title='滤纸截留量 ÷ 已转移矿物颗粒质量；不计水和已溶盐。';
    card.append(label,amount,info);at('overview').append(card);
    return {key,card,amount,info};
  });
  function redrawStage(){
    if(!stage||pageInactive())return;
    try{
      const observation=stage.render({solution:q,camera:seenCamera(),view:seenView(),showParticles:at('particles').checked,showTransfer:running,receiverOut,compareBatch:gaugeChoice==='overview'?null:gaugeChoice});
      if(observation===false){noStage();return;}
      closeTraces=observation?.closeTraces??null;refreshCardInfo();
      const deg=n=>Math.round((n+360)%360)%360;
      const c=seenCamera();at('angle').textContent=seenView()==='orbit'?'机位 · 横 '+deg(c.azimuth)+'° · 竖 '+deg(c.elevation)+'°':'';
    }catch(err){console.warn('Filtration stage render failed.',err);noStage();}
  }
  function nextStage(){
    if(!pageInactive()&&!frame)frame=requestAnimationFrame(()=>{frame=0;redrawStage();});
  }
  // Observe the same material snapshot in the ledger and the 3-D scene.
  // Camera-only interactions can still wait for their next frame.
  function presentStage(){
    if(frame){cancelAnimationFrame(frame);frame=0;}
    redrawStage();
  }
  function seeEvidence(){
    E?.render?.(at('evidence'),{solution:q,prediction,checked,records:journal?.getRecords?.()||[],showMethod:false});
  }
  function refreshCardInfo(){
    if(!cards.length)return;
    const mineralMoved=q.filter.mineral+q.filtrate.mineral;
    for(const c of cards){
      const v=q[c.key];
      const note=c.key==='filter'&&mineralMoved>0?
        '矿粒截留 '+percentage.format(100*v.mineral/mineralMoved)+'%':
        c.key==='filtrate'&&!v.containsLiquid?'尚无滤液':
        v.containsParticles?'有矿物颗粒':c.key==='filtrate'?'未见矿物颗粒（模型）':v.total>0?'无矿物颗粒（模型）':'暂无留样';
      const text=closeTraces?.[c.key]?note+' · 痕迹示意':note;
      if(c.info.textContent!==text)c.info.textContent=text;
    }
  }
  function showRunAction(){
    const el=at('run');
    const label=running?'暂停过滤':q.status==='complete'?'重新过滤':q.status==='transferring'?'继续过滤':'开始过滤';
    if(el.textContent!==label)el.textContent=label;
  }
  function syncProgress(){
    const now=at('now'),progress=at('progress'),shown=fmt(q.params.progress);
    const label=shown==='100'&&q.paramsExact.progress!=='100'?'接近 100%':shown+'%';
    now.value=label;now.textContent=label;now.dataset.exactProgress=q.paramsExact.progress;
    // An integer range already at a displayed end does not emit input on
    // Home/End or a pointer adjustment to that end. Reserve both ends for
    // their exact states. The thumb is coarse; the accepted sample isn't.
    const nearest=Math.round(q.params.progress);
    progress.value=String(q.status==='transferring'?Math.max(1,Math.min(99,nearest)):nearest);
    progress.setAttribute('aria-valuetext',label);
  }
  function draw(){
    const status=at('evidence-status');
    if(!settlingSeek&&status.textContent===saveReceipt&&
        journal?.getRecords?.().at(-1)?.snap.progress.text!==q.paramsExact.progress)status.textContent='';
    if(!settlingSeek&&duplicateProgress!==null&&duplicateProgress!==q.paramsExact.progress){
      duplicateProgress=null;
      if(status.textContent===failedReceipt)status.textContent='';
    }
    syncProgress();showRunAction();
    for(const c of cards){
      const v=q[c.key];
      c.amount.textContent=fmt(v.total)+' g';
      c.card.dataset.liquid=String(v.containsLiquid);
      c.card.dataset.particles=String(v.containsParticles);
    }
    if(!stage)refreshCardInfo();
    seeEvidence();presentStage();
  }
  const transport=Clock.create({
    onTime(t){
      if(retiringInactiveSample||retainingReceiverSample)return;
      if(pageInactive()){
        retiringInactiveSample=true;
        try{transport.suspend();transport.seek(q.params.progress*6/5);}
        finally{retiringInactiveSample=false;}
        return;
      }
      const next=C.solve({...params,progress:String(t*5/6)});
      if(next.ok){dockReceiver();q=next;updateCheckState();locks();draw();}
    },
    onStatus(s){clearPumpPress();running=s.running;if(running)dockReceiver();syncDrawer();showRunAction();presentStage();}
  });
  transport.setSpeed(10);
  function clear(msg,targets=[]){
    msg.hidden=true;msg.textContent='';targets.forEach(x=>x.removeAttribute('aria-invalid'));
  }
  function invalid(msg,el,error){
    msg.hidden=false;msg.textContent=error;el?.setAttribute('aria-invalid','true');el?.focus();
  }
  // Keep one receipt and show it beside the action that produced it.
  function report(by,text){
    const status=at('evidence-status');
    if(status.previousElementSibling!==at(by))at(by).after(status);
    status.textContent=text;
  }
  function updateCheckState(){
    if(checked&&(!q.filtrate.containsLiquid||q.initial.salt<=0)){
      checked=false;
      report('check',q.filtrate.containsLiquid?'这轮没有加入盐，不能检验盐的去向。':'还没有滤液，不能核对这杯。');
    }
  }
  function syncDrawer(unavailable=false){
    const el=at('receiver-slide');
    el.disabled=unavailable||!stage||dirty||running||!q?.filtrate?.containsLiquid;
    el.textContent=receiverOut?'推回接收杯':'抽出接收杯';el.setAttribute('aria-pressed',String(receiverOut));
  }
  at('receiver-slide').addEventListener('click',()=>{
    if(!stage||dirty||running||pageInactive()||!q.filtrate.containsLiquid)return;
    clearPumpPress();
    // Pulling this real carrier must not move it silently outside either
    // the selected gauge crop or an inherited free-view magnification.
    if(examining()){cancelGestures();gaugeChoice='overview';syncGauge();}
    if(receiverOut)dockReceiver();
    else{
      receiverOut=true;
      if(camera.allowCrop===true&&camera.zoom>1){
        cancelGestures();receiverCamera={...camera,zoom:1,allowCrop:false};receiverView=view;
      }
    }
    syncDrawer();syncView();presentStage();
  });
  // Choosing an already-applied batch is an observation, never a new sample.
  // Neither the transport nor the evidence store participates.
  function syncGauge(unavailable=false){
    const el=at('gauge-batch');if(!el)return;
    el.disabled=unavailable||!stage||dirty||!at('particles').checked||!q?.initial?.containsParticles;
    el.value=gaugeChoice;syncView();
  }
  function setGauge(choice){
    if(pageInactive()||at('gauge-batch').disabled||!['overview','a','b','c'].includes(choice)){
      syncGauge();return;
    }
    clearPumpPress();cancelGestures();
    if(gaugeChoice==='overview'&&choice!=='overview'){gaugeCamera={...gaugeHome};gaugeView='orbit';}
    // A tap directly on the gauge must also expose the way back to the bench.
    if(choice!=='overview')at('view-options').open=true;
    gaugeChoice=choice;syncGauge();presentStage();
  }
  at('gauge-batch').addEventListener('change',e=>setGauge(e.target.value));
  function locks(){
    syncDrawer();syncGauge();
    for(const name of ['progress','run','step','end','back','seek','pore-fine','pore-wide'])at(name).disabled=dirty;
    at('revert-draft').hidden=!dirty;
    const apply=at('apply'),label=dirty&&poreOnlyDraft(lists())?'同进度换孔径':'应用精确条件，从 0% 开始';
    if(apply.textContent!==label)apply.textContent=label;
    at('store').disabled=dirty||!journal;
    at('check').disabled=dirty||!prediction||!q.filtrate.containsLiquid||q.initial.salt<=0;
    at('clear').disabled=!journal?.getRecords?.().length;
  }
  function seek(raw){
    if(pageInactive())return false;
    clearPumpPress();
    const n=C.solve({...params,progress:raw});
    if(!n.ok){invalid(at('seek-error'),at('progress-exact'),n.message);return false;}
    clear(at('seek-error'),[at('progress-exact')]);
    // A provisional transport sample cannot retire the receipt of an exact seek.
    settlingSeek=true;
    try{transport.pause();transport.seek(n.params.progress*6/5);}
    finally{settlingSeek=false;}
    dockReceiver();q=n;updateCheckState();locks();draw();return true;
  }
  const lists=()=>({water:at('water').value,salt:at('salt').value,mineral:at('mineral').value,pore:at('pore').value,
    diameters:['d1','d2','d3'].map(x=>at(x).value)});
  function poreOnlyDraft(next){
    const trial=C.solve({...next,progress:'0'});if(!trial.ok)return false;
    const p=trial.paramsExact;
    return p.pore!==params.pore&&['water','salt','mineral'].every(k=>p[k]===params[k])&&
      p.diameters.every((d,i)=>d===params.diameters[i]);
  }
  function inputFor(key){
    const d=/^diameters\[(\d)\]$/.exec(key)||/^diameters\.(\d)$/.exec(key);
    return d?at('d'+(+d[1]+1)):fields.includes(key)?at(key):null;
  }
  function appliedField(key){
    const d=/^d(\d)$/.exec(key);
    return d?params.diameters[+d[1]-1]:params[key];
  }
  function syncFields(){for(const key of fields)at(key).value=appliedField(key);}
  const poreChoices=[['pore-fine','0.02'],['pore-wide','0.1']];
  function showAppliedPore(){
    // Compare the model's exact, canonical text. Drafts do not affect this indicator.
    for(const [name,value] of poreChoices)at(name).setAttribute('aria-pressed',String(params.pore===value));
    const custom=at('custom-pore');
    custom.hidden=poreChoices.some(([,value])=>params.pore===value);
    custom.textContent=custom.hidden?'':'当前孔径 '+params.pore+' mm';
  }
  function configure(next,progress,retains){
    if(pageInactive())return false;
    const owner=stage,observing=retains&&receiverOut&&!running&&!frame&&!pumpPress&&!examining()&&
      !orbit?.hasActiveContacts?.()&&!gaugeOrbit?.hasActiveContacts?.()&&
      owner?.receiverPresented?.(q,seenCamera(),seenView())===true;
    clearPumpPress();
    transport.pause();
    const res=C.solve({...next,progress});
    if(!res.ok){invalid(at('error'),inputFor(res.field),res.message);return false;}
    const p=res.paramsExact;
    let keep=observing&&owner===stage&&res.filtrate.containsLiquid&&q.filtrate.containsLiquid&&
      p.progress===q.paramsExact.progress&&p.pore!==params.pore&&
      ['water','salt','mineral'].every(k=>p[k]===params[k])&&p.diameters.every((v,i)=>v===params.diameters[i]);
    if(!keep)dockReceiver();
    params=configOf(res);
    if(keep){
      // The old transport still anchors at this virtual amount. Do not
      // publish an intermediate floating-point sample that would dock the
      // already observed receiver before the final exact comparison.
      retainingReceiverSample=true;
      try{if(transport.seek(res.params.progress*6/5)!==true){keep=false;dockReceiver();}}
      finally{retainingReceiverSample=false;}
    }else transport.seek(res.params.progress*6/5);
    q=res;dirty=false;checked=false;
    syncFields();showAppliedPore();clear(at('error'),fields.map(at));clear(at('seek-error'),[at('progress-exact')]);
    at('param-status').textContent=retains?'只改孔径；保留同一进度作对照。':'已应用，从 0% 开始。';
    duplicateProgress=null;at('evidence-status').textContent='';locks();draw();
    if(keep&&(stage!==owner||!stage?.receiverPresented?.(q,seenCamera(),seenView()))){
      dockReceiver();syncDrawer();presentStage();
    }
    return true;
  }
  function editField(event){
    clearPumpPress();
    // Preserve the last filtered sample actually drawn while editing.
    transport.suspend();
    const wasDirty=dirty;
    // A verbatim restoration is no draft and does not commit, rewind or resume.
    // Do not normalize a live text edit or unlock during IME pre-edit.
    dirty=event.isComposing===true||fields.some(key=>at(key).value!==appliedField(key));
    clear(at('error'),fields.map(at));
    if(dirty||wasDirty)at('param-status').textContent=dirty?'条件还没应用；画面保留上一轮。':'已恢复为当前条件，进度不变。';
    locks();
  }
  for(const field of fields){
    at(field).addEventListener('input',editField);
    at(field).addEventListener('compositionend',editField);
  }
  at('revert-draft').addEventListener('click',()=>{
    if(pageInactive()||!dirty)return;
    const hadFocus=document.activeElement===at('revert-draft');
    // Only discard fields. The presented sample, solution and clock stay paused.
    syncFields();clear(at('error'),fields.map(at));dirty=false;
    at('param-status').textContent='已放弃草稿，当前进度不变。';locks();
    if(hadFocus)at('run').focus({preventScroll:true});
  });
  at('form').addEventListener('submit',e=>{
    e.preventDefault();const next=lists(),retains=dirty&&poreOnlyDraft(next);
    configure(next,retains?q.paramsExact.progress:'0',retains);
  });
  at('preset').addEventListener('click',()=>configure(C.defaults,'0',false));
  for(const [name,value] of poreChoices)at(name).addEventListener('click',()=>{
    if(!dirty&&params.pore!==value)configure({...params,pore:value},q.paramsExact.progress,true);
  });
  at('progress').addEventListener('input',e=>{if(pageInactive()){syncProgress();return;}seek(e.target.value);});
  at('progress-exact').addEventListener('input',()=>{if(pageInactive())return;transport.suspend();clear(at('seek-error'),[at('progress-exact')]);});
  at('seek-form').addEventListener('submit',e=>{e.preventDefault();if(!dirty)seek(at('progress-exact').value);});
  at('step').addEventListener('click',()=>{
    const [n, f='']=q.paramsExact.progress.split('.');
    const pow=10n**BigInt(f.length);
    const value=BigInt(n+f)+10n*pow;
    const next=value>=100n*pow?'100':String(value/pow)+(f?'.'+String(value%pow).padStart(f.length,'0'):'');
    seek(next);
  });
  at('end').addEventListener('click',()=>seek('100'));at('back').addEventListener('click',()=>seek('0'));
  at('run').addEventListener('click',()=>{
    if(pageInactive())return;
    if(running){transport.suspend();return;}
    if(transport.getState().time===120){
      if(q.paramsExact.progress!=='100'){seek('100');return;}
      seek('0');
    }
    transport.start();
  });
  const orbit=stage&&Orbit?.mount(canvas,{getCamera:benchCamera,
    onCamera(c){clearPumpPress();setBenchCamera(c);nextStage();},enabled:()=>Boolean(stage)&&!pageInactive()&&!examining()&&benchView()==='orbit'});
  const gaugeOrbit=stage&&Orbit?.mount(canvas,{getCamera:()=>gaugeCamera,homePose:gaugeHome,
    onCamera(c){clearPumpPress();gaugeCamera=c;nextStage();},enabled:()=>Boolean(stage)&&!pageInactive()&&examining()&&gaugeView==='orbit'});
  function cancelGestures(){orbit?.cancel();gaugeOrbit?.cancel();}
  // Park the last presented sample, not elapsed wall time while RAF is stopped.
  // Keep the separate page lease until pageshow, even if visibility changes first.
  function parkObservation(){
    clearPumpPress();cancelGestures();transport.suspend();
    if(frame){cancelAnimationFrame(frame);frame=0;}
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)parkObservation();
    else if(!pageParked)presentStage();
  });
  window.addEventListener('pagehide',()=>{
    pageParked=true;parkObservation();
  });
  window.addEventListener('pageshow',()=>{
    const wasParked=pageParked;pageParked=false;
    if(wasParked&&!document.hidden)presentStage();
  });
  const activeOrbit=()=>examining()?gaugeOrbit:orbit;
  // Observe a tap without taking a free-orbit drag or a two-finger zoom.
  // The form button remains the keyboard / large-target equivalent.
  function controlAt(e){
    if(dirty||frame||pageInactive()||canvas.hidden||!stage)return null;
    if(!at('gauge-batch').disabled&&stage.hitGauge?.(e.clientX,e.clientY))return 'gauge';
    if(!running&&q.filtrate.containsLiquid&&stage.hitReceiver?.(e.clientX,e.clientY))return 'receiver-slide';
    return stage.hitPump?.(e.clientX,e.clientY)===true?'run':null;
  }
  const modified=e=>e.altKey||e.metaKey||e.ctrlKey||e.shiftKey;
  canvas.addEventListener('pointerdown',e=>{
    if(pumpPress){clearPumpPress();return;}
    if(e.button!==0||e.isPrimary===false||modified(e)||!Number.isFinite(e.pointerId))return;
    const action=controlAt(e);if(!action)return;
    if(e.buttons!==undefined&&e.buttons!==1)return;
    const r=canvas.getBoundingClientRect(),press={action,id:e.pointerId,x:e.clientX,y:e.clientY,
      slop:e.pointerType==='touch'?5:3,left:r.left,top:r.top,width:r.width,height:r.height,ownCapture:false};
    // The orbit handler already acquired this capture. Fixed views must
    // acquire it here. No lease is kept on a failed/absent capture.
    if(seenView()!=='orbit'&&!canvas.hasPointerCapture?.(press.id)){
      try{canvas.setPointerCapture?.(press.id);press.ownCapture=canvas.hasPointerCapture?.(press.id)===true;}catch(_){return;}
    }
    if(canvas.hasPointerCapture?.(press.id)!==true)return;
    pumpPress=press;
  });
  canvas.addEventListener('pointermove',e=>{
    if(pumpPress){
      const p=pumpPress;
      if(e.pointerId===p.id){
        const moved=n=>!Number.isFinite(n.clientX)||!Number.isFinite(n.clientY)||
          Math.hypot(n.clientX-p.x,n.clientY-p.y)>=p.slop;
        if(moved(e)||e.isPrimary===false||modified(e)||(e.buttons!==undefined&&e.buttons!==1)||
          canvas.hasPointerCapture?.(p.id)!==true||(e.getCoalescedEvents?.()??[]).some(moved))clearPumpPress();
      }
    }else if(e.pointerType==='mouse'&&!e.buttons){
      canvas.style.cursor=!modified(e)&&controlAt(e)?'pointer':'';
    }
  });
  // The orbit's target/bubble listener releases capture at pointerup.
  // Check ownership at the target's capture phase *before* that legitimate
  // release, then run the existing exact hardware pick in its usual order.
  canvas.addEventListener('pointerup',e=>{
    if(pumpPress?.id===e.pointerId)pumpPress.releaseCaptured=canvas.hasPointerCapture?.(e.pointerId)===true;
  },true);
  canvas.addEventListener('pointerup',e=>{
    const p=pumpPress;if(!p||p.id!==e.pointerId)return;
    const r=canvas.getBoundingClientRect(),moved=n=>!Number.isFinite(n.clientX)||!Number.isFinite(n.clientY)||
      Math.hypot(n.clientX-p.x,n.clientY-p.y)>=p.slop,
      ok=p.releaseCaptured===true&&e.button===0&&e.isPrimary!==false&&!modified(e)&&(e.buttons===undefined||e.buttons===0)&&
      !moved(e)&&!(e.getCoalescedEvents?.()??[]).some(moved)&&r.left===p.left&&r.top===p.top&&
      r.width===p.width&&r.height===p.height&&controlAt(e)===p.action;
    clearPumpPress();if(ok){
      if(p.action==='gauge')setGauge(({overview:'a',a:'b',b:'c',c:'a'})[gaugeChoice]);
      else at(p.action).click();
    }
  });
  for(const name of ['lostpointercapture','pointercancel','pointerleave'])canvas.addEventListener(name,e=>{
    if(!pumpPress||pumpPress.id===e.pointerId)clearPumpPress();
  });
  window.addEventListener('blur',clearPumpPress);
  for(const name of views)at(name).addEventListener('click',()=>{
    if(pageInactive())return;
    clearPumpPress();cancelGestures();if(examining())gaugeView=name;else setBenchView(name);
    syncView();nextStage();
  });
  at('yaw').addEventListener('click',()=>activeOrbit()?.turn(30,0));
  at('pitch').addEventListener('click',()=>activeOrbit()?.turn(0,30));
  at('view-reset').addEventListener('click',()=>{if(pageInactive())return;clearPumpPress();cancelGestures();if(examining())gaugeCamera={...gaugeHome};else setBenchCamera({...camBase});nextStage();});
  at('particles').addEventListener('change',()=>{
    if(pageInactive()){at('particles').checked=selectedParticles;return;}
    selectedParticles=at('particles').checked;clearPumpPress();cancelGestures();syncGauge();nextStage();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;cancelGestures();
    // Keep Three's existing context-restore listener and apparatus intact.
    noStage('3D 暂不可用；进度与物料记录仍可用。',true);
  });
  canvas.addEventListener('webglcontextrestored',e=>{
    if(e.isTrusted!==true||!parkedStage)return;
    const ticket=contextEpoch;
    requestAnimationFrame(()=>{
      if(ticket!==contextEpoch||!parkedStage)return;
      stage=parkedStage;parkedStage=null;
      canvas.hidden=false;at('fallback').hidden=true;
      for(const name of views)at(name).disabled=false;
      syncView();
      at('particles').disabled=false;syncDrawer();syncGauge();
      // Show only the latest committed observation, without moving focus or
      // touching the controls, clock, prediction or stored records.
      presentStage();
    });
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(nextStage).observe(viewport);
  else window.addEventListener('resize',nextStage);
  for(const el of document.querySelectorAll('[name=wf-prediction]'))el.addEventListener('change',()=>{
    if(pageInactive()){
      for(const input of document.querySelectorAll('[name=wf-prediction]'))input.checked=input.value===prediction;
      return;
    }
    prediction=el.value;checked=false;at('evidence-status').textContent='';
    locks();seeEvidence();
  });
  at('check').addEventListener('click',()=>{
    if(pageInactive()||!q.filtrate.containsLiquid||q.initial.salt<=0)return;
    checked=true;seeEvidence();report('check','已核对；可以对照下方盐的去向。');
  });
  at('store').addEventListener('click',()=>{
    if(pageInactive()||dirty||!journal)return;
    const r=journal.record(q);
    duplicateProgress=r?.code==='duplicate'?q.paramsExact.progress:null;
    report('sample-actions',r?.ok?saveReceipt:failedReceipt);
    seeEvidence();locks();
  });
  at('clear').addEventListener('click',()=>{if(pageInactive())return;journal?.clear?.();duplicateProgress=null;seeEvidence();locks();report('check','已清空记录。');});
  at('full').addEventListener('click',async()=>{try{fullFrom=at('full');await lab.requestFullscreen();}
    catch(_){at('full-status').textContent='当前窗口未能全屏，仍可直接投屏使用。';}});
  at('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===lab;at('exit').hidden=!active;
    if(active)(stage?canvas:at('exit')).focus();else{fullFrom?.focus();fullFrom=null;}nextStage();
  });
  showAppliedPore();draw();locks();
})();
