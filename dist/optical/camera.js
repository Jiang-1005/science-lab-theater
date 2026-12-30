(() => {
  'use strict';
  const C=globalThis.CameraTransferCore,P=globalThis.CameraProjection,O=globalThis.OpticsOrbit,B=globalThis.BuoyancyOrbit,E=globalThis.CameraTransferEvidence;
  const el=id=>document.getElementById('camera-'+id);
  const lab=el('lab'), viewport=el('viewport'), canvas=el('canvas'), diagram=el('schematic'), photo=el('photo');
  if(!C||!P||!O||!B||!E){el('status').textContent='教具未加载完整，请刷新本页。';return;}
  const START={...O.DEFAULT,azimuth:328,elevation:24,zoom:1};
  const fields=['u','s','f','a'], target=document.createElement('canvas'), sensor=document.createElement('canvas');
  target.width=target.height=256;sensor.width=sensor.height=320;
  const cm=n=>`${Number(n).toFixed(1)} cm`;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  let scene=null, parked=null, view='orbit', camera={...START}, q=C.solve(C.defaults),dirty=false,rays=false, theory=false, magnify=false;
  let projectionKey='', viewerKey='', projectionRevision=0, frame=0, captured=[], drag=null, fingers=new Map(),targetKind='r',paintedTargetKind=null;
  let cameraPending=true,dial=null,shutter=null,presented=null,pageAway=false;
  const quickValue=(n)=>Math.round(n*10)/10, degree=x=>((Math.round(x)%360)+360)%360;
  const text=(id,value)=>{const n=el(id);if(n.textContent!==value)n.textContent=value;};
  if(P.drawTarget(target))paintedTargetKind='r';
  try{scene=globalThis.CameraStage?.create(canvas,sensor,target)??null;}catch(_){scene=null;}
  if(!scene)view='side';
  function appearance(s){
    switch(s.kind){
      case 'parallel':return {kind:'parallel',badge:'出射光平行',description:'物体在焦点上；感光面无论移到哪里，都接不到清晰的有限像。'};
      case 'virtual':return {kind:'virtual',badge:'感光面接不到虚像',description:'物体在焦点以内；镜头后的感光面不能把虚像调清。'};
    }
    if(s.reach==='out-of-range')return {kind:'beyond',badge:'实像在轨道外',description:s.railPosition==='before'?'倒立实像在感光面能到的最近位置之前。':'倒立实像在感光面能到的最远位置之外。'};
    if(s.focus)return {kind:'clear',badge:s.exactFocus?'已对焦':'半格内合焦',description:s.frame?.clipped?'在合焦读数范围内；但是感光面接不全。':s.exactFocus?'已对准像面。对照改变物距或入瞳。':'已在半个刻度内，几何弥散未必为零。'};
    return {kind:'blur',badge:'未合焦',description:'感光面已超出合焦读数范围；移动感光面，观察'+(targetKind==='arrow'?'箭头':'字母')+'边缘和细条的变化。'};
  }
  function theoretical(s){
    if(s.kind==='parallel')return '物距等于焦距；没有有限的理论像位。';
    if(s.kind==='virtual')return `理论像位在镜头前 ${cm(Math.abs(s.v))}（正立虚像）。`;
    const v=cm(s.v);
    let shown=s.railPosition==='before'&&v==='6.0 cm'?'略小于 6.0 cm':s.railPosition==='beyond'&&v==='17.0 cm'?'略大于 17.0 cm':v;
    if(s.railPosition==='within'){
      // The reference is not the current sensor reading, even within half a dial division.
      // Base precision on the predicted plane, never on where the user left the sensor.
      const exact=s.vExact;
      shown=/^\d+$/.test(exact)?v:/^\d+\.\d{1,3}$/.test(exact)?exact+' cm':'约 '+s.v.toFixed(3)+' cm';
    }
    return `理论像位在镜头后 ${shown}（倒立实像）${s.reach==='out-of-range'?'，不在 6.0–17.0 cm 行程':''}。`;
  }
  function distance(k){
    const actual=q.paramsExact[k], places=actual.split('.')[1]?.length??0;
    if(places<=1)return cm(q[k]);
    return (places<=3?actual:'≈'+q[k].toFixed(3))+' cm';
  }
  function photoLabel(){return (magnify?'感光面中央 2 倍放大，未改变相机成像':'从镜头侧观察感光面上的投影')+(targetKind==='arrow'?'；上箭靶':'');}
  function sync(){
    photo.setAttribute('aria-label',photoLabel());
    const a=appearance(q);
    for(const k of fields){text(k+'-value',distance(k));el(k+'-value').title=q.paramsExact[k]+' cm';}
    text('quality',a.badge);text('status',a.description);
    text('blur-value',E.blurReading(q,true));
    el('blur-value').title=q.blurRadiusExact+' cm';
    el('quality').dataset.kind=a.kind;
    el('u').value=String(q.u);el('s').value=String(q.s);
    el('u').setAttribute('aria-valuetext',distance('u'));el('s').setAttribute('aria-valuetext',distance('s'));
    el('near').setAttribute('aria-pressed',String(q.paramsExact.u==='12'));el('far').setAttribute('aria-pressed',String(q.paramsExact.u==='30'));
    for(const k of ['u','s','near','far','capture'])el(k).disabled=dirty;
    if(dial||shutter)el('capture').disabled=true;
    el('s-minus').disabled=dirty||q.paramsExact.s===String(C.limits.s[0]);el('s-plus').disabled=dirty||q.paramsExact.s===String(C.limits.s[1]);
    el('theory').setAttribute('aria-expanded',String(theory));el('claim').hidden=!theory;
    if(theory)text('claim',theoretical(q));
    for(const k of ['orbit','side','pupil','rear'])el(k).setAttribute('aria-pressed',String(view===k));
    el('orbit').disabled=el('pupil').disabled=el('rear').disabled=el('reset').disabled=!scene;
    el('yaw').disabled=el('pitch').disabled=!scene||view!=='orbit';
    text('angle',!scene?'':view==='side'?'正侧':view==='pupil'?'入瞳半径 · mm':view==='rear'?'相机后侧':`${degree(camera.azimuth)}° · 竖转 ${degree(camera.elevation)}°`);
    el('fallback').hidden=!!scene;el('gesture').hidden=!scene;
    text('gesture',shutter?'松手记全幅':view==='pupil'?'转铜耳 · 每格 1 mm':view==='rear'?'滑杆调焦':view==='side'?'拖器材调位':dial?'松手定光圈':'拖器材 · 按快门');
    viewport.dataset.view=view;
    viewport.setAttribute('aria-label',!scene?'二维示意，拖器材调整位置，也可用两个滑杆。':
      view==='pupil'?'正看光圈。转动铜耳，或用方向键调整入瞳半径，每格一毫米。按 Esc 返回自由观察。':
      view==='rear'?'从相机背面看感光面，可用滑杆调焦。':
      view==='side'?'相机正侧，拖物标或感光面。':'可拖物标和感光面，转镜头铜耳调入瞳，按机顶橙色快门记全幅；拖空白或按方向键转视角。');
    canvas.hidden=!scene;diagram.toggleAttribute('hidden',!!scene);
    if(captured.length)redrawNotes();
  }
  function renderProjection(){
    const key=E.projectionKey(q)+(targetKind==='r'?'':'/'+targetKind);
    if(paintedTargetKind!==targetKind){if(!P.drawTarget(target,targetKind))return false;paintedTargetKind=targetKind;}
    if(key!==projectionKey){if(!P.draw(sensor,q,{targetKind}))return false;projectionRevision++;projectionKey=key;}
    if(target.cameraTargetKind!==targetKind||sensor.cameraTargetKind!==targetKind)return false;
    const vkey=key+'/'+magnify;
    if(vkey===viewerKey)return true;
    const ctx=photo.getContext('2d');if(!ctx)return false;
    if(magnify){
      const size=sensor.width;
      ctx.drawImage(sensor,size/4,size/4,size/2,size/2,0,0,photo.width,photo.height);
    }else ctx.drawImage(sensor,0,0,photo.width,photo.height);
    viewerKey=vkey;return true;
  }
  function markPresented(){
    presented={solution:q,revision:projectionRevision,mode:view,stage:scene,targetKind};
  }
  function drawDiagram(){
    if(E.renderDiagram(diagram,{solution:q,showRays:rays,showTheory:theory,targetKind}))markPresented();
  }
  function paint(){
    frame=0;presented=null;
    if(pageAway||document.hidden){cameraPending=!!scene;return;}
    if(shutter&&!shutter.hit.valid())endShutter(false,false);
    if(dial){
      if(!dial.pick.valid()||dirty||cameraPending)endDial(false,false);
      else if(q.paramsExact.a!==dial.raw){const s=C.commit(dial.base,{a:dial.raw});if(!s.ok)endDial(false,false);else{q=s.solution;sync();}}
    }
    if(drag?.rail&&!railValid(drag))stop();
    if(drag?.next!==undefined){
      const next=drag.next;delete drag.next;dragTo(drag,next,true);
    }
    if(!renderProjection()){cameraPending=!!scene;return;}
    if(!scene){drawDiagram();return;}
    try{
      if(scene.render({solution:q,camera,view,rays,showFoci:theory,projectionRevision,shutterDown:!!shutter,targetKind})===true&&
         scene.hasPresented?.(q,projectionRevision,view,targetKind)===true){
        cameraPending=false;markPresented();
      }else cameraPending=true;
      if(drag?.rail&&!railValid(drag))stop();
      if(shutter&&!shutter.hit.valid())endShutter(false,true);
      // A post-render dial cancellation may roll the parameters and texture
      // back. That state needs its own actual presentation before capture.
      if(dial&&!dial.pick.valid()){endDial(false,true);renderProjection();presented=null;}
    }
    catch(_){stop();try{scene.destroy();}catch(__){}scene=null;view='side';sync();drawDiagram();}
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint);}
  function presentCamera(){cameraPending=!!scene;queue();}
  function setFields(){for(const k of fields)el(k+'-exact').value=q.paramsExact[k];el('target').value=targetKind;}
  function clearError(){el('error').hidden=true;text('error','');for(const k of fields)el(k+'-exact').removeAttribute('aria-invalid');}
  function apply(values,full=false,inFrame=false,nextTargetKind=targetKind){
    if(!P.targets.includes(nextTargetKind)){el('error').hidden=false;text('error','未知物标，上一组保持不变。');return false;}
    const next=C.commit(q,values);
    if(!next?.ok){
      el('error').hidden=false;text('error',next?.message||'参数超出模型范围，上一组保持不变。');
      if(fields.includes(next?.field)){el(next.field+'-exact').setAttribute('aria-invalid','true');el(next.field+'-exact').focus();}
      return false;
    }
    if(shutter)endShutter(false,false);
    q=next.solution;targetKind=nextTargetKind;dirty=false;clearError();setFields();
    text('params-note',full?'已应用。':'');sync();if(!inFrame)queue();return true;
  }
  function update(key,val){
    if(dirty||!Number.isFinite(val))return;
    const n=quickValue(clamp(val,C.limits[key][0],C.limits[key][1]));
    if(q.paramsExact[key]===String(n))return;
    apply({[key]:String(n)});
  }
  function stepByTenth(key,dir){
    if(dirty)return;
    if(dial||drag?.key===key)stop();
    const value=C.nextMark(q,key,dir);
    if(value!==null&&value!==q.paramsExact[key])apply({[key]:value});
  }
  function presetSubject(value){
    if(dial||drag?.key==='u')stop();
    update('u',value);
  }
  function look(next){
    stop();if(camera.railFocus){const {railFocus,...base}=camera;camera=base;}
    view=scene?next:'side';sync();presentCamera();
  }
  function rotate(dx,dy){if(drag||dial||shutter)stop();camera=B.turn(camera,dx,dy);sync();presentCamera();}
  function zoom(k){
    if(drag||dial||shutter)stop();
    const focus=camera.railFocus;
    if(focus){
      if(pageAway||document.hidden||!scene||view!=='orbit'||!Number.isFinite(k)||k<=0)return;
      const scale=clamp(focus.scale/k,focus.minScale,focus.startScale);
      if(scale>=focus.startScale){const {railFocus,...base}=camera;camera=base;}
      else camera={...camera,railFocus:{...focus,scale}};
    }else camera=O.magnify(camera,k);
    presentCamera();
  }
  function point(e){return {x:e.clientX,y:e.clientY};}
  function svgDelta(a,b){
    const mat=diagram.getScreenCTM?.();
    // Screen CSS may scale or rotate the SVG; only the image of its
    // horizontal ruler contributes to the motion in physical centimetres.
    const x=10.75*mat?.a,y=10.75*(mat?.b??0),d=x*x+y*y;
    return d>.001?((b.x-a.x)*x+(b.y-a.y)*y)/d:null;
  }
  function displacement(p,d){
    const o=d.origin,delta=d.rail?d.rail.delta(o.x,o.y,p.x,p.y):
      scene?scene.railDelta?.(o.x,o.y,p.x,p.y):svgDelta(o,p);
    if(!Number.isFinite(delta))return undefined;
    if(Math.abs(delta)<.05)return d.raw; // zero axial travel preserves the exact setting
    const n=d.value+(d.key==='u'?-delta:delta);
    return String(quickValue(clamp(n,...C.limits[d.key])));
  }
  const railRect=()=>{const r=viewport.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
  function railValid(d){
    if(dirty||cameraPending||document.hidden||viewport.hidden||scene!==d.stage||view!==d.view||
      q!==d.expected||!viewport.hasPointerCapture(d.id))return false;
    const bounds=railRect();
    return d.bounds.every((v,i)=>v===bounds[i])&&d.rail.valid();
  }
  function railEvent(d,e,up=false){
    return railValid(d)&&e.isPrimary===true&&e.pointerType===d.pointerType&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
      Number.isFinite(e.timeStamp)&&e.timeStamp>=d.stamp&&[e.clientX,e.clientY].every(Number.isFinite)&&
      (up?e.buttons===0&&e.button===0:e.buttons===1&&[-1,0].includes(e.button));
  }
  // This only distinguishes a short press on the actual target from the
  // original carriage drag. It cannot apply a parameter or sign a photo.
  function inspectTargetTap(d,e,up=false){
    if(!d.targetTap)return;
    if(e.timeStamp-d.targetTap.started>700){d.targetTap=null;return;}
    let points;try{points=e.getCoalescedEvents?.()??[];}catch(_){d.targetTap=null;return;}
    if(!Array.isArray(points)){d.targetTap=null;return;}
    let stamp=d.stamp;
    for(const [i,p] of [...points,e].entries()){
      const release=up&&(i===points.length||i===points.length-1&&p?.timeStamp===e.timeStamp&&
        p.clientX===e.clientX&&p.clientY===e.clientY&&p.buttons===0&&p.button===0);
      if(!p||p.pointerId!==d.id||p.pointerType!==d.pointerType||p.isPrimary!==true||
        p.ctrlKey||p.altKey||p.metaKey||![p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)||
        p.timeStamp<stamp||p.timeStamp>e.timeStamp||
        (release?p.buttons!==0||p.button!==0:p.buttons!==1||![-1,0].includes(p.button))||
        Math.hypot(p.clientX-d.origin.x,p.clientY-d.origin.y)>(d.pointerType==='touch'?8:4)){
        d.targetTap=null;return;
      }
      // Even subpixel axial travel can be a real change on a long ruler.
      if(displacement(point(p),d)!==d.raw){d.targetTap=null;return;}
      stamp=p.timeStamp;
    }
  }
  function openTargetChooser(){
    const field=el('target'),fold=field.closest('details');
    if(!fold)return;
    fold.open=true;field.focus();
  }
  function dragTo(d,raw,inFrame=false){
    if(d.rail&&!railValid(d))return;
    if(!dirty&&raw!==undefined&&raw!==q.paramsExact[d.key]&&apply({[d.key]:raw},false,inFrame)&&d.rail)d.expected=q;
  }
  function endDial(keep=false,repaint=true){
    const h=dial;if(!h)return;dial=null;h.pick.release();
    if(!keep)q=h.base;else setFields();
    delete lab.dataset.grip;viewport.classList.remove('active');try{if(viewport.hasPointerCapture(h.id))viewport.releasePointerCapture(h.id);}catch(_){}
    sync();if(repaint)queue();
  }
  function beginDial(e,p){
    if(!scene||(view!=='orbit'&&view!=='pupil')||dirty||cameraPending||fingers.size||!e.isPrimary||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||
      !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return false;
    const pick=scene.apertureGrip?.(q,p.x,p.y);if(!pick)return false;
    try{viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture(e.pointerId))return false;}catch(_){return false;}
    if(!pick.acquire()){try{viewport.releasePointerCapture(e.pointerId);}catch(_){}return false;}
    dial={id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,p,base:q,raw:q.paramsExact.a,pick,moved:false,at:pick.first,arc:0};
    lab.dataset.grip='a';viewport.classList.add('active');viewport.focus({preventScroll:true});sync();e.preventDefault();return true;
  }
  function moveDial(e,up){
    const h=dial;if(!h||e.pointerId!==h.id)return;
    if(dirty||cameraPending||!h.pick.valid()||!e.isPrimary||e.pointerType!==h.kind||!viewport.hasPointerCapture(h.id)||e.ctrlKey||e.metaKey||e.altKey||
      !Number.isFinite(e.timeStamp)||e.timeStamp<h.stamp||(up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))){endDial();return;}
    // Continue along this hand's actual angular path, rather than choosing
    // a new shortest route from the initial copper grip after ±π. Preserve
    // the absolute working arc and exact return-to-origin, including beyond
    // a stop; intermediate gestures are not separately painted or recorded.
    let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){endDial();return;}
    if(!Array.isArray(history)){endDial();return;}
    let stamp=h.stamp;
    for(let i=0;i<history.length;i++){
      const s=history[i],lastRelease=up&&i===history.length-1&&s?.timeStamp===e.timeStamp&&
        s.clientX===e.clientX&&s.clientY===e.clientY&&s.button===0&&s.buttons===0;
      if(!s||s.pointerId!==h.id||s.pointerType!==h.kind||s.isPrimary!==true||s.ctrlKey||s.metaKey||s.altKey||
        ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>e.timeStamp||
        (!lastRelease&&(s.buttons!==1||![-1,0].includes(s.button)))){endDial();return;}
      stamp=s.timeStamp;
    }
    const principal=x=>Math.atan2(Math.sin(x),Math.cos(x));
    let {at,arc,moved}=h;
    for(const s of [...history,e]){
      const next=h.pick.at(s.clientX,s.clientY);if(next===null){endDial();return;}
      arc+=principal(next-at);at=next;
      moved=moved||Math.hypot(s.clientX-h.p.x,s.clientY-h.p.y)>=(h.kind==='touch'?2.3:1);
    }
    // Reuse the old exact principal-angle calculation on its original
    // branch; only the witnessed winding count changes the displacement.
    const relative=principal(at-h.pick.first),turns=Math.round((arc-relative)/(2*Math.PI));
    Object.assign(h,{at,arc,moved,stamp:e.timeStamp});
    if(moved){
      const d=(relative+turns*2*Math.PI)*h.pick.cmPerRadian;
      h.raw=Math.abs(d)<.005?h.base.paramsExact.a:String(Math.round(clamp(h.base.a+d,...C.limits.a)*100)/100);
    }
    e.preventDefault();
    if(up){if(frame)cancelAnimationFrame(frame);paint();if(dial===h)endDial(h.pick.valid());}else queue();
  }
  function endShutter(save=false,repaint=true){
    const h=shutter;if(!h)return;shutter=null;delete lab.dataset.grip;
    try{if(viewport.hasPointerCapture(h.id))viewport.releasePointerCapture(h.id);}catch(_){}
    viewport.classList.remove('active');sync();if(save&&snapshot())text('gesture','已记录全幅');if(repaint)queue();
  }
  function pressShutter(e,p){
    if(!scene||dirty||dial||drag||fingers.size||cameraPending||document.hidden||!e.isPrimary||e.buttons!==1||e.ctrlKey||e.altKey||e.metaKey||
       !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return false;
    const hit=scene.shutterGrip?.(q,p.x,p.y);if(!hit)return false;
    try{viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
    shutter={id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,p,hit,base:q};
    lab.dataset.grip='shutter';viewport.classList.add('active');viewport.focus({preventScroll:true});sync();queue();e.preventDefault();return true;
  }
  function handleShutter(e,up=false){
    const h=shutter;if(!h||h.id!==e.pointerId)return;
    const d=Math.hypot(e.clientX-h.p.x,e.clientY-h.p.y);
    if(!Number.isFinite(d)||d>(h.kind==='touch'?9:5)||q!==h.base||dirty||cameraPending||!h.hit.valid()||!e.isPrimary||e.ctrlKey||e.altKey||e.metaKey||
       h.kind!==e.pointerType||!viewport.hasPointerCapture(h.id)||!Number.isFinite(e.timeStamp)||e.timeStamp<h.stamp||
       (up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))){endShutter();return;}
    h.stamp=e.timeStamp;e.preventDefault();if(!up)return;
    // Refresh the presented sensor/pose even on a rapid click; a lost or
    // undrawn frame cannot sign a photograph. A stationary finger stays on
    // the same real button as it sinks, including along its thin silhouette.
    if(frame)cancelAnimationFrame(frame);paint();
    if(shutter===h)endShutter(h.hit.valid()&&(d<1||h.hit.over(e.clientX,e.clientY)));
  }
  function start(e){
    if(pageAway||document.hidden)return;
    if(shutter){if(e.pointerId!==shutter.id)endShutter();return;}
    if(dial){if(e.pointerId!==dial.id)endDial();return;}
    if(drag?.targetTap&&e.pointerId!==drag.id)drag.targetTap=null;
    if(e.button!==0||drag||fingers.size>=2)return;
    if(pressShutter(e,point(e))||beginDial(e,point(e)))return;
    // An old rendered camera must not grant a new physical rail grab after
    // a view change. A second contact can still join an ongoing orbit.
    if(scene&&cameraPending&&!fingers.size){queue();return;}
    const p=point(e),rail=scene&&!dirty&&!fingers.size?scene.railGrip?.(q,p.x,p.y):null,
      key=dirty?null:scene?rail?.key:e.target.closest?.('[data-drag]')?.dataset.drag;
    if(key==='u'||key==='s'){
      if(rail){
        if(e.isPrimary!==true||e.buttons!==1||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||
          ![p.x,p.y].every(Number.isFinite)||e.ctrlKey||e.metaKey||e.altKey||document.hidden)return;
        try{viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture(e.pointerId))return;}catch(_){return;}
        if(!rail.acquire()){try{viewport.releasePointerCapture(e.pointerId);}catch(_){}return;}
      }
      drag={id:e.pointerId,key,origin:p,value:q[key],raw:q.paramsExact[key],
        ...(rail?{rail,stage:scene,view,expected:q,pointerType:e.pointerType,stamp:e.timeStamp,bounds:railRect()}: {})};lab.dataset.grip=key;
      if(rail&&key==='u'){
        const face=scene.targetAt?.(q,projectionRevision,targetKind,p.x,p.y);
        if(face)drag.targetTap={face,base:q,kind:targetKind,started:e.timeStamp};
      }
    }else if(scene&&view==='orbit')fingers.set(e.pointerId,p);
    else return;
    viewport.focus({preventScroll:true});if(!rail||!drag)try{viewport.setPointerCapture(e.pointerId);}catch(_){}
    viewport.classList.add('active');e.preventDefault();
  }
  function move(e){
    if(shutter){handleShutter(e);return;}
    if(dial){moveDial(e,false);return;}
    const p=point(e);
    if(drag?.id===e.pointerId){
      if(drag.rail){if(!railEvent(drag,e)){stop();return;}inspectTargetTap(drag,e);drag.stamp=e.timeStamp;}
      drag.next=displacement(p,drag);queue();e.preventDefault();return;
    }
    if(!fingers.has(e.pointerId))return;
    const before=fingers.get(e.pointerId), second=[...fingers].find(([id])=>id!==e.pointerId)?.[1];
    if(second){const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);if(d(before,second)>2)zoom(d(p,second)/d(before,second));}
    else rotate((p.x-before.x)*.5,(before.y-p.y)*.36);
    fingers.set(e.pointerId,p);e.preventDefault();
  }
  function stop(e){
    if(shutter){
      if(!e||e.pointerId===shutter.id){if(e?.type==='pointerup')handleShutter(e,true);
        else if(e?.type!=='lostpointercapture'||!viewport.hasPointerCapture(shutter.id))endShutter();}
      return;
    }
    if(dial){
      if(!e||e.pointerId===dial.id){
        if(e?.type==='pointerup')moveDial(e,true);
        else if(e?.type!=='lostpointercapture'||!viewport.hasPointerCapture(dial.id))endDial();
      }return;
    }
    const release=e?[(drag?.id===e.pointerId||fingers.has(e.pointerId))?e.pointerId:null]:[drag?.id,...fingers.keys()];
    let chooseTarget=false;
    if(drag&&(!e||drag.id===e.pointerId)){
      if(drag.rail&&e?.type==='lostpointercapture'&&viewport.hasPointerCapture(drag.id))return;
      if(e?.type==='pointerup'&&(!drag.rail||railEvent(drag,e,true))){
        inspectTargetTap(drag,e,true);
        dragTo(drag,displacement(point(e),drag));
        const tap=drag.targetTap;
        chooseTarget=!!(tap&&tap.base===q&&tap.kind===targetKind&&captureReady()&&
          scene.targetAt?.(q,projectionRevision,targetKind,e.clientX,e.clientY)===tap.face);
      }
      if(drag.rail)drag.rail.release();else scene?.endDrag?.();
      drag=null;delete lab.dataset.grip;queue();
    }
    if(e)fingers.delete(e.pointerId);else fingers.clear();
    for(const id of new Set(release))if(id!=null){
      try{if(viewport.hasPointerCapture?.(id))viewport.releasePointerCapture(id);}catch(_){}
    }
    if(!drag&&!fingers.size)viewport.classList.remove('active');
    if(chooseTarget)openTargetChooser();
  }
  function redrawNotes(){
    const evidence=el('aperture-evidence');
    E.render?.(evidence,{solution:q,records:captured,showTheory:theory});
    // The comparison is tied to the exact two stored photographs, not
    // whichever pictures happen to be last or share rounded captions.
    const pair=evidence.querySelector('[data-camera-aperture-comparison]');
    const small=pair?Number(pair.dataset.cameraCompareSmall):-1,large=pair?Number(pair.dataset.cameraCompareLarge):-1;
    captured.forEach((record,index)=>{
      const mark=index===small?'① ':index===large?'② ':'',caption=record.node.querySelector('figcaption');
      if(mark)record.node.setAttribute('data-camera-aperture-pair',index===small?'small':'large');
      else record.node.removeAttribute('data-camera-aperture-pair');
      const text=mark+E.caption(record.solution,record.targetKind);
      if(caption&&caption.textContent!==text)caption.textContent=text;
    });
  }
  function captureReady(){
    const visible=scene?canvas:diagram,box=visible.getBoundingClientRect?.();
    return !pageAway&&!document.hidden&&!visible.hidden&&box?.width>0&&box?.height>0&&
      presented?.solution===q&&presented.revision===projectionRevision&&
      presented.mode===view&&presented.stage===scene&&presented.targetKind===targetKind&&
      (!scene||!cameraPending&&scene.hasPresented?.(q,projectionRevision,view,targetKind)===true);
  }
  function snapshot(){
    if(dirty||dial||shutter||drag||pageAway||document.hidden)return;
    // The button must sign the same actual receiver as the physical shutter.
    // Numeric controls can commit a new solution between rendered frames.
    // Flush that frame (including the fallback diagram) before copying its
    // native full sensor texture; never publish a new photograph over an
    // unrendered, hidden or failed optical setup.
    if(frame||!captureReady()){
      if(frame)cancelAnimationFrame(frame);
      paint();
    }
    if(dirty||dial||shutter||drag||!captureReady()){
      text('capture-status','当前视图尚未完成，请稍后重试。');return;
    }
    const pic=document.createElement('canvas');pic.width=pic.height=112;
    pic.getContext('2d').drawImage(sensor,0,0,112,112);pic.setAttribute('aria-hidden','true');
    const container=document.createElement('figure');container.className='shot';container.dataset.cameraTarget=targetKind;
    const cap=document.createElement('figcaption');cap.textContent=E.caption(q,targetKind);
    cap.title=fields.map(k=>k+'='+q.paramsExact[k]+' cm').join('；')+(targetKind==='arrow'?'；物标：上箭靶':'');
    container.append(pic,cap);captured.push({node:container,solution:q,targetKind});if(captured.length>6)captured.shift();
    el('snapshots').replaceChildren(...captured.map(r=>r.node));el('log').hidden=false;redrawNotes();text('capture-status',magnify?'已记录全幅。':'已记录这一组调焦画面。');return true;
  }
  for(const k of ['orbit','side','pupil','rear'])el(k).addEventListener('click',()=>{
    look(k);if(k==='pupil')viewport.focus({preventScroll:true});
  });
  el('reset').addEventListener('click',()=>{camera={...START};look('orbit');});
  el('yaw').addEventListener('click',()=>rotate(15,0));el('pitch').addEventListener('click',()=>rotate(0,15));
  for(const k of fields)el(k+'-exact').addEventListener('input',()=>{
    stop();dirty=true;clearError();text('params-note','参数尚未应用。');sync();
  });
  el('target').addEventListener('change',()=>{
    stop();dirty=true;clearError();text('params-note','物标尚未应用。');sync();
  });
  el('custom-form').addEventListener('submit',e=>{
    e.preventDefault();if(dial)endDial();apply(Object.fromEntries(fields.map(k=>[k,el(k+'-exact').value])),true,false,el('target').value);
  });
  el('classroom').addEventListener('click',()=>{stop();apply(C.defaults,true,false,'r');text('params-note','已恢复课堂起点；手记保留。');});
  for(const k of ['u','s'])el(k).addEventListener('input',e=>{if(drag||dial)stop();update(k,e.target.valueAsNumber);});
  el('far').addEventListener('click',()=>presetSubject(30));el('near').addEventListener('click',()=>presetSubject(12));
  el('s-minus').addEventListener('click',()=>stepByTenth('s',-1));el('s-plus').addEventListener('click',()=>stepByTenth('s',1));
  el('rays').addEventListener('change',e=>{rays=e.target.checked;queue();});
  el('theory').addEventListener('click',()=>{theory=!theory;sync();queue();});
  el('capture').addEventListener('click',snapshot);
  el('magnify').addEventListener('click',()=>{
    magnify=!magnify;el('magnify').setAttribute('aria-pressed',String(magnify));
    photo.setAttribute('aria-label',photoLabel());
    text('magnify',magnify?'看全幅':'放大 2×');
    text('capture',magnify?'记录全幅':'记录当前画面');queue();
  });
  el('clear-log').addEventListener('click',()=>{if(shutter)endShutter();captured=[];el('snapshots').replaceChildren();el('aperture-evidence').replaceChildren();el('log').hidden=true;el('capture').focus();});
  el('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('status','当前浏览器不允许页面内全屏，仍可正常操作教具。');}});
  el('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{stop();el('exit-full').hidden=!document.fullscreenElement;presentCamera();if(!document.fullscreenElement)el('fullscreen').focus({preventScroll:true});});
  viewport.addEventListener('pointerdown',start);viewport.addEventListener('pointermove',move);
  for(const k of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(k,stop);
  window.addEventListener('blur',()=>stop());
  viewport.addEventListener('keydown',e=>{
    if(shutter){endShutter();if(e.key==='Escape'){e.preventDefault();return;}}
    // Side-view carriages also own a real grip. Escape cancels its pending
    // travel without turning the orbit or undoing an already shown position.
    if(drag?.rail&&e.key==='Escape'&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){stop();e.preventDefault();return;}
    if(view==='pupil'&&scene&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing){
      if(e.key==='Escape'){
        if(dial)endDial();else look('orbit');
        e.preventDefault();return;
      }
      const dir={ArrowDown:-1,ArrowLeft:-1,ArrowRight:1,ArrowUp:1}[e.key];
      if(dir&&!dirty&&!dial&&!shutter){stepByTenth('a',dir);e.preventDefault();}
      return;
    }
    if(view!=='orbit'||!scene||e.altKey||e.ctrlKey||e.metaKey)return;
    if(dial&&e.key==='Escape'){endDial();e.preventDefault();return;}
    if(drag||dial)stop();
    const direction={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
    if(direction)rotate(...direction);else if(e.key==='Home'){camera={...START};sync();presentCamera();}else if(e.key==='+')zoom(1.18);else if(e.key==='-')zoom(1/1.18);else return;e.preventDefault();
  });
  viewport.addEventListener('wheel',e=>{
    if(document.activeElement!==viewport||!scene||view!=='orbit'||e.ctrlKey||drag)return;
    e.preventDefault();const k=Math.exp(-clamp(e.deltaY,-180,180)*.002);
    if(k>1&&!camera.railFocus&&!pageAway&&!document.hidden&&!cameraPending&&!dial&&!shutter&&!fingers.size){
      const focus=scene.railFocusAt?.(q,projectionRevision,e.clientX,e.clientY);
      if(focus)camera={...camera,railFocus:focus};
    }
    zoom(k);
  },{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stop();if(scene)parked={scene,view};scene=null;view='side';sync();queue();
  });
  canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(()=>{
    if(!parked)return;
    stop();({scene,view}=parked);parked=null;projectionRevision++;sync();presentCamera();
  }));
  function parkObservation(){presented=null;cameraPending=!!scene;if(drag?.rail)stop();if(dial)endDial();if(shutter)endShutter();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)parkObservation();else if(!pageAway)presentCamera();});
  window.addEventListener('pagehide',()=>{pageAway=true;parkObservation();});
  window.addEventListener('pageshow',()=>{pageAway=false;if(!document.hidden)presentCamera();});
  new ResizeObserver(()=>{if(drag||dial||shutter)stop();presentCamera();}).observe(viewport);setFields();sync();queue();
})();
