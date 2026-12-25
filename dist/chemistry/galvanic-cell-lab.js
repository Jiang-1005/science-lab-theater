(() => {
  'use strict';
  const Core=globalThis.GalvanicCellCore, Stage=globalThis.GalvanicCellStage, Evidence=globalThis.GalvanicCellEvidence, Orbit=globalThis.ReactionRateOrbit;
  const g=id=>document.getElementById('gc-'+id);
  const lab=g('lab'),canvas=g('canvas'),viewport=g('viewport'),views=['orbit','front','top'];
  const fields=['zinc','copper','load','internal'],turnButtons=['yaw','pitch'];
  const startCamera=Object.freeze({azimuth:346,elevation:24,zoom:1,allowCrop:false});
  const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:4,useGrouping:false});
  const n=x=>Number.isFinite(x)?fmt.format(x):'—';
  let stage=null,orbit=null,sceneFrame=0,onScreen=true,fullFrom=null,camera={...startCamera},view='orbit',periodStart=0;
  let q=Core?.solve({...Core.defaults,wire:false}),records=[],prediction=null,checked=false,dirty=false;
  let animate=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const seen=new Set(),JOURNAL_LIMIT=24;
  const probeHome=()=>({azimuth:0,elevation:9,zoom:1,allowCrop:true});
  let measuring=false,redAt='cu',probeCamera=probeHome();
  const activeCamera=()=>measuring?probeCamera:camera;
  let tap=null,plotted=null,hover=null,hoverFrame=0;
  const note=(id,msg)=>{if(g(id).textContent!==msg)g(id).textContent=msg;};
  // A native-disabled save button cannot announce why it no longer acts.
  // Keep the existing cap and all journal entries, but carry the actual
  // capacity explanation alongside the existing receipt until explicit clear.
  function evidenceNote(message){
    const capacity=records.length>=JOURNAL_LIMIT?
      '手记已满（'+JOURNAL_LIMIT+'/'+JOURNAL_LIMIT+'）；已存记录保留。清空全部手记后才能继续存。':'';
    note('evidence-status',[message,capacity].filter(Boolean).join(' '));
  }
  function drawDiagram(){
    const d=g('diagram');
    d.hidden=!!stage||!q?.ok||!Evidence?.diagram||!Evidence?.model;
    if(!d.hidden)d.innerHTML=Evidence.diagram(Evidence.model({solution:q}));
  }
  function cancelGestures(){
    stopTap();clearHover();orbit?.cancel?.();
  }
  function fallback(message='3D 暂不可用，仍可切换通路并查看 2D 图。'){
    const focused=document.activeElement;
    const recoverFocus=[canvas,...[...views,...turnButtons,'motion','view-reset'].map(g)].includes(focused);
    cancelGestures();plotted=null;
    stage?.destroy?.();stage=null;orbit?.destroy?.();orbit=null;
    canvas.hidden=true;g('fallback').hidden=false;note('fallback',message);
    for(const id of [...views,...turnButtons,'motion','view-reset'])g(id).disabled=true;
    if(sceneFrame){cancelAnimationFrame(sceneFrame);sceneFrame=0;}
    drawDiagram();
    if(recoverFocus&&q?.ok){
      if(dirty){g('settings').open=true;g('apply').focus({preventScroll:true});}
      else g('wire').focus({preventScroll:true});
    }
  }
  if(!q?.ok){
    fallback('未能载入原电池模型。请重新加载此页。');
    for(const el of lab.querySelectorAll('input,button'))el.disabled=true;
    return;
  }
  function mount(){
    if(stage)return;
    canvas.hidden=false;
    try{
      stage=Stage?.create?.(canvas)||null;
      if(stage)orbit=Orbit?.mount?.(canvas,{getCamera:activeCamera,
        onCamera(value){stopTap();clearHover();if(measuring)probeCamera=value;else camera=value;scheduleScene();},enabled:()=>!!stage&&(measuring||view==='orbit')});
    }catch(err){console.warn('Could not initialize the 3D galvanic cell scene.',err);}
    if(!stage||!orbit){fallback();return;}
    g('fallback').hidden=true;g('diagram').hidden=true;
    for(const id of [...views,'motion','view-reset'])g(id).disabled=false;
    for(const b of turnButtons)g(b).disabled=view!=='orbit';
    periodStart=0;scheduleScene();
  }

  function draw(now,commit=false){
    sceneFrame=0;
    if(!stage||document.hidden||(!onScreen&&!commit))return;
    if(!periodStart)periodStart=now;
    const motion=animate&&q.conducting&&!measuring;
    try{
      if(stage.render({solution:q,camera:activeCamera(),view,probeRedAt:measuring?redAt:null,showElectrons:motion,showIons:motion,showStationary:!motion&&q.conducting,elapsedMs:motion?now-periodStart:0})===false){
        fallback();return;
      }
    }catch(err){console.warn('Could not render the 3D galvanic cell scene.',err);fallback();return;}
    plotted={q,camera:activeCamera(),view,probe:measuring?redAt:null};
    if(motion&&!measuring)scheduleScene();
  }
  function scheduleScene(){if(stage&&!sceneFrame&&!document.hidden&&onScreen)sceneFrame=requestAnimationFrame(draw);}
  function toggleButton(id,on){
    const button=g(id);
    button.setAttribute('aria-pressed',String(on));button.querySelector('strong').textContent=on?'已接上':'已断开';
  }
  function renderEvidence(){
    if(Evidence?.render)Evidence.render(g('evidence'),{solution:q,records,prediction,checked,showMethod:false});
    else note('evidence','当前不能显示证据图，仍可比较上方理论量与读数。');
  }
  function locks(){
    for(const id of ['wire','bridge'])g(id).disabled=dirty;
    g('store').disabled=dirty||records.length>=JOURNAL_LIMIT;
    g('check').disabled=dirty||!prediction||!Evidence?.canCheck;
    g('clear').disabled=!records.length;meterText();
  }
  // Directions are observations of an energized steady circuit, not animation
  // controls. Keep them visible when movement is disabled, or WebGL is absent.
  function meterText(){
    g('meter').setAttribute('aria-pressed',String(measuring));g('meter-tools').hidden=!measuring;
    g('reverse').disabled=!measuring||dirty;g('meter').disabled=!measuring&&dirty;
    for(const b of turnButtons)g(b).disabled=!stage||(!measuring&&view!=='orbit');
    if(!measuring)return;
    const v=q.readings?.loadVoltage,side=redAt==='cu'?'红接铜侧 · 黑接锌侧':'红接锌侧 · 黑接铜侧';
    note('meter-reading',side+' · '+(q.conducting&&Number.isFinite(v)?(redAt==='cu'?'+':'−')+v.toFixed(3)+' V':'未读 · 回路未通'));
  }
  function showProbe(next,focus=false){
    if(next&&dirty)return;cancelGestures();measuring=!!next;
    if(measuring){probeCamera=probeHome();redAt='cu';}
    meterText();drawProbe();if(focus)g('meter').focus({preventScroll:true});
  }
  function drawProbe(){
    // The native meter controls can be visible after the canvas scrolls away.
    // Commit their one requested frame; the ordinary animation still observes onScreen.
    if(stage&&!document.hidden){if(sceneFrame)cancelAnimationFrame(sceneFrame);sceneFrame=0;draw(performance.now(),true);}
  }
  function setProbeSide(id){if(!measuring||dirty||!['cu','zn'].includes(id)||document.hidden)return;
    if(id===redAt)return;
    cancelGestures();redAt=id;drawProbe();meterText();}
  g('meter').addEventListener('click',()=>showProbe(!measuring));
  g('reverse').addEventListener('click',()=>setProbeSide(redAt==='cu'?'zn':'cu'));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&measuring){e.preventDefault();showProbe(false,true);}
  });
  function directions(){
    const d=q.directions,closed=q.conducting;
    const paths={electrons:[d.electrons,'zn-to-cu','Zn → Cu'],conventional:[d.current,'cu-to-zn','Cu → Zn'],
      anions:[d.anions,'to-zn','→ Zn'],cations:[d.cations,'to-cu','→ Cu']};
    for(const [id,[value,expected,text]] of Object.entries(paths))note(id,closed&&value===expected?text:'');
    g('flow').hidden=!closed;g('gap').hidden=closed;
    note('gap',({'wire-open':'外导线断开 · 无持续电流','bridge-open':'盐桥移出 · 无持续电流',
      'both-open':'两路均断 · 无持续电流'})[q.status]||'');
  }
  function render(){
    // Treat a committed circuit change as one presentation, not an
    // independent animation tick. A 0 A reading must not be published
    // above the last energized scene while a RAF is delayed.
    if(stage&&!document.hidden&&plotted?.q!==q){
      if(sceneFrame){cancelAnimationFrame(sceneFrame);sceneFrame=0;}
      // One direct draw also updates an offscreen rig before a return
      // scroll. The ordinary animation still stops outside the viewport.
      draw(performance.now(),true);
    }
    toggleButton('wire',q.params.wire);toggleButton('bridge',q.params.bridge);
    const shownE=n(q.theory.emf),shownStandard=n(q.theory.standardEMF),shift=q.theory.emfShift;
    g('emf').dataset.relative=String(shownE===shownStandard&&shift!==0);
    if(shownE===shownStandard&&shift!==0){
      note('emf',(shift>0?'略高于 ':'略低于 ')+q.theory.standardEMF.toFixed(2)+' V');
    }else note('emf',shownE+' V');
    if(q.conducting)note('current',n(q.current)+' A');
    else{
      const extra=document.createElement('span');extra.className='sr-only';extra.textContent='（无持续电流）';
      g('current').textContent='0 A';g('current').appendChild(extra);
    }
    directions();
    if(!stage)drawDiagram();
    const u=g('voltage'),hasVoltage=Number.isFinite(q.readings.loadVoltage);
    u.dataset.missing=String(!hasVoltage);
    note('voltage',hasVoltage?n(q.readings.loadVoltage)+' V':'未取得读数');
    const power=q.steady.loadPower,hasPower=q.conducting&&Number.isFinite(power);
    g('load-power').hidden=!hasPower;
    const loadPower=g('load-power'),powerText=hasPower?Number(power.toPrecision(5))+' W':'';
    if(loadPower.textContent!==(hasPower?'模型负载功率 '+powerText:'')){
      loadPower.replaceChildren();
      if(hasPower){
        const quantity=document.createElement('span');
        quantity.className='gc-power-quantity';quantity.textContent=powerText;
        loadPower.append(document.createTextNode('模型负载功率 '),quantity);
      }
    }
    g('motion').setAttribute('aria-pressed',String(animate));
    locks();renderEvidence();
  }
  function formClear(){
    note('error','');g('error').hidden=true;
    for(const k of fields)g(k).removeAttribute('aria-invalid');
  }
  function fill(){for(const k of fields)g(k).value=q.paramsExact[k]??String(q.params[k]);}
  function sourceKey(s){return fields.map(k=>s.paramsExact[k]??s.params[k]).join('|');}
  function unique(s){return sourceKey(s)+'|'+s.status;}
  function apply(next,label){
    const result=Core.solve(next);
    if(!result.ok){
      g('error').hidden=false;note('error',result.message||'参数超出模型范围，之前的实验保持不变。');
      if(fields.includes(result.field)){g(result.field).setAttribute('aria-invalid','true');g(result.field).focus();}
      return;
    }
    const differentParameters=sourceKey(q)!==sourceKey(result);
    if(differentParameters)checked=false;
    if(unique(result)!==unique(q)){
      // A receipt for the previous live connection is not a saved record of this one.
      // Keep the archived rows and the same-condition comparison verdict.
      periodStart=0;evidenceNote('');
    }
    cancelGestures();q=result;dirty=false;formClear();fill();note('params-status',label||'');render();
  }
  for(const k of fields){
    g(k).addEventListener('input',()=>{
      cancelGestures();dirty=true;formClear();note('params-status','草稿未应用，通路已锁定。可应用参数或恢复示例。');locks();
    });
  }
  g('form').addEventListener('submit',e=>{
    e.preventDefault();
    apply({...q.params,...Object.fromEntries(fields.map(k=>[k,g(k).value]))},'参数已应用。');
  });
  for(const id of ['wire','bridge'])g(id).addEventListener('click',()=>{
    if(!dirty)apply({...q.paramsExact,wire:q.params.wire,bridge:q.params.bridge,[id]:!q.params[id]},'');
  });
  g('home').addEventListener('click',()=>apply({...Core.defaults,wire:false},'已恢复示例；历史手记保留。'));
  for(const radio of document.querySelectorAll('[name=gc-prediction]'))radio.addEventListener('change',()=>{
    prediction=radio.value;checked=false;evidenceNote('');locks();renderEvidence();
  });
  g('check').addEventListener('click',()=>{
    if(dirty||!prediction)return;
    checked=!!Evidence?.canCheck?.(q,records);
    evidenceNote(checked?'已核对。沿着图中的两条通路解释你的答案。':'请用相同浓度和电阻，分别存下两路都通、只断盐桥、只断导线的观察。');
    renderEvidence();
  });
  g('store').addEventListener('click',()=>{
    const id=unique(q);
    if(dirty||seen.has(id)||records.length>=JOURNAL_LIMIT){
      evidenceNote('相同参数下的这个接法已存过，或手记已满。');return;
    }
    seen.add(id);records=[...records,q];evidenceNote('已存下本次通路和读数。');locks();renderEvidence();
  });
  g('clear').addEventListener('click',()=>{
    seen.clear();records=[];checked=false;evidenceNote('手记已清空。');locks();renderEvidence();
  });

  function setView(id){
    if(!stage)return;
    if(measuring)showProbe(false);cancelGestures();view=id;
    for(const v of views)g(v).setAttribute('aria-pressed',String(v===view));
    for(const b of turnButtons)g(b).disabled=view!=='orbit';
    scheduleScene();
  }
  for(const id of views)g(id).addEventListener('click',()=>setView(id));
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));
  g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{camera={...startCamera};setView('orbit');});
  g('motion').addEventListener('click',()=>{
    animate=!animate;periodStart=0;g('motion').setAttribute('aria-pressed',String(animate));scheduleScene();
  });
  // Install before the orbit listeners so a captured pointer can be checked
  // before release. A rotation, second finger or cancellation never operates a switch.
  const validFrame=()=>stage&&plotted?.q===q&&plotted.camera===activeCamera()&&plotted.probe===(measuring?redAt:null)&&plotted.view===view&&!dirty&&onScreen&&!document.hidden;
  const point=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  function stopTap(){
    const t=tap;tap=null;
    if(t&&loadKey(t.target)){stage?.showKeyPress?.(null);scheduleScene();}
    if(t?.manual)try{canvas.releasePointerCapture?.(t.id);}catch(_){}
  }
  function clearHover(){
    hover=null;
    if(hoverFrame){cancelAnimationFrame(hoverFrame);hoverFrame=0;}
    const hit=canvas.dataset.hit;
    if(hit){delete g(hit.startsWith('probe-')?'reverse':loadKey(hit)?'load':hit).dataset.hit;delete canvas.dataset.hit;}
  }
  function paintHover(){
    hoverFrame=0;
    const target=hover&&validFrame()?stage.pick?.(hover.x,hover.y):null;
    if(canvas.dataset.hit===target)return;
    clearHover();
    if(target){canvas.dataset.hit=target;g(target.startsWith('probe-')?'reverse':loadKey(target)?'load':target).dataset.hit='true';}
  }
  canvas.addEventListener('pointerleave',clearHover);
  canvas.addEventListener('pointerdown',e=>{
    clearHover();
    if(tap){stopTap();return;}
    if(!validFrame()||!point(e)||!Number.isFinite(e.pointerId)||e.button!==0||e.isPrimary===false||e.ctrlKey||e.altKey||e.metaKey)return;
    const touch=e.pointerType==='touch',radius=touch?5:2;
    const target=stage.pick?.(e.clientX,e.clientY,radius);
    if(!target)return;
    const manual=!measuring&&view!=='orbit';
    if(manual){
      try{canvas.setPointerCapture(e.pointerId);}catch(_){return;}
      canvas.focus({preventScroll:true});e.preventDefault();
    }
    tap={id:e.pointerId,x:e.clientX,y:e.clientY,slop:touch?5:3,radius,target,manual};
    if(loadKey(target)){stage.showKeyPress?.(target);scheduleScene();}
  });
  function moved(t,e){return !point(e)||Math.hypot(e.clientX-t.x,e.clientY-t.y)>=t.slop;}
  const loadKey=id=>id==='load-less'||id==='load-more';
  function loadTravelled(t,e){
    return (loadKey(t.target)||t.target.startsWith('probe-'))&&typeof e.getCoalescedEvents==='function'&&
      e.getCoalescedEvents().some(p=>Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&moved(t,p));
  }
  function changeResistor(id){
    // Preserve fractional digits even when the form supplied an exact decimal
    // beyond JS Number precision. The original solver remains authoritative.
    const old=q.paramsExact.load,[whole,frac]=old.split('.');
    const next=Number(whole)+(id==='load-less'?-1:1);
    const load=next<1?'1':next>=30?'30':String(next)+(frac?'.'+frac:'');
    if(load!==old)apply({...q.paramsExact,load},'已调整原电池的外接负载。');
  }
  canvas.addEventListener('pointermove',e=>{
    if(tap?.id===e.pointerId&&(moved(tap,e)||loadTravelled(tap,e)))stopTap();
    if(!validFrame()||tap||e.pointerType==='touch'||e.buttons!==0||!point(e)||e.ctrlKey||e.altKey||e.metaKey)return clearHover();
    hover={x:e.clientX,y:e.clientY};
    if(!hoverFrame)hoverFrame=requestAnimationFrame(paintHover);
  });
  canvas.addEventListener('pointerup',e=>{
    const t=tap;if(!t||e.pointerId!==t.id)return;
    const captured=canvas.hasPointerCapture?.(e.pointerId)!==false;
    stopTap();
    if(!captured||!validFrame()||moved(t,e)||loadTravelled(t,e)||stage.pick?.(e.clientX,e.clientY,t.radius)!==t.target)return;
    if(t.target==='probe-zn'||t.target==='probe-cu')setProbeSide(t.target.slice(6));
    else if(loadKey(t.target))changeResistor(t.target);
    else if(t.target==='bridge'||t.target==='wire')g(t.target).click();
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(tap?.id===e.pointerId)stopTap();
  });
  canvas.addEventListener('blur',cancelGestures);
  window.addEventListener('blur',cancelGestures);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});
  canvas.addEventListener('webglcontextrestored',()=>mount());
  document.addEventListener('visibilitychange',()=>{cancelGestures();periodStart=0;scheduleScene();});
  if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{
    onScreen=entries.some(x=>x.isIntersecting);
    if(onScreen){periodStart=0;scheduleScene();}else cancelGestures();
  }).observe(viewport);
  function resized(){clearHover();scheduleScene();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe(viewport);
  else window.addEventListener('resize',resized);
  g('full').addEventListener('click',async()=>{
    try{note('full-status','');fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){fullFrom=null;note('full-status','当前窗口不能全屏，可以直接投屏使用。');}
  });
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    cancelGestures();const here=document.fullscreenElement===lab;g('exit').hidden=!here;
    if(here)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}
    scheduleScene();
  });
  mount();fill();render();
})();
