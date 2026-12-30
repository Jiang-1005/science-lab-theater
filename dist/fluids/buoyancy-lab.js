(() => {
  'use strict';
  const Core=globalThis.BuoyancyCore,Diagram=globalThis.BuoyancyEvidence,Zoom=globalThis.OpticsOrbit,Orbit=globalThis.BuoyancyOrbit;
  const id=k=>document.getElementById('buoy-'+k);
  const lab=id('experiment'),viewport=id('viewport'),canvas=id('canvas'),side=id('side-diagram');
  const text=(k,value)=>{const e=id(k);if(e.textContent!==value)e.textContent=value;};
  if(!Core||!Diagram||!Orbit||!Zoom){text('note','教具未加载完整，请刷新这一页。');return;}
  const START={...Zoom.DEFAULT,azimuth:331,elevation:25,zoom:1};
  const f=(v,d)=>Number(v).toFixed(d), cm=v=>f(v,2)+' cm', vol=v=>f(v,2)+' cm³', force=v=>f(v,3)+' N';
  const density=v=>f(v/1000,2)+' g/cm³';
  const JOURNAL_LIMIT=8;
  const input={...Core.defaults}, states={air:'空气中',partial:'部分浸没',submerged:'完全浸没'};
  let q=Core.solve(input),stage=null,view='orbit',camera={...START},vectors=false,frame=0,drag=null,rows=[],statusExtra='';
  const turns=new Map();let meterOverview=null,shape='rectangular';
  const shapeName=x=>x==='round'?'圆柱':'长方体';
  let parked=null,restoreView='orbit',restorePending=false,contextEpoch=0;
  let shown=null,paintFailed=false,recordPaintedFrame=0;
  let pageActive=true,pageEpoch=0;
  const unavailable='当前测量画面未呈现，本次未记录。';
  const model=()=>({solution:q,camera,view,vectors,shape});
  function measurable(node){
    const r=node.getBoundingClientRect();
    return pageActive&&!document.hidden&&!node.hidden&&Number.isFinite(r.width)&&Number.isFinite(r.height)&&r.width>=30&&r.height>=30;
  }
  const surface=()=>stage&&view==='orbit'?canvas:side;
  function samePaint(){
    const node=surface();
    return shown&&shown.q===q&&shown.node===node&&shown.stage===stage&&shown.view===view&&shown.camera===camera&&
      shown.vectors===vectors&&shown.shape===shape&&measurable(viewport)&&measurable(node)&&sameGripRect(shown.rect.slice(2),gripRect(node===side).slice(2))&&
      (node===canvas?stage?.hasPresented?.(model())===true:side.getAttribute('data-state')===q.mode&&side.getAttribute('data-forces')===String(vectors)&&side.getAttribute('data-shape')===shape);
  }
  function recordControl(){
    const node=surface();
    id('record').disabled=paintFailed||!measurable(viewport)||!measurable(node)||(node===canvas&&stage?.canSubmit?.()!==true);
  }
  function failPaint(){shown=null;paintFailed=true;recordControl();}
  function didPaint(node){
    shown=measurable(viewport)&&measurable(node)?{q,node,stage,view,camera,vectors,shape,rect:gripRect(node===side)}:null;
    paintFailed=!shown;
    if(shown&&statusExtra===unavailable){statusExtra='';sync();}
    else recordControl();
  }
  function paintSide(){
    Diagram.render(side,q,{showForces:vectors,shape});
    if(side.getAttribute('data-state')===q.mode&&side.getAttribute('data-forces')===String(vectors)&&side.getAttribute('data-shape')===shape)didPaint(side);
    else failPaint();
  }
  try{stage=globalThis.BuoyancyStage?.create(canvas)??null;}catch(_){}
  if(!stage)view='side';
  const isHalf=()=>Math.abs(q.bottom-Core.halfBottom)<1e-7;
  function underlying(){
    if(q.mode==='air')return '先记下空气中的测力计读数，再逐步让物块浸入液体。';
    if(q.mode==='partial')return '再下移一点：液面、排液体积和测力计的读数各怎么变？';
    return q.bottom<=3.01?'物块仍完全浸没。抬到 4 cm 再比一比，排液体积和测力计读数改变了吗？':'物块已经全部浸入。再往下移一点，排液体积还会增加吗？';
  }
  function sync(){
    text('mode',states[q.mode]??'');id('mode').dataset.kind=q.mode;
    const bottomRead=(isHalf()?f(q.bottom,3)+' cm':cm(q.bottom));
    // The fixed-size comparison history rolls forward. Show the next
    // replacement before it happens, even after the teacher changes a condition.
    const journalNotice=rows.length===JOURNAL_LIMIT?' 已满8组，再记新条件会替换最早一组。':'';
    text('note',(statusExtra||underlying())+journalNotice);text('bottom-read',bottomRead);
    text('tension',force(q.tension));text('waterline',cm(q.waterline));text('volume',vol(q.volume));
    id('bottom').value=String(q.bottom);id('bottom').setAttribute('aria-valuetext',bottomRead);
    id('mass').value=String(q.mass);id('density').value=String(q.density);
    id('shape').value=shape;id('shape').disabled=!stage||view!=='orbit'||camera.focusMeter===true;
    id('shape').title=id('shape').disabled?'换形需要显示完整的三维物块，请回自由 3D':'保持物块体积、质量、液体与底高不变，只换外形';
    id('air').setAttribute('aria-pressed',String(q.mode==='air'));
    id('half').setAttribute('aria-pressed',String(isHalf()));
    id('submerged').setAttribute('aria-pressed',String(q.mode==='submerged'));
    id('balance').hidden=!vectors;
    if(vectors){
      text('difference','同一物块的空气读数 '+force(q.weight)+' − 当前 '+force(q.tension)+' ＝ 浮力 '+force(q.buoyancy));
      const displaced=q.volume*q.density/1000;
      text('displaced-weight','物块浸入 '+cm(q.immersed)+' · 排开 '+vol(q.volume)+'，约 '+f(displaced,2)+' g 液体，重 '+force(q.buoyancy)+'。');
    }
    id('orbit').disabled=id('view-reset').disabled=!stage;
    id('orbit').setAttribute('aria-pressed',String(view==='orbit'));id('side').setAttribute('aria-pressed',String(view==='side'));
    const actual=Orbit.angles(camera);
    text('angle',stage?(view==='orbit'?Math.round(actual.azimuth)%360+'° · 俯仰 '+Math.round(actual.elevation)+'°':'固定正侧'):'2D 正侧');
    const atPole=Math.abs(actual.elevation)>82;
    text('interaction',stage?(view==='orbit'?(camera.focusMeter===true?'近看测力计 · Esc 返回 · 滑块升降':
      atPole?'拖画面环视 · 用滑块升降 · 双击测力计近看':'拖画面环视 · 拖橙色拉柄升降 · 双击测力计近看'):'正侧固定 · 点自由 3D 环视'):'3D 未启用 · 正侧可操作');
    const intent=!stage||view==='side'?'浮力正侧测量图，固定视角。拖升降柄或用滑块改变物块高度。':camera.focusMeter===true?
      '同一浮力测力计的近看视角。拖画面环视，滑块改变物块高度，Escape 回原视角。':
      '浮力实验台。拖画面或按方向键可从上方、侧面和下方环视；拖橙色拉柄或用滑块改变物块高度。双击实际测力计近看。';
    if(viewport.getAttribute('aria-label')!==intent)viewport.setAttribute('aria-label',intent);
    const use3=!!stage&&view==='orbit';canvas.hidden=!use3;side.toggleAttribute('hidden',use3);recordControl();
  }
  function resumeStage(){
    if(!restorePending||!parked||!pageActive||document.hidden||drag||turns.size)return false;
    const owner=parked,epoch=contextEpoch,life=pageEpoch,sample=q,eye=camera,show=vectors,specimen=shape,
      oldVisibility=canvas.style.visibility;
    // Size the original canvas without ever covering the working 2D view
    // with an unpainted frame. Reuse the renderer and original scene.
    let painted=false;canvas.style.visibility='hidden';canvas.hidden=false;
    try{painted=owner.drawRestored?.({solution:sample,camera:eye,view:'orbit',vectors:show,shape:specimen})===true;}
    catch(_){}
    finally{canvas.style.visibility=oldVisibility??'';}
    if(!painted||owner!==parked||epoch!==contextEpoch||sample!==q||eye!==camera||show!==vectors||specimen!==shape||!pageActive||life!==pageEpoch||document.hidden){
      canvas.hidden=true;return false;
    }
    restorePending=false;parked=null;stage=owner;view=restoreView;sync();
    if(view==='orbit')didPaint(canvas);
    return view==='orbit';
  }
  function draw(){const already=recordPaintedFrame!==0&&recordPaintedFrame===frame;frame=0;recordPaintedFrame=0;if(!already||!samePaint())paintCurrent();}
  // A deliberate record may arrive before the queued animation callback.
  // Present its exact current model synchronously without cancelling or
  // duplicating that callback. A hidden/nonmeasurable surface cannot do so.
  function paintCurrent(){
    if(!pageActive){recordControl();return;}
    if(!stage&&resumeStage())return;
    if(!measurable(viewport)||!measurable(surface())){shown=null;recordControl();return;}
    if(!stage||view==='side'){paintSide();return;}
    try{if(stage.drawRestored?.(model())===true)didPaint(canvas);else failPaint();}
    catch(_){try{stage.destroy();}catch(__){}stage=null;view='side';shown=null;paintFailed=false;release();sync();
      if(measurable(side))paintSide();
    }
  }
  function queue(){
    if(!pageActive||document.hidden||frame)return;
    const epoch=pageEpoch;
    frame=requestAnimationFrame(()=>{if(epoch===pageEpoch)draw();});
  }
  function releaseHeld(){
    const held=[...turns.keys()];if(drag)held.push(drag.id);
    release();
    for(const pointer of held)try{
      if(viewport.hasPointerCapture(pointer))viewport.releasePointerCapture(pointer);
    }catch(_){}
  }
  function retirePagePresentation(){
    ++pageEpoch;
    releaseHeld();
    if(frame)cancelAnimationFrame(frame);
    frame=recordPaintedFrame=0;shown=null;paintFailed=true;
    stage?.retirePresented?.();parked?.retirePresented?.();
    recordControl();
  }
  function update(k,n,fromGrip=false){
    if(!pageActive||!Number.isFinite(n))return;
    // A preset or the separate height slider owns the next depth. This
    // drag is calibrated against its original depth, so its old pointer
    // must not write that stale position back after the explicit change.
    if(k==='bottom'&&!fromGrip)retireGrip();
    input[k]=n;q=Core.solve(input);input[k]=q[k];statusExtra='';sync();queue();
  }
  function record(){
    if(!samePaint()){paintCurrent();if(frame&&samePaint())recordPaintedFrame=frame;}
    if(!samePaint()){statusExtra=unavailable;sync();return;}
    if(shape==='round'&&surface()===canvas){
      if(stage?.recordRound?.(model())!==true){failPaint();statusExtra='请从可见物块、液面和测力计的视角记录圆柱读数。';sync();queue();return;}
      didPaint(canvas);
    }
    const row={...q,shape};const label=shapeName(shape)+' · '+(states[row.mode]??'');
    const key=x=>[x.bottom,x.mass,x.density].map(v=>Number(v).toFixed(6)).join('|')+'|'+(x.shape??'rectangular');
    const repeated=rows.some(x=>key(x)===key(row)),replaced=!repeated&&rows.length===JOURNAL_LIMIT;
    rows=rows.filter(x=>key(x)!==key(row));rows.push(row);if(rows.length>JOURNAL_LIMIT)rows.shift();
    renderRows();
    id('journal').hidden=false;
    statusExtra=(repeated?'已更新已有对照：':'已记下：')+label+'，测力计 '+force(row.tension)+'。'+(replaced?' 已替换最早一组。':'');sync();
  }
  function renderRows(){
    const container=id('log');container.replaceChildren();
    text('force-column',vectors?'测力计读数及浮力':'测力计读数');
    for(const x of rows){
      const tr=document.createElement('tr');
      const readings=[shapeName(x.shape)+' · '+states[x.mode]+' · 底高 '+f(x.bottom,3)+' cm',f(x.mass,0)+' g',density(x.density),vol(x.volume),force(x.tension),cm(x.waterline)];
      readings.forEach((value,index)=>{
        const td=document.createElement('td');td.textContent=value;
        if(index===4&&vectors){
          const note=document.createElement('span');note.className='journal-buoyancy';
          note.textContent='浮力 '+force(x.buoyancy);td.append(note);
        }
        tr.append(td);
      });
      container.append(tr);
    }
  }
  // A lift owns one drawn coordinate system until its explicit release.
  // Orbit/zoom, a changed layout or a scrolled surface invalidates the
  // locked vertical calibration. Retire the real pointer, not just its UI.
  function gripRect(isSide){
    const r=(isSide?side:canvas).getBoundingClientRect();
    return [r.left,r.top,r.width,r.height];
  }
  const sameGripRect=(a,b)=>a.every((n,i)=>Number.isFinite(n)&&Number.isFinite(b[i])&&Math.abs(n-b[i])<.25);
  function retireGrip(){
    if(!drag)return;
    const pointer=drag.id;
    release();
    try{if(viewport.hasPointerCapture(pointer))viewport.releasePointerCapture(pointer);}catch(_){}
  }
  function checkGripRect(){if(drag&&!sameGripRect(drag.rect,gripRect(drag.side)))retireGrip();}
  function orbit(dx,dy){
    if(!pageActive)return;
    retireGrip();camera=Orbit.turn(camera,dx,dy);sync();queue();
  }
  function leaveMeter(redraw=true){
    if(!meterOverview)return false;
    retireGrip();releaseHeld();camera=meterOverview;meterOverview=null;
    if(redraw){sync();queue();}
    return true;
  }
  function mode(next){if(!pageActive)return;retireGrip();release();leaveMeter(false);if(parked)restoreView=next;const v=stage?next:'side';if(v!==view)paintFailed=false;view=v;sync();queue();}
  function meterDoubleClick(e){
    if(!pageActive||document.hidden||!stage||view!=='orbit'||drag||turns.size||e.button!==0||
      e.ctrlKey||e.metaKey||e.altKey||!samePaint())return;
    const face=stage.pickInstrument?.(e.clientX,e.clientY,model());
    if(!face)return;
    e.preventDefault();
    if(leaveMeter())return;
    meterOverview=camera;camera={...camera,azimuth:face==='rear'?180:0,elevation:0,zoom:1,focusMeter:true};
    viewport.focus({preventScroll:true});sync();queue();
  }
  const point=e=>[e.clientX,e.clientY];
  function start(e){
    // A second touch over the apparatus is not a continuation of the
    // calibrated single-contact lift. A chord on the same mouse/pen
    // likewise ends that gesture before it can alter the reading.
    if(drag){
      const h=drag;
      if((!staleGrip(e)&&e.pointerId===h.id&&(e.button!==0||e.buttons!==1))||
         (h.type==='touch'&&e.pointerType==='touch'&&e.pointerId!==h.id))retireGrip();
      return;
    }
    if(!pageActive||e.button!==0||e.isPrimary===false&&turns.size===0||turns.size>=2||document.hidden||!samePaint())return;
    const p=point(e);
    const hit=view==='side'?e.target.closest?.('[data-lift]'):!turns.size&&stage?.pick?.(p[0],p[1]);
    if(hit){
      if(Number.isFinite(e.buttons)&&e.buttons!==1)return;
      const isSide=view==='side';
      drag={id:e.pointerId,p,bottom:q.bottom,side:isSide,rect:gripRect(isSide),owner:stage,eye:camera,
        type:e.pointerType,t:e.timeStamp,lastDelta:0};
      if(!drag.side)stage?.beginDrag?.();
    }else if(view==='orbit'&&stage)turns.set(e.pointerId,p);else return;
    try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);}catch(_){}
    if(drag&&!viewport.hasPointerCapture?.(e.pointerId)){retireGrip();return;}
    viewport.classList.add('active');e.preventDefault();
  }
  const staleGrip=e=>drag&&(drag.type!==e.pointerType||Number.isFinite(e.timeStamp)&&Number.isFinite(drag.t)&&e.timeStamp<drag.t);
  function sampleGrip(e,terminal=false){
    if(staleGrip(e))return;
    const d=drag;if(!d)return;
    // The last packet is not proof that the button stayed exclusive.
    // Do not advance a calibrated lift after an intervening chord,
    // foreign sample or broken contact concealed in a move packet.
    let packets;
    try{packets=e.getCoalescedEvents?.()||[];}catch(_){retireGrip();return;}
    if(!Array.isArray(packets)){retireGrip();return;}
    let t=d.t;
    const current=p=>p.pointerId===d.id&&p.pointerType===d.type&&p.isPrimary!==false&&
      [p.timeStamp,p.clientX,p.clientY].every(Number.isFinite)&&
      (!Number.isFinite(t)||p.timeStamp>=t)&&(p.button===0||p.button===-1)&&p.buttons===1;
    for(const p of packets){
      if(!current(p)){retireGrip();return;}
      t=p.timeStamp;
    }
    if(packets.length&&(!Number.isFinite(e.timeStamp)||e.timeStamp<t)){retireGrip();return;}
    if(!sameGripRect(d.rect,gripRect(d.side))||d.owner!==stage||d.eye!==camera||
      !measurable(viewport)||!measurable(d.side?side:canvas)||!viewport.hasPointerCapture?.(d.id)||
      (!d.side&&stage?.canSubmit?.()!==true)||
      e.isPrimary===false||(!terminal&&((Number.isFinite(e.buttons)&&e.buttons!==1)||
        (Number.isFinite(e.button)&&e.button!==0&&e.button!==-1)))||
      (terminal&&Number.isFinite(e.buttons)&&e.buttons!==0)){
      retireGrip();return;
    }
    const p=point(e),[x,y,w,h]=d.rect;
    // A release outside the calibrated work surface cannot insert a new
    // unobserved height. Preserve the last legitimate displayed sample.
    if(terminal&&(e.button!==0||!Number.isFinite(p[0])||!Number.isFinite(p[1])||p[0]<x||p[1]<y||p[0]>x+w||p[1]>y+h))return;
    let delta=null;
    if(d.side){
      const current=Diagram.liftAt?.(side,p[1]),before=Diagram.liftAt?.(side,d.p[1]);
      if(Number.isFinite(current)&&Number.isFinite(before))delta=current-before;
    }else delta=stage?.verticalDelta?.(...d.p,...p);
    if(Number.isFinite(delta)&&Math.abs(delta-d.lastDelta)>1e-10){
      d.lastDelta=delta;const next=Math.abs(delta)<.005?d.bottom:Math.round((d.bottom+delta)*100)/100;
      if(next!==q.bottom)update('bottom',next,true);
    }
    if(Number.isFinite(e.timeStamp))d.t=e.timeStamp;
  }
  function move(e){
    if(!pageActive)return;
    const p=point(e);
    if(drag?.id===e.pointerId){
      sampleGrip(e);e.preventDefault();return;
    }
    if(!turns.has(e.pointerId))return;
    const prior=turns.get(e.pointerId),other=[...turns].find(([id])=>id!==e.pointerId)?.[1];
    if(other){
      const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(dist(prior,other)>2){camera=Zoom.magnify(camera,dist(p,other)/dist(prior,other));queue();}
    }else orbit((p[0]-prior[0])*.5,(prior[1]-p[1])*.35);
    turns.set(e.pointerId,p);e.preventDefault();
  }
  function release(e,terminal=false){
    if(drag&&e&&drag.id===e.pointerId&&e.pointerType&&staleGrip(e))return;
    if(terminal&&drag?.id===e?.pointerId){sampleGrip(e,true);}
    if(drag&&(!e||e.pointerId===drag.id)){if(!drag.side)stage?.endDrag?.();drag=null;queue();}
    if(e)turns.delete(e.pointerId);else turns.clear();
    if(!drag&&!turns.size)viewport.classList.remove('active');
  }
  id('orbit').addEventListener('click',()=>mode('orbit'));id('side').addEventListener('click',()=>mode('side'));
  id('view-reset').addEventListener('click',()=>{if(!pageActive)return;meterOverview=null;camera={...START};mode('orbit');});
  id('air').addEventListener('click',()=>update('bottom',10));id('half').addEventListener('click',()=>update('bottom',Core.halfBottom));
  id('submerged').addEventListener('click',()=>update('bottom',4));
  id('shape').addEventListener('change',e=>{
    const next=e.target.value;
    if(!['rectangular','round'].includes(next)||next===shape||!pageActive||document.hidden||!stage||view!=='orbit'||camera.focusMeter){sync();return;}
    releaseHeld();
    if(!samePaint())paintCurrent();
    const owner=stage,sample=q,eye=camera,epoch=pageEpoch,prior=shape;
    if(!samePaint()||owner?.changeSpecimen?.(next,model())!==true||owner!==stage||sample!==q||eye!==camera||epoch!==pageEpoch){
      shape=prior;shown=null;statusExtra='这次未能确认换形。保留原物块；请让物块、液面和测力计均可见后再试。';sync();queue();return;
    }
    shape=next;statusExtra='已换成'+shapeName(shape)+'，体积、质量、液体和底高不变。';sync();didPaint(canvas);queue();
  });
  id('mass').addEventListener('change',e=>update('mass',Number(e.target.value)));
  id('density').addEventListener('change',e=>update('density',Number(e.target.value)));
  id('bottom').addEventListener('input',e=>update('bottom',e.target.valueAsNumber));
  id('solutions').addEventListener('change',e=>{if(!pageActive){e.target.checked=vectors;return;}vectors=e.target.checked;statusExtra='';renderRows();sync();queue();});
  id('record').addEventListener('click',record);
  id('clear').addEventListener('click',()=>{if(!pageActive)return;rows=[];id('log').replaceChildren();id('journal').hidden=true;id('record').focus();statusExtra='';sync();});
  id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('note','当前浏览器不允许页面全屏。');}});
  id('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{retireGrip();id('exit').hidden=!document.fullscreenElement;queue();});
  viewport.addEventListener('dblclick',meterDoubleClick);
  viewport.addEventListener('pointerdown',start);viewport.addEventListener('pointermove',move);
  for(const k of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(k,e=>release(e,k==='pointerup'));
  window.addEventListener('blur',()=>{retireGrip();release();});
  window.addEventListener('scroll',checkGripRect,{passive:true});
  document.addEventListener('scroll',checkGripRect,{capture:true,passive:true});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;restorePending=false;
    const focus=document.activeElement,held=[...turns.keys()];if(drag)held.push(drag.id);
    release(); // end the calibrated 3D lift on its original owner first
    for(const pointer of held)try{
      if(viewport.hasPointerCapture(pointer))viewport.releasePointerCapture(pointer);
    }catch(_){}
    if(stage){restoreView=view;parked=stage;stage=null;}
    view='side';shown=null;paintFailed=false;sync();queue();
    if(focus===id('orbit')||focus===id('view-reset'))
      viewport.focus({preventScroll:true});
  });
  canvas.addEventListener('webglcontextrestored',e=>{
    if(e.isTrusted!==true||!parked)return;
    restorePending=true;queue();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)retirePagePresentation();
    else queue();
  });
  window.addEventListener('pagehide',()=>{
    pageActive=false;
    retirePagePresentation();
  });
  window.addEventListener('pageshow',()=>{
    // Initial pageshow may follow the first successful draw. Only a
    // pagehide return needs a new measured frame and fresh input ownership.
    if(pageActive)return;
    pageActive=true;sync();queue();
  });
  viewport.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drag){retireGrip();e.preventDefault();return;}
    if(e.key==='Escape'&&pageActive&&stage&&view==='orbit'&&leaveMeter()){e.preventDefault();return;}
    if(!pageActive||!stage||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;
    const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];if(!d)return;
    orbit(...d);e.preventDefault();
  });
  viewport.addEventListener('wheel',e=>{if(!pageActive||document.activeElement!==viewport||!stage||view!=='orbit'||e.ctrlKey)return;e.preventDefault();retireGrip();camera=Zoom.magnify(camera,Math.exp(-Math.max(-170,Math.min(170,e.deltaY))*.002));queue();},{passive:false});
  new ResizeObserver(()=>{checkGripRect();recordControl();queue();}).observe(viewport);
  sync();queue();
})();
