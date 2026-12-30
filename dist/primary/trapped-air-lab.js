(() => {
  'use strict';
  const C=globalThis.TrappedAirCore,S=globalThis.TrappedAirStage,E=globalThis.TrappedAirEvidence,Orbit=globalThis.ReactionRateOrbit;
  const g=id=>document.getElementById('ta-'+id),lab=g('lab'),canvas=g('canvas'), viewport=g('viewport');
  const fields={height:'height',diameter:'diameter',pressure:'pressure','exact-depth':'depth'};
  const views=['orbit','front','top'],turns=['yaw','pitch','view-reset'].map(g);
  const canvasNames={orbit:canvas.getAttribute('aria-label'),
    front:'倒扣杯和水箱，固定平视。选择「自由 3D」后可环视。',
    top:'倒扣杯和水箱，固定俯视。选择「自由 3D」后可环视。'};
  const starter=Object.freeze({azimuth:346,elevation:23,zoom:1,allowCrop:false});
  const nf=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}), format=x=>x>0&&x<.001?'<0.001':nf.format(x);
  let q=C?.solve({...C.defaults,depth:0}), stage=null,camera={...starter},view='orbit',mode='sealed',raf=0,fullFrom=null,paperFocus=false,waterFocus=false;
  let parkedStage=null,lossEpoch=0,restoredEpoch=-1,orbit=null;
  let dirty=false,checked=false,prediction=null,records=[],depthGrip=null,suppressDepthOrbit=false,resetAfterDraft=false;
  let stockMode=false,stockPress=null,stockEpoch=0,stockAway=false;
  const seen=new Set();

  function syncTopTool(){
    const top=g('top'),front=g('front'),available=view==='top'&&stage?.canPaperFocus?.()===true,
      nearWater=view==='front'&&stage?.canWaterFocus?.()===true;
    if(!available)paperFocus=false;
    if(!nearWater)waterFocus=false;
    const text=paperFocus?'回俯视':available?'看纸片':'俯视',
      label=paperFocus?'返回原整箱俯视':available?'近看真实杯顶纸片':'从上面看',
      frontText=waterFocus?'回平视':nearWater?'看杯口':'平视',
      frontLabel=waterFocus?'返回原整器具平视':nearWater?'近看杯口附近水线':'平视水线',
      sceneLabel=paperFocus?'同一倒扣杯的杯顶纸片近看，甲乙共用尺度；回俯视返回原视图。':
        waterFocus?'同一杯口局部，甲乙共用尺度；通气时杯内水线可能在窗外。回平视或 Esc 返回，深度仍可用滑条调节。':canvasNames[view];
    if(top.textContent!==text)top.textContent=text;
    if(top.getAttribute('aria-label')!==label)top.setAttribute('aria-label',label);
    if(front.textContent!==frontText)front.textContent=frontText;
    if(front.getAttribute('aria-label')!==frontLabel)front.setAttribute('aria-label',frontLabel);
    if(canvas.getAttribute('aria-label')!==sceneLabel)canvas.setAttribute('aria-label',sceneLabel);
  }
  function showCurrentSection(){
    if(stage||!q?.ok)return;
    const source=g('evidence').querySelector('[data-tae-slot="diagram"]'), front=g('fallback-diagram');
    // Reuse the identical section that the evidence view just rendered.
    if(source&&front.innerHTML!==source.innerHTML)front.innerHTML=source.innerHTML;
  }
  function fallback(reason='平面剖面；仍可改变杯口深度。',keep=false){
    const focus=document.activeElement;
    retireStock();stopDepthGrip(false);
    if(raf){cancelAnimationFrame(raf);raf=0;}
    orbit?.cancel();
    if(keep){if(stage)parkedStage=stage;}
    else{stage?.destroy?.();if(parkedStage!==stage)parkedStage?.destroy?.();parkedStage=null;restoredEpoch=-1;}
    stage=null;canvas.hidden=true;g('fallback').hidden=false;syncStock();
    viewport.dataset.renderMode='2d';g('fallback-message').textContent=reason;
    [...views.map(g),...turns,g('mode')].forEach(b=>{b.disabled=true;});g('angle').textContent='';
    if(focus===canvas||focus?.closest?.('.view-tools'))g('depth').focus?.({preventScroll:true});
    showCurrentSection();
  }
  if(!q?.ok){fallback('未能载入倒扣杯模型，请重新加载页面。');for(const el of lab.querySelectorAll('input,button,select'))el.disabled=true;return;}
  try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Trapped-air stage initialization failed.',err);}
  if(!stage)fallback();else viewport.dataset.renderMode='3d';

  const cards=[['sealed','空气出不去'],['open','空气能出去']].map(([key,title])=>{
    const card=document.createElement('article'),label=document.createElement('strong'),read=document.createElement('span'),
      air=document.createElement('small'),pressure=document.createElement('small'),paper=document.createElement('small');
    label.textContent=title;read.className='local-time';air.className='air-value';pressure.className='air-pressure';paper.className='paper-state';
    card.append(label,read,air,pressure,paper);g('overview').append(card);return{key,card,read,air,pressure,paper};
  });
  function noteStatus(text){if(g('evidence-status').textContent!==text)g('evidence-status').textContent=text;}
  function error(str,field){
    const out=g('error');out.hidden=!str;out.textContent=str||'';
    if(field){g(field).setAttribute('aria-invalid','true');g(field).focus();}
  }
  function clear(){
    error('');
    for(const f of Object.keys(fields))g(f).removeAttribute('aria-invalid');
  }
  function fill(){
    for(const f of Object.keys(fields))g(f).value=q.paramsExact[fields[f]];
  }
  function restoredContext(){
    for(const kind of ['webgl2','webgl','experimental-webgl'])try{
      const gl=canvas.getContext?.(kind);if(typeof gl?.isContextLost==='function')return gl;
    }catch(_){}return null;
  }
  function resumeStage(){
    if(!parkedStage||restoredEpoch!==lossEpoch||document.hidden)return;
    const gl=restoredContext(),epoch=lossEpoch,held=parkedStage;
    if(!gl||gl.isContextLost())return;
    // The fallback remains authoritative until a fresh, visible physical
    // frame has painted the latest conditions and the original view.
    canvas.hidden=false;
    const rect=canvas.getBoundingClientRect();
    if(!(rect.width>1&&rect.height>1&&canvas.clientWidth>1&&canvas.clientHeight>1)){canvas.hidden=true;return;}
    let valid=false;
    try{valid=held.render({solution:q,camera,view,mode,showRelease:false,paperFocus,waterFocus})!==false;}catch(_){}
    if(epoch!==lossEpoch||gl.isContextLost()){canvas.hidden=true;return;}
    if(!valid){fallback();return;}
    if([canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].some(x=>Number.isFinite(x)&&x<=1)){canvas.hidden=true;return;}
    stage=held;parkedStage=null;restoredEpoch=-1;g('fallback').hidden=true;viewport.dataset.renderMode='3d';syncTopTool();
    [...views.map(g),g('mode')].forEach(n=>{n.disabled=false;});turns.forEach(n=>{n.disabled=view!=='orbit';});
    const deg=n=>Math.round((n+360)%360)%360;
    g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
  }
  function paintStage(){
    if(document.hidden){stopDepthGrip(false);return;}
    if(!stage){resumeStage();syncStock();return;}
    try{
      if(depthGrip&&!sameDepthSurface())stopDepthGrip(false);
      if(stage.render({solution:q,camera,view,mode,showRelease:false,holdDepthFrame:!!depthGrip,paperFocus,waterFocus,stockMode})===false){fallback();return;}
      if(stockMode){
        if(!stage.stockReady(q)){retireStock();g('params-status').textContent='备杯画面未准备好，保留原杯。';sceneSoon();return;}
        if(stockPress&&stage.stockPick(q,stockPress.x,stockPress.y)?.key!==stockPress.key)releaseStock();
        syncStock();return;
      }
      syncTopTool();syncStock();
      if(depthGrip&&!stage.depthPresented?.(q)){fallback('3D 暂时中断；平面剖面仍可观察。');return;}
      // Keep the last legal sample if this specific held index vanished.
      // A valid scene is refit normally, without a fictitious 2D failure.
      if(depthGrip&&!stage.depthGripPresented?.(q,depthGrip.basis.target)){stopDepthGrip();return;}
      const deg=n=>Math.round((n+360)%360)%360;
      g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Trapped-air stage render failed.',err);fallback();}
  }
  function sceneSoon(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;paintStage();});}
  function canJudge(){return E?.canCheck?.(q)??(q.open.topContact&&!q.sealed.topContact);}
  function evidence(){E?.render?.(g('evidence'),{solution:q,records,prediction,checked,showMethod:false});showCurrentSection();}
  function locks(){
    const home=g('home'),label=dirty?'还原条件':'重做',aria=dirty?'还原未应用条件':'恢复示例';
    if(home.textContent!==label)home.textContent=label;
    if(home.getAttribute('aria-label')!==aria)home.setAttribute('aria-label',aria);
    for(const id of ['depth','outside','shallow','deep'])g(id).disabled=stockMode||dirty||!!depthGrip;
    g('check').disabled=stockMode||dirty||!!depthGrip||!prediction;
    g('store').disabled=stockMode||dirty||!!depthGrip||records.length>=24;g('clear').disabled=!records.length;syncStock();
  }
  function render(){
    for(const x of cards){
      const a=q[x.key],h=format(a.waterHeight);
      x.card.dataset.wet=String(a.topContact);
      x.read.textContent=a.topContact?'水达到杯顶':h===format(q.params.height)?'水线还不到杯顶':'杯内水高 '+h+' cm';
      x.air.textContent='剩余空气 '+format(a.airVolume)+' mL';
      // A filled vented cup has no gas to read, not a zero absolute pressure.
      x.pressure.textContent='杯内气压 '+(a.airPressure===null?'—（无空气）':format(a.airPressure)+' kPa');
      x.paper.textContent=a.topContact?'纸片正触水':'纸片未触水';
    }
    const now=g('now'),input=g('depth');
    const raw=format(q.params.depth);
    const value=q.paramsExact.depth!==q.paramsExact.height&&raw===format(q.params.height)?'接近杯顶深度':raw+' cm';
    now.value=value;now.textContent=value;now.dataset.exactDepth=q.paramsExact.depth;
    input.value=String(q.params.depth);input.setAttribute('aria-valuetext',value);
    evidence();sceneSoon();
  }
  const key=s=>Object.values(s.paramsExact).join('|');
  function apply(next,entry,fromGrip=false){
    if(stockMode)retireStock();
    if(!fromGrip)stopDepthGrip();
    const candidate=C.solve(next);
    if(!candidate.ok){
      const id=Object.keys(fields).find(k=>fields[k]===candidate.field);
      if(id){g('error').closest('details')?.setAttribute('open','');}
      error(candidate.message,id);render();return false;
    }
    return install(candidate,entry);
  }
  function install(candidate,entry){
    const changed=key(q)!==key(candidate);
    q=candidate;dirty=false;clear();fill();
    if(changed){checked=false;noteStatus('');}
    g('params-status').textContent=entry?'已应用；两组使用相同尺寸和深度。':'';
    locks();render();return true;
  }
  for(const id of Object.keys(fields))g(id).addEventListener('input',()=>{
    if(stockMode){retireStock();sceneSoon();}
    stopDepthGrip();dirty=true;clear();g('params-status').textContent='条件还没应用，画面保留上一组。';locks();
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();apply(Object.fromEntries(Object.entries(fields).map(([id,n])=>[n,g(id).value])),true);
  });
  g('depth').addEventListener('input',e=>{if(!dirty)apply({...q.paramsExact,depth:e.target.value},false);});
  g('depth').addEventListener('keydown',e=>{
    if(dirty||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const direction=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0;
    if(!direction)return;
    // The range itself is on a tenth-centimetre grid; exact input is not.
    // Do not take a whole native step from a rounded thumb and skip the
    // adjacent grid point, especially the exact cup-roof contact depth.
    // Inspect the canonical decimal text so sub-double differences survive.
    const parts=/^(\d+)(?:\.(\d+))?$/.exec(q.paramsExact.depth);
    const fraction=parts?.[2]||'';
    if(!parts||!/[1-9]/.test(fraction.slice(1)))return;
    const below=Number(parts[1])*10+Number(fraction[0]||0);
    const nearest=below+(direction>0?1:0);
    e.preventDefault();apply({...q.paramsExact,depth:String(nearest/10)},false);
  });
  g('outside').addEventListener('click',()=>apply({...q.paramsExact,depth:'0'},false));
  g('shallow').addEventListener('click',()=>apply({...q.paramsExact,depth:String(q.params.height/2)},false));
  g('deep').addEventListener('click',()=>{
    // Preserve the exact cup height's decimal fraction: the roof is 4 cm
    // below the surface, not a floating-point neighbor of that condition.
    const [whole,fraction]=q.paramsExact.height.split('.');
    apply({...q.paramsExact,depth:String(Number(whole)+4)+(fraction?'.'+fraction:'')},false);
  });
  g('home').addEventListener('keydown',e=>{if(resetAfterDraft&&e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();});
  g('home').addEventListener('click',e=>{
    if(dirty){
      // Discard only the form draft; keep the already presented cups and evidence.
      resetAfterDraft=true;install(q,false);g('params-status').textContent='已还原当前条件。';return;
    }
    if(resetAfterDraft&&e.detail>1)return;
    resetAfterDraft=false;apply({...C.defaults,depth:0},true);
  });
  g('mode').addEventListener('change',e=>{if(stockMode)retireStock();stopDepthGrip();mode=e.target.value;sceneSoon();});
  for(const el of document.querySelectorAll('[name=ta-prediction]'))el.addEventListener('change',()=>{
    prediction=el.value;checked=false;noteStatus('');locks();evidence();
  });
  g('check').addEventListener('click',()=>{
    if(stockMode||!prediction||dirty||depthGrip)return;
    checked=canJudge();
    noteStatus(checked?'已核对。看两组杯顶的纸片和杯内还剩的空气。':'杯口再下压，直到杯顶至少到外水面，再核对这个题。');
    evidence();
  });
  g('store').addEventListener('click',()=>{
    if(stockMode||dirty||depthGrip)return;
    const k=key(q);
    if(seen.has(k)||records.length>=24){noteStatus('这组条件已经存过，或手记已满。');return;}
    seen.add(k);records=[...records,q];noteStatus('已存同一杯尺寸和深度下的两组读数。');locks();evidence();
  });
  g('clear').addEventListener('click',()=>{seen.clear();records=[];noteStatus('已清空手记。');locks();evidence();});

  function syncStock(){
    const b=g('stock');if(!b)return;
    b.hidden=!stage?.stockPick;
    b.disabled=!stage||dirty||!!depthGrip||q.params.depth!==0||stockAway;
    b.textContent=stockMode?'返回倒扣杯':'选备杯';
    g('orbit').textContent=stockMode?'返回倒扣杯':'自由 3D';
    if(stockMode){
      g('angle').textContent='备杯 · 内高×内径（cm）';
      canvas.setAttribute('aria-label','虚拟备杯台，点实际玻璃杯或对应实体尺寸牌；返回可取消。');
      for(const b of turns)b.disabled=true;
    }else turns.forEach(b=>{b.disabled=view!=='orbit'||!stage;});
  }
  function releaseStock(){
    const id=stockPress?.id;stockPress=null;
    if(id!==undefined)try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function retireStock(){
    stockEpoch++;releaseStock();
    if(!stockMode)return;
    stockMode=false;syncStock();
    for(const id of ['depth','outside','shallow','deep'])g(id).disabled=dirty||!!depthGrip;
    g('check').disabled=dirty||!!depthGrip||!prediction;
    g('store').disabled=dirty||!!depthGrip||records.length>=24;
    syncTopTool();
  }
  const validStock=()=>stockMode&&!dirty&&!depthGrip&&stage&&!stockAway&&!document.hidden&&!canvas.hidden&&q.params.depth===0;
  g('stock')?.addEventListener('click',()=>{
    if(stockMode){retireStock();sceneSoon();return;}
    if(!stage?.stockPick||stockAway||document.hidden||dirty||depthGrip||raf||q.params.depth!==0||!stage.depthPresented(q))return;
    orbit?.cancel();stockMode=true;locks();sceneSoon();
    canvas.focus?.({preventScroll:true});canvas.scrollIntoView?.({block:'nearest'});
  });
  function stockDown(e){
    if(stockPress){if(stockPress.id!==e.pointerId)releaseStock();return;}
    if(!validStock()||raf||e.isPrimary!==true||e.button!==0||e.ctrlKey||
        !['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||
        (e.pointerType!=='touch'&&e.buttons!==1)||!Number.isFinite(e.timeStamp))return;
    const s=stage.stockPick(q,e.clientX,e.clientY);if(!s)return;
    try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId))return;}catch(_){return;}
    const b=canvas.getBoundingClientRect();
    stockPress={id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,q,stage,mode,camera,epoch:stockEpoch,key:s.key,
      x:e.clientX,y:e.clientY,rect:{left:b.left,top:b.top,width:b.width,height:b.height}};
    e.preventDefault?.();
  }
  function stockOwn(e,end=false){
    const t=stockPress,b=canvas.getBoundingClientRect(),a=e.getCoalescedEvents?.()??[];
    if(!t||!validStock()||raf||t.stage!==stage||t.q!==q||t.mode!==mode||t.camera!==camera||t.epoch!==stockEpoch||
      !canvas.hasPointerCapture?.(t.id)||!['left','top','width','height'].every(k=>b[k]===t.rect[k]))return false;
    const sample=(p,last)=>p.pointerId===t.id&&p.pointerType===t.kind&&p.isPrimary===true&&!p.ctrlKey&&
      Number.isFinite(p.timeStamp)&&p.timeStamp>=t.stamp&&Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&
      Math.hypot(p.clientX-t.x,p.clientY-t.y)<=9&&(t.kind==='touch'||p.buttons===(last&&end?0:1))&&
      (p.button===-1||p.button===0);
    return a.every(x=>sample(x,false))&&sample(e,true)&&stage.stockPick(q,t.x,t.y)?.key===t.key&&
      stage.stockPick(q,e.clientX,e.clientY)?.key===t.key;
  }
  function stockUp(e){
    if(stockPress?.id!==e.pointerId)return;
    const valid=stockOwn(e,true),t=stockPress,ticket=valid?stage.stockPick(q,e.clientX,e.clientY):null;
    releaseStock();if(!valid||ticket?.key!==t.key)return;
    const previous=q,candidate=C.solve({...previous.paramsExact,height:String(ticket.height),diameter:String(ticket.diameter)});
    const tx=stage.stockBegin(ticket,previous,candidate,mode);if(!tx)return;
    retireStock();let committed=false;
    try{
      committed=stage.render({solution:candidate,camera,view,mode,showRelease:false,paperFocus,waterFocus,stockMode:false})!==false&&
        tx.verified()&&tx.commit();
    }catch(_){}
    if(committed){install(candidate,true);g('params-status').textContent='已换备杯；甲乙共用相同内高和内径，原气压保留。';}
    else{
      tx.rollback();
      try{stage.render({solution:previous,camera,view,mode,showRelease:false,paperFocus,waterFocus,stockMode:false});}catch(_){}
      g('params-status').textContent='备杯未换入，保留原条件。';sceneSoon();
    }
    e.preventDefault?.();
  }
  function stopDepthGrip(refit=true){
    if(!depthGrip)return;
    const id=depthGrip.id;depthGrip=null;
    try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture?.(id);}catch(_){}
    if(canvas.style)canvas.style.cursor='';
    locks();if(refit)sceneSoon();
  }
  function sameDepthSurface(){
    if(!depthGrip||!stage||stage!==depthGrip.stage||document.hidden||canvas.hidden||dirty||
      view!==depthGrip.view||mode!==depthGrip.mode||camera!==depthGrip.camera||
      canvas.clientWidth!==depthGrip.clientWidth||canvas.clientHeight!==depthGrip.clientHeight)return false;
    const rect=canvas.getBoundingClientRect();
    return ['left','top','width','height'].every(k=>Math.abs(rect[k]-depthGrip.rect[k])<.1);
  }
  const buttonDevice=kind=>kind==='mouse'||kind==='pen';
  const depthOwner=(d,e)=>!!d&&d.id===e.pointerId&&
    (!e.pointerType||d.kind===e.pointerType)&&
    !(Number.isFinite(d.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<d.stamp);
  // Place these handlers before the shared orbit controller. A verified
  // hardware grip leases the pointer/scale; everywhere else still orbits.
  canvas.addEventListener('pointerdown',e=>{
    if(stockMode){stockDown(e);return;}
    if(depthGrip?.kind==='touch'&&e.pointerType==='touch'&&Number.isFinite(e.pointerId)&&
      e.pointerId!==depthGrip.id&&e.button===0){
      // The second contact retires the depth tool, retaining only the already
      // committed depth. Do not reinterpret this very contact as a fresh
      // single-finger orbit; ordinary new free-view gestures still work.
      suppressDepthOrbit=true;
      queueMicrotask(()=>{suppressDepthOrbit=false;});
      stopDepthGrip();
      e.preventDefault?.();
      return;
    }
    if(depthGrip||dirty||!stage||raf||document.hidden||view==='top'||waterFocus||
      e.isPrimary!==true||e.button!==0||e.ctrlKey||!Number.isFinite(e.pointerId)||(e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp)))return;
    const basis=stage.depthGrip?.(q,e.clientX,e.clientY);
    if(!basis)return;
    if(buttonDevice(e.pointerType)&&e.buttons!==1){
      // This contact reached the actual instrument, not the empty orbit.
      // A rejected mixed start must not become a different camera gesture.
      suppressDepthOrbit=true;
      queueMicrotask(()=>{suppressDepthOrbit=false;});
      e.preventDefault?.();
      return;
    }
    orbit?.cancel();
    try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId))return;}catch(_){return;}
    const rect=canvas.getBoundingClientRect();
    depthGrip={id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,lastStamp:Number.isFinite(e.timeStamp)?e.timeStamp:null,stage,view,mode,camera,rect,
      clientWidth:canvas.clientWidth,clientHeight:canvas.clientHeight,
      start:q.params.depth,startExact:q.paramsExact.depth,x:e.clientX,y:e.clientY,basis,moved:false};
    if(canvas.style)canvas.style.cursor='ns-resize';
    locks();e.preventDefault?.();
  });
  // A coalesced delivery still contains the real path of this held index.
  // Decide the first over-slop direction in sample order, but only apply
  // the final position. Never replay an already committed sample backwards.
  function depthPath(d,e){
    const end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
    if(e.timeStamp!==undefined&&end===null)return null;
    if(end!==null&&d.lastStamp!==null&&end<d.lastStamp)return false;
    let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){return null;}
    if(!Array.isArray(history)||history.length&&end===null)return null;
    let prior=-Infinity;
    const trail=[];
    for(const s of history){
      if(!s||s.pointerId!==d.id||s.pointerType!==d.kind||s.isPrimary!==true||
        s.buttons!==1||(s.button!==-1&&s.button!==0)||
        ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<prior||s.timeStamp>end)return null;
      prior=s.timeStamp;
      if(d.lastStamp===null||prior>=d.lastStamp)trail.push(s);
    }
    trail.push(e);
    let moved=d.moved;
    const {dx,dy,norm}=d.basis;
    for(const s of trail){
      if(moved)break;
      const x=s.clientX-d.x,y=s.clientY-d.y;
      if(Math.hypot(x,y)<(d.kind==='touch'?6:3))continue;
      const axial=(x*dx+y*dy)/norm,across=(x*dy-y*dx)/norm;
      if(Math.abs(axial)<Math.abs(across))return null;
      moved=true;
    }
    if(end!==null)d.lastStamp=end;
    d.moved=moved;
    return true;
  }
  function moveDepthGrip(e,endpoint=false){
    if(!depthGrip){
      if(!endpoint&&e.pointerType==='mouse'&&!e.buttons&&canvas.style)
        canvas.style.cursor=(!dirty&&!raf&&view!=='top'&&!waterFocus&&stage?.depthGrip?.(q,e.clientX,e.clientY))?'ns-resize':'';
      return;
    }
    const d=depthGrip;if(!depthOwner(d,e))return;
    // A mixed or non-primary button contact is not a new depth sample.
    // Retire the grip without rolling back its earlier valid movements.
    const wrongButtons=buttonDevice(d.kind)&&(endpoint?
      e.button!==0||e.buttons!==0:
      e.buttons!==1||(Number.isFinite(e.button)&&e.button!==-1&&e.button!==0));
    if(e.isPrimary!==true||e.pointerType!==d.kind||wrongButtons||!sameDepthSurface()||
      !stage.depthPresented?.(q)||!stage.depthGripPresented?.(q,d.basis.target)||!canvas.hasPointerCapture?.(d.id)||
      !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)){stopDepthGrip();return;}
    const path=depthPath(d,e);
    if(path===null){stopDepthGrip();return;}
    if(path===false||!d.moved)return;
    const x=e.clientX-d.x,y=e.clientY-d.y,{dx,dy,norm}=d.basis,
      axial=(x*dx+y*dy)/norm;
    const depth=Math.max(0,Math.min(45,Math.round((d.start+axial/norm)*10)/10));
    // Returning to this held contact's original screen point restores the
    // original exact condition, not the nearest tenth-centimetre mark.
    const returned=x===0&&y===0,nextDepth=returned?d.startExact:String(depth);
    if((returned?nextDepth!==q.paramsExact.depth:depth!==q.params.depth)&&apply({...q.paramsExact,depth:nextDepth},false,true)){
      // Keep named readouts and the measured geometry in the same frame.
      if(raf){cancelAnimationFrame(raf);raf=0;}paintStage();
    }
    e.preventDefault?.();
  }
  canvas.addEventListener('pointermove',e=>{if(stockMode){if(stockPress?.id===e.pointerId&&!stockOwn(e))releaseStock();return;}moveDepthGrip(e);});
  canvas.addEventListener('pointerup',e=>{if(stockMode){stockUp(e);return;}if(depthOwner(depthGrip,e)){moveDepthGrip(e,true);stopDepthGrip();}});
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(stockMode){if(stockPress?.id===e.pointerId)releaseStock();return;}
    if(depthOwner(depthGrip,e))stopDepthGrip();
  });
  canvas.addEventListener('pointerleave',()=>{if(!depthGrip&&canvas.style)canvas.style.cursor='';});
  window.addEventListener('blur',()=>{releaseStock();stopDepthGrip();});
  window.addEventListener('pagehide',()=>{if(stockMode){stockAway=true;retireStock();syncStock();}});
  window.addEventListener('pageshow',()=>{if(stockAway){stockAway=false;syncStock();sceneSoon();}});
  orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,onCamera(n){camera=n;sceneSoon();},enabled:()=>!!stage&&view==='orbit'&&!depthGrip&&!suppressDepthOrbit&&!stockMode});
  for(const name of views)g(name).addEventListener('click',()=>{
    if(stockMode){retireStock();if(name==='orbit'){sceneSoon();return;}}
    stopDepthGrip();orbit?.cancel();
    if(name==='top'&&view==='top'){
      if(paperFocus)paperFocus=false;
      else if(g('top').textContent==='看纸片'&&stage?.canPaperFocus?.()===true)paperFocus=true;
    }else if(name==='front'&&view==='front'){
      if(waterFocus)waterFocus=false;
      else if(!raf&&g('front').textContent==='看杯口'&&stage?.canWaterFocus?.()===true)waterFocus=true;
    }else{view=name;paperFocus=false;waterFocus=false;}
    // Paint the original complete view before offering its explicit close view.
    if(view==='orbit')syncTopTool();
    else if(view==='front'&&g('top').textContent!=='俯视'){
      g('top').textContent='俯视';g('top').setAttribute('aria-label','从上面看');
    }else if(view==='top'&&g('front').textContent!=='平视'){
      g('front').textContent='平视';g('front').setAttribute('aria-label','平视水线');
    }
    if(!paperFocus&&!waterFocus&&canvas.getAttribute('aria-label')!==canvasNames[view])canvas.setAttribute('aria-label',canvasNames[view]);
    views.forEach(v=>g(v).setAttribute('aria-pressed',String(view===v)));turns.forEach(b=>{b.disabled=view!=='orbit';});sceneSoon();
  });
  for(const n of [canvas,g('front')])n.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&stockMode){e.preventDefault?.();retireStock();sceneSoon();return;}
    if(e.key==='Escape'&&waterFocus){e.preventDefault?.();waterFocus=false;sceneSoon();}
  });
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{if(stockMode)retireStock();stopDepthGrip();orbit?.cancel();camera={...starter};sceneSoon();});
  canvas.addEventListener('webglcontextlost',e=>{
    if(!stage&&!parkedStage)return;
    e.preventDefault();lossEpoch++;restoredEpoch=-1;fallback('3D 暂时中断；平面剖面仍可观察。',true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!parkedStage)return;restoredEpoch=lossEpoch;sceneSoon();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stockMode)retireStock();stopDepthGrip(false);orbit?.cancel();}else sceneSoon();});
  if(typeof ResizeObserver==='function')new ResizeObserver(sceneSoon).observe(viewport);else window.addEventListener('resize',sceneSoon);
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){g('full-status').textContent='当前窗口不能全屏，仍可直接投屏。';}});
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    if(stockMode)retireStock();stopDepthGrip();const here=document.fullscreenElement===lab;g('exit').hidden=!here;
    if(here)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}sceneSoon();
  });
  fill();locks();render();
})();
