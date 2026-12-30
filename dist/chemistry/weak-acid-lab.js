(()=>{
'use strict';
const $=id=>document.getElementById('weak-'+id);
const C=globalThis.WeakAcidCore,E=globalThis.WeakAcidEvidence,O=globalThis.BuoyancyOrbit;
if(!C||!O)return;
const keys=['initial','factor'],viewport=$('viewport'),canvas=$('canvas'),side=$('side');
const region=viewport.closest('.theater'),sideCaption=side.querySelector('p'),readScale=$('read-scale'),readPH=$('read-ph'),readAliquot=$('read-aliquot');
const acidRegion=region.getAttribute('aria-label'),acidCaption=sideCaption.textContent;
const orbitLabel=viewport.getAttribute('aria-label'),dataLabel='双筒数值对照，当前视角不能拖动或旋转。';
const shape=()=>({azimuth:349,elevation:19}), digits=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:7,useGrouping:false});
const tell=(id,t)=>{const q=$(id);if(q.textContent!==t)q.textContent=t;};
let applied=Object.fromEntries(keys.map(k=>[k,String(C.defaults[k])])),result=C.solve(applied),dirty=false,rows=[];
let camera=shape(),zoom=1,view='orbit',readReturn='orbit',particles=false,stage=null,frame=0,lastGraph='';
let boardMode='aliquot';
const modes=['aliquot','stock','diluted'];
function chooseBoard(mode){
  if(!modes.includes(mode)||mode===boardMode)return;
  clearPointers();boardMode=mode;
  // A physical board selected during a temporary fallback should remain available after restoration.
  if(mode!=='aliquot'&&!stage&&retainedStage){particles=true;$('particles').checked=true;}
  if($('board-choice'))$('board-choice').value=mode;
  present();
}
$('board-choice')?.addEventListener('change',()=>chooseBoard($('board-choice').value));
function chargeData(fixed){
  const wrap=$('board-choice-wrap'),text=$('charge-values'),paint=$('charge-data');
  if(!wrap||!text||!paint)return;
  wrap.hidden=!fixed&&!particles;
  const active=!wrap.hidden&&boardMode!=='aliquot';
  text.hidden=!active;paint.hidden=!active||!fixed;
  if(!active){if(text.textContent)text.textContent='';return;}
  const s=result[boardMode],name=boardMode==='stock'?'原液':'稀释液',
    exp=n=>n===0?'0':String(Number(n.toPrecision(4))),
    caption=name+'模型浓度（约，mol/L）：H₃O⁺ '+exp(s.h)+'；A⁻ '+exp(s.anion)+'；OH⁻ '+exp(s.oh)+'。条长以本样本 H₃O⁺ 为 100%，不能跨样本比较浓度。';
  tell('charge-values',caption);
  if(fixed){
    $('charge-anion').style.width=(100*s.anion/s.h)+'%';$('charge-oh').style.width=(100*s.oh/s.h)+'%';
    paint.setAttribute('aria-label','正电荷是 H₃O⁺，负电荷由 A⁻ 与 OH⁻ 构成。'+caption);
  }
}
let retainedStage=null,contextEpoch=0,restoreFrame=0,returnFocus=null;
let retryable=false,retried=false,retryAt=0;
const inputs=new Map();let ruler=null,phTap=null;
const canReadScale=()=>stage?.supportsVolumeRead===true&&
  viewport.clientWidth>=270&&viewport.clientHeight>=145;
try{stage=globalThis.WeakAcidStage?.create(canvas)??null;}catch(_){}
const num=(n)=>digits.format(n);
const observationKey=params=>JSON.stringify(params);
const concentration=(n)=>{
  if(n===0)return '0';
  if(n>=.001)return String(Number(n.toPrecision(7)));
  const [raw,exponent]=n.toExponential(n>=9.9999999e-8&&n<1.0001e-7?8:5).split('e');
  let mantissa=raw.replace(/0+$/,'');
  if(mantissa.endsWith('.'))mantissa=mantissa.slice(0,-1);
  return mantissa+'e'+Number(exponent);
};
// Settings identify experiments; unlike measurement readouts their compact
// presentation must not collapse two distinct accepted model values.
const parameterText=(value,format=num)=>{
  const short=format(value);
  return Number(short)===value?short:String(value);
};
const displayDigits=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
const percent=(p)=>{
  if(p===null)return '不适用';
  const v=p*100,s=displayDigits.format(v);
  if(v>0&&s==='0')return '＜0.001%';
  if(v<100&&s==='100')return '＜100%';
  return s+'%';
};
const ph=p=>p===7?'7':p<7&&displayDigits.format(p)==='7'?'略低于 7':displayDigits.format(p);
function readings(k,v,readoutComparison){
  const d=readoutComparison?.display[k];
  const out=d?{alpha:d.alpha,ph:d.pH,h:d.h,anion:d.anion}:
    {alpha:percent(v.alpha),ph:ph(v.pH),h:concentration(v.h),anion:concentration(v.anion)};
  for(const [name,value] of Object.entries(out)){
    tell(k+'-'+name,value);const e=$(k+'-'+name),f=name==='ph'?'pH':name;
    const raw=v[f]===null?'':String(v[f]),order=readoutComparison?.order[k]?.[f];
    e.dataset.value=raw;
    const direction=order?'；本组两列中'+(order==='higher'?'较大':'较小'):'';
    if(order)e.setAttribute('data-pair-order',order);else e.removeAttribute('data-pair-order');
    e.title=raw===''?'不适用':'原始模型值：'+raw+direction;
    if(name==='ph'&&value.startsWith('略低于 7'))e.setAttribute('aria-label','pH '+raw+'，略低于 7，不是纯水。'+direction);
    else if(name==='h'||name==='anion'||order)e.setAttribute('aria-label',value+'；'+e.title);
    else e.removeAttribute('aria-label');
  }
}
function sampleCaptions(){
  // Follow the accepted sample, never a pending field edit or a rounded pH.
  const pure=result.stock.alpha===null;
  region.setAttribute('aria-label',pure?'纯水参照双筒读数':acidRegion);
  sideCaption.textContent=pure?'两杯都是纯水，pH 均为 7。':acidCaption;
}
function panel(){
  const compared=E?.format?.comparison?.(result)??null;
  readings('stock',result.stock,compared);readings('diluted',result.diluted,compared);
  const factor=result.params.factor,display=parameterText(factor),volume=$('visual-factor');
  tell('visual-factor',display);
  volume.dataset.value=String(factor);
  volume.style.fontSize=display.length>8?'clamp(.82rem, 4vw, 1.15rem)':'';
  volume.style.overflowWrap='anywhere';
  $('save').disabled=dirty||ruler!==null;$('revert').disabled=!dirty;$('apply').disabled=!dirty;
  for(const button of $('records').querySelectorAll('.weak-review'))button.disabled=dirty||ruler!==null;
  $('particles').checked=particles;
}
function queue(){if(!frame&&!restoreFrame)frame=requestAnimationFrame(draw);}
function present(){
  if(frame){cancelAnimationFrame(frame);frame=0;}
  draw();
}
function clearPointers(){
  phTap=null;dropRuler(false);
  const ids=[...inputs.keys()];inputs.clear();
  for(const id of ids)try{
    if(viewport.hasPointerCapture(id))viewport.releasePointerCapture(id);
  }catch(_){}
}
function degrade(recoverable,retry=false){
  contextEpoch++;
  if(restoreFrame){cancelAnimationFrame(restoreFrame);restoreFrame=0;}
  const active=document.activeElement,previous=stage,
    relocate=previous&&['orbit','view-reset','particles','read-scale','read-ph','read-aliquot'].some(id=>$(id)===active);
  stage=null;
  if(recoverable){
    if(previous)retainedStage=previous;
    retryable=retry;retryAt=performance.now()+120;
    if(relocate)returnFocus=active;
  }else{
    // A render exception is not a browser promise to restore its context.
    try{(previous??retainedStage)?.destroy();}catch(_){}
    retainedStage=null;returnFocus=null;retryable=retried=false;
  }
  clearPointers();
  present();
  if(relocate)viewport.focus({preventScroll:true});
  // One immediate retry of a transient submission failure. A real context
  // loss still waits for the browser's own trusted restoration notification.
  if(retryable&&!retried&&retainedStage&&!retainedStage.hasLostContext?.()){
    retried=true;requestRestore(false,true);
  }
}
function requestRestore(trusted,immediate=false){
  if(!retainedStage||restoreFrame||!trusted&&(!retryable||retainedStage.hasLostContext?.()||document.hidden||
    !immediate&&performance.now()<retryAt))return;
  const ticket=contextEpoch;
  if(frame){cancelAnimationFrame(frame);frame=0;}
  restoreFrame=requestAnimationFrame(()=>{
    restoreFrame=0;
    if(ticket!==contextEpoch||!retainedStage||!trusted&&(document.hidden||retainedStage.hasLostContext?.()))return;
    stage=retainedStage;retainedStage=null;retryable=false;
    const target=returnFocus;returnFocus=null;
    present();
    if(stage&&target&&!target.disabled&&document.activeElement===viewport)target.focus({preventScroll:true});
    else if(!stage&&target&&!returnFocus)returnFocus=target;
  });
}
function draw(){
  frame=0;
  // A burst of pointer samples is a single presented observation: update
  // the neutral liquid, equilibrium values and chart in the same RAF.
  if(ruler&&ruler.pending!=null){
    const g=ruler,v=g.pending;g.pending=null;
    if(!validRuler(g))dropRuler(false);
    else if(result.params.factor!==v){
      const q=C.solve({...applied,factor:String(v)});
      if(q.ok){result=q;$('factor').value=String(v);panel();}
    }
  }
  const ready=canReadScale(),phReady=stage?.supportsPHRead===true,phClose=view==='ph-read'&&phReady;
  if(view==='volume-read'&&stage&&!ready)view=readReturn;
  if(view==='aliquot-read'&&stage&&(!particles||!stage.supportsAliquotRead))view=readReturn;
  const fixed=view==='front'||!stage,close=view==='volume-read'&&ready,
    highClose=close&&result.params.factor>10,
    aliquotReady=!!stage?.supportsAliquotRead&&particles&&!fixed,aliquotClose=aliquotReady&&view==='aliquot-read';
  canvas.hidden=fixed;side.hidden=!fixed;
  viewport.dataset.view=aliquotClose?'aliquot-read':phClose?'ph-read':close?'volume-read':fixed?'data':'orbit';
  viewport.style.touchAction=close||phClose||aliquotClose?'pan-y':'';
  const chargeBoard=boardMode!=='aliquot',boardDesc=boardMode==='stock'?'原液电荷':boardMode==='diluted'?'稀释液电荷':'等体积酸根';
  chargeData(fixed);
  const label=aliquotClose?(chargeBoard?boardDesc+'量板，按 Esc 回原视角。':'等体积取样的酸根相对量，按 Esc 回原视角。'):phClose?'原液和稀释液的模型 pH 对比尺，按 Esc 回原视角。':highClose?'原液和稀释液同倍率局部读尺，画面高度不能直接比较。按 Esc 回原视角。':close?'同尺近看原液和稀释液液位。按 Esc 回原视角。':fixed?dataLabel:orbitLabel;
  if(readScale){
    readScale.hidden=!ready;readScale.disabled=!ready;
    readScale.setAttribute('aria-pressed',String(close));
    tell('read-scale',close?'返回原视角':'近看液位');
  }
  if(readPH){
    readPH.hidden=!phReady;readPH.disabled=!phReady;readPH.setAttribute('aria-pressed',String(phClose));
    tell('read-ph',phClose?'返回原视角':'近看 pH 尺');
  }
  if(readAliquot){
    readAliquot.hidden=!aliquotReady;readAliquot.disabled=!aliquotReady;readAliquot.setAttribute('aria-pressed',String(aliquotClose));
    tell('read-aliquot',aliquotClose?'返回原视角':chargeBoard?'近看'+boardDesc:'近看等体积取样');
  }
  if(viewport.getAttribute('aria-label')!==label)viewport.setAttribute('aria-label',label);
  $('orbit').disabled=!stage;$('view-reset').disabled=!stage;$('particles').disabled=fixed||close||phClose;
  $('orbit').setAttribute('aria-pressed',String(!fixed&&!close&&!phClose&&!aliquotClose));$('front').setAttribute('aria-pressed',String(fixed));
  const a=O.angles(camera);
  tell('angle',aliquotClose?(chargeBoard?boardDesc:'等体积 · A⁻ 对比'):phClose?'同尺 · 模型 pH':highClose?'同倍率 · 局部读尺':close?'同尺度 · 0–10 V₀':fixed?'正面数据':Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°');
  const fallback=retainedStage?'3D 暂不可用，仍可改参数与记录。':'本设备显示数值和证据图；仍可改参数与记录。';
  const note=result.stock.alpha===null?'纯水参照：弱酸电离比例不适用。'+(stage?'':retainedStage?fallback:'仍可改参数与记录。')
    :!stage?fallback
    :fixed?'只比较同一份酸在不同相对体积下的读数。'
    :particles&&chargeBoard?'点台前量板近看同一样本的正负电荷；上方 40 格仍只表示弱酸电离比例。':particles?'上方 40 格看已电离的比例；点击台前的双条板，比较两份等体积样本含有多少酸根。'
    :close?'同一份弱酸，同尺近看液位；容器颜色不代表浓度。':'同一份弱酸，点右筒刻度或拖游标改倍数，点台中模型尺近看 pH；容器颜色不代表浓度。';
  tell('view-note',aliquotClose&&chargeBoard?'上条 H₃O⁺ 为本样本 100%，下条是 A⁻ 与 OH⁻ 的相对电荷；不同样本条长不能直接比较浓度。':aliquotClose?(result.stock.anion>0?'同取等体积，条长比较所含酸根，原液为 1。不是电离百分比。':'纯水参照：两份样本均无酸根，不能用原液作相对量的分母。'):phClose?'橙色原液、青色稀释液，共用同一条 pH 刻度。<7 是极接近 7 的酸性；=7 是纯水参照。两者都是计算值。':highClose?'同倍率局部分窗，可对应不同高度。只按刻度比较，不直接比较画面高度。':note);
  if(!fixed){
    try{
      const active=stage,ok=active.render({result,camera:{...camera,zoom},view:aliquotClose?'aliquot-read':phClose?'ph-read':close?'volume-read':'orbit',showParticles:particles,boardMode});
      if(ok===false){degrade(!!active.hasPresented,!active.hasLostContext?.());return;}
      retried=false;
    }catch(_){degrade(stage?.hasLostContext?.()===true);return;}
  }
  const theory=$('theory').checked;
  const k=result.params.initial+'|'+result.params.factor+'|'+theory+'|'+$('graph').clientWidth;
  if(k!==lastGraph){lastGraph=k;E?.render($('graph'),{result,showTheory:theory});}
  if(!stage&&retryable)requestRestore(false);
}
function message(s,bad=false){
  $('status').dataset.error=String(bad);tell('status',s);
}
function setInput(next,resync=false,concentrationDraft=null){
  dropRuler(false);
  const q=C.solve(next);
  for(const k of keys)$(k).removeAttribute('aria-invalid');
  if(!q.ok){
    if(keys.includes(q.field)){$(q.field).setAttribute('aria-invalid','true');$(q.field).focus();}
    dirty=true;message((q.message??'请检查实验参数。')+' 最新草稿未应用，仍显示上一组。',true);panel();return false;
  }
  // A receipt describes the last accepted comparison it was issued for,
  // not a different group subsequently submitted or selected by a shortcut.
  if(observationKey(q.params)!==observationKey(result.params))tell('history-status','');
  applied={...next};result=q;dirty=concentrationDraft!==null;sampleCaptions();
  if(resync)for(const k of keys)$(k).value=k==='initial'&&concentrationDraft?concentrationDraft.text:String(applied[k]);
  if(concentrationDraft?.invalid)$('initial').setAttribute('aria-invalid','true');
  message(concentrationDraft?'已按上次确认的浓度更新倍数；浓度草稿未应用。':
    q.stock.alpha===null?'已应用纯水参照。没有弱酸可计算电离比例。':'已应用。两组酸的总量相同，只比较体积变化。',
    concentrationDraft?.invalid===true);
  // The newly readable/savable numbers and their physical volume/ratio
  // must belong to the same submitted observation, even before the next RAF.
  panel();present();return true;
}
$('form').addEventListener('submit',e=>{e.preventDefault();if(dirty)setInput(Object.fromEntries(keys.map(k=>[k,$(k).value])));});
for(const k of keys)$(k).addEventListener('input',()=>{const typed=$(k).value;dropRuler(true);$(k).value=typed;dirty=true;$(k).removeAttribute('aria-invalid');message('修改后先点「应用参数」，上一组数据暂时保留。');panel();});
$('revert').addEventListener('click',()=>{dirty=false;for(const k of keys){$(k).value=String(applied[k]);$(k).removeAttribute('aria-invalid');}message('已还原未应用的输入。');panel();});
function setFactor(factor){
  // This shortcut acts on the last accepted specimen, never on a second
  // unsent parameter. Keep the original input and its existing error state.
  const initial=$('initial');
  const draft=dirty&&initial.value!==String(applied.initial)
    ?{text:initial.value,invalid:initial.getAttribute('aria-invalid')==='true'}:null;
  setInput({...applied,factor},true,draft);
}
$('ten').addEventListener('click',()=>setFactor('10'));
$('no-dilution').addEventListener('click',()=>setFactor('1'));
$('pure').addEventListener('click',()=>setInput({...applied,initial:'0'},true));
$('particles').addEventListener('change',()=>{dropRuler(false);particles=$('particles').checked;queue();});
$('theory').addEventListener('change',queue);
function review(item){
  if(document.hidden||dirty||ruler||inputs.size||phTap||!rows.includes(item))return;
  if(observationKey(result.params)!==item.key){
    const prior=JSON.parse(item.key),next=Object.fromEntries(keys.map(k=>[k,String(prior[k])]));
    if(!setInput(next,true))return;
  }
  tell('history-status','已复看原记录，未新增记录。');
  viewport.focus({preventScroll:true});region.scrollIntoView({block:'start'});
}
function journal(){
  const t=$('records');t.replaceChildren();
  for(const item of rows){
    const tr=document.createElement('tr');
    for(const [i,col] of item.cells.entries()){
      const td=document.createElement('td');
      if(i===0){
        const button=document.createElement('button');button.type='button';button.className='weak-review';button.textContent=col;
        button.setAttribute('aria-label','复看 '+item.cells[0]+'，'+item.cells[1]);
        button.disabled=dirty||ruler!==null;button.addEventListener('click',()=>review(item));td.append(button);
      }else td.textContent=col;
      if(i<2){
        td.dataset.value=String(item.exact.params[i===0?'initial':'factor']);
        td.title='原始模型参数：'+td.dataset.value;
      }else{
        const key=['alpha','h','anion','pH'][i-2],a=item.exact.stock[key],b=item.exact.diluted[key];
        td.dataset.stockValue=a===null?'':String(a);td.dataset.dilutedValue=b===null?'':String(b);
        td.title='原液：'+(a??'不适用')+' → 稀释后：'+(b??'不适用')+
          (item.order?.stock[key]?'；↑/↓ 为本组两列实际值较大/较小':'');
      }
      tr.append(td);
    }
    t.append(tr);
  }
}
$('save').addEventListener('click',()=>{
  if(dirty||ruler)return;
  if(stage&&view!=='front'&&stage.hasPresented?.()===false)present();
  const {stock,diluted,params}=result,key=observationKey(params);
  if(rows.some(row=>row.key===key)){tell('history-status','这一组已记录。');return;}
  const compared=E?.format?.comparison?.(result);
  const cmp=(field,fn)=>compared?compared.display.stock[field]+' → '+compared.display.diluted[field]:fn(stock)+' → '+fn(diluted);
  rows.unshift({key,exact:{params,stock,diluted},order:compared?.order,cells:[parameterText(params.initial,concentration)+' mol/L',parameterText(params.factor)+' 倍',
    cmp('alpha',x=>percent(x.alpha)),cmp('h',x=>concentration(x.h)),cmp('anion',x=>concentration(x.anion)),cmp('pH',x=>ph(x.pH))]});
  const replaced=rows.length>8;
  if(replaced)rows.pop();
  journal();tell('history-status',replaced?'已记录本组，已替换最早一组（仅保留最近 8 组）。':'已记录，可只改一个参数做下一组。');
});
const rotate=(x,y)=>{camera=O.turn(camera,x,y);queue();};
const scale=f=>{zoom=Math.min(2.45,Math.max(.75,zoom*f));queue();};
const distance=()=>{const p=[...inputs.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
// The committed comparison remains the owner of the journal. A live
// preview moves both real menisci/cursors and the mathematical readout.
// Only release can commit it; cancellation restores the exact typed setting.
function dropRuler(paint){
  const g=ruler;if(!g)return false;
  ruler=null;result=g.before;$('factor').value=g.beforeText;viewport.style.cursor=g.previousCursor;
  try{if(viewport.hasPointerCapture(g.id))viewport.releasePointerCapture(g.id);}catch(_){}
  panel();if(paint)present();return true;
}
const buttonPointer=e=>e.pointerType==='mouse'||e.pointerType==='pen';
const pressedAlone=e=>!Number.isInteger(e.buttons)||e.buttons===1;
const tapBox=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
const sameTapBox=b=>{const now=tapBox();return now[2]>0&&now[3]>0&&now.every((n,i)=>n===b[i]);};
const tapPosition=(t,e)=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
  Math.hypot(e.clientX-t.x,e.clientY-t.y)<=5;
function ownsReadTap(t,e,ending=false){
  return stage===t.stage&&stage?.hasPresented?.()!==false&&viewport.hasPointerCapture?.(t.id)===true&&
    e.isPrimary!==false&&e.pointerType===t.kind&&sameTapBox(t.box)&&
    (!t.buttonOnly||(!Number.isInteger(e.buttons)||e.buttons===(ending?0:1))&&e.button<=0);
}
function readTapSamples(t,e){
  return (e.getCoalescedEvents?.()??[]).every(n=>tapPosition(t,n)&&n.isPrimary!==false&&
    (!n.pointerType||n.pointerType===t.kind)&&(!t.buttonOnly||n.button<=0||n.button===undefined)&&
    (!t.buttonOnly||pressedAlone(n)));
}
function validRuler(g){
  const r=canvas.getBoundingClientRect();
  return !document.hidden&&!dirty&&stage&&stage.hasPresented?.()!==false&&view==='orbit'&&viewport.hasPointerCapture?.(g.id)&&
    Math.abs(r.width-g.hit.width)<1&&Math.abs(r.height-g.hit.height)<1&&
    Math.abs(r.left-g.hit.left)<1&&Math.abs(r.top-g.hit.top)<1&&r.width>0&&r.height>0;
}
function rulerValue(g,e){
  if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;
  const dx=e.clientX-g.x,dy=e.clientY-g.y,projection=dx*g.hit.xSlope+dy*g.hit.ySlope;
  // Returning the same physical slider to its pickup position also
  // restores a precisely typed fractional setting, even after exploring
  // another volume. Away from that grip, the original whole-tick ruler
  // remains the quick control; engraving taps still select whole ticks.
  if(g.hit.kind==='cursor'&&Math.abs(projection)<.5)return g.before.params.factor;
  return Math.max(1,Math.min(100,Math.round((g.hit.kind==='cursor'?g.before.params.factor:g.hit.factor)+projection)));
}
function previewRuler(g,v){
  if(g.pending===v||g.pending==null&&result.params.factor===v)return;
  if(v!==g.before.params.factor)g.moved=true;
  g.pending=v;queue();
}
viewport.addEventListener('pointerdown',e=>{
  if(ruler){if(e.pointerId!==ruler.id)dropRuler(true);return;}

  const inspecting=view==='aliquot-read';
  if(document.hidden||(!inspecting&&view!=='orbit')||!stage||inputs.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
  if(stage.hasPresented?.()===false){present();return;}
  const hit=!inspecting&&!dirty&&!inputs.size&&!document.hidden&&!frame&&!restoreFrame&&e.isPrimary!==false&&
    stage.dilutionGrip?.(e.clientX,e.clientY);
  if(hit){
    // A real volume grip owns just one unchorded primary contact.
    if(e.button!==0||buttonPointer(e)&&!pressedAlone(e))return;
    ruler={id:e.pointerId,kind:e.pointerType,buttonOnly:buttonPointer(e),x:e.clientX,y:e.clientY,hit,before:result,beforeText:$('factor').value,moved:false,previousCursor:viewport.style.cursor||''};
    viewport.style.cursor='grabbing';
    try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);
      if(!viewport.hasPointerCapture(e.pointerId)){dropRuler(false);return;}
    }catch(_){dropRuler(false);return;}
    panel();if(hit.kind==='engraving'){const v=rulerValue(ruler,e);if(v!==null)previewRuler(ruler,v);}
    e.preventDefault();return;
  }
  const target=!inputs.size&&!document.hidden&&!frame&&!restoreFrame&&e.isPrimary!==false&&e.button===0&&
    (!buttonPointer(e)||pressedAlone(e))&&inspectionAt(e.clientX,e.clientY);
  if(inspecting&&(typeof target!=='string'||!target.startsWith('board:'))){phTap=null;return;}
  // The readout/board tap owns the same actually presented surface for
  // one contact. It is separate from the dilution drag and camera motion.
  phTap=target?{id:e.pointerId,x:e.clientX,y:e.clientY,result,camera,zoom,target,view,boardMode,
    stage,kind:e.pointerType,buttonOnly:buttonPointer(e),box:tapBox()}:null;
  inputs.set(e.pointerId,{x:e.clientX,y:e.clientY});try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);}catch(_){}
  if(phTap&&viewport.hasPointerCapture?.(e.pointerId)!==true)phTap=null;
  e.preventDefault();
});
viewport.addEventListener('pointermove',e=>{
  if(ruler){
    const g=ruler;if(e.pointerId!==g.id)return;
    if(!validRuler(g)||e.pointerType!==g.kind||g.buttonOnly&&(!pressedAlone(e)||e.button>0||
       e.getCoalescedEvents?.().some(x=>x.button>0||!pressedAlone(x)))){dropRuler(true);return;}
    const v=rulerValue(g,e);if(v!==null)previewRuler(g,v);return;
  }
  const p=inputs.get(e.pointerId);if(!p)return;
  if(phTap?.id===e.pointerId){
    const t=phTap;
    if(ownsReadTap(t,e)&&tapPosition(t,e)&&readTapSamples(t,e))return;
    phTap=null;
    // A small final sample after an excursion or chord is not a new
    // tap. Keep the ordinary orbit's delivered displacement behavior.
    if(tapPosition(t,e))return;
  }
  if(view==='aliquot-read')return;
  const d=distance();inputs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(inputs.size===2){if(d>5)scale(distance()/d);}else rotate((p.x-e.clientX)*.5,(p.y-e.clientY)*.4);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,e=>{
  if(ruler?.id===e.pointerId){
    const g=ruler,v=type==='pointerup'&&validRuler(g)&&e.pointerType===g.kind&&e.button===0&&
      (!g.buttonOnly||!Number.isInteger(e.buttons)||e.buttons===0)?rulerValue(g,e):null;
    dropRuler(false);
    if(v!==null&&v!==g.before.params.factor)setInput({...applied,factor:String(v)},true);
    else present();
    return;
  }
  const t=phTap?.id===e.pointerId?phTap:null;
  if(t)phTap=null;
  inputs.delete(e.pointerId);
  if(t&&type==='pointerup'&&e.button===0&&!inputs.size&&view===t.view&&boardMode===t.boardMode&&stage&&!document.hidden&&!frame&&!restoreFrame&&
     ownsReadTap(t,e,true)&&tapPosition(t,e)&&readTapSamples(t,e)&&result===t.result&&camera===t.camera&&zoom===t.zoom&&inspectionAt(e.clientX,e.clientY)===t.target)
    {if(t.target.startsWith('board:'))chooseBoard(t.target.slice(6));else selectInspection(t.target,true);}
});
// No captured finger or mouse press belongs to a presentation that has
// lost the window. Otherwise the next real mark is claimed by a stale orbit
// gesture and the chemistry stays at the preceding comparison.
function interruptGestures(){
  const preview=!!ruler;clearPointers();if(preview)present();
}
viewport.addEventListener('blur',()=>{interruptGestures();returnFocus=null;});
window.addEventListener('blur',interruptGestures);
// Navigation can suspend a cached document independently of blur or a
// delivered capture-loss event. A returned page owns only accepted readings,
// never the previous finger/mouse gesture or its uncommitted volume preview.
window.addEventListener('pagehide',interruptGestures);
window.addEventListener('pageshow',()=>{interruptGestures();queue();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptGestures();});
viewport.addEventListener('wheel',e=>{if(view==='orbit'&&stage&&!inputs.size&&!ruler){e.preventDefault();scale(Math.exp(-Math.max(-145,Math.min(145,e.deltaY))*.0018));}},{passive:false});
function inspectionAt(x,y){
  return stage?.inspectionAt?stage.inspectionAt(x,y):stage?.onPHRuler?.(x,y)?'ph-read':null;
}
function closeScale(){
  if(view!=='volume-read'&&view!=='ph-read'&&view!=='aliquot-read')return false;
  view=readReturn;present();return true;
}
viewport.addEventListener('keydown',e=>{
  if(ruler){if(e.key==='Escape'){dropRuler(true);e.preventDefault();}return;}
  if(e.key==='Escape'&&closeScale()){e.preventDefault();return;}
  if(view!=='orbit'||!stage||e.altKey||e.ctrlKey||e.metaKey)return;
  const n=e.shiftKey?30:15;
  if(e.key==='ArrowUp')rotate(0,n);else if(e.key==='ArrowDown')rotate(0,-n);else if(e.key==='ArrowLeft')rotate(n,0);else if(e.key==='ArrowRight')rotate(-n,0);
  else if(e.key==='+'||e.key==='=')scale(1.13);else if(e.key==='-')scale(1/1.13);
  else if(e.key==='Home'){camera=shape();zoom=1;queue();}else return;e.preventDefault();
});
$('orbit').addEventListener('click',()=>{if(stage){dropRuler(false);view='orbit';queue();}});
$('front').addEventListener('click',()=>{view='front';clearPointers();queue();});
$('view-reset').addEventListener('click',()=>{dropRuler(false);camera=shape();zoom=1;if(!closeScale())queue();});
function selectInspection(next,available){
  if(view===next){closeScale();return;}if(!available)return;
  if(view!=='volume-read'&&view!=='ph-read'&&view!=='aliquot-read')readReturn=view;
  view=next;clearPointers();present();
}
readScale?.addEventListener('click',()=>selectInspection('volume-read',canReadScale()));
readPH?.addEventListener('click',()=>selectInspection('ph-read',stage?.supportsPHRead===true));
readAliquot?.addEventListener('click',()=>selectInspection('aliquot-read',!!stage?.supportsAliquotRead&&particles&&view!=='front'));
$('board-choice')?.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeScale()){viewport.focus({preventScroll:true});e.preventDefault();}});
readAliquot?.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeScale())e.preventDefault();});
readPH?.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeScale())e.preventDefault();});
readScale?.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeScale())e.preventDefault();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();degrade(true);});
canvas.addEventListener('webglcontextrestored',e=>{
  if(e.isTrusted!==true)return;
  // Three's own listener ran first; no synthetic restoration is trusted.
  requestRestore(true);
});
$('fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}
  catch(_){message('当前浏览器不允许页面全屏。',true);}
});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{$('exit-full').hidden=!document.fullscreenElement;queue();});
const resized=()=>{if(ruler&&!validRuler(ruler))dropRuler(false);queue();};
if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe(viewport);else window.addEventListener('resize',resized);
panel();queue();
})();
