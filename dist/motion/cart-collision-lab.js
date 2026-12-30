(() => {
  'use strict';
  const C=globalThis.CollisionCartCore,S=globalThis.CollisionCartStage,E=globalThis.CartCollisionEvidence,
    O=globalThis.ReactionRateOrbit,CLOCK=globalThis.CartCollisionClock;
  const g=id=>document.getElementById('cc-'+id),lab=g('lab'),canvas=g('canvas'),viewport=g('viewport'),
    flat=g('fallback'),flatTrack=g('fallback-track');
  const inputs={massA:'mass-a',massB:'mass-b',vA:'v-a',vB:'v-b',gap:'gap',e:'e'};
  const views=['orbit','front','top'],turns=['yaw','pitch','view-reset'],initial={azimuth:343,elevation:25,zoom:1,allowCrop:false};
  const fd=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
  const f=(x,exact)=>x>0&&x<.001?'小于 0.001':x<0&&x>-.001?'略小于 0':x===0&&exact&&exact!=='0'?'接近 0':fd.format(x);
  const deg=x=>((Math.round(x)%360)+360)%360,clock=CLOCK?.create?.();
  let q=C?.solve(),camera={...initial},view='orbit',framing='focus',stage=null,orbit=null,sceneFrame=0,frame=0,playing=false,
    tuneCart=null,tuneField='mass',knobPress=null,tapCandidate=null,dirty=false,guess=null,records=[],checked=false,furthest='0',furthestNumber=0,fullFrom=null,lastEvidence=-Infinity;
  const note=(id,str)=>{if(g(id).textContent!==str)g(id).textContent=str;};
  function fraction(s){
    const t=String(s),p=t.split('/');
    if(p.length===2)return [BigInt(p[0]),BigInt(p[1])];
    const dot=t.indexOf('.');
    return dot<0?[BigInt(t),1n]:[BigInt(t.replace('.','')),10n**BigInt(t.length-dot-1)];
  }
  function cmp(a,b){const [n,d]=fraction(a),[m,e]=fraction(b),x=n*e-m*d;return x<0n?-1:x>0n?1:0;}
  function advanceTenth(a){
    const [n,d]=fraction(a),p=10n*n+d,t=10n*d;
    return p>=8n*t?'8':p+'/'+t;
  }
  let presented=null,evidencePending=false,beginAfterPresentation=false,cartView=null,gapHold=null,gapPageAway=false,vectorKind='velocity',massSwapEpoch=0;
  let sameTimeOffer=null,sameTimeEpoch=0,timeDraft=false;
  function syncVectorTool(){
    const button=g('vector-kind'),visible=stage?.vectorPresented?.(q,vectorKind)===true;
    button.hidden=!visible;button.disabled=!visible;
    if(!visible)return;
    const momentum=vectorKind==='momentum';
    note('vector-kind',momentum?'动量箭 kg·m/s':'速度箭 m/s');
    button.setAttribute('aria-pressed',String(momentum));
    button.setAttribute('aria-label',momentum?'当前动量箭头，两车共用固定尺，千克米每秒；点击切换速度箭头':'当前速度箭头，两车共用固定尺，米每秒；点击切换动量箭头');
  }
  const gapHint='沿轨拖动，两车对称调整初距；轻点调单车质量或初速。';
  function retireGap(){
    const hold=gapHold;if(!hold)return;
    gapHold=null;
    try{if(canvas.hasPointerCapture?.(hold.id))canvas.releasePointerCapture(hold.id);}catch(_){}
    if(!hold.moved&&g('transport-status').textContent===gapHint)note('transport-status','');
  }
  function retireCartView(){retireSameTime();tapCandidate=null;cartView=null;retireGap();}
  function cartRect(node=canvas){
    const r=node.getBoundingClientRect();
    return [r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0
      ?{left:r.left,top:r.top,width:r.width,height:r.height}:null;
  }
  const sameCartSize=(a,b)=>!!a&&!!b&&a.width===b.width&&a.height===b.height;
  const sameCartSeat=(a,b)=>sameCartSize(a,b)&&a.left===b.left&&a.top===b.top;
  const measurable=node=>!node.hidden&&cartRect(node)!==null;
  const canPresent=()=>!document.hidden&&measurable(viewport)&&(stage?measurable(canvas):!flat.hidden&&measurable(flatTrack));
  const realCartPresented=()=>!stage||stage.observationPresented?.(q,vectorKind)===true;
  const canStore=()=>presented===q&&!dirty&&canPresent()&&realCartPresented()&&Boolean(E?.canRecord?.(q));
  // An explicit, temporary review of the other restitution condition is not
  // a played frame. A genuine old post-contact sample and the original core
  // must admit the *same exact* time, with no end-of-track clamping.
  function sameTimeReady(){
    return !!sameTimeOffer&&sameTimeOffer.owner===q&&q.timeExact==='0'&&!playing&&!dirty&&!timeDraft&&!gapPageAway&&
      !document.hidden&&!tuneCart&&!knobPress&&!gapHold&&!tapCandidate&&!orbit?.hasActiveContacts?.()&&
      presented===q&&canPresent()&&realCartPresented();
  }
  function retireSameTime(keepInput=false){
    sameTimeEpoch++;
    const old=sameTimeOffer;if(!old)return;
    sameTimeOffer=null;
    const input=g('exact-time'),button=g('go');
    if(!keepInput&&!timeDraft&&input.value===old.time)input.value=q.timeExact;
    note('go','查看');button.removeAttribute('aria-label');button.removeAttribute('title');
    if(g('transport-status').textContent===old.message)note('transport-status','');
    button.disabled=dirty;
  }
  function syncSameTime(){
    const offer=sameTimeOffer;if(!offer)return;
    const button=g('go');
    button.disabled=!sameTimeReady();
    if(button.disabled)return;
    const input=g('exact-time');
    if(!offer.shown){
      offer.shown=true;input.value=offer.time;timeDraft=false;
      note('transport-status',offer.message);
    }
    note('go','同刻查看');button.setAttribute('aria-label','查看同一时刻 '+offer.shortTime+' 秒的模型；精确值见时刻框');
    button.setAttribute('title','仍在起点；点击后查看 '+offer.shortTime+' s，精确值见输入框，不会自动保存');
  }
  function previousComparisonTime(e){
    if(q.paramsExact.e===e||playing||dirty||timeDraft||gapPageAway||document.hidden||tuneCart||knobPress||gapHold||tapCandidate||
      orbit?.hasActiveContacts?.()||presented!==q||!canPresent()||!realCartPresented()||q.phase!=='post'||!q.observedCollision||
      q.timeExact==='0'||g('exact-time').value.trim()!==q.timeExact)return null;
    const next=C.solve({...q.paramsExact,e},q.timeExact);
    return next.ok&&next.phase==='post'&&next.observedCollision&&next.timeExact===q.timeExact&&
      next.requestedTimeExact===q.timeExact?{time:q.timeExact,oldE:q.paramsExact.e,number:q.time,eNumber:q.params.e}:null;
  }
  function suspendPresentation(){
    // A WebGL backing buffer (or a writable SVG) isn't a visible carriage.
    // Retain the last measurements and discard only their presentation lease.
    presented=null;retireCartView();massSwapEpoch++;syncMassSwap();g('store').disabled=true;g('vector-kind').hidden=true;g('vector-kind').disabled=true;
    if(playing){beginAfterPresentation=true;clock.pause();}
  }
  function fallback(){
    g('vector-kind').hidden=true;g('vector-kind').disabled=true;
    const lostFocus=document.activeElement===canvas||[...views,...turns,'framing'].some(id=>document.activeElement===g(id));
    if(playing)endPlay(false);retireCartView();endKnobPress(undefined,true);
    stage?.destroy?.();stage=null;orbit?.destroy?.();orbit=null;
    massSwapEpoch++;syncMassSwap();canvas.hidden=true;g('fallback').hidden=false;
    for(const id of [...views,...turns,'framing'])g(id).disabled=true;
    presented=null;g('store').disabled=true;note('angle','');
    if(lostFocus)(dirty?g('apply'):g('play')).focus();
  }
  function paintFallback(){
    for(const id of ['a','b'])g('svg-'+id).setAttribute('transform','translate('+(320+q.carts[id].x*40)+' 0)');
    g('fallback-track').setAttribute('aria-label','轨道：A车 '+f(q.carts.a.x)+'米，B车 '+f(q.carts.b.x)+'米。');
  }
  if(!q?.ok){g('fallback').hidden=false;canvas.hidden=true;note('phase','未能载入碰撞模型，请重新打开此页。');for(const n of lab.querySelectorAll('button,input'))n.disabled=true;return;}
  function mountScene(){
    if(stage)return;
    try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Cart scene unavailable.',err);}
    if(!stage||!O?.mount){fallback();return;}
    orbit=O.mount(canvas,{getCamera:()=>camera,onCamera(c){retireCartView();camera=c;drawSoon();},enabled:()=>!!stage&&view==='orbit'});
    if(!orbit){fallback();return;}
    canvas.hidden=false;g('fallback').hidden=true;
    for(const id of [...views,'framing'])g(id).disabled=false;
    turns.forEach(id=>g(id).disabled=view!=='orbit');
  }
  mountScene();

  function drawSoon(){if(!sceneFrame)sceneFrame=requestAnimationFrame(draw);}
  function draw(now){
    sceneFrame=0;
    if(!canPresent()){suspendPresentation();return false;}
    if(stage)try{
      if(stage.render({solution:q,camera,view,framing,elapsedMs:playing?now:undefined,showVectors:true,showCards:false,vectorKind})===false)fallback();
      else {
        if(!realCartPresented()){suspendPresentation();return false;}
        cartView=cartRect();syncVectorTool();
        if(gapHold&&!gapHold.track.valid(q)){retireGap();tapCandidate=null;}
        if(tapCandidate&&!sameCartSeat(tapCandidate.seat,cartView))tapCandidate=null;
        note('angle',view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'');
      }
    }catch(err){console.warn('Cart scene failed.',err);fallback();}
    if(!stage){
      if(!canPresent()){suspendPresentation();return false;}
      paintFallback();
    }
    // Publish the instrument and journal gate with the same presented pose.
    presented=q;
    if(cmp(q.timeExact,furthest)>0){furthest=q.timeExact;furthestNumber=q.time;}
    paintReadout(now);return true;
  }
  function locks(){
    g('play').disabled=dirty||(!clock&&!playing);
    for(const key of ['a','b'])g('edit-'+key).disabled=dirty;
    g('step').disabled=dirty||q.ended;
    g('contact').disabled=dirty;g('reset').disabled=dirty;
    g('exact-time').disabled=dirty;
    for(const e of ['0','1'])g('e'+e).setAttribute('aria-pressed',String(q.paramsExact.e===e));
    const custom=g('custom-e');
    custom.hidden=['0','1'].includes(q.paramsExact.e);
    const str=f(q.params.e,q.paramsExact.e);
    note('custom-e',custom.hidden?'':'e '+(str==='1'?'≈ 1':str));custom.title='e = '+q.paramsExact.e;
    g('scrub').disabled=dirty||cmp(furthest,'0')===0;
    g('go').disabled=dirty;g('e0').disabled=dirty;g('e1').disabled=dirty;g('store').disabled=!canStore();syncSameTime();
    g('check').disabled=dirty||!guess||!E?.canCheck;g('clear').disabled=!records.length;
    note('play',playing?'暂停':q.ended?'重播':q.timeExact==='0'?'开始':'继续');
    syncMassSwap();
  }
  function describe(){
    if(dirty)return '参数未应用';
    if(q.ended){
      if(q.terminal.noCollisionReason==='terminal-touch')return '终点刚接触 · 无碰后';
      if(!q.observedCollision)return q.terminal.reason==='track-end'?'先到轨端 · 未碰':'8 s 内未碰';
      return q.terminal.reason==='track-end'?'碰后 · 到轨端':'碰后 · 观测结束';
    }
    if(q.phase==='contact')return '刚接触';
    if(q.phase==='post')return q.touching?'碰后 · 同速':'碰后 · 分离';
    return q.timeExact==='0'?'起点':'未接触';
  }
  // Leave the exact value on the instrument. A tiny nonzero value must not
  // become "0"; a difference below display precision is not an equality.
  function meter(k,label,unit,current,prior,key,signed=false){
    const el=g(k),before=g(k+'-before');
    const format=x=>{
      const n=x[key];
      const sign=n<0?'−':signed&&n>0?'+':'';
      return sign+(n!==0&&Math.abs(n)<.001?Math.abs(n).toExponential(1).replace('e-','e−'):fd.format(Math.abs(n)));
    };
    const live=format(current),old=prior?format(prior):'';
    const value=current[key+'Exact'],prev=prior?prior[key+'Exact']:'';
    const dir=prior&&old===live?cmp(value,prev):0;
    const change=dir<0?'略降':dir>0?'略升':'';
    el.dataset.exact=value;before.hidden=!prior;before.dataset.exact=prev;
    el.parentElement.dataset.wide=String(old.length+live.length>10);
    note(k+'-before',old);note(k,(change?change+' ':'')+live);
    const human=label+'：'+(prior?'碰前 '+old+'，碰后 '+change: q.phase==='contact'?'刚接触，来值 ':'')+live+' '+unit;
    el.setAttribute('aria-label',human);
    el.title=label+'：'+(prior?prev+' → ':'')+value+' '+unit;
  }
  function centreMeter(key,car){
    // The engraved scale measures each cart centre, not its buffer.
    // Round display only; retain sign, nonzero and exact model position.
    const el=g('x'+key),exact=car.xExact,n=car.x;
    let text;
    if(exact==='0')text='0';
    else if(n===0)text=exact.startsWith('-')?'负近 0':'正近 0';
    else if(Math.abs(n)<.001)text='≈'+(n<0?'−':'+')+Math.abs(n).toExponential(1).replace('e-','e−');
    else{
      const rounded=fd.format(n),prefix=cmp(exact,rounded)===0?'':'≈';
      text=prefix+(n>0?'+':'')+rounded.replace(/^-/,'−');
    }
    note('x'+key,text);el.dataset.exact=exact;
    const meaning=key.toUpperCase()+' 车中心位置：'+exact+' m';
    el.title=meaning;el.setAttribute('aria-label',meaning);
  }
  function paintReadout(time=null){
    note('now',f(q.time,q.timeExact)+' s');
    g('now').dataset.exact=q.timeExact;g('now').title=q.timeExact+' s';
    const before=q.observedCollision?q.collision.before:null;
    for(const key of ['a','b']){
      note('m'+key,f(q.carts[key].mass)+' kg');g('m'+key).title=q.paramsExact['mass'+key.toUpperCase()]+' kg';
      meter('v'+key,key.toUpperCase()+' 车速度','m/s',q.carts[key],before?.[key],'v',true);
      centreMeter(key,q.carts[key]);
    }
    meter('p','总动量','kg·m/s',q.total,before?.total,'momentum');
    meter('k','总动能','J',q.total,before?.total,'kinetic');
    note('phase',describe());g('phase').dataset.draft=String(dirty);
    const gap=g('live-gap'),gapText=q.gapExact==='0'?'0':q.gap<.001?'<0.001':fd.format(q.gap);
    note('live-gap','缓冲端间隙 '+gapText+' m');
    gap.dataset.exact=q.gapExact;gap.title='缓冲端间隙 '+q.gapExact+' m';
    const scrub=g('scrub');scrub.max=String(furthestNumber);scrub.value=String(q.time);
    scrub.setAttribute('aria-valuetext',f(q.time,q.timeExact)+' 秒');
    if(!playing&&document.activeElement!==g('exact-time')&&!sameTimeOffer){g('exact-time').value=q.timeExact;timeDraft=false;}
    locks();
    const observing=g('log').open&&time!==null;
    if(observing&&!evidencePending&&time-lastEvidence<280&&E?.advancePresented?.(g('evidence'),q)===true)return;
    if(evidencePending||observing){
      evidencePending=false;
      lastEvidence=time??performance.now();
      const series=E?.render?C.series(q.paramsExact,{until:q.timeExact,count:65}):null;
      E?.render?.(g('evidence'),{solution:q,series,records,prediction:guess,checked,showMethod:false});
    }
  }
  function paint(time=null,force=true){
    evidencePending=evidencePending||force;
    // Playback already owns a real RAF. Deferred input must not display a
    // new phase, meter or trace while the previous cart frame is still visible.
    if(time!==null){if(sceneFrame)cancelAnimationFrame(sceneFrame);return draw(time);}
    if(presented===q&&canPresent())paintReadout(); // journal/UI edits on an already displayed pose
    else g('store').disabled=true;
    drawSoon();
  }
  function setFrame(raw,time=null,force=true){
    retireSameTime();const next=C.solve(q.paramsExact,raw);
    if(!next.ok){note('transport-status',next.message||'请检查模型时刻。');locks();return false;}
    // A deliberate seek/reset retires a press made on the previous pose,
    // even if the same cart will cover that pixel after the RAF.
    if(time===null){tapCandidate=null;retireGap();}
    const changedState=next.phase!==q.phase||next.ended!==q.ended;
    const previous=q;q=next;
    if(paint(time,force||changedState)===false){q=previous;return false;}
    return true;
  }
  function endPlay(doPaint=true){
    playing=false;beginAfterPresentation=false;clock?.pause?.();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(doPaint)paint();
  }
  function tick(t){
    frame=0;if(!playing)return;
    if(!canPresent())suspendPresentation();
    else if(beginAfterPresentation){
      // A queued seek, or the last seen pose after a reflow, must appear
      // before restarting the clock. Never spend the missing wall time.
      if(presented!==q&&sceneFrame)cancelAnimationFrame(sceneFrame);
      if((presented===q||draw(t))&&playing){
        beginAfterPresentation=false;clock.start(t,q.timeExact);
      }
    }else{
      const sample=clock.step(t);
      if(sample?.ok&&sample.advanced)setFrame(sample.timeExact,t,false);
    }
    if(!playing)return;
    if(q.ended){endPlay();note('transport-status','');}
    else frame=requestAnimationFrame(tick);
  }
  function resetFrame(){
    endPlay(false);setFrame('0');note('transport-status','');
  }
  function setParams(values,msg,prepared=null){
    retireSameTime();if(!prepared)retireGap();
    const next=prepared??C.solve(values,'0');
    if(!next.ok){
      g('error').hidden=false;note('error',next.message);
      if(inputs[next.field]){g(inputs[next.field]).setAttribute('aria-invalid','true');g(inputs[next.field]).focus();}
      return false;
    }
    endPlay(false);
    tapCandidate=null;
    q=next;furthest='0';furthestNumber=0;checked=false;dirty=false;lastEvidence=-Infinity;
    g('scrub').disabled=true;
    for(const [name,id] of Object.entries(inputs)){g(id).value=q.paramsExact[name];g(id).removeAttribute('aria-invalid');}
    g('error').hidden=true;note('error','');note('params-status',msg||'');note('evidence-status','');note('transport-status','');
    // A direct spacing adjustment is admitted only after the exact model
    // pose has already been submitted on its fixed real rail camera.
    if(prepared){presented=q;cartView=cartRect();syncVectorTool();}
    paint();return true;
  }
  // One contextual control instead of a second copy of all six parameters.
  // Choosing a cart pauses the actual frame. Only moving its slider starts
  // a new trial; every other input keeps its exact (unrounded) source.
  function retireKnobPress(){if(knobPress)knobPress.retired=true;}
  function endKnobPress(id,cancelled=false){
    const press=knobPress;
    if(!press||press.ended||(id!==undefined&&id!==press.id))return;
    press.ended=true;
    if(cancelled)press.retired=true;
    // Native range input/change can follow pointerup in the same frame.
    // Keep the old semantic owner until those trailing events have passed.
    requestAnimationFrame(()=>{if(knobPress===press){knobPress=null;syncMassSwap();}});
  }
  function massSwapContext(){
    return !!tuneCart&&tuneField==='mass'&&!g('tune').hidden&&!dirty&&
      q.paramsExact.massA!==q.paramsExact.massB;
  }
  function massSwapAllowed(){
    return massSwapContext()&&!playing&&!knobPress&&!gapHold&&!tapCandidate&&!orbit?.hasActiveContacts?.()&&
      !document.hidden&&!gapPageAway&&presented===q&&canPresent()&&realCartPresented();
  }
  function syncMassSwap(){
    const button=g('tune-swap'),visible=massSwapContext();
    button.hidden=!visible;button.disabled=!visible||!massSwapAllowed();
  }
  function closeTune(returnFocus=false){
    if(!tuneCart)return;
    retireKnobPress();
    const last=tuneCart;tuneCart=null;massSwapEpoch++;syncMassSwap();
    g('edit-'+last).setAttribute('aria-expanded','false');
    g('tune').hidden=true;g('replay').hidden=false;
    if(returnFocus)g('edit-'+last).focus({preventScroll:true});
  }
  function tuneKey(){return (tuneField==='mass'?'mass':'v')+tuneCart.toUpperCase();}
  function showTune(field){
    if(!tuneCart||dirty)return;
    if(tuneField!==field){retireKnobPress();massSwapEpoch++;}
    tuneField=field;
    const who=tuneCart.toUpperCase(),key=tuneKey(),mass=field==='mass',
      unit=mass?' kg':' m/s',label=who+' 车'+(mass?'质量':'初速度'),
      n=q.params[key],exact=q.paramsExact[key],knob=g('knob'),bounds=C.limits[key];
    g('tune').hidden=false;g('tune').dataset.car=tuneCart;g('replay').hidden=true;
    note('who',who);g('tune').setAttribute('aria-label',label+'，改动后回到起点');
    for(const kind of ['mass','speed'])g('tune-'+kind).setAttribute('aria-pressed',String(field===kind));
    knob.min=String(bounds[0]);knob.max=String(bounds[1]);knob.value=exact;
    knob.setAttribute('aria-label',label+'，改动后回到起点');
    knob.setAttribute('aria-valuetext',exact+unit);
    const small=n!==0&&Math.abs(n)<.001;
    note('knob-value',(small?n.toExponential(1):fd.format(n))+unit);
    g('knob-value').title=exact+unit;syncMassSwap();
  }
  function openTune(id,keyboard=false){
    if(dirty)return;retireSameTime();
    if(tuneCart===id){closeTune(keyboard);return;}
    if(playing)endPlay();
    closeTune();tuneCart=id;
    g('edit-'+id).setAttribute('aria-expanded','true');
    showTune('mass');
    const knob=g('knob');
    if(keyboard)knob.focus({preventScroll:true});
    if(knob.getBoundingClientRect().bottom>window.innerHeight)knob.scrollIntoView?.({block:'nearest'});
  }
  for(const id of ['a','b'])g('edit-'+id).addEventListener('click',e=>openTune(id,e.detail===0));
  for(const kind of ['mass','speed'])g('tune-'+kind).addEventListener('click',()=>showTune(kind));
  g('tune-close').addEventListener('click',()=>closeTune(true));
  // The reciprocal comparison is a single explicit transaction in the
  // existing mass context, never a pair of individually committed edits.
  const swapButton=g('tune-swap');
  const swapLease=()=>massSwapAllowed()?[q,tuneCart,massSwapEpoch]:null;
  const ownsSwap=lease=>massSwapAllowed()&&lease?.[0]===q&&lease[1]===tuneCart&&lease[2]===massSwapEpoch;
  let swapPress=null,swapSpace=null;
  swapButton.addEventListener('pointerdown',()=>{swapPress=swapLease();});
  swapButton.addEventListener('pointercancel',()=>{swapPress=null;});
  swapButton.addEventListener('blur',()=>{swapPress=null;swapSpace=null;});
  swapButton.addEventListener('keydown',e=>{if(e.key===' '&&!e.repeat)swapSpace=swapLease();});
  swapButton.addEventListener('keyup',e=>{if(e.key===' '&&!ownsSwap(swapSpace))e.preventDefault();});
  swapButton.addEventListener('click',e=>{
    const valid=e.detail>0?ownsSwap(swapPress):true;swapPress=null;
    if(!valid||!massSwapAllowed())return;
    const {massA,massB}=q.paramsExact;
    if(setParams({...q.paramsExact,massA:massB,massB:massA},'仅互换两车质量；其他条件不变，从 0 秒开始。'))showTune('mass');
  });
  g('tune').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeTune(true);}});
  const launchKnob=g('knob'),rangeKeys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End']);
  function staleKnob(){return !!knobPress&&(knobPress.retired||knobPress.owner!==tuneKey());}
  launchKnob.addEventListener('pointerdown',e=>{
    if(!tuneCart||dirty||document.hidden||!Number.isFinite(e.pointerId)||e.button!==0||
       e.isPrimary===false||e.ctrlKey||e.metaKey||e.altKey||knobPress&&!knobPress.ended)return;
    knobPress={id:e.pointerId,owner:tuneKey(),retired:false,ended:false};massSwapEpoch++;syncMassSwap();
  });
  function endKnobContact(e){
    if(Number.isFinite(e.pointerId))endKnobPress(e.pointerId,e.type!=='pointerup');
  }
  // A mouse can finish outside the range. Observe that lifetime without
  // replacing the browser's native pointer capture or keyboard behavior.
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    launchKnob.addEventListener(type,endKnobContact);
    window.addEventListener(type,endKnobContact,true);
  }
  window.addEventListener('blur',()=>{retireSameTime();retireGap();tapCandidate=null;endKnobPress(undefined,true);});
  window.addEventListener('pagehide',()=>{gapPageAway=true;retireCartView();massSwapEpoch++;syncMassSwap();});
  window.addEventListener('pageshow',()=>{gapPageAway=false;retireCartView();drawSoon();});
  launchKnob.addEventListener('keydown',e=>{
    if(knobPress?.ended&&rangeKeys.has(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey)knobPress=null;
    if(!tuneCart||dirty||document.hidden||knobPress||e.defaultPrevented||e.isComposing||
       e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||Number(launchKnob.step)!==.1)return;
    const direction=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0;
    if(!direction&&e.key!=='Home'&&e.key!=='End')return;
    // The native thumb normalises off-grid exact conditions on assignment.
    // Step from the committed value, not that rounded thumb, to avoid
    // skipping the adjacent detent or leaving an uncommitted end value.
    const key=tuneKey(),[n,d]=fraction(q.paramsExact[key]),scaled=10n*n,rem=scaled%d;
    if(rem===0n)return; // Keep native behaviour for already aligned values.
    const whole=scaled/d;
    const next=e.key==='Home'?C.limits[key][0]:e.key==='End'?C.limits[key][1]:
      Number(whole+(direction>0&&rem>0n?1n:direction<0&&rem<0n?-1n:0n))/10;
    e.preventDefault();
    if(setParams({...q.paramsExact,[key]:String(next)}))showTune(tuneField);
  });
  launchKnob.addEventListener('input',e=>{
    if(!tuneCart||dirty||document.hidden)return;
    if(staleKnob()){showTune(tuneField);return;}
    if(setParams({...q.paramsExact,[tuneKey()]:e.target.value})){
      showTune(tuneField);
    }
  });
  launchKnob.addEventListener('change',()=>{
    if(tuneCart&&!dirty&&staleKnob())showTune(tuneField);
  });

  // Use the existing 3D pick ray. Never turn a drag, cancelled contact,
  // second finger, or an occluded press into a change to a cart.
  canvas.addEventListener('pointerdown',e=>{
    if(gapHold){retireGap();tapCandidate=null;return;}
    tapCandidate=null;
    if(!stage||document.hidden||presented!==q||!realCartPresented()||dirty||e.isPrimary===false||e.button!==0||e.ctrlKey||e.metaKey)return;
    const seat=cartRect();
    // Authorize only the live canvas size whose camera was actually drawn.
    // A new press can still use an unchanged backing image after page scroll.
    if(!sameCartSize(seat,cartView)){if(seat)drawSoon();return;}
    const id=stage.pick?.(e.clientX,e.clientY);
    if(!id)return;
    tapCandidate={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?5:3,seat};
    if(view!=='orbit')try{canvas.setPointerCapture(e.pointerId);}catch(_){tapCandidate=null;}
    if(!gapPageAway&&view==='front'&&framing==='track'&&!playing&&!dirty&&q.timeExact==='0'&&e.isPrimary===true&&
      e.buttons===1&&!e.altKey&&!e.shiftKey&&['mouse','touch','pen'].includes(e.pointerType)&&Number.isFinite(e.pointerId)&&Number.isFinite(e.timeStamp)&&
      canvas.hasPointerCapture?.(e.pointerId)){
      const track=stage.gapGrip?.(q,e.clientX,e.clientY);
      if(track){gapHold={id:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,t:e.timeStamp,stage,track,
        initial:q.params.gap,initialExact:q.paramsExact.gap,last:q,moved:false,slop:tapCandidate?.slop??3};note('transport-status',gapHint);}
    }
  });
  function moveGap(e,up=false){
    const h=gapHold;if(!h||e.pointerId!==h.id)return false;
    const wrong=m=>m.pointerId!==h.id||m.pointerType!==h.kind||m.isPrimary!==true||!Number.isFinite(m.timeStamp)||
      m.timeStamp<h.t||m.ctrlKey||m.metaKey||m.altKey||m.shiftKey;
    if(gapPageAway||document.hidden||playing||dirty||stage!==h.stage||view!=='front'||framing!=='track'||
      presented!==q||q!==h.last||!h.track.valid(q)||!canvas.hasPointerCapture?.(h.id)||wrong(e)||
      (up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))||
      !Number.isFinite(e.clientX+e.clientY)){
      tapCandidate=null;retireGap();return true;
    }
    const {dx,dy,norm}=h.track,vec=m=>{const x=m.clientX-h.x,y=m.clientY-h.y;return [Math.hypot(x,y),(dx*x+dy*y)/norm,(dy*x-dx*y)/norm];};
    const samples=up?[]:e.getCoalescedEvents?.()??[];
    if(samples.some(m=>wrong(m)||m.timeStamp>e.timeStamp||m.buttons!==1||![-1,0].includes(m.button)||!Number.isFinite(m.clientX+m.clientY))){
      tapCandidate=null;retireGap();return true;
    }
    for(const m of [...samples,e]){
      const [travel,axial,cross]=vec(m);
      if(travel>=h.slop){
        if(Math.abs(cross)>Math.max(14,Math.abs(axial)*.55)||!h.moved&&Math.abs(axial)<Math.abs(cross)*1.2){tapCandidate=null;retireGap();return true;}
        h.moved=true;tapCandidate=null;
      }
    }
    h.t=e.timeStamp;
    if(!h.moved)return false;
    const [,axial]=vec(e),delta=axial/norm,sign=h.track.id==='a'?-1:1,
      value=Math.min(5,Math.max(.5,Math.round((h.initial+sign*2*delta)*10)/10));
    // An exact return to the grabbed physical pixel restores the original
    // exact typed gap, even if that value was off the direct 0.1 m detents.
    const exact=e.clientX===h.x&&e.clientY===h.y?h.initialExact:String(value);
    if(exact===q.paramsExact.gap)return true;
    const values={...q.paramsExact,gap:exact},next=C.solve(values,'0');
    if(!next.ok){retireGap();return true;}
    // First draw the exact next pose on the original full-track camera.
    // Do not commit an invisible draw, or consume an unpresented release.
    let drawn=false;
    try{drawn=stage.render({solution:next,camera,view,framing,showVectors:true,showCards:false,vectorKind})!==false&&h.track.valid(next);}catch(_){}
    // Presentation can synchronously retire the press (e.g. lifecycle or
    // native capture loss). A freshly drawn candidate alone is not a lease.
    if(!drawn||gapHold!==h||gapPageAway||document.hidden||stage!==h.stage||presented!==q||q!==h.last||
      !canvas.hasPointerCapture?.(h.id)){
      tapCandidate=null;retireGap();drawSoon();return true;
    }
    if(setParams(values,'已对称调整初距。',next)){
      h.last=q;note('transport-status','两车对称初距 '+q.paramsExact.gap+' m');
    }
    return true;
  }
  function moved(e,t){return e.pointerId!==t.pointer||Math.hypot(e.clientX-t.x,e.clientY-t.y)>=t.slop;}
  canvas.addEventListener('pointermove',e=>{if(gapHold?.id===e.pointerId&&moveGap(e))return;if(tapCandidate&&moved(e,tapCandidate))tapCandidate=null;});
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(gapHold?.id===e.pointerId)retireGap();tapCandidate=null;
  });
  canvas.addEventListener('pointerup',e=>{
    if(gapHold?.id===e.pointerId){
      if(moveGap(e,true)){retireGap();tapCandidate=null;return;}
      const oldTap=tapCandidate;retireGap();tapCandidate=oldTap;
    }
    const t=tapCandidate;tapCandidate=null;
    if(!t||moved(e,t)||dirty||document.hidden||!stage||presented!==q||!realCartPresented()||
       !sameCartSeat(t.seat,cartRect())||stage.pick?.(e.clientX,e.clientY)!==t.id)return;
    openTune(t.id);
  });

  g('play').addEventListener('click',()=>{
    retireSameTime();retireGap();closeTune();
    if(playing){endPlay();note('transport-status','');return;}
    if(dirty||!clock)return;
    if(q.ended)setFrame('0');
    note('transport-status','');
    beginAfterPresentation=presented!==q||!canPresent();
    const start=beginAfterPresentation||clock.start(performance.now(),q.timeExact)?.ok;
    if(!start){note('transport-status','未能启动播放。可直接查看模型时刻。');return;}
    playing=true;locks();frame=requestAnimationFrame(tick);
  });
  g('reset').addEventListener('click',()=>{closeTune();resetFrame();});
  g('log').addEventListener('toggle',()=>{if(g('log').open)paint();});
  g('contact').addEventListener('click',()=>{
    if(dirty)return;
    closeTune();
    // Explicit seek, not inferred from rounded values or a fixed frame.
    // The planning probe is never added to the time history or journal.
    endPlay(false);
    const limit=C.solve(q.paramsExact,String(C.constants.maxTime));
    const target=limit.collision?.timeExact??limit.timeExact;
    note('transport-status','');setFrame(target);
  });
  g('step').addEventListener('click',()=>{
    closeTune();endPlay(false);note('transport-status','');setFrame(advanceTenth(q.timeExact));
  });
  g('scrub').addEventListener('input',e=>{
    retireSameTime();endPlay(false);note('transport-status','');
    const {value,max}=e.target,upper=Number(max),requested=Number(value);
    // Native range endpoints can serialize at 15 significant digits even
    // when the markup max has more. Only this range uses that endpoint bin;
    // the separate exact-time form must accept intentionally smaller values.
    const atUpper=value===max||(upper>0&&(requested===upper||requested===Number(upper.toPrecision(15))));
    const raw=atUpper?furthest:value;
    // Keep the native thumb's latest intent for the next key/input. The pose,
    // clock readout, observed limit and journal still wait for the drawn frame.
    setFrame(raw);
  });
  g('exact-time').addEventListener('input',()=>{timeDraft=true;retireSameTime(true);});
  const go=g('go');let goPress=null,goKey=null;
  const goToken=()=>({offer:sameTimeOffer,owner:q,epoch:sameTimeEpoch,ready:sameTimeReady()});
  const sameGo=(a,z)=>!!a&&a.ready&&z.ready&&a.offer===z.offer&&a.owner===z.owner&&a.epoch===z.epoch;
  const plainGo=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
  const retireGo=()=>{if(goPress)goPress.valid=false;if(goKey)goKey.valid=false;};
  go.addEventListener('pointerdown',e=>{
    goKey=null;goPress={...goToken(),id:e.pointerId,kind:e.pointerType,t:e.timeStamp,ended:false,
      valid:e.isPrimary===true&&e.button===0&&e.buttons===1&&Number.isFinite(e.timeStamp)&&plainGo(e)};
  });
  go.addEventListener('pointerup',e=>{
    if(!goPress)return;
    goPress.ended=goPress.id===e.pointerId&&goPress.kind===e.pointerType&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
      Number.isFinite(e.timeStamp)&&e.timeStamp>=goPress.t&&plainGo(e)&&go.contains(document.elementFromPoint?.(e.clientX,e.clientY));
  });
  go.addEventListener('pointercancel',retireGo);go.addEventListener('blur',retireGo);
  go.addEventListener('pointerleave',()=>{if(!goPress?.ended)retireGo();});
  go.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;goPress=null;goKey={...goToken(),valid:!e.repeat&&plainGo(e)};if(sameTimeOffer&&!goKey.valid)e.preventDefault();});
  go.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' '){const k=goKey;setTimeout(()=>{if(goKey===k)goKey=null;},0);}});
  go.addEventListener('click',e=>{
    const current=goToken(),p=goPress,k=goKey,physical=(e.detail??0)>0||!!e.pointerType;goPress=goKey=null;
    // Leave the original manual time-form submission alone. Only a new
    // comparison role or a press leased to that old role needs this guard.
    if(!current.offer&&!p?.offer&&!k?.offer)return;
    if(!current.ready||!plainGo(e)||(e.detail??0)>1||
       (physical&&(!p?.valid||!p.ended||!sameGo(p,current)))||
       (!physical&&p&&(!p.valid||!p.ended||!sameGo(p,current)))||
       (!physical&&k&&(!k.valid||!sameGo(k,current))))e.preventDefault();
  });
  document.addEventListener('pointerdown',()=>{sameTimeEpoch++;},true);
  g('time-form').addEventListener('submit',e=>{
    e.preventDefault();const input=g('exact-time'),raw=input.value.trim();
    if(sameTimeOffer&&(!sameTimeReady()||raw!==sameTimeOffer.time)){retireSameTime(true);locks();return;}
    closeTune();endPlay(false);
    if(setFrame(raw)){input.value=q.timeExact;timeDraft=false;note('transport-status','');}
    else {paint();input.value=raw;input.focus();}
  });
  for(const id of Object.values(inputs))g(id).addEventListener('input',()=>{
    closeTune();const first=!dirty;
    g(id).removeAttribute('aria-invalid');
    retireSameTime();retireGap();endPlay(false);dirty=true;note('params-status','条件尚未应用，画面保留上一轮。');
    note('transport-status','');if(first)paint();else locks();
    g('error').hidden=true;note('error','');
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();closeTune();const ok=setParams(Object.fromEntries(Object.entries(inputs).map(([k,id])=>[k,g(id).value])),'已应用条件，从起点观察。');
    if(ok&&window.matchMedia?.('(max-width:900px)').matches){
      g('play').focus({preventScroll:true});viewport.closest('.theater').scrollIntoView?.({block:'start'});
    }
  });
  g('home').addEventListener('click',()=>{closeTune();setParams(C.defaults,'已恢复示例。手记仍保留。');});
  for(const a of ['0','1'])g('e'+a).addEventListener('click',()=>{
    const previous=previousComparisonTime(a);closeTune();
    if(setParams({...q.paramsExact,e:a},'只改变了恢复系数。')&&previous){
      const shortTime=previous.time.length<=18?previous.time:'约 '+f(previous.number,previous.time),
        shortE=previous.oldE.length<=10?previous.oldE:'≈'+String(Number(previous.eNumber.toPrecision(5)));
      sameTimeOffer={owner:q,time:previous.time,shortTime,shown:false,message:'已回到起点；可同刻查看原 e '+shortE+' 的 '+shortTime+' s。'};
      syncSameTime();
    }
  });
  for(const r of document.querySelectorAll('[name=cc-prediction]'))r.addEventListener('change',()=>{
    guess=r.value;checked=false;note('evidence-status','');paint();
  });
  g('store').addEventListener('click',()=>{
    if(!canStore()){g('store').disabled=true;return;}
    const key=JSON.stringify(q.paramsExact);
    if(records.some(x=>JSON.stringify(x.paramsExact)===key)){note('evidence-status','相同发车条件和 e 的碰撞已存过。');return;}
    const full=records.length>=20;
    records=[...records.slice(-19),q];
    note('evidence-status',full?'已存这次实际看到的碰前与碰后，已替换最早一笔。':
      records.length===20?'已存这次实际看到的碰前与碰后。再保存新条件将替换最早一笔。':'已存这次实际看到的碰前与碰后。');paint();
  });
  g('clear').addEventListener('click',()=>{records=[];checked=false;note('evidence-status','已清空手记。');paint();});
  g('check').addEventListener('click',()=>{
    checked=!!guess&&!dirty&&!!E?.canCheck?.(q,records);
    note('evidence-status',checked?'已核对。比一比总动量和总动能。':'请保持发车条件相同，分别存好 e = 0、e = 1 时观察到的碰撞。');paint();
  });
  g('vector-kind').addEventListener('click',()=>{
    if(!stage||document.hidden||gapPageAway||presented!==q||!stage.vectorPresented?.(q,vectorKind))return;
    retireCartView();vectorKind=vectorKind==='velocity'?'momentum':'velocity';
    // This is only a view choice, not a new trial or a reset of its clock.
    g('vector-kind').disabled=true;drawSoon();
  });
  g('framing').addEventListener('click',()=>{
    retireCartView();framing=framing==='focus'?'track':'focus';g('framing').setAttribute('aria-pressed',String(framing==='track'));
    note('framing',framing==='track'?'近景':'全轨');drawSoon();
  });
  for(const id of views)g(id).addEventListener('click',()=>{
    if(!stage)return;
    orbit?.cancel?.();if(view!==id)retireCartView();view=id;views.forEach(x=>g(x).setAttribute('aria-pressed',String(view===x)));
    turns.forEach(t=>g(t).disabled=view!=='orbit');drawSoon();
  });
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{orbit?.cancel?.();retireCartView();camera={...initial};drawSoon();});
  function presentation(hide){retireCartView();lab.dataset.presentation=String(hide);g('full-tools').setAttribute('aria-pressed',String(!hide));note('full-tools',hide?'显示参数':'隐藏参数');drawSoon();}
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}catch(_){fullFrom=null;note('full-status','这个窗口不能全屏，可直接投屏。');}});
  g('full-tools').addEventListener('click',()=>{
    if(dirty){g('apply').focus();return;}
    const hide=lab.dataset.presentation!=='true';
    presentation(hide);
    if(!hide&&window.matchMedia?.('(max-width:900px)').matches)g('mass-a').focus();
  });
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const a=document.fullscreenElement===lab;g('exit').hidden=!a;g('full-tools').hidden=!a;presentation(a&&!dirty);
    if(a)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();fallback();paint();
  });
  canvas.addEventListener('webglcontextrestored',()=>{mountScene();paint();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){retireCartView();endKnobPress(undefined,true);presented=null;massSwapEpoch++;syncMassSwap();g('store').disabled=true;if(playing)endPlay(false);}
    else paint();
  });
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>{retireSameTime();drawSoon();});
    for(const surface of [viewport,canvas,flatTrack])observer.observe(surface);
  }else window.addEventListener('resize',()=>{retireSameTime();drawSoon();});
  setParams(C.defaults);
})();
