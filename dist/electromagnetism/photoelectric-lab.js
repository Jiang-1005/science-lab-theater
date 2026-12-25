(() => {
  'use strict';
  const C=globalThis.PhotoelectricCore, S=globalThis.PhotoelectricStage, E=globalThis.PhotoelectricEvidence;
  const Orbit=globalThis.ReactionRateOrbit;
  const get=id=>document.getElementById('pe-'+id);
  const lab=get('lab'), canvas=get('canvas'), viewport=get('viewport');
  const names={f:'frequency',work:'workFunction',flux:'flux',reverse:'reverseVoltage'};
  const units={f:'THz',work:'eV',flux:'%',reverse:'V'};
  const keys=Object.keys(names), fields=keys.map(x=>get(x+'-value'));
  const views=['orbit','front','top'], turnButtons=['pitch','yaw','view-reset'].map(get);
  const starter=Object.freeze({azimuth:343,elevation:22,zoom:1,allowCrop:false});
  const status={
    'no-light':'没有光子到达',
    'below-threshold':'有光 · 不够逸出',
    'at-threshold':'刚到阈值 · 无正动能电子',
    'emitted-blocked':'已逸出 · 被反向电压遏止',
    'collected':'已逸出 · 有电子到达阳极'
  };
  const nf=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}), v=x=>x>0&&x<.001?'<0.001':nf.format(x);
  let q=C?.solve(), curve=q?.ok?C.curve(q.paramsExact):null;
  let stage=null, camera={...starter}, view='orbit', raf=0, focusFrom=null, previousMotion=-Infinity;
  let draft=false, checked=false, prediction=null, contextLost=false, restoredPending=false;
  const notebook=E?.create?.(), savedMaterials=[];

  function unavailable(text){
    if(raf){cancelAnimationFrame(raf);raf=0;}
    canvas.hidden=true;get('fallback').hidden=false;get('fallback').textContent=text;
    [...views.map(get),...turnButtons,get('photons'),get('electrons'),get('motion')].forEach(node=>{node.disabled=true;});
    get('angle').textContent='';
  }
  function fallback(text='当前设备未能开启 3D。调节旋钮和对照图仍然可用。'){
    stage?.destroy?.();stage=null;contextLost=false;restoredPending=false;unavailable(text);
  }
  function resumeRestoredStage(){
    if(!stage||contextLost||!restoredPending||document.hidden)return;
    restoredPending=false;canvas.hidden=false;
    get('fallback').hidden=true;get('fallback').textContent='';
    [...views.map(get),get('photons'),get('electrons'),get('motion')].forEach(node=>{node.disabled=false;});
    turnButtons.forEach(node=>{node.disabled=view!=='orbit';});
    // One complete frame from the latest applied physics, before any
    // optional animation. Leave the original camera and evidence intact.
    presentCondition();
  }
  if(!q?.ok){
    fallback('未能载入光电效应模型。请重新加载页面。');
    for(const node of lab.querySelectorAll('input,button'))node.disabled=true;
    return;
  }
  try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Photoelectric stage initialization failed.',err);}
  if(!stage)fallback();

  const cells = ['阴极与阳极','单光子能量','最大动能 / 遏止电压'].map(title=>{
    const card=document.createElement('article'),head=document.createElement('strong'),value=document.createElement('span'),tip=document.createElement('small');
    head.textContent=title;value.className='local-time';
    card.append(head,value,tip);get('overview').append(card);
    return {card,value,tip};
  });
  function paintStage(elapsedMs){
    if(!stage||contextLost||restoredPending||document.hidden)return;
    try{
      if(stage.render({solution:q,camera,view,showPhotons:get('photons').checked,showElectrons:get('electrons').checked,elapsedMs})===false){fallback();return;}
      const deg=n=>Math.round((n+360)%360)%360;
      get('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Photoelectric stage render failed.',err);fallback();}
  }
  function scheduleScene(){
    previousMotion=-Infinity;
    tickScene();
  }
  const motionOn=()=>get('motion').checked&&q.hasLight&&(get('photons').checked||(q.emitted&&get('electrons').checked));
  function tickScene(){
    if(raf)return;
    raf=requestAnimationFrame(now=>{
      raf=0;
      if(!stage||contextLost||restoredPending||document.hidden)return;
      const moving=motionOn();
      if(!moving||now-previousMotion>=33){
        paintStage(moving?now:undefined);
        previousMotion=now;
      }
      if(moving&&stage)tickScene();
    });
  }
  function presentCondition(){
    if(!stage||contextLost||restoredPending||document.hidden)return;
    // Previously the numerical result could say "blocked" or "no light"
    // while a delayed frame still showed an electron reaching the anode.
    // Commit once for a changed condition; only animation waits for RAF.
    if(raf){cancelAnimationFrame(raf);raf=0;}
    const now=performance.now(),moving=motionOn();
    paintStage(moving?now:undefined);
    previousMotion=now;
    if(moving&&stage)tickScene();
  }
  function stoppingDisplay(solution){
    const text=v(solution.stoppingVoltage);
    if(solution.stoppingRelation==='equal'||text!==solution.paramsExact.reverseVoltage)return text;
    // A rounded threshold identical to the displayed exact setting looks
    // equal beside “above” or “below”. Preserve all other readouts.
    let label=text;
    for(let digits=4;digits<=6;digits++){
      const stop=solution.stoppingVoltage.toFixed(digits),bias=solution.params.reverseVoltage.toFixed(digits);
      if(stop!==bias){label=String(Number(stop));break;}
    }
    return label===solution.stoppingVoltageExact?label:'约 '+label;
  }
  function draw(){
    presentCondition();
    const [what,light,energy]=cells;
    what.card.dataset.status=q.status;what.value.textContent=status[q.status];
    const rel=q.stoppingRelation;
    what.tip.textContent=q.status==='emitted-blocked'?(rel==='equal'?'反压恰等于遏止电压。':'反压大于遏止电压。') :
      q.status==='collected'?'反压小于遏止电压；不测 µA。':'';
    light.value.textContent=v(q.photonEnergy)+' eV';
    const vacuumWave='真空波长约 '+Number(q.wavelengthNm.toFixed(1))+' nm';
    const band=S?.lightBand?.(q.wavelengthNm),bandTip=band==='uv'?' · 紫外不可见':band==='ir'?' · 红外不可见':'';
    light.tip.textContent=(q.hasLight?'当前频率的单个光子':'频率设定对应的理论值；当前无光')+bandTip+(bandTip&&q.hasLight?'，路径仅作示意':'')+' · '+vacuumWave;
    energy.value.textContent=q.kMax===null?'无读数':v(q.kMax)+' eV'+(q.stoppingVoltage===null?'':' / '+stoppingDisplay(q)+' V');
    energy.tip.textContent=q.status==='at-threshold'?'只到边界，不当作测得遏止电压。':q.emitted?'理想模型值，不是仪表实测。':'';
    evidence();
  }
  function evidence(){
    const showTheory=get('theory').checked;
    let referenceCurve=null;
    if(showTheory){
      for(let i=savedMaterials.length-1;i>=0;i--){
        if(savedMaterials[i].material!==q.paramsExact.workFunction){ referenceCurve=savedMaterials[i].curve; break; }
      }
    }
    E?.render?.(get('evidence'),{solution:q,curve,referenceCurve,prediction,checked,showTheory,records:notebook?.getRecords?.()||[]});
  }
  function locks(){
    for(const k of keys)get(k).disabled=draft;
    get('flux-up').disabled=draft;
    get('block').disabled=draft;
    get('check').disabled=draft||!prediction;
    get('store').disabled=draft||!notebook;
    get('clear').disabled=!notebook?.getRecords?.().length;
  }
  function clear(){
    get('error').hidden=true;get('error').textContent='';
    fields.forEach(n=>n.removeAttribute('aria-invalid'));
  }
  function fill(){
    for(const k of keys){
      const range=get(k), name=names[k], value=q.paramsExact[name];
      get(k+'-value').value=value;range.value=String(q.params[name]);
      const relation=k==='reverse'?(q.params.reverseVoltage>0?'，接收极电势低于阴极':'，两极之间没有外加偏压'):'';
      range.setAttribute('aria-valuetext',v(q.params[name])+' '+units[k]+relation);
    }
  }
  function change(next,fromDrag=false){
    if(!fromDrag)releaseDial();
    const s=C.solve(next);
    if(!s.ok){
      const key=keys.find(k=>names[k]===s.field), el=key?get(key+'-value'):null;
      el?.setAttribute('aria-invalid','true');el?.focus();
      get('error').hidden=false;get('error').textContent=s.message;return false;
    }
    const remake=q.paramsExact.workFunction!==s.paramsExact.workFunction;
    q=s;if(remake||!curve)curve=C.curve(q.paramsExact);
    draft=false;checked=false;clear();fill();locks();draw();
    get('param-status').textContent=fromDrag?'':'条件已应用。';get('evidence-status').textContent='';
    return true;
  }
  for(const k of keys){
    get(k+'-value').addEventListener('input',()=>{
      releaseDial();draft=true;clear();locks();get('param-status').textContent='还有没应用的数值，实验台保留上一组。';
    });
    get(k).addEventListener('input',e=>{if(!draft){releaseDial();change({...q.paramsExact,[names[k]]:e.target.value},true);}});
  }
  get('form').addEventListener('submit',e=>{
    e.preventDefault();change(Object.fromEntries(keys.map(k=>[names[k],get(k+'-value').value])));
  });
  get('reset').addEventListener('click',()=>change(C.defaults));
  get('low').addEventListener('click',()=>change({...C.defaults,frequency:500,flux:100}));
  get('high').addEventListener('click',()=>change({...C.defaults,frequency:700,flux:20}));
  get('flux-up').addEventListener('click',()=>change({...q.paramsExact,flux:80}));
  get('block').addEventListener('click',()=>change({...q.paramsExact,reverseVoltage:.8}));

  let freqDrag=null;
  function releaseDial(){
    if(!freqDrag)return;
    const id=freqDrag.id;freqDrag=null;
    try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function dialUsable(){return !!stage&&!contextLost&&!restoredPending&&!document.hidden&&!draft;}
  function applyDial(f){
    const n=String(Math.max(350,Math.min(1100,Math.round(f))));
    if(q.paramsExact.frequency!==n)change({...q.paramsExact,frequency:n},true);
  }
  // Native range/text fields still work when WebGL is unavailable. An
  // unfinished exact-value draft is never replaced by a touch on the lamp.
  canvas.addEventListener('pointerdown',ev=>{
    if(freqDrag){if(ev.pointerId!==freqDrag.id)releaseDial();return;}
    if(!dialUsable()||ev.isPrimary===false||(ev.button??0)!==0||ev.ctrlKey||ev.metaKey||ev.altKey||!Number.isFinite(ev.pointerId))return;
    if(ev.pointerType==='mouse'&&Number.isFinite(ev.buttons)&&ev.buttons!==1)return;
    const hit=stage.frequencyPoint?.(ev.clientX,ev.clientY,true);if(!hit)return;
    if(!canvas.setPointerCapture)return;
    try{canvas.setPointerCapture(ev.pointerId);if(canvas.hasPointerCapture?.(ev.pointerId)===false)return;}catch(_){return;}
    freqDrag={id:ev.pointerId,mouse:ev.pointerType==='mouse',x:ev.clientX,y:ev.clientY,at:hit.angle,rect:hit.rect,planeY:hit.planeY,starting:hit.onScale?Math.max(350,Math.min(1100,350+(hit.angle+3*Math.PI/4)*750/(1.5*Math.PI))):q.params.frequency,delta:0,dragged:false,onScale:hit.onScale};
    canvas.focus?.({preventScroll:true});ev.preventDefault?.();
  });
  function moveDial(ev,finish){
    const t=freqDrag;if(!t||ev.pointerId!==t.id)return;
    // The dial owns only the original primary mouse contact. Adding a
    // mouse button, or releasing left while right remains, retires that
    // lease; an unrelated final release cannot publish a new frequency.
    // Touch/pen keep their existing ownership rules and the last legitimate
    // live dial value is never rolled back.
    const wrongMouse=t.mouse&&(finish
      ? (ev.button??0)!==0||(Number.isFinite(ev.buttons)&&ev.buttons!==0)
      : (Number.isFinite(ev.button)&&ev.button!==-1&&ev.button!==0)||(Number.isFinite(ev.buttons)&&ev.buttons!==1));
    if(!dialUsable()||wrongMouse||ev.isPrimary===false||(!finish&&ev.buttons===0)||canvas.hasPointerCapture?.(t.id)===false){releaseDial();return;}
    const h=stage.frequencyPoint?.(ev.clientX,ev.clientY,false,t.planeY);
    if(!h||!h.rect.every((n,i)=>n===t.rect[i])){releaseDial();return;}
    const delta=Math.atan2(Math.sin(h.angle-t.at),Math.cos(h.angle-t.at));
    t.delta+=delta;t.at=h.angle;
    t.dragged=t.dragged||Math.hypot(ev.clientX-t.x,ev.clientY-t.y)>3;
    if(t.onScale&&!t.dragged&&finish){
      applyDial(t.starting);
    }else if(t.dragged){
      const requested=t.starting+t.delta*750/(1.5*Math.PI);applyDial(requested);
      if(requested<350||requested>1100){t.starting=q.params.frequency;t.delta=0;}
    }
    ev.preventDefault?.();if(finish)releaseDial();
  }
  canvas.addEventListener('pointermove',ev=>moveDial(ev,false));
  canvas.addEventListener('pointerup',ev=>moveDial(ev,true));
  for(const key of ['pointercancel','lostpointercapture'])canvas.addEventListener(key,ev=>{if(ev.pointerId===freqDrag?.id)releaseDial();});
  window.addEventListener('blur',releaseDial);
  canvas.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&freqDrag&&!ev.defaultPrevented&&!ev.isComposing&&ev.keyCode!==229&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&!ev.shiftKey){releaseDial();ev.preventDefault();}
  });
  const orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,enabled:()=>Boolean(stage)&&!contextLost&&!restoredPending&&!freqDrag&&view==='orbit',
    onCamera(n){camera=n;scheduleScene();}});
  for(const name of views)get(name).addEventListener('click',()=>{
    releaseDial();orbit?.cancel();view=name;for(const other of views)get(other).setAttribute('aria-pressed',String(name===other));
    turnButtons.forEach(n=>{n.disabled=view!=='orbit';});scheduleScene();
  });
  get('yaw').addEventListener('click',()=>orbit?.turn(30,0));get('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  get('view-reset').addEventListener('click',()=>{releaseDial();orbit?.cancel();camera={...starter};scheduleScene();});
  for(const id of ['photons','electrons','motion'])get(id).addEventListener('change',scheduleScene);
  canvas.addEventListener('webglcontextlost',ev=>{
    if(!stage)return;
    // This is WebGL's restoration opt-in. Do not dispose the renderer
    // or its actual scene while it has a recoverable context loss.
    releaseDial();ev.preventDefault?.();contextLost=true;restoredPending=false;
    orbit?.cancel();unavailable('3D 画面暂时中断。调节旋钮和对照图仍然可用。');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!stage||!contextLost)return;
    contextLost=false;restoredPending=true;resumeRestoredStage();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){releaseDial();return;}
    if(restoredPending)resumeRestoredStage();else presentCondition();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(scheduleScene).observe(viewport);
  else window.addEventListener('resize',scheduleScene);

  for(const el of document.querySelectorAll('[name=pe-prediction]'))el.addEventListener('change',()=>{
    prediction=el.value;checked=false;locks();evidence();get('evidence-status').textContent='';
  });
  get('theory').addEventListener('change',evidence);
  get('check').addEventListener('click',()=>{
    checked=true;evidence();get('evidence-status').textContent='已核对，可看下方的阈值解释。';
  });
  get('store').addEventListener('click',()=>{
    if(!notebook||draft)return;
    const result=notebook.record(q);
    if(result?.ok) savedMaterials.push({material:q.paramsExact.workFunction,curve});
    get('evidence-status').textContent=result?.ok?'已保存这组真实条件和读数。':'没有新增记录，可能已存过或已满。';
    locks();evidence();
  });
  get('clear').addEventListener('click',()=>{notebook?.clear?.();savedMaterials.length=0;locks();evidence();get('evidence-status').textContent='已清空记录。';});
  get('full').addEventListener('click',async()=>{
    try{focusFrom=get('full');await lab.requestFullscreen();}
    catch(_){get('full-status').textContent='当前窗口未能全屏，仍可直接投屏使用。';}
  });
  get('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===lab;get('exit').hidden=!active;
    if(active)(stage?canvas:get('exit')).focus();else{focusFrom?.focus();focusFrom=null;}scheduleScene();
  });
  fill();locks();draw();
})();
