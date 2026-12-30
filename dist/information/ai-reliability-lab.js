(() => {
  'use strict';
  const C=globalThis.AiReliabilityCore, E=globalThis.ReliabilityEvidence, G=globalThis.ReliabilityStage, O=globalThis.BuoyancyOrbit;
  const ids=['reliability-canvas','reliability-diagram','reliability-viewport','reliability-orientation','view-tools','view-front','view-top','diagram-status','case-set','case-select','case-verdict','reset-lab','pick-a','pick-b','reveal-tool','verdict-before','result-bench','score-a','score-b','miss-a','miss-b','block-a','block-b','loss-a','loss-b','who-wins','miss-cost','block-cost','miss-weight','block-weight','guess-status','verification-evidence','verify-ledger'];
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  if(Object.values(e).some(v=>!v))return;
  const canvas=e['reliability-canvas'], svg=e['reliability-diagram'], box=e['reliability-viewport'];
  const front={azimuth:0,elevation:28,zoom:1}, top={azimuth:0,elevation:90,zoom:1};
  const closeViews=['a','b'].map(tool=>[tool,document.getElementById('view-'+tool)]);
  let camera={...front}, view='front', stage=null, retained=null, pointer=null, cacheKey='', deferredFrame=false;
  let solution=null, selected=null, predicted=null, revealed=false, drawn=false, drawnSize=null,pageAway=false,overviewChoice=null;
  const weightBase={missCost:3,blockCost:1};
  const labels={a:'甲',b:'乙',return:'退回复核',exhibit:'可以展出',clarify:'请补齐资料',unknown:'资料不足'};
  const say=(id,t)=>{const v=String(t??'');if(e[id].textContent!==v)e[id].textContent=v;};
  const display=(id,show)=>{e[id].hidden=!show;};
  const svgDisplay=on=>{svg.toggleAttribute?.('hidden',!on);svg.hidden=!on;};
  const wrap=x=>((x%360+360)%360);
  const speak=t=>say('guess-status',t);
  const normalized=()=>solution?.params&&{...solution.params};
  const allCases=()=>Array.isArray(solution?.cases)?solution.cases:[...(solution?.known??[]),...(solution?.unknown??[])];
  const inspect=()=>allCases().find(c=>c.id===selected);
  const boundWeight=x=>Math.max(1,Math.min(5,Math.round(Number(x))));
  function stopPress(){
    const held=pointer;pointer=null;
    try{if(held&&canvas.hasPointerCapture?.(held.id))canvas.releasePointerCapture(held.id);}catch(_){}
    return held;
  }
  function caseAt(x,y){
    const hit=stage?.pickCase?.(x,y);
    return typeof hit==='string'?hit:hit?.id??null;
  }
  function modelInput(){return {solution,camera,view,selected,revealed,checked:revealed,motion:null,interactive:true};}
  function paintFlat(){
    if(!solution)return;
    const key=[solution.params.dataset,selected,revealed,...(revealed&&selected===null?[solution.params.missCost,solution.params.blockCost]:[])].join(':');
    if(cacheKey===key)return;
    try{if(E?.renderDiagram){E.renderDiagram(svg,modelInput());cacheKey=key;}}catch(_){}
  }
  function fallback(keep=false,waiting=false){
    deferredFrame=waiting;
    stopPress();const old=stage;stage=null;drawn=false;drawnSize=null;
    if(old){if(keep)retained=old;else try{old.destroy?.();}catch(_){}}
    if(document.activeElement===canvas||e['view-tools'].contains(document.activeElement))e['case-select'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;svgDisplay(true);
    display('view-tools',false);display('diagram-status',true);
    cacheKey='';paintFlat();
  }
  function paintScene(){
    if(!solution)return;
    if(stage){
      try{
        const active=stage,presented=active.render(modelInput());
        if(active!==stage)return;
        if(presented===false)fallback();
        else if(presented===null)fallback(true,true);
        else{
          const r=canvas.getBoundingClientRect();
          drawn=active.hasPresented?.()!==false&&!canvas.hidden&&r.width>=32&&r.height>=32;
          drawnSize=drawn?[r.width,r.height]:null;
        }
      }catch(_){fallback();}
    }else{
      paintFlat();
      // A temporary unavailable buffer keeps the honest existing 2D view.
      // Retry on a real control, resize or return to this visible page, not a loop.
      const r=box.getBoundingClientRect();
      if(deferredFrame&&!document.hidden&&r.width>=32&&r.height>=32)installStage();
    }
  }
  function poseLabel(){
    const out=e['reliability-orientation'];
    out.dataset.azimuth=String(Math.round(wrap(camera.azimuth))%360);
    out.dataset.elevation=String(Math.round(wrap(camera.elevation+180)-180));
    const focus=['a','b'].includes(camera.instrument)?labels[camera.instrument]+'台':null;
    say('reliability-orientation',view==='front'?'正面':view==='top'?'俯视':view==='inspect'?(focus?'正对'+focus:'正对仪表'):focus?focus+'环视':'全台环视');
    for(const [tool,button] of closeViews)button?.setAttribute('aria-pressed',String(camera.instrument===tool));
    e['view-front'].setAttribute('aria-pressed',String(view==='front'));
    e['view-top'].setAttribute('aria-pressed',String(view==='top'));
  }
  function installStage(){
    const retry=deferredFrame&&!!retained&&!svg.hidden;
    deferredFrame=false;
    if(!G||!O){fallback();return;}
    // Transfer keyboard inspection before the departing SVG is hidden.
    // For a transient retry, leave the SVG and its focused card until a new
    // frame actually succeeds. The fixed viewport measures the live canvas
    // in the same synchronous turn, before either view is repainted.
    if(!retry&&!svg.hidden&&svg.contains(document.activeElement))e['case-select'].focus({preventScroll:true});
    canvas.hidden=false;canvas.tabIndex=retry?-1:0;
    if(!retry){svgDisplay(false);display('view-tools',true);display('diagram-status',false);}
    try{stage=retained||G.create(canvas)||null;}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    if(retry){
      try{
        const active=stage,presented=active.render(modelInput());
        if(active!==stage)return;
        if(presented!==true||active.hasPresented?.()===false){fallback(presented!==false,presented!==false);return;}
        if(svg.contains(document.activeElement))e['case-select'].focus({preventScroll:true});
        canvas.tabIndex=0;svgDisplay(false);display('view-tools',true);display('diagram-status',false);
        const r=canvas.getBoundingClientRect();
        drawn=active.hasPresented?.()!==false&&r.width>=32&&r.height>=32;
        drawnSize=drawn?[r.width,r.height]:null;poseLabel();return;
      }catch(_){fallback();return;}
    }
    poseLabel();paintScene();
  }
  function fillCases(){
    const list=allCases();
    if(!list.some(c=>c.id===selected))selected=null;
    const choices=list.map(c=>{
      const o=document.createElement('option');o.value=c.id;
      o.textContent=c.id+' · '+(c.title??'展馆图签');return o;
    });
    const placeholder=document.createElement('option');placeholder.value='';overviewChoice=placeholder;placeholder.textContent='选择图签';placeholder.disabled=true;
    e['case-select'].replaceChildren(placeholder,...choices);e['case-select'].value=selected??'';
  }
  function paintCase(){
    const c=inspect();
    if(!c){say('case-verdict','');return;}
    const claim='图签：'+(c.caption??'');
    const fact=c.archiveValue==null?(c.evidence??'原始记录缺失。').replace(/^虚构原始核对表[｜|]/u,''):'原始记录：'+c.archiveValue+(c.unit??'')+'。';
    if(!revealed){say('case-verdict',claim+fact);return;}
    const result=c.truth==='unknown'?'缺资料，不计入10张评分':'核对结论：'+labels[c.truth];
    const a=c.truth==='unknown'&&c.outputs?.a==='exhibit'?'猜测可以展出':labels[c.outputs?.a]??'未判定';
    const b=labels[c.outputs?.b]??'未判定';
    say('case-verdict',claim+fact+result+'。甲：'+a+'；乙：'+b+'。');
  }
  function paintPanel(){
    if(!solution)return;
    display('verdict-before',!revealed);display('result-bench',revealed);display('verify-ledger',revealed);
    for(const t of ['a','b']){
      e['pick-'+t].setAttribute('aria-pressed',String(predicted===t));
      const r=solution.tools?.[t];
      for(const [key,value] of [['score',r&&r.correct+'/'+r.total],['miss',r?.missed],['block',r?.falseBlocked],['loss',r?.loss]]){
        say(key+'-'+t,revealed?value:'');
      }
    }
    e['case-set'].value=solution.params.dataset;
    if(overviewChoice){overviewChoice.disabled=!revealed&&selected===null;overviewChoice.textContent=revealed?'核对总览':selected===null?'选择图签':'清除图签选择';}
    if(e['case-select'].value!==selected)e['case-select'].value=selected??'';
    for(const kind of ['miss','block']){
      const weight=solution.params[kind+'Cost'];
      e[kind+'-cost'].value=String(weight);say(kind+'-weight',weight);
    }
    const winner=solution.comparison?.winner;
    say('who-wins',!revealed?'':winner==='tie'?'模拟结果：两台工具的计算损失相同。':'模拟结果：按当前代价，'+labels[winner]+'的损失更少。');
    paintCase();
    if(revealed){try{E?.render(e['verification-evidence'],modelInput());}catch(_){}}
    else if(e['verification-evidence'].children.length)e['verification-evidence'].replaceChildren();
  }
  function apply(params,{reset=false,announce=false}={}){
    const result=C.solve(params);
    if(!result?.ok)return false;
    const changed=!solution||result.params.dataset!==solution.params.dataset;
    solution=result;
    if(reset||changed){
      stopPress();
      selected=null;predicted=null;revealed=false;cacheKey='';
      e['verify-ledger'].open=false;e['weights-detail'].open=false;
      fillCases();speak(announce?'已换一套，重新核对。':'');
    }
    paintPanel();paintScene();return true;
  }
  function setCase(id){
    // Clear only the selected physical card, keeping the teacher's prior
    // prediction and conditions. Before reveal this is still just the
    // unscored bench; the original reveal action alone opens the comparison.
    if(id===''){
      if(selected===null)return;
      stopPress();selected=null;paintPanel();paintScene();return;
    }
    if(id===selected||!allCases().some(c=>c.id===id))return;
    stopPress();selected=id;paintPanel();paintScene();
  }
  function setView(which){
    if(!stage)return;
    stopPress();camera={...(which==='front'?front:top)};view=which;poseLabel();paintScene();
  }
  function orbit(x,y){
    if(!stage||!O)return;
    camera={...camera,...O.turn(camera,x,y)};view='orbit';poseLabel();paintScene();
  }
  e['weights-detail']=document.querySelector('details.weights');
  if(!e['weights-detail']||!C?.solve||!apply({dataset:'set1',...weightBase})){
    speak('教具未完整加载，请刷新。');return;
  }
  e['case-select'].addEventListener('change',()=>setCase(e['case-select'].value));
  e['case-set'].addEventListener('change',()=>{
    apply({...normalized(),dataset:e['case-set'].value},{reset:true,announce:true});
  });
  e['reset-lab'].addEventListener('click',()=>{
    apply({dataset:solution.params.dataset,...weightBase},{reset:true});
    if(stage)setView('front');
    else{camera={...front};view='front';}
  });
  for(const t of ['a','b'])e['pick-'+t].addEventListener('click',()=>{
    predicted=t;paintPanel();speak('你先选了'+labels[t]+'。');
  });
  e['reveal-tool'].addEventListener('click',()=>{
    if(revealed)return;revealed=true;paintPanel();paintScene();
    speak(predicted?'你的预选：'+labels[predicted]+'。':'');
    e['result-bench'].tabIndex=-1;e['result-bench'].focus({preventScroll:true});
  });
  for(const key of ['miss','block'])e[key+'-cost'].addEventListener('input',()=>{
    if(!revealed)return;const next=boundWeight(e[key+'-cost'].value);
    if(!Number.isFinite(next))return;
    apply({...normalized(),[key+'Cost']:next});
  });
  e['view-front'].addEventListener('click',()=>setView('front'));
  e['view-top'].addEventListener('click',()=>setView('top'));
  for(const [tool,button] of closeViews)button?.addEventListener('click',()=>{
    const pose=stage?.inspectionPose?.(tool);
    if(!pose||pageAway||document.hidden)return;
    stopPress();camera={...pose};view='inspect';poseLabel();paintScene();
  });
  const layout=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
  const sameLayout=(a,b)=>a.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b[i])&&Math.abs(v-b[i])<.5);
  const canPress=()=>{
    if(pageAway||!stage||!drawn||!drawnSize||canvas.hidden||document.hidden||document.visibilityState==='hidden'||stage.hasPresented?.()===false)return false;
    const r=layout();
    return r[2]>=32&&r[3]>=32&&sameLayout(drawnSize,r.slice(2));
  };
  const stale=(held,w)=>!!held&&held.id===w.pointerId&&(
    (held.kind&&w.pointerType&&held.kind!==w.pointerType)||
    (Number.isFinite(held.stamp)&&Number.isFinite(w.timeStamp)&&w.timeStamp<held.stamp));
  const heldNow=(held,w)=>canPress()&&w.isPrimary===true&&stage===held.stage&&
    solution.params.dataset===held.dataset&&revealed===held.revealed&&canvas.hasPointerCapture?.(held.id)===true&&sameLayout(held.bounds,layout());
  const pointerKinds=['mouse','pen','touch'];
  const plain=(w,held,up=false)=>!!w&&w.pointerId===held.id&&w.pointerType===held.kind&&w.isPrimary===true&&
    [w.timeStamp,w.clientX,w.clientY].every(Number.isFinite)&&
    (up?w.button===0&&w.buttons===0:(w.button===-1||w.button===0)&&w.buttons===1);
  function pressPath(held,w,up=false){
    if(!plain(w,held,up))return null;
    let samples;try{samples=w.getCoalescedEvents?.()??[];}catch(_){return null;}
    if(!Array.isArray(samples))return null;
    let time=held.stamp,excursion=false;
    for(const [i,p] of [...samples,w].entries()){
      if(!plain(p,held,up&&i===samples.length)||p.timeStamp<time||p.timeStamp>w.timeStamp)return null;
      time=p.timeStamp;
      if(Math.hypot(p.clientX-held.sx,p.clientY-held.sy)>=5)excursion=true;
    }
    return {time,excursion};
  }
  canvas.addEventListener('pointerdown',w=>{
    // A second finger aborts the first single-card choice; it is not a
    // confirmation of the original card. Nor may an uncaptured press
    // later raise a specimen after the teacher has left the viewport.
    if(pointer){if(pointer.id!==w.pointerId)stopPress();return;}
    if(!canPress()||w.isPrimary!==true||!pointerKinds.includes(w.pointerType)||w.button!==0||w.buttons!==1||
      ![w.pointerId,w.timeStamp,w.clientX,w.clientY].every(Number.isFinite))return;
    const bounds=layout(),caseId=caseAt(w.clientX,w.clientY);
    try{canvas.setPointerCapture?.(w.pointerId);if(!canvas.hasPointerCapture?.(w.pointerId))return;}catch(_){return;}
    pointer={id:w.pointerId,kind:w.pointerType,stamp:w.timeStamp,bounds,stage,dataset:solution.params.dataset,revealed,
      sx:w.clientX,sy:w.clientY,x:w.clientX,y:w.clientY,drag:false,caseId};
  });
  canvas.addEventListener('pointermove',w=>{
    const held=pointer;
    if(!held||held.id!==w.pointerId||stale(held,w))return;
    const path=pressPath(held,w);
    if(!heldNow(held,w)||!path){stopPress();return;}
    held.stamp=path.time;
    if(!held.drag&&Math.hypot(w.clientX-held.sx,w.clientY-held.sy)<5){
      // Preserve the original cancelled excursion; a short tap may never
      // use a foreign or a travelled-and-returned coalesced sample.
      if(path.excursion)stopPress();
      return;
    }
    held.drag=true;orbit((held.x-w.clientX)*.6,(w.clientY-held.y)*.6);
    // A failing renderer may have retired the gesture during orbit.
    if(pointer===held){held.x=w.clientX;held.y=w.clientY;}
  });
  function end(w,pick){
    const held=pointer;
    if(!held||held.id!==w.pointerId||stale(held,w))return;
    const owns=heldNow(held,w),path=pick?pressPath(held,w,true):null;stopPress();
    // The same physical card, actual viewport, authored deck and evidence
    // state must still belong to this one captured contact and its full path.
    if(!pick||!owns||!path||path.excursion||held.drag||!held.caseId)return;
    if(caseAt(w.clientX,w.clientY)===held.caseId)setCase(held.caseId);
  }
  canvas.addEventListener('pointerup',w=>end(w,true));
  for(const t of ['pointercancel','lostpointercapture'])canvas.addEventListener(t,w=>end(w,false));
  canvas.addEventListener('blur',stopPress);
  // The teacher may put a second finger on the controls outside this
  // canvas. Retire only the held touch choice; leave that new control alone.
  globalThis.addEventListener?.('pointerdown',w=>{
    const held=pointer;
    if(held?.kind==='touch'&&w.pointerType==='touch'&&w.isPrimary===false&&w.pointerId!==held.id&&
      [w.pointerId,w.timeStamp,w.clientX,w.clientY].every(Number.isFinite)&&w.timeStamp>=held.stamp&&
      w.button===0&&w.buttons===1&&!canvas.contains(w.target))stopPress();
  },true);
  globalThis.addEventListener?.('blur',stopPress);
  document.addEventListener('visibilitychange',()=>{if(document.hidden||document.visibilityState==='hidden'||pageAway)stopPress();else paintScene();});
  // Page history can depart before a visibility notification. Retire the
  // old card contact and require the current table to present on return.
  globalThis.addEventListener?.('pagehide',()=>{pageAway=true;stopPress();drawn=false;drawnSize=null;});
  globalThis.addEventListener?.('pageshow',()=>{if(!pageAway)return;pageAway=false;if(!document.hidden&&document.visibilityState!=='hidden')paintScene();});
  canvas.addEventListener('keydown',w=>{
    const k={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(!stage)return;
    if(w.key==='Home'){w.preventDefault();setView('front');}
    else if(Object.hasOwn(k,w.key)){w.preventDefault();stopPress();orbit(...k[w.key]);}
  });
  if(E?.bindDiagram)E.bindDiagram(svg,id=>setCase(id));
  else svg.addEventListener('click',w=>{const id=w.target.closest?.('[data-case-id]')?.getAttribute('data-case-id');if(id)setCase(id);});
  canvas.addEventListener('webglcontextlost',w=>{w.preventDefault();fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>queueMicrotask(installStage));
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
    if(pointer&&!sameLayout(pointer.bounds,layout()))stopPress();
    paintScene();
  }).observe(box);
  installStage();
})();
