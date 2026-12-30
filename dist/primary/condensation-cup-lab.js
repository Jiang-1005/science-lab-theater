(() => {
'use strict';
const {CondensationCupCore:C,CondensationCupStage:G,CondensationCupProof:E}=globalThis;
const get=id=>document.getElementById(id);
const e=Object.fromEntries('cup-viewport cup-canvas cup-diagram view-tools cup-inspector cup-section view-front view-top view-bottom view-wall wall-dialog wall-diagram section-a section-b close-wall wall-a wall-b air-c humidity read-a read-b read-air read-rh read-dew dew-gap-a dew-gap-b result-a result-b dew-reading room-summary cup-message swap-wall set-equal-wall toggle-reveal condensation-model humidity-onset dew-set-a dew-set-b dew-set-limit'.split(' ').map(k=>[k,get(k)]));
const v=e['cup-viewport'],canvas=e['cup-canvas'],diagram=e['cup-diagram'],viewTools=e['view-tools'],message=e['cup-message'];
if(!C||!E){message.textContent='教具没有完整加载，请刷新。';return;}
const inputs={'wall-a':'wallAC','wall-b':'wallBC','air-c':'airC',humidity:'rhPct'};
const stateName={dry:'未达结露条件',droplets:'具备结露条件',threshold:'刚到露点'};
const hint='交换壁温，看看水珠会不会换边。', guess='现在先猜：哪只杯的外壁可能出现水珠？';
const temp=n=>String(Number(n.toFixed(1)))+' °C';
let q=C.solve(C.DEFAULTS),revealed=true,stage=null,parked=null,changed=false;
// The section can compare both specimens from the overview, but if opened
// from one physical cup its first section and its return must be that cup.
let sectionCup=null,sectionFollows=false,sectionFromCut=false,sectionFromMeter=false,
  deferredCup=null,deferredCut=false,deferredMeter=false;
let pendingFrame=false,retryFrame=false,retrying=false,pageAway=false;
function restoreSpecimen(){
  if(!deferredCup||!stage)return;
  const done=deferredCut?(stage.getSection?.()===deferredCup||stage.inspectSection?.(deferredCup,true)):
    ((stage.getInspected?.()===deferredCup&&!!stage.isMeterView?.()===deferredMeter)||
      stage.inspect?.(deferredCup,null,deferredMeter));
  if(done){deferredCup=null;deferredCut=false;deferredMeter=false;}
}
function chooseSpecimen(id,hit,toMeter=false){
  if(!stage?.inspect?.(id,hit,toMeter)){viewRead();return false;}
  deferredCup=null;deferredCut=false;deferredMeter=false;viewRead();return true;
}
function s(e0,v0){if(e0.textContent!==String(v0))e0.textContent=String(v0);}
function d(k,val){const n=String(val);if(v.dataset[k]!==n)v.dataset[k]=n;}
function writeGap(out,cup){
  // Use the exact-input comparison, never subtract the two rounded labels.
  const threshold=cup.state==='threshold',below=cup.state==='droplets',mag=Math.abs(cup.gapC);
  const small=mag<.01,amount=(small?'<0.01':mag.toFixed(2))+' °C';
  const label=cup.id+(threshold?' 刚到露点':(below?' 低 ':' 高 ')+amount);
  const spoken=cup.id+' 杯壁'+(threshold?'刚到露点':(below?'低于露点':'高于露点')+(small?'不到 0.01 °C':amount));
  s(out,revealed?label:'');out.setAttribute('aria-label',revealed?spoken:'');
}
// The reference is a one-shot experiment setting, not feedback control: a later
// RH/air change must not move the cup. Keep its off-detent value explicit.
const referenced={wallAC:null,wallBC:null};
let roomReturn=null;
// This is a temporary comparison of prescribed wall temperatures, not a saved observation.
function roomReturnAvailable(){
  return !!roomReturn&&q.airC===roomReturn.airC&&q.rhPct===roomReturn.rhPct&&
    q.cups.every(c=>c.wallC===q.airC)&&referenced.wallAC===null&&referenced.wallBC===null;
}
function roomControlVisible(){
  const button=e['set-equal-wall'],room=get('room-settings');
  return !document.hidden&&!pageAway&&room?.open&&!room.hidden&&room.isConnected!==false&&
    button&&!button.hidden&&!button.disabled&&button.isConnected!==false&&!e['wall-dialog']?.open;
}
function offDetent(key,n){return referenced[key]===n&&Math.abs(n-Math.round(n*10)/10)>1e-9;}
function wallText(key,n){return offDetent(key,n)?'≈'+n.toFixed(2)+' °C':temp(n);}
function allowedReference(){const range=C.LIMITS.wallAC;return Number.isFinite(q.dewC)&&q.dewC>=range[0]&&q.dewC<=range[1];}
function writeReference(){
  const ok=allowedReference(),out=e['dew-set-limit'];
  for(const id of ['dew-set-a','dew-set-b'])if(e[id])e[id].disabled=!revealed||!ok;
  if(out){out.hidden=!revealed||ok;s(out,revealed&&!ok?'露点在杯壁可调范围（2–36 °C）之外。':'');}
}
let onsetKey='',onsetText='';
function writeHumidityOnset(){
  const out=e['humidity-onset'];
  if(!out)return;
  const active=revealed&&e['condensation-model']?.open;
  out.hidden=!active;
  if(!active){s(out,'');return;}
  const setup=params(),key=[setup.airC,setup.wallAC,setup.wallBC].join('|');
  if(key!==onsetKey){
    const [min,max]=C.LIMITS.rhPct, samples=new Map();
    const at=(percent,i)=>{
      if(!samples.has(percent))samples.set(percent,C.solve({...setup,rhPct:percent}).cups);
      return samples.get(percent)[i].state==='droplets';
    };
    const first=i=>{
      if(at(min,i))return min+'% 已达';
      if(!at(max,i))return '滑块范围内未达';
      // The existing humidity slider has consecutive integer-percent settings.
      let low=min,high=max;
      while(high-low>1){const mid=Math.floor((low+high)/2);if(at(mid,i))high=mid;else low=mid;}
      return high+'%';
    };
    onsetKey=key;onsetText='结露起点（按湿度滑块）：A '+first(0)+'；B '+first(1)+'。';
  }
  s(out,onsetText);
}
e['condensation-model']?.addEventListener('toggle',writeHumidityOnset);
function writeRead(){
  const a=q.cups[0],b=q.cups[1];
  for(const [k,n] of Object.entries({air:q.airC,rh:q.rhPct,wallA:a.wallC,wallB:b.wallC,revealed}))d(k,n);
  for(const [id,k] of Object.entries(inputs)){
    const n=k==='wallAC'?a.wallC:k==='wallBC'?b.wallC:q[k],off=offDetent(k,n),tick=off?Math.round(n*10)/10:n;
    // Native ranges can represent only 0.1-degree detents. The calibrated
    // wall, not that rounded thumb position, drives the science and its badge.
    e[id].value=String(tick);
    e[id].setAttribute('aria-valuetext',k==='rhPct'?n+'%':off?wallText(k,n)+'，滑条位置 '+temp(tick)+'，步长 0.1 °C':temp(n));
  }
  writeReference();
  s(e['set-equal-wall'],roomReturnAvailable()?'回原两杯壁温':'两杯都与室内同温');
  s(e['read-a'],wallText('wallAC',a.wallC));s(e['read-b'],wallText('wallBC',b.wallC));s(e['read-air'],temp(q.airC));s(e['read-rh'],q.rhPct+'%');s(e['room-summary'],'室温 '+temp(q.airC));
  e['dew-reading'].hidden=!revealed;e['result-a'].hidden=!revealed;e['result-b'].hidden=!revealed;
  writeGap(e['dew-gap-a'],a);writeGap(e['dew-gap-b'],b);
  writeHumidityOnset();
  e['view-wall'].disabled=!revealed;
  const btn=e['toggle-reveal'];s(btn,revealed?'隐藏结果':'看结果');btn.setAttribute('aria-label',revealed?'隐藏结果':'看结果');
  if(revealed){
    d('dew',q.dewC);d('stateA',a.state);d('stateB',b.state);
    s(e['read-dew'],q.dewC.toFixed(2)+' °C');
    for(const [r,cup] of [[e['result-a'],a],[e['result-b'],b]]){
      r.dataset.state=cup.state;const displayTie=cup.state!=='threshold'&&cup.wallC.toFixed(2)===q.dewC.toFixed(2);
      s(r,displayTie?(cup.state==='dry'?'略高于露点':'略低于露点'):stateName[cup.state]);
    }
  }else{
    for(const k of ['dew','stateA','stateB'])delete v.dataset[k];
    s(e['read-dew'],'');s(e['result-a'],'');s(e['result-b'],'');
    delete e['result-a'].dataset.state;delete e['result-b'].dataset.state;
  }
  const alias=[a,b].some(cup=>cup.state!=='threshold'&&cup.wallC.toFixed(2)===q.dewC.toFixed(2));
  s(message,!revealed?guess:alias?'显示值四舍五入；实际还差一点。':changed?'每组都从干杯壁重新观察。':hint);
  if(revealed&&sectionCup&&e['wall-dialog'].open)showWallSection(sectionCup);
}
function viewRead(){
  if(stage?.hasPresented?.()===false){fallback(true,stage.hasLostContext?.()!==true);return;}
  const p=stage?.getView();if(!p)return;
  const inspecting=stage.getInspected?.()||'';
  const cut=stage.getSection?.(),close=stage.isSectionClose?.();
  if(e['cup-inspector'])e['cup-inspector'].value=cut?cut+'-cut':inspecting&&stage.isMeterView?.()?inspecting+'-meter':inspecting;
  if(e['cup-section']){
    const pair=cut==='both';
    s(e['cup-section'],pair?'返回原视角':cut?(close?'看整杯剖面':'放大杯壁'):'剖开看');
    e['cup-section'].setAttribute('aria-label',pair?'退出双杯剖面，返回原观察位置':cut?(close?'返回这只杯的完整立体剖面':'放大杯壁与水珠的接触位置'):'查看选中杯的真实立体剖面');
  }
  canvas.dataset.inspected=inspecting;
  canvas.setAttribute('aria-label',inspecting?('近看 '+inspecting+(stage.isMeterView?.()?' 杯测温片':' 杯外壁')+'；拖动或方向键环绕，Esc 返回双杯。'):'三维双杯。点杯身或水珠近看；A、B 选择杯，Esc 回双杯。拖动或方向键环绕，Home 回正。');
  if(cut)canvas.setAttribute('aria-label',cut==='both'?'A、B 双杯立体剖面。点真实杯或按 A、B 近看，方向键环绕，Esc 返回原视角。':cut+' 杯的立体剖面。点剖面或加减键放大、缩小；方向键环绕，A、B 对比，Esc 返回原视角。');
  for(const k of ['yaw','pitch'])canvas.dataset[k]=String(p[k]);
  // A canceled/stale touch is not a camera input and cannot unpress a preset.
  const presetPitch={front:G.FRONT.pitch,top:90,bottom:-90};
  for(const k of ['front','top','bottom'])e['view-'+k].setAttribute('aria-pressed',String(p.yaw===0&&p.pitch===presetPitch[k]));
}
function drawFlat(){diagram.innerHTML=E.render(q,{revealed});}
function recoverPending(){
  if(!pendingFrame||!parked||parked.hasLostContext?.()||document.hidden||pageAway||retrying||retryFrame)return;
  retryFrame=true;
  requestAnimationFrame(()=>{
    retryFrame=false;
    if(!pendingFrame||!parked||parked.hasLostContext?.()||document.hidden||pageAway)return;
    retrying=true;try{install();}finally{retrying=false;}
  });
}
function draw(){
  if(stage){
    // The WebGL loss flag can precede the queued contextlost event.
    // Use that explicit recoverable failure to park, not dispose, the
    // already selected cup/meter/section. Other renderer failures still
    // take the ordinary disposal/fallback path.
    try{
      const active=stage,result=active.update(q,{revealed});
      if(stage!==active)return;
      if(result!==true){fallback(result===null||active.hasLostContext?.()===true,result===null);return;}
      restoreSpecimen();viewRead();return;
    }catch(_){fallback(stage?.hasLostContext?.()===true);return;}
  }
  drawFlat();recoverPending();
}
function fallback(keep=false,transient=false){
  const before=stage;stage=null;pendingFrame=transient&&keep;
  if(before){if(keep)parked=before;else try{before.dispose();}catch(_){}}
  if(document.activeElement===canvas||viewTools.contains(document.activeElement))e['wall-a'].focus();
  canvas.hidden=true;canvas.tabIndex=-1;viewTools.hidden=true;diagram.hidden=false;d('renderMode','2d');drawFlat();recoverPending();
}
function install(){
  const recovering=pendingFrame;pendingFrame=false;
  if(!G?.create){fallback();return;}
  canvas.hidden=false;canvas.tabIndex=0;
  try{stage=parked||G.create(canvas,{onPick:chooseSpecimen,onFrameInvalid:transient=>{if(stage)fallback(true,transient);}});}catch(_){stage=null;}
  parked=null;
  if(!stage){fallback();return;}
  viewTools.hidden=false;diagram.hidden=true;d('renderMode','3d');
  // The first visible transient-recovery frame must use the latest q.
  if(!recovering)stage.resize?.();draw();
}
function params(){return {wallAC:q.cups[0].wallC,wallBC:q.cups[1].wallC,airC:q.airC,rhPct:q.rhPct};}
function apply(changes,keepRoomReturn=false){
  const next=C.solve({...params(),...changes});
  if(!next?.ok){writeRead();return false;}
  if(!keepRoomReturn)roomReturn=null;
  changed ||= next.airC!==q.airC||next.rhPct!==q.rhPct||next.cups[0].wallC!==q.cups[0].wallC||next.cups[1].wallC!==q.cups[1].wallC;
  q=next;writeRead();draw();return true;
}
for(const [id,k] of Object.entries(inputs))
  e[id].addEventListener('input',()=>{if(k in referenced)referenced[k]=null;apply({[k]:e[id].value});});
// The actual calibrated temperature can sit between two native range
// detents. The first ordinary arrow visits its adjacent legal value, not
// the next one after the rounded thumb (which may already be at an end).
// Once the teacher owns a detent again, leave the native step entirely alone.
for(const [id,k,i] of [['wall-a','wallAC',0],['wall-b','wallBC',1]])
  e[id].addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    const direction=event.key==='ArrowUp'||event.key==='ArrowRight'?1:
      event.key==='ArrowDown'||event.key==='ArrowLeft'?-1:0;
    const n=q.cups[i].wallC;
    if(!offDetent(k,n))return;
    const [lo,hi]=C.LIMITS[k],thumb=Number(e[id].value);
    // The rounded native thumb can already sit at an endpoint, even
    // while the exact calibrated wall differs. A native Home/End (or
    // outward page step) then produces no input at all.
    const endpoint=event.key==='Home'||event.key==='PageDown'?lo:
      event.key==='End'||event.key==='PageUp'?hi:null;
    if(endpoint!==null&&thumb===endpoint){
      event.preventDefault();referenced[k]=null;apply({[k]:endpoint});return;
    }
    if(!direction)return;
    const tick=direction>0?Math.ceil(n*10):Math.floor(n*10),
      next=Math.max(lo,Math.min(hi,tick/10)),
      nativeNext=Math.max(lo,Math.min(hi,(Math.round(thumb*10)+direction)/10));
    // The other direction can already reach this value with native input.
    // Do not intercept a correct native event, including normal repeat.
    if(nativeNext===next&&nativeNext!==thumb)return;
    event.preventDefault();referenced[k]=null;apply({[k]:next});
  });
// Let teachers hold the room and control cup fixed while visiting the equality
// case. Never substitute the rounded dew label or clamp an unreachable wall.
for(const [id,key,i] of [['dew-set-a','wallAC',0],['dew-set-b','wallBC',1]])if(e[id])e[id].onclick=()=>{
  if(!revealed||!allowedReference())return;
  const target=q.dewC;
  referenced[key]=target;
  if(apply({[key]:target}))s(message,q.cups[i].id+' 杯壁已按当前模型露点设定；室温、湿度和另一只杯不变。');
};
e['toggle-reveal'].onclick=()=>{
  revealed=!revealed;
  if(!revealed&&e['wall-dialog'].open){
    e['wall-diagram'].replaceChildren();e['wall-dialog'].close();
  }
  writeRead();draw();
};
function setWallChoice(id){
  e['section-a'].setAttribute('aria-pressed',String(id==='A'));
  e['section-b'].setAttribute('aria-pressed',String(id==='B'));
}
function showWallSection(id){
  sectionCup=id;
  e['wall-diagram'].innerHTML=E.render(q,{revealed:true,showSection:true,sectionCup:id});
  setWallChoice(id);
}
for(const id of ['A','B'])e['section-'+id.toLowerCase()].onclick=()=>{
  if(!revealed||!e['wall-dialog'].open)return;
  if(sectionFollows){deferredCup=id;deferredCut=sectionFromCut;deferredMeter=sectionFromMeter;restoreSpecimen();viewRead();}
  showWallSection(id);
};
e['view-wall'].onclick=()=>{
  if(!revealed)return;
  if(e['wall-dialog'].open)return;
  const physical=deferredCup||stage?.getInspected?.()||parked?.getInspected?.();
  sectionFollows=physical==='A'||physical==='B';
  // Carry the selected observation type through the A/B comparison, including
  // an outstanding selection while the Three context is unavailable.
  sectionFromCut=deferredCup?deferredCut:!!(stage?.getSection?.()||parked?.getSection?.());
  sectionFromMeter=deferredCup?deferredMeter:!!(stage?.isMeterView?.()||parked?.isMeterView?.());
  stage?.cancelGesture?.();showWallSection(sectionFollows?physical:E.defaultSectionCup(q));
  e['wall-dialog'].showModal();
};
e['close-wall'].onclick=()=>e['wall-dialog'].close();
e['wall-dialog'].addEventListener('close',()=>{
  if(e['wall-dialog'].open)return;
  sectionCup=null;sectionFollows=false;sectionFromCut=false;sectionFromMeter=false;e['wall-diagram'].replaceChildren();setWallChoice(null);
  (revealed?e['view-wall']:e['toggle-reveal']).focus({preventScroll:true});
});
e['swap-wall'].onclick=()=>{
  // Equal prescribed wall temperatures have nothing to exchange. Keep the
  // original two temperatures of the temporary room-temperature comparison.
  const keepRoom=roomReturnAvailable()&&q.cups[0].wallC===q.cups[1].wallC;
  [referenced.wallAC,referenced.wallBC]=[referenced.wallBC,referenced.wallAC];
  apply({wallAC:q.cups[1].wallC,wallBC:q.cups[0].wallC},keepRoom);
};
e['set-equal-wall'].onclick=()=>{
  const saved=roomReturnAvailable()?roomReturn:null,previous={...referenced};
  if(saved){
    if(!roomControlVisible())return;
    roomReturn=null;Object.assign(referenced,saved.referenced);
    if(!apply({wallAC:saved.wallAC,wallBC:saved.wallBC},true)){
      roomReturn=saved;Object.assign(referenced,previous);writeRead();
    }
    return;
  }
  roomReturn=roomControlVisible()&&q.cups.some(c=>c.wallC!==q.airC)?
    {...params(),referenced:previous}:null;
  referenced.wallAC=referenced.wallBC=null;
  if(!apply({wallAC:q.airC,wallBC:q.airC},true)){
    roomReturn=null;Object.assign(referenced,previous);writeRead();
  }
};
for(const k of ['front','top','bottom'])e['view-'+k].onclick=()=>{if(!stage)return;if(k==='front')stage.reset();else stage.preset(k);viewRead();};
function selectCut(id){
  if(!stage?.inspectSection?.(id,true)){viewRead();return false;}
  deferredCup=null;deferredCut=false;deferredMeter=false;viewRead();canvas.focus?.({preventScroll:true});return true;
}
e['cup-section']?.addEventListener('click',()=>{
  if(!stage)return;
  if(stage.getSection?.()){if(stage.getSection()==='both')stage.leaveSection();else stage.sizeSection(!stage.isSectionClose());viewRead();canvas.focus?.({preventScroll:true});}
  else selectCut(stage.getInspected?.()||'A');
});
e['cup-inspector']?.addEventListener('change',()=>{
  const [id,detail]=e['cup-inspector'].value.split('-');if(detail==='cut'){selectCut(id);return;}chooseSpecimen(id||null,null,detail==='meter');
});
canvas.addEventListener('pointermove',event=>{if(stage&&(event.buttons||event.pointerType==='touch'))queueMicrotask(viewRead);});
canvas.addEventListener('pointerup',()=>queueMicrotask(viewRead));
canvas.addEventListener('keydown',event=>{
  const dirs={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
  if(!stage)return;
  const choice=event.key?.toUpperCase();
  if(stage.getSection?.()){
    if(choice==='A'||choice==='B'){event.preventDefault();selectCut(choice);return;}
    if(choice==='ESCAPE'){event.preventDefault();stage.leaveSection();viewRead();return;}
    if(['+','=','-'].includes(event.key)){event.preventDefault();stage.sizeSection(event.key!=='-');viewRead();return;}
  }
  if(choice==='A'||choice==='B'){event.preventDefault();chooseSpecimen(choice);return;}
  if(event.key==='Escape'&&stage.getInspected?.()){event.preventDefault();chooseSpecimen(null);return;}
  if(event.key==='Home'){event.preventDefault();stage.reset();}else if(dirs[event.key]){event.preventDefault();stage.rotate(...dirs[event.key]);}else return;
  viewRead();
});
let contextRevision=0;
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextRevision++;fallback(true);});
canvas.addEventListener('webglcontextrestored',()=>{
  const restored=++contextRevision;
  // Another loss can occur before this frame; do not dispose the parked view.
  requestAnimationFrame(()=>{if(restored===contextRevision&&!stage)install();});
});
globalThis.addEventListener?.('pagehide',()=>{pageAway=true;});
globalThis.addEventListener?.('pageshow',()=>{pageAway=false;recoverPending();});
globalThis.addEventListener?.('resize',recoverPending);
document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)recoverPending();});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{try{stage?.resize();if(deferredCup){restoreSpecimen();viewRead();}}catch(_){fallback();}}).observe(v);
if(!q?.ok){message.textContent='起始条件没能加载，请刷新。';return;}
writeRead();install();
})();
