(function(){
'use strict';
const C=window.ReactionRateCore,Q=window.ReactionRateClock,O=window.ReactionRateOrbit,S=window.ReactionRateStage,E=window.ReactionRateEvidence;
const $=k=>document.getElementById('rr-'+k), fields={alpha:{a0:$('a-a'),b0:$('a-b'),temperature:$('a-temp')},beta:{a0:$('b-a'),b0:$('b-b'),temperature:$('b-temp')}};
const problem=$('error'),stageNote=$('stage-note'),errKey={'a0':'初始 A','b0':'初始 B',temperature:'温度'};
const fallback=$('fallback'),viewport=$('viewport'),canvas=$('canvas'),evidence=$('evidence');
if(!C||!Q||!S||!E){problem.hidden=false;problem.textContent='教具组件未加载完整，刷新后再试。';return;}
const baseCamera={azimuth:344,elevation:23,zoom:1,allowCrop:false};
let solution=C.solve(),basis=C.series(),view='orbit',camera={...baseCamera},mode='product',prediction=null,checked=false,conversionPercent=50;
let stage=S.create(canvas),orbit=null,clock=null,seekSnapshot=null,editingTime=false,thermalTap=null,presentedRunning=false;
let retainedStage=null,webglEpoch=0,restoreRequested=false,evidenceReceipt=null,fineSymbols=false;
let pageActive=true,flatReceipt=null,scrollObservationFrame=0,scrollTicket=null;
const displayDensity=()=>fineSymbols?S.fineDensity(solution):20;
if(!stage)view='front';
const notebook=E.create();
// Keep the saved times physically attached to their own settings. Merely
// playing the simulation must not replace a focused selector or move its ends.
let rulerActive=false,rulerConfig=null,rulerTimes=[],rulerRefs=[],rulerOptionsKey=null;
const timeCmp=(a,b)=>{
  const x=Number(a),y=Number(b);if(x!==y)return x-y;
  // The controller's canonical times are decimal strings in the range [0,120].
  const [ax,af='']=a.split('.'),[bx,bf='']=b.split('.'),n=Math.max(af.length,bf.length);
  const ad=BigInt(ax+af.padEnd(n,'0')),bd=BigInt(bx+bf.padEnd(n,'0'));return ad<bd?-1:ad>bd?1:0;
};
function syncRuler(rows,dirtyNow){
  const key=rows[0]?.key??null,button=$('window-toggle'),holder=$('window-controls'),a=$('window-from'),b=$('window-to');
  if(key!==rulerConfig){rulerActive=false;rulerTimes=[];rulerRefs=[];rulerConfig=key;}
  if(rows.length!==rulerRefs.length||rows[0]!==rulerRefs[0]||rows.at(-1)!==rulerRefs.at(-1)){
    rulerOptionsKey=null;
    const from=a.value,to=b.value;
    rulerRefs=rows.slice();rulerTimes=rows.map(r=>r.time).sort(timeCmp);
    // Times originate in the finite decimal parser and are inserted as native options.
    if(!rulerTimes.every(s=>/^\d+(?:\.\d+)?$/.test(s))){rulerActive=false;rulerTimes=[];}
    for(const select of [a,b])select.replaceChildren(...rulerTimes.map(s=>{
      const o=document.createElement('option');o.value=s;o.textContent=s+' s';return o;
    }));
    a.value=rulerActive&&rulerTimes.includes(from)?from:rulerTimes[0]??'';
    b.value=rulerActive&&rulerTimes.includes(to)?to:rulerTimes[rulerTimes.length-1]??'';
  }
  const ready=rulerTimes.length>=2;if(!ready)rulerActive=false;
  $('window-bar').hidden=!ready;button.hidden=!ready;button.disabled=!ready||dirtyNow;button.setAttribute('aria-expanded',String(ready&&rulerActive&&!dirtyNow));
  holder.hidden=!ready||!rulerActive||dirtyNow;
  if(holder.hidden)return null;
  // Native options enforce chronological order, including two distinct
  // decimal positions that happen to share one binary floating value.
  const key2=a.value+'|'+b.value;
  if(rulerOptionsKey!==key2){
    for(const o of a.querySelectorAll('option'))o.disabled=timeCmp(o.value,b.value)>=0;
    for(const o of b.querySelectorAll('option'))o.disabled=timeCmp(o.value,a.value)<=0;
    rulerOptionsKey=key2;
  }
  return [a.value,b.value];
}
$('window-toggle').addEventListener('click',()=>{if(dirty()||rulerTimes.length<2)return;rulerActive=!rulerActive;draw();});
for(const k of ['window-from','window-to'])$(k).addEventListener('change',()=>{
  if(!rulerActive||dirty())return;
  const a=$('window-from'),b=$('window-to');
  if(!rulerTimes.includes(a.value)||!rulerTimes.includes(b.value)||timeCmp(a.value,b.value)>=0){a.value=rulerTimes[0];b.value=rulerTimes[rulerTimes.length-1];}
  draw();
});

const guesses=[...document.querySelectorAll('[name="rr-guess"]')];
const norm=x=>String(x).trim().normalize('NFKC').replaceAll('−','-');
const params=()=>Object.fromEntries(Object.entries(fields).map(([group,items])=>[group,
  Object.fromEntries(Object.entries(items).map(([k,e])=>[k,norm(e.value)]))]));
function sameConfig(a,b){
  return ['alpha','beta'].every(k=>Object.keys(a[k]).every(f=>a[k][f]===b[k][f]));
}
let draftKey=null,canonicalDraft=null,resetPress=null;
function resetMode(d){return d?'discard':'example';}
function syncResetAction(d){
  const button=$('reset'),action=resetMode(d),caption=d?'撤回修改':'恢复示例';
  if(button.dataset.resetAction!==action){
    button.dataset.resetAction=action;button.textContent=caption;
    button.setAttribute('aria-label',d?'撤回未应用的修改，保留当前反应条件和时刻':caption);
  }
}
function dirty(){
  const raw=params(),active=solution.paramsExact;
  if(sameConfig(raw,active))return false;
  // Different decimal spelling must not hide the same saved comparison.
  // Use the original exact parser once per draft, not Number equality.
  const key=JSON.stringify(raw);
  if(key!==draftKey){draftKey=key;canonicalDraft=C.canonicalParams({...raw,t:0});}
  return !canonicalDraft||!sameConfig(canonicalDraft,active);
}
function currentConfig(){return {alpha:solution.paramsExact.alpha,beta:solution.paramsExact.beta};}
function conditionCue(){
  const {alpha,beta}=currentConfig(),different=[['a0','初始A','A₀'],['b0','初始B','B₀'],['temperature','温度','温度']]
    .filter(([key])=>alpha[key]!==beta[key]);
  return different.length===0?'两组条件相同。':different.length===1?'仅'+different[0][1]+'不同。':different.map(row=>row[2]).join('、')+'不同，勿单独归因。';
}
function syncControls(){
  for(const [group,map] of Object.entries(fields))for(const [key,field] of Object.entries(map))field.value=solution.paramsExact[group][key];
}
function clearProblem(){
  problem.hidden=true;problem.textContent='';
  for(const m of Object.values(fields))for(const f of Object.values(m))f.removeAttribute('aria-invalid');
}
function clearPrediction(){
  prediction=null;checked=false;
  for(const g of guesses)g.checked=false;
}
function number(n){
  if(n===0)return '0';
  if(Math.abs(n)<.001)return n.toExponential(3);
  return String(Number(n.toPrecision(7)));
}
// The main readout must not imply equality when the exact model values
// differ. Keep the old compact display for ordinarily distinct pairs;
// use a bounded precision only when it can convey their actual order.
function compactReadout(n,digits,budget=9){
  if(n===0)return '0';
  const small=n<.001,shown=small?n.toExponential(digits-3):String(Number(n.toPrecision(digits)));
  if(!shown.includes('e')&&shown.length<=budget)return shown;
  // A long fractional numeral may be unreadable in a narrow two-group
  // column. Preserve the numerical resolution in a normal mantissa and
  // exponent that can wrap as a unit, rather than splitting any digits.
  const [m,e]=n.toExponential(small?digits-3:digits-1).split('e');
  return String(Number(m))+'e'+String(Number(e));
}
function pairedNumber(a,b,different=a!==b){
  const values={alpha:number(a),beta:number(b),unresolved:false,detail:false};
  if(!different||Number(values.alpha)!==Number(values.beta))return values;
  if(a!==b)for(const digits of [7,8]){
    const alpha=compactReadout(a,digits),beta=compactReadout(b,digits);
    if(Number(alpha)!==Number(beta))return {alpha,beta,unresolved:false,detail:true};
  }
  // Extra digits that still cannot distinguish the pair add no evidence.
  // Keep the existing short value, or a compact approximate reading, with
  // its exact source in the existing title. Never imply exact equality.
  const brief=(n,s)=>s.length<=7?s:compactReadout(n,6,7);
  return {alpha:brief(a,values.alpha),beta:brief(b,values.beta),unresolved:true,detail:false};
}
function pairText(shown,approx,pair){
  if(!pair.detail&&!pair.unresolved)return (approx?'≈ ':'')+'<span class="rr-reading-numeral">'+shown+'</span>';
  const [m,e]=shown.split('e');
  return '<span class="rr-pair-mantissa">'+(approx?'≈ ':'')+m+'</span>'+
    (e===undefined?'':'<wbr><span class="rr-pair-exponent">e'+e+'</span>');
}
function numericCell(v,key,id,pair){
  const shown=pair[id], bins=key==='a'||key==='b'||key==='p'?S.symbolCounts(solution,id,fineSymbols):null;
  // The existing number is rounded, even when that rounding appears to fill
  // a schematic grid cell that the actual model still has not reached.
  const binApprox=!!bins&&S.particleCount(Number(shown),displayDensity())>bins[key],approx=binApprox||pair.unresolved;
  return '<td data-content="'+key+'" data-group="'+id+'" data-value="'+v+'"'+(pair.detail?' data-pair-detail="true"':pair.unresolved?' data-pair-rounded="true"':'')+' title="'+v+
    (binApprox?'；约值，只画完整的示意格':'')+(pair.unresolved?'；两组模型原值不同，当前读数经舍入':'')+'">'+pairText(shown,approx,pair)+'</td>';
}
function rateShareCell(g,id){
  const attrs='data-content="rate-share" data-group="'+id+'"';
  if(g.initialRate===0)return '<td '+attrs+' data-unavailable="true" aria-label="本组模型初速为零，比值不适用">—</td>';
  // These are two readings of the same model group, not the fraction reacted.
  const v=Math.min(100,100*(g.rate/g.initialRate)),rounded=v.toFixed(v<1?2:1),
    shown=v>0&&rounded==='0.00'?'＜0.01':v<100&&rounded==='100.0'?'＜100':rounded;
  return '<td '+attrs+' data-value="'+v+'" title="瞬时模型速率 ÷ 本组模型初速：'+v+'%">'+shown+'</td>';
}
function liveReadings(){
  const groups=Object.entries(solution.groups);
  const [alpha,beta]=groups.map(([,g])=>g);
  const row=(label,key,unit)=>{
    const pair=pairedNumber(alpha[key],beta[key]);
    return '<tr><th scope="row">'+label+'<small>'+unit+'</small></th>'+
      groups.map(([id,v])=>numericCell(v[key],key,id,pair)).join('')+'</tr>';
  };
  const exact=solution.paramsExact,temps=pairedNumber(alpha.temperature,beta.temperature,
    exact.alpha.temperature!==exact.beta.temperature);
  const names=groups.map(([id,g])=>{
    const shown=(temps.unresolved?'≈ ':'')+temps[id],paired=temps.detail||temps.unresolved;
    return '<th scope="col">'+(id==='alpha'?'甲组':'乙组')+' <small'+
      (paired?' data-pair-temperature="true"':'')+' title="'+exact[id].temperature+' °C'+
      (temps.unresolved?'；两组输入不同，当前显示经舍入':'')+'">'+
      (paired?'<span class="rr-pair-mantissa">'+shown+'</span><wbr> <span class="rr-pair-mantissa">°C</span>':
        '<span class="rr-reading-numeral">'+shown+'</span><wbr> <span class="rr-reading-numeral">°C</span>')+'</small></th>';
  }).join('');
  $('readings').innerHTML='<table aria-label="同一时刻的产物浓度与瞬时速率"><thead><tr><th scope="col">A + B → P</th>'+names+'</tr></thead><tbody>'+
    row('产物 P','p','mol/L')+row('瞬时速率','rate','mol/(L·s)')+row('初始速率','initialRate','mol/(L·s)')+
    '<tr><th scope="row" aria-label="瞬时模型速率占各组自身初速的百分比">占各自初速<small>%</small></th>'+
    groups.map(([id,v])=>rateShareCell(v,id)).join('')+'</tr></tbody></table>';
  if($('conditions').open)$('residuals').innerHTML='<table aria-label="模型速率常数与反应物剩余浓度"><thead><tr><th scope="col">读数</th>'+names+'</tr></thead><tbody>'+
    row('模型速率常数 k','k','L/(mol·s)')+row('剩余 A','a','mol/L')+row('剩余 B','b','mol/L')+'</tbody></table>';
}
function fallbackDiagram(){
  const show=$('particles').checked;
  return '<div class="fallback-grid">'+[['alpha','甲组'],['beta','乙组']].map(([id,name])=>{
    const counts=show?S.symbolCounts(solution,id,fineSymbols):null,glyphs=[];
    if(counts)for(const [k,shade] of [['a','#aa4521'],['b','#1a617b'],['p','#5c737d']]){
      for(let i=0;i<counts[k];i++){
        const x=12+(i%10)*12,y=18+['a','b','p'].indexOf(k)*27+Math.floor(i/10)*7;
        if(k==='a')glyphs.push('<circle fill="'+shade+'" cx="'+x+'" cy="'+y+'" r="2.6"/>');
        else if(k==='b')glyphs.push('<rect fill="'+shade+'" x="'+(x-2.4)+'" y="'+(y-2.4)+'" width="4.8" height="4.8"/>');
        else glyphs.push('<path d="M'+(x-1)+' '+y+'h3" stroke="'+shade+'" stroke-width="1.3"/><circle fill="#aa4521" cx="'+(x-1.6)+'" cy="'+y+'" r="2"/><rect fill="#1a617b" x="'+x+'" y="'+(y-1.5)+'" width="3" height="3"/>');
      }
    }
    return '<div class="fallback-vessel"><strong>'+name+'</strong><svg viewBox="0 0 134 101" role="img" aria-label="虚拟反应器对照">'+
      '<rect x="3" y="4" width="128" height="92" rx="5" fill="#edf7f4" stroke="#81aaa5"/>'+
      glyphs.join('')+'</svg></div>';
  }).join('')+'</div><p>未开启 3D，仍可比较粒子、数值和曲线。</p>';
}
function hasLayout(node){
  const r=node.getBoundingClientRect();
  return r.width>0&&r.height>0;
}
function canPresent(){
  // The WebGL backing buffer may survive display:none or a collapsed
  // container. A real visible 2D fallback is still an observation surface.
  return !document.hidden&&hasLayout(viewport)&&hasLayout(stage?canvas:fallback);
}
function observationSignature(){
  return {solution,camera,view,showParticles:$('particles').checked,fineSymbols};
}
function observationPresented(){
  if(!pageActive||!canPresent()||(stage?canvas:fallback).hidden){
    flatReceipt=null;stage?.retirePresentation?.();return false;
  }
  if(stage)return stage.hasPresented?.(observationSignature())===true;
  return !!(flatReceipt&&flatReceipt.solution===solution&&flatReceipt.showParticles===$('particles').checked&&
    flatReceipt.fineSymbols===fineSymbols);
}
function syncSave(){ $('save').disabled=dirty()||!observationPresented()||!stageVisibleForRecord(); }
function retireObservation(){
  flatReceipt=null;stage?.retirePresentation?.();retainedStage?.retirePresentation?.();syncSave();
}
function observationReady(){
  if(canPresent())return true;
  pauseScene();return false;
}
function pauseTransport(){
  return canPresent()?clock.pause():clock.suspend();
}
function stageFocus(){return [canvas,...['orbit','front','yaw','pitch','view-reset'].map($)].includes(document.activeElement);}
function parkContext(previous){
  cancelThermal();
  const focus=stageFocus(),sample=previous||solution;
  restoreRequested=false;
  retireObservation();retainedStage=stage||retainedStage;stage=null;
  const oldManual=seekSnapshot;
  // The clock's sentTime is only an offered sample. Roll back only an
  // unsuccessful timed draw, never a teacher's exact manual target.
  solution=sample;seekSnapshot=sample;
  try{clock?.suspend();if(previous)clock?.seek(sample.t);}
  finally{seekSnapshot=oldManual;}
  orbit?.cancel();return focus;
}
function scaleNote(){
  // One shared scale, fixed by the two committed initial preparations (not by the current concentrations).
  const finest=S.fineDensity(solution),can=finest>20,button=$('fine-symbols'),out=$('symbol-unit');
  if(!can)fineSymbols=false;
  button.hidden=!can;button.disabled=!can||dirty();
  const groups=['alpha','beta'],keys=['a','b','p'],per=fineSymbols?finest:20,
    name=id=>id==='alpha'?'甲组':'乙组',
    below=groups.map(id=>{
      const g=solution.groups[id],bins=S.symbolCounts(solution,id,fineSymbols);
      return {id,trace:keys.filter(k=>g[k]>0&&bins[k]===0).map(k=>k.toUpperCase()).join('/'),
        zero:keys.every(k=>g[k]===0)};
    }), traces=below.filter(g=>g.trace), zero=below.filter(g=>g.zero);
  // A visually empty chamber may contain positive sub-grid quantities, or
  // really have A=B=P=0. The same shared bins feed the scene and this
  // existing legend; no dummy particle or extra UI is used to imply mass.
  const cue=traces.length===2&&traces[0].trace===traces[1].trace?
    '甲乙两组 '+traces[0].trace:traces.map(g=>name(g.id)+' '+g.trace).join('、');
  const text=traces.length?'每示意格 '+(1/per)+' mol/L · '+cue+' 不足一格（非零）'+
      (zero.length?'；'+zero.map(g=>name(g.id)).join('、')+' A/B/P＝0':''):
    fineSymbols?'每格 '+(1/per)+' mol/L · 两组同尺示意':'每格 0.05 mol/L · 不是真实分子',
    action=fineSymbols?'回到原格':'细分示意格 ×'+(finest/20);
  if(out.textContent!==text)out.textContent=text;
  if(can&&button.textContent!==action)button.textContent=action;
  button.setAttribute('aria-pressed',String(fineSymbols));
}
function scene(previous){
  // An intervening ordinary draw owns the current observation. A queued
  // scroll refresh must not outlive it, even if the same view was selected.
  retireScrollObservation();
  // A normal scene render and a live temperature-thumb preview cannot own
  // the same picture. An independent control (e.g. particles) supersedes
  // the contact; close its physical preview BEFORE drawing/attesting q.
  if(thermalTap)cancelThermal();
  scaleNote();
  const is3D=!!stage,angle=x=>((Math.round(x)%360)+360)%360;
  $('orbit').disabled=$('front').disabled=!is3D;
  for(const n of ['yaw','pitch','view-reset'])$(n).disabled=!is3D||view!=='orbit'||!orbit;
  $('orbit').setAttribute('aria-pressed',String(is3D&&view==='orbit'));
  $('front').setAttribute('aria-pressed',String(!is3D||view==='front'));
  $('angle').textContent=is3D&&view==='orbit'?'横 '+angle(camera.azimuth)+'° · 竖 '+angle(camera.elevation)+'°':'';
  canvas.hidden=!is3D;fallback.hidden=is3D;stageNote.hidden=!$('particles').checked;
  flatReceipt=null;
  if(!canPresent()){stage?.retirePresentation?.();syncSave();return false;}
  if(is3D){
    const painted=stage.render(observationSignature());
    if(painted===false){
      if(!stage.contextLost()){syncSave();return false;}
      const focus=parkContext(previous?.ok?previous:null),visible=scene();
      if(visible&&focus)fallback.focus({preventScroll:true});
      return visible;
    }
  }else{
    fallback.innerHTML=fallbackDiagram();
    if(pageActive&&canPresent()&&!fallback.hidden)flatReceipt=observationSignature();
  }
  syncSave();return true;
}
const transportSamples=new WeakSet();
let shownTarget=null,shownTargetExact=null;
const exactTime=()=>solution.paramsExact.t;
const atEnd=()=>exactTime()==='120';
function timeGrid(){
  const [whole,fraction='']=exactTime().split('.');
  return {tick:Number(whole)*100+Number(fraction.slice(0,2).padEnd(2,'0')),
    aligned:!/[1-9]/.test(fraction.slice(2))};
}
function syncTimeRange(){
  // The native .01 s grid must not occupy a genuine endpoint before
  // the exact classroom time reaches it. Never round the actual sample.
  const raw=exactTime();
  $('time').value=String(raw==='0'?0:raw==='120'?120:Math.max(.01,Math.min(119.99,solution.t)));
}
function timeDisplay(){
  const t=solution.t;
  if(t>0&&t<.01)return number(t);
  if(t>=119.995&&!atEnd())return '≈120';
  return t.toFixed(2);
}
function syncTarget(){
  if(editingTime)return;
  const raw=exactTime(),t=solution.t;
  // Compact only clock-derived editor text; the exact model and title
  // are retained even when a teacher repositions without editing.
  const sampled=transportSamples.has(solution);
  const rounded=String(Number(t.toFixed(5)));
  shownTarget=sampled&&t>0&&t<120
    ?t<.00001?t.toExponential(4):rounded==='120'?'119.99999':rounded
    :raw;
  shownTargetExact=raw;
  $('time-value').value=shownTarget;$('time-value').title=raw+' s';
}
function receiptKey(){return JSON.stringify(solution.paramsExact);}
function showEvidenceReceipt(text){
  const out=$('evidence-status');if(out.textContent!==text)out.textContent=text;
  evidenceReceipt=text?receiptKey():null;
}
function draw(previous){
  // Only acknowledge the observation currently presented. Keep its actual
  // saved entry in the notebook when a seek or a new setup retires the hint.
  // getState can publish the terminal sample, so park the old clock
  // before reading it when there is no drawable observation.
  if(!scene(previous)&&clock?.suspend())return;
  if(evidenceReceipt!==null&&evidenceReceipt!==receiptKey())showEvidenceReceipt('');
  liveReadings();
  const d=dirty(), clockState=clock?.getState()??{running:false}, records=notebook.getRecords(solution), saveCount=records.length;
  syncResetAction(d);
  const shown=timeDisplay(),out=$('time-now');
  out.textContent=shown+' s';out.title=exactTime()+' s';out.dataset.exactTime=exactTime();
  syncTimeRange();
  $('time').setAttribute('aria-valuetext',(timeGrid().aligned||transportSamples.has(solution)?shown:exactTime())+' 秒');
  syncTarget();
  const inputStatus=$('input-status');
  if(!d&&(solution.t>0||!inputStatus.textContent)){
    const cue=conditionCue();if(inputStatus.textContent!==cue)inputStatus.textContent=cue;
  }
  for(const id of ['run','step','t0','time','seek','time-value'])$(id).disabled=d;
  $('step').disabled=d||atEnd();
  presentedRunning=clockState.running;
  if(presentedRunning||d||exactTime()!=='0')canvas.style.cursor='';
  $('run').textContent=clockState.running?'暂停':atEnd()?'从头播放':'开始';
  $('mode-product').setAttribute('aria-pressed',String(mode==='product'));
  $('mode-rate').setAttribute('aria-pressed',String(mode==='rate'));
  for(const g of guesses)g.disabled=d;
  $('check').disabled=d||!prediction;
  $('check').textContent=checked?'收起理论上限':'核对理论上限';
  $('check').setAttribute('aria-expanded',String(checked&&!d));
  $('conversion-tools').hidden=d||!checked;
  syncSave();$('clear').disabled=d||!saveCount;
  notebook.render(evidence,{solution,series:basis,mode,prediction,checked:checked&&!d,conversionPercent,interval:syncRuler(records,d)});
}
function syncTime(t){
  const next=seekSnapshot?.t===t?seekSnapshot:C.solve({...currentConfig(),t:String(t)});
  const previous=solution;
  if(next.ok){if(next!==seekSnapshot)transportSamples.add(next);solution=next;}
  draw(next.ok&&next!==seekSnapshot&&previous.paramsExact.t!==next.paramsExact.t?previous:null);
}
clock=Q.create({
  onTime:syncTime,onStatus:()=>draw(),
  // Guard the actual scheduled callback. ResizeObserver and visibility
  // notifications can be delivered after the next clock tick.
  request:fn=>requestAnimationFrame(stamp=>{
    if(observationReady())fn(stamp);
  })
});
function onView(newView){
  cancelThermal();
  if(!stage)return;
  orbit?.cancel();view=newView;scene();
}
function connectOrbit(){
  if(!O||!stage)return null;
  return O.mount(canvas,{getCamera:()=>camera,onCamera:c=>{camera=c;scene();},enabled:()=>!!stage&&view==='orbit'&&!thermalTap?.drag});
}
function changeDraft(){
  cancelThermal();
  // Draft controls keep the last shown comparison while conditions are edited.
  // Do not read the live wall clock here: getState()/pause() can complete an
  // unseen end frame and repaint both chambers under the old configuration.
  const changed=dirty();
  syncResetAction(changed);
  if(changed)clock.suspend();
  clearProblem();
  if(changed)clearPrediction();
  $('input-status').textContent=changed?'先应用新参数。下方仍显示上一次的反应。':'条件未改。'+conditionCue();
  draw();
}
for(const map of Object.values(fields))for(const n of Object.values(map))n.addEventListener('input',changeDraft);
function applyConditions(){
  cancelThermal();clearProblem();
  const desired={...params(),t:0},next=C.solve(desired);
  if(!next.ok){
    const [group,key]=String(next.field).split('.');
    const e=fields[group]?.[key];
    problem.hidden=false;problem.textContent=(group==='alpha'?'甲组':group==='beta'?'乙组':'')+(errKey[key]||'')+'：'+(next.message||'参数无效。');
    if(e){e.setAttribute('aria-invalid','true');e.focus();}
    draw();return;
  }
  pauseTransport();cancelTimeDraft();solution=next;basis=C.series(desired);syncControls();clearPrediction();clock.reset();
  $('input-status').textContent='已归零。'+conditionCue();draw();
}
$('form').addEventListener('submit',event=>{event.preventDefault();applyConditions();});
$('reset').addEventListener('pointerdown',e=>{
  resetPress={action:$('reset').dataset.resetAction,key:JSON.stringify(currentConfig()),id:e.pointerId,
    valid:e.isPrimary!==false&&e.button===0};
});
$('reset').addEventListener('pointercancel',e=>{
  if(resetPress?.id===e.pointerId)resetPress.valid=false;
});
$('reset').addEventListener('click',e=>{
  const press=resetPress;resetPress=null;
  if(document.hidden||!pageActive)return;
  const d=dirty(),action=resetMode(d),control=$('reset');
  // A stale pointer press may have begun while this same button announced
  // the other action. Never turn a draft cancellation into a model reset.
  // Native keyboard/assistive clicks use the currently announced label.
  if(control.dataset.resetAction!==action){syncResetAction(d);return;}
  if(press&&(e.detail>0||['mouse','touch','pen'].includes(e.pointerType))&&
    (!press.valid||press.action!==action||press.key!==JSON.stringify(currentConfig())||
      Number.isFinite(e.pointerId)&&press.id!==e.pointerId))return;
  if(d){
    cancelThermal();clock.suspend();
    // Do not seek/reset, solve a replacement graph, clear the notebook, or
    // resume playback. Only discard the unapplied six input strings.
    syncControls();clearProblem();syncResetAction(false);
    $('input-status').textContent='已撤回未应用的修改。'+conditionCue();draw();return;
  }
  cancelThermal();pauseTransport();cancelTimeDraft();solution=C.solve();basis=C.series();clearProblem();syncControls();clearPrediction();clock.reset();
  $('input-status').textContent='已恢复示例；之前手动保存的记录仍在。';draw();
});
function clearTimeError(){
  $('time-error').hidden=true;$('time-error').textContent='';
  $('time-value').removeAttribute('aria-invalid');
}
function cancelTimeDraft(){editingTime=false;clearTimeError();}
function setTime(target,keepShortClockDisplay=false){
  cancelThermal();
  if(!observationReady())return false;
  const verified=C.solve({...currentConfig(),t:target});
  if(!verified.ok){
    const hint='请输入 0 至 120 的十进制秒数。';
    $('time-value').setAttribute('aria-invalid','true');$('time-error').hidden=false;$('time-error').textContent=hint;
    return false;
  }
  // An unchanged clock field is still a clock reading after "jump";
  // keep its short display without rounding the value recorded by the model.
  if(keepShortClockDisplay)transportSamples.add(verified);
  cancelTimeDraft();clock.pause();seekSnapshot=verified;
  try{clock.seek(verified.t);solution=verified;}finally{seekSnapshot=null;}
  draw();return true;
}
$('run').addEventListener('click',()=>{
  cancelThermal();
  if(dirty()||!observationReady())return;
  // Consume Pause before any sampling can end the old run. A delayed
  // frame may put wall time past 120 while the button still shows Pause.
  if(clock.pause())return;
  cancelTimeDraft();
  if(atEnd())setTime('0');
  else if(solution.t===120){
    // A valid time just below 120 can share the same IEEE Double. First
    // reach the endpoint, rather than silently restart the experiment.
    setTime('120');return;
  }
  clock.start();
});
$('time').addEventListener('input',e=>{
  if(!dirty()&&!setTime(e.currentTarget.value))syncTimeRange();
});
$('time').addEventListener('keydown',e=>{
  const {tick,aligned}=timeGrid();
  if(aligned||dirty()||$('time').disabled||e.defaultPrevented||e.isComposing||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return;
  // A rounded thumb is not the actual off-grid starting point. The first
  // ordinary arrow reaches the adjacent real .01 s stop, not the one beyond it.
  let stop;
  if(e.key==='Home')stop=0;
  else if(e.key==='End')stop=12000;
  else if(e.key==='ArrowLeft'||e.key==='ArrowDown')stop=tick;
  else if(e.key==='ArrowRight'||e.key==='ArrowUp')stop=tick+1;
  else return;
  e.preventDefault();
  if(!setTime(String(stop/100)))syncTimeRange();
});
function goTime(){
  if(dirty())return;
  const value=norm($('time-value').value),unchanged=!editingTime&&value===shownTarget;
  setTime(unchanged?shownTargetExact:value,unchanged&&transportSamples.has(solution));
}
$('time-form').addEventListener('submit',e=>{e.preventDefault();goTime();});
$('seek').addEventListener('click',e=>{e.preventDefault();goTime();});
$('time-value').addEventListener('focus',()=>{pauseTransport();$('time-value').select?.();});
$('time-value').addEventListener('input',()=>{editingTime=true;pauseTransport();clearTimeError();});
$('time-value').addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();goTime();}
  if(e.key==='Escape'){e.preventDefault();cancelTimeDraft();syncTarget();$('time-value').select?.();}
});
$('step').addEventListener('click',()=>{
  if(dirty()||atEnd())return;
  // Step from the last frame the teacher could see, not unseen wall time.
  // Preserve any valid decimal fraction, even during playback.
  clock.suspend();
  const [whole,tail]=exactTime().split('.'),next=Number(whole)+1;
  setTime(next>=120?'120':String(next)+(tail?'.'+tail:''),transportSamples.has(solution));
});
$('t0').addEventListener('click',()=>{if(!dirty())setTime('0');});
$('conditions').addEventListener('toggle',()=>{if($('conditions').open)liveReadings();});
$('speed').addEventListener('change',e=>{
  // Keep the chosen playback rate, but changing it in a collapsed
  // view must not sample or finish an unpresented reaction.
  if(!canPresent())pauseScene();
  clock.setSpeed(+e.currentTarget.value);
});
$('particles').addEventListener('change',scene);
$('orbit').addEventListener('click',()=>onView('orbit'));
$('front').addEventListener('click',()=>onView('front'));
$('yaw').addEventListener('click',()=>orbit?.turn(30,0));
$('pitch').addEventListener('click',()=>orbit?.turn(0,30));
$('view-reset').addEventListener('click',()=>orbit?.reset());
for(const m of ['product','rate'])$('mode-'+m).addEventListener('click',()=>{mode=m;draw();});
$('conversion').addEventListener('change',e=>{
  if(dirty()||!checked)return;
  const next=Number(e.currentTarget.value);
  if([25,50,75].includes(next)){conversionPercent=next;draw();}
});
for(const g of guesses)g.addEventListener('change',e=>{if(!dirty()){prediction=e.currentTarget.value;checked=false;draw();}});
$('fine-symbols').addEventListener('click',()=>{
  if(dirty()||!$('particles').checked||S.fineDensity(solution)<=20||!canPresent())return;
  // Repaint this committed frame. Do not advance the clock, regenerate the scientific result, or produce a notebook entry.
  fineSymbols=!fineSymbols;if(scene())liveReadings();
});
$('check').addEventListener('click',()=>{if(!dirty()&&prediction){checked=!checked;draw();}});
$('save').addEventListener('click',()=>{
  cancelThermal();
  if(dirty()||!observationReady()||!observationPresented()||!stageVisibleForRecord()){syncSave();return;}
  const r=notebook.record(solution);
  showEvidenceReceipt(r.ok?'已保存两组在这同一时刻的读数。':r.code==='duplicate'?'这个时刻已经保存。':'没有可保存的读数。');draw();
});
$('clear').addEventListener('click',()=>{cancelThermal();if(!dirty()){notebook.clear(solution);showEvidenceReceipt('已清除这一设置的记录。');draw();}});
// A tap selects an engraved 5-degree detent; the retained real form
// remains the exact (including fractional) keyboard-accessible input. A
// camera drag, fingertip chord, occluded mark or interrupted press cannot
// instead set a condition. Never reset a running or already shown sample.
function canSetTemp(){
  return !!stage&&!stage.contextLost?.()&&canPresent()&&!editingTime&&!dirty()&&exactTime()==='0'&&!presentedRunning;
}
// A new physical hit must belong to the actual submitted observation.
// An in-flight thumb preview deliberately has no normal observation receipt.
const canStartTemp=()=>canSetTemp()&&observationPresented();
const plainTemperatureTap=e=>Number.isFinite(e.pointerId)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
  e.button===0&&e.isPrimary!==false&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey;
function pickTemperature(e){return stage?.temperatureAt?.(e.clientX,e.clientY);}
function cancelThermal(){
  const held=thermalTap;thermalTap=null;
  if(!held?.drag)return;
  held.drag.close();
  try{if(canvas.hasPointerCapture?.(held.p))canvas.releasePointerCapture(held.p);}catch(_){}
  // The close only restores the normal picture if its actual submission
  // succeeds. Keep the existing record action synchronized to that proof.
  syncSave();
}
function sameThermal(a){
  if(!a||!canSetTemp()||solution!==a.config||camera!==a.camera||view!==a.view)return false;
  const r=canvas.getBoundingClientRect();return r.left===a.left&&r.top===a.top&&r.width===a.w&&r.height===a.h;
}
canvas.addEventListener('pointerdown',e=>{
  if(thermalTap){cancelThermal();return;}
  if(!plainTemperatureTap(e)||!canStartTemp())return;
  const hit=pickTemperature(e);if(!hit)return;
  // Physical contact owns its own preview/restore. A prior scroll refresh
  // may never submit a normal signature over that live preview.
  retireScrollObservation();
  // Engraved detents take a primary short contact, not a mouse chord.
  // A real copper-slider drag retains its existing continuous transaction.
  if(!hit.drag&&Number.isFinite(e.buttons)&&e.buttons!==1)return;
  const rect=canvas.getBoundingClientRect();
  thermalTap={...hit,p:e.pointerId,x:e.clientX,y:e.clientY,config:solution,view,camera,
    left:rect.left,top:rect.top,w:rect.width,h:rect.height,moved:false,kind:e.pointerType,at:e.timeStamp};
  if(hit.drag){
    try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)throw Error('capture');}
    catch(_){cancelThermal();return;}
    if(document.activeElement!==canvas)try{canvas.focus?.({preventScroll:true});}catch(_){}
    e.preventDefault?.();
  }
});
// One physical thumb owns an ordered preview, not a newer drag mixed
// with a delayed sample/release from another contact on the same pointer id.
function staleThermal(a,e){
  return (a.kind&&e.pointerType&&a.kind!==e.pointerType)||
    (Number.isFinite(a.at)&&Number.isFinite(e.timeStamp)&&e.timeStamp<a.at);
}
// A short contact owns the complete reported trajectory. The last point
// alone can return to the engraved detent after an actual drag excursion.
function plateContact(a,e,ending=false){
  const close=p=>Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&
    Math.hypot(p.clientX-a.x,p.clientY-a.y)<3&&p.isPrimary!==false&&
    !p.shiftKey&&!p.ctrlKey&&!p.altKey&&!p.metaKey;
  if(!close(e)||(Number.isFinite(e.buttons)&&e.buttons!==(ending?0:1)))return false;
  let last=a.at;
  try{
    for(const sample of e.getCoalescedEvents?.()??[]){
      if(!close(sample)||(a.kind&&sample.pointerType&&a.kind!==sample.pointerType)||
        (Number.isFinite(sample.buttons)&&sample.buttons!==1&&!(ending&&sample.buttons===0))||
        (Number.isFinite(last)&&Number.isFinite(sample.timeStamp)&&sample.timeStamp<last)||
        (Number.isFinite(e.timeStamp)&&Number.isFinite(sample.timeStamp)&&sample.timeStamp>e.timeStamp))return false;
      if(Number.isFinite(sample.timeStamp))last=sample.timeStamp;
    }
  }catch(_){return false;}
  return true;
}
function dragSample(a,e){
  if(!sameThermal(a)||!canvas.hasPointerCapture?.(a.p)||e.isPrimary===false||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||
    (e.type==='pointermove'&&Number.isFinite(e.buttons)&&e.buttons!==1)){cancelThermal();return null;}
  if(!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<3){
    if(Number.isFinite(e.timeStamp))a.at=e.timeStamp;
    return a.drag.currentExact??a.drag.current;
  }
  a.moved=true;const value=a.drag.sample(e.clientX,e.clientY);
  if(value===null||!a.drag.preview(value)){cancelThermal();return null;}
  // This is an uncommitted mechanical view, so the original recording
  // control must not still advertise the previous normal frame.
  syncSave();
  if(Number.isFinite(e.timeStamp))a.at=e.timeStamp;
  return value;
}
canvas.addEventListener('pointermove',e=>{
  if(thermalTap?.drag&&e.pointerId===thermalTap.p){
    const a=thermalTap;
    if(!canvas.hasPointerCapture?.(a.p))cancelThermal();
    else if(!staleThermal(a,e))dragSample(a,e);
    e.preventDefault?.();return;
  }
  if(e.buttons===0&&e.pointerType!=='touch')canvas.style.cursor=canStartTemp()&&pickTemperature(e)?'pointer':'';
  if(thermalTap&&e.pointerId===thermalTap.p){
    const a=thermalTap;if(staleThermal(a,e)){cancelThermal();return;}
    if(!sameThermal(a)||!plateContact(a,e))cancelThermal();
    else if(Number.isFinite(e.timeStamp))a.at=e.timeStamp;
  }
});
canvas.addEventListener('pointerup',e=>{
  const a=thermalTap;if(!a||a.p!==e.pointerId)return;
  if(a.drag){
    if(!canvas.hasPointerCapture?.(a.p)){cancelThermal();return;}
    if(staleThermal(a,e))return;
    if(Number.isFinite(e.buttons)&&e.buttons!==0){cancelThermal();return;}
  }else if(staleThermal(a,e)){cancelThermal();return;}
  if(!plainTemperatureTap(e)||!sameThermal(a)||(!a.drag&&!observationPresented())){cancelThermal();return;}
  let b;
  if(a.drag){const value=dragSample(a,e);if(value!==null)b={id:a.id,value};cancelThermal();}
  else{
    const contact=plateContact(a,e,true);cancelThermal();if(!contact)return;
    b=pickTemperature(e);if(!b||b.id!==a.id||b.rail!==a.rail||b.value!==a.value)return;
  }
  if(!b)return;
  const field=fields[b.id].temperature;if(field.value===String(b.value))return;
  field.value=String(b.value);applyConditions();
});
for(const k of ['pointercancel','lostpointercapture','pointerleave'])canvas.addEventListener(k,cancelThermal);
canvas.addEventListener('keydown',e=>{
  if(!thermalTap||e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  cancelThermal();orbit?.cancel?.();e.preventDefault();
});
function pauseScene(){retireScrollObservation();if(resetPress)resetPress.valid=false;cancelThermal();clock.suspend();orbit?.cancel();}
canvas.addEventListener('webglcontextlost',e=>{
  cancelThermal();e.preventDefault();webglEpoch++;
  const focus=parkContext(null);draw();
  if(focus&&!fallback.hidden)fallback.focus({preventScroll:true});
});
function restoreIfReady(){
  if(!restoreRequested||!retainedStage||retainedStage.contextLost?.()||document.hidden||!hasLayout(viewport))return false;
  // A retained backing store can be nonzero while the actual canvas has no
  // CSS box. Keep the working fallback and its focus until layout returns.
  canvas.hidden=false;
  if(!hasLayout(canvas)){canvas.hidden=true;return false;}
  const target=retainedStage,focused=document.activeElement===fallback;
  restoreRequested=false;stage=target;retainedStage=null;draw();
  if(focused&&stage===target&&!canvas.hidden)canvas.focus({preventScroll:true});
  return true;
}
canvas.addEventListener('webglcontextrestored',()=>{
  if(!retainedStage)return;
  const ticket=webglEpoch;
  requestAnimationFrame(()=>{
    if(!retainedStage||ticket!==webglEpoch)return;
    restoreRequested=true;restoreIfReady();
  });
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pauseScene();retireObservation();}
  else if(!restoreIfReady())scene();
});
window.addEventListener('blur',pauseScene);
window.addEventListener('pagehide',()=>{pageActive=false;pauseScene();retireObservation();});
window.addEventListener('pageshow',()=>{pageActive=true;if(!restoreIfReady())scene();});
const lab=$('lab');
$('full').addEventListener('click',async()=>{try{await lab.requestFullscreen();$('full-status').textContent='';}catch{$('full-status').textContent='当前窗口无法进入全屏，可用浏览器全屏。';}});
$('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('fullscreenchange',()=>{const active=document.fullscreenElement===lab;$('exit').hidden=!active;(active?$('exit'):$('full')).focus();scene();});
// Scrolling moves the actual canvas rectangle and the old stage receipt
// correctly expires. When the pupil can again see the stage, request one
// ordinary observation draw, rather than re-signing the old frame or making
// an off-screen record action authoritative. Never auto-seek or start time.
function retireScrollObservation(){
  scrollTicket=null;
  if(scrollObservationFrame){cancelAnimationFrame(scrollObservationFrame);scrollObservationFrame=0;}
}
function scrollObservationTicket(){
  const r=(stage?canvas:fallback).getBoundingClientRect();
  return {owner:stage,epoch:webglEpoch,sample:solution,camera,view,
    particles:$('particles').checked,fineSymbols,rect:[r.left,r.top,r.width,r.height]};
}
function sameScrollObservation(t){
  if(!t||thermalTap||!pageActive||document.hidden||dirty()||stage!==t.owner||webglEpoch!==t.epoch||
    solution!==t.sample||camera!==t.camera||view!==t.view||$('particles').checked!==t.particles||fineSymbols!==t.fineSymbols)return false;
  const r=(stage?canvas:fallback).getBoundingClientRect();
  return [r.left,r.top,r.width,r.height].every((v,i)=>v===t.rect[i]);
}
function stageVisibleForRecord(){
  const surface=stage?canvas:fallback,box=surface.getBoundingClientRect(),vv=window.visualViewport;
  const left=vv?.offsetLeft??0,top=vv?.offsetTop??0,
    wide=vv?.width??window.innerWidth,high=vv?.height??window.innerHeight;
  if(surface.hidden||!canPresent()||![left,top,wide,high,box.width,box.height].every(Number.isFinite)||
     wide<=0||high<=0)return false;
  const width=Math.max(0,Math.min(box.right,left+wide)-Math.max(box.left,left)),
    height=Math.max(0,Math.min(box.bottom,top+high)-Math.max(box.top,top));
  // This is a visibility prerequisite, never a replacement for proof of a
  // real current stage frame. At least half the observation must be visible.
  return width*height>=box.width*box.height*.5;
}
function onStageScroll(){
  if(!pageActive||document.hidden){retireScrollObservation();return;}
  const stillPresented=observationPresented();
  syncSave();
  const visible=stageVisibleForRecord();
  if(!stillPresented||!visible)cancelThermal();
  if(stillPresented||dirty()||!visible||thermalTap){retireScrollObservation();return;}
  // Coalesce a scroll burst onto the newest exact viewport and immutable
  // sample. A later draw, physical contact or page pause retires this lease.
  scrollTicket=scrollObservationTicket();
  if(scrollObservationFrame)return;
  scrollObservationFrame=requestAnimationFrame(()=>{
    scrollObservationFrame=0;const ticket=scrollTicket;scrollTicket=null;
    if(sameScrollObservation(ticket)&&stageVisibleForRecord()&&!observationPresented())scene();
  });
}
window.addEventListener('scroll',onStageScroll,{capture:true,passive:true});
window.visualViewport?.addEventListener?.('scroll',onStageScroll,{passive:true});
window.visualViewport?.addEventListener?.('resize',onStageScroll,{passive:true});
function reflow(){cancelThermal();if(!restoreIfReady()&&!scene())pauseScene();}
if(typeof ResizeObserver==='function'){
  const size=new ResizeObserver(reflow);
  for(const surface of [viewport,canvas,fallback])size.observe(surface);
}else window.addEventListener('resize',reflow);
syncControls();orbit=connectOrbit();draw();
})();
