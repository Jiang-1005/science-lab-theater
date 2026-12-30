(() => {
  'use strict';
  const {LeafLightCore:C,LeafLightStage:G,LeafLightEvidence:E}=globalThis;
  const ids='leaf-canvas leaf-viewport leaf-diagram view-tools shade-offset offset-value shade-angle angle-value start-condition source-mode reveal-evidence reset-leaf readout-a readout-b leaf-verdict view-front view-top zoom-out zoom-in controls-more'.split(' ');
  const d=Object.fromEntries(ids.map(k=>[k,document.getElementById(k)]));
  const canvas=d['leaf-canvas'],viewport=d['leaf-viewport'],diagram=d['leaf-diagram'],tools=d['view-tools'],verdict=d['leaf-verdict'];
  if(!C||!E||!canvas||!viewport||!d['reveal-evidence']){if(verdict)verdict.textContent='教具未完整加载，请刷新。';return;}
  const tau=2*Math.PI,wrap=r=>((r%tau)+tau)%tau,step=Math.PI/12;
  const front={yaw:-.26,pitch:.59,zoom:1,...G?.FRONT_VIEW};
  const controlValues=()=>({offset:Number(d['shade-offset'].value),angle:Number(d['shade-angle'].value),
    start:d['start-condition'].value,mode:d['source-mode'].value});
  const initial=C.evaluateLeaf({...controlValues(),revealed:false});
  let inspection=false;
  const inspect=document.getElementById('inspect-assay');
  let camera={...front},view='front',sol=initial.ok?initial:C.evaluateLeaf(C.DEFAULT_LIGHT),stage=null,retained=null,drawn=false,waiting=false,drag=null,pinch=null,recoveryFrame=0,pageAway=false;
  const t=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
  const statusFor=s=>s?.covered===null?'遮片边缘':s?.covered?'遮光':'受光';
  function renderControls(){
    const state=sol.state;
    if(inspect){
      inspect.hidden=!state.revealed;inspect.disabled=waiting;
      inspect.setAttribute('aria-pressed',String(inspection&&state.revealed));
      t(inspect,inspection?'放回遮片':'取下遮片');
    }
    t(d['reveal-evidence'],state.revealed?'收起证据':'取下遮片，看证据');
    d['reveal-evidence'].setAttribute('aria-pressed',String(state.revealed));
    // Controls are input, not a receipt that a model view has been drawn.
    const offsetText=Math.abs(state.offset).toFixed(2);
    if(d['offset-value'])t(d['offset-value'],(state.offset<0?'−':state.offset>0?'+':'')+offsetText);
    t(d['angle-value'],state.angle+'°');
    d['shade-offset'].setAttribute('aria-valuetext',state.offset===0?'居中':(state.offset<0?'负向 ':'正向 ')+offsetText);
    d['shade-angle'].setAttribute('aria-valuetext',state.angle+'度');
  }
  function renderLabels(){
    const state=sol.state;
    const read=E.leafReadout(sol);
    renderControls();
    for(const [index,id,key] of [[0,'readout-a','a'],[1,'readout-b','b']]){
      const sample=sol.samples[index],el=d[id];
      const light=(inspection?'原':'')+statusFor(sample);
      t(el,state.revealed&&sample.signal!=='unknown'?light+' · '+read[key]:state.revealed?read[key]:light);
      el.dataset.signal=sample.signal;el.dataset.covered=String(sample.covered);
    }
    verdict.dataset.conclusion=sol.conclusion;verdict.dataset.reason=sol.reason??'';
    const premise=(state.mode==='same'?'同叶':'异叶')+'，'+(state.start==='matched'?'起始均未检出':'起始未确认');
    t(verdict,state.revealed?read.headline:premise+'。猜哪处能检出淀粉？');
  }
  function setWaiting(value){
    if(waiting===value)return;
    waiting=value;
    if(!value)cancelRecovery();
    // visibility keeps the rect observable for the next real frame. A
    // recently resized surface must not expose its previous stained leaf.
    if(canvas.style)canvas.style.visibility=value?'hidden':'';
  }
  function waitForEvidence(){
    drawn=false;endDrag();setWaiting(true);renderControls();
    viewport.dataset.renderMode='pending';
    for(const k of ['readout-a','readout-b']){
      const el=d[k];t(el,'—');el.dataset.signal='pending';delete el.dataset.covered;
    }
    verdict.dataset.conclusion='pending';verdict.dataset.reason='';
    t(verdict,'等画面恢复后再显示证据。');
  }
  function drawFlat(){diagram.innerHTML=E.renderLeafEvidence(sol,inspection);renderLabels();}
  function fallback(keep=false){
    const old=stage;drawn=false;stage=null;endDrag();setWaiting(false);
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||tools.contains(document.activeElement))d['shade-offset'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diagram.hidden=false;
    viewport.dataset.renderMode='2d';drawFlat();
  }
  function draw(){
    if(!stage){drawFlat();return;}
    try{
      const active=stage,passed=active.render(sol,{...camera,allowCrop:camera.zoom>1,inspectAssay:inspection});
      if(stage!==active)return;
      if(passed===false){fallback(active.hasLostContext?.()===true);return;}
      if(passed!==true){waitForEvidence();return;}
      drawn=true;setWaiting(false);viewport.dataset.renderMode='3d';
      canvas.dataset.yaw=String(camera.yaw);canvas.dataset.pitch=String(camera.pitch);canvas.dataset.zoom=String(camera.zoom);
      renderLabels();
    }catch(_){fallback(stage?.hasLostContext?.()===true);}
  }
  // A background tab can recover its drawing buffer without changing the
  // canvas CSS size. Resume the exact pending evidence on foreground or
  // history return, without a persistent render loop. The buffer may become
  // usable a few frames after the visibility/context notification.
  function cancelRecovery(){
    if(recoveryFrame)globalThis.cancelAnimationFrame?.(recoveryFrame);
    recoveryFrame=0;
  }
  function resumeWaiting(){
    if(!waiting||!stage||document.hidden||pageAway||recoveryFrame)return;
    if(typeof requestAnimationFrame!=='function'){draw();return;}
    let attempts=8;
    const retry=()=>{
      recoveryFrame=0;
      if(!waiting||!stage||document.hidden||pageAway)return;
      draw();
      if(waiting&&stage&&!document.hidden&&!pageAway&&--attempts>0)
        recoveryFrame=requestAnimationFrame(retry);
    };
    recoveryFrame=requestAnimationFrame(retry);
  }
  function install(){
    if(!G?.createLeafStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||G.createLeafStage(canvas,{onError:()=>fallback()});}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diagram.hidden=true;draw();resumeWaiting();
  }
  function apply(change,inspectNewlyRevealed=false){
    const next=C.evaluateLeaf({...sol.state,...change});
    if(!next?.ok)return;
    if(!next.state.revealed)inspection=false;
    else if(inspectNewlyRevealed)inspection=true;
    sol=next;draw();resumeWaiting();
  }
  const baseGuide=canvas.getAttribute('aria-label');
  function pressed(next){
    // Returning to the zenith (even on a different heading) restores the
    // original top-view grip. Keep genuinely tilted and underside views in
    // orbit: the calibrated paper drag uses the untilted screen plane.
    view=next==='orbit'&&Math.sin(camera.pitch)>1-1e-12?'top':next;d['view-front'].setAttribute('aria-pressed',String(view==='front'));d['view-top'].setAttribute('aria-pressed',String(view==='top'));
    canvas.setAttribute('aria-label',view==='top'?'三维叶片。拖动遮片可调整位置，拖空白处可转动视角；也可用遮片位置滑杆。':baseGuide);
  }
  function endDrag(){
    const ids=pinch?Array.from(pinch.points.keys()):drag?[drag.id]:[];
    drag=null;pinch=null;
    for(const id of ids)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function fixed(next,keep=true){endDrag();camera={...front,zoom:keep?camera.zoom:front.zoom};if(next==='top')camera.pitch=Math.PI/2;pressed(next);draw();}
  function orbit(x,y){if(!stage)return;camera={...camera,yaw:wrap(camera.yaw+x),pitch:wrap(camera.pitch+y)};pressed('orbit');draw();}
  function zoom(dz){if(!stage)return;endDrag();camera={...camera,zoom:Math.max(.75,Math.min(1.6,Math.round((camera.zoom+dz)*100)/100))};draw();}
  const editControls=()=>{endDrag();apply({...controlValues(),revealed:false});};
  for(const id of ['shade-offset','shade-angle'])d[id].addEventListener('input',editControls);
  for(const id of ['start-condition','source-mode'])d[id].addEventListener('change',editControls);
  // The primary evidence action removes the existing solution's physical
  // sleeve and exposes both assay sites in the same generated frame. No
  // extra core condition, reveal receipt or observation is invented.
  // The adjacent existing toggle can put the sleeve back for comparison.
  d['reveal-evidence'].addEventListener('click',()=>{
    endDrag();apply({...controlValues(),revealed:!sol.state.revealed},true);
  });
  inspect?.addEventListener('click',()=>{
    if(!sol.state.revealed||waiting)return;
    endDrag();inspection=!inspection;draw();resumeWaiting();
  });
  globalThis.addEventListener?.('pageshow',()=>{pageAway=false;setTimeout(()=>{
    if(pageAway)return;
    // A rebuilt history entry can restore controls without an input/change.
    // Keep an intact page's evidence, but never reuse it for different controls.
    const values=controlValues();
    if(Object.keys(values).some(key=>values[key]!==sol.state[key])){endDrag();apply({...values,revealed:false});}
    resumeWaiting();
  },0);});
  d['reset-leaf'].addEventListener('click',()=>{
    inspection=false;sol=C.evaluateLeaf(C.DEFAULT_LIGHT);
    for(const [id,prop] of [['shade-angle','angle'],['shade-offset','offset'],['source-mode','mode'],['start-condition','start']])d[id].value=String(sol.state[prop]);
    d['controls-more'].open=false;fixed('front',false);resumeWaiting();
  });
  d['view-front'].addEventListener('click',()=>fixed('front'));
  d['view-top'].addEventListener('click',()=>fixed('top'));
  d['zoom-out'].addEventListener('click',()=>zoom(-.15));d['zoom-in'].addEventListener('click',()=>zoom(.15));
  const buttonPointer=e=>e.pointerType==='mouse'||e.pointerType==='pen';
  const pressedAlone=e=>!Number.isInteger(e.buttons)||e.buttons===1;
  // A paper grip belongs to one captured physical contact. An auxiliary
  // mouse/stylus button, another contact, or lost capture cancels it rather
  // than accidentally changing the independent light condition.
  function presentedForInput(){
    if(!stage||!drawn||pageAway||document.hidden)return false;
    if(stage.hasPresented?.()!==false)return true;
    // Loss/zero buffer can precede its native event. A recovered surface
    // cannot revive that real grip or turn an unseen mask into new evidence.
    endDrag();draw();resumeWaiting();return false;
  }
  function stillHeld(e,release=false){
    if(!drag||drag.id!==e.pointerId)return false;
    if(!stage||!drawn||document.hidden||!canvas.hasPointerCapture?.(e.pointerId)||
       drag.kind!==e.pointerType||
       !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
       (release?e.button!==0:drag.buttonOnly&&(
         !pressedAlone(e)||e.button>0||e.getCoalescedEvents?.().some(x=>x.button>0||!pressedAlone(x))))||
       (release&&drag.buttonOnly&&Number.isInteger(e.buttons)&&e.buttons!==0)){
      endDrag();return false;
    }
    if(!presentedForInput()){endDrag();return false;}
    return true;
  }
  // The revealed paper may be lifted by a short tap, not a drag whose
  // coalesced path happened to return near its first screen point. Retire
  // only that tap permission; the original drag and orbit still use the
  // actual terminal position (and keep their own existing state).
  function retireLiftAcross(e){
    const held=drag;
    if(!held?.liftMask)return;
    const samples=[...(e.getCoalescedEvents?.()??[]),e];
    if(samples.some(p=>!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY)||
      Math.hypot(p.clientX-held.x,p.clientY-held.y)>=4))held.liftMask=null;
  }
  // Free touch zoom is separate from the physical paper grip. No second
  // contact can turn an authored mask drag or tap into a camera gesture.
  function touchBox(){
    const r=canvas.getBoundingClientRect();
    return Number.isFinite(r.left)&&Number.isFinite(r.top)&&Number.isFinite(r.width)&&Number.isFinite(r.height)&&r.width>0&&r.height>0?
      {left:r.left,top:r.top,width:r.width,height:r.height}:null;
  }
  const sameBox=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
  const inside=(p,b)=>b&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.left&&p.y>=b.top&&p.x<b.left+b.width&&p.y<b.top+b.height;
  const contact=e=>({x:e.clientX,y:e.clientY,time:e.timeStamp});
  const spacing=points=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y);};
  function frameAt(owner,box){
    if(!owner||stage!==owner||!drawn||waiting||pageAway||document.hidden||canvas.hidden||
       canvas.isConnected===false||!sameBox(box,touchBox())||owner.hasPresented?.()!==true)return false;
    return stage===owner&&drawn&&!waiting&&!pageAway&&!document.hidden&&!canvas.hidden&&canvas.isConnected!==false&&sameBox(box,touchBox());
  }
  function freeTouch(x,y,owner,box){
    if(typeof owner?.pickShade!=='function'||!frameAt(owner,box))return false;
    const hit=owner.pickShade(x,y);
    // A null ray result may instead mean its source stopped presenting.
    return hit==null&&frameAt(owner,box);
  }
  function beginPinch(e){
    const a=drag,b=contact(e),box=touchBox(),owner=stage,q=sol,assay=inspection,startView=view,startCamera=camera;
    const current=()=>drag===a&&stage===owner&&sol===q&&inspection===assay&&view===startView&&camera===startCamera&&frameAt(owner,box);
    if(!a||a.kind!=='touch'||a.maskOffset||a.liftMask||!a.freeTouch||e.pointerType!=='touch'||e.isPrimary!==false||
       e.button!==0||Number.isInteger(e.buttons)&&e.buttons!==1||!Number.isFinite(b.time)||!Number.isFinite(a.time)||
       b.time<a.time||!sameBox(a.touchFrame,box)||!inside(a,box)||!inside(b,box)||canvas.hidden||
       canvas.isConnected===false||!canvas.hasPointerCapture?.(a.id)||!presentedForInput()||drag!==a||
       !freeTouch(a.x,a.y,owner,box)||!freeTouch(b.x,b.y,owner,box)||!current())return false;
    const points=new Map([[a.id,{x:a.x,y:a.y,time:a.time}],[e.pointerId,b]]),distance=spacing(points);
    if(distance<4)return false;
    try{
      canvas.setPointerCapture(e.pointerId);
      if(!current()||!canvas.hasPointerCapture(e.pointerId)||!canvas.hasPointerCapture(a.id)){
        if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
        return false;
      }
    }catch(_){try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}return false;}
    pinch={points,distance,zoom:camera.zoom,box,owner:stage,solution:sol,inspect:inspection,view,yaw:camera.yaw,pitch:camera.pitch};
    drag=null;
    return true;
  }
  function movePinch(e){
    const held=pinch,old=held?.points.get(e.pointerId);
    if(!held||!old)return;
    const next=contact(e);
    if(Number.isFinite(next.time)&&next.time<old.time)return;
    if(e.pointerType!=='touch'||!Number.isFinite(next.time)||!inside(next,held.box)||e.button>0||
       Number.isInteger(e.buttons)&&e.buttons!==1||canvas.hidden||canvas.isConnected===false||
       held.owner!==stage||held.solution!==sol||held.inspect!==inspection||held.view!==view||held.yaw!==camera.yaw||held.pitch!==camera.pitch||
       !sameBox(held.box,touchBox())||!Array.from(held.points.keys()).every(id=>canvas.hasPointerCapture?.(id))||
       !presentedForInput()||pinch!==held){endDrag();return;}
    held.points.set(e.pointerId,next);
    const target=Math.max(.75,Math.min(1.6,held.zoom*spacing(held.points)/held.distance));
    if(!Number.isFinite(target)||target===camera.zoom)return;
    const prior=camera,attempt={...camera,zoom:target};
    camera=attempt;draw();
    if(pinch!==held||camera!==attempt||held.solution!==sol||held.inspect!==inspection||held.view!==view||
       !frameAt(held.owner,held.box)||!Array.from(held.points.keys()).every(id=>canvas.hasPointerCapture?.(id))){
      const ownAttempt=camera===attempt;
      if(ownAttempt)camera=prior;
      endDrag();
      // Retire the unseen zoom. A changed layout may now submit a normal
      // frame using the last legal camera, never falsely grant an old grip.
      if(ownAttempt&&stage&&!document.hidden&&!pageAway)draw();
      resumeWaiting();
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(pinch){endDrag();return;}
    if(drag&&e.pointerId!==drag.id){if(!beginPinch(e))endDrag();return;}
    if(!stage||!drawn||drag||document.hidden||!e.isPrimary||e.button!==0||
       (buttonPointer(e)&&!pressedAlone(e))||
       !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||!presentedForInput())return;
    const top=view==='top',maskOffset=top?stage.beginMaskDrag?.(e.clientX,e.clientY):null;
    const liftMask=sol.state.revealed&&!inspection?
      (top?maskOffset?.specimenId:stage.pickShade?.(e.clientX,e.clientY)):null;
    const maskFrame=maskOffset||liftMask?canvas.getBoundingClientRect():null;
    // Do not arm a grip if capture is denied or has already ended.
    try{
      canvas.setPointerCapture(e.pointerId);
      if(!canvas.hasPointerCapture(e.pointerId))return;
    }catch(_){return;}
    const touchFrame=e.pointerType==='touch'?touchBox():null;
    drag={id:e.pointerId,kind:e.pointerType,buttonOnly:buttonPointer(e),x:e.clientX,y:e.clientY,time:e.timeStamp,moved:false,maskOffset,maskFrame,liftMask,
      freeTouch:e.pointerType==='touch'&&!maskOffset&&!liftMask&&freeTouch(e.clientX,e.clientY,stage,touchFrame),touchFrame};
  });
  function moveMask(e){
    const {maskOffset,maskFrame,x,y,moved}=drag,box=canvas.getBoundingClientRect();
    // These are still coordinates for the captured real shade. A layout
    // change can precede its ResizeObserver callback; never project it late.
    if(!drawn||box.left!==maskFrame.left||box.top!==maskFrame.top||
       box.width!==maskFrame.width||box.height!==maskFrame.height){endDrag();return;}
    if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
       !moved&&Math.hypot(e.clientX-x,e.clientY-y)<4)return;
    drag.moved=true;
    const {offset:[lo,hi]}=C.LIMITS,
      raw=maskOffset(e.clientX,e.clientY),
      offset=Math.max(lo,Math.min(hi,Math.round(raw*100)/100));
    if(offset!==sol.state.offset){
      d['shade-offset'].value=String(offset);apply({offset,revealed:false});
    }
  }
  canvas.addEventListener('pointermove',e=>{
    if(pinch){movePinch(e);return;}
    if(!stillHeld(e))return;
    retireLiftAcross(e);
    if(drag.maskOffset){moveMask(e);return;}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag={...drag,x:e.clientX,y:e.clientY,time:e.timeStamp,moved:true,maskOffset:null,maskFrame:null,liftMask:null};
    orbit(-dx*Math.PI/300,dy*Math.PI/300);
  });
  canvas.addEventListener('pointerup',e=>{
    if(pinch){const p=pinch.points.get(e.pointerId);if(p&&!(Number.isFinite(e.timeStamp)&&e.timeStamp<p.time))endDrag();return;}
    if(!stillHeld(e,true))return;
    retireLiftAcross(e);
    // A real release can be the first sample beyond the shade boundary.
    // Only its captured mask uses that sample; cancelling or orbiting does not.
    const held=drag;
    if(held.maskOffset&&e.button===0)moveMask(e);
    const tap=drag===held&&held.liftMask&&!held.moved&&e.button===0&&Math.hypot(e.clientX-held.x,e.clientY-held.y)<4;
    const box=tap&&canvas.getBoundingClientRect(),old=held.maskFrame;
    const lift=tap&&drawn&&!document.hidden&&sol.state.revealed&&!inspection&&
      box.left===old.left&&box.top===old.top&&box.width===old.width&&box.height===old.height&&
      stage?.pickShade?.(e.clientX,e.clientY)===held.liftMask;
    endDrag();if(lift){inspection=true;draw();}
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(drag?.id===e.pointerId||pinch?.points.has(e.pointerId))endDrag();
  });
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if((drag||pinch)&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
        e.preventDefault();endDrag();
      }
      return;
    }
    if(!stage||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    const moves={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]};
    if(e.key==='Home'){e.preventDefault();fixed('front',false);}
    else if(moves[e.key]){e.preventDefault();endDrag();orbit(...moves[e.key]);}
    else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?-.15:.15);}
  });
  // A past grip cannot change which specimen was shaded after the teacher has read its evidence or left the experiment.
  canvas.addEventListener('blur',endDrag);
  globalThis.addEventListener?.('blur',endDrag);
  globalThis.addEventListener?.('pagehide',()=>{pageAway=true;endDrag();cancelRecovery();});
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden){endDrag();cancelRecovery();}else resumeWaiting();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(true);});
  // Native dispatch may drain microtasks between listeners. Let both Three and
  // the scene finish their restore listeners before asking them to render.
  canvas.addEventListener('webglcontextrestored',()=>{
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);
    else setTimeout(install,0);
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{endDrag();draw();}).observe(viewport);
  install();
})();
