(()=>{
  'use strict';
  const $=id=>document.getElementById('cell-'+id);
  const C=globalThis.CellCore,O=globalThis.BuoyancyOrbit;
  if(!C||!O)return;
  const area=$('viewport'),canvas=$('canvas'),spatial=document.querySelectorAll('button[data-part]');
  const pointer=new Map(), base=()=>({azimuth:326,elevation:28}), pointSlop=4;
  let pointPress=null, pointedPart=null, addedNucleus=false;
  const say=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t;};
  let state=C.initial(), pose=base(), zoom=1, scene=null, mode='orbit', queued=0, chosen=null, check=null, showNotes=false, lastDrawing='';

  // Preserve the requested view, not the temporary WebGL fallback. Editing
  // the sample in 2D must survive the renderer's return, as must the camera.
  let contextLost=false,pointFrame=null,pointEpoch=0,pointPageAway=false,waiting3D=false,retry3D=0;
  function openStage(){
    try{return globalThis.CellStage?.create(canvas)??null;}catch(_){return null;}
  }
  scene=openStage();
  function release(){
    for(const id of pointer.keys())try{
      if(area.hasPointerCapture(id))area.releasePointerCapture(id);
    }catch(_){}
    pointer.clear();pointPress=null;
  }
  function disable(control,disabled,target){
    if(disabled&&document.activeElement===control)target.focus({preventScroll:true});
    control.disabled=disabled;
  }
  const name=id=>C.parts[id]?.name??id;
  const formatList=list=>list.map(name).join('、');
  function cutReadout(fraction){
    const measured=Number.isFinite(fraction);
    const shown=measured?String(Number((100*fraction).toFixed(1)))+'%':'—';
    say('slice-value',shown);
    const message=measured?'模型前后参考厚度的 '+shown:'三维剖深不可用';
    const input=$('slice');
    if(input.getAttribute('aria-valuetext')!==message)input.setAttribute('aria-valuetext',message);
  }
  function feedback(){
    const number=state.placed.length;
    for(const btn of spatial){const id=btn.dataset.part,absent=state.sample==='cheek'&&!C.specimens.cheek.required.includes(id);
      disable(btn,absent,$(state.sample));if(absent)btn.title=id==='vacuole'?'本例没有植物型中央大液泡':'本例没有'+name(id);else btn.removeAttribute?.('title');
      btn.setAttribute('aria-pressed',String(state.placed.includes(id)));}
    for(const sample of ['onion','leaf','cheek'])$(sample).setAttribute('aria-pressed',String(state.sample===sample));
    disable($('clear'),!number,$(state.sample));
    disable($('example'),!!number||!scene,$(state.sample));
    $('slice').value=String(state.slice);
    $('labels').checked=state.labels;$('notes').checked=showNotes;
    const result=$('result');result.hidden=!check;
    if(!check){say('result-title','');say('result-text','');return;}
    result.dataset.result=check.complete?'ready':'needs-review';
    say('result-title',check.complete?'模型成立':'与样本不符');
    const lines=[];
    if(check.missing?.length)lines.push('缺：'+formatList(check.missing)+'。');
    if(state.sample==='leaf'&&check.missing?.includes('chloroplast'))lines.push('典型绿色叶肉的叶绿体参与光合作用。');
    if(check.unexpected?.length){
      if(state.sample==='onion'&&check.unexpected.includes('chloroplast'))lines.push('多放了叶绿体。本例洋葱鳞片叶内表皮不是典型光合组织，不代表所有洋葱组织。');
      else lines.push('这份模型多放了：'+formatList(check.unexpected)+'。');
    }
    if(check.complete)lines.push(state.sample==='cheek'?'可比较的三处：细胞膜、细胞质与细胞核；不代表仅有这三种结构。':state.sample==='onion'?'本例洋葱鳞片叶内表皮不配叶绿体。':'典型绿色叶肉含叶绿体。');

    say('result-text',lines.join(''));
  }
  function pointRect(){
    const r=canvas.getBoundingClientRect?.();
    return r?.width>0&&r.height>0?[r.left,r.top,r.width,r.height]:null;
  }
  const equalPixel=(a,b)=>Math.abs(a-b)<.25;
  const sameSize=(a,b)=>!!a&&!!b&&equalPixel(a[2],b[2])&&equalPixel(a[3],b[3]);
  const sameRect=(a,b)=>sameSize(a,b)&&equalPixel(a[0],b[0])&&equalPixel(a[1],b[1]);
  function diagramContent(note){
    pointFrame=null;say('view-note',note);say('section-status','');cutReadout(null);
    const key=state.sample+'|'+showNotes+'|'+state.placed.join(',')+'|'+area.clientWidth+'|'+area.clientHeight;
    if(lastDrawing!==key){lastDrawing=key;globalThis.CellEvidence?.render($('evidence'),{state,showNotes});}
  }
  function pendingDiagram(){
    // Never leave a prior specimen/piece under the newly applied model
    // assessment. The existing comparison diagram is independent of it.
    waiting3D=true;release();canvas.hidden=true;$('diagram').hidden=false;
    area.dataset.mode='evidence';$('lab').dataset.view='evidence';
    area.setAttribute('aria-label','三维画面待恢复；样本图示与拼装独立');
    $('orbit').setAttribute('aria-pressed','false');$('evidence-view').setAttribute('aria-pressed','true');
    $('section-view').setAttribute('aria-pressed','false');
    disable($('reset-view'),true,$('orbit'));disable($('slice'),true,$('orbit'));disable($('labels'),true,$('orbit'));
    say('angle','样本图示');
    diagramContent('三维画面待恢复。图示与拼装独立，拼装和检查仍有效。');
    if(!pointPageAway&&!document.hidden&&retry3D<4){retry3D++;requestDraw();}
  }
  function draw(){
    queued=0;if(waiting3D&&(pointPageAway||document.hidden))return;
    const diagram=mode==='evidence'||!scene, section=!diagram&&mode==='section', angles=O.angles(pose);
    canvas.hidden=diagram;$('diagram').hidden=!diagram;area.dataset.mode=diagram?'evidence':section?'section':'orbit';
    $('lab').dataset.view=diagram?'evidence':'orbit';
    area.setAttribute('aria-label',diagram?'样本图示，与拼装模型独立':section?'正看当前模型剖面':'模型可以拖动环视或用方向键旋转');
    disable($('orbit'),!scene,$('evidence-view'));
    disable($('example'),!!state.placed.length||!scene,$(state.sample));
    $('orbit').setAttribute('aria-pressed',String(!diagram&&!section));$('evidence-view').setAttribute('aria-pressed',String(diagram));
    const sectionButton=$('section-view'), noSlice=!scene||state.slice===0;
    disable(sectionButton,noSlice,scene?$('orbit'):$('evidence-view'));
    sectionButton.hidden=noSlice;sectionButton.setAttribute('aria-pressed',String(section));
    disable($('reset-view'),diagram,$('evidence-view'));
    disable($('slice'),diagram,$('evidence-view'));
    disable($('labels'),diagram,$('evidence-view'));
    if(!diagram&&document.activeElement===$('notes'))$('orbit').focus({preventScroll:true});
    say('angle',diagram?'样本图示':section?'剖面正视':Math.round(angles.azimuth)%360+'° · 俯仰 '+Math.round(angles.elevation)+'°');
    if(diagram){
      waiting3D=false;retry3D=0;
      diagramContent(scene?'图示不随拼装改变。':'立体视图不可用。图示与拼装独立，仍可核对。');
    }else{
      try{
        const selected=pointedPart??chosen,
          frame=scene.render({state,camera:{...pose,zoom:section?1:zoom},view:section?'section':undefined,selected,pointPart:pointedPart,addedNucleus:!section&&addedNucleus}),
          hidden=section?frame?.sectionMissed:frame?.sectionHidden;
        if(!frame){pendingDiagram();return;}
        // The new cytoplasm point owns only a complete current local field.
        // A missed frame retires its hold even if a later same-pose draw recovers.
        if(mode==='section'&&!scene.hasCytoplasmPresentation?.()){
          if(pointPress?.part==='cytoplasm')release();
          if(pointedPart==='cytoplasm'){
            pointedPart=null;pointFrame=null;if(canvas.style)canvas.style.visibility='hidden';schedule();return;
          }
        }
        waiting3D=false;retry3D=0;
        if(canvas.style)canvas.style.visibility='';
        pointFrame={scene,state,pose,zoom,selected,mode,rect:pointRect(),pointEpoch};
        cutReadout(frame.referenceCutDepth);
        say('view-note',section?'仅显示当前切面。点击自由 3D 返回环视。':frame?.underView?'底面视角暂收起托板，细胞模型和剖开程度不变。':'拖动环视；剖开模型可以看见示意内部。');
        say('section-status',hidden?.length?(section?'当前切面未切到：'+formatList(hidden)+'（已装入）。':formatList(hidden)+'已装入，在当前剖面外。'):
          section&&!state.placed.length?'先放入部件，再看剖面。':'');
      }
      catch(_){fallBack();}
    }
  }
  function requestDraw(){if(!queued)queued=requestAnimationFrame(draw);}
  function schedule(){retry3D=0;requestDraw();}
  function fallBack(){
    try{scene?.destroy();}catch(_){}
    scene=null;pointFrame=null;pointedPart=null;addedNucleus=false;release();lastDrawing='';schedule();
  }
  function adopt(r,notice,resetCheck=true){
    if(!r?.ok){say('placement-status',r?.message??'本次操作没有修改模型。');return false;}
    const changed=r.state!==state;
    state=r.state;pointedPart=null;addedNucleus=false;if(resetCheck)check=null;
    // The old visible specimen cannot accompany a newly applied logical
    // assembly even if its scheduled RAF has not executed yet. Keep the
    // current control layout; only a subsequent valid frame reveals 3D.
    if(changed&&scene&&mode!=='evidence'){
      pointFrame=null;release();if(canvas.style)canvas.style.visibility='hidden';
      cutReadout(null);say('section-status','三维画面更新中。');
    }
    if(mode==='section'&&state.slice===0){release();mode='orbit';}
    if(notice!=null)say('placement-status',notice);
    feedback();schedule();return true;
  }
  for(const sample of ['onion','leaf','cheek'])$(sample).addEventListener('click',()=>{
    if(state.sample===sample)return;
    if(adopt(C.selectSample(state,sample),sample==='cheek'?'本例不放细胞壁、叶绿体或植物型中央大液泡。':'')){chosen=null;schedule();}
  });
  // Only an explicit choice fills the current empty specimen. Never
  // overwrite a partial hypothesis or touch the other specimen.
  $('example').addEventListener('click',()=>{
    if(!scene||state.placed.length)return;
    let model=state;
    for(const id of C.specimens[state.sample].required){
      const step=C.put(model,id);
      if(!step.ok){say('placement-status',step.message);return;}
      model=step.state;
    }
    release();mode='orbit';chosen=null;
    adopt({ok:true,state:model},'已装入'+C.specimens[state.sample].name+'示例。');
  });
  for(const btn of spatial)btn.addEventListener('click',()=>{
    const id=btn.dataset.part, removing=state.placed.includes(id);chosen=removing?null:id;
    const update=(removing?C.remove:C.put)(state,id);
    if(adopt(update,(removing?'已取出':'已放入')+name(id)+'。'))
      addedNucleus=!removing&&id==='nucleus'&&mode==='orbit'&&state.slice===0;
  });
  $('slice').addEventListener('input',()=>adopt(C.configureView(state,{slice:Number($('slice').value)}),null,false));
  $('labels').addEventListener('change',()=>adopt(C.configureView(state,{labels:$('labels').checked}),null,false));
  $('notes').addEventListener('change',()=>{showNotes=$('notes').checked;if(showNotes){mode='evidence';pointedPart=null;addedNucleus=false;release();}lastDrawing='';schedule();});
  $('check').addEventListener('click',()=>{
    const q=C.assess(state);if(!q?.ok)return;
    check=q;feedback();schedule();say('placement-status','');
  });
  $('clear').addEventListener('click',()=>{
    let temp=state;
    for(const id of state.placed){const r=C.remove(temp,id);if(r.ok)temp=r.state;}
    chosen=null;adopt({ok:true,state:temp},'已清空当前样本。');
  });
  const turn=(x,y)=>{if(x||y){pointedPart=null;addedNucleus=false;}pose=O.turn(pose,x,y);schedule();};
  const scale=f=>{
    const next=Math.max(.78,Math.min(2.35,zoom*f));
    if(next!==zoom){pointedPart=null;addedNucleus=false;}
    zoom=next;schedule();
  };
  const distance=()=>{const p=[...pointer.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
  // The ray belongs to the model actually submitted, not a requested turn
  // or cut still waiting for its first frame. A reset that leaves the same
  // camera angles is not a new projection.
  const samePose=(a,b)=>a.azimuth===b.azimuth&&a.elevation===b.elevation;
  // Scrolling before a new press does not change the camera's local
  // projection. Scrolling during an owned press does change its target.
  const canPoint=rect=>pointFrame&&pointFrame.mode===mode&&pointFrame.scene===scene&&pointFrame.state===state&&
    samePose(pointFrame.pose,pose)&&pointFrame.zoom===zoom&&pointFrame.selected===(pointedPart??chosen)&&
    sameSize(pointFrame.rect,rect);
  const newPoint=()=>!pointPageAway&&!document.hidden&&pointFrame?.pointEpoch===pointEpoch;
  const modified=e=>e.ctrlKey||e.altKey||e.metaKey||e.shiftKey;
  const validContact=(e,up=false)=>['mouse','touch','pen'].includes(e.pointerType)&&e.isPrimary!==false&&
    !modified(e)&&Number.isFinite(e.pointerId)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Number.isFinite(e.timeStamp)&&
    (up?e.button===0&&(!Number.isInteger(e.buttons)||e.buttons===0):
      e.button<=0&&(!Number.isInteger(e.buttons)||e.buttons===1));
  const offPath=(sample,press)=>!Number.isFinite(sample.clientX)||!Number.isFinite(sample.clientY)||
    Math.hypot(sample.clientX-press.x,sample.clientY-press.y)>press.slop;
  const coalescedBad=(e,press,up=false)=>(e.getCoalescedEvents?.()??[]).some(n=>
    modified(n)||n.isPrimary===false||Number.isInteger(n.button)&&n.button>0||
    n.pointerId!==undefined&&n.pointerId!==press.id||n.pointerType!==undefined&&n.pointerType!==press.kind||
    Number.isFinite(n.timeStamp)&&n.timeStamp<press.stamp||
    Number.isInteger(n.buttons)&&!(up?[0,1]:[1]).includes(n.buttons)||offPath(n,press));
  const releasePoint=id=>{try{if(area.hasPointerCapture?.(id))area.releasePointerCapture(id);}catch(_){}};
  area.addEventListener('pointerdown',e=>{
    if(waiting3D||mode==='evidence'||!scene||pointer.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
    const section=mode==='section';
    // Orthographic section pointing is not an orbit gesture. A teacher can
    // point with a single primary touch or pen as well as the mouse.
    if(section){
      if(pointer.size){release();return;}
      if(e.isPrimary===false||!['mouse','touch','pen'].includes(e.pointerType)||e.button!==0)return;
    }
    // A visible exposed nucleus is the same observation target in orbit.
    // A single primary touch/pen can point at it, but a second contact is
    // still an ordinary pinch, and moving beyond tap slop still orbits.
    const orbitContact=!section&&e.isPrimary!==false&&
      (e.pointerType==='touch'||e.pointerType==='pen')&&e.button===0&&
      (!Number.isInteger(e.buttons)||e.buttons===1);
    const rect=!pointer.size&&(section||e.pointerType==='mouse'||orbitContact)?pointRect():null;
    const ready=rect&&canPoint(rect),nucleus=ready&&scene.pickExposedNucleus?.(e.clientX,e.clientY),
      part=nucleus?'nucleus':ready&&newPoint()&&validContact(e)&&e.button===0?
        scene.pickExposedOrganelle?.(e.clientX,e.clientY):null;
    pointPress=part?{id:e.pointerId,x:e.clientX,y:e.clientY,scene,state,pose,zoom,mode,rect,orbitContact,part,
      epoch:pointEpoch,stamp:e.timeStamp,kind:e.pointerType,slop:(section||orbitContact)&&e.pointerType==='touch'?8:pointSlop}:null;
    if(section&&!pointPress)return;
    const armed=pointPress;
    pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});try{area.focus({preventScroll:true});area.setPointerCapture(e.pointerId);}catch(_){}
    if(armed&&armed.part!=='nucleus'&&(pointPress!==armed||!newPoint()||armed.epoch!==pointEpoch||
       !pointer.has(e.pointerId)||area.hasPointerCapture?.(e.pointerId)!==true)){
      // A synchronous blur/pagehide may retire the old logical point
      // before a capture request returns. Do not leave its native capture.
      release();releasePoint(e.pointerId);return;
    }
    if(section&&area.hasPointerCapture?.(e.pointerId)!==true){release();return;}
    if(pointPress?.orbitContact&&area.hasPointerCapture?.(e.pointerId)!==true)pointPress=null;
    e.preventDefault();
  });
  area.addEventListener('pointermove',e=>{
    const prev=pointer.get(e.pointerId);if(!prev)return;
    const before=distance();pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointer.size===2){if(before>4)scale(distance()/before);return;}
    if(pointPress?.id===e.pointerId){
      if(pointPress.part!=='nucleus'&&(!newPoint()||pointPress.epoch!==pointEpoch||
        e.pointerType!==pointPress.kind||!validContact(e)||e.timeStamp<pointPress.stamp||
        area.hasPointerCapture?.(e.pointerId)!==true)){release();return;}
      if(mode==='section'&&(e.pointerType!==pointPress.kind||area.hasPointerCapture?.(e.pointerId)!==true)){release();return;}
      if(pointPress.orbitContact&&(e.isPrimary===false||e.pointerType!==pointPress.kind||
          area.hasPointerCapture?.(e.pointerId)!==true||(Number.isInteger(e.buttons)&&e.buttons!==1))){
        pointPress=null;return;
      }
      const dx=pointPress.x-e.clientX,dy=pointPress.y-e.clientY,
        excursion=(pointPress.orbitContact||pointPress.part==='nucleus')&&(e.getCoalescedEvents?.()??[]).some(n=>offPath(n,pointPress));
      if(Math.hypot(dx,dy)<=pointPress.slop&&!excursion&&!(pointPress.part!=='nucleus'&&coalescedBad(e,pointPress)))return;
      pointPress=null;if(mode==='orbit')turn(dx*.5,dy*.4);return;
    }
    if(mode==='orbit')turn((prev.x-e.clientX)*.5,(prev.y-e.clientY)*.4);
  });
  function endPoint(e){
    const press=pointPress?.id===e.pointerId?pointPress:null;
    if(press)pointPress=null;
    pointer.delete(e.pointerId);
    return press;
  }
  area.addEventListener('pointerup',e=>{
    const pending=pointPress?.id===e.pointerId?pointPress:null;
    if(pending&&pending.part!=='nucleus'&&Number.isFinite(e.timeStamp)&&e.timeStamp<pending.stamp)return;
    const press=endPoint(e);
    if(press&&press.part!=='nucleus'){
      const owns=()=>newPoint()&&press.epoch===pointEpoch&&mode===press.mode&&scene===press.scene&&state===press.state&&
        samePose(press.pose,pose)&&zoom===press.zoom&&canPoint(pointRect())&&sameRect(press.rect,pointRect());
      const valid=owns()&&e.pointerType===press.kind&&validContact(e,true)&&
        area.hasPointerCapture?.(e.pointerId)===true&&!offPath(e,press)&&!coalescedBad(e,press,true)&&
        scene.pickExposedOrganelle?.(e.clientX,e.clientY)===press.part;
      releasePoint(press.id);
      // Releasing capture can dispatch blur/pagehide synchronously. A
      // terminal sample no longer owns the point if that retired its view.
      if(valid&&owns()&&scene.pickExposedOrganelle?.(e.clientX,e.clientY)===press.part&&pointedPart!==press.part){
        pointedPart=press.part;schedule();
      }
      return;
    }
    if(!press||e.button!==0||mode!==press.mode||scene!==press.scene||state!==press.state||!samePose(press.pose,pose)||zoom!==press.zoom||
       ((press.mode==='section'||press.orbitContact)&&(e.isPrimary===false||e.pointerType!==press.kind||area.hasPointerCapture?.(e.pointerId)!==true))||
       (press.orbitContact&&Number.isInteger(e.buttons)&&e.buttons!==0)||
       (e.getCoalescedEvents?.()??[]).some(n=>offPath(n,press))||
       Math.hypot(e.clientX-press.x,e.clientY-press.y)>press.slop)return;
    const rect=pointRect();
    if(!canPoint(rect)||!sameRect(press.rect,rect))return;
    if(!scene.pickExposedNucleus(e.clientX,e.clientY))return;
    // Pointing never installs/removes a part or changes the current check.
    if(pointedPart!==press.part){pointedPart=press.part;schedule();}
  });
  for(const t of ['pointercancel','lostpointercapture'])area.addEventListener(t,e=>{
    const press=pointPress?.id===e.pointerId?pointPress:null;
    if(press&&press.part!=='nucleus'&&t==='lostpointercapture'&&area.hasPointerCapture?.(e.pointerId))return;
    endPoint(e);
    if(press&&press.part!=='nucleus'&&t==='pointercancel')releasePoint(e.pointerId);
  });
  const retirePointScope=()=>{pointEpoch++;release();if(!pointPageAway&&!document.hidden)schedule();};
  area.addEventListener('blur',retirePointScope);
  window.addEventListener('blur',retirePointScope);
  window.addEventListener('pagehide',()=>{pointPageAway=true;pointEpoch++;release();});
  window.addEventListener('pageshow',()=>{pointPageAway=false;schedule();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pointEpoch++;release();}else if(!pointPageAway)schedule();});
  area.addEventListener('wheel',e=>{if(!waiting3D&&mode==='orbit'&&scene&&!pointer.size&&document.activeElement===area&&!e.ctrlKey&&!e.metaKey){e.preventDefault();scale(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));}},{passive:false});
  area.addEventListener('keydown',e=>{
    if(waiting3D||mode!=='orbit'||!scene||pointer.size||e.altKey||e.ctrlKey||e.metaKey)return;
    const n=e.shiftKey?30:15;
    if(e.key==='ArrowUp')turn(0,n);
    else if(e.key==='ArrowDown')turn(0,-n);
    else if(e.key==='ArrowLeft')turn(n,0);
    else if(e.key==='ArrowRight')turn(-n,0);
    else if(e.key==='+'||e.key==='=')scale(1.12);
    else if(e.key==='-')scale(1/1.12);
    else if(e.key==='Home'){pointedPart=null;addedNucleus=false;pose=base();zoom=1;schedule();}
    else return;e.preventDefault();
  });
  $('orbit').addEventListener('click',()=>{if(scene){
    if(mode==='section'){pointedPart=null;release();}
    mode='orbit';addedNucleus=false;schedule();
  }});
  $('evidence-view').addEventListener('click',()=>{mode='evidence';pointedPart=null;addedNucleus=false;release();lastDrawing='';schedule();});
  $('section-view').addEventListener('click',()=>{
    if(!scene||state.slice===0||mode==='section'&&!waiting3D)return;
    mode='section';pointedPart=null;addedNucleus=false;release();schedule();
  });
  $('reset-view').addEventListener('click',()=>{if(mode==='section')mode='orbit';pointedPart=null;addedNucleus=false;release();pose=base();zoom=1;schedule();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextLost=true;fallBack();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!contextLost)return;
    contextLost=false;
    // The old Three renderer was disposed at loss; recreate exactly once.
    // Explicit selection of the comparison diagram during the outage wins.
    scene=openStage();lastDrawing='';schedule();
  });
  $('fullscreen').addEventListener('click',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}
    catch(_){say('placement-status','当前浏览器不允许页面全屏。');}
  });
  $('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{
    release();
    const full=!!document.fullscreenElement;
    $('exit-full').hidden=!full;
    (full?$('exit-full'):$('fullscreen')).focus({preventScroll:true});schedule();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(area);
  else window.addEventListener('resize',schedule);
  feedback();schedule();
})();
