(() => {
  'use strict';
  const C=globalThis.FrictionCore,T=globalThis.FrictionTrials,O=globalThis.BuoyancyOrbit,Z=globalThis.OpticsOrbit,Plot=globalThis.FrictionChart;
  const el=id=>document.getElementById('friction-'+id);
  const lab=el('lab'), viewport=el('viewport'), canvas=el('canvas'), diagram=el('schematic'), plot=el('chart');
  const text=(k,v)=>{const n=el(k);if(n.textContent!==v)n.textContent=v;};
  if(!C||!Z||!T){text('status','教具未加载完整，请刷新这一页。');return;}
  const START={...Z.DEFAULT,azimuth:331,elevation:32,zoom:1};
  const massButtons=[...document.querySelectorAll('[data-friction-mass]')], surfaceButtons=[...document.querySelectorAll('[data-friction-surface]')];
  const settings={mass:.5,surface:'wood'}, config={handMin:.6,handMax:3.2,speed:.32};
  const fmt=(value,digits=2)=>{const scale=10**digits;return (Math.round(Number(value)*scale+1e-9)/scale).toFixed(digits);};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let state=C.initial(settings), target=state.hand, chartSamples=[state], rows=[], measurement=null,presentedWindow=null,recordedWindow=null;
  let compareEpoch=0;const compareRefs=new Map();
  let nextSample=0,lastPlot=-1,frame=0,lastTs=null,sim=false,auto=false,vectors=false,drag=null,idleSince=null,lastPaint=-Infinity;
  let camera={...START}, scene=null, view='orbit';const orbitPointers=new Map();
  let handPageActive=true,handPresentation=null;
  try{scene=O?(globalThis.FrictionStage?.create(canvas)??null):null;}catch(_){}
  if(!scene)view='side';
  let weightPointer=null,weightGrip=null;
  const canLoad=()=>!!scene&&view==='orbit'&&!sim&&!auto&&state.t===0&&state.mode==='rest'&&!document.hidden;
  const surfaces=k=>C.profiles[k]?.name??k;
  const bands={
    rest:['静止','测力计有拉力，不代表木块已经滑动。'],
    sliding:['滑动 · 待取样','滑着不等于匀速。找速度保持稳定的那一段。'],
    steady:['可取样','木块近似匀速，记下这一段稳定的测力计均值。'],
    end:['到达台端','已到台端，不把停止或碰撞的数据计入匀速段。']
  };
  function syncAuto(){el('auto').setAttribute('aria-pressed',String(auto));text('auto',auto?'停止辅助拉动':'辅助匀速拉');}
  function sync(){
    const k=state.mode==='end'?'end':(recordedWindow?measurement:presentedWindow)?'steady':state.mode==='sliding'?'sliding':'rest';
    const [label,hint]=bands[k];text('state',label);el('state').dataset.kind=k;
    text('status',k==='rest'&&state.pull<.02?'先慢慢拉，观察有读数时木块是否已经移动。':hint);
    text('pull',fmt(state.pull)+' N');text('speed',fmt(state.v)+' m/s');text('normal',fmt(state.normal)+' N');
    text('hand-value',fmt(state.hand)+' m');el('hand').setAttribute('aria-valuetext',fmt(state.hand)+' 米');
    el('hand').value=String(target);
    el('record').disabled=!presentedWindow||!!recordedWindow;
    text('record',recordedWindow?(recordedWindow.cleared?'本趟记录已清除 · 回起点再测':'本趟已记录 · 回起点再测'):'记录这段匀速读数');el('auto').disabled=state.mode==='end';
    syncAuto();
    for(const b of massButtons)b.setAttribute('aria-pressed',String(+b.dataset.frictionMass===settings.mass));
    for(const b of surfaceButtons)b.setAttribute('aria-pressed',String(b.dataset.frictionSurface===settings.surface));
    for(const k of ['orbit','side'])el(k).setAttribute('aria-pressed',String(view===k));el('orbit').disabled=!scene;el('view-reset').disabled=!scene;
    const viewAngles=O?.angles(camera);
    text('angle',scene?(view==='orbit'?Math.round(viewAngles.azimuth)%360+'° · 俯仰 '+Math.round(viewAngles.elevation)+'°':'正侧'):'');
    text('scene-note',scene?(weightPointer!==null?'把砝码放在木块或托盘的顶面':(view==='orbit'?'拖砝码配重 · 拖拉柄 · 拖空白转视角':'正侧观察 · 拖拉柄')):'当前设备用正侧示意，仍可做实验');
    viewport.dataset.view=view;canvas.hidden=!scene;diagram.toggleAttribute('hidden',!!scene);
  }
  const xPx=x=>62+x*185;
  function fallback(){
    const x=xPx(state.x), end=xPx(state.hand), loop=x+23,start=end-27;
    const limit=xPx(C.TRACK_END)+23; // same leading face as the schematic block
    const stop='<g data-track-limit="true"><title>固定挡板</title><path d="M'+limit+' 159h12v28h9v7h-21z" fill="#246263"/><path d="M'+limit+' 160h4v24h-4z" fill="#eff7f5"/></g>';
    const ground=state.surface==='sand'?'#d9af87':state.surface==='felt'?'#8bbba2':'#e7c397';
    const line='M'+Array.from({length:33},(_,i)=>[loop+i/32*(start-loop),i===0||i===32?170:170+(i%2===0?-6:6)].join(' ')).join('L');
    const marks=Array.from({length:13},(_,i)=>{const at=xPx(i*.2);return '<path d="M'+at+' 235v9"/><text x="'+at+'" y="262" stroke="none">'+(i*.2).toFixed(1)+'</text>';}).join('');
    // The side-view drawing uses one linear scale, just like the 3D arrows.
    // A bounded, scaled head places its physical tip at the measured endpoint.
    const arrow=(from,y,amount,colour,marker)=>{
      const length=11.8*Math.abs(amount),head=Math.min(length*.45,10),half=Math.min(6,head*.60);
      return '<defs><marker id="'+marker+'" markerUnits="userSpaceOnUse" markerWidth="'+head+'" markerHeight="'+(2*half)+'" viewBox="0 0 1 1" preserveAspectRatio="none" refX="1" refY=".5" orient="auto"><path d="M0 0L1 .5L0 1Z" fill="'+colour+'"/></marker></defs><path d="M'+from+' '+y+'h'+(Math.sign(amount)*length)+'" stroke="'+colour+'" stroke-width="'+Math.min(5,2*half)+'" marker-end="url(#'+marker+')"/>';
    };
    const stopForce=state.mode==='end'?state.stopReaction:0,showStop=vectors&&Math.abs(stopForce)>.001;
    // At contact the same solver balances the pull with the fixed stop,
    // not with sliding friction. Use the pull's scale and a separate ink.
    const wave=!vectors?'':(state.pull>.001?arrow(x+14,90,state.pull,'#d85215','force-right'):'')+
      (Math.abs(state.friction)>.001?arrow(x-14,105,state.friction,'#165bcc','force-left'):'')+
      (showStop?arrow(x-14,105,stopForce,'#6e428f','force-stop'):'')+
      (state.mode==='end'?'<text x="'+(x-12)+'" y="135" fill="#6e428f" text-anchor="end" font-size="13">'+
        (showStop?'挡板力 '+fmt(Math.abs(stopForce))+' N':'台端挡住')+'</text>':'');
    const contactReading=showStop?'拉力向右，挡板力向左 '+fmt(Math.abs(stopForce))+' 牛，滑动摩擦力为零。':'';
    diagram.setAttribute('aria-label','实验台。测力计 '+fmt(state.pull)+' 牛，木块速度 '+fmt(state.v)+' 米每秒。'+contactReading);
    diagram.innerHTML='<defs><pattern id="friction-grain" width="11" height="7" patternUnits="userSpaceOnUse"><path d="M1 1h3M6 5h2" stroke="#876b50" stroke-opacity=".22"/></pattern></defs><rect width="730" height="335" fill="#eaf4f6"/><rect x="44" y="194" width="654" height="39" rx="8" fill="'+ground+'"/><rect x="45" y="195" width="652" height="36" rx="7" fill="url(#friction-grain)"/><g fill="#446670" stroke="#507885" text-anchor="middle" font-size="11">'+marks+'</g><text x="524" y="262" font-size="11" fill="#446670">m</text>'+stop+'<rect x="'+(x-23)+'" y="153" width="46" height="40" rx="5" fill="#be793e" stroke="#855733"/><rect x="'+(x-18)+'" y="'+(153-Math.min(30,state.mass*31))+'" width="36" height="'+Math.min(30,state.mass*31)+'" rx="4" fill="#5c8090"/><path d="'+line+'" fill="none" stroke="#2d7483" stroke-width="2.5"/><g data-grip="true" style="cursor:ew-resize"><rect x="'+(end-28)+'" y="150" width="28" height="40" rx="7" fill="#2d8586"/><rect x="'+(end-46)+'" y="120" width="49" height="18" rx="4" fill="#ebf9f5"/><text x="'+(end-22)+'" y="132" fill="#225c62" text-anchor="middle" font-size="11" font-weight="700">'+fmt(state.pull)+'N</text><rect x="'+(end-6)+'" y="153" width="14" height="32" rx="6" fill="#ea992b"/></g>'+wave;
  }
  function drawPlot(){
    if(!Plot){presentedWindow=null;return;}
    // Keep the plot's existing cadence; make eligibility transitions
    // immediate and authorize only the interval that was actually drawn.
    const changed=!recordedWindow&&Boolean(measurement)!==Boolean(presentedWindow);
    if(!changed&&(lastPlot===state.t||(state.mode!=='end'&&lastPlot>=0&&state.t-lastPlot<.095)))return;
    lastPlot=state.t;Plot.render(plot,chartSamples,vectors,recordedWindow??measurement);
    presentedWindow=!recordedWindow&&measurement&&plot.querySelector('[data-window="sample"]')?measurement:null;
  }
  function retireWindow(){
    measurement=null;presentedWindow=null;lastPlot=-1;el('record').disabled=true;
  }
  function surfaceRect(){
    const surface=scene?canvas:diagram,r=surface.getBoundingClientRect?.();
    return !surface.hidden&&!surface.hasAttribute?.('hidden')&&r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?
      [r.left,r.top,r.width,r.height]:null;
  }
  const sameSurface=(a,b)=>!!a&&!!b&&a.every((v,i)=>v===b[i]);
  const handDpr=()=>globalThis.devicePixelRatio||1;
  function rememberHand(){
    const r=surfaceRect();handPresentation=handPageActive&&!document.hidden&&r?
      {stage:scene,view,camera,rect:r,dpr:handDpr(),hand:state.hand,mass:state.mass,surface:state.surface,x:state.x}:null;
  }
  function render(){
    drawPlot();sync();handPresentation=null;
    if(scene){try{scene.render({state,camera,view,vectors});rememberHand();}
      catch(_){stop();try{scene.destroy();}catch(__){}scene=null;view='side';sync();fallback();rememberHand();}}
    else{fallback();rememberHand();}
  }
  function sample(){
    if(state.t+1e-8>=nextSample||state.mode==='end'){
      chartSamples.push(state);nextSample=state.t+.045;
      while(chartSamples.length>240)chartSamples.shift();
      const m=T.measure(chartSamples);measurement=m?{...m,endTime:state.t}:null;
    }
    if(state.mode!=='sliding'||state.v<T.minSpeed||Math.abs(state.pull+state.friction)>.18)measurement=null;
  }
  function tick(ts){
    frame=0;
    if(sim){
      if(lastTs===null)lastTs=ts;
      let remaining=clamp((ts-lastTs)/1000,0,.18),steps=0;lastTs=ts;
      while(remaining>1e-6&&steps++<24){
        const dt=Math.min(remaining,1/120);
        if(auto)target=clamp(C.constantSpeedHand(state,config.speed,dt),config.handMin,config.handMax);
        state=C.step(state,{...settings,hand:target},dt);remaining-=dt;sample();
        if(state.mode==='end'){auto=false;sim=false;measurement=null;break;}
      }
      // The first frame after idle starts the clock but cannot consume a
      // retreat yet. Reconcile the physical retraction limit after a step.
      if(steps>0&&!auto&&state.mode==='rest'&&target<state.hand)target=state.hand;
      if(!auto&&state.mode==='rest'&&Math.abs(state.hand-target)<1e-4){
        if(idleSince===null)idleSince=state.t;
        if(state.t-idleSince>.17)sim=false;
      }else idleSince=null;
    }
    if(!sim||ts-lastPaint>=27){render();lastPaint=ts;}
    if(sim)queue();else lastTs=null;
  }
  function queue(){if(!frame)frame=requestAnimationFrame(tick);}
  function begin(){sim=true;idleSince=null;queue();}
  function reinitialize(){
    stop();handPresentation=null;
    auto=false;sim=false;
    lastTs=null;idleSince=null;nextSample=0;lastPlot=-1;
    state=C.initial(settings);target=state.hand;chartSamples=[state];retireWindow();recordedWindow=null;text('live','');lastPaint=-Infinity;queue();
  }
  function manual(n){
    if(!Number.isFinite(n)||state.mode==='end')return;
    if(weightPointer!==null)stop();
    auto=false;syncAuto();retireWindow();target=clamp(n,config.handMin,config.handMax);begin();
  }
  function viewTo(v){stop();view=scene?v:'side';queue();}
  function point(e){return {x:e.clientX,y:e.clientY};}
  function ownsHand(id){try{return viewport.hasPointerCapture?.(id)===true;}catch(_){return false;}}
  function currentHand(d){
    return handPageActive&&!document.hidden&&d.stage===scene&&d.view===view&&d.camera===camera&&d.dpr===handDpr()&&
      sameSurface(d.rect,surfaceRect())&&state.mode!=='end';
  }
  function sameHandEvent(d,e){
    return d.id===e.pointerId&&e.pointerType===d.type&&Number.isFinite(e.timeStamp)&&e.timeStamp>=d.stamp;
  }
  // One physical handle or lifted puck belongs to a single primary input.
  // Validate the entire packet before previewing, changing its target or dropping.
  function physicalSample(d,e,terminal=false){
    return !!e&&e.pointerId===d.id&&e.pointerType===d.type&&e.isPrimary===true&&
      Number.isFinite(d.id)&&['mouse','touch','pen'].includes(d.type)&&
      [e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
      (terminal?e.button===0&&e.buttons===0:e.buttons===1&&[-1,0].includes(e.button));
  }
  function physicalPacket(d,e,terminal=false){
    if(!physicalSample(d,e,terminal))return false;
    let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!Array.isArray(samples))return false;
    let prior=-Infinity;
    for(const s of samples){
      const ending=terminal&&s?.button===0&&s.buttons===0&&s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY;
      if(!physicalSample(d,s,ending)||s.timeStamp<prior||s.timeStamp>e.timeStamp)return false;
      prior=s.timeStamp;
    }
    return true;
  }
  // A lifted 250 g puck is only a preview. It changes the physical load when
  // the same primary grip releases onto the original visible supporting face.
  function currentWeight(d){
    return !!d&&canLoad()&&document.visibilityState!=='hidden'&&currentHand(d)&&
      d.mass===state.mass&&d.surface===state.surface&&d.x===state.x&&d.hand===state.hand;
  }
  function pointerStart(e){
    if(weightPointer!==null){if(e.pointerId!==weightPointer)stop();return;}
    if(drag){if(e.pointerId!==drag.id&&e.pointerType==='touch'&&drag.type==='touch')stop();return;}
    if(e.button!==0||orbitPointers.size>=2||document.hidden||
      !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
    const p=point(e), hit=scene?(!orbitPointers.size&&scene.pick?.(p.x,p.y)):e.target.closest?.('[data-grip]');
    if(!orbitPointers.size&&canLoad()&&scene.holdPuck?.(p.x,p.y)){
      const shown=handPresentation,id=e.pointerId;
      // holdPuck found the actual top piece. If capture or the presented scene
      // cannot be verified, restore THIS piece before any frame or mass change.
      let good=currentWeight(shown)&&physicalPacket({id,type:e.pointerType},e);
      if(good)try{viewport.setPointerCapture(id);good=ownsHand(id);if(good)viewport.focus({preventScroll:true});}
      catch(_){good=false;}
      if(!good||!ownsHand(id)||!currentWeight(shown)){
        try{if(ownsHand(id))viewport.releasePointerCapture(id);}catch(_){}
        scene?.cancelPuck?.();queue();return;
      }
      weightPointer=id;weightGrip={...shown,id,type:e.pointerType,stamp:e.timeStamp};queue();
    }else if(hit&&state.mode!=='end'){
      const shown=handPresentation;
      if(!shown||!currentHand(shown)||shown.hand!==state.hand||
        !physicalPacket({id:e.pointerId,type:e.pointerType},e))return;
      try{viewport.setPointerCapture(e.pointerId);if(!ownsHand(e.pointerId))return;viewport.focus({preventScroll:true});}
      catch(_){try{if(ownsHand(e.pointerId))viewport.releasePointerCapture(e.pointerId);}catch(__){}return;}
      if(!ownsHand(e.pointerId)||!currentHand(shown)){try{if(ownsHand(e.pointerId))viewport.releasePointerCapture(e.pointerId);}catch(_){}return;}
      drag={...shown,id:e.pointerId,p,target:shown.hand,type:e.pointerType,stamp:e.timeStamp,moved:false};
      auto=false;syncAuto();scene?.beginDrag?.();
    }else if(scene&&view==='orbit')orbitPointers.set(e.pointerId,p);
    else return;
    if(!drag&&weightPointer===null)try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);}catch(_){}
    viewport.classList.add('active');e.preventDefault();
  }
  function dragTo(p){
    const o=drag.p,denom=diagram.getScreenCTM?.()?.a;
    const meters=scene?scene.railDelta?.(o.x,o.y,p.x,p.y):denom>0?(p.x-o.x)/(185*denom):null;
    if(!Number.isFinite(meters)||(!drag.moved&&Math.abs(meters)<1e-10))return;
    drag.moved=true;const next=clamp(drag.target+meters,config.handMin,config.handMax);
    if(Math.abs(next-target)>1e-10)manual(next);
  }
  function pointerMove(e){
    const p=point(e);
    if(weightPointer!==null&&weightPointer===e.pointerId){
      const g=weightGrip;
      if(!currentWeight(g)||!ownsHand(g.id)){stop();return;}
      if(!sameHandEvent(g,e))return;
      if(!physicalPacket(g,e)){stop();return;}
      g.stamp=e.timeStamp;scene.movePuck(p.x,p.y);queue();e.preventDefault();return;
    }
    if(drag?.id===e.pointerId){
      if(!currentHand(drag)||!ownsHand(drag.id)){stop();return;}
      if(!sameHandEvent(drag,e))return;
      if(!physicalPacket(drag,e)){stop();return;}
      drag.stamp=e.timeStamp;dragTo(p);e.preventDefault();return;
    }
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
    if(!orbitPointers.has(e.pointerId))return;
    const prior=orbitPointers.get(e.pointerId), second=[...orbitPointers].find(([id])=>id!==e.pointerId)?.[1];
    const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    if(second){if(d(prior,second)>2)camera=Z.magnify(camera,d(p,second)/d(prior,second));}
    else camera=O.turn(camera,(p.x-prior.x)*.5,(prior.y-p.y)*.36);
    orbitPointers.set(e.pointerId,p);queue();e.preventDefault();
  }
  function stop(e,commit=false){
    const release=[], id=e?.pointerId;
    let mass=null;
    if(weightPointer!==null&&(id===undefined||weightPointer===id)){
      if(e?.type==='lostpointercapture'&&ownsHand(weightPointer))return;
      if(commit&&currentWeight(weightGrip)&&ownsHand(weightPointer)){
        if(!sameHandEvent(weightGrip,e))return;
        if(physicalPacket(weightGrip,e,true))mass=scene.dropPuck?.(e.clientX,e.clientY);
      }
      release.push(weightPointer);weightPointer=null;weightGrip=null;scene?.cancelPuck?.();queue();
    }
    if(drag&&(id===undefined||drag.id===id)){
      // Only the actual current pull lease can submit the final position.
      // Use the same normal manual command/solver before unlocking the real
      // fixed projection; do not fabricate a step or advance the clock.
      if(e?.type==='lostpointercapture'&&ownsHand(drag.id))return;
      if(commit&&currentHand(drag)&&ownsHand(drag.id)){
        if(!sameHandEvent(drag,e))return;
        if(physicalPacket(drag,e,true))dragTo(point(e));
      }
      release.push(drag.id);drag=null;scene?.endDrag?.();queue();
    }
    for(const pid of orbitPointers.keys())if(id===undefined||id===pid){orbitPointers.delete(pid);release.push(pid);}
    if(!drag&&weightPointer===null&&!orbitPointers.size)viewport.classList.remove('active');
    for(const pid of release)try{if(viewport.hasPointerCapture?.(pid))viewport.releasePointerCapture(pid);}catch(_){}
    if(mass!=null&&massButtons.some(b=>+b.dataset.frictionMass===mass)&&Math.abs(mass-settings.mass)===.25){settings.mass=mass;reinitialize();}
  }
  function showRows(){
    const tbody=el('records');tbody.replaceChildren();
    for(const row of rows){
      const tr=document.createElement('tr');
      const values=[surfaces(row.surface),fmt(row.mass)+' kg',fmt(row.normal)+' N',fmt(row.meanPull)+' N',fmt(row.meanSpeed)+' m/s',fmt(row.endTime-row.duration)+'–'+fmt(row.endTime)+' s'];
      for(const cell of values){const td=document.createElement('td');td.textContent=cell;tr.append(td);}
      tbody.append(tr);
    }
    el('journal').hidden=!rows.length;
    // Rebuild only after a real record (or clear). Option tokens belong
    // to this exact retained history/latest object, never a reused index.
    const select=el('compare-reference'),latest=rows.at(-1),epoch=++compareEpoch;
    compareRefs.clear();select.replaceChildren();
    const add=(value,label)=>{
      const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);
    };
    add('','最近两次（默认）');
    for(let i=0;i<rows.length-2;i++){
      const row=rows[i];if(T.compare(row,latest)==='mixed')continue;
      const token=epoch+':'+i;compareRefs.set(token,{row,latest,index:i});
      add(token,'第'+(i+1)+'组 · '+surfaces(row.surface)+' · '+fmt(row.mass)+' kg · '+fmt(row.meanPull)+' N');
    }
    select.value='';select.disabled=!compareRefs.size;el('compare-options').hidden=!compareRefs.size;
    showComparison();
  }
  function showComparison(){
    const select=el('compare-reference'),ref=compareRefs.get(select.value),latest=rows.at(-1);
    const picked=!!ref&&ref.latest===latest&&ref.index<rows.length-2&&rows[ref.index]===ref.row&&T.compare(ref.row,latest)!=='mixed';
    if(!picked)select.value='';
    let msg='下一次只换一个条件：加砝码，或者换台面。';
    if(rows.length>1){
      const a=picked?ref.row:rows.at(-2),b=latest,kind=T.compare(a,b);
      const type={repeat:'相同条件下再测一次',surface:'总质量相同，只换台面',pressure:'同一台面，只改压力',mixed:'两个条件都变了，不能单独归因'};
      const base=picked?'第'+(ref.index+1)+'组':'前一次';
      msg=(picked?'第'+rows.length+'组与'+base+'对照：':'')+type[kind]+'。'+(kind==='mixed'?'回到同一台面或同一质量再试。':Math.abs(b.meanPull-a.meanPull)<.005?'两次测力计均值基本相同。':('本次测力计均值比'+base+' '+(b.meanPull>a.meanPull?'高 ':'低 ')+fmt(Math.abs(b.meanPull-a.meanPull))+' N。'));
    }
    text('comparison',msg);
  }
  function record(){
    if(!presentedWindow||recordedWindow||el('record').disabled)return;
    // A physics tick can precede the next SVG paint. The teacher asked
    // for the highlighted interval, not that unseen newer sample.
    recordedWindow={...presentedWindow,recorded:true};lastPlot=-1;
    rows.push(recordedWindow);if(rows.length>8)rows.shift();showRows();text('live','已经记录本段匀速读数。回起点可开始一趟新测量。');render();queue();
  }
  for(const b of surfaceButtons)b.addEventListener('click',()=>{const k=b.dataset.frictionSurface;if(k!==settings.surface&&C.profiles[k]){settings.surface=k;reinitialize();}});
  for(const b of massButtons)b.addEventListener('click',()=>{const m=+b.dataset.frictionMass;if(m!==settings.mass){settings.mass=m;reinitialize();}});
  el('hand').addEventListener('input',e=>{if(drag)stop();manual(e.target.valueAsNumber);});
  el('auto').addEventListener('click',()=>{if(state.mode==='end')return;if(weightPointer!==null||drag)stop();auto=!auto;syncAuto();retireWindow();begin();});
  el('reset').addEventListener('click',reinitialize);
  el('vectors').addEventListener('change',e=>{vectors=e.target.checked;lastPlot=-1;queue();});
  el('record').addEventListener('click',record);
  el('compare-reference').addEventListener('change',showComparison);
  el('clear').addEventListener('click',()=>{
    rows=[];
    // Keep the sampled interval and the one-record-per-run guard, but do
    // not continue claiming that a deleted comparison row is stored.
    if(recordedWindow)recordedWindow={...recordedWindow,recorded:false,cleared:true};
    showRows();
    text('live',recordedWindow?'本趟记录已清除。回起点可开始一趟新测量。':'已清空匀速读数对照。');
    lastPlot=-1;drawPlot();sync();el('auto').focus();
  });
  el('side').addEventListener('click',()=>viewTo('side'));el('orbit').addEventListener('click',()=>viewTo('orbit'));
  el('view-reset').addEventListener('click',()=>{camera={...START};viewTo('orbit');});
  el('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('live','此浏览器不支持页面内全屏。');}});
  el('exit-fullscreen').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{if(drag||weightPointer!==null)stop();handPresentation=null;el('exit-fullscreen').hidden=!document.fullscreenElement;queue();if(!document.fullscreenElement)el('fullscreen').focus({preventScroll:true});});
  viewport.addEventListener('pointerdown',pointerStart);viewport.addEventListener('pointermove',pointerMove);
  viewport.addEventListener('pointerup',e=>stop(e,true));
  for(const k of ['lostpointercapture','pointercancel'])viewport.addEventListener(k,stop);
  document.addEventListener('visibilitychange',()=>{handPresentation=null;if(document.hidden){if(drag||weightPointer!==null)stop();}else queue();});
  window.addEventListener('pagehide',()=>{handPageActive=false;handPresentation=null;if(drag||weightPointer!==null)stop();});
  window.addEventListener('pageshow',()=>{handPresentation=null;handPageActive=true;queue();});
  window.addEventListener('scroll',()=>{if(drag||(weightPointer!==null&&!sameSurface(weightGrip?.rect,surfaceRect())))stop();handPresentation=null;queue();},true);
  window.addEventListener('blur',()=>stop());
  viewport.addEventListener('keydown',e=>{
    if(weightPointer!==null){if(e.key==='Escape'){stop();e.preventDefault();}return;}
    if(!scene||view!=='orbit'||e.metaKey||e.ctrlKey||e.altKey)return;
    const d={ArrowRight:[15,0],ArrowLeft:[-15,0],ArrowUp:[0,9],ArrowDown:[0,-9]}[e.key];
    if(!d)return;e.preventDefault();if(drag)return;
    camera=O.turn(camera,...d);queue();
  });
  viewport.addEventListener('wheel',e=>{
    if(view!=='orbit'||!scene||document.activeElement!==viewport||e.ctrlKey)return;
    e.preventDefault();if(drag||weightPointer!==null)return;
    camera=Z.magnify(camera,Math.exp(-clamp(e.deltaY,-210,210)*.002));queue();
  },{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();handPresentation=null;stop();scene=null;view='side';queue();});
  new ResizeObserver(()=>{handPresentation=null;stop();lastPlot=-1;queue();}).observe(viewport);sync();queue();
})();
