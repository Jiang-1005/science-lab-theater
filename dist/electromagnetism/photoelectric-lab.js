(() => {
  'use strict';
  const C=globalThis.PhotoelectricCore, S=globalThis.PhotoelectricStage, E=globalThis.PhotoelectricEvidence;
  const Orbit=globalThis.ReactionRateOrbit;
  const get=id=>document.getElementById('pe-'+id);
  const lab=get('lab'), canvas=get('canvas'), viewport=get('viewport');
  const names={f:'frequency',work:'workFunction',flux:'flux',reverse:'reverseVoltage'};
  const units={f:'THz',work:'eV',flux:'%',reverse:'V'};
  const keys=Object.keys(names), fields=keys.map(x=>get(x+'-value'));
  const views=['orbit','front','top','dial'], turnButtons=['pitch','yaw','view-reset'].map(get);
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
  let draft=false, checked=false, prediction=null, contextLost=false, restoredPending=false,pageActive=true,previousDialView='orbit';
  // Preserve the exact underlying view, including its orbit, zoom and crop.
  let terminalPlate=null,tapDown=null,firstTap=null,touchDouble=null;
  function forgetTaps(){tapDown=null;firstTap=null;}
  const notebook=E?.create?.(), savedMaterials=[];
  // Only an explicit use of the existing 80% comparison creates this
  // temporary exact, same-condition return point. It is not a record.
  let fluxReturn=null,fluxPress=null,fluxKey=null;

  function unavailable(text){
    retireFluxPress();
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
    turnButtons.forEach(node=>{node.disabled=view!=='orbit'||!!terminalPlate;});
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
      if(stage.render({solution:q,camera,view,terminalPlate,showPhotons:get('photons').checked,showElectrons:get('electrons').checked,elapsedMs})===false){fallback();return;}
      // A missing intermediate submission retires the physical model
      // selector's short contact; a later healthy frame cannot redeem it.
      if(biasTap&&!liveBiasHit(biasTap,biasTap.x,biasTap.y))biasTap=null;
      const deg=n=>Math.round((n+360)%360)%360;
      get('angle').textContent=view==='orbit'&&!terminalPlate?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Photoelectric stage render failed.',err);fallback();}
  }
  function scheduleScene(){
    stage?.retireDial?.();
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
  function matchingFluxReturn(){
    return fluxReturn&&q.paramsExact.flux==='80'&&['frequency','workFunction','reverseVoltage'].every(
      k=>q.paramsExact[k]===fluxReturn[k])?fluxReturn:null;
  }
  function fluxRole(){
    if(draft||!pageActive||document.hidden)return null;
    if(matchingFluxReturn())return 'return';
    return 'up';
  }
  function syncFluxControl(){
    const button=get('flux-up'),saved=matchingFluxReturn(),role=fluxRole();
    const text=saved?'还原通量':'只把通量调到 80%';
    if(button.textContent!==text)button.textContent=text;
    if(button.disabled!==!role)button.disabled=!role;
    if(saved){
      const label='还原精确原通量 '+saved.flux+'%，频率、材料和反压不变';
      if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
      if(button.getAttribute('title')!==label)button.setAttribute('title',label);
    }else{
      if(button.hasAttribute('aria-label'))button.removeAttribute('aria-label');
      if(button.hasAttribute('title'))button.removeAttribute('title');
    }
  }
  function locks(){
    for(const k of keys)get(k).disabled=draft;
    syncFluxControl();
    get('block').disabled=draft;
    get('low').disabled=draft;get('high').disabled=draft;
    get('threshold').disabled=draft||!q.hasLight||q.relation==='equal';
    const stop=get('stop-exact');
    stop.disabled=draft||!q.emitted||!q.stoppingInRange||q.stoppingRelation==='equal';
    stop.title=!q.emitted?'先使阴极有电子逸出':!q.stoppingInRange?'所需反压超过 3 V':q.stoppingRelation==='equal'?'已在遏止边界':'仅改变反压，使用未舍入的遏止电压';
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
      const field=get(k+'-value');
      field.value=value;range.value=String(q.params[name]);
      // Keep the fraction in the real input so Apply (including an edit to
      // a different field) can never feed a rounded boundary to the solver.
      if(k==='f'||k==='reverse'){
        const preview=field.nextElementSibling;
        const long=value.includes('/')||value.length>8;
        const approx=Number(q.params[name].toPrecision(5));
        preview.textContent=long?(String(approx)===value?value:'≈'+approx):'';
        field.classList.toggle('with-preview',long);
      }
      get(k+'-value').title=value.includes('/')?'精确值 '+value+'，约 '+v(q.params[name])+' '+units[k]:'';
      const relation=k==='reverse'?(q.params.reverseVoltage>0?'，接收极电势低于阴极':'，两极之间没有外加偏压'):'';
      range.setAttribute('aria-valuetext',v(q.params[name])+' '+units[k]+relation);
    }
  }
  function change(next,fromDrag=false,keepFluxReturn=false){
    if(!keepFluxReturn)fluxReturn=null;
    if(!fromDrag)releaseDial();
    const s=C.solve(next);
    if(!s.ok){
      const key=keys.find(k=>names[k]===s.field), el=key?get(key+'-value'):null;
      el?.setAttribute('aria-invalid','true');el?.focus();
      get('error').hidden=false;get('error').textContent=s.message;syncFluxControl();return false;
    }
    const remake=q.paramsExact.workFunction!==s.paramsExact.workFunction;
    q=s;if(remake||!curve)curve=C.curve(q.paramsExact);
    draft=false;checked=false;clear();fill();locks();draw();
    get('param-status').textContent=fromDrag?'':'条件已应用。';get('evidence-status').textContent='';
    return true;
  }
  for(const k of keys){
    get(k+'-value').addEventListener('input',()=>{
      get(k+'-value').classList.remove('with-preview');
      fluxReturn=null;releaseDial();draft=true;clear();locks();get('param-status').textContent='还有没应用的数值，实验台保留上一组。';
    });
    get(k).addEventListener('input',e=>{if(!draft){releaseDial();change({...q.paramsExact,[names[k]]:e.target.value},true);}});
  }
  get('form').addEventListener('submit',e=>{
    e.preventDefault();change(Object.fromEntries(keys.map(k=>[names[k],get(k+'-value').value])));
  });
  get('reset').addEventListener('click',()=>change(C.defaults));
  // The two classroom examples describe the chosen material, not a
  // silent return to the original work function or zero reverse bias.
  function spectralExample(id){
    const below=id==='low',relation=below?'below':'above',base={...q.paramsExact,flux:below?100:20};
    const [min,max]=C.limits.frequency,near=below?Math.max(min,Math.floor(q.thresholdFrequency)-50):Math.min(max,Math.ceil(q.thresholdFrequency)+50);
    for(const frequency of [below?500:700,near,below?min:max]){
      const next={...base,frequency},probe=C.solve(next);
      if(!probe.ok||!probe.hasLight||probe.relation!==relation)continue;
      if(change(next))get('param-status').textContent=below?'保留材料与反压；光频低于当前阈值。':
        probe.collected?'保留材料与反压；已逸出并到达阳极。':'保留材料与反压；已逸出但被遏止。';
      return;
    }
    get('param-status').textContent='当前材料未找到合法的阈值对照，保留原条件。';
  }
  const spectralPanel=get('low').closest('details');
  let spectralEpoch=0;
  const spectralFree=()=>!!spectralPanel?.open&&!draft&&pageActive&&!document.hidden&&!restoredPending&&
    !freqDrag&&!biasTap&&!orbit?.hasActiveContacts?.();
  const spectralLease=()=>spectralFree()?{owner:q,epoch:spectralEpoch}:null;
  const ownsSpectral=lease=>!!lease&&spectralFree()&&lease.owner===q&&lease.epoch===spectralEpoch;
  const spectralPlain=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
  spectralPanel?.addEventListener('toggle',()=>{spectralEpoch++;});
  for(const type of ['blur','pagehide'])window.addEventListener(type,()=>{spectralEpoch++;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)spectralEpoch++;});
  for(const id of ['low','high']){
    const button=get(id);let press=null,key=null;
    const retire=()=>{if(press)press.valid=false;if(key)key.valid=false;};
    button.addEventListener('pointerdown',e=>{
      const lease=spectralLease();
      press={lease,id:e.pointerId,kind:e.pointerType,at:e.timeStamp,ended:false,valid:!!lease&&
        e.isPrimary===true&&e.button===0&&e.buttons===1&&Number.isFinite(e.pointerId)&&
        Number.isFinite(e.timeStamp)&&['mouse','pen','touch'].includes(e.pointerType)&&spectralPlain(e)};
    });
    button.addEventListener('pointerup',e=>{
      if(!press)return;
      press.ended=press.id===e.pointerId&&press.kind===e.pointerType&&e.isPrimary===true&&
        e.button===0&&e.buttons===0&&e.timeStamp>=press.at&&spectralPlain(e)&&
        button.contains(document.elementFromPoint?.(e.clientX,e.clientY));
    });
    for(const type of ['pointercancel','blur'])button.addEventListener(type,retire);
    for(const type of ['pointerleave','lostpointercapture'])button.addEventListener(type,()=>{if(!press?.ended)retire();});
    document.addEventListener('pointerdown',e=>{if(press&&e.pointerId!==press.id)retire();},true);
    button.addEventListener('keydown',e=>{
      if(e.key!=='Enter'&&e.key!==' ')return;
      const lease=spectralLease();key={lease,valid:!!lease&&!e.repeat&&spectralPlain(e)};
      if(!key.valid)e.preventDefault();
    });
    button.addEventListener('keyup',e=>{
      if(e.key!=='Enter'&&e.key!==' ')return;
      const old=key;
      if(e.key===' '&&(!old?.valid||!ownsSpectral(old.lease)))e.preventDefault();
      setTimeout(()=>{if(key===old)key=null;},0);
    });
    button.addEventListener('click',e=>{
      const physical=(e.detail??0)>0||!!e.pointerType;
      if(physical){
        const old=press;press=null;
        if(!old?.valid||!old.ended||!ownsSpectral(old.lease))return;
      }else{
        if(press)press.valid=false;
        const old=key;key=null;
        if(old&&(!old.valid||!ownsSpectral(old.lease)))return;
      }
      if(!spectralPlain(e)||(e.detail??0)>1||!spectralFree())return;
      spectralExample(id);
    });
  }
  // One deliberate comparison click raises the actual flux to 80%;
  // the next explicit return restores the exact previous flux alone.
  // A held old role, double click or repeated key cannot perform both.
  const fluxButton=get('flux-up');
  function retireFluxPress(){if(fluxPress)fluxPress.valid=false;if(fluxKey)fluxKey.valid=false;}
  const fluxToken=()=>({role:fluxRole(),owner:q,saved:fluxReturn,free:!freqDrag&&!biasTap});
  const sameFlux=(a,b)=>a.role===b.role&&a.owner===b.owner&&a.saved===b.saved&&(b.role!=='return'||a.free&&b.free);
  fluxButton.addEventListener('pointerdown',p=>{
    fluxKey=null;
    fluxPress={...fluxToken(),id:p.pointerId,kind:p.pointerType,stamp:p.timeStamp,ended:false,
      valid:p.isPrimary===true&&p.button===0&&p.buttons===1&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!fluxButton.disabled};
  });
  fluxButton.addEventListener('pointerup',p=>{
    if(!fluxPress)return;
    const a=fluxPress;
    a.ended=a.id===p.pointerId&&a.kind===p.pointerType&&p.button===0&&p.buttons===0&&p.isPrimary===true&&
      !p.ctrlKey&&!p.metaKey&&!p.altKey&&p.timeStamp>=a.stamp&&fluxButton.contains(document.elementFromPoint?.(p.clientX,p.clientY));
  });
  fluxButton.addEventListener('pointercancel',retireFluxPress);
  fluxButton.addEventListener('blur',retireFluxPress);
  for(const k of ['pointerleave','lostpointercapture'])fluxButton.addEventListener(k,()=>{if(!fluxPress?.ended)retireFluxPress();});
  document.addEventListener('pointerdown',p=>{if(fluxPress&&p.pointerId!==fluxPress.id)retireFluxPress();},true);
  fluxButton.addEventListener('keydown',p=>{
    if(p.key!=='Enter'&&p.key!==' ')return;
    fluxPress=null;fluxKey={...fluxToken(),valid:!p.repeat&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!fluxButton.disabled};
    if(!fluxKey.valid)p.preventDefault();
  });
  fluxButton.addEventListener('keyup',p=>{
    if(p.key==='Enter'||p.key===' '){const a=fluxKey;setTimeout(()=>{if(fluxKey===a)fluxKey=null;},0);}
  });
  fluxButton.addEventListener('click',event=>{
    const token=fluxToken(),press=fluxPress,key=fluxKey,physical=(event.detail??0)>0||!!event.pointerType;
    fluxPress=fluxKey=null;
    if(!token.role||event.ctrlKey||event.metaKey||event.altKey||
       (event.detail??0)>1||physical&&press&&(!press.valid||!press.ended||!sameFlux(press,token))||
       physical&&token.role==='return'&&!press||!physical&&key&&(!key.valid||!sameFlux(key,token))||
       !physical&&press&&(!press.valid||!press.ended||!sameFlux(press,token)))return;
    if(token.role==='return'){
      const saved=matchingFluxReturn();
      if(!saved||freqDrag||biasTap)return;
      fluxReturn=null;
      if(change({...q.paramsExact,flux:saved.flux},false,true))
        get('param-status').textContent='已还原精确原通量；频率、材料和反压不变。';
      else{fluxReturn=saved;syncFluxControl();}
      return;
    }
    if(q.paramsExact.flux==='80'){change({...q.paramsExact,flux:80});return;}
    fluxReturn=Object.freeze({...q.paramsExact});
    if(change({...q.paramsExact,flux:80},false,true))
      get('param-status').textContent='只改变通量到80%；可按「还原通量」恢复原精确值。';
    else{fluxReturn=null;syncFluxControl();}
  });
  get('block').addEventListener('click',()=>change({...q.paramsExact,reverseVoltage:.8}));

  // The slider has discrete stops. A rounded decimal on either side of
  // the threshold must never be interpreted as an exact equality.
  function boundary(key,exact){
    if(draft||!exact)return;
    const next={...q.paramsExact,[key]:exact},probe=C.solve(next);
    const equal=key==='frequency'?probe.relation==='equal':probe.stoppingRelation==='equal';
    if(!probe.ok||!equal){
      get('param-status').textContent='临界分数超出输入精度，保留原条件。';return;
    }
    if(change(next))get('param-status').textContent=key==='frequency'?
      '频率恰好达到阈值，最大初动能为零。点输入框可查精确值。':'反压恰好遏止。点输入框可查精确值，滑杆只显示相邻档位。';
  }
  get('threshold').addEventListener('click',()=>boundary('frequency',q.thresholdFrequencyExact));
  get('stop-exact').addEventListener('click',()=>boundary('reverseVoltage',q.stoppingVoltageExact));

  let freqDrag=null,biasTap=null,biasClick=null;
  function releaseDial(){
    biasTap=null;biasClick=null;
    if(!freqDrag)return;
    const id=freqDrag.id;freqDrag=null;
    try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function dialUsable(){return !!stage&&pageActive&&!contextLost&&!restoredPending&&!document.hidden&&document.hasFocus?.()!==false&&!draft;}
  function applyDial(f){
    const n=String(Math.max(350,Math.min(1100,Math.round(f))));
    if(q.paramsExact.frequency!==n)change({...q.paramsExact,frequency:n},true);
  }
  // The new virtual bias selector is a real scale-face short click only.
  // Its existing original precision input is not replaced, no captured
  // drag ever writes it, and an ordinary orbit may still use movement.
  const biasEvents=new WeakSet(),plainBias=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
  function liveBiasHit(t,x,y){
    if(!t||!dialUsable()||freqDrag||t.owner!==q||t.stage!==stage||
       t.camera!==camera||t.view!==view||t.near!==terminalPlate)return null;
    const h=stage.biasPoint?.(x,y,view,terminalPlate);
    return h&&h.value===t.value&&h.rect.every((n,i)=>n===t.rect[i])?h:null;
  }
  function biasSamples(e,t,end){
    if(e.pointerId!==t.id||e.pointerType!==t.kind||e.isPrimary!==true||!plainBias(e)||
       ![e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)||e.timeStamp<t.last||e.timeStamp-t.t>750||
       e.buttons!==(end?0:1)||(end?e.button!==0:![-1,0].includes(e.button)))return false;
    let batch;
    try{batch=e.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!Array.isArray(batch))return false;
    let last=t.last;
    for(let i=0;i<batch.length;i++){
      const v=batch[i],release=end&&i===batch.length-1&&v?.timeStamp===e.timeStamp&&v.clientX===e.clientX&&v.clientY===e.clientY&&v.button===0&&v.buttons===0;
      if(!v||v.pointerId!==t.id||v.pointerType!==t.kind||v.isPrimary!==true||!plainBias(v)||
        ![v.clientX,v.clientY,v.timeStamp].every(Number.isFinite)||v.timeStamp<last||v.timeStamp>e.timeStamp||
        (!release&&(![-1,0].includes(v.button)||v.buttons!==1))||Math.hypot(v.clientX-t.x,v.clientY-t.y)>t.slop)return false;
      last=v.timeStamp;
    }
    return Math.hypot(e.clientX-t.x,e.clientY-t.y)<=t.slop;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(biasTap){biasEvents.add(e);biasTap=null;return;}
    if(freqDrag||orbit?.hasActiveContacts?.()||!dialUsable()||e.defaultPrevented||e.isPrimary!==true||e.button!==0||e.buttons!==1||
       !['mouse','pen','touch'].includes(e.pointerType)||!plainBias(e)||![e.pointerId,e.clientX,e.clientY,e.timeStamp].every(Number.isFinite))return;
    const hit=stage.biasPoint?.(e.clientX,e.clientY,view,terminalPlate);
    if(!hit)return;
    biasEvents.add(e);forgetTaps();
    biasTap={id:e.pointerId,kind:e.pointerType,t:e.timeStamp,last:e.timeStamp,x:e.clientX,y:e.clientY,
      owner:q,stage,camera,view,near:terminalPlate,value:hit.value,rect:hit.rect,slop:e.pointerType==='touch'?5:3};
  });
  canvas.addEventListener('pointermove',e=>{
    const t=biasTap;
    if(!t||e.pointerId!==t.id)return;
    if(!biasSamples(e,t,false)||!liveBiasHit(t,e.clientX,e.clientY)){biasTap=null;return;}
    t.last=e.timeStamp;
  });
  canvas.addEventListener('pointerup',e=>{
    const t=biasTap;if(!t||e.pointerId!==t.id)return;biasTap=null;
    const hit=biasSamples(e,t,true)&&liveBiasHit(t,e.clientX,e.clientY);
    if(!hit)return;
    biasEvents.add(e);forgetTaps();e.preventDefault?.();
    const n=String(hit.value);
    if(q.paramsExact.reverseVoltage!==n)change({...q.paramsExact,reverseVoltage:n});
    biasClick={t:e.timeStamp,x:e.clientX,y:e.clientY};
  });
  window.addEventListener('pointerdown',e=>{if(biasTap&&e.pointerId!==biasTap.id)biasTap=null;});
  window.addEventListener('pointerup',e=>{if(e.pointerId===biasTap?.id)biasTap=null;});
  for(const key of ['pointercancel','lostpointercapture'])canvas.addEventListener(key,e=>{if(e.pointerId===biasTap?.id)biasTap=null;});
  canvas.addEventListener('blur',()=>{biasTap=null;biasClick=null;});
  // Native range/text fields still work when WebGL is unavailable. An
  // unfinished exact-value draft is never replaced by a touch on the lamp.
  canvas.addEventListener('pointerdown',ev=>{
    if(biasTap||biasEvents.has(ev))return;
    if(freqDrag){if(ev.pointerId!==freqDrag.id)releaseDial();return;}
    if(terminalPlate||!dialUsable()||ev.isPrimary===false||(ev.button??0)!==0||ev.ctrlKey||ev.metaKey||ev.altKey||!Number.isFinite(ev.pointerId))return;
    if(ev.pointerType==='mouse'&&Number.isFinite(ev.buttons)&&ev.buttons!==1)return;
    const hit=stage.frequencyPoint?.(ev.clientX,ev.clientY,true,undefined,view);if(!hit)return;
    if(!canvas.setPointerCapture)return;
    try{canvas.setPointerCapture(ev.pointerId);if(canvas.hasPointerCapture?.(ev.pointerId)===false)return;}catch(_){return;}
    freqDrag={id:ev.pointerId,kind:ev.pointerType,sampleAt:Number.isFinite(ev.timeStamp)?ev.timeStamp:null,mouse:ev.pointerType==='mouse',x:ev.clientX,y:ev.clientY,at:hit.angle,rect:hit.rect,planeY:hit.planeY,starting:hit.onScale?Math.max(350,Math.min(1100,350+(hit.angle+3*Math.PI/4)*750/(1.5*Math.PI))):q.params.frequency,delta:0,dragged:false,onScale:hit.onScale};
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
    const wrongOwner=(t.kind&&t.kind!==ev.pointerType)||
      (t.sampleAt!==null&&(!Number.isFinite(ev.timeStamp)||ev.timeStamp<t.sampleAt));
    if(!dialUsable()||wrongMouse||wrongOwner||ev.isPrimary===false||(!finish&&ev.buttons===0)||canvas.hasPointerCapture?.(t.id)===false){releaseDial();return;}
    // A coarse delivery can contain the same hand's real turn past a stop
    // and its return. Qualify the whole ordered path before allowing it to
    // alter the live setting; a foreign or stale sample is not a grip.
    let history;try{history=ev.getCoalescedEvents?.()??[];}catch(_){releaseDial();return;}
    if(!Array.isArray(history)){releaseDial();return;}
    let stamp=t.sampleAt??-Infinity;
    if(history.length&&(!Number.isFinite(ev.timeStamp)||ev.isPrimary!==true||ev.pointerType!==t.kind||ev.ctrlKey||ev.metaKey||ev.altKey)){
      releaseDial();return;
    }
    for(let i=0;i<history.length;i++){
      const s=history[i],lastRelease=finish&&i===history.length-1&&s?.timeStamp===ev.timeStamp&&
        s.clientX===ev.clientX&&s.clientY===ev.clientY&&s.button===0&&s.buttons===0;
      if(!s||s.pointerId!==t.id||s.pointerType!==t.kind||s.isPrimary!==true||s.ctrlKey||s.metaKey||s.altKey||
         ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>ev.timeStamp||
         (!lastRelease&&(![-1,0].includes(s.button)||s.buttons!==1))){releaseDial();return;}
      stamp=s.timeStamp;
    }
    // Apply the existing mechanical stop at each real angular segment.
    // Only the final qualified value is drawn; these samples are not
    // separate simulated measurements or presented intermediate frames.
    let {at,delta,starting,dragged}=t,requested=null;
    for(const p of [...history,ev]){
      const h=stage.frequencyPoint?.(p.clientX,p.clientY,false,t.planeY,view);
      if(!h||!h.rect.every((n,i)=>n===t.rect[i])){releaseDial();return;}
      delta+=Math.atan2(Math.sin(h.angle-at),Math.cos(h.angle-at));at=h.angle;
      dragged=dragged||Math.hypot(p.clientX-t.x,p.clientY-t.y)>3;
      if(dragged){
        requested=starting+delta*750/(1.5*Math.PI);
        if(requested<350||requested>1100){starting=requested<350?350:1100;delta=0;}
      }
    }
    if(t.onScale&&!dragged&&finish)requested=starting;
    Object.assign(t,{at,delta,starting,dragged});
    if(Number.isFinite(ev.timeStamp))t.sampleAt=ev.timeStamp;
    if(requested!==null)applyDial(requested);
    ev.preventDefault?.();if(finish)releaseDial();
  }
  canvas.addEventListener('pointermove',ev=>moveDial(ev,false));
  canvas.addEventListener('pointerup',ev=>moveDial(ev,true));
  for(const key of ['pointercancel','lostpointercapture'])canvas.addEventListener(key,ev=>{if(ev.pointerId===freqDrag?.id)releaseDial();});
  window.addEventListener('blur',()=>{retireFluxPress();forgetTaps();releaseDial();stage?.retireDial?.();});
  window.addEventListener('focus',scheduleScene);
  window.addEventListener('pagehide',()=>{pageActive=false;fluxReturn=null;retireFluxPress();syncFluxControl();forgetTaps();releaseDial();stage?.retireDial?.();});
  window.addEventListener('pageshow',()=>{pageActive=true;releaseDial();stage?.retireDial?.();syncFluxControl();presentCondition();});
  canvas.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&(freqDrag||biasTap)&&!ev.defaultPrevented&&!ev.isComposing&&ev.keyCode!==229&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&!ev.shiftKey){releaseDial();ev.preventDefault();}
  });
  const orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,enabled:()=>Boolean(stage)&&!contextLost&&!restoredPending&&!freqDrag&&!terminalPlate&&view==='orbit',
    onCamera(n){camera=n;scheduleScene();}});
  for(const name of views)get(name).addEventListener('click',()=>{
    releaseDial();orbit?.cancel();
    forgetTaps();terminalPlate=null;
    if(name==='dial'){
      if(view==='dial')view=previousDialView;
      else{previousDialView=view;view='dial';}
    }else view=name;
    get('dial').textContent=view==='dial'?'返回原机位':'读频率盘';
    for(const other of views)get(other).setAttribute('aria-pressed',String(view===other));
    turnButtons.forEach(n=>{n.disabled=view!=='orbit';});scheduleScene();
  });
  get('yaw').addEventListener('click',()=>orbit?.turn(30,0));get('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  get('view-reset').addEventListener('click',()=>{forgetTaps();terminalPlate=null;releaseDial();orbit?.cancel();camera={...starter};scheduleScene();});
  function inspect(key){
    orbit?.cancel();releaseDial();forgetTaps();terminalPlate=key;
    turnButtons.forEach(n=>{n.disabled=!!key||view!=='orbit';});
    if(key&&document.activeElement!==canvas)canvas.focus?.({preventScroll:true});
    presentCondition();
  }
  const unmodified=e=>!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey;
  const stamp=e=>Number.isFinite(e.timeStamp)?e.timeStamp:performance.now();
  function target(e){
    if(!stage||!pageActive||contextLost||restoredPending||document.hidden||canvas.hidden||
       document.hasFocus?.()===false||freqDrag||biasTap||biasEvents.has(e)||!unmodified(e)||draft)return null;
    if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||stage.biasPoint?.(e.clientX,e.clientY,view,terminalPlate))return null;
    if(terminalPlate){
      const r=canvas.getBoundingClientRect();return r.width>1&&r.height>1&&e.clientX>=r.left&&e.clientX<=r.left+r.width&&e.clientY>=r.top&&e.clientY<=r.top+r.height?'return':null;
    }
    if(view==='dial')return null;
    return stage.terminalAt?.(e.clientX,e.clientY,view,null)??null;
  }
  function toggleTarget(k){if(k==='return')inspect(null);else inspect(k);}
  canvas.addEventListener('dblclick',e=>{
    if(e.button!==0||e.isPrimary===false||!unmodified(e)||orbit?.hasActiveContacts?.())return;
    const suppressed=touchDouble,t=stamp(e);
    if(biasClick&&t>=biasClick.t&&t-biasClick.t<=650&&Math.hypot(e.clientX-biasClick.x,e.clientY-biasClick.y)<=16){
      biasClick=null;return;
    }
    if(suppressed&&t>=suppressed.t&&t-suppressed.t<=650&&Math.hypot(e.clientX-suppressed.x,e.clientY-suppressed.y)<=16){touchDouble=null;return;}
    const k=target(e);if(!k)return;
    e.preventDefault?.();toggleTarget(k);
  });
  // Touch devices do not all synthesize dblclick. Observe two real stationary
  // single-finger taps without taking the existing orbit or dial's capture.
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'){touchDouble=null;forgetTaps();return;}
    if(e.isPrimary===false||e.button!==0||tapDown){forgetTaps();return;}
    const k=target(e);if(!k){forgetTaps();return;}
    const r=canvas.getBoundingClientRect();tapDown={id:e.pointerId,k,x:e.clientX,y:e.clientY,t:stamp(e),
      rect:[r.left,r.top,r.width,r.height],q,camera,view,terminalPlate};
  });
  canvas.addEventListener('pointermove',e=>{if(tapDown?.id===e.pointerId&&Math.hypot(e.clientX-tapDown.x,e.clientY-tapDown.y)>5)forgetTaps();});
  canvas.addEventListener('pointercancel',forgetTaps);
  canvas.addEventListener('lostpointercapture',e=>{
    if(tapDown?.id===e.pointerId&&!canvas.hasPointerCapture?.(e.pointerId))forgetTaps();
  });
  canvas.addEventListener('pointerup',e=>{
    const a=tapDown;if(!a||a.id!==e.pointerId)return;tapDown=null;
    const t=stamp(e),r=canvas.getBoundingClientRect(),box=[r.left,r.top,r.width,r.height],k=target(e);
    if(e.isPrimary===false||e.button!==0||e.pointerType!=='touch'||!k||k!==a.k||q!==a.q||view!==a.view||camera!==a.camera||
       terminalPlate!==a.terminalPlate||!box.every((n,i)=>n===a.rect[i])||t<a.t||t-a.t>450||Math.hypot(e.clientX-a.x,e.clientY-a.y)>5){firstTap=null;return;}
    const p=firstTap;firstTap={...a,t,x:e.clientX,y:e.clientY};
    if(!p||p.k!==k||p.q!==q||p.camera!==camera||p.view!==view||p.terminalPlate!==terminalPlate||
       !box.every((n,i)=>n===p.rect[i])||t<p.t||t-p.t>430||Math.hypot(e.clientX-p.x,e.clientY-p.y)>12)return;
    touchDouble={t,x:e.clientX,y:e.clientY};toggleTarget(k);
  });
  canvas.addEventListener('keydown',e=>{
    if(terminalPlate&&e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229&&unmodified(e)){
      e.preventDefault?.();inspect(null);
    }
  });
  for(const id of ['photons','electrons','motion'])get(id).addEventListener('change',scheduleScene);
  canvas.addEventListener('webglcontextlost',ev=>{
    if(!stage)return;
    // This is WebGL's restoration opt-in. Do not dispose the renderer
    // or its actual scene while it has a recoverable context loss.
    retireFluxPress();forgetTaps();releaseDial();ev.preventDefault?.();contextLost=true;restoredPending=false;
    orbit?.cancel();unavailable('3D 画面暂时中断。调节旋钮和对照图仍然可用。');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!stage||!contextLost)return;
    contextLost=false;restoredPending=true;resumeRestoredStage();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){retireFluxPress();syncFluxControl();forgetTaps();releaseDial();stage?.retireDial?.();return;}
    syncFluxControl();if(restoredPending)resumeRestoredStage();else presentCondition();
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
