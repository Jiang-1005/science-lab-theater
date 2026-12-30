(() => {
  'use strict';
  const {CircleRollCore:C,CircleRollStage:G,CircleRollEvidence:E}=globalThis;
  const ids='wheel-viewport wheel-canvas wheel-diagram wheel-note view-tools diameter diameter-value angle angle-value mode run reset wheel-keep wheel-reference wheel-compare-view wheel-stock travel report ratio view-front view-top view-read-scale zoom-in zoom-out'.split(' ');
  const e=Object.fromEntries(ids.map(k=>[k,document.getElementById(k)]));
  const canvas=e['wheel-canvas'],viewport=e['wheel-viewport'],diag=e['wheel-diagram'],tools=e['view-tools'],note=e['wheel-note'];
  if(!C||!E||!canvas||!viewport||!e.run){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const tau=2*Math.PI,wrap=r=>((r%tau)+tau)%tau,inc=Math.PI/12;
  const front={yaw:-.12,pitch:.22,zoom:1,...G?.FRONT_VIEW};
  let camera={...front},stage=null,retained=null,presented=false,drag=null,view='front',readRule=null,q=C.solve(C.DEFAULTS),active=null,raf=null,reference=null,observed=null,pageAway=false,compareParked=false;
  const canPresent=()=>{
    const surface=stage?canvas:diag,box=surface.getBoundingClientRect();
    return !pageAway&&!document.hidden&&!surface.hidden&&box.width>=30&&box.height>=30;
  };
  let nativePending=false,retryFrame=null,retryBudget=0;
  let stockMode=false,stockPress=null,stockEpoch=0;
  function surfaceVisible(el){
    const b=el.getBoundingClientRect(),css=globalThis.getComputedStyle?.(el),v=css?.visibility??el.style.visibility;
    return !pageAway&&!document.hidden&&!el.hidden&&v!=='hidden'&&v!=='collapse'&&
      css?.display!=='none'&&css?.opacity!=='0'&&Number.isFinite(b.width)&&Number.isFinite(b.height)&&b.width>=30&&b.height>=30;
  }
  const diagramVisible=()=>surfaceVisible(diag);
  const canKeep=()=>!stockMode&&!active&&!drag?.grip&&q.reportCm!==null&&observed===q&&
    (nativePending||!stage?diagramVisible():surfaceVisible(canvas)&&stage.observation?.(q)===true);
  function cancelRetry(){if(retryFrame!==null){cancelAnimationFrame(retryFrame);retryFrame=null;}}
  function clearPending(){nativePending=false;retryBudget=0;cancelRetry();canvas.style.visibility='';}
  const set=(el,x)=>{const s=String(x??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,x)=>{const s=String(x??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  const modelValue=(key,val)=>C.solve({...q.params,[key]:val});
  // Separate the immutable recorded circle from its optional ruler clip.
  // Both renderers use the same display choice; equations and saved data
  // never read it as a different reference or another trial.
  const displayReference=()=>compareParked?null:reference;
  function canToggleComparison(){return !stockMode&&!!reference&&!active&&!drag&&!pageAway&&!document.hidden&&observed===q&&
    (nativePending||!stage?diagramVisible():surfaceVisible(canvas)&&stage.observation?.(q)===true);}
  function compareButton(){
    const button=e['wheel-compare-view'];if(!button)return;
    const hide=!reference,disabled=!canToggleComparison(),pressed=String(!!reference&&compareParked),
      message=compareParked?'恢复蓝夹':'暂收蓝夹',label=compareParked?'恢复同尺对照蓝夹，不改变已保留记录':'暂时收起同尺对照蓝夹，保留原记录';
    if(button.hidden!==hide)button.hidden=hide;if(button.disabled!==disabled)button.disabled=disabled;set(button,message);
    if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
    if(e['wheel-reference'])attr(e['wheel-reference'],'clipVisible',!!displayReference());
  }
  function keepButton(){
    const k=e['wheel-keep'];if(!k)return;
    k.disabled=stockMode||!!drag?.grip||!reference&&!canKeep();
    set(k,reference?'清除对照':'保留一圈');compareButton();syncStock();
  }
  function missedSurface(){
    if(active)active.waiting=true;
    presented=false;observed=null;cancelRetry();keepButton();
  }
  function noteText(){
    if(readRule&&!nativePending)return readRule==='saved'?'近看保留的蓝夹；返回原位后可继续操作车轮。':'近看当前刻度；返回原位后可继续操作车轮。';
    const full=q.reportCm!==null;
    if(full&&drag?.grip)return q.angleDeg===720?'已转两圈，松手看完整刻度；周长只算一圈。':'已到一圈，松手看完整刻度。';
    return q.params.mode==='spin'?(stage&&!nativePending&&q.angleDeg===0?'沿轮缘拨动，轮心不动；不能用路程量周长。':'轮子原地转，没有前进，不能用路程量周长。'):full?(q.angleDeg===720?'尺上距起点为两圈的长度；周长只算一圈。':'记号回到最低点，尺上从零到这里的距离就是一圈周长。'):q.angleDeg===0?(stage&&!nativePending?'抓轮轴沿尺推；到画面边缘停住手，尺会接着走，到整圈松手。':'沿尺滚满一圈，再读周长。'):`尚未到${q.laps>0?'下一':''}整圈，别把当前距起点的距离当周长。`;
  }
  function labels(changed=false){
    const r=E.reading(q);
    for(const id of ['travel','report','ratio'])set(e[id],r[id]);
    if(changed)e.diameter.value=String(q.params.diameterCm),e.mode.value=q.params.mode;
    const angleShown=Math.floor(q.angleDeg);
    e.angle.value=String(angleShown);
    const [degrees,fraction]=q.paramsExact.angleDeg.split('.');
    // Display the animated model, not just the integer slider position.
    // Truncate rather than rounding a partial turn up to the full-turn mark.
    const decimals=fraction?.slice(0,2).replace(/0+$/u,'');
    const shown=!fraction?degrees:decimals?'约 '+degrees+'.'+decimals:'略大于 '+degrees;
    set(e['angle-value'],shown+'°');set(e['diameter-value'],q.params.diameterCm+' cm');
    e.angle.setAttribute('aria-valuetext',fraction?'模型转角'+shown+' 度，滑条刻度 '+angleShown+' 度':shown+' 度');
    e.diameter.setAttribute('aria-valuetext',q.params.diameterCm+' 厘米');
    set(note,noteText());
    attr(note,'reason',q.reason);
    keepButton();
    e.run.disabled=stockMode||!active&&q.angleDeg>=720;
    set(e.run,active?'暂停':q.angleDeg>=720?'已转两圈':q.angleDeg%360===0?'转一圈':'转到整圈');
    for(const [k,x] of Object.entries({angle:q.angleDeg,centerX:q.centerCm.x,markX:q.rimMarkCm.x,markY:q.rimMarkCm.y,laps:q.laps,report:q.reportCm,mode:q.params.mode,running:!!active}))attr(viewport,k,x);
  }
  function flatten(){
    if(!diagramVisible()){missedSurface();return false;}
    const html=E.renderDiagram(q,displayReference());diag.innerHTML=html;
    if(!html.includes('data-circle-roll-evidence="ready"')||!diagramVisible()){
      missedSurface();return false;
    }
    observed=q;keepButton();return true;
  }
  function retryNative(){
    if(!nativePending||!stage||active||pageAway||document.hidden||retryFrame!==null||retryBudget<=0)return;
    retryFrame=requestAnimationFrame(()=>{retryFrame=null;
      if(!nativePending||!stage||active||pageAway||document.hidden)return;
      retryBudget--;draw();
    });
  }
  function pendingDiagram(){
    finish(false,false);presented=false;observed=null;
    if(!nativePending){nativePending=true;retryBudget=8;}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e.angle.focus();
    canvas.style.visibility='hidden';canvas.tabIndex=-1;tools.hidden=true;diag.hidden=false;
    const ok=flatten();attr(viewport,'renderMode',ok?'2d':'pending');
    if(!ok)diag.hidden=true;
    set(note,noteText());retryNative();return ok;
  }
  const orbitLabel='三维车轮与尺：滚动时推轮轴，原地转时拨轮缘。拖空白或方向键换视角，加减号缩放，Home 回正。';
  const canReadRule=()=>{const b=canvas.getBoundingClientRect();return !!stage&&b.width>=270&&b.height>=200;};
  const distinctReference=()=>!!reference&&Math.abs(reference.reportCm-q.travelCm)>.001;
  function syncReadRule(){
    const available=canReadRule(),button=e['view-read-scale'];
    if(!available)readRule=null;
    if(readRule==='saved'&&!reference)readRule='live';
    if(button){
      button.hidden=!available;button.disabled=!available;
      if(button.getAttribute('aria-pressed')!==String(!!readRule))button.setAttribute('aria-pressed',String(!!readRule));
      set(button,readRule==='live'&&distinctReference()?'近看对照':readRule?'返回原位':'近看刻度');
      const title=readRule==='live'&&distinctReference()?'近看同一尺上的保存蓝夹':readRule?'返回原观察机位（Esc）':'近看当前实体厘米尺';
      if(button.title!==title)button.title=title;
    }
    const label=readRule==='saved'?'原实体尺，保存的蓝夹。只观察刻度，不能拖轮；Esc 返回原视角。':readRule==='live'?'原实体尺，当前距离指针。只观察刻度，不能拖轮；Esc 返回原视角。':orbitLabel;
    if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label);
    if(readRule){canvas.dataset.readRule=readRule;canvas.style.cursor='default';}
    else if(canvas.dataset.readRule){delete canvas.dataset.readRule;canvas.style.cursor='';}
    for(const [key,name] of [['view-front','front'],['view-top','top']]){
      const active=String(!readRule&&view===name);
      if(e[key].getAttribute('aria-pressed')!==active)e[key].setAttribute('aria-pressed',active);
    }
    e['zoom-in'].disabled=e['zoom-out'].disabled=!!readRule;
    set(note,noteText());
  }
  function fallback(keep=false){
    retireStock();finish(false,false);const old=stage;stage=null;clearPending();readRule=null;presented=false;observed=null;labels();syncReadRule();
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e.angle.focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diag.hidden=false;
    attr(viewport,'renderMode','2d');return flatten();
  }
  function draw(){
    if(drag?.grip&&!gripOwned(drag))finish(false,false);
    if(!canPresent()){if(stockMode)retireStock();missedSurface();return false;}
    if(!stage)return flatten();
    syncReadRule();
    try{
      const a=stage,pose={...camera,allowCrop:camera.zoom>1,wheelGesture:drag?.grip,stockMode};
      if(readRule)pose.readRule=readRule;
      const ok=a.render(q,pose,displayReference());
      if(stage!==a)return !stage&&observed===q&&diagramVisible();
      if(stockMode){
        if(ok!==true||!a.stockReady(q)){retireStock();const safe=draw();set(note,'备轮画面未准备好，保留原车轮。');return safe;}
        if(stockPress&&a.stockPick(q,stockPress.x,stockPress.y)?.diameterCm!==stockPress.diameter)releaseStock();
        presented=false;observed=null;syncStock();return true;
      }
      if(ok===false)return fallback();
      if(ok!==true)return pendingDiagram();
      if(nativePending&&a.observation?.(q)===true){
        clearPending();canvas.tabIndex=0;tools.hidden=false;diag.hidden=true;attr(viewport,'renderMode','3d');syncReadRule();
      }else if(nativePending)return pendingDiagram();
      presented=surfaceVisible(canvas)&&a.observation?.(q)===true;observed=presented?q:null;keepButton();
      for(const k of ['yaw','pitch','zoom'])attr(canvas,k,camera[k]);
      return presented;
    }catch(_){return fallback();}
  }
  function install(){
    if(!G?.createStage){fallback();return;}
    clearPending();canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||G.createStage(canvas,{onError:()=>fallback()});}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diag.hidden=true;attr(viewport,'renderMode','3d');
    canvas.setAttribute('aria-label',orbitLabel);labels();draw();
  }
  function stop(){active=null;if(raf!==null){cancelAnimationFrame(raf);raf=null;}}
  function mutate(key,x){
    if(stockMode){labels(true);return;}
    finish(false,false);const seek=key==='angleDeg';
    // A different wheel or a different contact model is a new trial, not
    // permission to carry over a previous turn or its measured length.
    const y=seek?modelValue(key,x):C.solve({...q.params,[key]:x,angleDeg:0});
    if(!y.ok||!seek&&y.params[key]===q.params[key]){labels(true);return;}
    stop();q=y;labels(true);draw();
  }
  function tick(stamp){
    raf=null;if(!active)return;
    if(!canPresent()){
      missedSurface();raf=requestAnimationFrame(tick);return;
    }
    // Do not charge time between the last presented position and the
    // first frame after reflow. Neither the wheel nor its scale can be seen.
    const previous=q,clock=active.clock,last=active.last;
    if(active.waiting){active.clock+=stamp-active.last;active.waiting=false;}
    active.last=stamp;
    const p=Math.min(1,Math.max(0,(stamp-active.clock)/active.ms));
    const angle=p===1?active.goal:active.start+(active.goal-active.start)*p;
    const y=modelValue('angleDeg',angle);
    if(y.ok)q=y;
    labels();
    if(!draw()){
      // Neither real scene nor current diagram could present this interval.
      // The first valid frame after recovery stays at the last observed angle.
      q=previous;active.clock=clock;active.last=last;active.waiting=true;labels();
    }else if(p===1){stop();labels();retryNative();}
    if(active)raf=requestAnimationFrame(tick);
  }
  e.run.addEventListener('click',()=>{
    if(stockMode||pageAway)return;
    finish(false);if(active){stop();labels();draw();return;}
    if(q.angleDeg>=720)return;
    // A saved ruler is a stationary comparison, not the new moving wheel.
    // Restore the teacher's existing camera and present it before starting.
    if(readRule==='saved'){
      readRule=null;if(!draw()){labels();return;}
    }
    const start=q.angleDeg,goal=(Math.floor(start/360)+1)*360;
    const now=performance.now();
    active={start,goal,clock:now,last:now,waiting:!canPresent(),ms:Math.max(140,1700*(goal-start)/360)};
    labels();raf=requestAnimationFrame(tick);
  });
  e.reset.addEventListener('click',()=>mutate('angleDeg',0));
  e['wheel-keep']?.addEventListener('click',()=>{
    if(stockMode||drag?.grip||!reference&&!canKeep()){keepButton();return;}
    reference=reference?null:E.reference(q);compareParked=false;
    const out=e['wheel-reference'];
    if(out){
      out.hidden=!reference;
      out.dataset.diameter=reference?String(reference.diameterCm):'';
      out.dataset.report=reference?String(reference.reportCm):'';
      out.dataset.ratio=reference?String(reference.ratio):'';
      out.replaceChildren();
      if(reference){
        for(const label of [
          '对照直径 '+reference.diameterCm+' cm',
          '一圈 '+reference.reportCm.toFixed(2)+' cm',
          '比值 '+reference.ratio.toFixed(3)
        ]){
          const part=document.createElement('span');part.textContent=label;out.appendChild(part);
        }
      }
    }
    labels();draw();
  });
  e['wheel-compare-view']?.addEventListener('click',()=>{
    if(!canToggleComparison()){compareButton();return;}
    const prior=compareParked,rule=readRule;
    finish(false,false);readRule=null;compareParked=!prior;
    if(!draw()){compareParked=prior;readRule=rule;labels();return;}
    labels();
  });
  for(const id of ['diameter','angle','mode'])e[id].addEventListener(id==='mode'?'change':'input',()=>{
    mutate(id==='diameter'?'diameterCm':id==='angle'?'angleDeg':'mode',e[id].value);
  });
  e.angle.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented||ev.isComposing||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
    const forward=ev.key==='ArrowRight'||ev.key==='ArrowUp';
    if(!forward&&ev.key!=='ArrowLeft'&&ev.key!=='ArrowDown')return;
    // The integer thumb is deliberately floored so a partial turn cannot
    // look complete. Step from the actually presented fractional angle,
    // not that rounded thumb (360.4° must reach 360°, not skip to 359°).
    const [whole,fraction]=q.paramsExact.angleDeg.split('.');
    if(!fraction)return; // Integers retain all native range behavior.
    ev.preventDefault();
    mutate('angleDeg',String(Number(whole)+(forward?1:0)));
  });
  function pressed(v){view=v;e['view-front'].setAttribute('aria-pressed',String(v==='front'));e['view-top'].setAttribute('aria-pressed',String(v==='top'));}
  function fixed(which,keep=true){
    if(stockMode){retireStock();if(which==='front'){draw();return;}}
    finish(false,false);readRule=null;camera={...front,zoom:keep?camera.zoom:front.zoom};if(which==='top')camera.pitch=Math.PI/2;pressed(which);draw();}
  function turn(x,y){if(!stage||stockMode)return;camera={...camera,yaw:wrap(camera.yaw+x),pitch:wrap(camera.pitch+y)};pressed('orbit');draw();}
  function zoom(n){if(!stage||stockMode)return;finish(false,false);camera={...camera,zoom:Math.max(.73,Math.min(1.55,Math.round((camera.zoom+n)*100)/100))};draw();}
  e['view-front'].addEventListener('click',()=>fixed('front'));e['view-top'].addEventListener('click',()=>fixed('top'));
  e['zoom-out'].addEventListener('click',()=>zoom(-.15));e['zoom-in'].addEventListener('click',()=>zoom(.15));
  e['view-read-scale']?.addEventListener('click',()=>{
    if(stockMode||!canReadRule())return;
    finish(false,false);
    const prior=compareParked,rule=readRule;
    const next=!readRule?'live':readRule==='live'&&distinctReference()?'saved':null;
    const paused=next==='saved'&&!!active;
    // The fixed saved clip cannot witness ongoing wheel motion. Freeze the
    // last presented model here; the tracking live ruler can still run.
    if(paused)stop();
    readRule=next;
    if(readRule==='saved')compareParked=false;
    if(!draw()&&prior&&!compareParked){compareParked=prior;readRule=rule;labels();}
    if(paused)labels();
  });
  function syncStock(){
    const b=e['wheel-stock'];if(!b)return;
    const available=!!stage?.stockPick&&!nativePending&&!active&&!drag&&!readRule&&!pageAway&&!document.hidden&&q.angleDeg===0;
    b.hidden=!stockMode&&!available;b.disabled=!stockMode&&(!available||!presented||observed!==q);
    set(b,stockMode?'返回车轮':'选备轮');set(e['view-front'],stockMode?'返回车轮':'回正');
    for(const id of ['view-top','zoom-in','zoom-out'])e[id].hidden=stockMode;
    for(const id of ['diameter','angle','mode','reset'])e[id].disabled=stockMode;
    if(stockMode){
      e['view-read-scale'].hidden=true;e.run.disabled=true;e['wheel-keep'].disabled=true;e['wheel-compare-view'].disabled=true;
      set(note,'同尺度虚拟备轮，点实际车轮或直径牌换入；返回可取消。');
      canvas.setAttribute('aria-label','虚拟备轮台，三个真实同尺度车轮。点实际车轮或尺寸牌换入，返回可取消。');
    }
  }
  function releaseStock(){
    const id=stockPress?.id;stockPress=null;
    if(id!==undefined)try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function retireStock(){
    stockEpoch++;releaseStock();if(!stockMode)return;
    stockMode=false;syncStock();syncReadRule();labels();
  }
  const currentStock=()=>stockMode&&stage&&!nativePending&&!active&&!drag&&!readRule&&!pageAway&&!document.hidden&&q.angleDeg===0&&surfaceVisible(canvas);
  e['wheel-stock']?.addEventListener('click',()=>{
    if(stockMode){retireStock();draw();return;}
    if(!stage?.stockPick||nativePending||active||drag||readRule||pageAway||document.hidden||q.angleDeg!==0||
      !presented||observed!==q||stage.observation?.(q)!==true)return;
    stockMode=true;labels();draw();canvas.focus?.({preventScroll:true});canvas.scrollIntoView?.({block:'nearest'});
  });
  function stockDown(p){
    if(stockPress){if(stockPress.id!==p.pointerId)releaseStock();return;}
    if(!currentStock()||p.isPrimary!==true||p.button!==0||p.ctrlKey||!['mouse','touch','pen'].includes(p.pointerType)||
      !Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp)||p.pointerType!=='touch'&&p.buttons!==1)return;
    const t=stage.stockPick(q,p.clientX,p.clientY);if(!t)return;
    try{canvas.setPointerCapture(p.pointerId);if(canvas.hasPointerCapture?.(p.pointerId)!==true)return;}catch(_){return;}
    const b=canvas.getBoundingClientRect();
    stockPress={id:p.pointerId,type:p.pointerType,stamp:p.timeStamp,lastStamp:p.timeStamp,q,stage,camera,reference,compareParked,epoch:stockEpoch,
      diameter:t.diameterCm,x:p.clientX,y:p.clientY,box:[b.left,b.top,b.width,b.height]};
    p.preventDefault?.();
  }
  function stockOwn(e,end=false){
    const p=stockPress,b=canvas.getBoundingClientRect();let co;
    try{co=e.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!p||!currentStock()||!canvas.hasPointerCapture?.(p.id)||p.epoch!==stockEpoch||p.q!==q||p.stage!==stage||p.camera!==camera||
      p.reference!==reference||p.compareParked!==compareParked||![b.left,b.top,b.width,b.height].every((x,i)=>x===p.box[i])||
      !Number.isFinite(e.timeStamp)||e.timeStamp<p.lastStamp||!Array.isArray(co))return false;
    const sample=(x,last)=>x?.pointerId===p.id&&x.pointerType===p.type&&x.isPrimary===true&&!x.ctrlKey&&Number.isFinite(x.timeStamp)&&
      x.timeStamp>=p.stamp&&x.timeStamp<=e.timeStamp&&Number.isFinite(x.clientX)&&Number.isFinite(x.clientY)&&
      Math.hypot(x.clientX-p.x,x.clientY-p.y)<=9&&(p.type==='touch'||x.buttons===(last&&end?0:1))&&(x.button===0||x.button===-1);
    let prior=-Infinity;
    for(const [i,x] of co.entries()){
      const terminal=end&&i===co.length-1&&x?.button===0&&x.buttons===0&&x.timeStamp===e.timeStamp&&x.clientX===e.clientX&&x.clientY===e.clientY;
      if(!sample(x,terminal)||x.timeStamp<prior)return false;
      prior=x.timeStamp;
    }
    if(!sample(e,true)||stage.stockPick(q,p.x,p.y)?.diameterCm!==p.diameter||
      stage.stockPick(q,e.clientX,e.clientY)?.diameterCm!==p.diameter)return false;
    p.lastStamp=e.timeStamp;return true;
  }
  function stockUp(e){
    if(stockPress?.id!==e.pointerId)return;
    const valid=stockOwn(e,true),p=stockPress,t=valid?stage.stockPick(q,e.clientX,e.clientY):null;releaseStock();
    if(!valid||t?.diameterCm!==p.diameter)return;
    const before=q,after=C.solve({...q.params,diameterCm:t.diameterCm,angleDeg:0}),tx=stage.stockBegin(t,before,after);
    if(!tx)return;retireStock();let done=false;
    try{done=stage.render(after,{...camera,allowCrop:camera.zoom>1},displayReference())===true&&tx.verified()&&tx.commit();}catch(_){}
    if(done){q=after;labels(true);draw();set(note,'已换入直径 '+q.params.diameterCm+' cm 的车轮；仍从零开始。');}
    else{tx.rollback();draw();set(note,'备轮未换入，保留原车轮与对照。');}
    e.preventDefault?.();
  }
  // A teacher may push the real axle from one contact to the next without
  // lifting a finger. Beyond the visible runway the camera follows the hand;
  // the wheel remains on the same scale, not an enlarged/simulated slider.
  // Pause at the next full turn so it can be inspected and kept on release.
  let carryFrame=null,carry=null;
  function stopCarry(){
    if(carryFrame!==null){cancelAnimationFrame(carryFrame);carryFrame=null;}
    carry=null;
  }
  // A preview may become a measured circumference only while the same
  // primary hand owns this *actual* wheel and the captured canvas. An ID
  // alone does not prove possession (a mouse chord, reused pointer or a
  // delayed event after lost capture can otherwise keep rolling the wheel).
  const gripOwned=d=>!!d?.grip&&canvas.hasPointerCapture?.(d.id)===true&&canPresent()&&stage?.gripReady(d.grip);
  const gripSample=(d,p,up=false)=>p?.pointerId===d.id&&p.pointerType===d.kind&&p.isPrimary===true&&
    Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&
    (up?p.button===0&&p.buttons===0:p.buttons===1&&(p.button===-1||p.button===0));
  const gripEvent=(d,p,up=false)=>gripOwned(d)&&gripSample(d,p,up);
  // A coalesced pointer packet is an ordered path, not just its last point.
  // Qualify the complete packet before any virtual wheel movement. Earlier
  // valid prefix samples may be supplied again; don't replay them backwards.
  function gripPacket(d,p,up){
    if(!gripEvent(d,p,up))return null;
    if(p.timeStamp!==undefined&&!Number.isFinite(p.timeStamp))return null;
    const end=Number.isFinite(p.timeStamp)?p.timeStamp:null;
    if(end!==null&&d.stamp!==null&&end<d.stamp)return false;
    let history;try{history=p.getCoalescedEvents?.()??[];}catch(_){return null;}
    if(!Array.isArray(history)||history.length&&end===null)return null;
    let last=-Infinity;const path=[];
    for(const s of history){
      if(!gripSample(d,s)||!Number.isFinite(s.timeStamp)||s.timeStamp<last||s.timeStamp>end)return null;
      last=s.timeStamp;
      if(d.stamp===null||last>=d.stamp)path.push(s);
    }
    const tail=path.at(-1);
    if(tail?(tail.clientX!==p.clientX||tail.clientY!==p.clientY||tail.timeStamp!==end):(!up||d.x!==p.clientX||d.y!==p.clientY))path.push(p);
    if(end!==null)d.stamp=end;
    return path;
  }
  function armCarry(d){
    if(!gripOwned(d)){finish(false);return;}
    const pressure=stage?.edgePressure?.(d.grip,d.x,d.y)||0,dir=Math.sign(pressure);
    if(!dir){stopCarry();return;}
    if(carry?.dir===dir){carry.pressure=pressure;return;}
    stopCarry();
    const stop=(dir>0?Math.ceil(q.angleDeg/360):Math.floor(q.angleDeg/360))*360;
    if(stop===q.angleDeg)return;
    const now=performance.now();
    carry={dir,pressure,stop,last:now+180};
    const lease=carry;
    function advance(stamp){
      carryFrame=null;
      if(lease!==carry||drag!==d)return;
      if(!gripOwned(d)){finish(false);return;}
      if(stamp>lease.last){
        const next=stage.followWheel(d.grip,d.x,d.y,lease.pressure,stamp-lease.last,lease.stop);lease.last=stamp;
        if(!next||next.deg===null){finish(false);return;}
        const n=modelValue('angleDeg',next.deg);
        if(n.ok){q=n;labels();draw();}
        if(lease!==carry||drag!==d||next.done)return;
      }
      carryFrame=requestAnimationFrame(advance);
    }
    carryFrame=requestAnimationFrame(advance);
  }
  function finish(commit=false,paint=true){
    const d=drag;if(!d)return;drag=null;stopCarry();if(canvas.style)canvas.style.cursor='';
    try{if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id);}catch(_){}
    if(d.grip){if(!commit)q=d.base;labels();if(paint)draw();}else compareButton();
  }
  canvas.addEventListener('pointerdown',p=>{
    if(stockMode){stockDown(p);return;}
    // A held wheel is a single-hand measurement, not a two-finger
    // gesture. A second touch retires that preview and its edge advance.
    // A pre-existing empty-space camera gesture still owns its own hand.
    if(drag?.grip&&drag.kind==='touch'&&p.pointerType==='touch'&&p.pointerId!==drag.id){
      finish(false);return;
    }
    if(!stage||readRule||!presented||drag||!canPresent()||!p.isPrimary||p.button!==0)return;
    const grip=!active&&observed===q?stage.beginWheel?.(p.clientX,p.clientY,q,p.pointerType==='touch'):null;
    if(grip&&(!['mouse','touch','pen'].includes(p.pointerType)||p.buttons!==1))return;
    drag={id:p.pointerId,kind:p.pointerType,x:p.clientX,y:p.clientY,moved:false,grip,base:q,stamp:Number.isFinite(p.timeStamp)?p.timeStamp:null};
    try{canvas.setPointerCapture(p.pointerId);}catch(_){}
    if(!canvas.hasPointerCapture?.(p.pointerId)){finish(false);return;}
    compareButton();
    if(grip){
      if(!gripOwned(drag)){finish(false);return;}
      if(canvas.style)canvas.style.cursor='grabbing';
      p.preventDefault();keepButton();
    }
  });
  function moveGrip(d,p,up){
    const path=gripPacket(d,p,up);
    if(path===false)return false;
    if(!path){finish(false);return false;}
    const before=q;let carryReady=false;
    for(const s of path){
      const x=s.clientX-d.x,y=s.clientY-d.y;
      if(!d.moved&&Math.hypot(x,y)<4)continue;
      // Keep the original frozen geometry and per-point rim/axle tests.
      // A captured roll leaving the canvas freezes its last visible distance.
      const [l,t,w,h]=d.grip.bounds;
      if(!d.grip.spin&&stage?.gripReady(d.grip)&&
        (s.clientX<l||s.clientX>l+w||s.clientY<t||s.clientY>t+h)){stopCarry();carryReady=false;continue;}
      const a=stage?.wheelAngle(d.grip,s.clientX,s.clientY);
      if(a==null){finish(false);return false;}
      d.moved=true;d.x=s.clientX;d.y=s.clientY;carryReady=true;
      if(a!==q.angleDeg){const n=modelValue('angleDeg',a);if(n.ok)q=n;}
    }
    // The native wheel observes the final state of this same input packet;
    // no intermediate fictitious frame or per-sample extra render is needed.
    if(q!==before){labels();draw();}
    if(drag===d&&carryReady)armCarry(d);
    return drag===d;
  }
  function move(p){
    if(stockMode){if(stockPress?.id===p.pointerId&&!stockOwn(p))releaseStock();return;}
    if(drag?.id!==p.pointerId)return;
    if(drag.grip){moveGrip(drag,p,false);return;}
    // Empty-space orbit still belongs to the captured pointer, not a
    // recycled or late movement after capture has been lost.
    if(canvas.hasPointerCapture?.(drag.id)!==true||p.isPrimary===false||
       p.pointerType!==undefined&&p.pointerType!==drag.kind||
       (drag.kind==='mouse'||drag.kind==='pen')&&Number.isFinite(p.buttons)&&p.buttons!==1){finish(false);return;}
    const x=p.clientX-drag.x,y=p.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    drag.x=p.clientX;drag.y=p.clientY;drag.moved=true;turn(-x*Math.PI/300,y*Math.PI/300);
  }
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',p=>{
    if(stockMode){stockUp(p);return;}
    if(drag?.id!==p.pointerId)return;
    if(drag.grip&&!moveGrip(drag,p,true))return;
    finish(true);
  });
  for(const kind of ['pointercancel','lostpointercapture'])canvas.addEventListener(kind,p=>{
    if(stockMode){if(stockPress?.id===p.pointerId&&!(kind==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId)))releaseStock();return;}
    if(drag?.id!==p.pointerId)return;
    // An old lost-capture notification may arrive after the same pointer
    // has legitimately captured a fresh wheel grip.
    if(kind==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId)===true)return;
    finish(false);
  });
  canvas.addEventListener('blur',()=>{releaseStock();finish(false);});
  globalThis.addEventListener?.('blur',()=>{releaseStock();finish(false);});
  // Page transitions can arrive before the document-visibility notification.
  // A cached page may return much later: never spend that absent interval or
  // keep a whole-turn measurement until the actual surface is drawn again.
  globalThis.addEventListener?.('pagehide',()=>{
    pageAway=true;retireStock();finish(false,false);stop();missedSurface();labels();
  });
  globalThis.addEventListener?.('pageshow',()=>{
    if(!pageAway)return;
    pageAway=false;draw();
  });
  globalThis.addEventListener?.('keydown',p=>{
    if(stockMode&&p.key==='Escape'&&!p.defaultPrevented){p.preventDefault();retireStock();draw();return;}
    if(readRule&&p.key==='Escape'&&!p.defaultPrevented){p.preventDefault();readRule=null;draw();}
  });
  canvas.addEventListener('keydown',p=>{
    if(!stage)return;
    if(stockMode){if(p.key==='Escape'||p.key==='Home'){p.preventDefault();retireStock();draw();}return;}
    if(readRule){
      if(p.key==='Escape'||p.key==='Home'){p.preventDefault();readRule=null;draw();}
      return;
    }
    if(drag?.grip){
      if(p.key==='Escape'){p.preventDefault();finish(false);return;}
      if(['Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(p.key))finish(false,false);
    }
    const m={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(p.key==='Home'){p.preventDefault();fixed('front',false);}
    else if(m[p.key]){p.preventDefault();turn(...m[p.key]);}
    else if(['+','=','-'].includes(p.key)){p.preventDefault();zoom(p.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',p=>{p.preventDefault();fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>{
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);else setTimeout(install,0);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){retireStock();finish(false,false);if(active)stop();labels();draw();}else draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe(viewport);
  labels(true);install();
})();
