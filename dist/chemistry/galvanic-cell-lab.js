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
  let tap=null,plotted=null,diagramFor=null,hover=null,hoverFrame=0;
  let pageActive=true,returning=false,pageId=0;
  const ready=()=>pageActive&&!returning&&!document.hidden;
  // A native click can arrive after a restore even though its press was
  // made on the previous page. Keep keyboard and canvas .click() working.
  function onPress(id,act,source){
    const button=g(id);
    let down=pageId,space=pageId,downSource=null,spaceSource=null;
    // Button activation on Space occurs on keyup, after a possible return.
    button.addEventListener('keydown',e=>{
      if(e.key===' '&&!e.repeat){space=ready()?pageId:-1;spaceSource=source?.();}
    });
    button.addEventListener('keyup',e=>{
      if(e.key===' '&&(!ready()||space!==pageId||source&&(!spaceSource||spaceSource!==source())))e.preventDefault();
    });
    button.addEventListener('pointerdown',()=>{down=ready()?pageId:-1;downSource=source?.();});
    button.addEventListener('click',e=>{
      if(!ready()){scheduleScene();return;}
      if(e?.detail>0&&(down!==pageId||source&&(!downSource||downSource!==source())))return;
      act();
    });
  }
  const note=(id,msg)=>{if(g(id).textContent!==msg)g(id).textContent=msg;};
  // A native-disabled save button cannot announce why it no longer acts.
  // Keep the existing cap and all journal entries, but carry the actual
  // capacity explanation alongside the existing receipt until explicit clear.
  function evidenceNote(message,forPrediction=false){
    g('evidence-status').toggleAttribute('data-prediction',forPrediction);
    const capacity=records.length>=JOURNAL_LIMIT?
      '手记已满（'+JOURNAL_LIMIT+'/'+JOURNAL_LIMIT+'）；已存记录保留。清空全部手记后才能继续存。':'';
    note('evidence-status',[message,capacity].filter(Boolean).join(' '));
  }
  function drawDiagram(){
    const d=g('diagram');
    d.hidden=!!stage||!q?.ok||!Evidence?.diagram||!Evidence?.model;
    diagramFor=null;
    if(!d.hidden){d.innerHTML=Evidence.diagram(Evidence.model({solution:q}));if(d.innerHTML)diagramFor=q;}
  }
  function cancelGestures(){
    stopTap();clearHover();orbit?.cancel?.();
  }
  function fallback(message='3D 暂不可用，仍可切换通路并查看 2D 图。'){
    const focused=document.activeElement;
    const recoverFocus=[canvas,...[...views,...turnButtons,'motion','view-reset'].map(g)].includes(focused)||g('observation').contains(focused);
    cancelGestures();plotted=null;
    stage?.destroy?.();stage=null;orbit?.destroy?.();orbit=null;
    canvas.hidden=true;g('fallback').hidden=false;note('fallback',message);
    for(const id of [...views,...turnButtons,'motion','view-reset'])g(id).disabled=true;
    for(const id of [...views,'view-reset','observation'])g(id).hidden=true;
    if(sceneFrame){cancelAnimationFrame(sceneFrame);sceneFrame=0;}
    drawDiagram();
    if(returning)scheduleScene();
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
        onCamera(value){stopTap();clearHover();if(measuring)probeCamera=value;else camera=value;scheduleScene();},enabled:()=>ready()&&!!stage&&(measuring||view==='orbit')});
    }catch(err){console.warn('Could not initialize the 3D galvanic cell scene.',err);}
    if(!stage||!orbit){fallback();return;}
    g('fallback').hidden=true;g('diagram').hidden=true;diagramFor=null;
    for(const id of [...views,'motion','view-reset'])g(id).disabled=false;
    for(const b of turnButtons)g(b).disabled=view!=='orbit';
    periodStart=0;scheduleScene();
  }

  function draw(now,commit=false){
    sceneFrame=0;
    if(!pageActive||document.hidden||(!onScreen&&!commit&&!returning))return;
    if(!stage){
      if(returning){drawDiagram();returning=diagramFor!==q;}
      return;
    }
    const page=pageId;
    plotted=null;
    if(!periodStart)periodStart=now;
    const motion=animate&&q.conducting&&!measuring;
    try{
      if(stage.render({solution:q,camera:activeCamera(),view,probeRedAt:measuring?redAt:null,showElectrons:motion,showIons:motion,showStationary:!motion&&q.conducting,elapsedMs:motion?now-periodStart:0})!==true||
         !stage.hasPresented?.()){
        fallback();return;
      }
    }catch(err){console.warn('Could not render the 3D galvanic cell scene.',err);fallback();return;}
    if(page!==pageId||!pageActive||document.hidden)return;
    plotted={q,camera:activeCamera(),view,probe:measuring?redAt:null};
    for(const id of [...views,'view-reset','observation']){const control=g(id);if(control.hidden)control.hidden=false;}
    returning=false;
    if(motion&&!measuring)scheduleScene();
  }
  function scheduleScene(){
    if(!pageActive||sceneFrame||document.hidden||(!returning&&(!stage||!onScreen)))return;
    const page=pageId;
    sceneFrame=requestAnimationFrame(now=>{if(page===pageId)draw(now);});
  }
  function toggleButton(id,on){
    const button=g(id);
    button.setAttribute('aria-pressed',String(on));button.querySelector('strong').textContent=on?'已接上':'已断开';
  }
  function renderEvidence(){
    if(Evidence?.render)Evidence.render(g('evidence'),{solution:q,records,prediction,checked,showMethod:false});
    else note('evidence','当前不能显示证据图，仍可比较上方理论量与读数。');
  }
  let charge=null;
  const distinctConcentrations=()=>q.paramsExact.zinc!==q.paramsExact.copper;
  const canSwapConcentration=()=>ready()&&g('settings').open&&!dirty&&distinctConcentrations()&&
    !tap&&!orbit?.hasActiveContacts?.()&&!charge?.hasActiveContact?.();
  function locks(){
    charge?.sync(q,dirty);
    const swap=g('swap-concentration');swap.hidden=dirty||!distinctConcentrations();swap.disabled=swap.hidden;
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
    if(stage&&ready()){if(sceneFrame)cancelAnimationFrame(sceneFrame);sceneFrame=0;draw(performance.now(),true);}
  }
  function setProbeSide(id){if(!measuring||dirty||!['cu','zn'].includes(id)||!ready())return;
    if(id===redAt)return;
    cancelGestures();redAt=id;drawProbe();meterText();}
  onPress('meter',()=>showProbe(!measuring));
  onPress('reverse',()=>setProbeSide(redAt==='cu'?'zn':'cu'));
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
    if(stage&&ready()&&plotted?.q!==q){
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
    commit(result,label);
  }
  function commit(result,label){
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
  onPress('swap-concentration',()=>{
    if(!canSwapConcentration())return;
    const {zinc,copper}=q.paramsExact;
    apply({...q.paramsExact,zinc:copper,copper:zinc},'已互换两杯的模型浓度，电阻与通路未改。');
  },()=>canSwapConcentration()?q:null);
  for(const id of ['wire','bridge'])onPress(id,()=>{
    if(!dirty)apply({...q.paramsExact,wire:q.params.wire,bridge:q.params.bridge,[id]:!q.params[id]},'');
  });
  for(const id of ['settings','observation'])g(id).addEventListener('toggle',()=>{
    const fold=g(id),summary=fold.querySelector('summary');
    if(!fold.open&&fold.contains(document.activeElement)&&document.activeElement!==summary)summary?.focus({preventScroll:true});
  });
  g('home').addEventListener('click',()=>{
    if(!ready()||!g('settings').open||g('settings').hidden)return;
    apply({...Core.defaults,wire:false},'已恢复示例；历史手记保留。');
  });
  for(const radio of document.querySelectorAll('[name=gc-prediction]'))radio.addEventListener('change',()=>{
    prediction=radio.value;checked=false;evidenceNote('');locks();renderEvidence();
  });
  g('check').addEventListener('click',()=>{
    if(dirty||!prediction)return;
    checked=!!Evidence?.canCheck?.(q,records);
    evidenceNote(checked?'已核对。沿着图中的两条通路解释你的答案。':'请用相同浓度和电阻，分别存下两路都通、只断盐桥、只断导线的观察。',true);
    renderEvidence();
  });
  onPress('store',()=>{
    // A saved topology must have a current visible representation. The
    // existing explicit 2D fallback is valid; a silently stale 3D canvas isn't.
    if(stage?plotted?.q!==q||!stage.hasPresented?.():diagramFor!==q||g('diagram').hidden){
      if(stage)drawProbe();
      evidenceNote('画面未确认，请在当前接线图显示后再次存。');return;
    }
    const id=unique(q);
    if(dirty||seen.has(id)||records.length>=JOURNAL_LIMIT){
      evidenceNote('相同参数下的这个接法已存过，或手记已满。');return;
    }
    seen.add(id);records=[...records,q];evidenceNote(measuring?
      '已存本次通路及模型量（负载 U 的大小、稳态 I；断路 U 未读）。不记录表笔方向或带符号的测压值。':
      '已存下本次通路和读数。');locks();renderEvidence();
  });
  onPress('clear',()=>{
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
    if(!ready()||!stage||!g('observation').open||g('observation').hidden||g('motion').disabled)return;
    animate=!animate;periodStart=0;g('motion').setAttribute('aria-pressed',String(animate));scheduleScene();
  });
  // Install before the orbit listeners so a captured pointer can be checked
  // before release. A rotation, second finger or cancellation never operates a switch.
  const validFrame=()=>stage&&plotted?.q===q&&plotted.camera===activeCamera()&&plotted.probe===(measuring?redAt:null)&&plotted.view===view&&!dirty&&onScreen&&ready()&&stage.hasPresented?.()===true;
  const point=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  function stopTap(keepCell=false){
    const t=tap;tap=null;
    if(t&&cellTarget(t.target)&&!keepCell)stage?.retireCellProof?.();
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
    let target=stage.pick?.(e.clientX,e.clientY,radius);
    if(!target&&!measuring){const cell=stage.pickCell?.(e.clientX,e.clientY);if(cell)target='cell-'+cell;}
    if(!target||cellTarget(target)&&!cellPacket(e,null,'down',touch?5:3))return;
    const physical=e.pointerType==='mouse'||e.pointerType==='pen';
    if(cellTarget(target)){
      const owner=stage,k=target.slice(5),source=q;
      const proved=owner.verifyCell?.(e.clientX,e.clientY,k,true);scheduleScene();
      if(!proved||q!==source||stage!==owner||!ready()||dirty||measuring)return;
    }
    if(primaryTarget(target)&&physical&&Number.isInteger(e.buttons)&&e.buttons!==1)return;
    const manual=!measuring&&view!=='orbit';
    if(manual){
      try{canvas.setPointerCapture(e.pointerId);}catch(_){return;}
      canvas.focus({preventScroll:true});e.preventDefault();
    }
    const rect=canvas.getBoundingClientRect();
    tap={id:e.pointerId,x:e.clientX,y:e.clientY,slop:touch?5:3,radius,target,manual,
      kind:e.pointerType,physical,primaryLease:primaryTarget(target)?[q,activeCamera(),view,measuring?redAt:null,rect.left,rect.top,rect.width,rect.height]:null,
      cellLease:cellTarget(target)?{q,stage,page:pageId,camera:activeCamera(),view,rect:[rect.left,rect.top,rect.width,rect.height],at:e.timeStamp,last:e.timeStamp}:null};
    if(loadKey(target)){stage.showKeyPress?.(target);scheduleScene();}
  });
  function moved(t,e){return !point(e)||Math.hypot(e.clientX-t.x,e.clientY-t.y)>=t.slop;}
  const cellTarget=id=>id==='cell-zinc'||id==='cell-copper';
  function cellPacket(e,t,phase,slop=t?.slop){
    const a=t?.cellLease??{at:e.timeStamp,last:e.timeStamp},origin=t??{id:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY};
    if(t){const r=canvas.getBoundingClientRect();if(!a||a.q!==q||a.stage!==stage||a.page!==pageId||a.camera!==activeCamera()||a.view!==view||measuring||
      !a.rect.every((n,i)=>n===[r.left,r.top,r.width,r.height][i]))return false;}
    const valid=(p,held)=>p&&p.pointerId===origin.id&&p.pointerType===origin.kind&&p.isPrimary===true&&
      ['mouse','pen','touch'].includes(p.pointerType)&&!p.isComposing&&!p.ctrlKey&&!p.altKey&&!p.metaKey&&!p.shiftKey&&
      [p.pointerId,p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)&&p.timeStamp>=a.at&&p.timeStamp-a.at<=700&&
      Math.hypot(p.clientX-origin.x,p.clientY-origin.y)<slop&&p.buttons===(held?1:0)&&(held?[0,-1].includes(p.button):p.button===0);
    if(!valid(e,phase!=='up')||phase==='down'&&e.button!==0)return false;
    try{const samples=e.getCoalescedEvents?.()??[];if(!Array.isArray(samples))return false;let last=a.last;
      for(const p of samples){if(!valid(p,true)||p.timeStamp<last||p.timeStamp>e.timeStamp)return false;last=p.timeStamp;}
      return e.timeStamp>=last;
    }catch(_){return false;}
  }
  const loadKey=id=>id==='load-less'||id==='load-more';
  // A true knife/bridge switch requires the same short main-contact lease
  // as the existing physical resistor keys; probe semantics remain separate.
  const primaryTarget=id=>loadKey(id)||id==='wire'||id==='bridge';
  function loadTravelled(t,e){
    return (primaryTarget(t.target)||t.target.startsWith('probe-'))&&typeof e.getCoalescedEvents==='function'&&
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
  function loadOwns(t,e,final=false){
    if(!primaryTarget(t.target))return true;
    const rect=canvas.getBoundingClientRect(),lease=[q,activeCamera(),view,measuring?redAt:null,rect.left,rect.top,rect.width,rect.height];
    if(!t.primaryLease||!lease.every((v,i)=>v===t.primaryLease[i])||e.pointerType!==t.kind||e.isPrimary===false||
       e.ctrlKey||e.altKey||e.metaKey)return false;
    if(!t.physical)return !final||e.button===0;
    if(final)return e.button===0&&(!Number.isInteger(e.buttons)||e.buttons===0);
    const unchorded=p=>(!Number.isFinite(p.button)||p.button<=0)&&(!Number.isInteger(p.buttons)||p.buttons===1);
    return unchorded(e)&&(e.getCoalescedEvents?.()??[]).every(unchorded);
  }
  canvas.addEventListener('pointermove',e=>{
    if(tap?.id===e.pointerId&&(moved(tap,e)||loadTravelled(tap,e)||!loadOwns(tap,e)||cellTarget(tap.target)&&!cellPacket(e,tap,'move')))stopTap();
    else if(tap?.id===e.pointerId&&tap.cellLease)tap.cellLease.last=e.timeStamp;
    if(!validFrame()||tap||e.pointerType==='touch'||e.buttons!==0||!point(e)||e.ctrlKey||e.altKey||e.metaKey)return clearHover();
    hover={x:e.clientX,y:e.clientY};
    if(!hoverFrame)hoverFrame=requestAnimationFrame(paintHover);
  });
  // Orbit owns its normal drag and pointer capture. On the same native
  // target's capture phase observe the actual still-held primary release,
  // before that ordinary orbit handler processes up and releases capture.
  canvas.addEventListener('pointerup',e=>{
    const t=tap;if(t?.id===e.pointerId&&cellTarget(t.target)&&canvas.hasPointerCapture?.(e.pointerId)===true&&cellPacket(e,t,'up'))t.cellRelease=e;
  },true);
  canvas.addEventListener('pointerup',e=>{
    const t=tap;if(!t||e.pointerId!==t.id)return;
    const isCell=cellTarget(t.target),captured=isCell?t.cellRelease===e:canvas.hasPointerCapture?.(e.pointerId)!==false;
    stopTap(isCell);
    if(!captured||(!isCell&&!validFrame())||isCell&&(!stage||!ready()||dirty||!onScreen)||moved(t,e)||loadTravelled(t,e)||!loadOwns(t,e,true)){
      if(isCell)stage?.retireCellProof?.();return;
    }
    if(isCell){
      if(!cellPacket(e,t,'up')){stage?.retireCellProof?.();return;}
      const id=t.target.slice(5),source=q,owner=stage;
      const proved=owner.verifyCell?.(e.clientX,e.clientY,id);
      scheduleScene();
      if(!proved||q!==source||stage!==owner||!ready()||dirty||measuring||!cellPacket(e,t,'up'))return;
      g('settings').open=true;g(id).focus();return;
    }
    let hit=stage.pick?.(e.clientX,e.clientY,t.radius);
    // A real cap can move away from the stationary pointer during its
    // own depressed frame. On release restore the original physical cap,
    // submit that real view, and recheck the same owned key. Do not grant
    // a different key, a through-object hit, or a stale camera receipt.
    if(loadKey(t.target)&&hit==null){
      drawProbe();
      if(!validFrame()||!loadOwns(t,e,true))return;
      hit=stage.pick?.(e.clientX,e.clientY,t.radius);
    }
    if(hit!==t.target)return;
    if(t.target==='probe-zn'||t.target==='probe-cu')setProbeSide(t.target.slice(6));
    else if(loadKey(t.target))changeResistor(t.target);
    else if(t.target==='bridge'||t.target==='wire')g(t.target).click();
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(tap?.id===e.pointerId)stopTap();
  });
  canvas.addEventListener('blur',cancelGestures);
  window.addEventListener('blur',cancelGestures);
  // pagehide can precede visibilitychange. Discard both the held contact
  // and the observation used by the journal, even on a same-task return.
  window.addEventListener('pagehide',()=>{
    pageActive=false;returning=true;pageId++;
    cancelGestures();plotted=diagramFor=null;periodStart=0;
    if(sceneFrame)cancelAnimationFrame(sceneFrame);
    sceneFrame=0;
  });
  window.addEventListener('pageshow',()=>{
    if(!pageActive){pageActive=true;scheduleScene();}
  });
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
  charge=globalThis.GalvanicCharge?.mount(g('charge'),(source,next)=>{
    if(!dirty&&source===q)commit(next,'已调整原电池的外接负载。');
  });
  mount();fill();render();
})();
