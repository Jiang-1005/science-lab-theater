(() => {
  'use strict';
  const C=globalThis.DensityMeasureCore, S=globalThis.DensityMeasureStage, E=globalThis.DensityMeasureEvidence, Orbit=globalThis.ReactionRateOrbit;
  const get=id=>document.getElementById('dm-'+id);
  const lab=get('lab'),canvas=get('canvas'),viewport=get('viewport'),theater=get('theater'),display2D=get('display-2d');
  const fields=['mass','volume','water','capacity'],views=['orbit','front','meniscus','top'];
  const angles=['yaw','pitch','view-reset'].map(get);
  const starter=Object.freeze({azimuth:342,elevation:21,zoom:1,allowCrop:false});
  const phaseText={
    'awaiting-mass':'先称干样质量。',
    'awaiting-baseline':'样品没进水时，平视凹液面最低处，再存初读。',
    'ready-to-immerse':'已存初读。切到正面，可拖样品升降；上下键细调。',
    immersing:'所排体积只是浸入部分；还不能拿来算整块样品密度。',
    'ready-final':'样品已完全浸没，平视凹液面最低处，再存末读。',
    measured:'三次读数已齐。用末读减初读，再算密度。'
  };
  const nfmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}), fmt=x=>x>0&&x<.001?'<0.001':nfmt.format(x);
  let state=C?.initial(),q=state?C.model(state):null;
  let dirty=false, volumeVerified=false, rejection=null, answer=null, transferChecked=false;
  let stage=null,camera={...starter},view='orbit',pending=0,fullFrom=null,lastFallback=null;
  const consumedSampleMove=new WeakSet();
  const gripFrame=(bench,owner)=>view==='front'?bench?.frontShown?.(owner):bench?.orbitGripShown?.(owner);
  let hold=null,restAir=null,pageActive=true,pageEpoch=0,restDepth=0;
  const depthLimit=model=>S?.depthLimit?.(model)??0;
  // This is a position of the existing 3D carriage, not another scientific
  // reading. Commit it only after a frame of this exact scene/camera; do
  // not add a trial, a 2D reading, or any new record permission.
  let lastDrawn3D=null,lastDrawnSurface=null,finalRetryFor=null,earlyRetry=null,orbit=null,manualScale=false;
  const notebook=E?.create?.();
  let lcdSide=0,lcdDraw=null,tapStart=null,tapEnd=null,lastLcdTap=null;
  const touchIds=new Set(),lcdHelp='称量前可双击秤屏，或在画面上按回车近看；Esc 返回。';
  const canvasText=canvas.getAttribute('aria-label')||'';
  function clearTaps(){tapStart=tapEnd=lastLcdTap=null;touchIds.clear();}
  function leaveLcd(){const was=lcdSide;lcdSide=0;lcdDraw=null;clearTaps();return !!was;}

  const observationActive=()=>pageActive&&!document.hidden;
  const earlySteps=[
    {id:'weigh',allowed:()=>q.canWeigh,subject:'干样画面',action:'称干样'},
    {id:'baseline',allowed:()=>q.canRecordInitial,subject:'初始液面',action:'存初读'}
  ];
  function earlyWaiting(step){
    if(!step.allowed())return false;
    if(!observationActive())return true;
    if(!showingStage())return !currentFallback();
    const shown=lastDrawn3D;
    if(!shown||!currentVisibleDraw()||shown.trial!==q.trial)return true;
    if(step.id==='weigh')return shown.phase!=='awaiting-mass'||shown.paramsExact.mass!==q.paramsExact.mass;
    // After weighing, the dry sample is moved from the pan to the empty
    // air above the rim. Either displayed pose has the same observed zero-
    // immersion liquid level, so don't add a synthetic delay to that reading.
    return shown.immersionExact!=='0'||shown.cylinderReadingExact!==q.cylinderReadingExact;
  }
  const showingStage=()=>Boolean(stage)&&!manualScale;
  // A renderer may use a parent's dimensions even when the real canvas
  // has no readable surface. Treat a measurement as shown only on a
  // visible canvas of the same physical CSS size as the delivered frame.
  function visibleDrawSurface(){
    if(!observationActive()||canvas.hidden)return null;
    const r=canvas.getBoundingClientRect?.(),size=[r?.width,r?.height,canvas.clientWidth,canvas.clientHeight];
    return size.every(n=>Number.isFinite(n)&&n>=30)?size:null;
  }
  function sameDrawSurface(a,b){return !!a&&!!b&&a.every((n,i)=>n===b[i]);}
  function wideViewLabel(different=false){
    // Same four-character footprint as the original four-column button.
    const button=get('meniscus'),label=different?'非同倍率':'平视液面',
      accessible=different?'平视凹液面；与窄筒非同倍率，按刻度比较体积':'平视凹液面';
    if(button.textContent!==label)button.textContent=label;
    if(button.getAttribute('aria-label')!==accessible)button.setAttribute('aria-label',accessible);
    if(different)button.setAttribute('title','与同容量窄筒非同倍率，不直接比较画面高度。');
    else if(button.hasAttribute('title'))button.removeAttribute('title');
  }
  function forgetVisibleDraw(){lastDrawn3D=null;lastDrawnSurface=null;lcdDraw=null;wideViewLabel();}
  function currentVisibleDraw(){
    const epoch=pageEpoch,bench=stage,shown=lastDrawn3D,receipt=lastDrawnSurface,
      valid=!!(sameDrawSurface(receipt,visibleDrawSurface())&&bench?.presented?.(shown));
    if(epoch!==pageEpoch||bench!==stage||shown!==lastDrawn3D||receipt!==lastDrawnSurface||!observationActive())return false;
    if(!valid)forgetVisibleDraw();
    return valid;
  }
  function syncCameraControls(){
    const active=showingStage();
    for(const name of views)get(name).disabled=!active;
    for(const angle of angles)angle.disabled=!active||view!=='orbit';
    if(display2D){
      display2D.disabled=!stage;
      display2D.setAttribute('aria-pressed',String(!active));
    }
  }
  function fallbackVisible(){
    const chart=get('fallback-scale'),area=chart?.getBoundingClientRect?.();
    return !!(observationActive()&&canvas.hidden&&!get('fallback').hidden&&chart&&!chart.hidden&&
      area?.width>=30&&area?.height>=30);
  }
  function currentFallback(){
    const valid=lastFallback===q&&fallbackVisible();if(!valid)lastFallback=null;
    return valid;
  }
  function drawFallback(){
    if(currentFallback()||!observationActive())return;
    const chart=get('fallback-scale');
    if(!chart||!canvas.hidden||get('fallback').hidden)return;
    const svg=E?.liveScale?.(q)??'';
    chart.innerHTML=svg;
    lastFallback=svg&&fallbackVisible()?q:null;
  }
  function showScale(reason='当前显示二维刻度。'){
    const banner=get('fallback'),note=get('fallback-note')??banner;
    canvas.hidden=true;banner.hidden=false;note.textContent=reason;
    theater?.setAttribute('aria-label','二维固体密度实验台');
    get('angle').textContent='';
    forgetVisibleDraw();drawFallback();if(q?.ok)syncFinalGate();
    return note;
  }
  function fallback(reason){
    leaveLcd();releaseSample(false);
    const from=document.activeElement;
    // A renderer failure is permanent for this visit, unlike a teacher's view choice.
    orbit?.destroy();orbit=null;
    stage?.destroy?.();stage=null;
    const note=showScale(reason);syncCameraControls();
    // If restoring 3D actually fails, do not leave the user on the disabled new mode button.
    if(display2D&&from===display2D&&observationActive()&&
      (document.activeElement===from||document.activeElement===document.body)){
      note.setAttribute('tabindex','-1');note.focus();
    }
  }
  if(!q?.ok){
    fallback('未能载入密度模型，请重新加载页面。');
    for(const el of lab.querySelectorAll('input,button,select'))el.disabled=true;
    return;
  }
  try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Density measure stage initialization failed.',err);}
  if(!stage)fallback();else syncCameraControls();
  const cards=['本轮干样','量筒当前读数','存下的初读','存下的末读'].map(title=>{
    const card=document.createElement('article'),heading=document.createElement('strong'),value=document.createElement('span');
    heading.textContent=title;value.className='local-time';card.append(heading,value);get('overview').append(card);
    return {card,heading,value};
  });
  const precision=document.createElement('details'),summary=document.createElement('summary');
  precision.id='dm-exact-readings';precision.hidden=true;precision.className='hint';
  precision.style.overflowWrap='anywhere';summary.textContent='精确读数';
  const exactPair=Array.from({length:3},()=>document.createElement('p'));
  precision.append(summary,...exactPair);get('volume-form').append(precision);
  const report=(out,text)=>{out.hidden=!text;out.textContent=text||'';};
  // In this exercise a final measurement is an observation, not a
  // prediction from a newer solver state. The SVG path draws synchronously.
  function waitingForFinalView(){
    return q.canRecordFinal&&(!observationActive()||
      (showingStage()?(lastDrawn3D!==q||!currentVisibleDraw()):!currentFallback()));
  }
  // A new trial can change both the LCD mass and the water level before
  // the next 3D frame. Its first two readings must be observations as well.
  function observeEarly(step,measure){
    if(earlyWaiting(step)){earlyRetry={model:q,step};syncFinalGate();refreshObservation();return;}
    act(measure(state));
  }
  function syncFinalGate(){
    const waiting=waitingForFinalView(),button=get('final'),note=get('progress-note');
    for(const step of earlySteps){
      const el=get(step.id);
      if(earlyWaiting(step)){if(el.getAttribute('aria-disabled')!=='true')el.setAttribute('aria-disabled','true');}
      else el.removeAttribute('aria-disabled');
    }
    // Keep focus and give the same live status to keyboard users. This
    // attribute is paired with a guard on the existing activation handler.
    if(waiting){if(button.getAttribute('aria-disabled')!=='true')button.setAttribute('aria-disabled','true');}
    else button.removeAttribute('aria-disabled');
    const retry=finalRetryFor===q;
    const currentEarly=earlySteps.find(step=>step.allowed());
    const earlyWait=currentEarly&&earlyWaiting(currentEarly),earlyRetried=currentEarly&&earlyRetry?.model===q&&earlyRetry.step===currentEarly;
    const earlyMessage=earlyWait?(earlyRetried?'这次没存。'+currentEarly.subject+'出现后，请再按一次「'+currentEarly.action+'」。':
      '等'+currentEarly.subject+'出现后，再按「'+currentEarly.action+'」。'):
      earlyRetried?'已显示'+currentEarly.subject+'。请再按一次「'+currentEarly.action+'」。':null;
    const canLower=q.canRecordFinal&&showingStage()&&(view==='front'||view==='orbit')&&depthLimit(q)>0;
    const depthHint=canLower?(restDepth>0?'样品已在水面下。上下拖动比较液面，再平视存末读。':
      '样品已全浸。可继续往下拖，比较液面；或平视存末读。'):null;
    const message=earlyMessage??(waiting?(retry?'这次没存。全浸画面出现后，请再按一次「存末读」。':'等全浸画面出现后，再存末读。'):
      retry&&q.canRecordFinal?'已显示全浸。请再按一次「存末读」。':depthHint||phaseText[q.phase]||'');
    if(note.textContent!==message)note.textContent=message;
  }
  function paint(keyStep=null){
    if(!showingStage())return;
    const epoch=pageEpoch,bench=stage,current=()=>epoch===pageEpoch&&stage===bench&&observationActive(),
      surface=visibleDrawSurface();
    if(!surface){releaseSample(false);if(epoch===pageEpoch){forgetVisibleDraw();syncFinalGate();}return;}
    try{
      if(hold&&!validHold(hold))releaseSample(false);
      if(!current())return;
      if(hold&&!gripFrame(bench,q)){releaseSample(false);if(current()){forgetVisibleDraw();repaint();}return;}
      const h=hold;
      const op=hold?.next;let rendered=q,result=null;const owner=q;
      if(op&&String(op.percent)!==q.immersionExact){
        result=C.setImmersion(state,op.percent);
        if(!result.ok){releaseSample(false);if(!current())return;act(result);result=null;}else rendered=C.model(result.state);
      }
      if(!current())return;
      if(hold)hold.next=null;
      const depth=h?h.depth:keyStep!==null?keyStep:restDepth;
      const deliveredDraw=bench.render({model:rendered,extraDepth:depth,camera,view:lcdSide?'balance':view,lcdSide,airBottom:hold?hold.air:(restAir?.owner===q?restAir.y:null)});
      // A renderer callback can retire the page and reopen it before returning.
      // The old render transaction cannot name the newly active page.
      if(!current())return;
      if(deliveredDraw===false){fallback();return;}
      const delivered=visibleDrawSurface(),ready=!!(sameDrawSurface(surface,delivered)&&bench.presented?.(rendered));
      if(!current())return;
      if(!ready||q!==owner){
        releaseSample(false);if(current()){forgetVisibleDraw();syncFinalGate();}return;
      }
      if(h){
        const gripReady=hold===h&&validHold(h)&&!!gripFrame(bench,rendered)&&q===owner;
        if(!current())return;
        if(!gripReady){releaseSample(false);if(current()){forgetVisibleDraw();repaint();}return;}
      }
      if(result&&h&&hold===h){if(!act(result,false,true,rendered)||!current())return;h.owner=q;}
      if(h&&hold===h)restAir=q.immersion===0&&h.air!==null?{owner:q,y:h.air}:null;
      if((h&&hold===h)||keyStep!==null)restDepth=Math.min(depth,depthLimit(q));
      lastDrawn3D=q;lastDrawnSurface=delivered;syncFinalGate();
      lcdDraw=q.phase==='awaiting-mass'?{model:q,bench,eye:camera,view,side:lcdSide,epoch:pageEpoch}:null;
      const comparing=!lcdSide&&view==='meniscus'&&q.vessel==='wide',different=comparing&&canvas.dataset?.wideCompareScale==='different';
      wideViewLabel(different);
      if(comparing){
        const help=(canvas.dataset?.meniscusWindow?'平视原宽筒液面刻度局部；':'平视原宽筒液面刻度；')+
          (different?'与同容量窄筒非同倍率，不直接比较画面高度。':'与同容量窄筒同倍率，可比较模型内实际液面上升高度。');
        if(canvas.getAttribute('aria-label')!==help)canvas.setAttribute('aria-label',help);
      }else if(lcdSide||view!=='meniscus'||!canvas.dataset?.meniscusWindow){
        const help=lcdSide?'原秤屏近观。再双击秤屏、按回车或 Esc 返回。':canvasText+(q.phase==='awaiting-mass'?' '+lcdHelp:'');
        if(canvas.getAttribute('aria-label')!==help)canvas.setAttribute('aria-label',help);
      }
      if(q.phase==='awaiting-mass'){if(canvas.getAttribute('title')!==lcdHelp)canvas.setAttribute('title',lcdHelp);}
      else if(canvas.getAttribute('title')===lcdHelp)canvas.removeAttribute('title');
      const deg=n=>Math.round((n+360)%360)%360;get('angle').textContent=lcdSide?'秤屏近观 · Esc 返回':view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Density measure stage render failed.',err);if(current())fallback();}
  }
  function repaint(){if(observationActive()&&showingStage()&&!pending)pending=requestAnimationFrame(()=>{pending=0;paint();});}
  function refreshObservation(){
    if(!observationActive())return;
    if(showingStage())repaint();else{drawFallback();syncFinalGate();}
  }
  function suspendObservations(){
    leaveLcd();const epoch=++pageEpoch;clearFinalKey();
    if(pending){cancelAnimationFrame(pending);pending=0;}
    forgetVisibleDraw();lastFallback=null;
    releaseSample(false);if(epoch!==pageEpoch)return;
    orbit?.cancel?.();if(epoch===pageEpoch)syncFinalGate();
  }
  function evidence(){
    E?.render?.(get('evidence'),{solution:q,rejection,records:notebook?.getRecords?.()||[],showResult:volumeVerified,
      showTransfer:get('transfer').checked,transferPrediction:answer,transferChecked});
  }
  const liquidReading=(num,exact)=>E?.volumeReading?.(num,exact,q.params.capacity)??{text:exact+' mL',detail:''};
  const volumeValue=(num,exact)=>E?.measuredVolumeReading?.(num,exact)??{text:exact+' cm³',detail:''};
  function precisionReadings(initial,final){
    const needed=!!(final&&(initial?.detail||final.detail));
    precision.hidden=!needed;
    if(!needed){precision.open=false;exactPair.forEach(p=>{p.textContent='';});return;}
    exactPair[0].textContent='初读：'+(initial.detail||initial.text);
    exactPair[1].textContent='末读：'+(final.detail||final.text);
    const m=volumeVerified?q.measurement:null;
    exactPair[2].textContent=m?'体积：'+m.volumeExact+' cm³':'';
  }
  function draw(){
    const r=q.records,initial=r.initial?liquidReading(r.initial.value,r.initial.exact):null,final=r.final?liquidReading(r.final.value,r.final.exact):null;
    const live=q.cylinderReading===0?'无水位':liquidReading(q.cylinderReading,q.cylinderReadingExact).text;
    const dryMass=r.mass?(E?.massReading?.(r.mass.value,r.mass.exact)??fmt(r.mass.value)+' g'):'未称量';
    const vals=[dryMass,live,initial?.text??'未记录',final?.text??'未记录'];
    const caption=q.vessel==='wide'?'宽筒当前读数':'量筒当前读数';
    if(cards[1].heading.textContent!==caption)cards[1].heading.textContent=caption;
    cards.forEach((c,i)=>{c.value.textContent=vals[i];c.card.dataset.currentPhase=q.phase;});
    precisionReadings(initial,final);
    syncFinalGate();
    const n=get('immersion-now'),p=get('immersion'),shown=fmt(q.immersion);
    const display=shown==='100'&&q.immersionExact!=='100'?'接近 100%':shown+'%';
    n.value=display;n.textContent=display;n.dataset.exactImmersion=q.immersionExact;
    p.value=String(q.immersion);p.setAttribute('aria-valuetext',display);
    evidence();if(showingStage())repaint();else{drawFallback();syncFinalGate();}
  }
  function locks(){
    get('weigh').disabled=d0(!q.canWeigh);
    get('baseline').disabled=d0(!q.canRecordInitial);
    get('final').disabled=d0(!q.canImmerse);
    for(const id of ['immersion','out','half','submerge'])get(id).disabled=d0(!q.canImmerse);
    for(const id of ['volume-check','volume-estimate','volume-guess'])get(id).disabled=d0(!q.measurement);
    get('volume-estimate').hidden=!q.measurement;
    get('store').disabled=dirty||!notebook||!q.measurement||!volumeVerified;
    get('clear').disabled=!notebook?.getRecords?.().length;
    get('transfer-check').disabled=!answer;
    // Keep the future steps out of the apparatus until their original
    // scientific gate opens. The controls, values and Core actions are
    // unchanged; only the inactive section's visibility follows the trial.
    const immersion=get('immersion-controls'),volumeForm=get('volume-form'),focus=document.activeElement,
      showImmersion=q.canImmerse,showAnswer=!!q.measurement;
    const losesFocus=(!showImmersion&&!immersion.hidden&&immersion.contains(focus))||
      (!showAnswer&&!volumeForm.hidden&&volumeForm.contains(focus));
    immersion.hidden=!showImmersion;volumeForm.hidden=!showAnswer;
    if(losesFocus&&observationActive()){
      const next=get(q.canWeigh?'weigh':q.canRecordInitial?'baseline':q.canImmerse?'final':'reset');
      (next.disabled?get('reset'):next).focus?.({preventScroll:true});
    }
    function d0(v){return dirty||v;}
  }
  function act(result,isConfig=false,owned=false,presented=null){
    if(!observationActive())return false;
    const epoch=pageEpoch,before=state;
    if(!owned){
      releaseSample();if(!observationActive()||epoch!==pageEpoch||state!==before)return false;
      if(result.ok&&restAir){restAir=null;repaint();}
    }
    if(!result.ok){
      if(isConfig){
        const el=fields.includes(result.field)?get(result.field):null;
        el?.setAttribute('aria-invalid','true');el?.focus();
        report(get('config-error'),result.message);
      }else{rejection=result;report(get('action-error'),result.message);draw();}
      return false;
    }
    const prev=q.trial;leaveLcd();
    state=result.state;q=presented??C.model(state);
    if(finalRetryFor!==q)finalRetryFor=null;
    if(earlyRetry?.model!==q)earlyRetry=null;
    const newTrial=prev!==q.trial;
    if(newTrial||q.immersionExact!=='100')restDepth=0;
    if(newTrial){
      volumeVerified=false;get('volume-guess').value='';get('volume-status').textContent='';
      get('evidence-status').textContent='';
    }
    if(isConfig){
      dirty=false;setConfig();
      get('config-status').textContent='开始第 '+q.trial+' 轮，之前的读数不会带进来。';
    }
    rejection=null;report(get('action-error'),'');report(get('config-error'),'');
    locks();draw();return true;
  }
  function setConfig(){
    for(const key of fields){get(key).value=key==='capacity'&&q.vessel==='wide'?'250-wide':q.paramsExact[key];get(key).removeAttribute('aria-invalid');}
  }
  for(const key of fields){
    get(key).addEventListener(key==='capacity'?'change':'input',()=>{
      if(leaveLcd())repaint();releaseSample();dirty=true;fields.forEach(k=>get(k).removeAttribute('aria-invalid'));report(get('config-error'),'');
      get('config-status').textContent='设置还没应用，仍保留上一轮的读数。';locks();
    });
  }
  get('form').addEventListener('submit',e=>{
    e.preventDefault();
    const changes=Object.fromEntries(fields.map(k=>[k,get(k).value]));
    changes.vessel=changes.capacity==='250-wide'?'wide':'standard';
    if(changes.vessel==='wide')changes.capacity='250';
    const result=C.configure(state,changes);
    if(result.ok&&result.state===state)act(C.reset(state),true);
    else act(result,true);
  });
  get('reset').addEventListener('click',()=>{
    // An explicitly completed trial may end in a tight liquid-level view.
    // If that actual view excludes the scale, the next dry weighing starts
    // at the existing full front view. Keep all other deliberate positions.
    const owner=q,eye=stage,epoch=pageEpoch;
    const returnFront=observationActive()&&!dirty&&!lcdSide&&view==='meniscus'&&
      owner.phase==='measured'&&showingStage()&&lastDrawn3D===owner&&
      currentVisibleDraw()&&stage===eye&&q===owner&&pageEpoch===epoch&&
      eye.project?.('scale')?.visible===false;
    if(act(C.reset(state),true)&&returnFront)chooseView('front');
  });
  get('weigh').addEventListener('click',()=>observeEarly(earlySteps[0],C.weighDry));
  get('baseline').addEventListener('click',()=>observeEarly(earlySteps[1],C.recordBaseline));
  const finalButton=get('final'),volumeForm=get('volume-form'),volumeAnswer=get('volume-guess');
  let finalKey=null;
  const clearFinalKey=()=>{finalKey=null;};
  const plainFinalKey=e=>e.isTrusted&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&
    !e.metaKey&&!e.shiftKey&&(e.key==='Enter'||e.key===' ');
  const narrowWindowedScale=()=>!showingStage()&&currentFallback()&&document.hasFocus()&&!document.fullscreenElement&&
    window.matchMedia('(max-width: 825px)').matches&&canvas.hidden&&!get('fallback').hidden;
  finalButton.addEventListener('keydown',e=>{
    if(!plainFinalKey(e)||e.target!==finalButton||document.activeElement!==finalButton||
      !q.canRecordFinal||!narrowWindowedScale()){clearFinalKey();return;}
    if(!e.repeat)finalKey={down:e,up:null,model:q};
  });
  finalButton.addEventListener('keyup',e=>{
    if(plainFinalKey(e)&&e.key===' '&&finalKey?.down.key===' '&&e.target===finalButton)finalKey.up=e;
    else clearFinalKey();
  });
  finalButton.addEventListener('blur',clearFinalKey);
  document.addEventListener('pointerdown',clearFinalKey,true);
  window.addEventListener('blur',clearFinalKey);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearFinalKey();});
  finalButton.addEventListener('click',e=>{
    const ticket=finalKey;clearFinalKey();
    if(waitingForFinalView()){finalRetryFor=q;syncFinalGate();refreshObservation();return;}
    // Pair the browser's keyboard-generated click, not a touch, pointer, virtual
    // click without a key, or a script dispatch. The model and authoring control
    // must still be the same ones that owned the original key.
    const key=ticket?.down.key===' '?ticket.up:ticket?.down;
    const elapsed=e.timeStamp-(key?.timeStamp??NaN),origin=q;
    const follow=e.isTrusted&&!e.defaultPrevented&&e.detail===0&&e.button===0&&!e.pointerType&&
      !e.sourceCapabilities?.firesTouchEvents&&e.target===finalButton&&get('final')===finalButton&&
      document.activeElement===finalButton&&!finalButton.disabled&&
      ticket?.model===origin&&plainFinalKey(ticket.down)&&key&&plainFinalKey(key)&&elapsed>=0&&elapsed<=1000&&
      narrowWindowedScale();
    let differentFocus=false;
    const intervened=ev=>{if(ev.target!==finalButton&&ev.target!==document.body)differentFocus=true;};
    if(follow)document.addEventListener('focusin',intervened,true);
    try{
      if(!act(C.recordFinal(state))||!follow||differentFocus||q.phase!=='measured'||q.trial!==origin.trial||
        lastFallback!==q||!finalButton.disabled||!narrowWindowedScale()||get('volume-guess')!==volumeAnswer||
        get('volume-form')!==volumeForm||volumeAnswer.form!==volumeForm||!volumeAnswer.isConnected||
        volumeAnswer.disabled||volumeAnswer.closest('[hidden],[inert]'))return;
      // The form stayed display:none on narrow screens until draw() committed
      // both the measured phase and the final marker. Save is now retired.
      const scale=get('fallback-scale').querySelector('svg');
      const mark=scale?.querySelector('[data-density-measure-axis-mark="final"]');
      if(!mark||mark.getAttribute('data-value')!==q.records.final.exact)return;
      const box=volumeAnswer.getBoundingClientRect(),style=window.getComputedStyle(volumeAnswer);
      if(!(box.width>0&&box.height>0&&style.visibility==='visible')||differentFocus||
        document.activeElement!==finalButton&&document.activeElement!==document.body||!document.hasFocus())return;
      const visual=window.visualViewport,left=visual?.offsetLeft??0,top=visual?.offsetTop??0;
      const fits=box.left>=left+3&&box.top>=top+3&&
        box.right<=(visual?left+visual.width:document.documentElement.clientWidth)-3&&
        box.bottom<=(visual?top+visual.height:document.documentElement.clientHeight)-3;
      volumeAnswer.focus({preventScroll:fits});
    }finally{if(follow)document.removeEventListener('focusin',intervened,true);}
  });
  get('immersion').addEventListener('input',e=>act(C.setImmersion(state,e.target.value)));
  for(const [id,val] of [['out','0'],['half','50'],['submerge','100']])get(id).addEventListener('click',()=>act(C.setImmersion(state,val)));

  function setVolumeVerified(next){
    if(volumeVerified===next)return;
    volumeVerified=next;locks();draw();
  }
  get('volume-guess').addEventListener('input',()=>{
    get('volume-status').textContent='';
    setVolumeVerified(false);
  });
  get('volume-form').addEventListener('submit',e=>{
    e.preventDefault();
    if(dirty||!observationActive())return;
    const guess=get('volume-guess').value,byMarks=e.submitter===get('volume-estimate');
    const r=byMarks?C.checkEstimatedVolume(state,guess):C.checkVolume(state,guess);
    const estimate=r.estimate;
    const delta=r.estimateDelta;
    const comparison=!delta?'':delta.sign===0?'与本轮模型读数一致。':
      '比本轮模型读数'+(delta.sign>0?'高 ':'低 ')+delta.magnitudeExact+' cm³。';
    get('volume-status').textContent=!r.ok?r.message:estimate?
      '估读正确：约 '+estimate.volume+' cm³（'+estimate.final+' mL − '+estimate.initial+' mL）。'+comparison+'手记保留原读数。':
      '对，体积 '+volumeValue(r.volume,r.volumeExact).text+'；密度 '+
        (E?.densityReading?.(q.measurement.density,q.measurement.densityExact)??fmt(q.measurement.density)+' g/cm³')+'。';
    setVolumeVerified(r.ok);
  });
  get('store').addEventListener('click',()=>{
    if(!observationActive()||!volumeVerified||!q.measurement||dirty||!notebook)return;
    const r=notebook.record(q);
    get('evidence-status').textContent=r?.ok?'已把三条读数和所得密度存为同一轮。':
      r?.code==='duplicate'?'没有新增记录，本轮已保存。':
      r?.code==='full'?'没有新增记录，手记已满（'+E.MAX_RECORDS+' 条），原记录保留。':'没有新增记录，这轮证据未能保存。';
    locks();evidence();
  });
  get('clear').addEventListener('click',()=>{if(!observationActive())return;notebook?.clear?.();get('evidence-status').textContent='已清空手记。';locks();evidence();});
  for(const el of document.querySelectorAll('[name=dm-transfer-prediction]'))el.addEventListener('change',()=>{
    answer=el.value;transferChecked=false;locks();evidence();
  });
  get('transfer-check').addEventListener('click',()=>{transferChecked=true;evidence();});
  get('transfer').addEventListener('change',()=>{
    get('question').hidden=!get('transfer').checked;
    if(get('transfer').checked)get('transfer-prediction')?.focus();
    evidence();
  });

  function releaseSample(redraw=true,keepCapture=false){
    const h=hold;if(!h)return;hold=null;
    if(!keepCapture&&canvas.hasPointerCapture?.(h.id))try{canvas.releasePointerCapture(h.id);}catch(_){}
    if(redraw&&(h.air!==null||h.depth!==restDepth))repaint();
  }
  function usableSample(){
    return observationActive()&&(view==='front'||view==='orbit')&&showingStage()&&!canvas.hidden&&!dirty&&q.canImmerse;
  }
  function validHold(h){
    if(!usableSample()||h.owner!==q||h.epoch!==pageEpoch||h.bench!==stage||h.eye!==camera||!canvas.hasPointerCapture?.(h.id))return false;
    const a=h.cal.rect,b=canvas.getBoundingClientRect();
    return b.width>0&&b.height>0&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(hold){
      if(e.pointerId!==hold.id){
        if(view!=='orbit')releaseSample();
        // Pointer types have independent primary pointers. Only a second
        // real touch joins this first contact to start a pinch.
        else if(hold.type==='touch'&&e.pointerType==='touch')releaseSample(true,true);
      }
      return;
    }
    if(view==='orbit'&&orbit?.hasActiveContacts())return;
    if(!usableSample()||lastDrawn3D!==q||e.isPrimary!==true||e.button!==0||e.buttons!==1||
       !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||e.ctrlKey||e.metaKey||e.altKey)return;
    const epoch=pageEpoch,bench=stage,owner=q,eye=camera,frame=gripFrame(bench,owner);
    const ownsScope=()=>!hold&&epoch===pageEpoch&&bench===stage&&owner===q&&eye===camera&&
      usableSample()&&lastDrawn3D===owner;
    const stillOwns=()=>{
      if(!ownsScope()||!currentVisibleDraw())return false;
      const now=gripFrame(bench,owner);
      return !!(ownsScope()&&frame&&now&&now.gl===frame.gl&&now.frame===frame.frame&&
        now.bufferWidth===frame.bufferWidth&&now.bufferHeight===frame.bufferHeight&&
        ['left','top','width','height'].every(k=>now.rect[k]===frame.rect[k]));
    };
    if(!frame||!stillOwns()){repaint();return;}
    const cal=bench.grabSample?.(owner,e.clientX,e.clientY);if(!cal||!stillOwns())return;
    let captured=false;
    try{canvas.setPointerCapture(e.pointerId);captured=canvas.hasPointerCapture?.(e.pointerId)===true;}catch(_){}
    if(!captured||!stillOwns()){
      if(hold?.id!==e.pointerId&&canvas.hasPointerCapture?.(e.pointerId))try{canvas.releasePointerCapture(e.pointerId);}catch(_){}
      return;
    }
    hold={id:e.pointerId,type:e.pointerType,t:e.timeStamp,x:e.clientX,y:e.clientY,owner,epoch,bench,eye,cal,moved:false,depth:restDepth,air:restAir?.owner===owner?restAir.y:null,next:null};
    canvas.focus({preventScroll:true});e.preventDefault();
  });
  function ownsCombinedSample(e,h,end){
    if(typeof e.getCoalescedEvents!=='function')return true;
    let batch;try{batch=e.getCoalescedEvents();}catch(_){return false;}
    if(!Array.isArray(batch))return false;
    let previous=h.t;
    for(const sample of batch){
      if(!sample||sample.pointerId!==h.id||sample.pointerType!==h.type||sample.isPrimary!==true||
         !Number.isFinite(sample.timeStamp)||sample.timeStamp<previous||sample.timeStamp>e.timeStamp||
         !Number.isFinite(sample.clientX)||!Number.isFinite(sample.clientY)||
         sample.ctrlKey||sample.metaKey||sample.altKey)return false;
      // A browser normally coalesces only moves. If a terminal sample is
      // present, it must describe this exact final primary release.
      const final=end&&sample.timeStamp===e.timeStamp&&sample.clientX===e.clientX&&sample.clientY===e.clientY&&sample.button===0&&sample.buttons===0;
      if(!final&&(sample.buttons!==1||(sample.button!==-1&&sample.button!==0)))return false;
      previous=sample.timeStamp;
    }
    return true;
  }
  function moveSample(e,end=false){
    const h=hold;if(!h||e.pointerId!==h.id)return;
    if(h.cal.axis)consumedSampleMove.add(e);
    if(!Number.isFinite(e.timeStamp)||e.timeStamp<h.t)return;
    if(!validHold(h)||e.pointerType!==h.type||e.isPrimary!==true||e.buttons!==(end?0:1)||
      e.ctrlKey||e.metaKey||e.altKey||(end?e.button!==0:e.button>0)||
      !Number.isFinite(e.clientY)||!ownsCombinedSample(e,h,end)){releaseSample();return;}
    h.t=e.timeStamp;
    const a=h.cal;let verticalDelta=-(e.clientY-h.y)*a.dy;
    if(a.axis){
      const {x,y,s}=a.axis,dx=e.clientX-h.x,dy=e.clientY-h.y;if(!Number.isFinite(dx)){releaseSample();return;}
      const along=(dx*x+dy*y)/s,across=(dx*y-dy*x)/s;
      if(!h.moved){
        if(Math.hypot(along,across)<(h.type==='touch'?5:3)){if(end)releaseSample(false);return;}
        // The same press can still orbit: a transverse or uncertain drag is
        // handed to the existing camera, from its original point and pose.
        if(Math.abs(along)<1.15*Math.abs(across)){
          consumedSampleMove.delete(e);releaseSample(false,true);return;
        }
      }
      verticalDelta=along/s;
    }else if(!h.moved&&Math.abs(e.clientY-h.y)<1){if(end)releaseSample(false);return;}
    h.moved=true;
    const justFull=a.water-a.travel;
    const stop=Number.isFinite(a.floor)?Math.min(a.floor,justFull):justFull;
    let y=Math.max(stop,Math.min(a.park,a.bottom+verticalDelta));
    // Only arithmetic roundoff at the projected water plane is equality.
    // A real positive or negative travel keeps the original 0/1% boundary.
    const contactRoundoff=16*Number.EPSILON*Math.max(1,Math.abs(a.water),Math.abs(a.bottom),Math.abs(a.park),Math.abs(verticalDelta));
    if(Math.abs(y-a.water)<=contactRoundoff)y=a.water;
    if(Math.abs(y-justFull)<=Math.max(contactRoundoff,1e-9))y=justFull;
    const percent=y>=a.water?0:Math.min(100,Math.max(1,Math.round(100*(a.water-y)/a.travel)));
    h.air=percent===0?y:null;h.depth=Math.max(0,justFull-y);h.next={percent};e.preventDefault();
    if(end){paint();releaseSample();}else repaint();
  }
  canvas.addEventListener('pointermove',e=>moveSample(e));
  canvas.addEventListener('pointerup',e=>moveSample(e,true));
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(hold?.id===e.pointerId&&Number.isFinite(e.timeStamp)&&e.timeStamp>=hold.t&&
       (type!=='lostpointercapture'||!canvas.hasPointerCapture?.(e.pointerId)))releaseSample();
  });
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'){releaseSample();return;}
    const epoch=pageEpoch,owner=q,bench=stage;
    if(view!=='front'||!usableSample()||document.activeElement!==canvas||lastDrawn3D!==owner||
       e.ctrlKey||e.metaKey||e.altKey||!['ArrowUp','ArrowDown'].includes(e.key)||
       !currentVisibleDraw()||!bench.frontShown?.(owner))return;
    if(epoch!==pageEpoch||owner!==q||bench!==stage||!usableSample()||document.activeElement!==canvas)return;
    if(e.shiftKey){
      // Existing plain arrow keys still change the percentage. The chord
      // is an equivalent physical action for teachers not using a pointer.
      if(hold||q.immersionExact!=='100'||depthLimit(q)<=0)return;
      e.preventDefault();
      const next=Math.max(0,Math.min(depthLimit(q),restDepth+(e.key==='ArrowDown'?.25:-.25)));
      if(next!==restDepth)paint(next);
      return;
    }
    e.preventDefault();
    // act() owns the sample release and rechecks its own original page epoch.
    act(C.setImmersion(state,Math.max(0,Math.min(100,Math.round(q.immersion)+(e.key==='ArrowDown'?1:-1)))));
  });
  window.addEventListener('blur',()=>releaseSample());
  window.addEventListener('pagehide',()=>{pageActive=false;suspendObservations();});
  window.addEventListener('pageshow',()=>{
    if(pageActive)return;pageActive=true;++pageEpoch;forgetVisibleDraw();lastFallback=null;
    syncFinalGate();refreshObservation();
  });
  canvas.addEventListener('blur',()=>releaseSample());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseSample();});
  display2D?.addEventListener('click',()=>{
    releaseSample();
    if(!stage||!observationActive())return;
    leaveLcd();clearFinalKey();orbit?.cancel();manualScale=!manualScale;
    if(manualScale){showScale();syncCameraControls();return;}
    canvas.hidden=false;get('fallback').hidden=true;
    theater?.setAttribute('aria-label','三维固体密度实验台');
    syncCameraControls();syncFinalGate();
    // Draw the current trial synchronously before the browser can show the old canvas.
    paint();
  });
  function freshLcd(){
    const a=lcdDraw;
    return !!(a&&!dirty&&!hold&&q.phase==='awaiting-mass'&&observationActive()&&showingStage()&&a.model===q&&a.bench===stage&&
      a.eye===camera&&a.view===view&&a.side===lcdSide&&a.epoch===pageEpoch&&lastDrawn3D===q&&currentVisibleDraw());
  }
  function gestureFrame(){const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height,document.fullscreenElement];}
  function sameRect(a,b){return !!(a&&b&&a.every((x,i)=>x===b[i]));}
  function plain(e){return !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey;}
  function activeFace(e){return freshLcd()?stage.balanceFaceAt?.(q,e.clientX,e.clientY)||0:0;}
  function switchLcd(side){
    if(!side||!freshLcd()||hold||orbit?.hasActiveContacts?.())return false;
    lcdSide=lcdSide?0:side;lcdDraw=null;forgetVisibleDraw();syncFinalGate();repaint();return true;
  }
  const timeOf=e=>Number.isFinite(e.timeStamp)?e.timeStamp:performance.now();
  function downLcd(e){
    if(!Number.isFinite(e.pointerId))return;
    touchIds.add(e.pointerId);
    if(touchIds.size!==1||e.isPrimary===false||e.button!==0||e.buttons!==1||!plain(e)){
      tapStart=tapEnd=null;return;
    }
    if(e.pointerType!=='touch'&&e.pointerType!=='pen'){tapStart=tapEnd=null;return;}
    const side=activeFace(e);
    if(!side){tapStart=tapEnd=null;return;}
    tapStart={id:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,t:timeOf(e),side,epoch:pageEpoch,q,eye:camera,view,study:lcdSide,rect:gestureFrame()};
  }
  function upLcd(e){
    const isOnly=touchIds.size===1&&touchIds.has(e.pointerId);touchIds.delete(e.pointerId);
    const a=tapStart;tapStart=null;if(!a)return;
    const t=timeOf(e),same=a.id===e.pointerId&&a.kind===e.pointerType&&isOnly&&e.isPrimary!==false&&plain(e)&&e.button===0&&e.buttons===0&&
      t>=a.t&&t-a.t<=400&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<=7&&a.q===q&&a.view===view&&a.eye===camera&&a.study===lcdSide&&
      a.epoch===pageEpoch&&sameRect(a.rect,gestureFrame())&&activeFace(e)===a.side;
    if(!same){tapEnd=null;return;}
    const b=tapEnd;
    if(b&&t>=b.end&&t-b.end<=425&&a.side===b.side&&a.kind===b.kind&&a.q===b.q&&a.eye===b.eye&&a.view===b.view&&a.study===b.study&&
       a.epoch===b.epoch&&sameRect(a.rect,b.rect)&&Math.hypot(a.x-b.x,a.y-b.y)<=12){
      tapEnd=null;if(switchLcd(a.side))lastLcdTap={t,x:a.x,y:a.y};return;
    }tapEnd={...a,end:t};
  }
  // Orbit sees the actual release first. Two taps on the LCD never take
  // over a one-finger orbit, a pinch, or a drag of the real sample.
  orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,consumeSingleDrag:e=>consumedSampleMove.has(e),onCamera(n){camera=n;repaint();},enabled:()=>observationActive()&&showingStage()&&view==='orbit'&&!lcdSide});
  canvas.addEventListener('pointerdown',downLcd);
  canvas.addEventListener('pointermove',e=>{
    if(tapStart?.id===e.pointerId&&(!plain(e)||e.buttons!==1||Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>7))tapStart=tapEnd=null;
  });
  canvas.addEventListener('pointerup',upLcd);
  canvas.addEventListener('pointercancel',e=>{touchIds.delete(e.pointerId);tapStart=tapEnd=null;});
  canvas.addEventListener('lostpointercapture',e=>{if(tapStart?.id===e.pointerId&&!canvas.hasPointerCapture?.(e.pointerId)){touchIds.delete(e.pointerId);tapStart=tapEnd=null;}});
  canvas.addEventListener('dblclick',e=>{
    const d=lastLcdTap,t=timeOf(e);if(!plain(e)||e.button!==0||(e.buttons??0)!==0||touchIds.size||
      (d&&t>=d.t&&t-d.t<650&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=14))return;
    if(switchLcd(activeFace(e)))e.preventDefault();
  });
  canvas.addEventListener('keydown',e=>{
    if(e.repeat||!plain(e)||document.activeElement!==canvas||touchIds.size||orbit?.hasActiveContacts?.())return;
    if(e.key==='Escape'&&lcdSide){leaveLcd();forgetVisibleDraw();syncFinalGate();repaint();e.preventDefault();return;}
    if(e.key==='Enter'&&freshLcd()&&switchLcd(lcdSide||stage.visibleBalanceFace?.(q)))e.preventDefault();
  });
  // Fixed views do not capture an ordinary mouse press. Its real release
  // can be outside the canvas; do not leave an invisible pointer blocking
  // the next keyboard/pen/touch close-up.
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
    if(touchIds.delete(e.pointerId)){tapStart=tapEnd=null;}
  });
  canvas.addEventListener('blur',clearTaps);window.addEventListener('blur',clearTaps);
  function chooseView(name){
    if(!showingStage())return;
    leaveLcd();releaseSample();orbit?.cancel();view=name;for(const next of views)get(next).setAttribute('aria-pressed',String(next===view));
    syncCameraControls();repaint();
  }
  for(const name of views)get(name).addEventListener('click',()=>chooseView(name));
  get('pitch').addEventListener('click',()=>{leaveLcd();orbit?.turn(0,30);});
  get('yaw').addEventListener('click',()=>{leaveLcd();orbit?.turn(30,0);});
  get('view-reset').addEventListener('click',()=>{if(!showingStage())return;leaveLcd();orbit?.cancel();camera={...starter};repaint();});
  canvas.addEventListener('webglcontextlost',()=>fallback(),{once:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)suspendObservations();
    else refreshObservation();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(refreshObservation).observe(viewport);
  else window.addEventListener('resize',refreshObservation);

  get('full').addEventListener('click',async()=>{try{fullFrom=get('full');await lab.requestFullscreen();}
    catch(_){get('full-status').textContent='当前窗口未能全屏，仍可直接投屏使用。';}});
  get('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    clearTaps();const active=document.fullscreenElement===lab;get('exit').hidden=!active;
    if(active)(showingStage()?canvas:get('exit')).focus();else{fullFrom?.focus();fullFrom=null;}repaint();
  });
  setConfig();locks();draw();
})();
