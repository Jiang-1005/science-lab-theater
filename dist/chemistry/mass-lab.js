(()=>{
  'use strict';
  const $=(id)=>document.getElementById('mass-'+id), C=globalThis.MassCore, O=globalThis.BuoyancyOrbit;
  if(!C||!O)return;
  const keys=['bicarbonate','acid','tare','escape'], fields=keys.map($), frame=$('viewport'), canvas=$('canvas'), fallback=$('fallback');
  const fresh=()=>({azimuth:342,elevation:39});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let result=C.solve(C.defaults,0), applied=result.params, entered=Object.fromEntries(keys.map(k=>[k,String(C.defaults[k])])), dirty=false, shot=null, bookedKeys=new Set(), sketch=fresh(), z=1, view='orbit', stage=null, drawId=0;
  let focusBalance=null,focusApparatus=false,parkedStage=null,restoreFrame=0,contextEpoch=0,painted3D=false, pending=null, presented=null, receipt=null,escapeApplyMode=false,escapeApplyEpoch=0;
  let pairMode=false,pairPose={azimuth:0,elevation:27.5},pairZoom=1,pairDrag=null,ruleFrame=null,returnView='orbit';
  try{stage=globalThis.MassStage?.create(canvas)??null;}catch(_){}
  const tell=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
  const decimal=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6,useGrouping:false});
  const digit=(n)=>decimal.format(n);
  const identity=(raw)=>{
    const [m,e]=String(raw).toLowerCase().replace(/^\+/, '').split('e');
    const [whole,part='']=m.split('.');
    let n=(whole+part).replace(/^-?0+/,''), power=Number(e||0)-part.length;
    if(!n||!/[1-9]/.test(n))return '0';
    const z=n.match(/0+$/)?.[0].length||0;
    if(z){n=n.slice(0,-z);power+=z;}
    return n+'e'+power;
  };
  const journalKey=params=>JSON.stringify(keys.map(k=>identity(params[k])));
  const rounded=(n)=>Number(digit(n));
  const g=(n)=>Number.isFinite(n)?(n>0&&rounded(n)===0?'<0.000001 g':digit(n)+' g'):'—';
  const approx=(x,y)=>Math.abs(x-y)<=5e-11;
  const label=()=>result.status==='no-reaction'?'没有反应：至少一项投料为零。两台秤的读数保持不变。':result.status==='ready'?'可先预测哪台秤会变轻。':result.status==='complete'?'演示结束。把乙秤上和秤外的质量加起来比较。':'当前为演示过程中的模型值，尚未到终态。';
  const inputValues=()=>Object.fromEntries(keys.map((k,i)=>[k,fields[i].value]));
  // The original exact Core, not Float64 or string spelling, decides
  // whether a draft changes the accepted weighing conditions.
  let resetEpoch=0,resetPress=null,resetKey=null;
  function equivalentDraft(draft,snapshot=C.solve(draft,0)){
    return snapshot.ok&&C.scaleChange(C.solve(applied,0),snapshot).ok;
  }
  function syncResetAction(){
    const button=$('reset'),action=dirty?'discard':'restart',caption=dirty?'撤回修改':'演示回到 0%';
    if(button.dataset.resetAction!==action||button.disabled!==!!shot)resetEpoch++;
    if(button.dataset.resetAction!==action){
      button.dataset.resetAction=action;button.textContent=caption;
      button.setAttribute('aria-label',dirty?'撤回未应用的参数修改，保留演示进度和双秤基准':caption);
    }
    button.disabled=!!shot;
  }
  function retireReset(){if(resetPress)resetPress.retired=true;if(resetKey)resetKey.retired=true;}
  const saveAllowed=()=>!dirty&&!shot&&!pending&&observationReady()&&!!result?.ok&&(result.status==='complete'||result.status==='no-reaction');
  function atomBook(){
    if(!$('atom-details').open)return;
    const t=$('atoms'), a=globalThis.MassAtoms?.model(result);
    t.replaceChildren();
    if(!a?.ok){tell('atoms-note','暂不显示未核对的元素账。');return;}
    for(const element of a.elements){
      const tr=document.createElement('tr'), key=document.createElement('th');key.scope='row';key.textContent=element;tr.append(key);
      for(const value of [a.initial[element],a.open.onScale[element],a.open.outside[element],a.open.accounted[element]]){
        const td=document.createElement('td');td.textContent=value>0&&rounded(value)===0?'<0.000001':digit(value);tr.append(td);
      }
      t.append(tr);
    }
    tell('atoms-note','只数物质里的原子，不计装置。显示值经过取舍。');
  }
  // This is another handle for the existing percent input, not a second reaction timeline.
  // Consumed extent and both residuals come directly from the same accepted mass solution.
  function mmol(n){return (n>0&&n<.001?Number(n.toPrecision(4)).toExponential().replace('e+','e'):String(Number(n.toPrecision(5))))+' mmol';}
  function pairRead(q){
    if(!q?.ok)return;
    const {bicarbonate:b,acid:a}=q.remaining,range=globalThis.MassStage?.amountRange?.(q)??150;
    tell('pair-extent',mmol(q.extent));tell('pair-left-b',mmol(b));tell('pair-left-a',mmol(a));tell('pair-max',mmol(range));
    for(const [id,v] of [['used-b',q.extent],['used-a',q.extent],['res-b',b],['res-a',a]])$('pair-'+id).style.width=(v/range*100)+'%';
  }
  function endPair(){
    const d=pairDrag;pairDrag=null;if(d)try{frame.releasePointerCapture?.(d.id);}catch(_){}
  }
  let pairAway=false;
  function pairDown(e){
    if(pairAway||!pairMode||!stage||view!=='orbit'||document.hidden||dirty||pending||shot||!observationReady()||stage.hasRulePresented?.(result)!==true||ruleFrame?.q!==result||ruleFrame.pose!==pairPose||ruleFrame.zoom!==pairZoom||
       touches.size||!Number.isInteger(e.pointerId)||e.pointerId<0||!['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary!==true||
       e.button!==0||e.buttons!==1||!zeroPoint(e)||!zeroTime(e)||!zeroModifiers(e))return false;
    const samples=zeroSamples(e);if(!samples||samples.length)return false;
    const v=stage.ruleDragAt?.(e.clientX,e.clientY,true,true);
    if(v==='short'){
      try{frame.focus({preventScroll:true});}catch(_){}
      tell('view-help','共用 mmol 刻度；金色是各已反应量，彩色是剩余量。滑块行程太短，请用演示进度。');
      e.preventDefault();return true;
    }
    if(!Number.isFinite(v))return false;
    const owner=stage,q=result,pose=pairPose,zoom=pairZoom;
    try{
      frame.setPointerCapture(e.pointerId);
      if(frame.hasPointerCapture?.(e.pointerId)!==true)return false;
      frame.focus({preventScroll:true});
    }catch(_){return false;}
    if(pairAway||document.hidden||stage!==owner||q!==result||pose!==pairPose||zoom!==pairZoom||
       !pairMode||view!=='orbit'||dirty||pending||shot||!observationReady()||owner.hasRulePresented?.(q)!==true){
      try{frame.releasePointerCapture(e.pointerId);}catch(_){}
      return true;
    }
    const b=frame.getBoundingClientRect();
    pairDrag={id:e.pointerId,type:e.pointerType,at:e.timeStamp,sampleAt:e.timeStamp,v,p:q.progress,params:q.params,q,stage:owner,pose,zoom,rect:[b.left,b.top,b.width,b.height]};
    e.preventDefault();return true;
  }
  function pairOwned(d,requireFrame=true){
    const rect=frame.getBoundingClientRect(),next=[rect.left,rect.top,rect.width,rect.height];
    return pairDrag===d&&!pairAway&&!document.hidden&&pairMode&&stage===d.stage&&canObserve(false)&&view==='orbit'&&
      !dirty&&!pending&&!shot&&d.q===result&&d.params===result.params&&d.pose===pairPose&&d.zoom===pairZoom&&
      frame.hasPointerCapture?.(d.id)===true&&next.every((n,i)=>n===d.rect[i])&&(!requireFrame||
      observationReady()&&d.stage.hasRulePresented?.(result)===true&&ruleFrame?.q===result&&ruleFrame.pose===d.pose&&ruleFrame.zoom===d.zoom);
  }
  // Preview one exact solution on the current physical ruler; only publish
  // its model and ledger when the original stage confirms that submission.
  function presentPair(d,progress){
    const prior=result,owner=d.stage,previousReceipt=receipt,previousRule=ruleFrame;
    const snapshot=C.solve(applied,progress);
    if(!snapshot.ok||snapshot.params!==d.params){endPair();return false;}
    let submitted=false;
    try{
      submitted=owner.render({result:snapshot,camera:{...d.pose,zoom:d.zoom},view:'orbit',amountRule:true,
        scaleReference:refFrame(snapshot),progress:snapshot.progress})===true&&owner.hasRulePresented?.(snapshot)===true;
    }catch(_){}
    if(!submitted||!pairOwned(d,false)||receipt!==previousReceipt||ruleFrame!==previousRule){
      if(pairDrag===d)endPair();
      // The stage may already have updated its geometry without actually
      // drawing it. Keep the last accepted model and let the existing draw
      // path restore that state (or select its original data fallback).
      if(result===prior&&stage===owner&&pairMode&&view==='orbit'){
        presented=null;receipt=null;ruleFrame=null;
        if(!pairAway&&!document.hidden)draw();
        panel();
      }
      return false;
    }
    result=snapshot;d.q=snapshot;painted3D=true;
    markPresented();ruleFrame={q:snapshot,pose:d.pose,zoom:d.zoom};
    pairRead(snapshot);panel();return true;
  }
  function pairMove(e,final=false){
    const d=pairDrag;if(!d||d.id!==e.pointerId)return false;
    // The physical ruler uses the same complete owned hardware packet
    // validation as the original linked zero key, not merely its endpoint.
    const sequence=zeroSequence(d,e,final);
    if(!sequence||!pairOwned(d)){endPair();return true;}
    const v=stage.ruleDragAt?.(e.clientX,e.clientY,false);
    if(!Number.isFinite(v)){endPair();return true;}
    d.at=e.timeStamp;d.sampleAt=sequence.at;
    const p=Math.max(0,Math.min(100,Math.round((d.p+(v-d.v))*100)))/100;
    if(p!==result.progress)presentPair(d,p);
    e.preventDefault();return true;
  }
  function pairUp(e,kind){
    const d=pairDrag;if(!d||d.id!==e.pointerId)return false;
    if(kind==='lostpointercapture'&&frame.hasPointerCapture?.(d.id)===true)return true;
    if(kind==='pointerup')pairMove(e,true);
    if(pairDrag===d)endPair();return true;
  }
  // This changes the readout's reference, never the mass, boundary or simulation time.
  let balanceRef=null,zeroPress=null;
  const canZero=()=>!!result?.ok&&!dirty&&!shot&&!pending&&!pairMode&&observationReady()&&!restoreFrame;
  function deltaNumber(v,sign){
    if(!sign)return {value:'0.000',small:''};
    const n=Math.abs(v),prefix=sign<0?'−':'+';
    if(n<.000001)return {value:'<0.000001',small:sign<0?'微减':'微增'};
    const digits=n<.001?Math.min(6,Math.max(3,Math.ceil(-Math.log10(n)))):3;
    return {value:prefix+n.toFixed(digits),small:''};
  }
  function refFrame(sample=result){
    if(!balanceRef||!C.scaleChange)return null;
    const d=C.scaleChange(balanceRef,sample);if(!d.ok)return null;
    const pct=String(Number((balanceRef.progress*100).toFixed(3))),s={pct};
    for(const key of ['retained','open']){
      const side=deltaNumber(d[key],d[key+'Sign']);
      s[key]={value:side.value,note:(side.small?side.small+' · ':'')+'相对 '+pct+'%',delta:d[key],small:side.small};
    }return s;
  }
  function paintRef(){
    const d=refFrame(),enabled=!!d;$('delta-ledger').hidden=!enabled||pairMode;$('delta-clear').hidden=!enabled;
    $('delta-set').disabled=!canZero();$('delta-clear').disabled=!canZero();
    tell('abs-left',enabled?'甲秤 · 绝对':'甲秤');tell('abs-right',enabled?'乙秤 · 绝对':'乙秤');
    if(d){tell('delta-baseline','与 '+d.pct+'% 时相比');
      for(const key of ['retained','open']){const r=d[key];tell('delta-'+key,(r.small?r.small+' ':'')+r.value+' g');}}
  }
  function setZero(){
    if(!canZero())return false;
    const d=C.scaleChange?.(result,result);if(!d?.ok)return false;
    balanceRef=result;draw();panel();return true;
  }
  function stopZero(redraw=true){
    if(!zeroPress)return;const id=zeroPress.id;zeroPress=null;stage?.setZeroKeyPressed?.(null);if(redraw)queue();
    if(frame.hasPointerCapture?.(id))try{frame.releasePointerCapture(id);}catch(_){}
  }
  const zeroRect=()=>{const b=frame.getBoundingClientRect();return [b.left,b.top,b.width,b.height].join(',');};
  const zeroPoint=e=>Number.isFinite(e?.clientX)&&Number.isFinite(e?.clientY);
  const zeroTime=e=>Number.isFinite(e?.timeStamp)&&e.timeStamp>=0;
  const zeroModifiers=e=>!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey;
  function zeroIdentity(s,e){
    return e?.pointerId===s.id&&e.pointerType===s.type&&e.isPrimary===true&&zeroPoint(e)&&zeroTime(e)&&zeroModifiers(e);
  }
  function zeroOwned(s){
    return s.stage===stage&&view==='orbit'&&canZero()&&s.q===result&&s.rect===zeroRect()&&frame.hasPointerCapture?.(s.id)===true;
  }
  function zeroSamples(e){
    try{const a=e.getCoalescedEvents?.()??[];return Array.isArray(a)?a:null;}catch(_){return null;}
  }
  // Validate the complete native sample sequence before consuming a motion
  // or a final release. Event and coalesced clocks are separate; a delivered
  // parent may be newer than the latest hardware sample in that event.
  function zeroSequence(s,e,final){
    if(!zeroIdentity(s,e)||e.timeStamp<s.at||e.button!==(final?0:-1)||e.buttons!==(final?0:1))return null;
    const samples=zeroSamples(e);if(!samples)return null;
    let at=s.sampleAt;
    for(const p of samples){
      if(!zeroIdentity(s,p)||p.timeStamp<at||p.timeStamp>e.timeStamp||
         (p.type!==undefined&&p.type!==''&&p.type!=='pointermove')||p.button!==-1||p.buttons!==1)return null;
      at=p.timeStamp;
    }
    return {samples,at:samples.length?at:e.timeStamp};
  }
  function zeroDown(e){
    if(zeroPress){stopZero();return false;}
    if(!stage||touches.size||view!=='orbit'||!Number.isInteger(e.pointerId)||e.pointerId<0||
       !['mouse','touch','pen'].includes(e.pointerType)||e.button!==0||e.buttons!==1||
       e.isPrimary!==true||!zeroPoint(e)||!zeroTime(e)||!zeroModifiers(e)||!canZero())return false;
    const samples=zeroSamples(e);if(!samples||samples.length)return false;
    const k=stage.zeroKeyAt?.(e.clientX,e.clientY);if(!k)return false;
    try{
      frame.focus({preventScroll:true});frame.setPointerCapture(e.pointerId);
      if(frame.hasPointerCapture?.(e.pointerId)!==true){e.preventDefault();return true;}
    }catch(_){e.preventDefault();return true;}
    zeroPress={id:e.pointerId,type:e.pointerType,at:e.timeStamp,sampleAt:e.timeStamp,k,q:result,stage,rect:zeroRect(),x:e.clientX,y:e.clientY};
    stage.setZeroKeyPressed?.(k);queue();e.preventDefault();return true;
  }
  function zeroMove(e){
    if(zeroPress?.id!==e.pointerId)return false;
    const s=zeroPress,sequence=zeroSequence(s,e,false);
    if(!zeroOwned(s)||!sequence){stopZero();return true;}
    s.at=e.timeStamp;s.sampleAt=sequence.at;
    if([...sequence.samples,e].some(p=>Math.hypot(p.clientX-s.x,p.clientY-s.y)>6)){
      // A genuine drag still hands back to the original camera path.
      zeroPress=null;stage?.setZeroKeyPressed?.(null);queue();touches.set(s.id,{x:s.x,y:s.y});return false;
    }
    return true;
  }
  function zeroUp(e,kind){
    if(zeroPress?.id!==e.pointerId)return false;
    const s=zeroPress;
    if(kind==='lostpointercapture'&&frame.hasPointerCapture?.(s.id)===true)return true;
    const sequence=kind==='pointerup'?zeroSequence(s,e,true):null,
      commit=!!sequence&&zeroOwned(s)&&Math.hypot(e.clientX-s.x,e.clientY-s.y)<=6&&
        !sequence.samples.some(p=>Math.hypot(p.clientX-s.x,p.clientY-s.y)>6)&&stage?.zeroKeyAt?.(e.clientX,e.clientY)===s.k;
    stopZero();if(commit)setZero();return true;
  }
  window.addEventListener('pagehide',()=>{pairAway=true;stopZero();endPair();paintBoundaryApply();});
  window.addEventListener('pageshow',()=>{pairAway=false;queue();});
  $('delta-set').addEventListener('click',setZero);
  $('delta-clear').addEventListener('click',()=>{if(!balanceRef||!canZero())return;stopZero();balanceRef=null;draw();panel();});
  function panel(){
    paintRef();
    const open=result.open, left=result.retained, p=result.progress;
    tell('before',g(result.before));tell('gas',g(result.gasProduced));tell('retained',g(left.onScale));tell('open',g(open.onScale));
    tell('escaped',g(open.escaped));tell('accounted',g(open.accounted));
    tell('open-gas-retained',g(result.ok===true?result.openGasRetained:null));
    const consistent=approx(rounded(open.onScale)+rounded(open.escaped),rounded(open.accounted));
    tell('equation',consistent&&rounded(open.escaped)>0?'乙秤上 '+g(open.onScale)+' ＋ 秤外 '+g(open.escaped)+' ＝ 起始 '+g(open.accounted):open.escaped>0?'末位取舍会让显示值略有出入；模型的秤内与秤外合计等于起始质量。':'没有 CO₂ 越过称量边界，乙秤读数不变。');
    const pct=p!==1?Math.min(99,Math.floor(p*100+1e-8)):100;
    $('progress').value=String(pct);tell('pct',pct+'%');
    $('start').disabled=$('stage-play').disabled=dirty||!!shot||!!pending;
    $('cancel').disabled=!shot;
    syncResetAction();
    $('progress').disabled=dirty||!!shot;
    paintBoundaryApply();
    $('save').disabled=!saveAllowed();
    fields.forEach(el=>{el.disabled=!!shot;});
    tell('status',dirty?'参数尚未应用。现在显示上一次有效实验。':pending?'观察区恢复后呈现新读数，当前仍是上一组。':canObserve()&&!observationReady()?'观察画面尚未更新；可切到正面数据图再记录。':label());atomBook();
  }
  let lastEvidence='', anim=0;
  const angle=(v)=>String(Math.round(v)||0)+'°';
  const isFront=()=>view==='front'||!stage;
  function selectSurface(front){
    frame.dataset.view=front?'data':'scene';canvas.hidden=front;fallback.hidden=!front;
    frame.dataset.amountRule=String(pairMode);$('delta-ledger').hidden=!balanceRef||pairMode;
    $('evidence').hidden=front&&pairMode;$('pair-diagram').hidden=!(front&&pairMode);
    $('pair-ledger').hidden=!pairMode;
  }
  const hasLayout=(n)=>{
    const r=n.getBoundingClientRect();
    return r.width>1&&r.height>1;
  };
  const canObserve=(front=isFront())=>!document.hidden&&hasLayout(frame)&&
    (front?hasLayout(fallback)&&hasLayout($(pairMode?'pair-diagram':'evidence')):hasLayout(canvas));
  const currentSurface=()=>isFront()?$(pairMode?'pair-diagram':'evidence'):canvas;
  function markPresented(){
    const node=currentSurface(),b=node.getBoundingClientRect();
    if(canObserve()){presented=result;receipt={node,pair:pairMode,w:b.width,h:b.height};}
  }
  function observationReady(){
    if(!receipt||presented!==result||!canObserve()||receipt.node!==currentSurface()||receipt.pair!==pairMode)return false;
    const b=receipt.node.getBoundingClientRect();
    return b.width===receipt.w&&b.height===receipt.h&&(isFront()||stage?.hasPresented?.(result)!==false);
  }
  function draw(){
    drawId=0;presented=null;receipt=null;ruleFrame=null;
    const pose=O.angles(pairMode?pairPose:sketch);
    let front=isFront();
    selectSurface(front);
    if(!front&&canObserve(front)){
      try{
        const rendered=stage.render({result,camera:pairMode?{...pairPose,zoom:pairZoom}:{...sketch,zoom:z,...(focusBalance?{balance:focusBalance,fitApparatus:focusApparatus}:{})},view:'orbit',amountRule:pairMode,scaleReference:refFrame(),progress:result.progress});
        if(rendered!==false&&rendered!==null){painted3D=true;markPresented();ruleFrame=pairMode?{q:result,pose:pairPose,zoom:pairZoom}:null;}
        else if(rendered===null){stopZero(false);endPair();touches.clear();}
        else{
          // The renderer can report loss before its context-loss event arrives.
          // Use the existing data surface for the new observation immediately.
          stopZero(false);endPair();touches.clear();ruleFrame=null;
          if(painted3D)parkedStage=stage;else try{stage.destroy();}catch(_){}
          stage=null;front=true;lastEvidence='';selectSurface(front);
        }
      }catch(_){
        try{stage.destroy();}catch(__){}
        stage=null;painted3D=false;view='front';front=true;selectSurface(front);
      }
    }
    if(front&&canObserve(front)){
      const svg=$('evidence');
      const signature=JSON.stringify(result)+'|'+Math.round(svg.clientWidth||1)+'×'+Math.round(svg.clientHeight||1);
      if(!pairMode&&signature!==lastEvidence){
        globalThis.MassEvidence?.render(svg,{result,progress:result.progress,showTotals:true});
        lastEvidence=signature;
      }
      if(!pairMode){
        // The data route is independently observable only with its own
        // rendered scale marks; equal mass is not a frame from another state.
        const read=k=>svg.querySelector('[data-mass-reading="'+k+'"]')?.getAttribute('data-value');
        if(svg.getAttribute('data-mass-phase')===result.status&&
           ['retained','open'].every(k=>read(k)!=null&&Number(read(k))===result[k].onScale))markPresented();
      }
    }
    if(pairMode&&canObserve(front)){pairRead(result);if(front)markPresented();}
    $('pair-mode').setAttribute('aria-pressed',String(pairMode));
    $('orbit').disabled=!stage;
    $('orbit').setAttribute('aria-pressed',String(!front&&!pairMode));
    $('front').setAttribute('aria-pressed',String(front&&!pairMode));
    $('view-reset').disabled=!stage;
    tell('angle',front?'正面数据':angle(pose.azimuth)+' · 俯仰 '+angle(pose.elevation));
    tell('view-help',pairMode?'共用 mmol 刻度；金色是各已反应量，彩色是剩余量。'+(front?'用演示进度调整。':'拖实体滑块或用演示进度。'):!stage?'当前显示数据图，实验参数与记录仍可用。':front?'正面对照图 · 两组共用同一质量刻度':'对准秤台滚轮或双指放大 · 1 看甲、2 看乙 · Home 还原');
  }
  function suspendObservation(){
    if(anim)cancelAnimationFrame(anim);
    anim=0;if(shot)shot.last=null;
  }
  function queue(){
    // A bracket can collapse while the document is still visible. Wait for
    // its selected observation surface, not the old WebGL backing buffer.
    if(shot){
      if(!canObserve())suspendObservation();
      else if(!anim)anim=requestAnimationFrame(play);
      return;
    }
    if(!drawId&&!restoreFrame)drawId=requestAnimationFrame(()=>{
      if(pending&&canObserve())present(pending);
      else {
        draw();$('save').disabled=!saveAllowed();paintRef();paintBoundaryApply();
        // A new camera/resize submission may be the first real recovery.
        // Do not leave the observation warning after its frame is ready,
        // or replace unrelated cancel/configuration receipts.
        const warning='观察画面尚未更新；可切到正面数据图再记录。';
        if(!dirty&&canObserve()&&!observationReady())tell('status',warning);
        else if($('status').textContent===warning&&observationReady())tell('status',label());
      }
    });
  }
  function present(snapshot,rollback=false){
    if(drawId){cancelAnimationFrame(drawId);drawId=0;}
    selectSurface(isFront());
    // Manual scrubbing, applying, and reduced-motion completion must not
    // archive a new reading while its selected observation surface cannot
    // be drawn. Preserve the last actual presentation; the latest request
    // replaces earlier deferred requests. Cancel may restore a previously
    // observed snapshot immediately, but Save still requires a drawn frame.
    if(!rollback&&!canObserve()){
      pending=snapshot;draw();panel();return;
    }
    pending=null;result=snapshot;
    // Original order (panel now, instrument next frame) let a new CO₂ debit
    // and even the terminal Save button appear beside an old scale reading.
    // Stage, mass ledger and atoms now belong to one presentation tick.
    draw();
    panel();
  }
  function solve(value){const snapshot=C.solve(applied,value);if(!snapshot.ok)return false;present(snapshot);return true;}
  function statusConfig(msg,bad=false){$('config').dataset.error=String(bad);tell('config',msg);}
  // This is a counterfactual of the same reacted amount in the ideal
  // weighing ledger, not a change to reaction kinetics or gas pressure.
  function boundaryIntent(draft=inputValues()){
    if(!dirty||pairMode||!result?.ok||result.progress<=0||result.gasProduced<=0||
       keys.some(k=>k!=='escape'&&identity(draft[k])!==identity(entered[k]))||
       identity(draft.escape)===identity(entered.escape))return false;
    return C.solve(draft,0).ok;
  }
  function boundaryAllowed(){
    return !shot&&!pending&&!restoreFrame&&!pairAway&&!pairMode&&!zeroPress&&!pairDrag&&!touches.size&&
      result.params===applied&&observationReady();
  }
  function paintBoundaryApply(){
    const mode=boundaryIntent(),disabled=!!shot||mode&&!boundaryAllowed(),button=$('apply');
    if(mode!==escapeApplyMode||disabled!==button.disabled)escapeApplyEpoch++;
    escapeApplyMode=mode;tell('apply',mode?'同进度对照':'应用参数');
    button.disabled=disabled;
  }
  function apply(ev){
    ev.preventDefault();
    const draft=inputValues(),sameProgress=boundaryIntent(draft);
    if(sameProgress!==escapeApplyMode||(sameProgress&&!boundaryAllowed())){
      paintBoundaryApply();statusConfig('当前对照未就绪；保留草稿，恢复后再对照。');return;
    }
    stopZero();endPair();if(shot)return;
    fields.forEach(e=>e.removeAttribute('aria-invalid'));
    const newValue=C.solve(draft,sameProgress?result.progress:0);
    if(!newValue.ok){
      const f=keys.indexOf(newValue.field);
      if(f!==-1){fields[f].setAttribute('aria-invalid','true');fields[f].focus();}
      dirty=true;statusConfig((newValue.message||'请检查数值。')+' 未应用，保留上一组。',true);panel();return;
    }
    const changed=!equivalentDraft(draft,newValue);
    if(!changed){
      restoreDraft('参数未变，保留当前演示进度和双秤基准。');
      return;
    }
    resetEpoch++;applied=newValue.params;entered=draft;dirty=false;
    balanceRef=null;
    tell('journal-hint','记录一次终态，再只改一个参数。');
    statusConfig(sameProgress?'同进度模型：仅改乙组 CO₂ 秤外比例。':'已应用。两台秤使用同一组投料。');present(newValue);
  }
  // A native button press owns its original comparison/default meaning.
  // Do not let a delayed click turn a comparison into an ordinary reset.
  const boundaryButton=$('apply');
  const boundaryStamp=()=>({mode:escapeApplyMode,epoch:escapeApplyEpoch,q:result,applied,
    key:journalKey(inputValues()),retired:false});
  const boundaryOwn=s=>!!s&&!s.retired&&s.mode===escapeApplyMode&&s.epoch===escapeApplyEpoch&&
    s.q===result&&s.applied===applied&&s.key===journalKey(inputValues())&&(!s.mode||boundaryAllowed());
  let boundaryPress=null,boundarySpace=null;
  boundaryButton.addEventListener('pointerdown',()=>{boundaryPress=boundaryStamp();});
  boundaryButton.addEventListener('pointercancel',()=>{if(boundaryPress)boundaryPress.retired=true;});
  boundaryButton.addEventListener('blur',()=>{if(boundaryPress)boundaryPress.retired=true;if(boundarySpace)boundarySpace.retired=true;});
  boundaryButton.addEventListener('keydown',e=>{if(e.key===' '&&!e.repeat)boundarySpace=boundaryStamp();});
  boundaryButton.addEventListener('keyup',e=>{
    if(e.key===' '){if((boundarySpace?.mode||escapeApplyMode)&&!boundaryOwn(boundarySpace))e.preventDefault();boundarySpace=null;}
  });
  boundaryButton.addEventListener('click',e=>{
    const press=boundaryPress;
    if(e.detail>0){boundaryPress=null;if((press?.mode||escapeApplyMode)&&!boundaryOwn(press))e.preventDefault();}
    else if(press)press.retired=true;
  });
  $('form').addEventListener('submit',apply);
  $('atom-details').addEventListener('toggle',atomBook);
  for(const e of fields)e.addEventListener('input',()=>{
    stopZero();endPair();if(shot)return;
    resetEpoch++;dirty=!equivalentDraft(inputValues());e.removeAttribute('aria-invalid');
    statusConfig(!dirty?'参数未变，保留当前演示进度和双秤基准。':boundaryIntent()?'仅改逸出比例；可同进度对照。':'修改后先点「应用参数」。');panel();
  });
  $('progress').addEventListener('input',()=>{endPair();if(!shot&&!dirty)solve(Number($('progress').value)/100);});
  function play(t){
    anim=0;
    if(!shot)return;
    // ResizeObserver may run after this already-queued animation callback.
    if(!canObserve()){suspendObservation();return;}
    if(shot.last!==null)shot.elapsed+=Math.max(0,t-shot.last);
    shot.last=t;
    const p=Math.min(1,shot.elapsed/2400);
    if(p>=1){shot=null;solve(1);return;}
    solve(p);anim=requestAnimationFrame(play);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stopZero();endPair();suspendObservation();paintBoundaryApply();}
    else queue();
  });
  function begin(){
    stopZero();endPair();if(shot||dirty||pending)return;
    if(reduced.matches||result.status==='no-reaction'){solve(1);return;}
    shot={last:null,elapsed:0,prior:result};
    solve(0);
    queue();
  }
  $('start').addEventListener('click',begin);
  $('stage-play').addEventListener('click',begin);
  $('cancel').addEventListener('click',()=>{
    if(!shot)return;
    cancelAnimationFrame(anim);anim=0;const prior=shot.prior;shot=null;
    present(prior,true);tell('status','已取消，回到演示前的状态。');
  });
  function restoreDraft(message){
    // Only discard unsubmitted text. A prior accepted/deferred snapshot,
    // the exact balance reference, camera, history and observation receipt
    // stay owned by the existing presentation route.
    resetEpoch++;dirty=false;
    fields.forEach((e,i)=>{e.removeAttribute('aria-invalid');e.value=entered[keys[i]];});
    statusConfig(message);panel();
  }
  const resetButton=$('reset');
  const resetStamp=()=>({epoch:resetEpoch,action:resetButton.dataset.resetAction,q:result,applied,entered,pending,
    raw:JSON.stringify(inputValues()),retired:false});
  const resetOwn=s=>!!s&&!s.retired&&s.epoch===resetEpoch&&s.action===resetButton.dataset.resetAction&&
    s.q===result&&s.applied===applied&&s.entered===entered&&s.pending===pending&&s.raw===JSON.stringify(inputValues());
  resetButton.addEventListener('pointerdown',e=>{
    if(resetKey)resetKey.retired=true;
    resetPress={...resetStamp(),id:e.pointerId,retired:e.isPrimary!==true||e.button!==0||
      !Number.isInteger(e.pointerId)||e.pointerId<0};
  });
  resetButton.addEventListener('pointercancel',e=>{if(resetPress?.id===e.pointerId)resetPress.retired=true;});
  resetButton.addEventListener('keydown',e=>{
    if(![' ','Enter'].includes(e.key))return;
    if(e.repeat){e.preventDefault();return;}
    if(resetPress)resetPress.retired=true;
    resetKey={...resetStamp(),key:e.key};
  });
  resetButton.addEventListener('keyup',e=>{
    if(resetKey?.key===e.key&&!resetOwn(resetKey)){resetKey.retired=true;e.preventDefault();}
  });
  resetButton.addEventListener('blur',retireReset);
  window.addEventListener('blur',retireReset);window.addEventListener('pagehide',retireReset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)retireReset();});
  resetButton.addEventListener('click',e=>{
    const fromPointer=e.detail>0||['mouse','pen','touch'].includes(e.pointerType);
    const press=fromPointer?resetPress:resetKey;
    const other=fromPointer?resetKey:resetPress;
    if(fromPointer)resetPress=null;else resetKey=null;
    if(shot||pairAway||document.hidden||e.detail>1)return;
    // A normal keyboard/assistive activation may have no pointerdown.
    // A captured stale press, however, never changes the meaning of this
    // existing button or resets the experiment after a canceled edit.
    if((fromPointer||press)&&(!resetOwn(press)||fromPointer&&Number.isInteger(e.pointerId)&&
        e.pointerId>=0&&e.pointerId!==press.id)||other&&!other.retired)return;
    const currentDirty=!equivalentDraft(inputValues());
    if(currentDirty!==dirty){dirty=currentDirty;panel();return;}
    endPair();stopZero();
    if(dirty){restoreDraft('已撤回未应用的修改，保留当前演示进度和双秤基准。');return;}
    balanceRef=null;resetEpoch++;dirty=false;
    fields.forEach((e,i)=>{e.removeAttribute('aria-invalid');e.value=entered[keys[i]];});
    statusConfig('已恢复本组已应用的参数。');solve(0);
  });
  function insertRecord(entry){
    const t=$('records'),tr=document.createElement('tr');
    for(const data of entry){const td=document.createElement('td');td.textContent=data;tr.append(td);}
    // Keep each accepted session observation, including the first reference
    // experiment. Add only the new row; never rebuild or evict older evidence.
    t.insertBefore(tr,t.firstChild);
  }
  $('save').addEventListener('click',()=>{
    if(!saveAllowed()){
      if(!dirty&&!shot&&!pending&&['complete','no-reaction'].includes(result.status)){
        $('save').disabled=true;tell('status','观察画面尚未更新；可切到正面数据图再记录。');
      }
      return;
    }
    const q=result, key=journalKey(entered);
    if(bookedKeys.has(key)){tell('journal-hint','参数相同的终态已经记录。');return;}
    insertRecord([entered.bicarbonate+' / '+entered.acid+(q.status==='no-reaction'?'（无反应）':''),entered.tare+' g',entered.escape+'%',g(q.retained.onScale),g(q.open.onScale),g(q.open.escaped),g(q.open.accounted)]);
    bookedKeys.add(key);tell('journal-hint','已记录 '+bookedKeys.size+' 组，可只改一项参数做下一组对照。');
  });
  const clamp=(val,min,max)=>Math.max(min,Math.min(max,val));
  const turn=(az,el)=>{stopZero();endPair();if(pairMode)pairPose=O.turn(pairPose,az,el);else sketch=O.turn(sketch,az,el);queue();};
  const zoom=(m,p)=>{stopZero();
    endPair();if(pairMode){pairZoom=clamp(pairZoom*m,.68,2.35);queue();return;}
    const next=clamp(z*m,.8,2.4);
    if(next<=1){focusBalance=null;focusApparatus=false;}
    else if(z<=1&&p)focusBalance=stage?.balanceAt?.(p.x,p.y)??null;
    z=next;queue();
  };
  const touches=new Map();
  const span=()=>{const p=[...touches.values()];return Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);};
  frame.addEventListener('pointerdown',(e)=>{
    if(pairDrag){endPair();touches.clear();return;}
    if(zeroDown(e)||pairDown(e))return;
    if(view!=='orbit'||!stage||touches.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{frame.focus({preventScroll:true});frame.setPointerCapture(e.pointerId);}catch(_){}
    paintBoundaryApply();e.preventDefault();
  });
  frame.addEventListener('pointermove',(e)=>{
    if(zeroMove(e)||pairMove(e))return;
    const prev=touches.get(e.pointerId);if(!prev||view!=='orbit')return;
    const before=touches.size===2?span():null;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before!==null){
      if(before>5){
        const [a,b]=touches.values();
        // Use the midpoint of the original two contacts, not the first
        // finger's new position after it has already moved outward.
        zoom(span()/before,{x:(a.x+b.x+prev.x-e.clientX)/2,y:(a.y+b.y+prev.y-e.clientY)/2});
      }
    }
    else turn((prev.x-e.clientX)*.50,(prev.y-e.clientY)*.39);
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(key,(e)=>{
    if(zeroUp(e,key))return;
    if(pairUp(e,key))return;
    touches.delete(e.pointerId);paintBoundaryApply();
  });
  frame.addEventListener('blur',()=>{stopZero();endPair();touches.clear();paintBoundaryApply();});
  window.addEventListener('blur',()=>{stopZero();endPair();touches.clear();paintBoundaryApply();});
  frame.addEventListener('wheel',(e)=>{if(view!=='orbit'||!stage)return;e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-120,120)*.0018),{x:e.clientX,y:e.clientY});},{passive:false});
  frame.addEventListener('keydown',(e)=>{
    if(e.key==='Escape'&&zeroPress){stopZero();e.preventDefault();return;}
    if(e.key==='Escape'&&pairMode){setPair(false);e.preventDefault();return;}
    if(!stage||view!=='orbit'||e.ctrlKey||e.metaKey||e.altKey)return;
    stopZero();endPair();const n=e.shiftKey?30:15;
    if(e.key==='ArrowLeft')turn(n,0);
    else if(e.key==='ArrowRight')turn(-n,0);
    else if(e.key==='ArrowUp')turn(0,n);
    else if(e.key==='ArrowDown')turn(0,-n);
    else if(e.key==='+'||e.key==='=')zoom(1.13);
    else if(e.key==='-')zoom(1/1.13);
    else if(e.key==='1'||e.key==='2'){if(pairMode)setPair(false,'orbit');focusBalance=e.key==='1'?'retained':'open';focusApparatus=true;z=2.4;queue();}
    else if(e.key==='Home'){if(pairMode){pairPose={azimuth:0,elevation:27.5};pairZoom=1;}else{sketch=fresh();focusBalance=null;focusApparatus=false;z=1;}queue();}
    else return;
    e.preventDefault();
  });
  function setPair(on,after){stopZero();
    endPair();ruleFrame=null;touches.clear();
    if(on&&!pairMode){returnView=view;pairPose={azimuth:0,elevation:27.5};pairZoom=1;view='orbit';}
    if(!on&&pairMode)view=after||returnView;
    pairMode=on;lastEvidence='';selectSurface(isFront());paintBoundaryApply();queue();
  }
  $('pair-mode').addEventListener('click',()=>setPair(!pairMode));
  function selectView(v){stopZero();setPair(false,v);view=v;lastEvidence='';selectSurface(isFront());queue();}
  $('orbit').addEventListener('click',()=>{if(stage)selectView('orbit');});
  $('front').addEventListener('click',()=>selectView('front'));
  $('view-reset').addEventListener('click',()=>{stopZero();endPair();if(pairMode){pairPose={azimuth:0,elevation:27.5};pairZoom=1;}else{sketch=fresh();focusBalance=null;focusApparatus=false;z=1;}queue();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stopZero();endPair();contextEpoch++;
    if(restoreFrame){cancelAnimationFrame(restoreFrame);restoreFrame=0;}
    if(e.isTrusted===true&&painted3D){
      if(stage)parkedStage=stage;
    }else{
      try{(stage??parkedStage)?.destroy();}catch(_){}
      parkedStage=null;painted3D=false;
    }
    // Keep the selected view and pose; no renderer for now means live data.
    stage=null;touches.clear();lastEvidence='';present(pending??result);if(shot)queue();
  });
  canvas.addEventListener('webglcontextrestored',e=>{
    if(e.isTrusted!==true||!parkedStage)return;
    const epoch=++contextEpoch;
    if(restoreFrame)cancelAnimationFrame(restoreFrame);
    if(drawId){cancelAnimationFrame(drawId);drawId=0;}
    restoreFrame=requestAnimationFrame(()=>{
      restoreFrame=0;
      if(epoch!==contextEpoch||!parkedStage)return;
      // Three restores its existing resources first. Present the latest
      // accepted reading, not the loss-time frame, without touching the
      // model clock, history, uncommitted fields or chosen data view.
      stage=parkedStage;parkedStage=null;lastEvidence='';present(pending??result);if(shot)queue();
    });
  });
  $('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('experiment').requestFullscreen();}catch(_){tell('status','当前浏览器不允许页面全屏。');}});
  $('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{$('exit-full').hidden=!document.fullscreenElement;queue();});
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>{if(zeroPress&&zeroPress.last!==zeroRect())stopZero();if(pairDrag){const b=frame.getBoundingClientRect();if([b.left,b.top,b.width,b.height].some((n,i)=>n!==pairDrag.rect[i]))endPair();}queue();});
    for(const n of [frame,canvas,fallback,$('evidence')])observer.observe(n);
  }
  else window.addEventListener('resize',queue);
  present(result);
})();
