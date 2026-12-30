(() => {
  'use strict';
  const C=globalThis.LeafSectionCore,S=globalThis.LeafSectionStage,E=globalThis.LeafSectionEvidence,O=globalThis.ReactionRateOrbit;
  const g=id=>document.getElementById('lf-'+id),lab=g('lab'),canvas=g('canvas'),viewport=g('viewport');
  const views=['orbit','front','top'],turns=['yaw','pitch','view-reset'],homeCamera={azimuth:348,elevation:21,zoom:1,allowCrop:false};
  const stageOnlyControls=[...views,...turns,'section-mode'];
  const f=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
  const deg=x=>((Math.round(x)%360)+360)%360,opt=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let q=C?.solve(),stage=null,orbit=null,view='orbit',sectionMode='sample',camera={...homeCamera};
  let motion=!opt?.matches,inView=true,raf=0,motionTimer=0,startTime=null,dirty=false,fullFrom=null;
  let checked=false,prediction=null,records=[],presented=null,waiting=false,pendingRetries=0;
  let tissueHit=null,press=null,away=false;
  const currentViewPresented=()=>!!(stage&&presented&&presented.q===q&&presented.mode===sectionMode&&presented.view===view&&presented.camera===camera&&presented.motion===motion&&inView&&!document.hidden&&stage.hasPresented?.()===true);
  function waitingForFrame(on){
    waiting=on;
    if(canvas.style)canvas.style.visibility=on?'hidden':'';
  }
  const seen=new Set(),note=(id,x)=>{if(g(id).textContent!==x)g(id).textContent=x;};
  const num=x=>Number.isFinite(x)?f.format(x):'—';

  function fallback(){
    // Snapshot before hiding the canvas or disabling controls that can currently own focus.
    const active=document.activeElement;
    const retiresFocus=stage&&(active===canvas||stageOnlyControls.some(id=>active===g(id)));
    press=null;stage?.destroy?.();stage=null;orbit?.cancel?.();presented=null;pendingRetries=0;waitingForFrame(false);
    canvas.hidden=true;g('fallback').hidden=false;note('angle','');setSectionMode('sample');
    if(q?.ok)paintViewReadout();
    for(const id of stageOnlyControls)g(id).disabled=true;
    if(raf){cancelAnimationFrame(raf);raf=0;}
    if(motionTimer){clearTimeout(motionTimer);motionTimer=0;}
    drawDiagram();
    if(retiresFocus){
      const section=g('section');
      const presentation=document.fullscreenElement===lab&&lab.dataset.presentation==='true';
      const next=!section.disabled?section:presentation?g('full-tools'):lab.querySelector('.options')?.firstElementChild;
      next?.focus();
    }
  }
  if(!q?.ok){
    fallback();note('phase','未能载入叶片模型，请重新打开此页。');
    for(const el of lab.querySelectorAll('button,input,select'))el.disabled=true;
    return;
  }
  try{stage=S?.create?.(canvas)||null;}catch(e){console.warn('Could not initialize leaf scene.',e);}
  if(stage&&O?.mount)orbit=O.mount(canvas,{homePose:homeCamera,getCamera:()=>camera,onCamera(x){camera=x;schedule();},enabled:()=>!!stage&&view==='orbit'});
  else fallback();

  function drawDiagram(){if(!stage&&q?.ok)E?.renderDiagram?.(g('diagram'),{solution:q,selected:q.highlight.id,showLabels:true,showFlow:motion});}
  function schedule(){
    if(motionTimer){clearTimeout(motionTimer);motionTimer=0;}
    if(stage&&inView&&!document.hidden){
      if(!currentViewPresented())paintViewReadout();
      if(!raf)raf=requestAnimationFrame(draw);
    }
  }
  function continueMotion(){
    if(!motionTimer&&stage&&inView&&!document.hidden)motionTimer=setTimeout(()=>{
      motionTimer=0;schedule();
    },58);
  }
  function deferUnpresented(){
    press=null;presented=null;waitingForFrame(true);paintViewReadout();
    const box=canvas.getBoundingClientRect?.();
    if(pendingRetries++<8)continueMotion();
    else if(inView&&!document.hidden&&Number.isFinite(box?.width)&&Number.isFinite(box?.height)&&
      box.width>1&&box.height>1)fallback();
  }
  function draw(now){
    raf=0;if(!stage||!inView||document.hidden)return;
    if(startTime===null)startTime=now;
    const animate=motion&&q.flux.positive&&(sectionMode==='whole'||q.flux.visibleAtWindow);
    try{
      const owner=stage,receipt={q,mode:sectionMode,view,camera,motion},
        passed=owner.render({solution:q,camera,view,sectionMode,tissueHit,showVapor:animate,elapsedMs:animate?now-startTime:0});
      if(stage!==owner)return;
      if(passed===false){fallback();return;}
      if(passed!==true||receipt.q!==q||receipt.mode!==sectionMode||receipt.view!==view||receipt.camera!==camera||receipt.motion!==motion||
        !inView||document.hidden||owner.hasPresented?.()!==true){
        deferUnpresented();return;
      }
      presented=receipt;
      const selection=selectionText(),phase=phaseText();
      // Querying visibility or the flow cue can itself retire the stage's
      // presentation. Publish neither observation until the complete receipt
      // still belongs to the same rendered scene, controls and view.
      if(stage!==owner||!currentViewPresented()){deferUnpresented();return;}
      pendingRetries=0;waitingForFrame(false);
      note('angle',view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'');
      note('location-note',selection);note('phase',phase);
    }catch(e){console.warn('Could not render leaf scene.',e);fallback();return;}
    if(animate)continueMotion();
  }
  function lockReplay(){for(const b of g('evidence').querySelectorAll('[data-leaf-replay]'))b.disabled=dirty;}
  function locks(){
    for(const id of ['section','blade','midrib','close','saturated','ap-slider','rh-slider'])g(id).disabled=dirty;
    g('highlight').disabled=dirty||sectionMode!=='sample';
    g('store').disabled=dirty;g('clear').disabled=!records.length;g('check').disabled=dirty||!prediction||!E?.canCheck;lockReplay();
  }
  function phaseText(){
    if(q.flux.positive){
      if(sectionMode==='sample'&&!q.flux.visibleAtWindow)return '模型有净水汽外流，当前局部没显示出口。';
      const flow=q.flux.visibleAtWindow?'模型有净水汽外流。':'整片叶有气孔向外出流；所选局部未切到出口。';
      if(!motion)return flow+'方向提示已关闭。';
      // The SVG has its own outside-only cue for a sub-resolution opening.
      if(!stage)return '模型显示水汽从气孔向外。';
      const drawn=currentViewPresented()?stage.directionCueDrawn?.(q,sectionMode,true):null;
      if(drawn===false)return (sectionMode==='whole'?'整片叶有净水汽外流；':'模型有净水汽外流；')+'三维开口太小，未画箭头。';
      return drawn===true?flow+'箭头在叶片下侧'+(view==='top'?'，俯视可能遮挡。':'。'):flow;
    }
    if(q.paramsExact.aperture==='0'&&q.paramsExact.humidity==='100')return '模型中气孔关闭且空气饱和，净水汽流为零。';
    return q.paramsExact.aperture==='0'?'模型中气孔关闭，净水汽流为零。':'模型中空气饱和，开着气孔也没有净水汽流。';
  }
  function setSectionMode(next){
    if(sectionMode===next)return;
    sectionMode=next;startTime=null;
    const whole=next==='whole';
    g('section-mode').setAttribute('aria-pressed',String(whole));
    note('section-mode',whole?'看局部剖面':'看整片叶');
  }
  function selectionText(){
    const sel=q.highlight;
    const covered=stage?.selectionOccluded?.(q,sectionMode)===true,
      outside=stage?.selectionOutsideFrame?.(q,sectionMode)===true,
      unresolved=stage?.selectionUnresolved?.(q,sectionMode)===true;
    const loc=sectionMode!=='sample'||!sel.selected?'':!sel.visible?'这个部位不在当前剖面视野。':
      unresolved?'当前切片太薄，三维无法指示保卫细胞。':outside?sel.label+'标记在当前画面外，缩小或复位视角。':
      covered?sel.label+'被遮挡。':'已高亮'+sel.label+'。';
    return loc;
  }
  function paintSelection(){note('location-note',selectionText());}
  function paintViewReadout(){
    const sel=q.highlight;
    // Slice membership is not visibility: any selected part may be
    // hidden by the tissue in the current camera. Only draw() can announce
    // a new visibility result. The 2D diagram and excluded parts still
    // have a known state, even when the 3D frame is deliberately paused.
    if(!stage||sectionMode!=='sample'||!sel.selected||!sel.visible)paintSelection();
    else if(!inView||document.hidden)note('location-note','');
    else if(!currentViewPresented())note('location-note','等待画面更新后观察。');
    note('phase',phaseText());locks();
  }
  function ribCoverage(mid){
    if(mid.visibility==='none')return '0%';
    if(mid.visibility==='full')return '100%';
    // Both widths belong to the same model coordinate, not physical units.
    // Never round a positive partial crop into "not cut" or "fully cut".
    const pct=Math.round(100*mid.width/(mid.bounds[1]-mid.bounds[0]));
    return pct<1?'不到 1%':pct>99?'超过 99%':pct+'%';
  }
  function paint(){
    const a=g('section');a.value=String(q.params.section);a.setAttribute('aria-valuetext',num(q.params.section)+'，0 叶缘、100 主脉');
    note('where','截到主脉横宽 '+ribCoverage(q.geometry.midrib));
    for(const [short,which] of [['ap','aperture'],['rh','humidity']]){
      const control=g(short+'-slider'),value=String(q.params[which]),shown=num(q.params[which]),exact=q.paramsExact[which];
      const read=E?.percentReading?.(q.params[which],exact)??
        (shown==='100'&&exact!=='100'?'略低于 100%':shown==='0'&&exact!=='0'?'略高于 0%':shown+'%');
      control.value=value;control.setAttribute('aria-valuetext',read);note(short+'-now',read);
    }
    g('highlight').value=q.highlight.id;
    g('flux').dataset.exact=q.flux.exact;
    note('flux',q.flux.positive&&q.flux.value<.001?'<0.001':E?.fluxReading?.(q.flux)??num(q.flux.value));
    paintViewReadout();
    g('motion').setAttribute('aria-pressed',String(motion));
    E?.render?.(g('evidence'),{solution:q,records,prediction,checked,showMethod:false,selected:q.highlight.id,showFlow:motion,replay:true});lockReplay();
    drawDiagram();schedule();
  }
  function clearError(){
    g('error').hidden=true;note('error','');g('aperture').removeAttribute('aria-invalid');g('humidity').removeAttribute('aria-invalid');
  }
  function fill(){g('aperture').value=q.paramsExact.aperture;g('humidity').value=q.paramsExact.humidity;}
  const key=r=>[r.paramsExact.section,r.paramsExact.aperture,r.paramsExact.humidity].join('|');
  function apply(p,msg,hit=null){
    const next=C.solve(p);
    if(!next.ok){
      g('error').hidden=false;note('error',next.message||'请输入 0 到 100 的数值。');
      if(['aperture','humidity'].includes(next.field)){g(next.field).setAttribute('aria-invalid','true');g(next.field).focus();}
      return false;
    }
    if(key(next)!==key(q)){checked=false;startTime=null;note('evidence-status','');}
    tissueHit=hit;q=next;dirty=false;clearError();fill();note('params-status',msg||'');paint();return true;
  }
  for(const [short,which] of [['ap','aperture'],['rh','humidity']])g(short+'-slider').addEventListener('input',e=>{
    if(!dirty)apply({...q.paramsExact,[which]:e.target.value},'');
  });
  function chooseSection(section){
    if(dirty)return;
    setSectionMode('sample');apply({...q.paramsExact,section},'');
  }
  // Keep the teacher's explicitly chosen whole-leaf view while moving its real cut window.
  // The two close-up shortcuts still enter the original local specimen.
  g('section').addEventListener('input',e=>{if(!dirty)apply({...q.paramsExact,section:e.target.value},'');});
  g('blade').addEventListener('click',()=>chooseSection('32'));
  g('midrib').addEventListener('click',()=>chooseSection('100'));
  g('highlight').addEventListener('change',e=>{if(!dirty&&sectionMode==='sample')apply({...q.paramsExact,highlight:e.target.value},'');});
  // Observe the orbit controller's contact without taking its capture or
  // routing any of its drag/pinch events. A stationary tap must hit the
  // same visible tissue twice on a still-current frame.
  const plain=e=>e.isPrimary!==false&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey;
  const canPoint=()=>!away&&!dirty&&sectionMode==='sample'&&currentViewPresented();
  const retire=()=>{press=null;};
  canvas.addEventListener('pointerdown',e=>{
    retire();
    if(!plain(e)||e.button!==0||e.buttons!==1||!Number.isFinite(e.timeStamp)||!canPoint())return;
    const hit=stage.pickTissue?.(e.clientX,e.clientY);
    if(hit)press={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,tissue:hit.id,
      q,view,camera,started:e.timeStamp,last:e.timeStamp,received:performance.now()};
  });
  // A late release or a detour hidden in a batch must not become a tap.
  // Check both the event clock and elapsed time on the main thread.
  function moved(e){
    if(!press||performance.now()-press.received>750)return true;
    function invalid(p){
      if(p.pointerId!==press.id||p.pointerType!==press.type||!plain(p)||
         !Number.isFinite(p.timeStamp)||p.timeStamp<press.last||p.timeStamp-press.started>750||
         !(Math.hypot(p.clientX-press.x,p.clientY-press.y)<(press.type==='touch'?5:3)))return true;
      press.last=p.timeStamp;
      return false;
    }
    try{
      for(const p of e.getCoalescedEvents?.()||[])if(p.buttons!==1||invalid(p))return true;
    }catch{return true;}
    return invalid(e);
  }
  canvas.addEventListener('pointermove',e=>{if(e.buttons!==1||moved(e))retire();});
  canvas.addEventListener('pointerup',e=>{
    const saved=press,dragged=moved(e);retire();
    if(!saved||dragged||e.button!==0||e.buttons!==0||
       saved.q!==q||saved.camera!==camera||saved.view!==view||!canPoint())return;
    const hit=stage.pickTissue?.(e.clientX,e.clientY);
    if(hit&&hit.id===saved.tissue)apply({...q.paramsExact,highlight:hit.id},'',hit);
  });
  for(const name of ['pointercancel','lostpointercapture','pointerleave','contextmenu','wheel','blur'])
    canvas.addEventListener(name,retire);
  window.addEventListener('blur',retire);
  window.addEventListener('pagehide',()=>{away=true;retire();orbit?.cancel?.();});
  window.addEventListener('pageshow',()=>{if(away){away=false;schedule();}});
  // A paused cut can move relative to the pointer when the page scrolls.
  // Refresh its presentation before accepting another direct selection.
  document.addEventListener('scroll',()=>{
    retire();
    if(stage&&inView&&!raf&&!currentViewPresented())schedule();
  },{capture:true,passive:true});
  document.addEventListener('visibilitychange',retire);

  for(const id of ['aperture','humidity'])g(id).addEventListener('input',()=>{
    dirty=true;clearError();note('params-status','参数尚未应用。');locks();
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();apply({...q.paramsExact,aperture:g('aperture').value,humidity:g('humidity').value},'已应用参数。');
  });
  g('close').addEventListener('click',()=>{if(!dirty)apply({...q.paramsExact,aperture:'0'},'只改变了气孔开度。');});
  g('saturated').addEventListener('click',()=>{if(!dirty)apply({...q.paramsExact,humidity:'100'},'只改变了湿度。');});
  g('home').addEventListener('click',()=>apply(C.defaults,'已恢复示例；手记仍保留。'));

  g('motion').addEventListener('click',()=>{motion=!motion;startTime=null;paint();});
  g('section-mode').addEventListener('click',()=>{
    setSectionMode(sectionMode==='sample'?'whole':'sample');paintViewReadout();schedule();
  });
  for(const a of document.querySelectorAll('[name=lf-prediction]'))a.addEventListener('change',()=>{prediction=a.value;checked=false;note('evidence-status','');paint();});
  g('store').addEventListener('click',()=>{
    if(dirty)return;
    const k=key(q);
    if(seen.has(k)||records.length>=24){note('evidence-status','这组条件已存过，或手记已满。');return;}
    seen.add(k);records=[...records,q];note('evidence-status','已存当前剖位、开度、湿度和相对量。');paint();
  });
  // A journal entry restores only its authored model conditions, never a
  // historical camera, a measurement, a new entry or an observation receipt.
  const journalHost=g('evidence');
  journalHost.addEventListener('click',e=>{
    const b=e.target?.closest?.('button[data-leaf-replay]');
    if(!b||!journalHost.contains(b)||b.disabled||dirty||away||document.hidden)return;
    const raw=b.getAttribute('data-leaf-replay'),n=Number(raw),row=b.closest('[data-leaf-record]'),
      r=Number.isSafeInteger(n)&&n>=1&&String(n)===raw?records[n-1]:null;
    if(!row||!r?.ok||row.getAttribute('data-leaf-record')!==raw||
      ['section','aperture','humidity'].some(k=>row.getAttribute('data-'+k)!==r.paramsExact[k])||
      row.getAttribute('data-flux')!==r.flux.exact)return;
    const focused=document.activeElement===b,p=r.paramsExact;
    if(apply({...q.paramsExact,section:p.section,aperture:p.aperture,humidity:p.humidity},
      '已恢复第 '+n+' 笔模型条件；手记保留。')&&focused)
      journalHost.querySelector('button[data-leaf-replay="'+raw+'"]')?.focus({preventScroll:true});
  });
  g('clear').addEventListener('click',()=>{seen.clear();records=[];checked=false;note('evidence-status','已清空手记。');paint();});
  g('check').addEventListener('click',()=>{
    checked=!dirty&&!!prediction&&!!E?.canCheck?.(q,records);
    note('evidence-status',checked?'已核对。对照气孔开着、湿度不同的三组。':'保持剖位和开度相同（气孔开着），存下两组不同湿度以及 100% 湿度的观察。');
    paint();
  });
  for(const id of views)g(id).addEventListener('click',()=>{
    if(!stage)return;orbit?.cancel?.();view=id;
    views.forEach(x=>g(x).setAttribute('aria-pressed',String(x===view)));
    turns.forEach(b=>g(b).disabled=view!=='orbit');schedule();
  });
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{orbit?.cancel?.();camera={...homeCamera};schedule();});
  function present(hide){
    lab.dataset.presentation=String(hide);g('full-tools').setAttribute('aria-pressed',String(!hide));
    note('full-tools',hide?'显示实验控件':'隐藏实验控件');schedule();
  }
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){fullFrom=null;note('full-status','这个窗口不能全屏，仍可直接投屏。');}});
  g('full-tools').addEventListener('click',()=>present(lab.dataset.presentation!=='true'));
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const here=document.fullscreenElement===lab;g('exit').hidden=!here;g('full-tools').hidden=!here;present(here);
    if(here)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}
  });
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  function suppressUnseenSelection(){
    if(stage&&sectionMode==='sample'&&q.highlight.selected&&q.highlight.visible)note('location-note','');
  }
  document.addEventListener('visibilitychange',()=>{
    startTime=null;if(!document.hidden)schedule();else{note('phase',phaseText());suppressUnseenSelection();}
  });
  if(typeof IntersectionObserver==='function')new IntersectionObserver(e=>{
    inView=e.some(x=>x.isIntersecting);if(!inView)retire();
    if(inView){startTime=null;schedule();}else{note('phase',phaseText());suppressUnseenSelection();}
  }).observe(viewport);
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(viewport);else window.addEventListener('resize',schedule);
  fill();paint();
})();
