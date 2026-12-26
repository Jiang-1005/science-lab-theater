(() => {
  'use strict';
  const {DoubleSlitCore:C,DoubleSlitStage:G,DoubleSlitEvidence:E,BuoyancyOrbit:O}=globalThis;
  const labels='slit-canvas slit-diagram slit-viewport slit-view-tools slit-diagram-mode slit-orientation view-front view-top zoom-out zoom-in slit-wavelength slit-distance slit-gap slit-filter slit-width slit-width-wrap slit-filter-reading marker-a marker-b marker-a-value marker-b-value interval-count measured-wavelength measurement-diagnosis capture-slit reset-slit clear-slit-records record-count slit-log slit-evidence'.split(' ');
  const e=Object.fromEntries(labels.map(k=>[k,document.getElementById(k)]));
  if(Object.values(e).some(x=>!x))return;
  const canvas=e['slit-canvas'],svg=e['slit-diagram'],viewport=e['slit-viewport'];
  const FRONT={azimuth:312,elevation:29,zoom:1},TOP={azimuth:312,elevation:90,zoom:1};
  const READING=G?.READING??{azimuth:270,elevation:4,zoom:1};
  let solution=C?.initial?.(),records=[],notice='',invalidEdit=false,view='front',camera={...FRONT},stage=null,retained=null,drag=null,presented=false,paintedBasis=null,readFrom=null;
  const closeSlit=document.getElementById('near-aperture'),CLOSE_SLIT={azimuth:275,elevation:8,zoom:1};
  let gpuGeneration=0,clearPercent=100,slitFrom=null,paintedSolution=null,flatPaintedSolution=null,lastSightProblem='';
  let retryFrame=null,retryBudget=0,retryEpoch=0;
  const JOURNAL_LIMIT=24;
  const text=(k,v)=>{const t=String(v??'');if(e[k].textContent!==t)e[k].textContent=t;};
  const show=(k,v)=>{e[k].hidden=!v;};
  const svgShow=v=>{svg.toggleAttribute?.('hidden',!v);svg.hidden=!v;};
  const wrap=x=>((x%360)+360)%360;
  const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
  const read=(v,d=2)=>Number(v).toFixed(d).replace('-','−');
  const basis=()=>{
    const {left,top,width,height}=canvas.getBoundingClientRect();
    const dpi=Number(globalThis.devicePixelRatio)||1;
    return {left,top,width,height,dpi};
  };
  const sameBasis=(a,b,keys)=>Boolean(a&&b)&&keys.every(k=>Math.abs(a[k]-b[k])<1e-4);
  const sameScale=(a,b)=>sameBasis(a,b,['width','height','dpi']);
  const heldAt=(a,b)=>sameScale(a,b)&&sameBasis(a,b,['left','top']);
  const diagnoses={'no-fringes':'挡住一缝，无双缝条纹，不能估读波长。','off-peak':'把 A、B 对准两条亮纹的中心。','same-peak':'A、B 在同一条亮纹上。','wrong-intervals':'间隔数不对。数两个卡标之间有几段，不数亮纹本身。'};
  // Keep options as authored decimal values (e.g. .30) without coercing the
  // DOM select to a spelling that has no matching option.
  function setOption(select,num){
    const o=Array.from(select.options).find(t=>Number(t.value)===num);
    if(o)select.value=o.value;
  }
  function optics(){
    const q=solution,p=q.params;
    setOption(e['slit-wavelength'],p.wavelengthNm);setOption(e['slit-distance'],p.screenDistanceM);
    setOption(e['slit-gap'],p.slitGapMm);setOption(e['slit-filter'],q.filter?.percent??100);
    const filterReading=e['slit-filter-reading'],blocked=q.filter?.percent===0;
    filterReading.hidden=!q.filter;
    show('slit-width-wrap',blocked);
    e['slit-width'].disabled=!blocked;
    setOption(e['slit-width'],q.diffraction?.widthMm??0);
    text('slit-filter-reading',q.diffraction?'中央亮带 '+read(q.diffraction.centralWidthMm)+' mm（相对各自峰值；首暗线 '
      +(q.diffraction.firstMinimaOnScreen.length?q.diffraction.firstMinimaOnScreen.map(x=>read(x)).join(' / ')+' mm':'在屏外')+'）':
      blocked?'双缝条纹消失 · 相对光强 0.25（忽略单缝衍射）':q.filter?
      '条纹间距 '+Number(q.spacingMm.toFixed(3))+' mm · 对比度 '+q.filter.visibility.toFixed(3)+' · 亮峰 '+q.filter.max.toFixed(4)+' / 暗谷 '+q.filter.min.toFixed(4):'');
    e['interval-count'].disabled=blocked;setOption(e['interval-count'],p.intervals);
    text('slit-diagram-mode',q.diffraction?'二维视图 · 单缝衍射':blocked?'二维视图 · 无双缝条纹，刻度不变':'二维视图 · 同一条纹与刻度');
    for(const [id,pn] of [['marker-a','leftMm'],['marker-b','rightMm']]){
      e[id].value=String(p[pn]);text(id+'-value',read(p[pn]));
      e[id].setAttribute('aria-valuetext',Number(p[pn]).toFixed(2)+'毫米');
    }
    refreshMeasurement(true);
  }
  function sightProblem(){
    if(invalidEdit||!solution?.measurement?.reliable)return '';
    if(!stage){
      const r=svg.getBoundingClientRect();
      return document.hidden||document.visibilityState==='hidden'||svg.hidden||r.width<30||r.height<30||flatPaintedSolution!==solution?
        '二维条纹与刻度尚未呈现，请展开画面后再记录。':'';
    }
    if(!presented||document.hidden||document.visibilityState==='hidden'||canvas.hidden||paintedSolution!==solution||!sameScale(paintedBasis,basis())||stage.hasPresented?.(solution)===false)
      return view==='screen'?'读屏尚未呈现，请对正屏面后再记录。':'当前仪器尚未呈现，请恢复画面后再记录。';
    if(view==='aperture')return '缝片近景不能核对屏上两端，请点「读屏」后再记录。';
    if(view!=='screen'){
      const facing=stage.receiverFacing?.(solution);
      if(facing==null)return '当前仪器尚未呈现，请恢复画面后再记录。';
      return facing===false?'当前视角看不到屏面。请点「读屏」后再记录。':'';
    }
    const visible=stage.measurementSight?.();
    if(visible==='shown')return '';
    if(visible==='selected-obscured')return 'A、B 之间的所选条纹被遮挡或不可辨。请点「对正」看清两端和全部间隔。';
    if(visible==='not-facing')return '当前视角看不到屏面。请点「对正」。';
    return '当前视角的条纹不可辨，请点「对正」。';
  }
  function refreshMeasurement(force=false){
    const problem=sightProblem();
    if(!force&&problem===lastSightProblem)return;
    lastSightProblem=problem;
    const q=solution,m=q.measurement,reliable=!invalidEdit&&m.reliable&&!problem;
    const rounded=reliable?Number(Number(m.estimateNm).toFixed(1)):null;
    const estimate=rounded===null?null:(Math.abs(rounded-m.estimateNm)>1e-8?'约 ':'')+rounded;
    text('measured-wavelength',estimate===null?'—':estimate+' nm');
    e['measured-wavelength'].setAttribute('aria-label',estimate===null?'还不能报出可靠测量':'波长估读 '+estimate+' 纳米');
    const diagnosis=problem||notice||(reliable?'两端相距 '+read(m.separationMm)+' mm，数 '+m.inputIntervals+' 个间隔。':diagnoses[m.reason]??'请检查卡标与间隔数。');
    text('measurement-diagnosis',reliable?diagnosis:'暂不可记录：'+diagnosis);
    e['measurement-diagnosis'].setAttribute('data-capture-state',reliable?'ready':'blocked');
    e['capture-slit'].disabled=!reliable;
    e['capture-slit'].setAttribute('aria-describedby','measurement-diagnosis');
    e['capture-slit'].setAttribute('title',reliable?'记录当前有效测量':diagnosis);
    text('record-count',records.length);
    show('clear-slit-records',records.length>0);
    try{E?.render(e['slit-evidence'],{solution:q,records:records.slice(),showResult:!invalidEdit&&!problem});}catch(_){}
  }
  function flattened(){
    try{flatPaintedSolution=E?.renderDiagram(svg,{solution})===true?solution:null;}catch(_){flatPaintedSolution=null;}
  }
  function retireRetry(){
    if(retryFrame!==null)globalThis.cancelAnimationFrame?.(retryFrame);
    retryFrame=null;retryBudget=0;retryEpoch++;
  }
  function canRetry(){
    const r=canvas.getBoundingClientRect();
    return !!stage&&!document.hidden&&document.visibilityState!=='hidden'&&!canvas.hidden&&r.width>=30&&r.height>=30;
  }
  function retryNative(){
    if(retryFrame!==null||retryBudget<=0||!canRetry())return;
    const epoch=retryEpoch,owner=stage;
    retryFrame=requestAnimationFrame(()=>{
      if(epoch!==retryEpoch||owner!==stage)return;
      retryFrame=null;
      if(!canRetry()||presented){retireRetry();return;}
      retryBudget--;draw(true);
    });
  }
  function no3d(keep=false){
    retireRetry();stopDrag(false);const old=stage;stage=null;presented=false;paintedBasis=null;paintedSolution=null;
    if(old){if(keep)retained=old;else try{old.destroy?.();}catch(_){}}
    if(document.activeElement===canvas||e['slit-view-tools'].contains(document.activeElement))e['marker-a'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;svgShow(true);show('slit-view-tools',false);show('slit-diagram-mode',true);flattened();refreshMeasurement();
  }
  function draw(retrying=false){
    if(retrying!==true){retireRetry();retryBudget=6;}
    if(!solution?.ok)return;
    if(!stage){flattened();refreshMeasurement();return;}
    const frame=basis();
    if(drag?.target&&!heldAt(drag.basis,frame))stopDrag(false);
    try{
      if(stage.render({solution,view,clearPercent,camera:{...camera,allowCrop:camera.zoom>1}})===false)no3d();
      else{
        presented=frame.width>=30&&frame.height>=30&&stage.hasPresented?.(solution)!==false;
        paintedBasis=presented?frame:null;paintedSolution=presented?solution:null;
        if(presented)retireRetry();
        else{stopDrag(false);retryNative();}
        if(view==='screen'){
          const status=stage.readStatus?.();
          text('slit-orientation',!presented?'读屏尚未呈现 · 点对正':status==='not-facing'?'看不到屏面 · 点对正':
            status==='unresolved'?'条纹不可辨 · 点对正':status==='cursor-parallax'?'游标有视差 · 点对正':
            status==='single-diffraction'?'单缝衍射':status==='no-fringes'?'无双缝条纹':'读屏');
        }
        // Hidden contact cancellation may release the source key, but it
        // must not erase the previously confirmed readout. A new optical
        // edit and the record handler still refresh the actual evidence gate.
        if(!document.hidden&&document.visibilityState!=='hidden')refreshMeasurement();
      }
    }
    catch(_){no3d();}
  }
  function cameraUI(){
    const tag=e['slit-orientation'];
    tag.dataset.azimuth=String(Math.round(wrap(camera.azimuth))%360);
    tag.dataset.elevation=String(Math.round(wrap(camera.elevation+180)-180));
    tag.dataset.zoom=String(camera.zoom);
    if(view!=='screen')text('slit-orientation',view==='aperture'?'缝片近景':view==='front'?'正面':view==='top'?'俯视':'自由视角');
    closeSlit?.setAttribute('aria-pressed',String(view==='aperture'));
    e['view-front'].setAttribute('aria-pressed',String(view==='front'));e['view-top'].setAttribute('aria-pressed',String(view==='top'));
    text('zoom-in',view==='screen'?'对正':'读屏');
    text('zoom-out',view==='screen'?(readFrom?.view==='aperture'?'缝片':'全台'):view==='aperture'?'全台':'−');
    e['zoom-in'].setAttribute('aria-label',view==='screen'?'重置读屏视角':'读屏近景');
    e['zoom-in'].setAttribute('aria-pressed',String(view==='screen'));
    e['zoom-out'].setAttribute('aria-label',view==='screen'?(readFrom?.view==='aperture'?'退出读屏，回到缝片':'退出读屏，回到全台'):view==='aperture'?'退出缝片近景，回到全台':'缩小模型');
  }
  function install(){
    if(!G||!O){no3d();return;}
    svgShow(false);canvas.hidden=false;canvas.tabIndex=0;show('slit-view-tools',true);show('slit-diagram-mode',false);
    try{stage=retained||G.create(canvas)||null;}catch(_){stage=null;}
    retained=null;
    if(!stage){no3d();return;}
    cameraUI();draw();
  }
  function adjust(key,v){
    const raw={...solution.params,[key]:Number(v)};
    if(key==='filterPercent'&&raw.filterPercent!==0)delete raw.singleWidthMm;
    const q=C.solve(raw);
    // Retain the real last valid instrument positions after an invalid drag,
    // but never allow its stale result to be recorded as this measurement.
    if(!q.ok){invalidEdit=true;notice=q.code==='marker-order'?'A 必须在 B 左边，且两条线不能重合。':q.message;optics();return;}
    invalidEdit=false;
    if(key==='filterPercent'&&raw.filterPercent>0)clearPercent=raw.filterPercent;
    if(same(solution.params,q.params)){notice='';optics();return;}
    notice='';solution=q;draw();optics();
  }
  function record(){
    if(invalidEdit||!solution.measurement.reliable)return;
    if(sightProblem()){
      refreshMeasurement();
      if(canRetry()&&(!presented||stage.hasPresented?.(solution)===false||!sameScale(paintedBasis,basis())))draw();
      return;
    }
    const capture=C.capture?.(solution);
    if(!capture?.ok||!capture.eligible)return;
    if(records.length&&same(records.at(-1).params,solution.params))notice='这些设定未改变，已保留上一条。';
    else if(records.length>=JOURNAL_LIMIT)notice='对照记录已满（'+JOURNAL_LIMIT+' 条），本次未保存；原记录保留。';
    else{
      records=[...records,capture.record];
      notice='已记下这次有效读数。'+(records.length===JOURNAL_LIMIT?'对照记录已满（'+JOURNAL_LIMIT+' 条）。':'');
    }
    optics();
  }
  function fixed(v,preserveZoom=true){
    stopDrag();
    const zoom=slitFrom?.camera.zoom??readFrom?.camera.zoom??camera.zoom;readFrom=null;slitFrom=null;camera={...(v==='front'?FRONT:TOP)};
    if(preserveZoom)camera.zoom=zoom;
    view=v;cameraUI();draw();
  }
  function orbit(x,y){if(!stage||!O)return;camera={...camera,...O.turn(camera,x,y)};if(view!=='screen'&&view!=='aperture')view='orbit';cameraUI();draw();}
  function nearSlit(){
    if(!stage)return;stopDrag();
    if(view==='aperture'){
      const past=slitFrom;view=past?.view??'front';camera=past?.camera??{...FRONT};slitFrom=null;
    }else{
      const past=view==='screen'?readFrom:{view,camera:{...camera}};
      if(past?.view!=='aperture')slitFrom=past;readFrom=null;
      view='aperture';camera={...CLOSE_SLIT};
    }
    cameraUI();draw();
  }
  closeSlit?.addEventListener('click',nearSlit);
  function zoom(v){
    if(!stage)return;
    stopDrag();
    if(v>0&&view!=='screen'){
      readFrom={view,camera:{...camera}};view='screen';camera={...READING};
    }else if(v<0&&view==='screen'){
      const previous=readFrom;view=previous?.view??'front';camera=previous?.camera??{...FRONT};readFrom=null;
    }else if(v<0&&view==='aperture'){nearSlit();return;}
    else if(v<0)camera={...camera,zoom:Math.max(.75,Math.round((camera.zoom+v)*100)/100)};
    else camera={...READING};
    cameraUI();draw();
  }
  if(!solution?.ok){text('measurement-diagnosis','教具没有完整加载，请刷新。');return;}
  for(let i=1;i<=12;i++){const opt=document.createElement('option');opt.value=String(i);opt.textContent=String(i);e['interval-count'].append(opt);}
  for(const [id,key,event] of [['slit-wavelength','wavelengthNm','change'],['slit-distance','screenDistanceM','change'],
    ['slit-gap','slitGapMm','change'],['slit-filter','filterPercent','change'],['slit-width','singleWidthMm','change'],['marker-a','leftMm','input'],['marker-b','rightMm','input'],['interval-count','intervals','change']]){
    e[id].addEventListener(event,()=>{stopDrag();adjust(key,e[id].value);});
  }
  e['capture-slit'].addEventListener('click',record);
  e['reset-slit'].addEventListener('click',()=>{
    solution=C.initial();clearPercent=100;notice='';invalidEdit=false;optics();fixed('front',false);
  });
  e['clear-slit-records'].addEventListener('click',()=>{
    if(!records.length)return;
    records=[];if(!invalidEdit)notice='';
    optics();e['slit-log'].querySelector('summary')?.focus({preventScroll:true});
  });
  let journalPrintWasOpen=null;
  globalThis.addEventListener?.('beforeprint',()=>{
    if(journalPrintWasOpen===null)journalPrintWasOpen=!!e['slit-log'].open;
    if(records.length)e['slit-log'].open=true;
  });
  globalThis.addEventListener?.('afterprint',()=>{
    if(journalPrintWasOpen!==null){e['slit-log'].open=journalPrintWasOpen;journalPrintWasOpen=null;}
  });
  e['view-front'].addEventListener('click',()=>fixed('front'));
  e['view-top'].addEventListener('click',()=>fixed('top'));
  e['zoom-in'].addEventListener('click',()=>zoom(.15));e['zoom-out'].addEventListener('click',()=>zoom(-.15));
  function stopDrag(redraw=true){
    if(!drag)return;
    const id=drag.id,button=drag.source;drag=null;
    try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
    if(button&&stage?.pressSource?.(false)&&redraw)draw();
  }
  function sourceContact(d,w,released){
    if(!w.isPrimary||w.pointerType!==d.pointerType||!Number.isFinite(w.timeStamp)||w.timeStamp<d.at)return false;
    if(!stage||!presented||invalidEdit||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(d.id)||
      !heldAt(d.basis,basis())||!heldAt(paintedBasis,d.basis)||view!==d.view||solution!==d.solution||
      ![w.clientX,w.clientY].every(Number.isFinite)||Math.hypot(w.clientX-d.x,w.clientY-d.y)>6||
      // A real key press is exclusively the current primary contact. A
      // secondary chord observed before release has already retired it.
      (!released&&(w.buttons!==1||w.button!==-1&&w.button!==0))||!stage.pickSource(w.clientX,w.clientY,true)){stopDrag();return false;}
    d.at=w.timeStamp;return true;
  }
  function slideCarriage(d,w){
    if(!stage?.carriagePresented?.(C.limits.screenDistanceM[d.index])||!presented||invalidEdit||document.hidden||canvas.hidden||
      !heldAt(d.basis,basis())||!heldAt(paintedBasis,d.basis)||view!==d.view||
      !canvas.hasPointerCapture?.(d.id)||solution.params.screenDistanceM!==C.limits.screenDistanceM[d.index]){
      stopDrag();return;
    }
    if(!w.isPrimary||w.pointerType!==d.pointerType||!Number.isFinite(w.timeStamp)||w.timeStamp<d.at||
      ![w.clientX,w.clientY].every(Number.isFinite))return;
    // Even a valid sample within the same detent owns the latest time.
    // A later (but older-timestamp) move or release cannot undo it.
    d.at=w.timeStamp;
    const b=d.basis;if(w.clientX<b.left||w.clientX>b.left+b.width||w.clientY<b.top||w.clientY>b.top+b.height)return;
    const {dx,dy}=d.target,px=w.clientX-d.x,py=w.clientY-d.y;
    // Orthographic projection of the actual world-space rail per metre.
    // A little detent hysteresis avoids toggling around a midpoint.
    const raw=d.origin+4*(px*dx+py*dy)/(dx*dx+dy*dy),len=C.limits.screenDistanceM.length;
    // The initial hand deadband is not a mechanical stop. Once the
    // receiver has moved, returning the hand to its original position
    // must restore that real rail detent, not strand it one step away.
    if(Math.abs(raw-d.index)<.56||(!d.moved&&Math.hypot(px,py)<4))return;
    const idx=Math.max(0,Math.min(len-1,Math.round(raw)));
    if(idx!==d.index){d.index=idx;d.moved=true;adjust('screenDistanceM',C.limits.screenDistanceM[idx]);}
  }
  function shutterContact(d,w,released){
    if(w.pointerId!==d.id||!w.isPrimary||w.pointerType!==d.pointerType||!Number.isFinite(w.timeStamp)||w.timeStamp<d.at)return false;
    if(!stage||!presented||invalidEdit||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(d.id)||
       view!==d.view||solution!==d.solution||!heldAt(d.basis,basis())||!heldAt(paintedBasis,d.basis)||
       ![w.clientX,w.clientY].every(Number.isFinite)||
       (!released&&(w.buttons!==1||(w.button!==-1&&w.button!==0)))){stopDrag();return false;}
    const x=w.clientX-d.x,y=w.clientY-d.y,z=d.target,n=Math.hypot(z.dx,z.dy),b=d.basis;
    if(w.clientX<b.left||w.clientX>b.left+b.width||w.clientY<b.top||w.clientY>b.top+b.height){stopDrag();return false;}
    d.at=w.timeStamp;
    // A snap carrier has two stable optical states, not a continuously
    // varying transmittance. A tap or a deliberate slide in the physical
    // opening/closing direction selects the other detent on release.
    if(Math.hypot(x,y)>4)d.moved=true;
    if(!d.moved)return !!stage.pickShutter(w.clientX,w.clientY);
    if(n<3)return false;
    const along=(x*z.dx+y*z.dy)/n,across=Math.abs(x*z.dy-y*z.dx)/n;
    const towards=z.down?-along:along;
    if(towards< -Math.max(6,n*.30)||across>Math.max(8,n*.38)||Math.abs(along)>n*1.65+5){stopDrag();return false;}
    return towards>=Math.max(4,n*.36)&&across<=Math.max(6,n*.32);
  }
  function sameCursorContact(d,w){
    return w.isPrimary!==false&&(!d.pointerType||!w.pointerType||w.pointerType===d.pointerType)&&
      (!Number.isFinite(d.at)||!Number.isFinite(w.timeStamp)||w.timeStamp>=d.at);
  }
  function cursorMotion(d,w,released=false){
    // Transparent or painted, a physical caliper only follows its original
    // active contact on a visible, unchanged, actually presented screen.
    if(!sameCursorContact(d,w))return;
    if(!presented||view!=='screen'||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(d.id)||
      !heldAt(d.basis,basis())||(!released&&Number.isFinite(w.buttons)&&!(w.buttons&1))){stopDrag();return;}
    if(!Number.isFinite(w.clientX)||!Number.isFinite(w.clientY))return;
    if(Number.isFinite(w.timeStamp))d.at=w.timeStamp;
    const x0=w.clientX-d.x,y0=w.clientY-d.y,{dx,dy,part}=d.target,
      pixelsPerMm=Math.hypot(dx,dy),along=(x0*dx+y0*dy)/pixelsPerMm,
      tick=Math.min(300,Math.max(-300,Math.round(d.startTick+along/pixelsPerMm*20)));
    // This gesture already began on the frontmost caliper mesh. Its tick
    // can be closer than the free-orbit deadband; cross-axis movement and
    // sub-pixel jitter still cannot move it or consume a ruler step.
    if((!d.moved&&Math.abs(along)<1)||tick===d.lastTick)return;
    d.moved=true;
    d.lastTick=tick;adjust(part,tick/20);
  }
  function freeOrbitContact(d,w,released=false){
    if(w.isPrimary===false||w.pointerType!==d.pointerType||
      (Number.isFinite(d.at)&&Number.isFinite(w.timeStamp)&&w.timeStamp<d.at))return null;
    // Free rotation is an owned contact too. A lost/denied capture
    // cannot turn a late hover into camera motion. Its relative input
    // delta remains valid through a CSS/DPR shift; unlike a calibrated
    // instrument, it does not rely on the old projected apparatus plane.
    if(!stage||!presented||document.hidden||canvas.hidden||!canvas.hasPointerCapture?.(d.id)||
      ![w.clientX,w.clientY].every(Number.isFinite)||
      (!released&&Number.isFinite(w.buttons)&&!(w.buttons&1))){stopDrag();return false;}
    if(Number.isFinite(w.timeStamp))d.at=w.timeStamp;
    return true;
  }
  canvas.addEventListener('pointerdown',w=>{
    if(!stage||document.hidden||canvas.hidden)return;
    if(!w.isPrimary){if(w.pointerType==='touch'&&drag?.pointerType==='touch')stopDrag();return;}
    if(w.button!==0||drag||(Number.isFinite(w.buttons)&&!(w.buttons&1)))return;
    // A fresh primary contact may request a new frame, never acquire a
    // real grip through the image that was not submitted. The next contact
    // must independently hit the newly presented apparatus.
    if(!presented||stage.hasPresented?.(solution)===false){if(canRetry())draw();return;}
    if(view==='screen'?!sameScale(paintedBasis,basis()):!heldAt(paintedBasis,basis())){
      draw();if(!stage||!presented)return;
    }
    const cart=view!=='screen'&&!invalidEdit&&!document.hidden&&!canvas.hidden&&Number.isFinite(w.timeStamp)&&
      Number.isFinite(w.pointerId)&&stage.pickCarriage?.(w.clientX,w.clientY),
      shutter=!cart&&view!=='screen'&&!invalidEdit&&!document.hidden&&!canvas.hidden&&Number.isFinite(w.timeStamp)&&
        Number.isFinite(w.pointerId)&&stage.pickShutter?.(w.clientX,w.clientY),
      source=!cart&&!shutter&&view!=='screen'&&!invalidEdit&&!document.hidden&&!canvas.hidden&&Number.isFinite(w.pointerId)&&
        Number.isFinite(w.timeStamp)&&stage.pickSource?.(w.clientX,w.clientY),
      target=view==='screen'?stage.pickCursor?.(w.clientX,w.clientY):cart||shutter||(source?{part:'wavelengthNm'}:null),
      tick=target?Math.round(solution.params[target.part]*20):null;
    // Neither the key nor the real shutter thumb can acquire a mixed-button
    // contact or turn it into an orbit or a deferred optical transaction.
    if((source||shutter)&&w.buttons!==1){w.preventDefault();return;}
    drag={id:w.pointerId,x:w.clientX,y:w.clientY,moved:false,target,basis:target?basis():null,startTick:tick,lastTick:tick,pointerType:w.pointerType,at:w.timeStamp};
    if(target){canvas.focus({preventScroll:true});w.preventDefault();}
    try{canvas.setPointerCapture?.(w.pointerId);}catch(_){}
    if(!canvas.hasPointerCapture?.(w.pointerId)){stopDrag();return;}
    if(shutter)Object.assign(drag,{shutter:true,solution,view});
    if(source){Object.assign(drag,{source:true,solution,view});
      if(stage.pressSource(true))draw();
    }
    if(cart){
      const i=C.limits.screenDistanceM.indexOf(solution.params.screenDistanceM);
      Object.assign(drag,{carriage:true,at:w.timeStamp,origin:i,index:i,view});
    }
  });
  canvas.addEventListener('pointermove',w=>{
    if(drag?.id!==w.pointerId)return;
    if(drag.shutter){
      const owner=drag;
      // A real secondary chord or forbidden excursion remains a disqualifying
      // contact even if its sample has been coalesced under a later primary move.
      let samples=[];
      try{samples=w.getCoalescedEvents?.()??[];}catch(_){}
      for(const sample of samples){
        if(drag!==owner)break;
        shutterContact(owner,sample,false);
      }
      if(drag===owner)shutterContact(owner,w,false);
      w.preventDefault();return;
    }
    if(drag.source){sourceContact(drag,w,false);w.preventDefault();return;}
    if(drag.carriage){if(!w.isPrimary||w.pointerType!==drag.pointerType||!Number.isFinite(w.timeStamp)||w.timeStamp<drag.at)return;
      if(Number.isFinite(w.buttons)&&!(w.buttons&1)){stopDrag();return;}slideCarriage(drag,w);w.preventDefault();return;}
    if(drag.target){cursorMotion(drag,w);w.preventDefault();return;}
    const d=drag;if(!freeOrbitContact(d,w))return;
    if(!d.moved&&Math.hypot(w.clientX-d.x,w.clientY-d.y)<4)return;
    const angles=[(d.x-w.clientX)*.60,(w.clientY-d.y)*.60];
    d.moved=true;d.x=w.clientX;d.y=w.clientY;
    // A real renderer loss during this draw may clear the gesture.
    orbit(...angles);
  });
  for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,w=>{
    if(drag?.id!==w.pointerId)return;
    if(k==='lostpointercapture'&&(drag.carriage||drag.shutter||drag.source||!drag.target)){
      // Real absence wins over an older notification timestamp; a still
      // captured newer hand must not be cancelled by a delayed notice.
      if(!canvas.hasPointerCapture?.(w.pointerId))stopDrag();
      return;
    }
    if(drag.shutter){
      if(!Number.isFinite(w.timeStamp)||w.timeStamp<drag.at||(k==='lostpointercapture'&&canvas.hasPointerCapture?.(w.pointerId)))return;
      if(k==='pointerup'&&(!w.isPrimary||w.pointerType!==drag.pointerType))return;
      const next=drag.target.down?clearPercent:0;
      const commit=k==='pointerup'&&w.button===0&&w.buttons===0&&shutterContact(drag,w,true);
      stopDrag();if(commit)adjust('filterPercent',next);return;
    }
    if(drag.source){
      if(!Number.isFinite(w.timeStamp)||w.timeStamp<drag.at||
        (k==='lostpointercapture'&&canvas.hasPointerCapture?.(w.pointerId)))return;
      if(k==='pointerup'&&(w.pointerType!==drag.pointerType||!w.isPrimary))return;
      const set=k==='pointerup'&&w.button===0&&w.buttons===0&&sourceContact(drag,w,true),
        idx=C.limits.wavelengthNm.indexOf(solution.params.wavelengthNm);
      stopDrag();if(set)adjust('wavelengthNm',C.limits.wavelengthNm[(idx+1)%C.limits.wavelengthNm.length]);return;
    }
    if(drag.carriage){
      if(!Number.isFinite(w.timeStamp)||w.timeStamp<drag.at)return;
      if(k==='pointerup'&&(!w.isPrimary||w.pointerType!==drag.pointerType))return;
      if(k==='pointerup'&&w.button===0&&w.buttons===0)slideCarriage(drag,w);
    }else if(drag.target){
      if(!sameCursorContact(drag,w)||(k==='lostpointercapture'&&canvas.hasPointerCapture?.(w.pointerId)))return;
      if(k==='pointerup'&&w.button===0&&(!Number.isFinite(w.buttons)||w.buttons===0))cursorMotion(drag,w,true);
    }else if(k==='pointerup'){
      if(freeOrbitContact(drag,w,true)===null)return;
    }else if(Number.isFinite(drag.at)&&Number.isFinite(w.timeStamp)&&w.timeStamp<drag.at)return;
    stopDrag();
  });
  const cancelInstrument=()=>{if(drag)stopDrag();};
  canvas.addEventListener('blur',cancelInstrument);
  globalThis.addEventListener?.('blur',cancelInstrument);
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden||document.visibilityState==='hidden'){retireRetry();cancelInstrument();}else if(stage&&(!presented||stage.hasPresented?.(solution)===false))draw();else refreshMeasurement();});
  canvas.addEventListener('keydown',w=>{
    if(w.key==='Escape'&&drag?.target){w.preventDefault();stopDrag();return;}
    if(!stage)return;const dirs={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(w.key==='Home'){w.preventDefault();fixed('front');}
    else if(['+','=','-'].includes(w.key)||(w.key==='Escape'&&(view==='screen'||view==='aperture'))){w.preventDefault();zoom(w.key==='-'||w.key==='Escape'?-.15:.15);}
    else if(Object.hasOwn(dirs,w.key)){
      w.preventDefault();
      // A held caliper owns the last camera's two-dimensional ruler basis.
      // Turn the camera without applying the old ruler on release.
      if(drag?.target)stopDrag();
      orbit(...dirs[w.key]);
    }
  });
  canvas.addEventListener('webglcontextlost',w=>{w.preventDefault();gpuGeneration++;no3d(true);});
  canvas.addEventListener('webglcontextrestored',()=>{
    const previous=retained,generation=gpuGeneration;
    if(!previous||stage)return;
    // A native event may drain microtasks between listeners. Wait for the
    // actual retained Three stage to finish its own restore before painting.
    requestAnimationFrame(()=>{
      if(generation===gpuGeneration&&retained===previous&&!stage)install();
    });
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe(viewport);
  optics();install();
})();
