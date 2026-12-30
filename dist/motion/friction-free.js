(() => {
  'use strict';
  const C=globalThis.FrictionCustom,O=globalThis.BuoyancyOrbit,Z=globalThis.OpticsOrbit,Plot=globalThis.FrictionCustomChart??globalThis.FrictionChart;
  const el=id=>document.getElementById('friction-'+id);
  const lab=el('lab'), viewport=el('viewport'), canvas=el('canvas'), diagram=el('schematic'), plot=el('chart');
  const text=(k,v)=>{const n=el(k);if(n.textContent!==v)n.textContent=v;};
  if(!C||!O||!Z||!Plot){text('status','教具未加载完整，请刷新这一页。');return;}
  const START={...Z.DEFAULT,azimuth:331,elevation:32,zoom:1};
  const fields=['mass','muS','muK','g','K','speed'], param=k=>el('param-'+k);
  const draftText=()=>Object.fromEntries(fields.map(k=>[k,param(k).value]));
  let settings={...C.defaults}, dirty=false, committedDraft=draftText();
  const fmt=(value,digits=2)=>{const scale=10**digits;return (Math.round(Number(value)*scale+1e-9)/scale).toFixed(digits);};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let state=C.initial(settings), presentedState=state, target=state.handCommand??state.hand, chartSamples=[state], rows=[], measurement=null,presentedWindow=null,recordedWindow=null;
  let nextSample=0,lastPlot=-1,frame=0,lastTs=null,sim=false,auto=false,vectors=false,drag=null,idleSince=null,lastPaint=-Infinity;
  let camera={...START}, scene=null, parkedScene=null, contextEpoch=0, view='orbit', whole=false,massTap=null;const orbitPointers=new Map();
  try{scene=globalThis.FrictionStage?.create(canvas)??null;}catch(_){}
  if(!scene)view='side';
  const fieldsName={mass:'质量',muS:'静摩擦系数',muK:'动摩擦系数',g:'重力加速度',K:'弹簧刚度',speed:'辅助目标拉速'};
  const force=(v)=>v>0&&v<.01?'＜0.01 N':v>9.99&&v<10&&fmt(v)==='10.00'?'＜10 N':fmt(v)+' N';
  const speedText=v=>v>0&&v<.01?'<0.01':fmt(v);
  const bands={rest:'静止',sliding:'滑动',steady:'近似匀速',end:'已到台端'};
  function syncAuto(){el('auto').setAttribute('aria-pressed',String(auto));text('auto',auto?'停止辅助拉动':'辅助拉动');}
  function sync(){
    const q=presentedState, k=q.mode==='end'?'end':(recordedWindow?measurement:presentedWindow)?'steady':q.mode==='sliding'?'sliding':'rest';
    const label=bands[k];text('state',dirty?'参数未应用':label);el('state').dataset.kind=dirty?'rest':k;
    const status=dirty?'参数未应用，保留原读数。':k==='end'?(scene&&vectors&&q.stopReaction < -1e-6?'台端不测摩擦；挡板力朝起点 '+force(-q.stopReaction)+'。':'到达台端，不测摩擦。'):q.staticBlocked&&k==='rest'?'在量程内不能启动。':q.mode==='sliding'&&q.pull<.005?'木块在动，但没有可测拉力，不记录。':'';
    const horizontal=q.pull+q.friction;
    const resultant=vectors&&!dirty&&k!=='end'?'水平合力：'+(horizontal===0?'0.00 N':(horizontal>0?'朝台端 ':'朝起点 ')+force(Math.abs(horizontal))):'';
    text('status',[status,resultant].filter(Boolean).join(' '));
    text('pull',force(q.pull));text('speed',speedText(q.v)+' m/s');text('normal',fmt(q.normal)+' N');
    const contact=el('friction-force');
    if(contact){
      const isEnd=q.mode==='end';
      text('kind',isEnd?'摩擦力':q.mode==='sliding'?'滑动摩擦':'静摩擦');
      contact.dataset.signedN=isEnd?'':String(q.friction);
      contact.dataset.contact=isEnd?'end':q.mode;
      text('friction-force',isEnd?'—':force(Math.abs(q.friction)));
    }
    const committed=fmt(q.handCommand??q.hand), requested=fmt(target), physical=fmt(q.hand);
    // A slack tension-only sleeve can move with the coasting workpiece
    // beyond the commanded detent. Keep the original range a command;
    // do not present that target as the real position of the drawn grip.
    const separated=q.pull===0&&target<q.hand&&requested!==physical;
    text('hand-value',separated?'目标 '+requested+' m · 拉柄 '+physical+' m':committed+' m');
    el('hand').setAttribute('aria-valuetext',separated?'目标 '+requested+' 米，当前拉柄 '+physical+' 米':committed+' 米');
    const range=manualGrid();el('hand').min=String(range.min);el('hand').max=String(range.max);el('hand').value=String(target);
    el('hand').disabled=dirty||state.mode==='end';
    el('record').disabled=dirty||!measurement||!presentedWindow||!!recordedWindow;
    text('record',recordedWindow?(recordedWindow.cleared?'本趟记录已清除':'已记录'):'记录匀速读数');el('auto').disabled=dirty||state.mode==='end';
    syncAuto();
    syncView();
  }
  function syncView(){
    const actualView=scene?view:'side', focus=document.activeElement;
    if(!scene&&['orbit','fit','view-reset'].some(k=>el(k)===focus))el('side').focus?.({preventScroll:true});
    for(const k of ['orbit','side'])el(k).setAttribute('aria-pressed',String(actualView===k));el('orbit').disabled=!scene;el('view-reset').disabled=!scene;
    el('fit').disabled=!scene;el('fit').setAttribute('aria-pressed',String(whole));text('fit',whole?'近看表盘':'看全轨');
    const actual=O.angles(camera);
    text('angle',scene?(view==='orbit'?Math.round(actual.azimuth)%360+'° · 俯仰 '+Math.round(actual.elevation)+'°':'固定正侧'):'2D 正侧');
    viewport.setAttribute('aria-label',scene?(view==='orbit'?'实验台，拖橙色拉柄或用下方滑尺。方向键环视。':'正侧实验台，拖橙色拉柄或用下方滑尺。'):'正侧示意，可拖拉柄或用下方滑尺。');
    viewport.dataset.view=actualView;viewport.dataset.renderMode=scene?'3d':'2d';canvas.hidden=!scene;diagram.toggleAttribute('hidden',!!scene);
  }
  const xPx=x=>62+x*185;
  function fallback(){
    const x=xPx(state.x), end=xPx(state.hand), loop=x+23,start=end-27;
    const ground=state.surface==='sand'?'#d9af87':state.surface==='felt'?'#8bbba2':'#e7c397';
    const line='M'+Array.from({length:33},(_,i)=>[loop+i/32*(start-loop),i===0||i===32?170:170+(i%2===0?-6:6)].join(' ')).join('L');
    const marks=Array.from({length:13},(_,i)=>{const at=xPx(i*.2);return '<path d="M'+at+' 235v9"/><text x="'+at+'" y="262" stroke="none">'+(i*.2).toFixed(1)+'</text>';}).join('');
    // The timber stops at the same measured index as the two offset
    // 3D pads. In this side elevation their contact faces project as one.
    const stopX=xPx(C.TRACK_END)+23,atStop=state.mode==='end',
      bumper='<g data-track-stop="true"><rect x="'+(stopX+2)+'" y="181" width="10" height="13" rx="2" fill="#bd713a" stroke="#80543a"/>'+
        '<rect data-stop-face="true" x="'+stopX+'" y="184" width="3" height="9" fill="#764f3b"/>'+
        '<path d="M'+(stopX+4)+' 194h11" stroke="#62747c" stroke-width="2"/></g>';
    // All horizontal forces share one scale, including the arrowhead.
    // The front face clears both 10 N tips even at the start of the track.
    function forceArrow(kind,value,y,colour){
      if(Math.abs(value)<=1e-6)return '';
      const anchor=atStop?stopX:x+23,sgn=Math.sign(value),len=Math.abs(value)*11.8,
        tip=anchor+sgn*len,head=Math.min(atStop?6:10,len*.45),tail=tip-sgn*head,
        half=Math.min(atStop?3:5.5,head*.56),stroke=Math.min(atStop?2.7:5,len*.25);
      return '<g '+(atStop?'data-terminal-force':'data-block-force')+'="'+kind+'" data-signed-n="'+value+'" data-length="'+len+'">'+
        '<path d="M'+anchor+' '+y+'H'+tail+'" stroke="'+colour+'" stroke-width="'+stroke+'"/>'+
        '<path d="M'+tip+' '+y+'L'+tail+' '+(y-half)+'V'+(y+half)+'Z" fill="'+colour+'"/></g>';
    }
    const terminal=atStop&&state.pull>1e-6,
      textPx=Math.min((diagram.clientWidth||365)/730,(diagram.clientHeight||205)/335),
      terminalFont=clamp(12/textPx,14,32).toFixed(1),
      // The 46-unit block may carry a tall ballast; keep the readout
      // entirely to the left of that real projected footprint.
      reactionLabelX=stopX-46-8,
      wave=!vectors?'':atStop?(terminal?
        forceArrow('pull-on-block',state.pull,91,'#ad481e')+
        forceArrow('stop-on-block',state.stopReaction,110,'#613981')+
        '<text x="'+(stopX+6)+'" y="77" fill="#923e1e" font-size="'+terminalFont+'">拉力</text>'+
        '<text data-stop-magnitude="true" x="'+reactionLabelX+'" y="132" fill="#593474" text-anchor="end" font-size="'+terminalFont+'">挡板对木块 '+
          force(Math.abs(state.stopReaction))+'</text>':
        '<text x="'+(stopX-15)+'" y="116" fill="#555d6f" text-anchor="end" font-size="'+terminalFont+'">台端挡住</text>'):
        forceArrow('pull-on-block',state.pull,90,'#d85215')+
        forceArrow('friction-on-block',state.friction,105,'#165bcc');
    const spoken=value=>force(value).slice(0,-2).replace(/^＜/,'小于 ')+' 牛',
      dialForce=force(state.pull).slice(0,-2),
      contact=atStop?(terminal&&vectors?'挡板对木块的力朝起点，'+spoken(Math.abs(state.stopReaction))+'。不测摩擦。':'木块在台端接触挡板，不测摩擦。'):'';
    diagram.setAttribute('aria-label','实验台。测力计 '+spoken(state.pull)+'，木块速度 '+speedText(state.v)+' 米每秒。'+contact);
    diagram.innerHTML='<defs><pattern id="friction-grain" width="11" height="7" patternUnits="userSpaceOnUse"><path d="M1 1h3M6 5h2" stroke="#876b50" stroke-opacity=".22"/></pattern></defs><rect width="730" height="335" fill="#eaf4f6"/><rect x="44" y="194" width="654" height="39" rx="8" fill="'+ground+'"/><rect x="45" y="195" width="652" height="36" rx="7" fill="url(#friction-grain)"/><g fill="#446670" stroke="#507885" text-anchor="middle" font-size="11">'+marks+'</g><text x="524" y="262" font-size="11" fill="#446670">m</text>'+bumper+'<rect data-fallback-block="true" x="'+(x-23)+'" y="153" width="46" height="40" rx="5" fill="#be793e" stroke="#855733"/><rect x="'+(x-18)+'" y="'+(153-Math.min(30,state.mass*31))+'" width="36" height="'+Math.min(30,state.mass*31)+'" rx="4" fill="#5c8090"/><path d="'+line+'" fill="none" stroke="#2d7483" stroke-width="2.5"/><g data-grip="true" style="cursor:ew-resize"><rect x="'+(end-28)+'" y="150" width="28" height="40" rx="7" fill="#2d8586"/><rect x="'+(end-46)+'" y="120" width="49" height="18" rx="4" fill="#ebf9f5"/><text x="'+(end-22)+'" y="132" fill="#225c62" text-anchor="middle" font-size="11" font-weight="700">'+dialForce+'N</text><rect x="'+(end-6)+'" y="153" width="14" height="32" rx="6" fill="#ea992b"/></g>'+wave;
  }
  function revokePresented(){
    presentedWindow=null;lastPlot=-1;el('record').disabled=true;
  }
  function retireWindow(){measurement=null;revokePresented();}
  function plotShows(m){
    if(!m)return false;
    const marks=plot.querySelectorAll('[data-window="sample"]');
    // The original chart draws the same accepted interval in both axes.
    // A valid core window that the chart refused is not a visible receipt.
    return marks.length===2&&Array.from(marks).every(mark=>{
      const a=mark.getAttribute('data-start'),b=mark.getAttribute('data-end');
      return a!==null&&b!==null&&Math.abs(Number(a)-m.startTime)<2e-8&&Math.abs(Number(b)-m.endTime)<2e-8;
    });
  }
  function drawPlot(){
    if(!Plot||!canPresent()){revokePresented();return;}
    const changed=!recordedWindow&&Boolean(!dirty&&measurement)!==Boolean(presentedWindow);
    if(!changed&&(lastPlot===state.t||(sim&&state.mode!=='end'&&lastPlot>=0&&state.t-lastPlot<.095)))return;
    lastPlot=state.t;Plot.render(plot,chartSamples,vectors,dirty?null:recordedWindow??measurement,{current:state,params:settings,staticLimit:state.staticLimit,kineticTarget:state.kineticTarget,hideReference:!vectors});
    presentedWindow=!dirty&&!recordedWindow&&measurement&&plotShows(measurement)?measurement:null;
  }
  function render(){
    if(!sim&&chartSamples.at(-1)!==state){
      // A stopped clock cannot reach the next throttle interval. Pin its
      // real, already integrated endpoint once; no synthetic line or sample.
      chartSamples.push(state);
      lastPlot=-1; // This real sample changes the plot even at the same simulation time.
      while(chartSamples.length>240)chartSamples.shift();
      nextSample=state.t+.045;
      if(measurement&&!recordedWindow){
        const m=C.measureWindow(chartSamples);
        measurement=m?{...m,endTime:m.endTime??state.t}:null;
      }
    }
    syncView();
    if(!canPresent()){revokePresented();return;}
    if(scene){
      const current=scene;
      try{current.render({state,camera:{...camera,fitTrack:whole},view,vectors});}
      catch(_){
        if(current===scene){pauseExperiment();try{current.destroy();}catch(__){}scene=null;}
        syncView();if(!canPresent()){revokePresented();return;}if(!scene)fallback();
      }
    }else fallback();
    presentedState=state;
    drawPlot();
    sync();
  }
  function sample(){
    const had=!!measurement;
    if(state.t+1e-8>=nextSample||state.mode==='end'){
      chartSamples.push(state);nextSample=state.t+.045;
      while(chartSamples.length>240)chartSamples.shift();
      const m=C.measureWindow(chartSamples);measurement=m?{...m,endTime:m.endTime??state.t}:null;
    }
    if(state.mode!=='sliding'||state.v<=.08||Math.abs(state.acceleration)>.03||state.pull<.005)measurement=null;
    if(had!==!!measurement)lastPlot=-1;
    if(!measurement&&presentedWindow)revokePresented();
  }
  function canPresent(){
    const hasArea=node=>{
      const r=node.getBoundingClientRect();
      return !node.hidden&&!node.hasAttribute?.('hidden')&&r.width>1&&r.height>1;
    };
    return !document.hidden&&hasArea(viewport)&&hasArea(scene?canvas:diagram);
  }
  function tick(ts){
    frame=0;
    // The clock belongs to a visible observation bench. Stop on its last
    // integrated sample before any numerical step while the active surface
    // has no area; a reappearing bench never advances hidden elapsed time.
    if(!canPresent()){
      revokePresented();
      if(sim||auto||drag||orbitPointers.size)pauseExperiment(false);
      return;
    }
    if(sim){
      if(lastTs===null)lastTs=ts;
      let remaining=clamp((ts-lastTs)/1000,0,.18),steps=0;lastTs=ts;
      while(remaining>1e-6&&steps++<24){
        const dt=Math.min(remaining,1/120);
        if(auto)target=clamp(C.constantSpeedHand(state,settings.speed,dt),state.handMin,state.handMax);
        state=C.step(state,{hand:target},dt);remaining-=dt;sample();
        if(auto&&state.staticBlocked&&state.mode==='rest'&&state.pull>=9.999){auto=false;sim=false;retireWindow();break;}
        if(state.mode==='end'){auto=false;sim=false;retireWindow();break;}
      }
      // The first frame after idle anchors the clock only. Reconcile the
      // physical retraction limit after applying a real step, not before.
      if(steps>0&&!auto&&state.mode==='rest'){
        // A genuinely locked block cannot move past a full-scale pull.
        // Clear the unattainable command only after the real solver step,
        // like the lower retraction limit, so the slider can settle too.
        if(target<state.hand||
          (target>state.hand&&state.staticBlocked&&state.pull===C.MAX_PULL))target=state.hand;
      }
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
    releaseGestures();
    auto=false;sim=false;
    lastTs=null;idleSince=null;nextSample=0;lastPlot=-1;
    state=C.initial(settings);target=state.handCommand??state.hand;chartSamples=[state];retireWindow();recordedWindow=null;text('live','');lastPaint=-Infinity;queue();
  }
  function manualGrid(){
    const min=state.handMin, limit=state.handMax, declared=el('hand').step;
    const step=declared==='any'?0:Number(declared||1);
    if(!Number.isFinite(step)||step<=0)return {min,max:limit,step:0,count:0};
    // Binary64 can spell the valid 3.20-m endpoint as 3.1999999999999997.
    // Snap the HTML max to the last *representable* menu stop, not below
    // a stop lost only to roundoff or above the physical rail by a real step.
    const count=Math.max(0,Math.floor((limit-min)/step+1e-9));
    return {min,max:Number((min+count*step).toFixed(12)),step,count};
  }
  function manualGoal(n){
    const {min,max,step,count}=manualGrid();
    if(!step)return clamp(n,min,max);
    const index=clamp(Math.round((n-min)/step+1e-9),0,count);
    return Number((min+index*step).toFixed(12));
  }
  function manual(n){
    if(dirty||document.hidden||!Number.isFinite(n)||state.mode==='end')return;
    if(!canPresent()){sync();return;}
    auto=false;syncAuto();retireWindow();target=manualGoal(n);begin();
  }
  function viewTo(v){beforeViewChange();if(scene||v==='side')view=v;queue();}
  function point(e){return {x:e.clientX,y:e.clientY};}
  function ownsPointer(id){
    try{return viewport.hasPointerCapture?.(id)===true;}catch(_){return false;}
  }
  // A captured handle is owned by one primary input. Bad packets must
  // stop at the last integrated legal sample, not start another pull.
  function pullSample(d,s,ending=false){
    return Number.isFinite(d.id)&&s?.pointerId===d.id&&s.pointerType===d.source&&
      ['mouse','pen','touch'].includes(d.source)&&s.isPrimary===true&&
      [s.clientX,s.clientY].every(Number.isFinite)&&!s.ctrlKey&&!s.metaKey&&!s.altKey&&
      (ending?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1));
  }
  function pullPacket(d,e,ending=false){
    if(!pullSample(d,e,ending))return false;
    try{
      const samples=e.getCoalescedEvents?.()??[];
      return Array.isArray(samples)&&samples.every(s=>pullSample(d,s,ending&&s?.button===0&&s.buttons===0&&
        s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY));
    }catch(_){return false;}
  }
  // A short tap on the actual ballast reveals the existing mass editor;
  // it never applies a draft, starts the clock or grants a reading.
  const massArea=()=>{const r=viewport.getBoundingClientRect(),c=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height,c.left,c.top,c.width,c.height];};
  function validMassTap(d,e,ending=false){
    if(!d||d.owner!==scene||d.state!==state||d.eye!==camera||d.view!==view||
      state!==presentedState||sim||auto||drag||!canPresent()||orbitPointers.size!==1||
      document.hasFocus?.()===false||!ownsPointer(d.id)||!massArea().every((x,i)=>x===d.area[i])||
      !Number.isFinite(e.timeStamp)||e.timeStamp<d.time||e.timeStamp-d.time>600)return false;
    try{
      const samples=e.getCoalescedEvents?.()??[];
      return Array.isArray(samples)&&[...samples,e].every(s=>pullSample(d,s,ending&&s.button===0&&s.buttons===0&&
        s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY)&&
        Number.isFinite(s.timeStamp)&&s.timeStamp>=d.time&&s.timeStamp<=e.timeStamp&&
        Math.hypot(s.clientX-d.p.x,s.clientY-d.p.y)<=4);
    }catch(_){return false;}
  }
  function revealMass(source){
    const details=el('advanced'),field=param('mass');
    details.open=true;
    // Do not force the phone's keyboard over the apparatus merely to
    // expose the existing numeric field. The explicit input still works.
    if(source!=='touch')field.focus({preventScroll:true});
    field.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
  function pointerStart(e){
    if(e.button!==0||!canPresent()||drag||orbitPointers.size>=2||!Number.isFinite(e.pointerId)||orbitPointers.has(e.pointerId)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
    const p=point(e), hit=scene?(!orbitPointers.size&&scene.pick?.(p.x,p.y)):e.target.closest?.('[data-grip]');
    const pull=hit&&!dirty&&state.mode!=='end';
    if(pull&&!pullPacket({id:e.pointerId,source:e.pointerType},e))return;
    if(!pull&&(!scene||view!=='orbit'))return;
    // Do not claim a physical or camera gesture before the UA grants capture.
    // Failed capture must leave the current hand, assisted mode and orbit alone.
    try{viewport.setPointerCapture(e.pointerId);}catch(_){return;}
    if(!ownsPointer(e.pointerId))return;
    try{viewport.focus({preventScroll:true});}catch(_){}
    if(pull){
      drag={id:e.pointerId,source:e.pointerType,p,target:state.hand,moved:false};auto=false;syncAuto();retireWindow();scene?.beginDrag?.();
    }else {
      // A second contact uses the original orbit/pinch path, never a tap.
      massTap=null;
      if(!orbitPointers.size&&!sim&&!auto&&state===presentedState&&view==='orbit'&&
        Number.isFinite(e.timeStamp)&&document.hasFocus?.()!==false&&pullPacket({id:e.pointerId,source:e.pointerType},e)&&
        scene?.pickBallast?.(p.x,p.y,state,{...camera,fitTrack:whole},view))
        massTap={id:e.pointerId,source:e.pointerType,p,time:e.timeStamp,owner:scene,state,eye:camera,view,area:massArea()};
      orbitPointers.set(e.pointerId,p);
    }
    viewport.classList.add('active');e.preventDefault();
  }
  function dragTo(p){
    if(!drag||dirty||document.hidden)return;
    const o=drag.p,denom=diagram.getScreenCTM?.()?.a;
    const meters=scene?scene.railDelta?.(o.x,o.y,p.x,p.y):denom>0?(p.x-o.x)/(185*denom):null;
    if(!Number.isFinite(meters)||(!drag.moved&&Math.abs(meters)<1e-10))return;
    drag.moved=true;
    const next=manualGoal(drag.target+meters);
    if(Math.abs(next-target)>1e-10)manual(next);
  }
  function pointerMove(e){
    if(drag?.id===e.pointerId&&!pullPacket(drag,e)){pauseExperiment();return;}
    const p=point(e);
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
    if(drag?.id!==e.pointerId&&!orbitPointers.has(e.pointerId))return;
    // A late move may arrive before lostpointercapture is dispatched.
    // Freeze at the last integrated position, never consume it as a pull.
    if(!ownsPointer(e.pointerId)){pauseExperiment();return;}
    if(drag?.id===e.pointerId){dragTo(p);e.preventDefault();return;}
    if(massTap?.id===e.pointerId){
      if(validMassTap(massTap,e)){e.preventDefault();return;}
      // When it becomes a real turn, keep the original down coordinate
      // so the entire motion is still applied to the existing orbit.
      massTap=null;
    }
    const prior=orbitPointers.get(e.pointerId), second=[...orbitPointers].find(([id])=>id!==e.pointerId)?.[1];
    const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    if(second){if(!whole&&d(prior,second)>2)camera=Z.magnify(camera,d(p,second)/d(prior,second));}
    else camera=O.turn(camera,(p.x-prior.x)*.5,(prior.y-p.y)*.36);
    orbitPointers.set(e.pointerId,p);queue();e.preventDefault();
  }
  function releaseGestures(id){
    if(massTap&&(id===undefined||massTap.id===id))massTap=null;
    const release=[];
    if(drag&&(id===undefined||drag.id===id)){release.push(drag.id);drag=null;scene?.endDrag?.();}
    for(const pid of orbitPointers.keys())if(id===undefined||id===pid){orbitPointers.delete(pid);release.push(pid);}
    if(!drag&&!orbitPointers.size)viewport.classList.remove('active');
    for(const pid of release)try{if(viewport.hasPointerCapture?.(pid))viewport.releasePointerCapture(pid);}catch(_){}
  }
  function pauseExperiment(paint=true){
    releaseGestures();
    // Park on the last integrated sample rather than following an unconsumed
    // pointer target, a tab's elapsed wall time or the next assisted step.
    auto=false;sim=false;lastTs=null;idleSince=null;
    target=state.handCommand??state.hand;
    revokePresented();syncAuto();if(paint)queue();
  }
  function beforeViewChange(){if(drag)pauseExperiment();else releaseGestures();}
  function finishPointer(e){
    const id=e.pointerId;
    if(drag?.id!==id&&!orbitPointers.has(id))return;
    if(e.type==='pointerup'&&ownsPointer(id)){
      // Normal release matches a range input: accept its last physical
      // coordinate and allow the ongoing solver to settle after release.
      if(drag?.id===id){
        if(!pullPacket(drag,e,true)){pauseExperiment();return;}
        const p=point(e);if(Number.isFinite(p.x)&&Number.isFinite(p.y))dragTo(p);
      }
      const reveal=massTap?.id===id&&validMassTap(massTap,e,true)&&scene?.pickBallast?.(e.clientX,e.clientY,state,{...camera,fitTrack:whole},view);
      releaseGestures(id);queue();
      if(reveal)revealMass(e.pointerType);
    }else pauseExperiment();
  }
  function showRows(){
    const tbody=el('records');tbody.replaceChildren();
    for(const row of rows){
      const tr=document.createElement('tr');
      const p=row.params??settings;
      const values=[p.muS+'／'+p.muK,p.mass+' kg · '+p.g+' m/s²',p.K+' N/m · '+p.speed+' m/s',force(row.normal),force(row.meanPull),fmt(row.meanSpeed)+' m/s',fmt(row.startTime??(row.endTime-row.duration))+'–'+fmt(row.endTime)+' s'];
      for(const cell of values){const td=document.createElement('td');td.textContent=cell;tr.append(td);}
      tbody.append(tr);
    }
    el('journal').hidden=!rows.length;
    let msg='下一次只换一个参数，看看哪部分读数变了。';
    if(rows.length>1){
      const [a,b]=rows.slice(-2),changed=fields.filter(k=>a.params[k]!==b.params[k]);
      msg=changed.length===0?'相同条件再测。':changed.length===1?'只改'+fieldsName[changed[0]]+'。':'改了 '+changed.length+' 项，不能把差异归到一个参数。';
      if(changed.length<=1)msg+='两次匀速读数：'+force(a.meanPull)+' → '+force(b.meanPull)+'。';
    }
    text('comparison',msg);
  }
  function record(){
    if(dirty||!measurement||!presentedWindow||recordedWindow||el('record').disabled)return;
    if(!canPresent()||!plotShows(presentedWindow)){revokePresented();queue();return;}
    const wasRecording=document.activeElement===el('record');
    // Store the accepted shaded interval, not a later unpainted sample.
    recordedWindow={...presentedWindow,params:{...settings},recorded:true};lastPlot=-1;pauseExperiment();
    rows.push(recordedWindow);if(rows.length>8)rows.shift();showRows();text('live','已暂停并记录这段匀速读数。回起点可开始新测量。');render();if(wasRecording)el('reset').focus({preventScroll:true});queue();
  }
  function formMessage(m,error=false){const e=el('param-message');e.hidden=!m;e.dataset.tone=error?'error':'ready';text('param-message',m);}
  function apply(values,restore=false){
    pauseExperiment();
    const r=C.validate(values);
    for(const k of fields)param(k).removeAttribute('aria-invalid');
    if(!r.ok){
      if(fields.includes(r.field)){
        const field=param(r.field),details=field.closest?.('details');
        field.setAttribute('aria-invalid','true');if(details&&!details.open)details.open=true;field.focus();
      }
      dirty=true;retireWindow();formMessage((r.message??'检查实验参数。')+' 未应用，保留上次结果。',true);sync();queue();return;
    }
    settings=r.params;dirty=false;
    if(restore)for(const k of fields)param(k).value=String(settings[k]);
    committedDraft=draftText();
    formMessage(restore?'已恢复默认参数。':'参数已应用，从起点重新实验。');
    reinitialize();
  }
  el('parameters').addEventListener('submit',e=>{e.preventDefault();apply(Object.fromEntries(fields.map(k=>[k,param(k).value.trim()])));});
  el('defaults').addEventListener('click',()=>apply(C.defaults,true));
  for(const k of fields)param(k).addEventListener('input',e=>{
    e.target.removeAttribute('aria-invalid');
    // Only an exact restoration of all six accepted field strings ends an
    // existing draft. Numeric rounding must not identify different trials.
    const restored=dirty&&fields.every(name=>param(name).value===committedDraft[name]);
    dirty=!restored;retireWindow();pauseExperiment();
    if(restored)for(const name of fields)param(name).removeAttribute('aria-invalid');
    formMessage(restored?'已撤回改动，原实验仍暂停。':'改动未应用。');sync();queue();
  });
  el('hand').addEventListener('input',e=>manual(e.target.valueAsNumber));
  el('auto').addEventListener('click',()=>{if(dirty||!canPresent()||state.mode==='end')return;releaseGestures();auto=!auto;syncAuto();retireWindow();begin();});
  el('reset').addEventListener('click',reinitialize);
  el('vectors').addEventListener('change',e=>{vectors=e.target.checked;lastPlot=-1;queue();});
  // The folded evidence pane can have zero width. Refit its existing graph
  // on reveal even when the physics clock is already stopped.
  el('evidence').addEventListener('toggle',e=>{if(e.target===e.currentTarget&&e.target.open){lastPlot=-1;queue();}});
  el('record').addEventListener('click',record);
  el('clear').addEventListener('click',()=>{
    rows=[];
    // Keep the observed window and its one-record-per-run lock; the
    // deleted comparison row must not still be described as stored.
    if(recordedWindow)recordedWindow={...recordedWindow,recorded:false,cleared:true};
    showRows();text('live',recordedWindow?'本趟记录已清除。回起点可开始新测量。':'已清空匀速读数对照。');
    lastPlot=-1;if(canPresent())render();else{revokePresented();sync();}(el('auto').disabled?el('side'):el('auto')).focus();
  });
  el('side').addEventListener('click',()=>viewTo('side'));el('orbit').addEventListener('click',()=>viewTo('orbit'));
  el('fit').addEventListener('click',()=>{beforeViewChange();whole=!whole;camera={...camera,zoom:1};sync();queue();});
  el('view-reset').addEventListener('click',()=>{whole=false;camera={...START};viewTo('orbit');});
  el('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('live','此浏览器不支持页面内全屏。');}});
  el('exit-fullscreen').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{el('exit-fullscreen').hidden=!document.fullscreenElement;queue();if(!document.fullscreenElement)el('fullscreen').focus({preventScroll:true});});
  viewport.addEventListener('pointerdown',pointerStart);viewport.addEventListener('pointermove',pointerMove);
  for(const k of ['pointerup','lostpointercapture','pointercancel'])viewport.addEventListener(k,finishPointer);
  viewport.addEventListener('blur',()=>{if(drag||orbitPointers.size)pauseExperiment();});
  window.addEventListener('blur',pauseExperiment);
  window.addEventListener('pagehide',pauseExperiment);
  window.addEventListener('pageshow',queue);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseExperiment();else queue();});
  viewport.addEventListener('keydown',e=>{
    if(!scene||view!=='orbit'||drag||e.metaKey||e.ctrlKey||e.altKey)return;
    const d={ArrowRight:[15,0],ArrowLeft:[-15,0],ArrowUp:[0,9],ArrowDown:[0,-9]}[e.key];
    if(!d)return;camera=O.turn(camera,...d);queue();e.preventDefault();
  });
  viewport.addEventListener('wheel',e=>{
    if(view!=='orbit'||!scene||whole||drag||document.activeElement!==viewport||e.ctrlKey)return;
    e.preventDefault();camera=Z.magnify(camera,Math.exp(-clamp(e.deltaY,-210,210)*.002));queue();
  },{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;pauseExperiment();
    if(scene)parkedScene=scene;
    scene=null;syncView();queue();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const ticket=contextEpoch;
    if(!parkedScene)return;
    requestAnimationFrame(()=>{
      if(ticket!==contextEpoch||!parkedScene)return;
      if(drag)pauseExperiment();else releaseGestures();
      scene=parkedScene;parkedScene=null;
      // Keep the same renderer and show the latest committed model, including
      // any legitimate input during 2D. Never resume an interrupted pull.
      render();
    });
  });
  const observer=new ResizeObserver(()=>{if(!canPresent())revokePresented();lastPlot=-1;queue();});
  // A child drawing surface can collapse or return without changing the
  // outer viewport's own CSS box (e.g. in a projected split pane).
  for(const node of [viewport,canvas,diagram])observer.observe(node);
  sync();queue();
})();
