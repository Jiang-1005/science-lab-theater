(function(){
'use strict';
const C=window.LeverCore,V=window.LeverEntry,S=window.LeverBalanceStage,I=window.LeverBalanceInteraction,N=window.LeverBalanceNotebook;
const $=k=>document.getElementById('lv-'+k), el={lab:$('lab'),canvas:$('canvas'),plot:$('flat-svg'),form:$('form'),status:$('param-status'),error:$('error'),notebook:$('notebook'),stageNote:$('stage-note'),angle:$('angle'),viewport:$('viewport')};
if(!C||!V||!S||!N){el.error.hidden=false;el.error.textContent='教具文件未加载完整，刷新后再试。';return;}
const fields={aMass:$('a-mass'),aPosition:$('a-position'),bMass:$('b-mass'),bPosition:$('b-position'),cEnabled:$('c-enabled'),cMass:$('c-mass'),cPosition:$('c-position'),g:$('g')};
const initialCamera={...S.defaultCamera,allowCrop:false};
const gravityCamera={...initialCamera,azimuth:291,elevation:12};
const samePose=(a,b)=>a.azimuth===b.azimuth&&a.elevation===b.elevation&&a.zoom===b.zoom&&a.allowCrop===b.allowCrop;
let untouchedHome=true,gravityPoseOwned=false,lastGravity=$('gravity').checked;
let solution=C.solve(),lastDraft=V.draft(solution), camera={...initialCamera},view='orbit',mode='orbit',activeLoad='a', liveMsg='';
// Frame the last edited or handled carriage only on an explicit zoom or
// successful Apply. A live drag must slide against a fixed scale, not move
// the scale under the pointer.
let pendingFocus=null,inspect=null;
function rememberFocus(keepSpan=false,settleLower=false){
  if(!solution.loads[activeLoad])activeLoad='a';
  // Keep the overview envelope used for the close-up fixed while sliding:
  // a weight, or its arrow, can itself be the highest/lowest projected point.
  const span=keepSpan&&inspect?inspect.span:Object.fromEntries(Object.entries(solution.loads).map(([id,l])=>[id,l?.position]));
  const lowerAfter=settleLower&&inspect?.id===activeLoad?(inspect.lowerAfter??inspect.x):null;
  inspect={id:activeLoad,x:solution.loads[activeLoad].position,span};
  if(Number.isFinite(lowerAfter))inspect.lowerAfter=lowerAfter;
}
let stage=null, parkedStage=null, contextEpoch=0, interaction=null, notebook=null;
try{stage=S.create(el.canvas);}catch(err){console.warn('Lever stage initialization failed.',err);}
if(!stage)view='front';
const fit=()=>el.viewport.clientWidth<500;
const compact=window.matchMedia('(max-width: 500px)');
const readForm=()=>Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,k==='cEnabled'?n.checked:V.normalizeNumber(n.value)]));
function dirty(){
  const d=readForm();
  for(const key of Object.keys(d)){
    if(!d.cEnabled&&(key==='cMass'||key==='cPosition'))continue;
    if(d[key]!==lastDraft[key])return true;
  }
  return false;
}
function syncInputs(){
  lastDraft=V.draft(solution);
  for(const [k,n] of Object.entries(fields))if(k==='cEnabled')n.checked=lastDraft[k];else n.value=lastDraft[k];
  syncCInputs();
}
function syncCInputs(){fields.cMass.disabled=fields.cPosition.disabled=!fields.cEnabled.checked;}
function clearError(){
  el.error.hidden=true;el.error.textContent='';
  for(const n of Object.values(fields))n.removeAttribute('aria-invalid');
}
function controlState(){
  const is3D=view==='orbit'&&!!stage, focused=document.activeElement,viewMore=$('view-more');
  if(!is3D&&(focused===el.canvas||$('tools').contains?.(focused)||viewMore.contains?.(focused)||(!stage&&focused===$('orbit')))){
    $('front').focus?.({preventScroll:true});
  }
  $('orbit').disabled=!stage;
  $('orbit').setAttribute('aria-pressed',String(is3D));
  $('front').setAttribute('aria-pressed',String(!is3D));
  $('tools').hidden=viewMore.hidden=!is3D;
  $('op-orbit').setAttribute('aria-pressed',String(mode==='orbit'));
  $('op-move').setAttribute('aria-pressed',String(mode==='move'));
  $('op-move').disabled=dirty()||!interaction;
  for(const name of ['yaw','pitch','in','out','view-reset'])$(name).disabled=!interaction;
  el.viewport.dataset.mode=is3D?mode:'front';
  el.viewport.dataset.renderMode=is3D?'3d':'2d';
  el.canvas.hidden=!is3D;el.plot.toggleAttribute('hidden',is3D);
  if(!is3D){el.stageNote.textContent=stage?'':'3D 暂不可用；可用正视图、改数字。';el.angle.textContent='';return;}
  el.stageNote.textContent=liveMsg;
  const degrees=x=>((Math.round(x)%360)+360)%360;
  el.angle.textContent='横 '+degrees(camera.azimuth)+'° · 竖 '+degrees(camera.elevation)+'° · '+Math.round(camera.zoom*100)+'%';
}
// A grab is expressed in CSS pixels of the last rendered canvas. Browser
// zoom and a one/two-column switch can change that basis before pointerup.
let drawnW,drawnH,drawnDpr;
function frameResized(){
  return drawnW!==el.canvas.clientWidth||drawnH!==el.canvas.clientHeight||drawnDpr!==window.devicePixelRatio;
}
function renderScene(){
  controlState();
  const opts={solution,camera,view,inspect,stableOverview:mode==='move',showForces:$('gravity').checked,compact:fit()};
  if(view==='orbit'&&stage){
    const target=stage;
    try{
      const resized=frameResized();
      if(resized){
        interaction?.cancel(false);
        drawnW=el.canvas.clientWidth;drawnH=el.canvas.clientHeight;drawnDpr=window.devicePixelRatio;
      }
      let scale=target.render(opts);
      // A previously safe release can lose the grip on a narrower frame.
      // Keep in-frame trims still and leave the whole-beam view alone.
      if(resized&&camera.allowCrop&&inspect&&(inspect.id!==activeLoad||inspect.x!==solution.loads[activeLoad]?.position)&&target.atEdge(activeLoad)){
        rememberFocus(true);scale=target.render({...opts,inspect});
      }
      if(Number.isFinite(scale))el.angle.textContent=el.angle.textContent.replace(/\d+%$/,Math.round(scale*100)+'%');
      return;}
    catch(err){
      console.warn('Lever stage render failed.',err);
      if(target!==stage)return;
      interaction?.destroy();interaction=null;stage=null;target.destroy?.();controlState();
    }
  }
  S.renderEvidence(el.plot,opts);
  // The flat view staggers equal-x loads. Keep their guide lines under all
  // arrows, and leave room for the full 55-unit arrow at the maximum 10 N.
  // These are SVG row offsets only; physical x and the length scale stay put.
  const rows=el.plot.querySelectorAll('[data-load]');
  rows.forEach((row,i)=>{
    const dy=(i-1)*5,guide=row.querySelector('line[stroke-dasharray]');
    row.setAttribute('transform','translate(0 '+dy+')');
    if(guide){
      guide.setAttribute('y2',String(Number(guide.getAttribute('y2'))+dy));
      el.plot.insertBefore(guide,rows[0]);
    }
  });
}
function updateReadout(){
  const out=$('readout'), value=$('net'), outcome=$('tendency');
  if(!out||!value||!outcome)return;
  const es=solution.netExact;
  value.textContent=window.LeverBalanceEvidence?.formatMoment?.(es)??es;
  value.setAttribute('title',es+' N·m');
  out.dataset.netExact=es;out.dataset.tendency=solution.tendency;
  outcome.textContent=solution.sign>0?'负刻度端先下':solution.sign<0?'正刻度端先下':'水平平衡';
}
const balanceNotes={
  'pivot-balanced':'B 在支点，改质量也不会改变平衡。',
  'pivot-blocked':'B 在支点，增加质量也抵消不了现有力矩。',
  'wrong-side':'当前挂点不能用正质量配平；把 B 挂到另一侧。',
  'too-heavy':'当前挂点需要超过 500 g，超出砝码范围。'
};
const positionNotes={
  'massless-balanced':'B 为 0 g，移动它不影响平衡。',
  'massless-blocked':'B 为 0 g，移动它不能抵消现有力矩。',
  'off-beam':'保持 B 质量，所需挂点超出 −30 至 +30 cm。'
};
function positionAdvice(answer){
  if(answer.kind!=='ready')return positionNotes[answer.kind]??'当前不能试算挂点。';
  const target=answer.tiny?'在'+(answer.tiny<0?'负':'正')+'刻度侧，距支点不足 0.001 cm':
    (answer.targetDisplayExact?'为 ':'约 ')+answer.targetDisplay+' cm';
  if(answer.rounded){
    const net=window.LeverBalanceEvidence?.formatMoment?.(answer.trialNet)??answer.trialNet;
    return '保持质量，理论挂点'+target+'；按 0.1 cm 步进放在 '+answer.trialPosition+' cm，净力矩 '+net+' N·m。';
  }
  return '保持质量，B 挂到 '+answer.trialPosition+' cm'+(answer.already?'（当前已是）。':'。');
}
function drawBalanceB(){
  const out=$('b-advice'), button=$('b-try');if(!out||!button)return;
  // The aid has no cost or live-region updates during normal closed-panel drags.
  const pos=$('b-pos-advice'), move=$('b-pos-try'), row=$('b-pos-row');
  if(!$('b-balance').open){
    button.hidden=button.disabled=true;
    if(move){move.hidden=move.disabled=true;row.hidden=true;pos.hidden=true;}
    return;
  }
  const holding=dirty(), advice=holding?null:C.balanceBMass(solution), ready=advice?.kind==='ready';
  let sentence=holding?'先应用参数，再试算。':balanceNotes[advice?.kind]??'当前不能试算。';
  if(ready){
    const target=advice.targetDisplayExact||advice.targetDisplay.startsWith('＜')?advice.targetDisplay:'约 '+advice.targetDisplay;
    if(advice.rounded){
      const torque=window.LeverBalanceEvidence?.formatMoment?.(advice.trialNet)??advice.trialNet;
      sentence='理论值 '+target+' g；按整克放 '+advice.trialMass+' g 后，净力矩 '+torque+' N·m。';
    }else sentence='保持挂点，B 需 '+target+' g'+(advice.already?'（当前已是）。':'。');
  }
  if(out.textContent!==sentence)out.textContent=sentence;
  out.dataset.result=holding?'draft':advice?.kind??'invalid';
  button.hidden=!ready||advice.already;button.disabled=button.hidden;
  if(!button.hidden)button.textContent='把 B 设为 '+advice.trialMass+' g';
  if(!move)return;
  pos.hidden=row.hidden=holding;
  const answer=holding?null:C.balanceBPosition(solution);
  pos.dataset.result=answer?.kind??'draft';
  const detail=answer?positionAdvice(answer):'';
  if(pos.textContent!==detail)pos.textContent=detail;
  move.hidden=answer?.kind!=='ready'||answer.already;
  move.disabled=move.hidden;
  if(!move.hidden)move.textContent='把 B 移到 '+answer.trialPosition+' cm';
}
function draw(){updateReadout();drawBalanceB();renderScene();notebook?.render();}
function setView(next){
  interaction?.cancel();liveMsg='';
  if(next==='orbit'&&!stage)return;
  view=next;renderScene();
}
function setMode(next){
  if(next==='move'&&(!stage||dirty()))return;
  interaction?.cancel();liveMsg='';
  mode=next;renderScene();
}
function beginCamera(){
  if(!I||!stage)return null;
  return I.mount(el.canvas,{
    stage,defaultCamera:initialCamera,stepCm:.1,getCamera:()=>camera,onCamera:next=>{untouchedHome=gravityPoseOwned=false;camera=next;rememberFocus();liveMsg='';renderScene();},
    onReset:()=>{untouchedHome=true;gravityPoseOwned=false;},
    getMode:()=>!stage||document.hidden||view!=='orbit'||frameResized()||mode==='move'&&dirty()?null:mode,
    getSelected:()=>activeLoad,getPosition:id=>solution.loads[id]?.position,
    getExactPosition:id=>solution.paramsExact.loads[id]?.position,
    onSelect:id=>{activeLoad=id;liveMsg='';},
    onMassTap(id,kind){
      // Edit the existing draft, never the applied load. The explicit
      // Apply action and its exact decimal validation remain compulsory.
      const field=fields[id+'Mass'];
      if(!stage||document.hidden||view!=='orbit'||mode!=='orbit'||frameResized()||
         !(solution.loads[id]?.mass>0)||!field||field.disabled)return;
      if(id==='c')$('advanced').open=true;
      field.scrollIntoView?.({block:'nearest',inline:'nearest'});
      if(kind!=='touch')field.focus?.({preventScroll:true});
    },
    onMove(id,x,originExact){
      if(dirty()||!stage||view!=='orbit'||mode!=='move')return false;
      const result=typeof originExact==='string'
        ?V.apply(solution,{[id+'Position']:originExact})
        :V.move(solution,id,x);
      if(!result.ok)return false;
      solution=result.solution;activeLoad=id;syncInputs();liveMsg='';
      el.status.textContent=id.toUpperCase()+' 的挂点已移到 '+lastDraft[id+'Position']+' cm。';
      draw();return true;
    },
    onSlideEnd(id){
      if(!camera.allowCrop||!stage?.atEdge(id))return;
      rememberFocus(true,stage.lowerTerminal(id));renderScene();
    },
    onUnavailable(){liveMsg='沿着杆无法拖。转一下，或直接输入挂点。';renderScene();}
  });
}
function draftChanged(event){
  const selected=/^lv-([abc])-(position|mass)$/.exec(event.target.id);
  if(selected)pendingFocus=selected[1];
  interaction?.cancel();clearError();syncCInputs();liveMsg='';
  el.status.textContent=dirty()?'有参数尚未应用，台架继续显示上一次的值。':'';draw();
}
for(const [k,n] of Object.entries(fields))n.addEventListener(k==='cEnabled'?'change':'input',draftChanged);
el.form.addEventListener('submit',ev=>{
  ev.preventDefault();interaction?.cancel();clearError();liveMsg='';
  const next=V.apply(solution,readForm());
  if(!next.ok){
    const field=fields[next.field];
    if(field){
      field.setAttribute('aria-invalid','true');
      const details=field.closest?.('details');if(details&&!details.open)details.open=true;
      field.focus();
    }
    el.error.textContent=(next.message||'这个数值不在教具允许的范围。')+' 台架仍保留上一次的数据。';
    el.error.hidden=false;draw();return;
  }
  solution=next.solution;if(pendingFocus)activeLoad=pendingFocus;pendingFocus=null;rememberFocus();syncInputs();
  el.status.textContent='已应用。';draw();
});
$('reset').addEventListener('click',()=>{interaction?.cancel();solution=C.solve();pendingFocus=null;activeLoad='a';rememberFocus();clearError();liveMsg='';syncInputs();el.status.textContent='已复位。';draw();});
$('b-balance')?.addEventListener('toggle',drawBalanceB);
function applyBTrial(mode){
  if(!$('b-balance').open||dirty())return;
  const position=mode==='position', advice=position?C.balanceBPosition(solution):C.balanceBMass(solution);
  if(advice.kind!=='ready'||advice.already)return;
  const field=position?'bPosition':'bMass', value=position?advice.trialPosition:advice.trialMass;
  const next=V.apply(solution,{[field]:value});
  if(!next.ok)return;
  interaction?.cancel();clearError();liveMsg='';pendingFocus=null;
  solution=next.solution;activeLoad='b';rememberFocus();syncInputs();
  el.status.textContent=(position?'B 已移到 ':'B 已设为 ')+value+(position?' cm。':' g。');draw();
  fields[field].focus?.({preventScroll:true});
}
$('b-try')?.addEventListener('click',()=>applyBTrial('mass'));
$('b-pos-try')?.addEventListener('click',()=>applyBTrial('position'));
$('gravity').addEventListener('change',()=>{
  const shown=$('gravity').checked,changed=shown!==lastGravity,held=interaction?.hasPointers();
  lastGravity=shown;
  if(mode==='move')interaction?.cancel(false);
  // Change the sightline only on an explicit reveal from the untouched
  // overview. Never take a camera away from a manual turn, zoom or grab.
  if(changed){
    if(held){untouchedHome=gravityPoseOwned=false;}
    else if(shown&&stage&&interaction&&view==='orbit'&&mode==='orbit'&&!document.hidden&&!frameResized()&&untouchedHome&&samePose(camera,initialCamera)){
      camera={...gravityCamera};gravityPoseOwned=true;
    }else if(!shown&&gravityPoseOwned){
      if(samePose(camera,gravityCamera))camera={...initialCamera};
      gravityPoseOwned=false;
    }
  }
  renderScene();
});
$('orbit').addEventListener('click',()=>setView('orbit'));
$('front').addEventListener('click',()=>setView('front'));
$('op-orbit').addEventListener('click',()=>setMode('orbit'));
$('op-move').addEventListener('click',()=>setMode('move'));
$('yaw').addEventListener('click',()=>interaction?.turn(30,0));
$('pitch').addEventListener('click',()=>interaction?.turn(0,30));
$('in').addEventListener('click',()=>interaction?.zoomBy(1.2));
$('out').addEventListener('click',()=>interaction?.zoomBy(1/1.2));
$('view-reset').addEventListener('click',()=>interaction?.reset());
function releaseCamera(){interaction?.cancel();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseCamera();});
window.addEventListener('blur',releaseCamera);
window.addEventListener('pagehide',releaseCamera);
el.canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();contextEpoch++;releaseCamera();
  if(stage)parkedStage=stage;
  stage=null;renderScene();
});
el.canvas.addEventListener('webglcontextrestored',()=>{
  const ticket=contextEpoch;
  if(!parkedStage)return;
  requestAnimationFrame(()=>{
    if(ticket!==contextEpoch||!parkedStage)return;
    releaseCamera();stage=parkedStage;parkedStage=null;
    // Three reinstates the existing renderer on the same native event;
    // show only the latest applied model and keep an explicitly chosen front.
    renderScene();
  });
});
$('full').addEventListener('click',async()=>{try{await el.lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='此窗口无法进入全屏，可用浏览器全屏投屏。';}});
$('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{
  const open=document.fullscreenElement===el.lab;
  $('exit').hidden=!open;
  (open?$('exit'):$('full')).focus();
  renderScene();
});
if(typeof ResizeObserver==='function'){const size=new ResizeObserver(renderScene);size.observe(el.viewport);}
// A page zoom can change DPR while leaving a max-width canvas unchanged.
window.addEventListener('resize',()=>{if(view!=='orbit'||!stage||frameResized())renderScene();});
compact.addEventListener('change',renderScene);
syncInputs();
interaction=beginCamera();
notebook=N.mount({host:el.notebook,readSolution:()=>solution,canUse:()=>!dirty(),showRecordSwitch:true,showMethod:true});
draw();
})();
