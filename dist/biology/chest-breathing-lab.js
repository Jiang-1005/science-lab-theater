(() => {
  'use strict';
  const C=globalThis.ChestBreathingCore,S=globalThis.ChestBreathingStage,E=globalThis.ChestBreathingEvidence,Orbit=globalThis.ReactionRateOrbit;
  const get=id=>document.getElementById('cb-'+id);
  const canvas=get('canvas'),viewport=get('viewport'),lab=get('lab'),grip=get('handle');
  const fields={volume:'outerVolume',compliance:'compliance',tau:'tau'},views=['orbit','front','top'];
  const turns=['yaw','pitch','view-reset'].map(get),sceneControls=[...turns,...views.map(get),get('flow'),get('exterior')];
  const original=Object.freeze({azimuth:344,elevation:-16,zoom:1,allowCrop:false});
  const nf=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}), fmt=x=>Math.abs(x)>0&&Math.abs(x)<.001?(x<0?'−':'')+'<0.001':nf.format(x);
  let state=C?.initial(),q=state&&C.snapshot(state);
  let stage=null,camera={...original},pan={x:0,y:0},view='orbit',mode='sealed',orbit=null,axis=null,drag=null,gripPinch=null,contextLost=false;
  let raf=0,scene=0,lastTick=0,lastSaved=-Infinity,fullFrom=null,
    shownFrame=null,shownData=null,waitingScene=false,sceneTries=0,pageAway=false;
  let dirty=false,running=false,prediction=null,checked=false;
  let history=q?.ok?[q]:[],records=[],stroke=0,cards=[],review=null;
  const savedStroke=new WeakMap();
  const displayed=()=>review?.snapshot??q;
  // Review is a temporary view of an exact saved Core object. The live
  // state, current segment and history are never reconstructed or replaced.
  function restoreReviewContext(){
    if(!review)return false;
    const parked=review.live;review=null;shownFrame=null;shownData=null;
    cancelGrip();orbit?.cancel();
    ({mode,view,camera,pan}=parked);get('exterior').value=mode;get('flow').checked=parked.flow;fill();
    for(const v of views)get(v).setAttribute('aria-pressed',String(view===v));
    turns.forEach(b=>{b.disabled=!stage||view!=='orbit';});
    get('run').textContent='连续推进';get('run').setAttribute('aria-pressed','false');
    return true;
  }
  const fallbackDataMode=()=>!stage&&!waitingScene&&canvas.hidden&&!get('fallback').hidden;
  // A true fallback can review an authored saved data object, not a 3D
  // frame. A temporarily missing render still owns its original stage.
  function currentDataReview(){
    const x=displayed(),host=get('evidence');
    if(!fallbackDataMode()||document.hidden||pageAway||shownData?.snapshot!==x||shownData.host!==host||
      C.snapshot(x)!==x||cards.length!==2||review&&(review.dataOnly!==true||verifiedRecord(review.index)!==x))return false;
    for(const card of cards){
      const v=x[card.key];
      if(card.card.dataset.flow!==v.direction||
        ['volume','flow','airway','outer'].some((k,i)=>card[k].getAttribute('data-value')!==String(v[['lungVolume','flow','airwayGauge','outerGauge'][i]]))||
        card.transfer.getAttribute('data-value')!==(v.transfer===null?null:String(v.transfer))||
        card.volume.textContent!==fmt(v.lungVolume)+' 模型 mL'||card.flow.textContent!==flowText(v,false)||
        card.airway.textContent!=='气道表压 '+fmt(v.airwayGauge)+' kPa'||card.outer.textContent!=='外腔表压 '+fmt(v.outerGauge)+' kPa')return false;
    }
    for(const [slotName,field] of [['volume','x'],['flow','flow']]){
      const slot=host.querySelector('[data-cbe-slot="'+slotName+'"]'),cursor=slot?.querySelector('[data-breathing-time]');
      if(cursor?.getAttribute('data-time-exact')!==x.timeExact)return false;
      for(const k of ['sealed','open']){
        const point=slot.querySelector('[data-breathing-current="'+k+'"]');
        if(point?.getAttribute('data-value')!==String(x[k][field])||
           point.getAttribute('data-kind')!==(x.equilibrated?'model-balance':'observed'))return false;
      }
    }
    return get('shift').value===String(x.params.delta);
  }
  const canReview=()=>!dirty&&!running&&!drag&&!gripPinch&&(currentFrame()||currentDataReview());
  function verifiedRecord(index){
    const v=Number.isSafeInteger(index)&&index>=0&&records[index];
    return v&&savedStroke.has(v)&&C.snapshot(v)===v?v:null;
  }
  function syncReviewButtons(){
    const allowed=canReview(),dataOnly=fallbackDataMode();
    for(const b of get('evidence').querySelectorAll('[data-breathing-review]')){
      const index=Number(b.getAttribute('data-breathing-review')),returning=review?.index===index,
        label=returning?'返回当前':dataOnly?'仅数据回看':'回看',
        accessible=returning?'返回当前实验':dataOnly?'仅数据回看第 '+(index+1)+' 笔模型数据':'回看第 '+(index+1)+' 笔真实模型';
      b.disabled=!allowed||!verifiedRecord(index);
      if(b.textContent!==label)b.textContent=label;
      if(b.getAttribute('aria-label')!==accessible)b.setAttribute('aria-label',accessible);
    }
  }
  function endReview(focus=true){
    if(!restoreReviewContext())return false;
    locks();draw();
    if(focus)get('run').focus({preventScroll:true});
    return true;
  }
  function gripSurface(){
    const {left,top,width,height}=canvas.getBoundingClientRect();
    const box=[left,top,width,height];
    return width>0&&height>0&&box.every(Number.isFinite)?box:null;
  }
  const sameGripSurface=(a,b)=>!!a&&!!b&&a.every((x,i)=>Math.abs(x-b[i])<.25);
  function keepGripCapture(surface=gripSurface()){
    if(gripPinch&&!sameGripSurface(gripPinch.surface,surface)){cancelGrip();return false;}
    if(!drag||sameGripSurface(drag.axis.surface,surface))return true;
    // An old grip movement is not meaningful after its projected surface moves.
    // Keep the already committed physical state and let a new grip choose a new axis.
    cancelGrip();
    return false;
  }
  function releaseGripPointer(pointer){
    try{if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);}catch(_){}
  }
  function cancelGrip(){
    if(!drag&&!gripPinch)return;
    const held=drag,pinch=gripPinch;drag=null;gripPinch=null;grip.dataset.dragging='false';
    if(held)releaseGripPointer(held.pointer);
    if(pinch)for(const id of pinch.points.keys())releaseGripPointer(id);
    sceneSoon();
  }
  function hideGrip(){
    // A real camera pinch can move the handle outside the framing. Hiding
    // a no-longer-visible handle must not retire the two acquired camera fingers.
    if(drag)cancelGrip();axis=null;
    if(!gripPinch&&document.activeElement===grip&&!get('shift').disabled)get('shift').focus({preventScroll:true});
    grip.hidden=true;
  }
  function fallback(reason='当前设备未能开启 3D，仍可对照体积和气流。'){
    const returned=restoreReviewContext();
    shownFrame=null;shownData=null;waitingScene=false;sceneTries=0;
    cancelGrip();orbit?.cancel();hideGrip();
    if(document.activeElement===canvas||sceneControls.includes(document.activeElement))get('shift').focus({preventScroll:true});
    try{stage?.destroy?.();}catch(_){}
    stage=null;canvas.hidden=true;get('fallback').hidden=false;get('fallback').textContent=reason;
    sceneControls.forEach(n=>{n.disabled=true;});get('angle').textContent='';refreshFlowText(false);
    if(returned){locks();draw(false);}else if(cards.length===2)evidence();else syncReviewButtons();
  }
  function openStage(){
    shownFrame=null;shownData=null;waitingScene=false;sceneTries=0;
    try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Chest-breathing stage initialization failed.',err);}
    if(!stage){fallback();return;}
    canvas.hidden=false;get('fallback').hidden=true;get('fallback').textContent='';
    sceneControls.forEach(n=>{n.disabled=false;});
    turns.forEach(n=>{n.disabled=view!=='orbit';});
  }
  if(!q?.ok){fallback('未能载入钟罩模型。请重新加载页面。');for(const el of lab.querySelectorAll('input,select,button'))el.disabled=true;return;}
  openStage();
  cards=[['sealed','外腔密封'],['open','外腔通气']].map(([key,title])=>{
    const card=document.createElement('article'),heading=document.createElement('strong'),volume=document.createElement('span'),
      flow=document.createElement('small'),transfer=document.createElement('small'),airway=document.createElement('small'),outer=document.createElement('small');
    heading.textContent=title;volume.className='local-time';volume.setAttribute('data-reading','volume');
    for(const [id,element] of Object.entries({flow,transfer,airway,outer}))element.setAttribute('data-reading',id);
    card.append(heading,volume,flow,transfer,airway,outer);get('overview').append(card);
    return {key,card,volume,flow,transfer,airway,outer};
  });
  function markView(){
    for(const {key,card} of cards)card.dataset.viewing=String(key===mode);
  }
  function locateGrip(){
    const surface=gripSurface();
    keepGripCapture(surface);
    if(!surface||stage.hasGripPresented?.()!==true){hideGrip();return;}
    const origin=stage.project('handle'),end=stage.project('handle-plus-100');
    if(!origin?.visible||!end){hideGrip();return;}
    const dx=end.x-origin.x,dy=end.y-origin.y,span=Math.hypot(dx,dy);
    // At either pole the stroke projects to nearly zero. Behind the opaque
    // rim/film use the same range instead of a floating, invisible grab.
    if(span<6){hideGrip();return;}
    const at=stage.visibleGrip();
    if(!at){if(!drag)hideGrip();return;} // A held knob keeps its pointer until release even if it moves behind the rim.
    const rect=viewport.getBoundingClientRect(),x=at.x-rect.left,y=at.y-rect.top;
    if(x<12||x>rect.width-12||y<12||y>rect.height-12){hideGrip();return;}
    axis={x:dx/span,y:dy/span,span:Math.max(14,span),surface};
    grip.style.left=x+'px';grip.style.top=y+'px';grip.hidden=false;
  }
  function currentFrame(){
    const p=shownFrame;
    return !!stage&&!waitingScene&&!canvas.hidden&&!document.hidden&&!pageAway&&
      p?.owner===stage&&p.solution===displayed()&&p.camera===camera&&p.pan===pan&&p.view===view&&
      p.mode===mode&&p.flow===get('flow').checked&&stage.hasPresented?.()===true;
  }
  function pendingScene(){
    const returned=restoreReviewContext();
    shownFrame=null;shownData=null;waitingScene=true;cancelGrip();orbit?.cancel();hideGrip();
    canvas.hidden=true;get('fallback').hidden=false;get('fallback').textContent='三维画面待恢复，仍可对照体积和气流。';
    get('angle').textContent='';refreshFlowText(false);
    if(returned){locks();draw(false);}else syncReviewButtons();
    if(sceneTries<4&&!pageAway&&!document.hidden){sceneTries++;requestScene();}
  }
  function paint(){
    if(review&&verifiedRecord(review.index)!==review.snapshot){restoreReviewContext();locks();draw(false);}
    if(!stage||document.hidden||pageAway)return;
    try{
      shownFrame=null;canvas.hidden=false;
      const attempt={owner:stage,solution:displayed(),camera,view,mode,pan,flow:get('flow').checked};
      const drawn=stage.render({solution:attempt.solution,camera,view,mode,pan:view==='orbit'?pan:null,showFlow:attempt.flow,showStatus:false});
      if(drawn===false){fallback();return;}
      if(drawn!==true){pendingScene();return;}
      waitingScene=false;shownFrame=attempt;
      if(!currentFrame()){pendingScene();return;}
      sceneTries=0;get('fallback').hidden=true;get('fallback').textContent='';
      const deg=n=>Math.round((n+360)%360)%360;
      get('angle').textContent=view==='orbit'?'横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
      if(review)hideGrip();else locateGrip();refreshFlowText(true);syncReviewButtons();
    }catch(err){console.warn('Chest-breathing stage render failed.',err);fallback();}
  }
  function requestScene(){if(!scene)scene=requestAnimationFrame(()=>{scene=0;paint();});}
  function sceneSoon(){sceneTries=0;requestScene();}
  function paintSnapshot(){
    // A model change is already being presented by this callback. Do not
    // leave an older physical state on the canvas until a second RAF.
    if(scene){cancelAnimationFrame(scene);scene=0;}
    sceneTries=0;paint();
  }
  function flowText(group,belowArrow){
    const dir=group.direction==='zero'?'气道净流量 ':group.direction==='in'?'气道流入 ':'气道流出 ';
    return dir+fmt(Math.abs(group.flow))+' 模型 mL/s'+(belowArrow?'（过小未画箭头）':'');
  }
  function refreshFlowText(drawn){
    const annotate=drawn&&get('flow').checked;
    for(const card of cards){
      const group=displayed()[card.key],flow=Math.abs(group.flow),
        belowArrow=annotate&&mode===card.key&&flow>0&&flow<S.arrowFloor;
      const text=flowText(group,belowArrow);
      if(card.flow.textContent!==text)card.flow.textContent=text;
    }
  }
  function evidence(){
    const host=get('evidence'),snapshot=displayed();
    shownData=null;
    const data=E?.render?.(host,{solution:snapshot,history:review?[]:history,records,prediction,checked:!review&&checked,showTheory:false,mode,
      stroke:review?savedStroke.get(review.snapshot):stroke,savedStroke,reviewButtons:true,reviewIndex:review?.index});
    if(fallbackDataMode()&&data?.ok)shownData={snapshot,host};
    syncReviewButtons();
  }
  function transportLimits(){
    const unavailable=dirty||q.equilibrated===true,atLimit=q.timeExact==='30'&&!unavailable;
    const note=get('transport-note'),run=get('run'),step=get('step'),active=document.activeElement;
    if(review){
      note.textContent='回看第 '+(review.index+1)+' 笔 · '+(review.dataOnly?'仅数据，只读，不改变当前实验。':'只读，不改变当前实验。');
      run.textContent='返回当前';run.setAttribute('aria-pressed','false');run.disabled=false;
      step.disabled=get('settle').disabled=true;return;
    }
    // A continuous clock may end between quarter-second steps. Preserve
    // the explicit fixed step; use the exact core check at a rounded tie.
    const shortStep=!unavailable&&!atLimit&&(q.time>29.75||(q.time===29.75&&!C.advance(state,'.25').ok));
    const wording=atLimit?'本段已到 30 模型秒，改变胸廓后可继续。':
      shortStep?'剩余不足 0.25 模型秒，可连续推进至 30。':'';
    if(note.textContent!==wording)note.textContent=wording;
    if(atLimit&&(active===run||active===step)&&!active.disabled)get('shift').focus({preventScroll:true});
    else if(shortStep&&active===step&&!step.disabled)run.focus({preventScroll:true});
    run.disabled=unavailable||atLimit;step.disabled=unavailable||atLimit||shortStep;
    // Jumping to the ideal balance is not elapsed time and remains separate.
    get('settle').disabled=unavailable;
  }
  function draw(present=true){
    transportLimits();
    const shown=displayed(),d=get('shift'), out=get('shift-now');
    if(review)fill(shown);
    const raw=fmt(shown.params.delta),s=(shown.params.delta>0?'+':'')+raw+' 模型 mL';
    d.value=String(shown.params.delta);d.setAttribute('aria-valuetext',s);out.value=s;out.textContent=s;
    for(const card of cards){const v=shown[card.key];card.card.dataset.flow=v.direction;
      card.volume.textContent=fmt(v.lungVolume)+' 模型 mL';
      if(v.transfer===null){
        card.transfer.textContent='本段净量 —（跳转）';
        card.transfer.removeAttribute('data-value');
      }else{
        const dir=v.transfer>0?'净入':v.transfer<0?'净出':'净量';
        card.transfer.textContent='本段'+dir+' '+fmt(Math.abs(v.transfer))+' 模型 mL';
        card.transfer.setAttribute('data-value',String(v.transfer));
      }
      card.airway.textContent='气道表压 '+fmt(v.airwayGauge)+' kPa';
      card.outer.textContent='外腔表压 '+fmt(v.outerGauge)+' kPa';
      for(const [id,value] of Object.entries({volume:v.lungVolume,flow:v.flow,airway:v.airwayGauge,outer:v.outerGauge}))
        card[id].setAttribute('data-value',String(value));
    }
    markView();if(!stage||document.hidden||!present)refreshFlowText(false);evidence();if(present)paintSnapshot();
  }
  function locks(){
    const readonly=dirty||!!review;
    for(const key of ['shift','expand','contract'])get(key).disabled=readonly;
    for(const key of [...Object.keys(fields),'apply','home','reset'])get(key).disabled=!!review;
    for(const n of document.querySelectorAll('[name=cb-prediction]'))n.disabled=!!review;
    if(readonly){
      cancelGrip();
      if(document.activeElement===grip)get('apply').focus({preventScroll:true});
    }
    grip.disabled=readonly;
    transportLimits();
    get('check').disabled=readonly||!prediction;
    const store=get('store'),erase=get('clear'),empty=!records.length;
    store.disabled=readonly||records.length>=24;
    if(empty&&!erase.disabled&&document.activeElement===erase){
      // A pending conditions draft locks saving; keep keyboard access
      // to this section without applying the draft or changing the plot.
      const target=store.disabled?erase.closest('details')?.querySelector('summary'):store;
      target?.focus({preventScroll:true});
    }
    erase.disabled=empty||!!review;
    syncReviewButtons();
  }
  function error(message,field){
    const out=get('error');out.hidden=!message;out.textContent=message||'';
    if(field){get(field).setAttribute('aria-invalid','true');get(field).focus();}
  }
  function clear(){
    error('');
    for(const id of Object.keys(fields))get(id).removeAttribute('aria-invalid');
  }
  function replace(next){
    state=next;q=C.snapshot(state);
  }
  function latestHistory(force=false){
    if(q.equilibrated)return;
    const end=history.at(-1);
    if(end?.time===q.time){
      if(force)history=[...history.slice(0,-1),q];
      return;
    }
    const prior=history.length===1?history[0].time:lastSaved;
    if(force||q.time-prior>=.10){
      history=[...history,q];lastSaved=q.time;
      if(history.length>350)history=[history[0],...history.slice(-349)];
    }
  }
  function applyResult(result,resetHistory=false){
    if(!result?.ok){error(result?.message||'这个模型设置不能应用。');draw();return false;}
    clear();replace(result.state);
    if(resetHistory){stroke++;history=[q];lastSaved=q.time;checked=false;get('evidence-status').textContent='';}
    else latestHistory(true);
    locks();draw();return true;
  }
  function stop(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;running=false;lastTick=0;get('run').textContent='连续推进';get('run').setAttribute('aria-pressed','false');syncReviewButtons();sceneSoon();
  }
  function start(){
    if(review||running||dirty||q.equilibrated||document.hidden)return false;
    if(q.timeExact==='30'){error('本段已到 30 模型秒。改变胸廓或重开一轮。');return false;}
    clear();running=true;lastTick=performance.now();get('run').textContent='暂停推进';get('run').setAttribute('aria-pressed','true');
    syncReviewButtons();raf=requestAnimationFrame(frame);return true;
  }
  function frame(now){
    raf=0;
    if(!running||document.hidden){stop();return;}
    if(!lastTick)lastTick=now;
    if(now-lastTick>=33){
      const result=C.advanceFrame(state,(now-lastTick)/1000);
      lastTick=now;
      if(!result.ok){stop();return;}
      replace(result.state);latestHistory();
      if(q.timeExact==='30')stop();
      draw();
    }
    if(running)raf=requestAnimationFrame(frame);
  }
  function fill(source=q){
    for(const [id,key] of Object.entries(fields))get(id).value=source.paramsExact?.[key]??String(source.params[key]);
  }
  function rebase(next){
    if(review)return false;
    cancelGrip();stop();
    const tmp=C.initial(next), test=C.snapshot(tmp);
    if(!test?.ok){const field=Object.keys(fields).find(id=>fields[id]===tmp?.field);error(tmp?.message||test?.message||'请检查模型参数。',field);return false;}
    replace(tmp);dirty=false;checked=false;stroke++;history=[q];lastSaved=q.time;clear();fill();locks();draw();
    get('param-status').textContent='已应用条件；两组重新从基线开始。';get('evidence-status').textContent='';
    return true;
  }
  for(const id of Object.keys(fields))get(id).addEventListener('input',()=>{
    if(review){fill(displayed());return;}
    stop();dirty=true;clear();locks();get('param-status').textContent='参数还没应用，保留上一轮。';
  });
  get('form').addEventListener('submit',e=>{
    e.preventDefault();if(review)return;
    const p=Object.fromEntries(Object.entries(fields).map(([id,k])=>[k,get(id).value]));
    rebase({...p,delta:0});
  });
  get('home').addEventListener('click',()=>rebase(C.defaults));
  get('reset').addEventListener('click',()=>rebase({...q.paramsExact,delta:0}));
  get('exterior').addEventListener('change',e=>{
    const next=e.target.value;if(next!=='sealed'&&next!=='open')return;
    cancelGrip();mode=next;markView();paintSnapshot();
  });
  const shift=(delta,live=false)=>{
    if(review){get('shift').value=String(displayed().params.delta);return;}
    if(dirty)return;
    if(!live)cancelGrip();
    let next=C.configure(state,{delta});
    if(!next?.ok){applyResult(next);return;}
    if(next.state===state)return;
    if(running){
      // Integrate the previous position up to the new stroke. A stream of
      // 8–16ms pointer events must not starve the normal 33ms physics tick.
      const at=performance.now(),dt=(at-lastTick)/1000;
      if(dt>0){
        const elapsed=C.advanceFrame(state,dt);
        if(elapsed?.ok)next=C.configure(elapsed.state,{delta});
      }
      lastTick=at;
    }
    applyResult(next,true);
    if(live)start();
  };
  get('shift').addEventListener('input',e=>shift(e.target.value));
  get('expand').addEventListener('click',()=>shift('120'));
  get('contract').addEventListener('click',()=>shift('-60'));
  get('step').addEventListener('click',()=>{if(review)return;cancelGrip();stop();applyResult(C.advance(state,'.25'));});
  get('settle').addEventListener('click',()=>{
    if(review)return;cancelGrip();stop();
    latestHistory(true); // Keep the displayed frame between samples, not the ideal balance marker.
    if(applyResult(C.equilibrate(state)))get('evidence-status').textContent='直接设定稳态，不增加模型时间。';
  });
  get('run').addEventListener('click',()=>{
    if(review){endReview();return;}
    cancelGrip();
    if(running){stop();latestHistory(true);draw();return;}
    start();
  });
  const clampDelta=x=>Math.min(C.limits.delta[1],Math.max(C.limits.delta[0],x));
  const pinchSpan=points=>{const [a,b]=points.values();return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y));};
  // A second real touch changes the meaning of a physical handle grip.
  // Keep the first acquired pointer, acquire the second, and hand both to
  // this camera-only gesture. Never synthesize a new pointerdown or alter
  // the already committed membrane state.
  function beginGripPinch(e){
    const held=drag;
    if(!held||dirty||!currentFrame()||stage.hasGripPresented?.()!==true||view!=='orbit'||!Orbit?.zoomRange||
      !Number.isFinite(e.pointerId)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
      !sameGripSurface(held.axis.surface,gripSurface())||!canvas.hasPointerCapture(held.pointer)){cancelGrip();return;}
    try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture(e.pointerId)){cancelGrip();releaseGripPointer(e.pointerId);return;}}
    catch(_){cancelGrip();releaseGripPointer(e.pointerId);return;}
    const a={x:held.lastX,y:held.lastY},b={x:e.clientX,y:e.clientY},points=new Map([[held.pointer,a],[e.pointerId,b]]);
    drag=null;grip.dataset.dragging='false';orbit?.cancel();
    gripPinch={points,surface:held.axis.surface,span:pinchSpan(points),camera:{...camera},
      pivot:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
    canvas.focus({preventScroll:true});sceneSoon();
  }
  function moveGripPinch(e,up=false){
    const p=gripPinch,point=p?.points.get(e.pointerId);
    if(!point)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(dirty||document.hidden||pageAway||canvas.hidden||!stage||waitingScene||!stage.hasPresented?.()||view!=='orbit'||e.pointerType!=='touch'||
      !sameGripSurface(p.surface,gripSurface())||
      [...p.points.keys()].some(id=>!canvas.hasPointerCapture(id))||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
      (!up&&Number.isInteger(e.buttons)&&!(e.buttons&1))){cancelGrip();return;}
    point.x=e.clientX;point.y=e.clientY;
    const span=pinchSpan(p.points),[min,max]=Orbit.zoomRange,requested=p.camera.zoom*span/p.span,
      z=Math.max(min,Math.min(max,requested));
    if(z!==camera.zoom)applyCamera({...p.camera,zoom:z,allowCrop:z>1},p.pivot);
    if(requested<min||requested>max){p.span=span;p.camera={...camera};}
    // After either finger is released, require a fresh gesture. The other
    // still-down finger is never reinterpreted as a membrane drag.
    if(up)cancelGrip();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(gripPinch){e.preventDefault();e.stopImmediatePropagation();return;}
    if(drag?.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==drag.pointer){
      e.preventDefault();e.stopImmediatePropagation();beginGripPinch(e);return;
    }
    if(!currentFrame()){
      if(!grip.hidden){const box=grip.getBoundingClientRect();
        if(Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2)<Math.min(box.width,box.height)/2){
          e.preventDefault();e.stopImmediatePropagation();
        }
        hideGrip();
      }
      sceneSoon();return;
    }
    if(review||!axis||dirty||drag||grip.hidden||grip.disabled||e.button!==0||e.isPrimary===false||e.ctrlKey||!Number.isFinite(e.pointerId)||
      (e.buttons!==undefined&&(!Number.isInteger(e.buttons)||!(e.buttons&1))))return;
    // Reproject only for a new grab. Held pointers retain their original surface.
    if(!sameGripSurface(axis.surface,gripSurface())){
      locateGrip();
      if(!axis||grip.hidden||!sameGripSurface(axis.surface,gripSurface()))return;
    }
    const rect=grip.getBoundingClientRect(),radius=Math.min(rect.width,rect.height)/2;
    if(!(radius>0)||Math.hypot(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)>radius||
      !stage?.gripHit(e.clientX,e.clientY))return;
    // A real grip must never fall through to orbit if capture fails.
    orbit?.cancel();e.preventDefault();e.stopImmediatePropagation();
    try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)return;}catch(_){return;}
    drag={axis,pointer:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
      originDelta:q.params.delta,originExact:q.paramsExact.delta,moved:false,slop:e.pointerType==='touch'?5:3};
    grip.dataset.dragging='true';grip.focus({preventScroll:true});
  },true);
  function moveGrip(e,up=false){
    if(gripPinch){moveGripPinch(e,up);return;}
    if(!drag||e.pointerId!==drag.pointer)return;
    // Do not change physical volume with a stale or secondary contact.
    if(dirty||!currentFrame()||stage.hasGripPresented?.()!==true||e.isPrimary===false||e.ctrlKey||
      (drag.kind!==undefined&&e.pointerType!==undefined&&e.pointerType!==drag.kind)||
      (e.buttons!==undefined&&(!Number.isInteger(e.buttons)||(up?(e.buttons&1)!==0:!(e.buttons&1))))||
      (up&&e.button!==undefined&&e.button!==0)||canvas.hasPointerCapture?.(drag.pointer)===false){cancelGrip();return;}
    if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
    // A release can precede ResizeObserver and still report the new layout.
    if(!keepGripCapture())return;
    drag.lastX=e.clientX;drag.lastY=e.clientY;
    const basis=drag.axis,along=(e.clientX-drag.x)*basis.x+(e.clientY-drag.y)*basis.y;
    if(!drag.moved){
      if(Math.abs(along)<drag.slop)return;
      drag.moved=true;
    }
    // Keep the original physical registration. The same symmetric slop
    // protects the initial contact in either direction, not a permanently
    // subtracted stroke. Returning the real grip restores the original
    // diaphragm setting; the independent lung model still evolves.
    const stroke=Math.sign(along)*Math.max(0,Math.abs(along)-drag.slop);
    const value=clampDelta(drag.originDelta+stroke*100/basis.span);
    shift(stroke===0?drag.originExact:Math.round(value),true);e.preventDefault();
  }
  canvas.addEventListener('pointermove',moveGrip);
  canvas.addEventListener('pointerup',e=>{
    if(gripPinch?.points.has(e.pointerId)){moveGripPinch(e,true);return;}
    if(drag&&e.pointerId===drag.pointer){moveGrip(e,true);cancelGrip();}
  });
  for(const id of ['pointercancel','lostpointercapture'])canvas.addEventListener(id,e=>{
    if(drag&&e.pointerId===drag.pointer||gripPinch?.points.has(e.pointerId))cancelGrip();
  });
  grip.addEventListener('keydown',e=>{
    if(review||dirty||drag||gripPinch||!currentFrame()||stage.hasGripPresented?.()!==true||grip.hidden||e.altKey||e.ctrlKey||e.metaKey)return;
    const inc=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
    if(!inc)return;
    shift(clampDelta(Math.round(q.params.delta)+inc*(e.shiftKey?10:1)),true);e.preventDefault();
  });
  grip.addEventListener('blur',()=>{if(drag)cancelGrip();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){
    const returned=restoreReviewContext();shownFrame=null;cancelGrip();orbit?.cancel();stop();if(returned){locks();draw(false);}else syncReviewButtons();
  }else if(stage)sceneSoon();else evidence();});
  window.addEventListener('pagehide',()=>{pageAway=true;const returned=restoreReviewContext();shownFrame=null;cancelGrip();orbit?.cancel();stop();if(returned){locks();draw(false);}else syncReviewButtons();});
  window.addEventListener('pageshow',()=>{pageAway=false;if(stage)sceneSoon();else evidence();});
  window.addEventListener('blur',()=>{cancelGrip();orbit?.cancel();});

  function resetView(){cancelGrip();orbit?.cancel();camera={...original};pan={x:0,y:0};sceneSoon();}
  // This instrument's usable home is not the shared orbit's above-stage default.
  canvas.addEventListener('keydown',e=>{
    if(e.key!=='Home'||!stage||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();e.stopImmediatePropagation();resetView();
  },true);
  function applyCamera(n,pivot){
    if(n.zoom!==camera.zoom){
      const ratio=n.zoom/camera.zoom, reach=Math.max(0,n.zoom-1), rect=pivot?canvas.getBoundingClientRect():null,
        edge=x=>Math.max(-1,Math.min(1,x)),
        x=pivot&&rect.width>0?edge(2*(pivot.x-rect.left)/rect.width-1):0,
        y=pivot&&rect.height>0?edge(1-2*(pivot.y-rect.top)/rect.height):0,
        move=(before,at)=>Math.max(-reach,Math.min(reach,ratio*before+(1-ratio)*at));
      // Only the original gesture supplies the focal point. Holding it on
      // screen does not alter the zoom, orbit, or model.
      pan={x:move(pan.x,x),y:move(pan.y,y)};
    }
    camera=n;sceneSoon();
  }
  orbit=Orbit?.mount(canvas,{getCamera:()=>camera,anchorZoom:true,onCamera:applyCamera,enabled:()=>!!stage&&!waitingScene&&!pageAway&&view==='orbit'&&!drag&&!gripPinch});
  for(const id of views)get(id).addEventListener('click',()=>{
    if(!stage)return;
    cancelGrip();orbit?.cancel();view=id;views.forEach(v=>get(v).setAttribute('aria-pressed',String(v===view)));
    turns.forEach(b=>{b.disabled=view!=='orbit';});sceneSoon();
  });
  get('pitch').addEventListener('click',()=>orbit?.turn(0,30));get('yaw').addEventListener('click',()=>orbit?.turn(30,0));
  get('view-reset').addEventListener('click',resetView);
  get('flow').addEventListener('change',sceneSoon);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;fallback();});
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!contextLost)return;
    const returned=review?.dataOnly===true&&restoreReviewContext();
    contextLost=false;openStage();if(returned){locks();draw(false);}sceneSoon();
  });
  function viewportChanged(){
    keepGripCapture();sceneSoon();
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(viewportChanged).observe(viewport);else window.addEventListener('resize',viewportChanged);
  for(const el of document.querySelectorAll('[name=cb-prediction]'))el.addEventListener('change',()=>{
    if(review){for(const n of document.querySelectorAll('[name=cb-prediction]'))n.checked=n.value===prediction;return;}
    prediction=el.value;checked=false;locks();evidence();get('evidence-status').textContent='';
  });
  get('check').addEventListener('click',()=>{
    if(review||dirty||!prediction)return;
    checked=E?.canCheck?.(q)??(q.params.delta>0&&q.sealed.direction==='zero'&&q.sealed.steady===true);
    evidence();
    get('evidence-status').textContent=checked?
      '已核对：此时要同时看肺袋大小和净流量。':'先增大胸廓，再等到平衡。还不能用当前一刻核对。';
  });
  get('store').addEventListener('click',()=>{
    if(review)return;
    if(records.some(r=>r===q)||records.length>=24){get('evidence-status').textContent='这一刻已存过，或记录已满。';return;}
    // The same controls can begin from a different amount of air. Save
    // provenance beside the exact immutable current snapshot, not its values.
    savedStroke.set(q,stroke);records=[...records,q];get('evidence-status').textContent='已存同一时刻两组的体积和气流。';locks();evidence();
  });
  get('clear').addEventListener('click',()=>{if(review)return;records=[];locks();evidence();get('evidence-status').textContent='已清空手记。';});
  get('evidence').addEventListener('click',e=>{
    const host=get('evidence'),b=e.target?.closest?.('[data-breathing-review]');
    if(!b||!host.contains(b)||b.disabled||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const index=Number(b.getAttribute('data-breathing-review')),snapshot=verifiedRecord(index);
    if(!snapshot||!canReview()||b!==host.querySelector('[data-breathing-review="'+index+'"]'))return;
    if(review?.snapshot===snapshot){endReview();return;}
    const live=review?.live??{mode,view,camera,pan,flow:get('flow').checked},dataOnly=!currentFrame()&&currentDataReview();
    orbit?.cancel();cancelGrip();review={index,snapshot,live,...(dataOnly?{dataOnly:true}:{})};shownFrame=null;shownData=null;
    locks();draw();
    // A real 3D failure still returns to live. Only an already-established
    // no-stage fallback can use the independent original data readouts.
    if(!review||!(dataOnly?currentDataReview():currentFrame())){if(review)endReview(false);return;}
    (dataOnly?get('overview'):viewport).scrollIntoView?.({block:'start',behavior:'auto'});get('run').focus({preventScroll:true});
  });
  get('full').addEventListener('click',async()=>{try{fullFrom=get('full');await lab.requestFullscreen();}
    catch(_){get('full-status').textContent='当前窗口未能全屏，仍可直接投屏。';}});
  get('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    cancelGrip();orbit?.cancel();const active=document.fullscreenElement===lab;get('exit').hidden=!active;
    if(active)(stage?canvas:get('exit')).focus();else{fullFrom?.focus();fullFrom=null;}sceneSoon();
  });
  fill();locks();draw();
})();
