(() => {
  'use strict';
  const {TransformerTurnsCore:C,TurnsRatioEvidence:E,TurnsRatioStage:G,BuoyancyOrbit:O}=globalThis;
  const ids='turns-lab turns-full turns-exit swap-turns coil-primary coil-secondary turns-canvas turns-diagram turns-viewport turns-orientation turns-view diagram-mode view-front view-top view-connect coil-close zoom-in zoom-out primary-turns secondary-turns primary-turns-value secondary-turns-value input-rms power-toggle primary-rms secondary-rms turns-ratio record-reading record-count record-status record-log turns-evidence reset-turns turns-reference-bar turns-reference'.split(' ');
  const e=Object.fromEntries(ids.map(k=>[k,document.getElementById(k)]));
  if(Object.values(e).some(n=>!n))return;
  const canvas=e['turns-canvas'], svg=e['turns-diagram'], box=e['turns-viewport'];
  const frontPose={azimuth:0,elevation:24,zoom:1}, topPose={azimuth:0,elevation:90,zoom:1};
  // The front-facing meter heads hide their two rear branch leads at 24°.
  // The connection view shows their actual routes without moving any part.
  const connectPose={azimuth:0,elevation:69,zoom:1};
  let q=C?.initial?.(), records=[], comparison=null, stage=null, retained=null, pointer=null, drawn=false, presented=null, contextEpoch=0,pageAway=false;
  let camera={...connectPose}, view='connect',meterReturn=null,selectorReturn=null,wholeReturn=null;
  let baselineRef=null,baselineOptionsKey=null;
  const eq=(a,b)=>a.n1===b.n1&&a.n2===b.n2&&a.u1===b.u1&&a.powered===b.powered;
  const text=(k,v)=>{const s=String(v??'');if(e[k].textContent!==s)e[k].textContent=s;};
  const active=(k,on)=>{e[k].hidden=!on;};
  const svgOn=on=>{svg.toggleAttribute?.('hidden',!on);svg.hidden=!on;};
  const norm=x=>((x%360)+360)%360;
  const recordStatus=s=>text('record-status',s);
  function decimal(value){const v=value.toFixed(2);return Math.abs(Number(v)-value)>1e-9?'≈'+v:v;}
  const fmt=value=>{
    const shown=Number(value.toFixed(2));return (Math.abs(shown-value)>1e-9?'约':'')+shown;
  };
  function comparisonStatus(c,recorded=false,baseline=null){
    const row=records.indexOf(baseline)+1;
    const label=row>0?(recorded?'第 '+row+'、'+records.length+' 条记录：':'当前设置与第 '+row+' 条记录对照：'):
      recorded?'两条记录：':'与上次记录对照：';
    if(c.kind==='turns'||c.kind==='voltage'){
      const changed=c.kind==='voltage'?'只改输入电压':c.variable==='n2'?'只改副匝':'只改原匝';
      const reading='副侧 '+fmt(c.reference.secondaryRms)+' → '+fmt(c.current.secondaryRms)+' V';
      return label+changed+'，'+reading+(c.kind==='voltage'?'（不作匝数对照）。':'。');
    }
    return label+({
      unpowered:'至少一次未供电，不能比较匝数。',
      multiple:'变了不止一项，不能比较匝数。',
      unchanged:'设置相同。'
    }[c.kind]??c.message);
  }
  // A deliberate historical reference is the actual saved, powered snapshot,
  // not another row with coincidentally identical settings. It never changes q.
  function selectedReference(){
    const index=records.indexOf(baselineRef);
    return baselineRef?.voltageEvidence&&index>=0&&index<records.length-1?baselineRef:null;
  }
  function syncReference(){
    const select=e['turns-reference'],bar=e['turns-reference-bar'];
    const rows=records.slice(0,-1).map((item,i)=>({item,i})).filter(r=>r.item.voltageEvidence);
    if(!selectedReference())baselineRef=null;
    const present=rows.some(r=>r.i<records.length-2)||!!baselineRef;
    bar.hidden=!present;select.disabled=!present;
    const key=rows.map(r=>r.i+':'+r.item.params.n1+':'+r.item.params.n2+':'+r.item.params.u1).join('|');
    if(key!==baselineOptionsKey){
      baselineOptionsKey=key;
      const option=(value,label)=>{const item=document.createElement('option');item.value=value;item.textContent=label;return item;};
      select.replaceChildren(option('','相邻两次手记'),...rows.map(({item,i})=>option(String(i+1),
        '第 '+(i+1)+' 条 · '+item.params.n1+'/'+item.params.n2+' 匝，'+item.params.u1+' V')));
    }
    const value=baselineRef?String(records.indexOf(baselineRef)+1):'';
    if(select.value!==value)select.value=value;
  }
  function details(){
    syncReference();
    try{
      const baseline=selectedReference(),comparisonIndices=baseline?[records.indexOf(baseline),records.length-1]:null;
      E?.render(e['turns-evidence'],{solution:q,records:records.slice(),comparison,comparisonIndices});
    }catch(_){}
  }
  let unpoweredStart=null,exchange=null;
  const canExchange=()=>!q.params.powered&&q.params.n1!==q.params.n2;
  function prioritize(){
    const current=q.params,off=!current.powered;
    if(!off)unpoweredStart=null;
    else if(!unpoweredStart)unpoweredStart=current;
    const same=records.length&&eq(records.at(-1).params,current);
    const next=off?(canExchange()&&eq(unpoweredStart,current)?'swap-turns':'power-toggle'):
      same?'power-toggle':'record-reading';
    for(const id of ['swap-turns','power-toggle','record-reading'])
      e[id].classList.toggle('accent',id===next);
    e['swap-turns'].disabled=!canExchange();
    text('swap-turns',off?(canExchange()?'互换线圈':'匝数相同'):'断电后互换');
    e['coil-primary'].closest('.meters').classList.toggle('exchange',canExchange());
  }
  function facts(){
    text('primary-rms',decimal(q.primaryRms));text('secondary-rms',decimal(q.secondaryRms));
    e['primary-rms'].setAttribute('aria-label',q.primaryRmsExact+'伏，原侧有效值');
    e['secondary-rms'].setAttribute('aria-label',q.secondaryRmsExact+'伏，副侧有效值');
    text('turns-ratio',q.turns.ratioExact);
    for(const [key,id] of [['n1','primary-turns'],['n2','secondary-turns']]){
      e[id].value=String(q.params[key]);text(id+'-value',q.params[key]);
      e[id].setAttribute('aria-valuetext',q.params[key]+'匝');
    }
    e['input-rms'].value=String(q.params.u1);
    e['power-toggle'].setAttribute('aria-checked',String(q.params.powered));
    text('power-toggle',q.params.powered?'断开电源':'接通电源');
    text('record-count',records.length);prioritize();details();
  }
  function flat(){
    try{
      const ok=E?.renderDiagram(svg,{solution:q})===true,r=svg.getBoundingClientRect();
      presented=ok&&!pageAway&&!document.hidden&&!svg.hidden&&r.width>=30&&r.height>=30?q:null;
    }catch(_){presented=null;}
  }
  function stopDial(){const d=pointer;if(d&&!d.dial)d.coilTap=null;if(!d?.dial)return;pointer=null;
    try{if(canvas.hasPointerCapture?.(d.id))canvas.releasePointerCapture(d.id);}catch(_){}
  }
  function fallback(keep=false){
    stopDial();
    pointer=null;const old=stage;stage=null;drawn=false;
    if(old){if(keep)retained=old;else try{old.destroy?.();}catch(_){}}
    if(document.activeElement===canvas||e['turns-view'].contains(document.activeElement))e['primary-turns'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;svgOn(true);
    active('turns-view',false);active('diagram-mode',true);flat();
  }
  function draw(){
    if(!q?.ok)return;
    if(pageAway||document.hidden){drawn=false;presented=null;return;}
    if(!stage){flat();return;}
    // Default views fit both meters; only an explicit zoom-in may crop the
    // apparatus. The separately rendered readouts never depend on framing.
    try{
      if(stage.render({solution:q,camera:{...camera,allowCrop:camera.zoom>1},view})===false){fallback();return;}
      if(stage.hasPresented)drawn=stage.hasPresented(q);
      else{const r=canvas.getBoundingClientRect();drawn=r.width>=30&&r.height>=30;}
      presented=drawn&&!document.hidden?q:null;
    }
    catch(_){fallback();}
  }
  const meterView=v=>v==='meter-primary'||v==='meter-secondary';
  const selectorView=v=>v==='selector';
  const coilView=v=>v==='coil-primary'||v==='coil-secondary';
  const closeView=v=>meterView(v)||selectorView(v)||coilView(v);
  function ownCamera(){
    const el=e['turns-orientation'];e['coil-close'].value=meterView(view)||selectorView(view)?view:view==='coil-primary'?'primary':view==='coil-secondary'?'secondary':'';
    el.dataset.azimuth=String(Math.round(norm(camera.azimuth))%360);
    el.dataset.elevation=String(Math.round(norm(camera.elevation+180)-180));
    el.dataset.zoom=String(camera.zoom);
    const back=document.getElementById('turns-close-overview');
    if(back){const label=closeView(view)?'返回原视角':'近看部件';if(back.textContent!==label)back.textContent=label;}
    text('turns-orientation',view==='meter-primary'?'读原侧电表':view==='meter-secondary'?'读副侧电表':
      selectorView(view)?'近看输入旋钮':view==='coil-primary'?'近看原线圈':view==='coil-secondary'?'近看副线圈':view==='front'?'正面':view==='top'?'俯视':view==='connect'?'接线视角':'自由视角');
    e['view-front'].setAttribute('aria-pressed',String(view==='front'));
    e['view-top'].setAttribute('aria-pressed',String(view==='top'));
    e['view-connect'].setAttribute('aria-pressed',String(view==='connect'));
    if(document.activeElement!==e['zoom-out'])e['zoom-out'].disabled=camera.zoom<=.75;
    if(document.activeElement!==e['zoom-in'])e['zoom-in'].disabled=camera.zoom>=1.5;
  }
  function mount(){
    if(!G||!O){fallback();return;}
    svgOn(false);canvas.hidden=false;canvas.tabIndex=0;active('turns-view',true);active('diagram-mode',false);
    try{stage=retained||G.create(canvas)||null;}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    ownCamera();draw();
  }
  function apply(claim,holder=null){
    if(holder!==pointer)stopDial();
    const n=C.solve({...q.params,...claim});
    if(!n.ok){recordStatus(n.message);facts();return false;}
    if(eq(q.params,n.params))return true;
    cancelExchange();q=n;
    const baseline=selectedReference(),reference=baseline||records.at(-1);
    recordStatus(reference?comparisonStatus(C.compare(reference,q),false,baseline):'');
    facts();draw();return true;
  }
  function observableSurface(){
    const surface=stage?canvas:svg,r=surface.getBoundingClientRect();
    return !pageAway&&!document.hidden&&!surface.hidden&&r.width>=30&&r.height>=30;
  }
  function saved(){
    stopDial();
    // A layout change may already hide the apparatus before its observer
    // callback, even though the last rendered snapshot still equals q.
    // On a visible restored surface, commit its current frame before saving.
    if(observableSurface()&&(presented!==q||stage?.hasPresented?.(q)===false))draw();
    if(!observableSurface()||presented!==q||stage?.hasPresented?.(q)===false){
      recordStatus('仪表还未显示这组读数。展开实验画面后，再记一次。');return;
    }
    const qSaved=C.capture(q);
    if(!qSaved.ok)return;
    const old=records.at(-1), current=qSaved.record;
    if(old&&eq(old.params,current.params)){recordStatus('读数未改变，保留上一条记录。');return;}
    // Hand observations are kept until the teacher explicitly restarts.
    // In a full turn-count comparison, the ninth save must not erase the
    // first reference or silently renumber its original evidence.
    records=[...records,current];
    const baseline=selectedReference(),reference=baseline||old;
    comparison=reference?C.compare(reference,current):null;
    if(!comparison)recordStatus(qSaved.eligibleForTurnsEvidence?'已记。只改一侧匝数可作对照。':'已记断电状态，不用于匝数对照。');
    else recordStatus(comparisonStatus(comparison,true,baseline));
    facts();
  }
  function fixed(v,preserveZoom=true,restore=null){
    // Keep the teacher's overview across a sequence of part close-ups.
    // Selector and meter retain their established intermediate checkpoints.
    if(closeView(v)&&!closeView(view))wholeReturn={view,camera:{...camera}};
    else if(!closeView(v))wholeReturn=null;
    // Preserve the actual previous pose, including an existing meter-close
    // return checkpoint. Entering the selector does not overwrite it.
    if(selectorView(v)){
      if(!selectorView(view))selectorReturn={view,camera:{...camera}};
    }else{
      const approach=selectorView(view)?selectorReturn:null;
      selectorReturn=null;
      if(!meterView(v))meterReturn=null;
      else if(!meterView(approach?.view??view))meterReturn={
        view:approach?.view??view,camera:{...(approach?.camera??camera)}};
    }
    const old=pointer;pointer=null;
    if(old)try{if(canvas.hasPointerCapture?.(old.id))canvas.releasePointerCapture(old.id);}catch(_){}
    const zoom=camera.zoom;camera=selectorView(v)?{...topPose}:meterView(v)?{azimuth:0,elevation:.175*180/Math.PI,zoom:1}:v==='coil-primary'||v==='coil-secondary'?
      {azimuth:v==='coil-primary'?9:-9,elevation:6,zoom:1}:
      {...(v==='top'?topPose:v==='connect'?connectPose:frontPose)};
    if(restore)camera={...restore};
    else if(preserveZoom)camera.zoom=zoom;
    view=v;ownCamera();draw();
  }
  function leaveSelector(){
    fixed(selectorReturn?.view??'connect',false,selectorReturn?.camera);
  }
  function leavePart(){
    if(selectorView(view)){leaveSelector();return;}
    const back=meterView(view)?meterReturn??wholeReturn:wholeReturn;
    fixed(back?.view??'connect',false,back?.camera);
  }
  function scale(f){
    stopDial();
    if(!stage)return;
    camera={...camera,zoom:Math.max(.75,Math.min(1.5,Math.round((camera.zoom+f)*100)/100))};
    ownCamera();draw();
  }
  function orbit(dx,dy){
    stopDial();
    if(!stage||!O)return;
    camera={...camera,...O.turn(camera,dx,dy)};
    // A drag in a close view orbits that same instrument; do not jump back to
    // the center and scale of the whole transformer on the first movement.
    if(!meterView(view)&&!selectorView(view)&&view!=='coil-primary'&&view!=='coil-secondary')view='orbit';
    ownCamera();draw();
  }
  if(!q?.ok){recordStatus('教具未完整加载，请刷新。');return;}
  for(const [id,k,ev] of [['primary-turns','n1','input'],['secondary-turns','n2','input'],['input-rms','u1','change']])
    e[id].addEventListener(ev,()=>apply({[k]:e[id].value}));
  // Swapping the two settings is one model solve. No intermediate pair is
  // displayed or captured, and only the existing record button saves a sample.
  function swapTurns(){
    if(!canExchange()||pageAway||document.hidden||pointer)return;
    const {n1,n2}=q.params;
    if(apply({n1:n2,n2:n1}))recordStatus('已互换，电源仍断开。');
  }
  e['swap-turns'].addEventListener('click',swapTurns);
  const modifies=w=>w.altKey||w.ctrlKey||w.metaKey||w.shiftKey;
  function cancelExchange(){
    const d=exchange;if(!d)return;
    exchange=null;
    d.grip.parentElement.classList.remove('dragging');
    d.target.classList.remove('drop');
    if(d.grip.hasPointerCapture(d.id))d.grip.releasePointerCapture(d.id);
  }
  // These are the two control labels, separate from the 3D hit targets.
  // A tap, a cancelled touch or a drop outside the opposite coil changes nothing.
  for(const grip of [e['coil-primary'],e['coil-secondary']]){
    grip.addEventListener('pointerdown',w=>{
      if(!canExchange()||pointer||exchange||document.hidden||pageAway||
        !w.isPrimary||w.button!==0||w.buttons!==1||modifies(w))return;
      try{grip.setPointerCapture(w.pointerId);}catch(_){return;}
      if(!grip.hasPointerCapture(w.pointerId))return;
      const other=grip===e['coil-primary']?e['coil-secondary']:e['coil-primary'];
      exchange={grip,id:w.pointerId,kind:w.pointerType,x:w.clientX,state:q,target:other.parentElement};
    });
    const overTarget=(d,w)=>Math.abs(w.clientX-d.x)>8&&
      d.target.contains(document.elementFromPoint(w.clientX,w.clientY));
    for(const event of ['pointermove','pointerup'])grip.addEventListener(event,w=>{
      const d=exchange;
      if(!d||d.grip!==grip||w.pointerId!==d.id)return;
      const end=event==='pointerup';
      if(!w.isPrimary||w.pointerType!==d.kind||modifies(w)||q!==d.state||
        !grip.hasPointerCapture(d.id)||(end?w.button!==0||w.buttons!==0:w.buttons!==1)){
        cancelExchange();return;
      }
      const drop=overTarget(d,w);
      if(end){cancelExchange();if(drop)swapTurns();return;}
      grip.parentElement.classList.toggle('dragging',Math.abs(w.clientX-d.x)>8);
      d.target.classList.toggle('drop',drop);
    });
    for(const event of ['pointercancel','lostpointercapture'])grip.addEventListener(event,w=>{
      if(exchange?.id===w.pointerId&&exchange.grip===grip)cancelExchange();
    });
  }
  document.addEventListener('pointerdown',w=>{
    if(exchange&&exchange.id!==w.pointerId)cancelExchange();
  },true);
  document.addEventListener('keydown',w=>{if(w.key==='Escape')cancelExchange();});
  globalThis.addEventListener('blur',cancelExchange);
  globalThis.addEventListener('resize',cancelExchange);
  e['power-toggle'].addEventListener('click',()=>apply({powered:!q.params.powered}));
  e['record-reading'].addEventListener('click',saved);
  e['turns-reference'].addEventListener('change',()=>{
    // This is only review of records already captured by the teacher.
    // A stale/hidden or malformed selection cannot pick a different row.
    const select=e['turns-reference'],value=select.value;
    if(pageAway||document.hidden||!e['record-log'].open||e['turns-reference-bar'].hidden||select.disabled){syncReference();return;}
    if(value==='')baselineRef=null;
    else{
      const index=/^[1-9]\d*$/.test(value)?Number(value)-1:-1;
      if(!Number.isSafeInteger(index)||index<0||index>=records.length-1||!records[index]?.voltageEvidence){syncReference();return;}
      baselineRef=records[index];
    }
    const baseline=selectedReference(),latest=records.at(-1),earlier=baseline||records.at(-2);
    comparison=earlier&&latest?C.compare(earlier,latest):null;
    if(latest===q&&comparison)recordStatus(comparisonStatus(comparison,true,baseline));
    else if(baseline||latest)recordStatus(comparisonStatus(C.compare(baseline||latest,q),false,baseline));
    else recordStatus('');
    details();
  });
  e['reset-turns'].addEventListener('click',()=>{
    q=C.initial();records=[];comparison=null;baselineRef=null;e['record-log'].open=false;
    cancelExchange();recordStatus('');facts();fixed('connect',false);
  });
  e['view-front'].addEventListener('click',()=>fixed('front'));
  e['view-top'].addEventListener('click',()=>fixed('top'));
  e['view-connect'].addEventListener('click',()=>fixed('connect'));
  e['coil-close'].addEventListener('change',()=>{const v=e['coil-close'].value;
    if(v==='primary'||v==='secondary')fixed('coil-'+v,false);
    else if(meterView(v)||selectorView(v))fixed(v,false);
    else if(closeView(view))leavePart();
    else fixed('front',false);});
  e['zoom-in'].addEventListener('click',()=>scale(.15));
  e['zoom-out'].addEventListener('click',()=>scale(-.15));
  for(const k of ['zoom-in','zoom-out'])e[k].addEventListener('blur',ownCamera);
  // Returning from the ledger should reveal the result of a camera change.
  function revealRig(){
    if(box.getBoundingClientRect().top<0)box.scrollIntoView({block:'nearest'});
  }
  e['turns-view'].addEventListener('click',event=>{
    if(event.target.closest('button'))revealRig();
  });
  e['coil-close'].addEventListener('change',revealRig);
  const bounds=()=>{const a=canvas.getBoundingClientRect();return [a.left,a.top,a.width,a.height];};
  const sameBox=(a,b)=>a.every((v,i)=>v===b[i]);
  const clampSlide=i=>Math.max(0,Math.min(6,i));
  function qualifyCoilTap(d,w,up=false){
    if(!d||stage!==d.stage||q!==d.q||view!==d.view||camera!==d.camera||!drawn||
       pageAway||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(d.id)||
       !sameBox(d.box,bounds())||stage.hasPresented?.(q)!==true)return false;
    const valid=(s,end=false)=>s&&s.pointerId===d.id&&s.isPrimary===true&&s.pointerType===d.kind&&
      [s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)&&s.timeStamp>=d.time&&s.timeStamp-d.start<=700&&
      !s.ctrlKey&&!s.shiftKey&&!s.altKey&&!s.metaKey&&Math.hypot(s.clientX-d.x,s.clientY-d.y)<4&&
      (end?s.button===0&&s.buttons===0:s.buttons===1&&[-1,0].includes(s.button));
    if(!valid(w,up))return false;
    let batch;try{batch=w.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!Array.isArray(batch))return false;
    let prev=d.time;
    for(let i=0;i<batch.length;i++){
      const s=batch[i],end=up&&i===batch.length-1&&s?.timeStamp===w.timeStamp&&
        s.clientX===w.clientX&&s.clientY===w.clientY&&s.button===0&&s.buttons===0;
      if(!valid(s,end)||s.timeStamp<prev||s.timeStamp>w.timeStamp)return false;
      prev=s.timeStamp;
    }
    d.time=w.timeStamp;return true;
  }
  function turnDial(d,w){
    if(d?.power){
      if(pointer!==d||!canvas.hasPointerCapture?.(d.id)||stage!==d.stage||!drawn||q!==d.lease||
        view!==d.view||!sameBox(d.box,bounds())||canvas.hidden||document.hidden){stopDial();return;}
      // A short rocker tap is a path, not just its latest pointer coordinate.
      // The browser may deliver several moves in one event. Reject a
      // swept-out contact or invalid intermediate sample before changing I/O.
      const terminal=w.type==='pointerup',valid=(s,up=false)=>!!s&&s.pointerId===d.id&&
        s.isPrimary===true&&s.pointerType===d.kind&&Number.isFinite(s.timeStamp)&&s.timeStamp>=d.time&&
        Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&
        !s.ctrlKey&&!s.metaKey&&!s.shiftKey&&!s.altKey&&Math.hypot(s.clientX-d.x,s.clientY-d.y)<=5&&
        (up?s.button===0&&s.buttons===0: s.buttons===1&&[-1,0].includes(s.button));
      if(!valid(w,terminal)){stopDial();return;}
      let batch;
      try{batch=typeof w.getCoalescedEvents==='function'?w.getCoalescedEvents():[];}
      catch(_){stopDial();return;}
      if(!Array.isArray(batch)){stopDial();return;}
      let previous=d.time;
      for(let i=0;i<batch.length;i++){
        const s=batch[i],end=terminal&&i===batch.length-1&&s?.timeStamp===w.timeStamp&&
          s.clientX===w.clientX&&s.clientY===w.clientY&&s.button===0&&s.buttons===0;
        if(!valid(s,end)||s.timeStamp<previous||s.timeStamp>w.timeStamp){stopDial();return;}
        previous=s.timeStamp;
      }
      d.time=w.timeStamp;
      if(w.type==='pointerup'&&w.button===0&&w.buttons===0){
        const hit=stage.pickPower?.(w.clientX,w.clientY,q),wanted=d.power.powered;
        if(hit&&typeof wanted==='boolean'&&hit.powered===wanted&&wanted!==q.params.powered)
          apply({powered:wanted},d);
      }
      return;
    }
    if(d?.slider){
      if(pointer!==d||!canvas.hasPointerCapture?.(d.id)||stage!==d.stage||!drawn||q!==d.lease||
        view!==d.view||!sameBox(d.box,bounds())||canvas.hidden||document.hidden||q.params.powered){stopDial();return;}
      if(!w.isPrimary||w.pointerType!==d.kind||!Number.isFinite(w.timeStamp)||w.timeStamp<d.time)return;
      if(w.ctrlKey||w.metaKey||w.shiftKey||w.altKey||(w.type==='pointermove'&&w.buttons!==1)){stopDial();return;}
      const pos=d.slider.delta(w.clientX,w.clientY,q);if(pos==null){stopDial();return;}
      const where=clampSlide(d.from+pos);d.time=w.timeStamp;
      if(!d.moved&&Math.hypot(w.clientX-d.x,w.clientY-d.y)<2.3)return;
      d.moved=true;if(Math.abs(where-d.index)<.59)return;
      const j=Math.round(where);if(j!==d.index){d.index=j;apply({[d.slider.key]:100+50*j},d);d.lease=q;}return;
    }
    if(!d||pointer!==d||!canvas.hasPointerCapture?.(d.id)||!stage||stage!==d.stage||!drawn||canvas.hidden||
      document.hidden||view!==d.view||!sameBox(d.box,bounds())||q.params.u1!==2+2*d.index){stopDial();return;}
    if(!w.isPrimary||w.pointerType!==d.kind||!Number.isFinite(w.timeStamp)||w.timeStamp<d.time||
      !Number.isFinite(w.clientX)||!Number.isFinite(w.clientY))return;
    if(w.ctrlKey||w.shiftKey||w.metaKey||w.altKey||(w.type==='pointermove'&&w.buttons!==1)){stopDial();return;}
    // Preserve the mechanical stop and detent hysteresis on every real
    // ordered sample; a coalesced gesture can pass a stop and reverse before
    // its final point. Authorize the whole batch before altering a setting.
    let batch;try{batch=w.getCoalescedEvents?.()??[];}catch(_){stopDial();return;}
    if(!Array.isArray(batch)){stopDial();return;}
    let previous=d.time;
    for(let i=0;i<batch.length;i++){
      const s=batch[i],release=w.type==='pointerup'&&i===batch.length-1&&s?.timeStamp===w.timeStamp&&
        s.clientX===w.clientX&&s.clientY===w.clientY&&s.button===0&&s.buttons===0;
      if(!s||s.pointerId!==d.id||s.pointerType!==d.kind||s.isPrimary!==true||s.ctrlKey||s.shiftKey||s.metaKey||s.altKey||
        ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<previous||s.timeStamp>w.timeStamp||
        (!release&&(s.buttons!==1||![-1,0].includes(s.button)))){stopDial();return;}
      previous=s.timeStamp;
    }
    if(batch.length&&(w.type==='pointermove'&&![-1,0].includes(w.button)||w.pointerId!==d.id||w.isPrimary!==true)){stopDial();return;}
    // The physical angular plane is stationary. Work through the same
    // three virtual detents against the last actual certified stage, and
    // render only the final change, not fictitious intermediate readings.
    let {last,time,reacquire,travel,travelled,index}=d;
    for(const s of [...batch,w]){
      const a=stage.selectorCoords?.(s.clientX,s.clientY,q.params.u1);
      if(a==null){reacquire=true;continue;}
      if(reacquire){last=a;time=s.timeStamp;reacquire=false;continue;}
      const delta=Math.atan2(Math.sin(a-last),Math.cos(a-last));
      if(Math.abs(delta)>5*Math.PI/6){last=a;time=s.timeStamp;continue;}
      // The three positions have physical end stops, not an indefinitely winding control.
      travel=Math.max(0,Math.min(2,travel+delta/(55*Math.PI/180)));last=a;time=s.timeStamp;
      if(!travelled&&Math.hypot(s.clientX-d.x,s.clientY-d.y)>=2)travelled=true;
      if(travelled&&Math.abs(travel-index)>=.58)index=Math.round(travel);
    }
    const changed=index!==d.index;
    Object.assign(d,{last,time,reacquire,travel,travelled,index});
    if(changed)apply({u1:2+2*index},d);
  }
  canvas.addEventListener('pointerdown',w=>{
    // A second contact ends a manual adjustment; it must not turn the voltage
    // selector while the hands are being used to inspect the instrument.
    if(pointer?.coilTap&&pointer.id!==w.pointerId)pointer.coilTap=null;
    if(pointer?.dial&&pointer.id!==w.pointerId){stopDial();return;}
    if(!stage||pageAway||document.hidden||!w.isPrimary||w.button!==0||pointer)return;
    // The previous contact surface is untrusted after a missed submission.
    // Renew the picture without handing this same unseen contact a dial.
    if(!drawn||stage.hasPresented?.(q)===false){draw();return;}
    const power=!w.ctrlKey&&!w.shiftKey&&!w.metaKey&&!w.altKey&&w.buttons===1&&!canvas.hidden&&!document.hidden&&
      Number.isFinite(w.timeStamp)&&Number.isFinite(w.pointerId)&&stage.pickPower?.(w.clientX,w.clientY,q);
    if(power){
      pointer={id:w.pointerId,x:w.clientX,y:w.clientY,dial:true,power,lease:q,stage,view,
        time:w.timeStamp,kind:w.pointerType,box:bounds()};
      try{canvas.focus?.({preventScroll:true});canvas.setPointerCapture?.(w.pointerId);}catch(_){}
      if(!canvas.hasPointerCapture?.(w.pointerId))stopDial();w.preventDefault();return;
    }
    const slide=!w.ctrlKey&&!w.shiftKey&&!w.metaKey&&!w.altKey&&w.buttons===1&&!canvas.hidden&&!document.hidden&&
      Number.isFinite(w.timeStamp)&&Number.isFinite(w.pointerId)?stage.pickTurnsGrip?.(w.clientX,w.clientY,q):null;
    if(slide){
      if(slide.locked){recordStatus('绕组拨片只能在虚拟电源断开时调节。');return;}
      const i=(q.params[slide.key]-100)/50;
      pointer={id:w.pointerId,x:w.clientX,y:w.clientY,dial:true,slider:slide,index:i,from:i,lease:q,stage,view,
        time:w.timeStamp,kind:w.pointerType,box:bounds()};
      try{canvas.focus?.({preventScroll:true});canvas.setPointerCapture?.(w.pointerId);}catch(_){}
      if(!canvas.hasPointerCapture?.(w.pointerId))stopDial();w.preventDefault();return;
    }
    const a=!canvas.hidden&&!document.hidden&&Number.isFinite(w.timeStamp)&&Number.isFinite(w.pointerId)?
      stage.pickSelector?.(w.clientX,w.clientY,q.params.u1):null;
    if(a!=null&&(w.buttons!==1||w.ctrlKey||w.shiftKey||w.metaKey||w.altKey))return;
    const part=a==null&&(!closeView(view)||coilView(view))&&w.buttons===1&&
      !w.ctrlKey&&!w.shiftKey&&!w.metaKey&&!w.altKey&&['mouse','touch','pen'].includes(w.pointerType)&&
      Number.isFinite(w.timeStamp)&&Number.isFinite(w.pointerId)?stage.pickCoilView?.(w.clientX,w.clientY,q):null;
    pointer={id:w.pointerId,x:w.clientX,y:w.clientY,drag:false};
    if(part)pointer.coilTap={part,id:w.pointerId,x:w.clientX,y:w.clientY,kind:w.pointerType,
      start:w.timeStamp,time:w.timeStamp,box:bounds(),stage,q,view,camera};
    if(a!=null){const i=[2,4,6].indexOf(q.params.u1);Object.assign(pointer,{dial:true,index:i,travel:i,
      time:w.timeStamp,last:a,box:bounds(),stage,view,kind:w.pointerType});canvas.focus?.({preventScroll:true});w.preventDefault();}
    try{canvas.setPointerCapture?.(w.pointerId);}catch(_){}
    if(pointer?.dial&&!canvas.hasPointerCapture?.(w.pointerId))stopDial();
    if(pointer?.coilTap&&!canvas.hasPointerCapture?.(w.pointerId))pointer.coilTap=null;
  });
  canvas.addEventListener('pointermove',w=>{
    if(pointer?.id!==w.pointerId)return;
    if(pointer.dial){if(w.pointerType!==pointer.kind||!w.isPrimary||!Number.isFinite(w.timeStamp)||w.timeStamp<pointer.time)return;
      if(w.buttons===0){stopDial();return;}turnDial(pointer,w);w.preventDefault();return;}
    if(pointer.coilTap&&!qualifyCoilTap(pointer.coilTap,w))pointer.coilTap=null;
    if(!pointer.drag&&Math.hypot(w.clientX-pointer.x,w.clientY-pointer.y)<4)return;
    pointer.drag=true;orbit((pointer.x-w.clientX)*.6,(w.clientY-pointer.y)*.6);
    pointer.x=w.clientX;pointer.y=w.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,w=>{
    if(pointer?.id!==w.pointerId)return;
    if(pointer.dial){
      if(name==='lostpointercapture'){if(!canvas.hasPointerCapture?.(w.pointerId)&&
        (!Number.isFinite(w.timeStamp)||w.timeStamp>=pointer.time))stopDial();return;}
      if(!Number.isFinite(w.timeStamp)||w.timeStamp<pointer.time||w.pointerType!==pointer.kind)return;
      if(name==='pointerup'&&w.button===0&&w.buttons===0)turnDial(pointer,w);
    }
    const c=pointer?.coilTap,target=name==='pointerup'&&c&&
      qualifyCoilTap(c,w,true)&&stage.pickCoilView?.(w.clientX,w.clientY,q)===c.part?c.part:null;
    pointer=null;try{if(canvas.hasPointerCapture?.(w.pointerId))canvas.releasePointerCapture(w.pointerId);}catch(_){}
    if(target){canvas.focus?.({preventScroll:true});if(view===target)leavePart();else fixed(target,false);}
  });
  canvas.addEventListener('blur',stopDial);globalThis.addEventListener?.('blur',stopDial);
  function parkObservation(){
    cancelExchange();
    const old=pointer;pointer=null;drawn=false;presented=null;
    if(old)try{if(canvas.hasPointerCapture?.(old.id))canvas.releasePointerCapture(old.id);}catch(_){}
  }
  document.addEventListener?.('visibilitychange',()=>{
    if(document.hidden)parkObservation();
    else if(!pageAway&&presented!==q)draw();
  });
  globalThis.addEventListener?.('pagehide',()=>{pageAway=true;parkObservation();});
  globalThis.addEventListener?.('pageshow',()=>{pageAway=false;if(!document.hidden)draw();});
  canvas.addEventListener('keydown',w=>{
    if(w.ctrlKey||w.metaKey||w.altKey)return;
    if(w.key==='Escape'&&(pointer?.dial||pointer?.coilTap)){w.preventDefault();stopDial();return;}
    if(!stage)return;
    const keys={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(w.key==='Escape'&&meterView(view)){
      w.preventDefault();fixed(meterReturn?.view??'connect',false,meterReturn?.camera);
    }
    else if(w.key==='Escape'&&selectorView(view)){w.preventDefault();leaveSelector();}
    else if(w.key==='Escape'&&coilView(view)){w.preventDefault();leavePart();}
    else if(w.key==='Home'){w.preventDefault();fixed('front');}
    else if(w.key==='+'||w.key==='='||w.key==='-'){w.preventDefault();scale(w.key==='-'?-.15:.15);}
    else if(Object.hasOwn(keys,w.key)){w.preventDefault();orbit(...keys[w.key]);}
  });
  canvas.addEventListener('webglcontextlost',w=>{w.preventDefault();contextEpoch++;fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>{
    // The retained Three stage may recover in a later listener of this event.
    const ticket=contextEpoch;
    const resume=()=>{if(ticket===contextEpoch&&!stage)mount();};
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(resume);else setTimeout(resume,0);
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(pointer?.dial&&!sameBox(pointer.box,bounds()))stopDial();
    if(pointer?.coilTap&&!sameBox(pointer.coilTap.box,bounds()))pointer.coilTap=null;draw();}).observe(box);
  const lab=e['turns-lab'],log=e['record-log'];
  let logOrigin;
  log.addEventListener('toggle',()=>{
    const root=document.fullscreenElement||document.scrollingElement;
    if(log.open){
      logOrigin={root,top:root.scrollTop};
      // Keep the disclosure, camera and first readings together on small screens.
      const rows=log.querySelectorAll('[data-turns-record]');
      const target=rows[Math.min(3,rows.length-1)]||e['turns-evidence'];
      target.scrollIntoView({block:'nearest'});
    }else if(logOrigin?.root===root)root.scrollTop=logOrigin.top;
  });
  if(document.fullscreenEnabled&&lab.requestFullscreen){
    active('turns-full',true);
    e['turns-full'].addEventListener('click',async()=>{
      try{await lab.requestFullscreen();}catch(_){recordStatus('当前窗口不能全屏。');}
    });
    e['turns-exit'].addEventListener('click',()=>{
      if(document.fullscreenElement===lab)document.exitFullscreen().catch(()=>{});
    });
    document.addEventListener('fullscreenchange',()=>{
      const full=document.fullscreenElement===lab;
      active('turns-exit',full);cancelExchange();
      (full?e['turns-exit']:e['turns-full']).focus({preventScroll:true});
    });
  }
  facts();mount();
})();
