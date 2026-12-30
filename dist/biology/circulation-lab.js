/* Page wiring only. Scientific facts come from CirculationCore; the viewport,
   playback, and student sketch must never mutate the anatomical model. */
(() => {
  'use strict';
  const {CirculationCore: C,CirculationSession: S,CirculationEvidence: E,CirculationCoach: Coach,CirculationStage: G,BuoyancyOrbit: O}=globalThis;
  const get=id=>document.getElementById(id), els=['heart','viewbox','no3d','orientation','cameras','section','angles','occlusion-note','start','stepcount','from','to','current-note','step-announcement','back','next','play','reset','speed','zoom','zoom-label','filter','valves','circuit-diagram','circulation-proof','draft-path','draft-node','draft-add','draft-back','draft-check','draft-reset','student-feedback'].reduce((o,id)=>(o[id]=get(id),o),{});
  if(!C||!S||!E || Object.values(els).some(node=>!node)) {
    if(els.no3d){els.no3d.hidden=false;els.no3d.textContent='教具没有完整加载，请刷新后重试。';}
    return;
  }
  const phase=x=>((x+180)%360+360)%360-180;
  const views={front:{azimuth:0,elevation:0},rear:{azimuth:180,elevation:0},top:{azimuth:0,elevation:90},bottom:{azimuth:0,elevation:-90}};
  const labels={front:'正面 · 画面左是人体右',rear:'背面 · 画面左是人体左',top:'从头侧看',bottom:'从下方看',orbit:'自由视角 · 人体左右不随相机互换',aortic:'沿主动脉根看'};
  const fourChambers=get('four-chambers'),aorticCusps=get('aortic-cusps');
  const labelById=new Map(C.nodes.map(n=>[n.id,n.id==='venaCavae'?'腔静脉':n.id==='pulmonaryArteries'?'肺动脉':n.id==='pulmonaryVeins'?'肺静脉':n.label]));
  const red=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
  const quiet=()=>!!red?.matches;
  let state=S.initial({visible:!document.hidden}), camera={...views.front}, cameraName='front', mode='section', previousCut='section', pointer=null, raf=null, stage=null, retained=null;
  const cameraButtons=Array.from(els.cameras.querySelectorAll('[data-camera]'));
  let coach=Coach?.create();
  // The teaching trace may start at another node without discarding the
  // student's own draft or the genuine coaching state for this start.
  const draftsByStart=new Map();
  const on=(node,event,fn)=>node.addEventListener(event,fn);
  const txt=(node,value)=>{const s=String(value);if(node.textContent!==s)node.textContent=s;};
  const normalOcclusionNote=els['occlusion-note'].textContent;
  const sampleWindowNote=(outside=false)=>txt(els['occlusion-note'],outside?'血样在当前视野外；将观察倍率调低（如1×）查看。':normalOcclusionNote);
  const options=sel=>{
    for(const id of C.route) {
      const option=document.createElement('option');option.value=id;txt(option,labelById.get(id));sel.append(option);
    }
  };
  const writeFeedback=(content='',invalid=false)=>{
    txt(els['student-feedback'],content);els['student-feedback'].dataset.invalid=String(invalid);
  };
  options(els.start);options(els['draft-node']);

  const isAortic=()=>state.q.activeInView&&state.q.edge.id==='leftVentricle:aorta'&&state.q.visibleValveIds.includes('aortic');
  let observing=null,closed=false;
  function leaveAortic(){
    if(!observing)return;
    ({mode,cameraName,camera}=observing);observing=null;closed=false;
  }
  function cuspUI(){
    if(!aorticCusps)return;
    const show=mode==='aortic-window'||mode==='section'&&isAortic();
    if(!show&&document.activeElement===aorticCusps)els.section.focus();
    aorticCusps.hidden=!show;
    txt(aorticCusps,mode==='aortic-window'?closed?'主动脉瓣·闭':'主动脉瓣·开':'主动脉瓣');
    aorticCusps.setAttribute('aria-pressed',String(mode==='aortic-window'));
    aorticCusps.setAttribute('aria-label',mode==='aortic-window'?
      closed?'主动脉瓣当前关闭，按下观察打开':'主动脉瓣当前打开，按下观察关闭':'观察主动脉瓣的打开和关闭');
  }
  let aorticFocus=false,bodyFocus=false,pulmonaryFocus=false;
  const chooseFraming=()=>{
    aorticFocus=state.q.activeInView&&(state.q.edge.from==='aorta'||state.q.edge.to==='aorta');
    bodyFocus=state.q.activeInView&&state.q.edge.id==='bodyCapillaries:venaCavae';
    pulmonaryFocus=state.q.activeInView&&state.q.edge.id==='lungCapillaries:pulmonaryVeins';
  };

  // Read the media preference once per change, so a repaint cannot observe a
  // half-updated preference between the previous framebuffer and the event.
  let reducedVisual=quiet(), motionFence=null, lastVisibleScene=null, lastSceneProgress=null;
  const logicalSceneProgress=()=>Math.max(0,Math.min(1,state.play.progress||0));
  function sceneProgress(){
    if(!state.q.activeInView)return 0;
    const time=logicalSceneProgress(), fence=motionFence?.edge===state.q.edge.id?motionFence:null;
    if(reducedVisual)return fence?.fraction??0;
    if(!fence)return time;
    // On returning to continuous motion keep the last visible fraction. The
    // rest of this edge monotonically catches up at its real step boundary.
    const span=1-fence.clock;
    if(span<=Number.EPSILON)return fence.fraction;
    const remaining=Math.max(0,Math.min(1,(time-fence.clock)/span));
    return fence.fraction+(1-fence.fraction)*remaining;
  }
  function motionChanged(){
    const next=quiet();if(next===reducedVisual)return;
    const edge=state.q.edge.id;
    motionFence={edge,fraction:lastVisibleScene?.edge===edge?lastVisibleScene.fraction:sceneProgress(),clock:logicalSceneProgress()};
    reducedVisual=next;paintScene();
  }
  function paintScene(){
    if(!stage){sampleWindowNote();return;}
    const progress=sceneProgress(),checkWindow=mode==='section'&&!state.play.running&&!document.hidden&&state.q.activeInView&&
      state.q.edge.id==='aorta:bodyCapillaries'&&state.q.params.zoom>=1.5;
    try {
      if(stage.render({checkSampleWindow:checkWindow,solution:state.q,view:cameraName,camera,mode,progress,aorticFocus,bodyFocus:bodyFocus&&!state.play.running,pulmonaryFocus:pulmonaryFocus&&!state.play.running,proximalFocus:!state.play.running&&(cameraName==='front'||cameraName==='rear'),aorticClosed:closed})===false)fallback();
      else {
        lastSceneProgress=progress;
        sampleWindowNote(checkWindow&&stage.trackedSampleOutside?.(state.q.edge.id)===true);
        if(mode!=='chambers'&&mode!=='aortic-window'&&state.q.activeInView&&!document.hidden&&els.heart.clientWidth>=32&&els.heart.clientHeight>=32)
          lastVisibleScene={edge:state.q.edge.id,fraction:progress};
      }
    }catch(_){fallback();}
  }
  function cameraUI(){
    for(const b of cameraButtons)b.setAttribute('aria-pressed',String(b.dataset.camera===cameraName));
    els.section.setAttribute('aria-pressed',String(mode==='section'));
    fourChambers?.setAttribute('aria-pressed',String(mode==='chambers'));
    txt(els.section,mode==='exterior'?'外观':'剖面');txt(els.orientation,labels[cameraName]);
    txt(els.angles,'横向 '+Math.round(camera.azimuth%360)+'° · 纵向 '+Math.round(phase(camera.elevation))+'°');
    cuspUI();paintScene();
  }
  function fixedView(which){
    releaseGesture();
    camera=which==='aortic'?stage.aorticView():{...views[which]};cameraName=which;if(!state.play.running)chooseFraming();cameraUI();
  }
  function orbit(yaw,pitch) {if(!stage||!O)return;camera=O.turn(camera,yaw,pitch);cameraName='orbit';if(!state.play.running)chooseFraming();cameraUI();}
  function releaseGesture(){
    const id=pointer?.id;pointer=null;
    if(id!==undefined&&els.heart.hasPointerCapture?.(id))els.heart.releasePointerCapture?.(id);
  }
  function showStage(on){
    if(!on&&(document.activeElement===els.heart||els.cameras.contains(document.activeElement)||els['zoom-label'].contains(document.activeElement)))els.next.focus();
    els.viewbox.classList.toggle('is-unavailable',!on);
    els.heart.hidden=!on;els.heart.tabIndex=on?0:-1;els.heart.setAttribute('aria-hidden',String(!on));
    els.no3d.hidden=on;els.cameras.hidden=!on;els.orientation.hidden=!on;els['zoom-label'].hidden=!on;
    els.angles.hidden=!on;els['occlusion-note'].hidden=!on;
  }
  function fallback(keep=false){
    releaseGesture();const old=stage;stage=null;lastSceneProgress=null;lastVisibleScene=null;sampleWindowNote();
    // The 2D activity remains operable. Restore the corresponding trace layer
    // if a learner acts while WebGL cannot present the exterior.
    leaveAortic();mode='section';previousCut='section';
    if(keep)retained=old;
    else try{old?.destroy();}catch(_){/* Presentation is already in fallback. */}
    showStage(false);
  }
  function initStage(){
    showStage(true);
    try{stage=retained||G?.create(els.heart)||null;}catch(_){/* The 2D route remains available. */}
    retained=null;
    if(stage)cameraUI();else fallback();
  }

  function paintPanel(){
    const q=state.q;
    const stepOffset=(C.route.indexOf(q.current.id)-C.route.indexOf(state.start)+C.route.length)%C.route.length+1;
    txt(els.stepcount,'第 '+stepOffset+' / '+C.route.length+' 步');
    txt(els.from,labelById.get(q.current.id));txt(els.to,labelById.get(q.next.id));
    const valve=q.edge.valve?C.valves.find(v=>v.id===q.edge.valve)?.label:null;
    const prefix=valve?'经过'+valve+'。':'';
    const branch=q.current.id==='pulmonaryArteries'?' 肺动脉分向两肺，图中只追踪一条分支。':
      q.current.id==='venaCavae'?' 示踪走上腔静脉；下腔静脉从下方进入同一右心房。':'';
    txt(els['current-note'],prefix+(q.current.exchange?.label||C.oxygenLabels[q.edge.oxygen]||'')+branch+(q.activeInView?'':' 当前这段在所选视窗外。'));
    els.start.value=state.start;
    els.speed.value=q.params.speed===.5?'.5':String(q.params.speed);
    els.zoom.value=q.params.zoom===.75?'.75':String(q.params.zoom);
    els.filter.value=q.params.view;els.valves.checked=q.params.showValves;
    const paused=!state.play.running;txt(els.play,paused?'自动追踪':'暂停追踪');els.play.setAttribute('aria-pressed',String(!paused));
    txt(els['draft-path'],state.draft.path.map(id=>labelById.get(id)).join(' → '));
    els['draft-back'].disabled=state.draft.path.length<=1;
    E.renderDiagram(els['circuit-diagram'],{solution:q});
    E.render(els['circulation-proof'],{solution:q,checked:true});
  }
  function apply(action,{animate=false,parkedDraft=null}={}){
    const was=state?.q, result=action.type==='startAt'&&parkedDraft?
      S.startWithDraft(state,action.node,parkedDraft):S.reduce(state,action);
    if(result.state)state=result.state;
    // Keep the teacher's chosen framing steady through the automatic circuit.
    if(result.ok&&(['startAt','next','back'].includes(action.type)||
      (action.type==='settings'&&('zoom' in action.patch||'view' in action.patch))))chooseFraming();
    else if(result.ok&&state.q.edge.id!==was?.edge.id){bodyFocus=false;pulmonaryFocus=false;}
    if(result.ok&&(state.q.edge.id!==was?.edge.id||['startAt','next','back','reset'].includes(action.type))){
      motionFence=null;lastVisibleScene=null;
    }
    const stepChanged=state.q.current!==was?.current;
    if(!animate||stepChanged||state.q.params.view!==was?.params.view)paintPanel();
    if(mode==='aortic-window'&&!isAortic()){leaveAortic();cameraUI();}
    else if(!animate||stepChanged)cuspUI();
    // Auto stays quiet, but must not leave a spoken direction from an old edge.
    if(animate&&stepChanged)txt(els['step-announcement'],'');
    else if(!animate&&(stepChanged||action.type==='pause'))
      txt(els['step-announcement'],labelById.get(state.q.current.id)+'流向'+labelById.get(state.q.next.id));
    // Only the visible tracer's phase changes between steps. Avoid re-drawing
    // identical frames when reduced-motion is on, focus hides the tracer, or the clock re-anchors.
    if(!animate||state.q!==was||sceneProgress()!==lastSceneProgress)paintScene();
    runClock();
    return result;
  }
  function runClock(){
    if(!state.play.running||!state.play.visible){if(raf!==null)cancelAnimationFrame(raf);raf=null;return;}
    if(raf!==null)return;
    const epoch=state.play.epoch;
    raf=requestAnimationFrame(at=>{raf=null;apply({type:'tick',at,epoch},{animate:true});});
  }
  function traceAction(action,options){
    if(mode!=='section'){leaveAortic();mode='section';cameraUI();}
    return apply(action,options);
  }

  on(els.start,'change',()=>{
    const node=els.start.value,action={type:'startAt',node};
    if(!C.route.includes(node)){traceAction(action);return;}
    if(node===state.start){traceAction(action,{parkedDraft:state});return;}
    const old={state,coach,feedback:els['student-feedback'].textContent,invalid:els['student-feedback'].dataset.invalid==='true'},
      saved=draftsByStart.get(node);
    if(!traceAction(action,{parkedDraft:saved?.state}).ok)return;
    draftsByStart.set(old.state.start,old);draftsByStart.delete(node);
    coach=saved?saved.coach:Coach?.create();
    writeFeedback(saved?.feedback??'',saved?.invalid??false);
  });
  on(els.back,'click',()=>traceAction({type:'back'}));on(els.next,'click',()=>traceAction({type:'next'}));
  on(els.play,'click',()=>traceAction(state.play.running?{type:'pause'}:{type:'play',at:performance.now()}));
  on(els.reset,'click',()=>{
    if(raf!==null)cancelAnimationFrame(raf);
    raf=null;state=S.initial({visible:!document.hidden});leaveAortic();mode='section';previousCut='section';motionFence=null;lastVisibleScene=null;
    draftsByStart.clear();paintPanel();fixedView('front');coach?.reset();writeFeedback();
    txt(els['step-announcement'],'已重置。腔静脉流向右心房。');
  });
  for(const [id,key] of [['speed','speed'],['zoom','zoom'],['filter','view'],['valves','showValves']]){
    on(els[id],'change',()=>apply({type:'settings',patch:{[key]:id==='valves'?els[id].checked:els[id].value}}));
  }
  on(document,'visibilitychange',()=>{if(document.hidden)releaseGesture();apply({type:'visibility',visible:!document.hidden});});
  red?.addEventListener?.('change',motionChanged);
  for(const b of cameraButtons)on(b,'click',()=>fixedView(b.dataset.camera));
  on(els.section,'click',()=>{
    if(mode==='aortic-window'){leaveAortic();chooseFraming();cameraUI();return;}
    if(mode==='section'){
      mode='exterior';
      if(state.play.running)apply({type:'pause'});
    }else mode='section';
    chooseFraming();cameraUI();
  });
  function toggleCusps(){
    if(!isAortic()||!stage?.aorticView)return;
    releaseGesture();
    if(mode==='aortic-window')closed=!closed;
    else if(mode==='section'){
      observing={mode,camera,cameraName};camera=stage.aorticView();cameraName='aortic';
      mode='aortic-window';closed=false;if(state.play.running)apply({type:'pause'});
    }else return;
    cameraUI();
  }
  if(aorticCusps)on(aorticCusps,'click',toggleCusps);
  if(fourChambers)on(fourChambers,'click',()=>{
    leaveAortic();
    releaseGesture();
    if(mode==='chambers')mode=previousCut;
    else{
      previousCut=mode;mode='chambers';
      // This observation has no moving flow overlay. Keep the exact route and
      // pause at the existing phase, as we do when switching to the exterior.
      if(state.play.running)apply({type:'pause'});
    }
    chooseFraming();cameraUI();
  });
  on(els.heart,'pointerdown',e=>{
    // A physical valve tap belongs to one touch only. A second actual
    // finger ends that pending tap; neither later release can toggle it.
    // Ordinary single-finger orientation drags retain their original path.
    if(pointer?.gate&&pointer.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==pointer.id){
      releaseGesture();return;
    }
    if(!stage||!e.isPrimary||e.button!==0||pointer)return;
    const x=e.clientX,y=e.clientY, gate=!document.hidden&&!state.play.running?stage.pickValve?.(x,y):null;
    const bounds=els.heart.getBoundingClientRect();
    pointer={id:e.pointerId,kind:e.pointerType,x,y,sx:x,sy:y,gate,q:state.q,epoch:state.play.epoch,camera,mode,closed,
      width:bounds.width,height:bounds.height,slop:e.pointerType==='touch'?7:3};
    els.heart.setPointerCapture?.(e.pointerId);
  });
  on(els.heart,'pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    if(pointer.gate){
      if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)<=pointer.slop)return;
      pointer.gate=null; // A drag always goes back to the ordinary orbit operation.
    }
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    pointer.x=e.clientX;pointer.y=e.clientY;
    if(dx||dy)orbit(-.6*dx,.6*dy);
  });
  on(els.heart,'pointerup',e=>{
    const t=pointer;if(!t||t.id!==e.pointerId)return;
    const r=els.heart.getBoundingClientRect(),same=t.gate&&stage&&!document.hidden&&!state.play.running&&
      e.isPrimary&&e.button===0&&els.heart.hasPointerCapture?.(t.id)&&t.q===state.q&&t.epoch===state.play.epoch&&
      t.camera===camera&&t.mode===mode&&t.closed===closed&&t.width===r.width&&t.height===r.height&&
      Math.hypot(e.clientX-t.sx,e.clientY-t.sy)<=t.slop&&stage.pickValve?.(e.clientX,e.clientY)===t.gate;
    releaseGesture();if(!same)return;
    if(t.gate==='aortic-cusp')toggleCusps();else if(state.q.edge.valve!==t.gate)apply({type:'inspectValve',id:t.gate});
  });
  for(const event of ['pointercancel','lostpointercapture']){
    on(els.heart,event,e=>{if(pointer?.id===e.pointerId)releaseGesture();});
  }
  on(els.heart,'blur',releaseGesture);
  on(els.heart,'keydown',e=>{
    if(e.key==='Escape'&&pointer){releaseGesture();e.preventDefault();return;}
    const keys={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(!stage || (!Object.hasOwn(keys,e.key)&&e.key!=='Home'))return;
    e.preventDefault();if(e.key==='Home')fixedView(mode==='aortic-window'?'aortic':'front');else orbit(...keys[e.key]);
  });
  on(els.heart,'webglcontextlost',e=>{
    e.preventDefault();fallback(true);
  });
  on(els.heart,'webglcontextrestored',()=>queueMicrotask(initStage));
  on(els['draft-add'],'click',()=>{
    const part=apply({type:'draftAdd',node:els['draft-node'].value});
    if(!part.ok&&part.code!=='path_length'){
      writeFeedback(part.message||'请选择图上的一个位置。',true);
      return;
    }
    const help=coach?.attempt({path:state.draft.path,blocked:part.code==='path_length'});
    writeFeedback(help?.text||(part.ok?'已填入草稿。':'草稿已到一圈的长度，请先撤回一步。'),help?.invalid??!part.ok);
  });
  on(els['draft-back'],'click',()=>{apply({type:'draftBack'});writeFeedback();});
  on(els['draft-reset'],'click',()=>{apply({type:'draftReset'});coach?.reset();writeFeedback();});
  on(els['draft-check'],'click',()=>{
    const result=apply({type:'draftCheck',closed:true}), check=state.draft.lastCheck;
    const valid=result.ok&&check?.ok&&check.complete;
    const help=coach?.check({path:state.draft.path,closed:true});
    writeFeedback(help?.text||(valid?'你把一小团血带回了起点。现在换一个起点试试。':(check?.message||'还没接成完整一圈。沿同一个方向回到起点。')),help?.invalid??!valid);
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(paintScene).observe(els.viewbox);
  initStage();paintPanel();
})();
