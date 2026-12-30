(() => {
  'use strict';
  const C=globalThis.ResistanceMeasureCore,S=globalThis.ResistanceMeasureStage,E=globalThis.ResistanceMeasureEvidence;
  const Orbit=globalThis.ReactionRateOrbit,g=id=>document.getElementById('rm-'+id);
  const lab=g('lab'),viewport=g('viewport'),canvas=g('canvas');
  const meterViews=['meter-a','meter-v'],views=['orbit','front','top','switch',...meterViews], rotations=['yaw','pitch','view-reset'].map(g);
  const starter=Object.freeze({azimuth:338,elevation:25,zoom:1,allowCrop:false});
  const names={BP:'电源正端',BM:'电源负端',LP:'串联电阻左端',LM:'串联电阻右端',RP:'样品左端',RM:'样品右端',
    AC:'电流表 COM',A06:'电流表 0.6 A',A3:'电流表 3 A',VC:'电压表 COM',V3:'电压表 3 V',V15:'电压表 15 V'};
  const sampleName={x1:'样品甲',x2:'样品乙',x3:'样品丙'};
  const labels={off:'开关断开',unwired:'未接线',floating:'无参考读数',indeterminate:'读数未定',blocked:'受保护',
    conflict:'端子冲突',overload:'超量程',reversed:'表极接反'};
  const groupError={
    'switch-open':'先闭合开关获取一组读数。','target-shorted':'样品被短接，这组不能测。',
    'unwired-meter':'两只表都要正确接入。','target-floating':'目标样品不在有参考的回路。',
    'floating-meter':'测点浮空，不能记录无参考的数。','zero-current':'没有目标通过电流，不能用 U/I。',
    'limiter-not-series':'保留已知电阻与样品串联，不能绕过。',
    'ammeter-wrong-branch':'电流表没有只测样品所在支路。','ammeter-indeterminate':'电流表和旁路线重叠，读数未定。',
    'voltmeter-wrong-nodes':'电压表有读数，但两端不是目标样品的两端。',
    'meter-overload':'有电表超出量程，数值不进入记录。','meter-reversed':'表极接反，先断开再调整。',
    'zero-target-voltage':'没有目标电压，不能拿这组核对未知量。'
  };
  let focusRow=null;
  let state=C?.initial({wires:C.presets.blank}),q=state?.solution;
  let dirty=false,stage=null,armed=null,camera={...starter},view='orbit',frame=0,focusFrom=null,meterReturn=null;
  let verifyResult=null,checkedEstimate=null,showGraph=false,noted='',pointer=null,plotted=null,orbit=null;
  let spares=false;
  let retainedStage=null,retainedDigital=true,contextEpoch=0;
  const DIGITS = C?.readoutDigits ?? 4;
  const smallReading = 10**(-DIGITS);
  const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:DIGITS,useGrouping:false});
  function fallback(reason='当前设备未能开启 3D，仍可用端子按钮接线、读表和核算。',retain=false){
    spares=false;cancelPress();orbit?.cancel?.();plotted=null;
    if(stage){
      if(retain){retainedStage=stage;retainedDigital=g('digital').checked;}
      else stage.destroy?.();
    }
    stage=null;canvas.hidden=true;g('fallback').hidden=false;
    g('fallback').textContent=reason;[...views.map(g),...rotations,g('digital')].forEach(b=>{b.disabled=true;});
    g('digital').checked=true;g('angle').textContent='';
  }
  if(!q?.ok){fallback('未能载入虚拟电路。请重新加载页面。');for(const el of lab.querySelectorAll('input,select,button'))el.disabled=true;return;}
  try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Resistance stage initialization failed.',err);}
  if(!stage)fallback();
  const readouts=[['A','电流表'],['V','电压表']].map(([key,name])=>{
    const card=document.createElement('article'),label=document.createElement('strong'),value=document.createElement('span'),info=document.createElement('small');
    label.textContent=name;value.className='local-time';card.append(label,value,info);g('overview').append(card);return {key,card,value,info};
  });
  const onDeck=new Map(C.PORTS.map(id=>{
    const b=document.createElement('button');b.type='button';b.textContent=names[id]||id;
    b.dataset.port=id;b.dataset.device=id.startsWith('A')?'A':id.startsWith('V')?'V':id.startsWith('L')?'L':id.startsWith('R')?'R':'E';
    b.addEventListener('click',()=>choose(id));g('ports').append(b);return [id,b];
  }));
  function trouble(message){g('error').textContent=message||'';g('error').hidden=!message;}
  function meterText(m){
    if(!m?.readable)return labels[m?.status]||'无读数';
    const val=m.value;
    return val>0&&val<smallReading?'<'+fmt.format(smallReading):fmt.format(m.displayValue??val);
  }
  function reactionText(){
    const code=q.experiment.code;
    if(code==='ready')return '两只表都在测同一件样品。';
    if(!q.closed)return stage?'开关断开。点端子接线，点中间的 '+state.limiterOhms+' Ω 电阻换件。':'开关断开，可以改接线。';
    if(q.devices.V.placement==='source'&&q.devices.V.readable)return '读到了电源两端，不是样品压降。';
    return groupError[code]||'这一组不具备有效测量条件。';
  }
  let away=false;
  const shown=kind=>!away&&!document.hidden&&plotted?.q===q&&plotted.camera===camera&&
    plotted.view===view&&stage?.hasPresented?.(q,kind)===true;
  function renderMeter(){
    for(const x of readouts){
      const meter=q.devices[x.key];x.card.dataset.status=meter.status;x.card.dataset.placement=meter.placement;
      const analog=meter.readable&&!g('digital').checked;
      x.value.textContent=analog?(shown(x.key)?'请读表针':'等待表针画面'):meterText(meter)+(meter.readable?' '+x.key:'');
      const nearEnd=meter.readable&&meterText(meter)===fmt.format(meter.range);
      const boundary=meter.fullScale?' · 恰到满刻度':nearEnd?' · 读数取近似，未到满刻度':'';
      x.info.textContent=meter.range?'当前量程：'+meter.range+' '+x.key+boundary:'量程端子尚未确定';
    }
  }
  function portLocks(){
    for(const [id,b] of onDeck){ const active=id===armed;
      b.setAttribute('aria-pressed',String(active));b.disabled=state.closed||dirty;}
    g('cancel-wire').disabled=!armed||state.closed||dirty;
    g('port-status').textContent=armed?'已选 '+names[armed]+'，再选另一端。':'';
  }
  function renderWires(){
    const parent=g('wires');
    if(parent.dataset.wiring===JSON.stringify([state.wires,state.closed,dirty]))return;
    parent.dataset.wiring=JSON.stringify([state.wires,state.closed,dirty]);parent.replaceChildren();
    if(!state.wires.length){const x=document.createElement('p');x.className='hint';x.textContent='尚未连线。';parent.append(x);}
    state.wires.forEach(([a,b],i)=>{
      const row=document.createElement('div'),text=document.createElement('span'),cut=document.createElement('button');
      cut.type='button';cut.textContent='删这根';cut.setAttribute('aria-label','删除 '+names[a]+' 至 '+names[b]+' 的连线');
      cut.disabled=state.closed||dirty;text.textContent=names[a]+' ↔ '+names[b];
      cut.addEventListener('click',()=>{armed=null;apply(C.configure(state,{wires:state.wires.filter((_,j)=>j!==i)}),null,false);onDeck.get(a)?.focus();});
      row.append(text,cut);parent.append(row);
    });
  }
  function paint(){
    if(!stage||away||document.hidden)return;
    plotted=null;
    try{
      if(stage.render({solution:q,state,camera,view,armed,spares,showResults:!!verifyResult})===false){fallback();return;}
      plotted={q,camera,view,spares,w:canvas.clientWidth,h:canvas.clientHeight};
      const deg=n=>Math.round((n+360)%360)%360;
      g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Resistance stage render failed.',err);fallback();}
    finally{renderMeter();}
  }
  function sceneSoon(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});}
  function draw(){
    spares=false;renderMeter();portLocks();renderWires();
    for(const id of ['volts','sample','limiter','apply','three','six','template','wrong','unwire'])g(id).disabled=state.closed;
    g('power').disabled=dirty;
    g('power').setAttribute('aria-pressed',String(state.closed));
    g('power').textContent=state.closed?'断开开关':'闭合开关';
    g('store').disabled=dirty||!state.closed;
    g('graph').setAttribute('aria-pressed',String(showGraph));
    g('graph').textContent=showGraph?'隐藏 U–I 图':'显示 U–I 图';
    E?.render?.(g('evidence'),{solution:q,records:state.records,verification:verifyResult,showGraph,notice:noted,dirty,focus:focusRow});
    sceneSoon();
  }
  function apply(result,message=null,fill=false){
    if(!result.ok){noted='';trouble(result.field==='experiment'?reactionText():result.message);draw();return false;}
    const oldSample=state.sampleId;
    cancelPress();state=result.state;q=state.solution;trouble(null);
    if(oldSample!==state.sampleId){
      focusRow=null;
      verifyResult=null;checkedEstimate=null;g('guess').value='';g('verify-status').textContent='换了样品，旧读数不再用于本轮。';
    }
    if(fill){dirty=false;g('volts').value=state.voltsExact;g('sample').value=state.sampleId;g('limiter').value=String(state.limiterOhms);}
    noted=message||'';g('message').textContent=message||reactionText();draw();return true;
  }
  function choose(id){
    if(!onDeck.has(id)||state.closed||dirty)return;
    trouble(null);
    if(armed===id){armed=null;draw();return;}
    if(!armed){armed=id;draw();return;}
    const first=armed;armed=null;
    apply(C.configure(state,{wires:[...state.wires,[first,id]]}),null,false);
  }
  function previewWire(wires){armed=null;apply(C.configure(state,{wires}),null,false);}
  function preset(wires,text){armed=null;apply(C.configure(state,{wires}),text,false);}
  g('template').addEventListener('click',()=>preset(C.presets.correct,'正确对照已搭好。闭合后，两表测的是同一件样品。'));
  g('wrong').addEventListener('click',()=>{
    const wires=C.presets.correct.map(([a,b])=>a==='V15'?[a,'BP']:a==='VC'?[a,'BM']:[a,b]);
    preset(wires,'伏表改跨电源。闭合后看读数是否还能当样品压降。');
  });
  g('unwire').addEventListener('click',()=>previewWire(C.presets.blank));
  g('cancel-wire').addEventListener('click',()=>{cancelInput();armed=null;trouble(null);draw();});
  for(const id of ['volts','sample','limiter'])g(id).addEventListener(id==='volts'?'input':'change',()=>{
    armed=null;dirty=true;trouble(null);
    g('message').textContent='设置有改动，先应用。';draw();
  });
  g('setup').addEventListener('submit',e=>{
    e.preventDefault();apply(C.configure(state,{volts:g('volts').value,sampleId:g('sample').value,limiterOhms:g('limiter').value}),'已应用这一轮条件。',true);
  });
  for(const [id,v] of [['three','3'],['six','6']])g(id).addEventListener('click',()=>{
    if(dirty){trouble('先应用正在编辑的条件，再单独切换电源。');return;}
    apply(C.configure(state,{volts:v}),null,true);
  });
  function setPower(closed){
    if(dirty||state.closed===closed)return;
    armed=null;apply(C.power(state,closed));
  }
  g('power').addEventListener('click',()=>setPower(!state.closed));
  g('store').addEventListener('click',()=>{
    if(away||document.hidden||dirty||!state.closed)return;
    if(!g('digital').checked&&q.experiment.recordable&&(!shown('A')||!shown('V'))){
      renderMeter();
      trouble('未记录。请等两只表针同屏显示后再存，或打开辅助数字读数。');
      sceneSoon();return;
    }
    const result=C.record(state);
    if(result.ok){focusRow=result.state.records.length-1;verifyResult=null;checkedEstimate=null;g('verify-status').textContent='';}
    apply(result,'已存同一时刻的 U 和 I。',false);
  });
  g('graph').addEventListener('click',()=>{showGraph=!showGraph;draw();});
  g('evidence').addEventListener('click',e=>{
    const b=e.target.closest('button[data-rm-locate],button[data-rm-restore]');
    if(!b||b.disabled)return;
    const restoring=b.hasAttribute('data-rm-restore');
    const i=Number(b.dataset.rmRestore??b.dataset.rmLocate),row=state.records[i];
    if(!row)return;
    if(restoring){
      if(state.closed||dirty)return;
      const result=C.restore(state,row);
      if(result.ok){armed=null;focusRow=i;}
      if(apply(result,'已复接第 '+(i+1)+' 组。开关仍断开，闭合后可重测。',true))g('power').focus();
      return;
    }
    focusRow=i;showGraph=true;draw();
    g('evidence').querySelector('[data-rm-locate="'+i+'"]')?.focus({preventScroll:true});
    g('evidence').querySelector('.rme-chart')?.scrollIntoView({block:'nearest'});
  });
  g('digital').addEventListener('change',draw);
  // A verdict belongs to the submitted estimate, not the next edited draft.
  // Keep authentic same-sample meter records available even while the circuit is open.
  g('guess').addEventListener('input',()=>{
    if(checkedEstimate===null||g('guess').value===checkedEstimate)return;
    checkedEstimate=null;verifyResult=null;g('verify-status').textContent='';draw();
  });
  g('verify-form').addEventListener('submit',e=>{
    e.preventDefault();
    checkedEstimate=g('guess').value;
    const r=C.verifyEstimate(state,checkedEstimate);
    verifyResult=r.ok?r:null;
    g('verify-status').textContent=!r.ok?r.message:r.approximate?
      '这个估算与表格读数相符。表格数值已舍入，两组 U ÷ I 可略有差异。':
      sampleName[state.sampleId]+'的两组理想模型比值一致；表格舍入后，算出的商可能略有差异。';
    draw();
  });

  function cancelPress(){
    const p=pointer;pointer=null;
    if(p?.manual)try{if(canvas.hasPointerCapture?.(p.id)!==false)canvas.releasePointerCapture?.(p.id);}catch(_){}
  }
  const pageReady=()=>!!stage&&!document.hidden&&!dirty&&
    plotted?.q===q&&plotted.camera===camera&&plotted.view===view&&plotted.spares===spares;
  const hasPoint=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  const switchSide=id=>id==='power-on'||id==='power-off';
  // A tray tap can only install a real spare or dismiss the tray. Never let
  // the same release reach a terminal or the power rocker behind it.
  const spare=id=>id?.startsWith('spare-');
  const part=id=>id==='limiter'||id==='dismiss'||id==='emf-knob'||id==='sample-selector'||spare(id);
  function pickTarget(x,y){
    const id=stage.pickTarget?stage.pickTarget(x,y,true):stage.pick(x,y);
    return spares&&!spare(id)?'dismiss':id;
  }
  function closeTray(){
    if(!spares)return;
    spares=false;portLocks();sceneSoon();
  }
  function selectPart(id){
    if(id==='dismiss'){closeTray();return;}
    if(id==='sample-selector'){
      if(state.closed||dirty||armed||spares)return;
      const field=g('sample'),details=g('setup').closest('details');
      if(details&&!field.disabled){details.open=true;field.focus({preventScroll:true});field.scrollIntoView?.({block:'nearest'});}
      return;
    }
    if(id==='emf-knob'){
      if(state.closed||dirty||armed||spares)return;
      const field=g('volts'),details=g('setup').closest('details');
      if(details&&!field.disabled){details.open=true;field.focus();}
      return;
    }
    if(state.closed){g('port-status').textContent='先断开开关，再换串联电阻。';return;}
    if(dirty||armed)return;
    if(id==='limiter'){
      spares=true;g('port-status').textContent='点上方备件换下 '+state.limiterOhms+' Ω 电阻。点空白处取消。';sceneSoon();return;
    }
    const next=Number(id.slice(6));
    if(spares&&C.limiterChoices.includes(next)&&next!==state.limiterOhms)
      apply(C.configure(state,{limiterOhms:next}),'已换上 '+next+' Ω 串联电阻。开关仍断开。',true);
  }
  const canvasBox=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
  const switchReady=()=>canvas.clientWidth>0&&canvas.clientHeight>0&&plotted.w===canvas.clientWidth&&plotted.h===canvas.clientHeight;
  const permit=id=>!meterViews.includes(view)&&(part(id)?
    switchReady()&&!armed&&(id==='limiter'||(id==='emf-knob'||id==='sample-selector'?!state.closed&&!spares:spares&&!state.closed)):switchSide(id)?switchReady():!state.closed);
  const onSampleCanvas=e=>!away&&!canvas.hidden&&!e.shiftKey&&
    document.elementFromPoint?.(e.clientX,e.clientY)===canvas;
  const samplePoint=e=>onSampleCanvas(e)&&document.hasFocus?.()!==false;
  // Register before the orbit controller so pointerup can confirm capture.
  canvas.addEventListener('pointerdown',e=>{
    if(pointer){cancelPress();return;}
    if(!pageReady()||!hasPoint(e)||!Number.isFinite(e.pointerId)||e.isPrimary===false||e.button!==0||
      e.ctrlKey||e.altKey||e.metaKey)return;
    const port=pickTarget(e.clientX,e.clientY);if(!port||!permit(port))return;
    if(port==='sample-selector'){if(!onSampleCanvas(e))return;canvas.focus({preventScroll:true});if(!samplePoint(e))return;}
    const toggle=switchSide(port);
    if(toggle&&(!Number.isFinite(e.timeStamp)||e.isPrimary!==true||e.buttons!==1||
      (port==='power-on')===state.closed))return;
    if(!toggle&&(!Number.isFinite(e.timeStamp)||e.isPrimary!==true||e.buttons!==1||
      !['mouse','pen','touch'].includes(e.pointerType)))return;
    const manual=view!=='orbit';
    if(manual){
      try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)return;}catch(_){return;}
      canvas.focus({preventScroll:true});e.preventDefault();
    }
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,port,manual,slop:e.pointerType==='touch'?5:3,
      toggle,kind:e.pointerType,stamp:e.timeStamp,last:e.timeStamp,box:toggle||part(port)?canvasBox():null};
  });
  const moved=(p,e)=>!hasPoint(e)||Math.hypot(e.clientX-p.x,e.clientY-p.y)>=p.slop;
  const older=(p,e)=>Number.isFinite(e.timeStamp)&&e.timeStamp<(p.toggle?p.stamp:p.last);
  const sameSwitch=(p,e)=>{
    const r=canvasBox();return e.isPrimary===true&&e.pointerType===p.kind&&Number.isFinite(e.timeStamp)&&
      !e.ctrlKey&&!e.altKey&&!e.metaKey&&p.box.every((v,i)=>v===r[i]);
  };
  // The real I/O rocker is a single tap, not a swept contact whose
  // final coordinates happen to return to the original physical half.
  function switchPacket(p,e,up=false){
    if(e.pointerId!==p.id||!sameSwitch(p,e)||moved(p,e)||e.timeStamp<p.last||p.port==='sample-selector'&&!samplePoint(e)||
      (up?e.button!==0||e.buttons!==0:e.buttons!==1||![-1,0].includes(e.button)))return false;
    let batch;try{batch=e.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!Array.isArray(batch))return false;
    let previous=p.last;
    for(let i=0;i<batch.length;i++){
      const k=batch[i],release=up&&i===batch.length-1&&k?.timeStamp===e.timeStamp&&
        k.clientX===e.clientX&&k.clientY===e.clientY&&k.button===0&&k.buttons===0;
      if(!k||k.pointerId!==p.id||!sameSwitch(p,k)||moved(p,k)||k.timeStamp<previous||k.timeStamp>e.timeStamp||p.port==='sample-selector'&&!samplePoint(k)||
        (!release&&(k.buttons!==1||![-1,0].includes(k.button))))return false;
      previous=k.timeStamp;
    }
    return true;
  }
  // A real jack selection must stay a tap by the same single input
  // owner. Native platforms may batch the out-and-back path into one
  // move, or report a mouse/pen chord before its final clean release.
  const sameTerminal=(p,e)=>e.isPrimary===true&&e.pointerType===p.kind&&
    Number.isFinite(e.timeStamp)&&!e.ctrlKey&&!e.altKey&&!e.metaKey;
  const terminalMove=(p,e)=>!sameTerminal(p,e)||e.buttons!==1||
    ![-1,0].includes(e.button)||moved(p,e);
  const terminalSamples=(p,e)=>(e.getCoalescedEvents?.()||[]).filter(k=>
    k.pointerId===p.id&&k.pointerType===p.kind&&Number.isFinite(k.timeStamp)&&
    k.timeStamp>=p.last&&k.timeStamp<=e.timeStamp);
  canvas.addEventListener('pointermove',e=>{const p=pointer;if(p?.id!==e.pointerId||older(p,e))return;
    if(p.toggle||part(p.port)){
      if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.last)return;
      if(canvas.hasPointerCapture?.(p.id)===false||!switchPacket(p,e))cancelPress();else p.last=e.timeStamp;
      return;
    }
    if(canvas.hasPointerCapture?.(p.id)!==true||terminalMove(p,e)||
      terminalSamples(p,e).some(k=>terminalMove(p,k))){cancelPress();return;}
    p.last=e.timeStamp;
  });
  canvas.addEventListener('pointerup',e=>{
    const p=pointer;if(!p||e.pointerId!==p.id||older(p,e))return;
    if(p.toggle&&Number.isFinite(e.timeStamp)&&e.timeStamp<p.last)return;
    const captured=p.toggle?canvas.hasPointerCapture?.(p.id)!==false:canvas.hasPointerCapture?.(p.id)===true,
      qualified=(!p.toggle&&!part(p.port))||switchPacket(p,e,true);cancelPress();
    if(!captured||!qualified||!pageReady()||!permit(p.port)||moved(p,e)||pickTarget(e.clientX,e.clientY)!==p.port)return;
    if(part(p.port)){selectPart(p.port);return;}
    if(p.toggle){
      if(sameSwitch(p,e)&&e.button===0&&e.buttons===0)setPower(p.port==='power-on');
    }else if(sameTerminal(p,e)&&e.button===0&&e.buttons===0)choose(p.port);
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    const p=pointer;if(!p||e.pointerId!==p.id||older(p,e))return;
    if(type==='lostpointercapture'&&canvas.hasPointerCapture?.(p.id))return;
    cancelPress();
  });
  function cancelInput(){cancelPress();orbit?.cancel?.();closeTray();}
  orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,enabled:()=>!!stage&&view==='orbit',
    onCamera(n){cancelPress();closeTray();camera=n;sceneSoon();}});
  canvas.addEventListener('blur',cancelInput);
  window.addEventListener('blur',cancelInput);
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&spares){cancelInput();e.preventDefault();return;}
    if(e.key==='Escape'&&pointer&&(pointer.toggle||(!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey))){cancelInput();e.preventDefault();}
  });
  for(const name of views)g(name).addEventListener('click',()=>{
    cancelInput();
    if(meterViews.includes(name)){
      if(view===name){view=meterReturn??'orbit';meterReturn=null;}
      else{if(!meterViews.includes(view))meterReturn=view;view=name;}
    }else{view=name;meterReturn=null;}
    views.forEach(v=>g(v).setAttribute('aria-pressed',String(view===v)));
    rotations.forEach(n=>{n.disabled=view!=='orbit';});sceneSoon();
  });
  g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));
  g('view-reset').addEventListener('click',()=>{cancelInput();camera={...starter};sceneSoon();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;
    fallback(undefined,true);draw();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const ticket=contextEpoch;
    requestAnimationFrame(()=>{
      if(ticket!==contextEpoch||stage||!retainedStage)return;
      // Wait until Three has restored the same renderer, then use the
      // teacher's current wiring and source, not the pre-loss snapshot.
      stage=retainedStage;retainedStage=null;canvas.hidden=false;g('fallback').hidden=true;
      for(const name of views)g(name).disabled=false;
      rotations.forEach(n=>{n.disabled=view!=='orbit';});
      g('digital').disabled=false;g('digital').checked=retainedDigital;
      if(frame)cancelAnimationFrame(frame);frame=0;
      paint();if(stage)renderMeter();
    });
  });
  function suspend(){cancelInput();plotted=null;renderMeter();}
  window.addEventListener('pagehide',()=>{away=true;suspend();});
  window.addEventListener('pageshow',()=>{away=false;sceneSoon();});
  document.addEventListener('visibilitychange',()=>{suspend();if(!document.hidden)sceneSoon();});
  function resized(){cancelInput();plotted=null;sceneSoon();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe(viewport);else window.addEventListener('resize',resized);
  g('full').addEventListener('click',async()=>{try{focusFrom=g('full');await lab.requestFullscreen();}
    catch(_){g('full-status').textContent='当前窗口不能全屏，仍可直接投屏。';}});
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    cancelInput();const here=document.fullscreenElement===lab;g('exit').hidden=!here;
    if(here)(stage?canvas:g('exit')).focus();else{focusFrom?.focus();focusFrom=null;}sceneSoon();
  });
  g('limiter').value=String(state.limiterOhms);g('message').textContent=reactionText();draw();
})();
