(() => {
  'use strict';
  const C=globalThis.TotalReflectionCore,S=globalThis.TotalReflectionStage,E=globalThis.TotalReflectionEvidence,O=globalThis.ReactionRateOrbit;
  const g=id=>document.getElementById('ti-'+id),lab=g('lab'),canvas=g('canvas'),viewport=g('viewport');
  const views=['orbit','front','scale','top'],turns=['yaw','pitch','view-reset'],fields={n1:'n1',n2:'n2',angle:'exact-angle'};
  const presets={at:'critical',below:'below',above:'above',brewster:'brewster'},cam0={azimuth:344,elevation:18,zoom:1,allowCrop:false};
  const format=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
  const f=x=>Number.isFinite(x)?format.format(x):'—',deg=x=>((Math.round(x)%360)+360)%360;
  const angleReadout=x=>E?.subMillidegreeAngle?.(x)??f(x)+'°';
  let q=C?.solve(),stage=null,orbit=null,camera={...cam0},scene=0,view='orbit',dirty=false,editedAngle=false,fullFrom=null;
  let parked=null,restoreReady=false,restoreFrame=0,contextEpoch=0;
  let records=[],prediction=null,checked=false,referenceBeforeSwap=null,diagramFrame=null;
  const choices=[...document.querySelectorAll('[name=ti-prediction]')];
  const canCompare=()=>!dirty&&q.available.critical;
  function predictionHeading(){
    if(q.indexRelation==='equal')return '两侧折射率相同，光直行，没有临界角。';
    if(q.indexRelation==='lower-to-higher')return '光从低折射率侧入射，这个方向没有临界角。';
    if(!q.available.critical)return '临界角超过本台可取的 89.9°，无法完成本轮临界对照。';
    return '光从折射率较大的一侧射向较小的一侧。继续加大入射角，会怎样？';
  }
  const seen=new Set(),note=(id,str)=>{if(g(id).textContent!==str)g(id).textContent=str;};

  function visibleDiagram(){
    const host=g('diagram'),box=host.getBoundingClientRect?.();
    return !document.hidden&&!host.hidden&&!g('fallback').hidden&&box?.width>0&&box?.height>0;
  }
  function diagram(){
    if(!stage&&q?.ok){
      diagramFrame=null;
      if(E?.renderDiagram?.(g('diagram'),{solution:q,showAngles:true})===true&&visibleDiagram())diagramFrame=q;
    }
  }
  // Record which model output was available. A presented gauge frame
  // alone cannot tell us which rays were in the field of view.
  let chartFrame=null;
  function recordSource(){
    if(!stage)return 'section';
    const svg=chartFrame?.svg;
    if(chartFrame?.solution===q&&svg&&g('evidence').contains(svg)&&
       svg.querySelector('[data-ti-ray="incident"]')&&svg.checkVisibility?.({checkVisibilityCSS:true,checkOpacity:true})){
      const box=svg.getBoundingClientRect();
      if(box.width>0&&box.height>0)return view==='scale'?'gaugeChart':'chart';
    }
    return view==='scale'?'gauge':'model';
  }
  function observationReady(){
    return !document.hidden&&(stage?!canvas.hidden&&!!stage.observationReady?.(q,view):
      diagramFrame===q&&visibleDiagram());
  }
  function showStage(show){
    canvas.hidden=!show;canvas.tabIndex=show?0:-1;g('fallback').hidden=show;
    for(const x of views)g(x).disabled=!show;
    for(const x of turns)g(x).disabled=!show||view!=='orbit';
  }
  function fallback(keep=false){
    const canceled=!!incidenceHeld;dropIncidence(false);
    if(scene)cancelAnimationFrame(scene);scene=0;
    const active=document.activeElement,hadStageFocus=active===canvas||[...views,...turns].some(x=>active===g(x));
    const old=stage;stage=null;
    orbit?.cancel?.();
    if(keep){if(old)parked=old;}
    else{old?.destroy?.();parked?.destroy?.();parked=null;}
    showStage(false);
    if(hadStageFocus){
      const params=g('parameters'),next=document.fullscreenElement===lab&&lab.dataset.presentation==='true'?g('exit'):
        dirty?(params.open?g('exact-angle'):params.querySelector('summary')):g('angle');
      next?.focus?.({preventScroll:true});
    }
    note('angle-read','');if(canceled)paint();else diagram();
  }
  function queueRestore(){
    if(!parked||!restoreReady||restoreFrame||document.hidden)return;
    const epoch=contextEpoch;
    // Let the existing Three renderer finish rebuilding its context first.
    restoreFrame=requestAnimationFrame(()=>{
      restoreFrame=0;
      if(epoch!==contextEpoch||!parked||!restoreReady||document.hidden)return;
      stage=parked;parked=null;restoreReady=false;
      showStage(true);draw();
    });
  }
  let incidenceHeld=null,presentedGaugeView=null;
  // The elementary exact identity sin(30°)=1/2 is not a numerical
  // threshold guess. Reuse the existing critical reference (and its
  // notebook identity) only for these two exact, normalized inputs.
  function knownManualCritical(next){
    if(!next?.ok||next.mode!=='manual'||next.regime!=='threshold-unresolved'||next.paramsExact.angle!=='30')return next;
    const half=C.solve({n1:2,n2:1,angle:30,mode:'critical'});
    return C.sameIndexRatio(next,half)?C.solve({...next.paramsExact,mode:'critical'}):next;
  }
  const viewed=()=>incidenceHeld?.preview||q;
  function dropIncidence(redraw=true){
    const held=incidenceHeld;if(!held)return;
    incidenceHeld=null;
    try{if(canvas.hasPointerCapture?.(held.id))canvas.releasePointerCapture(held.id);}catch(_){}
    if(redraw)paint();
  }
  function startIncidence(e){
    if(incidenceHeld){if(e.pointerId!==incidenceHeld.id)dropIncidence();return;}
    if(e.isPrimary!==true||e.button!==0||e.buttons!==1||e.ctrlKey||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||
      dirty||(view!=='front'&&view!=='scale')||document.hidden||!stage||canvas.hidden)return;
    if(presentedGaugeView!==view)return;
    const p=stage.openIncidence?.(q,e.clientX,e.clientY);if(!p)return;
    try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture(e.pointerId))return;}catch(_){return;}
    incidenceHeld={id:e.pointerId,type:e.pointerType,m:p,stage,start:q,preview:q,x:e.clientX,y:e.clientY,t:e.timeStamp,moved:false};
    locks();canvas.focus?.({preventScroll:true});e.preventDefault();
  }
  function moveIncidence(e,up){
    const a=incidenceHeld;if(!a||e.pointerId!==a.id)return;
    if(a.stage!==stage||dirty||q!==a.start||(view!=='front'&&view!=='scale')||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(e.pointerId)||
      e.isPrimary!==true||e.pointerType!==a.type||!Number.isFinite(e.timeStamp)||e.timeStamp<a.t||
      (up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))){dropIncidence();return;}
    // A pointermove may represent several already-observed contacts. A
    // valid final sample must not conceal a release/chord, foreign contact,
    // or excursion outside the same physical protractor's valid sight.
    // Retire the whole uncommitted preview, just as for a dispatched bad move.
    try{
      let at=a.t;
      for(const sample of e.getCoalescedEvents?.()||[]){
        if(sample.pointerId!==a.id||sample.isPrimary!==true||sample.pointerType!==a.type||
          !Number.isFinite(sample.timeStamp)||sample.timeStamp<at||sample.timeStamp>e.timeStamp||
          sample.buttons!==1||![-1,0].includes(sample.button)||a.m.sample(sample.clientX,sample.clientY)===null){dropIncidence();return;}
        at=sample.timeStamp;
      }
    }catch(_){dropIncidence();return;}
    const theta=a.m.sample(e.clientX,e.clientY);if(theta===null){dropIncidence();return;}
    a.t=e.timeStamp;const delta=Math.hypot(e.clientX-a.x,e.clientY-a.y),moved=delta>=(a.type==='touch'?3:1.5);
    if(moved||a.moved){
      a.moved=true;
      const value=String(Math.max(0,Math.min(8990,Math.round(100*(a.start.angle+theta-a.m.start))))/100),want=!moved?a.start:
        a.preview.mode==='manual'&&a.preview.paramsExact.angle===value?a.preview:knownManualCritical(C.solve({...a.start.paramsExact,mode:'manual',angle:value}));
      if(!want.ok){dropIncidence();return;}
      if(want!==a.preview){a.preview=want;paint();}
    }
    e.preventDefault();
    if(up){
      // A final preview can have queued its own new projection/beam draw.
      // It may not become the exact committed angle until that real frame
      // has also submitted the same original physical target.
      if(scene)cancelAnimationFrame(scene);draw();
      if(incidenceHeld!==a||!a.m.valid?.())return;
      const final=a.preview;dropIncidence(false);if(final!==q)accept(final,'');else paint();
    }
  }
  canvas.addEventListener('pointerdown',startIncidence);
  canvas.addEventListener('pointermove',e=>moveIncidence(e,false));
  canvas.addEventListener('pointerup',e=>moveIncidence(e,true));
  canvas.addEventListener('pointercancel',e=>{if(e.pointerId===incidenceHeld?.id)dropIncidence();});
  canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===incidenceHeld?.id&&!canvas.hasPointerCapture(e.pointerId))dropIncidence();});
  canvas.addEventListener('keydown',e=>{if(e.key==='Escape'&&incidenceHeld){dropIncidence();e.preventDefault();}});
  window.addEventListener('blur',()=>dropIncidence());
  if(!q?.ok){
    fallback();note('phase','未能载入光路模型，请重新打开此页。');
    for(const x of lab.querySelectorAll('button,input'))x.disabled=true;return;
  }
  try{stage=S?.create?.(canvas)||null;}catch(e){console.warn('Could not initialize optical scene.',e);}
  if(stage&&O?.mount)orbit=O.mount(canvas,{getCamera:()=>camera,onCamera(x){camera=x;schedule();},enabled:()=>!!stage&&view==='orbit'});
  else fallback();

  function schedule(){if(stage&&!scene)scene=requestAnimationFrame(draw);}
  function draw(){
    scene=0;if(!stage||document.hidden)return;
    try{
      if(stage.render({solution:viewed(),camera,view,scaleAt:incidenceHeld?.start.angle??q.angle,showAngles:true,showNormal:true})===false){fallback();return;}
      // Retire a failed physical preview on the actual frame itself. A
      // subsequent restored frame cannot revive this gesture or commit it.
      if(incidenceHeld&&!incidenceHeld.m.valid?.()){dropIncidence();return;}
      presentedGaugeView=view;
      note('angle-read',view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'');
    }catch(e){console.warn('Could not render optical scene.',e);fallback();}
  }
  function clearError(){
    g('error').hidden=true;note('error','');
    for(const id of Object.values(fields))g(id).removeAttribute('aria-invalid');
  }
  function locks(){
    for(const [id,mode] of Object.entries(presets)){
      g(id).disabled=dirty||!q.available[mode];g(id).setAttribute('aria-pressed',String(q.params.mode===mode));
    }
    note('brewster-help',q.available.brewster?'先选 s，再切换到 p，比较同一角度下的反射功率。':'折射率相同，所有角度都没有反射。');
    const usable=canCompare();
    for(const choice of choices)choice.disabled=!usable;
    note('prediction-heading',predictionHeading());
    g('angle').disabled=dirty;g('swap').disabled=dirty;g('polarization').disabled=dirty;g('check').disabled=!!incidenceHeld||!usable||!prediction||!E?.canCheck;
    g('store').disabled=!!incidenceHeld||dirty||q.regime==='threshold-unresolved';g('clear').disabled=!records.length;
    replayLocks();
  }
  function replayLocks(){
    for(const btn of g('evidence').querySelectorAll('[data-ti-replay]'))btn.disabled=dirty||!!incidenceHeld||document.hidden;
  }
  function describe(q){
    if(q.mode==='brewster'){
      if(q.polarization==='p')return '布儒斯特角下，p 偏振光的反射功率为零，全部透过界面。';
      return '入射角与折射角之和为 90°。切换到 p 偏振，观察反射光。';
    }
    if(q.regime==='critical')return '临界：折射方向沿着界面，没有功率透过。';
    if(q.regime==='total-reflection')return '光在入射侧全反射，没有光束进入另一侧。';
    if(q.regime==='refraction')return '有光折射进入另一侧。';
    if(q.regime==='matched-index')return '两侧折射率一样，光直行通过。';
    return '入射角太接近临界，点「到临界」看精确边界。';
  }
  function paint(){
    const q=viewed(),slider=g('angle'),a=angleReadout(q.angle);
    slider.value=String(q.angle);
    const closeLabel=q.criticalAngle!=null&&f(q.criticalAngle)===f(q.angle)
      ?(q.regime==='refraction'?'略低于临界':q.regime==='total-reflection'?'略高于临界':null):null;
    const raw=q.paramsExact.angle;
    const precise=raw.length<=14?raw:raw.slice(0,13)+'…';
    const reading=q.mode==='brewster'?a+'（布儒斯特角）':q.params.mode==='critical'?a+'（临界）':closeLabel&&q.params.mode==='manual'?precise+'°（'+closeLabel+'）':closeLabel||a;
    note('now',reading);slider.setAttribute('aria-valuetext',reading);
    g('now').dataset.mode=q.params.mode;
    g('now').dataset.exact=String(q.params.mode==='manual'?q.paramsExact.angle:q.angle);
    const critical=q.criticalAngle,maxAngle=C.limits.angle[1],angleLimit=f(maxAngle)+'°';
    let criticalReading=critical==null?'无':f(critical)+'°';
    if(critical!=null&&!q.available.critical){
      // Avoid showing the same rounded angle as both value and upper limit.
      // The estimate can also land on the same double: do not claim ">" then.
      criticalReading=criticalReading!==angleLimit?criticalReading+'（超过 '+angleLimit+'）':
        critical>maxAngle?'大于 '+angleLimit:'约 '+angleLimit+'（本台不可设）';
    }
    note('crit',criticalReading);
    const refracted=q.regime==='critical'?'90°（沿界面）'
      :q.transmittedAngle==null?'—':q.regime==='refraction'&&q.transmittedCos>0&&f(q.transmittedAngle)==='90'
        ?'略低于 90°':angleReadout(q.transmittedAngle);
    note('refracted',refracted);
    const t=q.energy?.T;
    const shown=t==null?'—':t>0&&t<.00001?'<0.001%'
      :q.energy.R>0&&f(100*t)==='100'?'略低于 100%':f(100*t)+'%';
    note('transmitted',shown);
    note('phase',describe(q));
    locks();
    const rendered=E?.render?.(g('evidence'),{solution:q,records,prediction,checked:incidenceHeld?false:checked,showPower:true,showMethod:false});
    replayLocks();
    chartFrame=rendered?.ok?{solution:q,svg:g('evidence').querySelector('[data-tre-slot="diagram"] svg[data-ti-diagram]')}:null;
    diagram();schedule();
  }
  function fill(){
    g('n1').value=q.paramsExact.n1;g('n2').value=q.paramsExact.n2;g('polarization').value=q.polarization;
    g('exact-angle').value=q.params.mode==='manual'?q.paramsExact.angle:String(q.angle);
  }
  function accept(next,msg){
    next=knownManualCritical(next);
    dropIncidence(false);
    if(!next?.ok){
      g('error').hidden=false;note('error',next?.message||'该参数超出模型范围。');
      if(fields[next?.field]){g(fields[next.field]).setAttribute('aria-invalid','true');g(fields[next.field]).focus();}
      return false;
    }
    const changed=key(q)!==key(next);
    if(referenceBeforeSwap&&(q.mode!==next.mode||Object.keys(fields).some(k=>q.paramsExact[k]!==next.paramsExact[k])))
      referenceBeforeSwap=null;
    q=next;dirty=false;editedAngle=false;clearError();fill();
    if(changed){checked=false;note('evidence-status','');}
    note('params-status',msg||'');paint();return true;
  }
  function key(s){return [s.paramsExact.n1,s.paramsExact.n2,s.params.mode,s.params.mode==='manual'?String(s.paramsExact.angle):'preset',s.polarization].join('|');}
  for(const id of Object.values(fields))g(id).addEventListener('input',()=>{
    dropIncidence();dirty=true;if(id===fields.angle)editedAngle=true;clearError();note('params-status','参数尚未应用。');locks();
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();
    if(!dirty){note('params-status','条件未改动。');return;}
    const raw={n1:g('n1').value,n2:g('n2').value,angle:g('exact-angle').value,mode:'manual',polarization:q.polarization};
    if(q.mode!=='manual'&&!editedAngle&&raw.angle===String(q.angle)){
      // A generated decimal is only a display of the exact angle. Equal
      // index ratios keep the exact reference; a real angle edit is manual.
      const same=C.solve({...raw,angle:q.paramsExact.angle,mode:q.mode});
      if(same.ok&&C.sameIndexRatio(q,same)){
        accept(same,'已应用参数。');return;
      }
    }
    accept(C.solve(raw),'已应用参数。');
  });
  g('angle').addEventListener('input',e=>{
    if(!dirty)accept(C.solve({...q.paramsExact,angle:e.target.value,mode:'manual'}),'');
  });
  g('angle').addEventListener('keydown',e=>{
    if(dirty||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    const up=e.key==='ArrowRight'||e.key==='ArrowUp';
    if(!up&&e.key!=='ArrowLeft'&&e.key!=='ArrowDown')return;
    // The native 0.01° thumb rounds typed angles before it moves. For the
    // first arrow only, use the next grid line from the applied exact angle.
    if(q.mode==='manual'){
      const [whole,fraction='']=q.paramsExact.angle.split('.');
      if(fraction.length<=2)return;
      const lower=Number(whole)*100+Number((fraction+'00').slice(0,2));
      e.preventDefault();
      accept(C.solve({...q.paramsExact,angle:String((lower+(up?1:0))/100),mode:'manual'}),'');
      return;
    }
    // Exact preset angles are mathematical references too. The rounded
    // thumb can already be on the requested side of the applied reference.
    // Use the existing exact Snell comparison with the preset offset undone;
    // the true on-grid reference (e.g. 30°) keeps the native one-step action.
    const thumb=Number(g('angle').value),grid=Math.round(thumb*100);
    if(!Number.isFinite(thumb)||Math.abs(thumb*100-grid)>1e-6||
       grid<0||grid>C.limits.angle[1]*100)return;
    const shift=q.mode==='below'?-100:q.mode==='above'?100:0,test=(grid-shift)/100;
    let side=0; // relative position of the thumb grid, not the display text
    if(q.mode==='brewster')side=C.compareBrewsterGrid(q,grid);
    else if(test===90&&q.indexRelation==='higher-to-lower')side=1;
    else if(test>=0&&test<=C.limits.angle[1]){
      const compared=C.solve({...q.paramsExact,angle:String(test),mode:'manual'});
      side=compared.regime==='refraction'?-1:compared.regime==='total-reflection'?1:0;
    }else{
      // A below-reference can undo its offset beyond the model's manual
      // domain. Act only on an unambiguous difference in the applied
      // numerical angle; keep the native action if it cannot be resolved.
      const delta=grid/100-q.angle;
      if(Math.abs(delta)>1e-10)side=Math.sign(delta);
    }
    // If the native thumb is already the nearest grid in this direction,
    // prevent the extra step. Otherwise let the original native path act.
    if(up?side!==1:side!==-1)return;
    const next=C.solve({...q.paramsExact,angle:String(grid/100),mode:'manual'});
    if(next.ok){e.preventDefault();accept(next,'');}
  });
  g('polarization').addEventListener('change',e=>{
    if(!dirty)accept(C.solve({...q.paramsExact,polarization:e.target.value}),'');
  });
  for(const [button,mode] of Object.entries(presets))g(button).addEventListener('click',()=>{
    if(!dirty)accept(C.solve({...q.paramsExact,mode}),'');
  });
  g('swap').addEventListener('click',()=>{
    if(dirty)return;
    const prior=q,restore=referenceBeforeSwap;
    // The reverse side uses a decimal angle, but swapping back without a
    // geometric edit must not turn an exact reference into that decimal.
    // Changing polarization does not edit the virtual ray geometry.
    const next=restore?C.solve({...restore.paramsExact,polarization:prior.polarization}):C.swap(prior);
    if(accept(next,'已交换两侧折射率；入射角不变。')&&!restore&&prior.mode!=='manual')
      referenceBeforeSwap=prior;
  });
  g('home').addEventListener('click',()=>accept(C.solve(C.defaults),'已恢复示例；手记仍保留。'));
  for(const r of choices)r.addEventListener('change',()=>{
    if(!canCompare())return;
    prediction=r.value;checked=false;note('evidence-status','');paint();
  });
  g('store').addEventListener('click',()=>{
    if(dirty||incidenceHeld||document.hidden||q.regime==='threshold-unresolved')return;
    const k=key(q);if(seen.has(k)){note('evidence-status','这组条件已存过。');return;}
    if(records.length>=24){note('evidence-status','手记已满，请先清空。');return;}
    // A solved slider value or a preview is not itself a presented
    // observation. Flush the pending physical frame before signing the
    // exact state; a real, visible fallback remains an observation.
    if(stage){
      if(scene||!observationReady()){if(scene)cancelAnimationFrame(scene);draw();}
    }else if(!observationReady())diagram();
    if(dirty||incidenceHeld||!observationReady()){
      note('evidence-status','当前光路尚未呈现，请稍后重试。');return;
    }
    seen.add(k);records=[...records,{solution:q,modelSource:recordSource()}];
    note('evidence-status','已存当前介质、角度、偏振和光路。');paint();
  });
  // Reuse the exact scientific object in the hand-written journal, never
  // a rounded printed angle, inferred preset, or a new observation.
  g('evidence').addEventListener('click',e=>{
    const button=e.target?.closest?.('[data-ti-replay]'),journal=g('evidence');
    if(!button||button.disabled||!journal.contains(button)||button.closest?.('[hidden]')||
       (button.checkVisibility&&!button.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})))return;
    const rect=button.getBoundingClientRect?.();
    if(!rect||!(rect.width>0&&rect.height>0)||dirty||incidenceHeld||document.hidden||
      document.fullscreenElement===lab&&lab.dataset.presentation==='true')return;
    const entry=records.find(o=>key(o.solution)===button.dataset.tiReplay),next=entry?.solution;
    if(!next?.ok||!Object.isFrozen(next)||!Object.isFrozen(next.paramsExact))return;
    if(scene||!observationReady()){note('evidence-status','当前光路尚未呈现，请稍后回用。');return;}
    if(next===q){note('evidence-status','已是这笔手记的精确条件。');return;}
    // Present the stored model on the same available surface first. The
    // original q and record list remain the sole committed state on failure.
    let shown=false;
    if(stage){
      const reader=stage,drawModel=s=>reader.replayPresent?.({solution:s,camera,view,scaleAt:s.angle,showAngles:true,showNormal:true})===true;
      try{shown=drawModel(q)&&reader===stage&&drawModel(next)&&reader===stage;}catch(_){}
      if(!shown){
        let restored=false;
        try{restored=reader===stage&&drawModel(q);}catch(_){}
        if(!restored)schedule();
      }
    }else{
      const host=g('diagram');
      try{shown=E?.renderDiagram?.(host,{solution:next,showAngles:true})===true&&visibleDiagram()&&
        host.querySelector?.('[data-ti-diagram]')?.getAttribute('data-ti-diagram')===next.regime;}catch(_){}
      if(!shown)diagram();
    }
    if(!shown){note('evidence-status','这笔光路尚未呈现；原条件不变。');return;}
    referenceBeforeSwap=null;
    if(accept(next,'已回用手记原条件。')){
      note('evidence-status','已回用这笔的精确介质、角度和偏振；没有新增手记。');
      g('angle').focus?.({preventScroll:true});
    }
  });
  g('clear').addEventListener('click',()=>{seen.clear();records=[];checked=false;note('evidence-status','手记已清空。');paint();});
  g('check').addEventListener('click',()=>{
    if(!canCompare())return;
    checked=!!prediction&&!!E?.canCheck?.(q,records);
    note('evidence-status',checked?'已核对。比较三次的光路和透过功率。':'请保持两个折射率和偏振不变，存下临界前、恰到临界和临界后的观察。');
    paint();
  });

  for(const id of views)g(id).addEventListener('click',()=>{
    if(!stage)return;dropIncidence();orbit?.cancel?.();presentedGaugeView=null;view=id;
    views.forEach(x=>g(x).setAttribute('aria-pressed',String(x===view)));
    turns.forEach(t=>g(t).disabled=view!=='orbit');schedule();
  });
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));
  g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{orbit?.cancel?.();camera={...cam0};schedule();});
  function presentation(hide){
    lab.dataset.presentation=String(hide);g('full-tools').setAttribute('aria-pressed',String(!hide));
    note('full-tools',hide?'显示实验控件':'隐藏实验控件');schedule();
  }
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){fullFrom=null;note('full-status','当前窗口不能全屏，仍可直接投屏。');}});
  g('full-tools').addEventListener('click',()=>presentation(lab.dataset.presentation!=='true'));
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===lab;
    g('exit').hidden=!active;g('full-tools').hidden=!active;presentation(active);
    if(active)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();contextEpoch++;restoreReady=false;
    if(restoreFrame)cancelAnimationFrame(restoreFrame);restoreFrame=0;
    fallback(true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(parked){restoreReady=true;queueRestore();}
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)dropIncidence();else{queueRestore();schedule();}
    replayLocks();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(viewport);else window.addEventListener('resize',schedule);
  fill();paint();
})();
