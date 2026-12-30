(()=>{
'use strict';
const $=id=>document.getElementById('pressure-'+id), C=globalThis.PressureCore, O=globalThis.BuoyancyOrbit;
if(!C||!O)return;
const keys=['rho','g','level','aHeight','bHeight','aAngle','bAngle'], frame=$('viewport'), canvas=$('canvas'), data=$('evidence'), opts=$('model');
const startView=()=>({azimuth:347,elevation:31});
const liquidControls=[['live-level','level','cm'],['live-rho','rho','kg/m³']];
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6,useGrouping:false});
const qty=(value,units)=>Number.isFinite(value)?(value>0&&Number(fmt.format(value))===0?'<0.000001':fmt.format(value))+' '+units:'—';
const announce=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t;};
const defaults=()=>Object.fromEntries(keys.map(k=>[k,String(C.defaults[k])]));
const candidate=()=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
let stage=null,parkedStage=null,epoch=0,raw=defaults(),result=C.solve(raw),camera=startView(),scale=1,view='orbit',dirty=false,selected=null,drawn='',theoryDrawn='',queued=0,drag=null,history=[],receiptKey=null;
const pointers=new Map();
let frameX=0,frameY=0;
const cameraRig=()=>frameX||frameY?{...camera,zoom:scale,frameX,frameY}:{...camera,zoom:scale};
const fullFraming=()=>{scale=1;frameX=frameY=0;};
let projectedFrame=null,pendingDatum=null,observedResult=null,vesselShape='rectangular';
const precision=$('precision'),vesselChoice=$('vessel');
try{stage=globalThis.PressureStage?.create(canvas)??null;}catch(_){}
function notice(text,error=false,visible=false){
  const el=$('status');el.dataset.error=String(error);el.dataset.show=String(error||visible);
  el.hidden=!text;announce('status',text);
}
function valuePa(p,id,theory=false){
  const q=theory?p.physicalPa:p.readingPa;
  return result.precision?.rangeRelation?.[id]==='below'&&Number(fmt.format(q))===C.rangePa
    ?'＜'+C.rangePa+' Pa':qty(q,'Pa');
}
function showProbe(id,p){
  $(id+'Read').dataset.state=p.status;
  announce(id+'Read',p.status==='dry'?'取压点未浸液':p.status==='overrange'?'超量程':valuePa(p,id));
  const depth=p.status==='dry'?'膜取压点高于液面':p.status==='surface'?'在液面 · 深度 0 cm':'当前液面下 '+qty(p.depth,'cm');
  announce(id+'Depth',depth+(drag?.turn?.id===id?' · 朝向 '+p.angle+'°':''));
}
const measurable=p=>p.status==='reading'||p.status==='surface';
function observableResult(){
  const surface=view==='front'||!stage?data:canvas,q=surface.getBoundingClientRect(),v=frame.getBoundingClientRect();
  return !document.hidden&&!surface.hidden&&q.width>=30&&q.height>=30&&v.width>=30&&v.height>=30;
}
function vesselEvidence(){
  if(!observableResult())return false;
  if(view==='front'||!stage){const css=globalThis.getComputedStyle?.(data);return data.isConnected!==false&&css?.display!=='none'&&css?.visibility!=='hidden'&&css?.opacity!=='0'&&
    globalThis.PressureEvidence?.shapeObservation?.(data,result,vesselShape,opts.open)===true;}
  return presented()&&projectedFrame?.shape===vesselShape&&stage.hasVesselObservation?.(result,vesselShape)===true;
}
function vesselReady(allowClosed=false){
  return !!(vesselChoice&&(allowClosed||precision?.open)&&!dirty&&!drag&&!pointers.size&&!pendingDatum&&!queued&&
    observedResult===result&&vesselEvidence());
}
function syncVesselChoice(){
  if(!vesselChoice)return;
  vesselChoice.value=vesselShape;vesselChoice.disabled=!vesselReady();
}
const canRecord=()=>!dirty&&drag?.kind!=='probe'&&!pendingDatum&&observedResult===result&&observableResult()&&
  (view==='front'||!stage||!stage.contextLost?.())&&Object.values(result.probes).every(measurable)&&
  (vesselShape==='rectangular'||vesselEvidence());
const recordKey=()=>C.observationKey(result.params)+(vesselShape==='tapered'?'|vessel:tapered':'');

function sync(){for(const k of keys)$(k).value=raw[k];}
function panel(){
  const {a,b}=result.probes;
  showProbe('a',a);showProbe('b',b);
  const savable=canRecord();syncVesselChoice();
  $('save').disabled=!savable;$('equal').disabled=dirty||Boolean(drag);$('revert').disabled=!dirty;
  // The nearby receipt only describes the exact pair that was explicitly saved.
  if(receiptKey!==null&&(!savable||receiptKey!==recordKey())){receiptKey=null;announce('log-note','');}
  for(const [id,k,u] of liquidControls){
    const quick=$(id);if(!quick)continue;
    const applied=qty(result.params[k],u);
    quick.disabled=dirty||drag?.kind==='probe';quick.value=String(result.params[k]);
    quick.setAttribute('aria-valuetext',applied);announce(id+'-value',applied);
  }

  if(opts.open){
    const calc=(p,id)=>p.status==='dry'?'取压点未浸液':p.status==='overrange'?(Number(fmt.format(p.physicalPa))<=C.rangePa?'大于 '+C.rangePa+' Pa':qty(p.physicalPa,'Pa'))+'（理论值，表超量程）':valuePa(p,id,true);
    announce('theory','表压 p = ρgh（h 是取压点到水面的竖直距离，以米计）。甲 '+calc(a,'a')+'；乙 '+calc(b,'b')+'。');
  }else announce('theory','');
}
function brush(){
  queued=0;projectedFrame=null;
  const focus=document.activeElement;let painted=false;
  const front=view==='front'||!stage;
  canvas.hidden=front;data.hidden=!front;if(front)data.removeAttribute('hidden');else data.setAttribute('hidden','');frame.dataset.view=front?'data':'scene';
  $('orbit').disabled=!stage;$('view-reset').disabled=!stage;
  const sightButton=$('sight');if(sightButton){sightButton.hidden=front;sightButton.disabled=front;}
  $('orbit').setAttribute('aria-pressed',String(!front));$('front').setAttribute('aria-pressed',String(front));
  const angles=O.angles(camera);
  $('angle').dataset.notice=String(!stage&&view==='orbit');
  announce('angle',front?(view==='orbit'?'暂用剖面':'剖面数据'):Math.round(angles.azimuth)%360+'° · 俯仰 '+Math.round(angles.elevation)+'°');
  announce('view-help',!stage?'剖面数据可完成本实验，数值输入仍可用。':front?'底高从槽底起量，液下深度从当前液面起量。':'拖握柄升降，拖探头改朝向，拖深度尺零标调液面。点实体刻度或按 R 平视读尺；滚轮或双指对准仪表放大，放大后可用 WASD 平移。');
  if(!stage&&(focus===$('orbit')||focus===$('view-reset')))frame.focus?.({preventScroll:true});
  if(front){
    const dataKey=JSON.stringify(result)+'|'+String(opts.open)+'|'+frame.clientWidth+'x'+frame.clientHeight+'|'+vesselShape;
    if(drawn!==dataKey||((precision?.open===true||vesselShape==='tapered')&&globalThis.PressureEvidence?.shapeObservation?.(data,result,vesselShape,opts.open)!==true)){
      drawn=dataKey;globalThis.PressureEvidence?.render(data,{result,showTheory:opts.open,shape:vesselShape});}
    painted=vesselShape==='rectangular'||globalThis.PressureEvidence?.shapeObservation?.(data,result,vesselShape,opts.open)===true;
  }else{
    const projection={stage,result,camera,scale,frameX,frameY,selected,shape:vesselShape,width:frame.clientWidth,height:frame.clientHeight};
    try{
      if(stage.render({result,camera:cameraRig(),view:'orbit',selected,vesselShape,shapeProof:precision?.open===true||vesselShape==='tapered'})!==false){
        projectedFrame=projection;painted=vesselShape==='rectangular'||stage.hasVesselObservation?.(result,vesselShape)===true;
      }
    }catch(_){fallback();}
  }
  const theoryKey=opts.open?JSON.stringify(result)+'|'+frame.clientWidth:'';
  if(theoryKey!==theoryDrawn){theoryDrawn=theoryKey;if(theoryKey)globalThis.PressureTrend?.render($('trend'),{result});}
  // A record belongs to the parameter pair actually presented, not merely the labels queued for it.
  const nextObserved=painted&&observableResult()?result:null,changedObservation=observedResult!==nextObserved,
    clearedDatum=Boolean(pendingDatum&&nextObserved);
  observedResult=nextObserved;
  if(clearedDatum)pendingDatum=null;
  if(changedObservation||clearedDatum||$('save').disabled===canRecord())panel();
  syncVesselChoice();
}
function queue(){if(!queued){if(vesselChoice)vesselChoice.disabled=true;queued=requestAnimationFrame(brush);}}
function fallback(){if(!stage)return;try{stage.destroy();}catch(_){}stage=null;discardPointers();finish(true);drawn='';queue();}
function applyInputs(input,{reset=false,soft=false}={}){
  const next=C.solve(input);
  if(!next.ok){
    if(soft)return false;
    for(const k of keys)$(k).removeAttribute('aria-invalid');
    if(keys.includes(next.field)){$(next.field).setAttribute('aria-invalid','true');$(next.field).focus();}
    dirty=true;notice((next.message||'请核对参数。')+' 未应用，仍显示上一组。',true);panel();return false;
  }
  raw={...input};result=next;dirty=false;
  if(reset)sync();
  if(!soft){for(const k of keys)$(k).removeAttribute('aria-invalid');
    notice('');
  }
  panel();queue();return true;
}
$('form').addEventListener('submit',e=>{e.preventDefault();if(!drag)applyInputs(candidate());});
for(const k of keys)$(k).addEventListener('input',()=>{
  const edited=$(k).value;
  if(drag){discardPointers();finish(true);$(k).value=edited;}
  dirty=true;$(k).removeAttribute('aria-invalid');notice('参数未应用。',false,true);panel();
});
for(const [id,k] of liquidControls)$(id)?.addEventListener('input',()=>{
  if(dirty||drag?.kind==='probe'){panel();return;}
  if(applyInputs({...raw,[k]:$(id).value},{reset:true,soft:true}))notice('');
  else panel();
});
$('revert').addEventListener('click',()=>applyInputs(raw,{reset:true}));
function chooseVessel(next,allowClosed=false){
  if(!['rectangular','tapered'].includes(next)||!vesselReady(allowClosed)){syncVesselChoice();return false;}
  const old=vesselShape;if(next===old){syncVesselChoice();return true;}
  let ok=false;
  if(view==='front'||!stage){
    const E=globalThis.PressureEvidence;
    try{E?.render(data,{result,showTheory:opts.open,shape:next});
      ok=E?.shapeObservation?.(data,result,next,opts.open)===true;
    }catch(_){}
    if(!ok)try{E?.render(data,{result,showTheory:opts.open,shape:old});}catch(_){}
  }else{
    try{ok=stage.changeVesselShape?.(next,{result,camera:cameraRig(),view:'orbit',selected})===true;}catch(_){}
  }
  if(!ok){observedResult=null;drawn='';notice('当前容器未换成功，保留原容器与读数。回到完整视图后可重试。',true);panel();queue();return false;}
  vesselShape=next;observedResult=null;drawn='';receiptKey=null;announce('log-note','');
  notice('容器已更换，液面高度与原参数保留。',false,true);panel();queue();return true;
}
vesselChoice?.addEventListener('change',e=>{if(e.defaultPrevented||vesselChoice.disabled){syncVesselChoice();return;}const next=vesselChoice.value;chooseVessel(next);});
precision?.addEventListener('toggle',()=>{syncVesselChoice();queue();});
$('default').addEventListener('click',()=>{
  if(drag)return;
  const restore=vesselShape!=='rectangular'&&!chooseVessel('rectangular',true);
  applyInputs(defaults(),{reset:true});
  if(restore)notice('参数已复位；容器仍为梯形槽，可在完整视图换回。',false,true);
});
$('equal').addEventListener('click',()=>{
 if(!dirty&&!drag&&applyInputs({...raw,bHeight:raw.aHeight},{reset:true}))
   notice('乙已移到甲的高度。');
});
opts.addEventListener('toggle',()=>{panel();queue();});
function journal(){
  const body=$('records');body.replaceChildren();
  for(const row of history){
    const tr=document.createElement('tr');for(const entry of row.cells){const td=document.createElement('td');td.textContent=entry;tr.append(td);}body.append(tr);
  }
}
$('save').addEventListener('click',()=>{
  if(!canRecord()){if(stage?.contextLost?.())panel();return;}
  const {a,b}=result.probes;
  const key=recordKey();
  receiptKey=key;
  if(history.some(item=>item.key===key)){announce('log-note','这一组已经记录。');return;}
  const text=(id,k,u)=>raw[id+k]+' '+u;
  history.unshift({key,cells:[raw.level+' cm / '+raw.rho+' kg/m³ / '+raw.g+' m/s²'+(vesselShape==='tapered'?' / 梯形槽':'') ,
    text('a','Height','cm')+' / '+text('a','Angle','°'),qty(a.depth,'cm')+' / '+valuePa(a,'a'),
    text('b','Height','cm')+' / '+text('b','Angle','°'),qty(b.depth,'cm')+' / '+valuePa(b,'b')]});
  const evicted=history.length>12;
  if(evicted)history.pop();journal();announce('log-note',evicted?'已记录这组读数，已替换最早一组（仅保留最近12组）。':'已记录这组读数。');
});
// For an orthographic camera the projected point maps as n = zoom*u + shift.
 // Keep the surface under the wheel, or under the moving midpoint of a pinch.
 // Clamp the crop inside the original frame: zooming all the way out always
 // restores the full bench, with no extra rays, matrices or animation loop.
function zoom(f,from=null,to=from){
  if(!Number.isFinite(f)||!(f>0))return;
  const next=clamp(scale*f,.76,2.4),ratio=next/scale,limit=Math.max(0,next-1);
  let ax=0,ay=0,bx=0,by=0;
  if(from&&to){
    const r=frame.getBoundingClientRect();
    if(!(r.width>0&&r.height>0))return;
    const unit=(v,start,length)=>clamp((v-start)/length*2-1,-1,1);
    ax=unit(from.x,r.left,r.width);ay=-unit(from.y,r.top,r.height);
    bx=unit(to.x,r.left,r.width);by=-unit(to.y,r.top,r.height);
    if(![ax,ay,bx,by].every(Number.isFinite))ax=ay=bx=by=0;
  }
  frameX=clamp(bx-ratio*(ax-frameX),-limit,limit);
  frameY=clamp(by-ratio*(ay-frameY),-limit,limit);
  scale=next;queue();
}
function midpoint(){
  const [a,b]=pointers.values();return b?{x:(a.x+b.x)*.5,y:(a.y+b.y)*.5}:null;
}
function panKey(k){
  const lim=Math.max(0,scale-1);
  if(!lim||!['a','d','w','s'].includes(k))return false;
  if(k==='a')frameX=clamp(frameX+.15,-lim,lim);
  if(k==='d')frameX=clamp(frameX-.15,-lim,lim);
  if(k==='w')frameY=clamp(frameY-.15,-lim,lim);
  if(k==='s')frameY=clamp(frameY+.15,-lim,lim);
  queue();return true;
}
const turn=(yaw,pitch)=>{camera=O.turn(camera,yaw,pitch);queue();};
function distance(){const [x,y]=pointers.values();return x&&y?Math.hypot(x.x-y.x,x.y-y.y):0;}
function discardPointers(pointer){
 const ids=pointer==null?[...pointers.keys()]:[pointer];
 for(const id of ids){pointers.delete(id);try{if(frame.hasPointerCapture?.(id))frame.releasePointerCapture(id);}catch(_){}}
}
function finish(cancel){
  if(drag?.kind==='probe'){
    if(cancel){const movingLevel=drag.level&&drag.moved;if(movingLevel)pendingDatum=true;applyInputs(drag.initial,{reset:true,soft:true});}
    try{stage?.endDrag();}catch(_){}
  }
  drag=null;selected=null;panel();queue();
}
function cancelResizedProbe(){
  if(drag?.kind!=='probe'||(frame.clientWidth===drag.width&&frame.clientHeight===drag.frameHeight))return false;
  // The old pointer origin cannot be interpreted under a different projection.
  discardPointers();finish(true);return true;
}
// Height is an actual projected rail coordinate. A stale captured
// pointer must not become a new hydrostatic reading after the canvas
// shifts, stretches, disappears or loses ownership.
const railRect=n=>{const {left,top,width,height}=n.getBoundingClientRect();return [left,top,width,height];};
function heightLease(id){
  if(drag?.kind!=='probe'||drag.turn)return true;
  const a=railRect(frame),b=railRect(canvas),q=drag.rail;
  return !!q&&stage===q.stage&&view==='orbit'&&!document.hidden&&frame.hasPointerCapture?.(id)&&(!drag.level||drag.level.valid())&&
    a[2]>0&&a[3]>0&&b[2]>0&&b[3]>0&&a.every((v,i)=>Math.abs(v-q.frame[i])<=.25)&&
    b.every((v,i)=>Math.abs(v-q.canvas[i])<=.25);
}
function moveProbeTo(e,prior){
  const {x,y}=drag.origin;
  if(drag.level){
    const level=drag.level.levelAt(e.clientX,e.clientY);
    if(level===null){discardPointers();finish(true);return;}
    if(!drag.moved&&Math.hypot(e.clientX-x,e.clientY-y)<(e.pointerType==='touch'?6:3))return;
    if(prior&&Math.abs(level-(drag.level.levelAt(prior.x,prior.y)??Infinity))<1e-10)return;
    drag.moved=true;
    if(Math.abs(level-result.params.level)<1e-10)return;
    const rounded=String(Number(level.toFixed(3))),precise=String(Number(level.toFixed(9)));
    let value=rounded;
    if(precise!==rounded){
      const at=C.solve({...raw,level:precise}),snap=C.solve({...raw,level:rounded});
      if(at.ok&&snap.ok&&['a','b'].some(k=>at.probes[k].status!==snap.probes[k].status||at.precision.rangeRelation[k]!==snap.precision.rangeRelation[k]))value=precise;
    }
    pendingDatum=true;applyInputs({...raw,level:value},{reset:true,soft:true});return;
  }
  if(drag.turn){
    const key=drag.turn.id;
    if(!drag.turn.valid()||!frame.hasPointerCapture?.(e.pointerId)){
      discardPointers();finish(true);return;
    }
    if(!drag.moved&&Math.hypot(e.clientX-x,e.clientY-y)<(e.pointerType==='touch'?5:3))return;
    const angle=drag.turn.angleAt(e.clientX,e.clientY);if(angle===null)return;
    drag.moved=true;
    // The same noncentral physical bearing returns to the original exact
    // setting, not the integer detent used for other hand positions.
    if(e.clientX===x&&e.clientY===y){
      const original=drag.initial[drag.key];
      if(raw[drag.key]!==original)applyInputs({...raw,[drag.key]:original},{reset:true,soft:true});
    }else if(angle!==result.probes[key].angle)applyInputs({...raw,[drag.key]:String(angle)},{reset:true,soft:true});
    return;
  }
  const dy=stage?.verticalDelta?.(x,y,e.clientX,e.clientY);
  if(!Number.isFinite(dy))return;
  if(prior){
    const last=stage.verticalDelta(x,y,prior.x,prior.y);
    if(!Number.isFinite(last)||Math.abs(dy-last)<1e-10)return;
  }
  const height=clamp(drag.height+dy,.5,17.5);
  const rounded=String(Number(height.toFixed(3)));
  const precise=String(Number(height.toFixed(9)));
  let value=rounded;
  if(precise!==rounded){
    const key=drag.key[0];
    const at=C.solve({...raw,[drag.key]:precise}), snap=C.solve({...raw,[drag.key]:rounded});
    // Keep the convenient drag grid unless it changes liquid contact or
    // the gauge's full-scale classification at the actual pointer endpoint.
    if(at.ok&&snap.ok&&(at.probes[key].status!==snap.probes[key].status||
      at.precision.rangeRelation[key]!==snap.precision.rangeRelation[key]))value=precise;
  }
  applyInputs({...raw,[drag.key]:value},{reset:true,soft:true});
}
// The taps and graduations sit on opposite sides of the tank. A level
// optical axis makes a line of equal screen height a line of equal real height.
function sight(side){
  if(!stage||view!=='orbit')return;
  camera={azimuth:side==='rear'?180:0,elevation:0};fullFraming();queue();
}
function nearSide(){
  const p=O.pose(camera,[0,0,0],1).position;
  return p[2]<-1e-7?'rear':'front';
}
function presented(){
  const p=projectedFrame;
  return Boolean(p&&p.stage===stage&&p.result===result&&p.selected===selected&&p.width===frame.clientWidth&&
    p.height===frame.clientHeight&&p.scale===scale&&p.frameX===frameX&&p.frameY===frameY&&p.camera.azimuth===camera.azimuth&&p.camera.elevation===camera.elevation);
}
function currentProjection(probe,x,y){
  const p=projectedFrame;
  if(!p||p.stage!==stage)return false;
  if(typeof stage.canBeginProbeAt==='function')
    return stage.canBeginProbeAt(probe,x,y,{result,camera:cameraRig(),view:'orbit',selected});
  // Keep only the known-identical geometry if a renderer cannot recheck
  // the ray. Rho and g change only the meter, not the grasp points.
  return p.camera.azimuth===camera.azimuth&&p.camera.elevation===camera.elevation&&
    p.scale===scale&&p.frameX===frameX&&p.frameY===frameY&&p.selected===selected&&p.width===frame.clientWidth&&p.height===frame.clientHeight&&
    ['level','aHeight','aAngle','bHeight','bAngle'].every(k=>p.result.params[k]===result.params[k]);
}
frame.addEventListener('pointerdown',e=>{
  if(view!=='orbit'||!stage||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
  const classify=()=>{
    const probe=!pointers.size&&!dirty?stage.pick?.(e.clientX,e.clientY):null;
    const turn=!probe&&!pointers.size&&!dirty&&e.button===0&&e.isPrimary!==false&&(!Number.isFinite(e.buttons)||e.buttons===1)&&
      !e.altKey&&!e.ctrlKey&&!e.metaKey?stage.openHeadTurn?.(e.clientX,e.clientY):null;
    const tapEligible=!probe&&!turn&&!pointers.size&&e.button===0&&e.isPrimary!==false&&
      (!Number.isFinite(e.buttons)||e.buttons===1)&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
    const face=tapEligible?stage.rulerFaceAt?.(e.clientX,e.clientY):null;
    const level=face?.startsWith('depth:')&&!dirty?stage.openLevelSlide?.(e.clientX,e.clientY):null;
    const unseen=(turn||face)&&!presented();
    const staleGrip=!unseen&&(probe==='a'||probe==='b')&&!currentProjection(probe,e.clientX,e.clientY);
    return {probe,turn,face,level,unseen,staleGrip};
  };
  const {probe,turn,face,level,unseen,staleGrip}=typeof stage.withContactHits==='function'?stage.withContactHits(classify):classify();
  // Exactly the original projection and visibility gate, with no hit reuse
  // outside this synchronous classification.
  if(unseen||staleGrip){e.preventDefault();return;}
  if(drag?.kind==='probe'){finish(true);}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){
    if(level){
      const r=frame.getBoundingClientRect();
      drag={kind:'probe',key:'level',level,turnStarted:e.timeStamp,turnPointer:e.pointerType,origin:{x:e.clientX,y:e.clientY},initial:{...raw},
        width:frame.clientWidth,frameHeight:frame.clientHeight,rail:{stage,frame:railRect(frame),canvas:railRect(canvas)},
        ruler:{face,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?6:3,type:e.pointerType,t:e.timeStamp,
          left:r.left,top:r.top,width:r.width,height:r.height,result,stage}};
    }else if(turn||probe==='a'||probe==='b'){
      const id=turn?.id??probe;
      drag={kind:'probe',key:id+(turn?'Angle':'Height'),turn,turnStarted:e.timeStamp,turnPointer:e.pointerType,origin:{x:e.clientX,y:e.clientY},height:result.probes[id].height,initial:{...raw},
        width:frame.clientWidth,frameHeight:frame.clientHeight,rail:turn?null:{stage,frame:railRect(frame),canvas:railRect(canvas)}};
      selected=id;try{stage?.beginDrag?.();}catch(_){}
    }else if(face){
      const r=frame.getBoundingClientRect();
      drag={kind:'orbit',ruler:{face,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?6:3,
        type:e.pointerType,t:e.timeStamp,left:r.left,top:r.top,width:r.width,height:r.height,result,stage}};
    }else drag={kind:'orbit'};
  }else drag={kind:'pinch'};
  try{frame.focus({preventScroll:true});frame.setPointerCapture(e.pointerId);}catch(_){}
  if((turn||probe||level)&&!frame.hasPointerCapture?.(e.pointerId)){discardPointers();finish(true);return;}
  panel();queue();e.preventDefault();
});
const staleTurnEvent=e=>drag?.kind==='probe'&&!drag.turn&&(
    e.pointerType&&drag.turnPointer!==e.pointerType||Number.isFinite(e.timeStamp)&&Number.isFinite(drag.turnStarted)&&e.timeStamp<drag.turnStarted)||
  drag?.turn&&(drag.turnPointer!==e.pointerType||Number.isFinite(e.timeStamp)&&Number.isFinite(drag.turnStarted)&&e.timeStamp<drag.turnStarted)||
  drag?.ruler&&(drag.ruler.type!==e.pointerType||Number.isFinite(e.timeStamp)&&Number.isFinite(drag.ruler.t)&&e.timeStamp<drag.ruler.t);
function rulerLease(t,id){
  const r=frame.getBoundingClientRect();
  return frame.hasPointerCapture?.(id)&&!document.hidden&&stage===t.stage&&t.result===result&&presented()&&
    r.left===t.left&&r.top===t.top&&r.width===t.width&&r.height===t.height;
}
frame.addEventListener('pointermove',e=>{
  if(staleTurnEvent(e))return;
  const prev=pointers.get(e.pointerId);if(!prev||!drag||cancelResizedProbe())return;
  if(!heightLease(e.pointerId)||(drag.kind==='probe'&&!drag.turn&&e.buttons===0)){
    discardPointers();finish(true);return;
  }
  // A mouse's pointer remains active while another button is held. Only
  // the primary button owns the physical probe, not that whole pointer.
  if(drag.kind==='probe'&&e.pointerType==='mouse'&&Number.isInteger(e.buttons)&&!(e.buttons&1)){
    if(e.button===0&&e.buttons!==0)moveProbeTo(e,prev);
    discardPointers(e.pointerId);finish(false);return;
  }
  const before=distance(),from=drag.kind==='pinch'?midpoint():null;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(drag.kind==='pinch'){if(before>4&&pointers.size===2)zoom(distance()/before,from,midpoint());return;}
  if(drag.kind==='orbit'){
    const t=drag.ruler;
    if(t){
      if(!rulerLease(t,e.pointerId)){discardPointers();finish(true);return;}
      if(Math.hypot(e.clientX-t.x,e.clientY-t.y)<=t.slop&&(!Number.isFinite(e.buttons)||e.buttons===1))return;
      delete drag.ruler;
    }
    turn(((t?.x??prev.x)-e.clientX)*.5,((t?.y??prev.y)-e.clientY)*.39);return;
  }
  moveProbeTo(e);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(type,e=>{
  if(staleTurnEvent(e))return;
  const last=pointers.get(e.pointerId);
  if(!last||cancelResizedProbe())return;
  // The last position can arrive with release rather than a separate move.
  // A tap or a release with no new axial displacement must not resnap a precise height.
  const t=drag?.ruler;
  const sightOnRelease=t&&!drag.moved&&type==='pointerup'&&e.button===0&&(!Number.isFinite(e.buttons)||e.buttons===0)&&
    !e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&rulerLease(t,e.pointerId)&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<=t.slop&&
    stage.rulerFaceAt?.(e.clientX,e.clientY)===t.face;
  const invalidHeight=drag?.kind==='probe'&&!drag.turn&&!heightLease(e.pointerId);
  if(invalidHeight){discardPointers();finish(true);return;}
  const invalidTurn=drag?.turn&&(!drag.turn.valid()||!drag.turn.inside(e.clientX,e.clientY));
  if(type==='pointerup'&&!invalidTurn&&drag?.kind==='probe'&&(e.pointerType!=='mouse'||e.button===0))moveProbeTo(e,last);
  if(type==='lostpointercapture')pointers.delete(e.pointerId);else discardPointers(e.pointerId);
  finish(type!=='pointerup'||invalidTurn);
  if(sightOnRelease)sight(t.face.endsWith(':rear')?'rear':'front');
  if(pointers.size)drag={kind:'orbit'};
});
const releaseFocus=()=>{if(pointers.size){discardPointers();finish(true);}};
frame.addEventListener('blur',releaseFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseFocus();observedResult=null;panel();}else queue();});
if(typeof window.addEventListener==='function')window.addEventListener('blur',releaseFocus);
frame.addEventListener('wheel',e=>{if(view==='orbit'&&stage&&!pointers.size){e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-140,140)*.0018),{x:e.clientX,y:e.clientY});}},{passive:false});
frame.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(drag?.kind==='probe'||drag?.ruler)){releaseFocus();e.preventDefault();return;}
 if(!stage||view!=='orbit'||drag||e.ctrlKey||e.altKey||e.metaKey)return;
 const n=e.shiftKey?30:15;
 if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);else if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);
 else if(e.key==='+'||e.key==='=')zoom(1.15);else if(e.key==='-')zoom(1/1.15);
 else if(e.key==='Home'){camera=startView();fullFraming();queue();}
 else if(e.key==='r'||e.key==='R')sight(nearSide());else if(!panKey(String(e.key).toLowerCase()))return;e.preventDefault();
});
$('orbit').addEventListener('click',()=>{if(stage){view='orbit';drawn='';queue();}});
$('front').addEventListener('click',()=>{if(pointers.size){discardPointers();finish(true);}view='front';drawn='';queue();});
$('sight')?.addEventListener('click',()=>{releaseFocus();sight(nearSide());});
$('view-reset').addEventListener('click',()=>{releaseFocus();camera=startView();fullFraming();queue();});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();epoch++;projectedFrame=null;
  discardPointers();finish(true);
  if(stage)parkedStage=stage;
  stage=null;drawn='';queue();
});
canvas.addEventListener('webglcontextrestored',()=>{
  const ticket=epoch;
  requestAnimationFrame(()=>{
    if(ticket!==epoch||!parkedStage)return;
    stage=parkedStage;parkedStage=null;drawn='';queue();
  });
});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('experiment').requestFullscreen();}catch(_){notice('当前浏览器不允许页面全屏。',true);}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{
  // A held pointer's old screen coordinates do not belong to the resized projection.
  releaseFocus();$('exit-full').hidden=!document.fullscreenElement;queue();
});
const resizeFrame=()=>{cancelResizedProbe();queue();};
if(typeof ResizeObserver==='function')new ResizeObserver(resizeFrame).observe(frame);else window.addEventListener('resize',resizeFrame);
panel();queue();
})();
