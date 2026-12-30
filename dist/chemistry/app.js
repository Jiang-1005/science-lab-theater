'use strict';
// 此页只算虚拟平衡；原教案可显式提交五项参数，渲染与手记均用同一结果。
const TEACHER={opening:'buffer',waterStep:20}, C=globalThis.AcetateFreeCore, E=globalThis.AcetateFreeEvidence, B=globalThis.BuoyancyOrbit;
const $=id=>document.getElementById(id), PRESETS=C.presets, {PKA,KA,KW,FIELDS}=C;
const specs=[
  {key:'acidV',label:'乙酸输入体积',unit:'mL',step:1,color:'var(--acid)'},
  {key:'acidC',label:'乙酸输入浓度',unit:'mol/L',step:.001,color:'var(--acid)'},
  {key:'saltV',label:'乙酸钠输入体积',unit:'mL',step:1,color:'var(--salt)'},
  {key:'saltC',label:'乙酸钠输入浓度',unit:'mol/L',step:.001,color:'var(--salt)'},
  {key:'waterV',label:'额外加水量',unit:'mL',step:1,color:'var(--water)'}
];
const fmt={c:n=>n===0?'0':n.toExponential(2),d:n=>(n>=0?'+':'−')+Math.abs(n).toFixed(4)};
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max)), ml=(n,ex)=>Number.isInteger(n)&&(!ex||ex===String(n))?String(n):n>0&&n<.001?'<0.001':String(Number(n.toFixed(3)));
const NS='http://www.w3.org/2000/svg', reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const sceneFor=r=>Object.keys(PRESETS).find(k=>Object.keys(r.paramsExact).every(f=>String(PRESETS[k][f])===r.paramsExact[f]))||'';
let latest=C.solve(PRESETS[TEACHER.opening]||PRESETS.buffer),q=latest.params,scene=sceneFor(latest),snap=null,snapProbe=null,frame=0,pendingDrop=false,dropAnimation=null,dirty=false,probeParked=false;
const fields=new Map(), dose=clamp(Math.round(Number(TEACHER.waterStep)||20),1,FIELDS.waterV[1]);
const nextDose=()=>latest.waterRemainingMl<=dose?latest.waterRemainingExact:String(dose);
const canonical=k=>latest.paramsExact[k];
const whole=n=>Number(n.split('.')[0]);
function waterRangeValue(value){
  const n=Number(value),rounded=Math.max(0,Math.round(n));
  if(!Number.isFinite(n))return value;
  return n>=latest.maxWaterMl||rounded>whole(latest.maxWaterExact)?latest.maxWaterExact:String(rounded);
}
// The engine accepts precise stock parameters. Round only deliberate
// coarse movements, never the position of a valid typed stock snapshot.
function stockTick(text,field){
  const [whole,fraction='']=text.split('.');
  return {tick:Number(whole)*field.grid+Number(fraction.slice(0,field.places).padEnd(field.places,'0')),
    aligned:!/[1-9]/.test(fraction.slice(field.places))};
}
const gridValue=(key,tick,field)=>String(clamp(tick/field.grid,...FIELDS[key]));
function announce(s,error=false){$('notice').textContent=s;$('notice').dataset.error=String(error);}
function clearErrors(){for(const f of fields.values())f.number.removeAttribute('aria-invalid');}
function paintInput(key,number=true){
  const f=fields.get(key);
  if(key==='waterV'){
    f.slider.max=latest.maxWaterExact;
    // Native ranges exclude a partial last step (for example, 179.6 mL
    // with step=1). Keep the exact endpoint and any exact typed position.
    f.slider.step=latest.maxWaterExact.includes('.')||canonical(key).includes('.')?'any':'1';
  }else{
    f.slider.max=String(FIELDS[key][1]);
    f.slider.step=stockTick(canonical(key),f).aligned?f.coarse:'any';
  }
  f.slider.value=canonical(key);if(number)f.number.value=canonical(key);
  f.slider.disabled=dirty;f.slider.setAttribute('aria-valuetext',canonical(key)+' '+f.unit);
}
function syncControls(){
  for(const k of fields.keys())paintInput(k,false);
  for(const b of document.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===scene));
  const remaining=latest.waterRemainingExact!=='0',d=nextDose();
  $('add-water').disabled=dirty||!remaining;
  $('add-water').textContent=remaining?'＋'+ml(+d,d)+' mL 水':'已到可加水上限';
  $('dl-pair').hidden=!snap;$('dl-pair').disabled=!snap||dirty||!latest.hasLiquid;
  $('save-snap').disabled=dirty||!latest.hasLiquid;$('restore-snap').disabled=!snap;$('dl').disabled=dirty||!latest.hasLiquid;
  $('ph-discard').disabled=!dirty;
}
function updateFields(){for(const k of fields.keys())paintInput(k);}
function apply(patch,{fromForm=false,withDrop=false,notice='',optionsCommit=null,restoreProbe=null}={}){
  const result=optionsCommit??C.commit(latest,patch);clearErrors();
  if(!result.ok){announce(result.message+(fromForm?' 上一次有效读数未变。':''),true);
    for(const key of result.fields??[result.field])fields.get(key)?.number.setAttribute('aria-invalid','true');
    const focus=(result.fields??[result.field]).map(k=>fields.get(k)?.number).find(Boolean);
    if(fromForm)focus?.focus();return false;
  }
  const n=result.solution;
  if(['immersed','parked_manually','not_immersed_shallow'].includes(restoreProbe)){
    // The locked observation includes the actual probe choice used in its
    // export. Restore that choice only after a valid model commit, before
    // painting either the 2D apparatus or its same-sample 3D version.
    // Automatic shallow docking remains automatic, not a manual latch.
    stopPointer();probeParked=restoreProbe==='parked_manually';
  }
  // The SVG drop is outside the liquid group: a committed change must
  // retire the previous sample's cue even if the next cup is empty.
  if(dropAnimation&&Object.keys(n.paramsExact).some(k=>n.paramsExact[k]!==latest.paramsExact[k])){
    dropAnimation.cancel();dropAnimation=null;
  }
  pendingDrop=withDrop&&(n.params.waterV>q.waterV||n.paramsExact.waterV!==latest.paramsExact.waterV&&C.compare(latest,n).waterDeltaMl>0);
  latest=n;q=n.params;scene=sceneFor(n);dirty=false;
  updateFields();announce(notice||(fromForm?'已应用五项参数。':''));render(true);
  return true;
}
for(const x of specs){
  const [min,max]=FIELDS[x.key],id='lab-'+x.key;
  const field=document.createElement('div');field.className='field';field.style.setProperty('--color',x.color);
  field.innerHTML='<div class="field-label"><label for="'+id+'-num">'+x.label+'</label><div class="right-field"><input id="'+id+'-num" type="text" maxlength="96" inputmode="decimal" aria-describedby="'+id+'-unit"><span id="'+id+'-unit">'+x.unit+'</span></div></div><input id="'+id+'-slide" type="range" min="'+min+'" max="'+max+'" step="'+x.step+'" aria-label="粗调 '+x.label+'（'+x.unit+'）">';
  $('fields').append(field);
  const number=$(id+'-num'),slider=$(id+'-slide');
  const places=String(x.step).split('.')[1]?.length??0;
  const control={number,slider,unit:x.unit,coarse:String(x.step),places,grid:10**places};
  fields.set(x.key,control);
  number.addEventListener('input',()=>{
    clearErrors();
    // Only literal restoration of all five original precise input strings
    // can leave draft mode without a commit. Never compare rounded floats,
    // solve again, or replace the saved observation during this input.
    dirty=[...fields].some(([key,f])=>f.number.value!==canonical(key));
    announce(dirty?'数值尚未应用，继续显示上组。':'已恢复当前组的原数值，无需再应用。');
    syncControls();
  });
  slider.addEventListener('input',()=>{
    const value=x.key==='waterV'?waterRangeValue(slider.value):slider.step==='any'?
      gridValue(x.key,Math.round(Number(slider.value)*control.grid),control):slider.value;
    if(!dirty&&!apply({[x.key]:value},{withDrop:x.key==='waterV'}))paintInput(x.key);
  });
  if(x.key==='waterV')slider.addEventListener('keydown',e=>{
    if(dirty||slider.disabled||slider.step!=='any'||e.altKey||e.ctrlKey||e.metaKey)return;
    const here=canonical('waterV');let value;
    if(e.key==='End')value=latest.maxWaterExact;
    else if(e.key==='Home')value='0';
    else if(e.key==='ArrowRight'||e.key==='ArrowUp')value=waterRangeValue(String(whole(here)+1));
    else if(e.key==='ArrowLeft'||e.key==='ArrowDown')value=waterRangeValue(String(whole(here)-(here.includes('.')?0:1)));
    else return;
    e.preventDefault();
    if(value!==here)apply({waterV:value},{withDrop:true});
  });
  else slider.addEventListener('keydown',e=>{
    if(dirty||slider.disabled||slider.step!=='any'||e.altKey||e.ctrlKey||e.metaKey)return;
    const here=canonical(x.key),{tick,aligned}=stockTick(here,control);
    let value;
    if(e.key==='Home')value=String(min);
    else if(e.key==='End')value=String(max);
    else if(e.key==='ArrowRight'||e.key==='ArrowUp')value=gridValue(x.key,tick+1,control);
    else if(e.key==='ArrowLeft'||e.key==='ArrowDown')value=gridValue(x.key,tick-(aligned?1:0),control);
    else return;
    // Home/End must also reach the exact boundary when a custom decimal
    // and that endpoint happen to have the same native floating value.
    e.preventDefault();
    if(value!==here&&!apply({[x.key]:value}))paintInput(x.key);
  });
}
function loadPreset(key){
  if(!PRESETS[key])return;
  apply(PRESETS[key],{notice:'已使用所选场景。'});
}
function queue(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;paintOrbit();});}
function tag(name,props,text){
  const e=document.createElementNS(NS,name);
  for(const [k,v] of Object.entries(props))e.setAttribute(k,String(v));
  if(text!==undefined)e.textContent=text;
  return e;
}
// One fallback floor profile supplies the front liquid contour, the side
// reading line and the wet mask. Its vertical displacement remains 0.32 px/mL.
const floorCoords=$('ph-floor-edge').getAttribute('d').match(/[+-]?(?:\d*\.)?\d+/g).map(Number);
const floorCurve=Array.from({length:floorCoords.length/2},(_,i)=>floorCoords.slice(i*2,i*2+2));
// Read the curved face at its side wall, not in the middle of its ellipse.
// Both scale strokes and the liquid leader terminate on this same datum.
const [datumX,datumY]=floorCurve.at(-1);
$('graduation').setAttribute('transform','translate('+datumX+' '+datumY+')');
function fillProfile(upper,lower){
  const coordinates=(shift,points)=>points.map(([x,y])=>x+' '+(y-shift)),
    stroke=pts=>pts[0]+'C'+pts.slice(1,4).join(' ')+'C'+pts.slice(4).join(' ');
  return 'M'+stroke(coordinates(upper,floorCurve))+'L'+stroke(coordinates(lower,floorCurve.slice().reverse()))+'Z';
}
function floorAt(x){
  const i=x<=floorCurve[3][0]?0:3, points=floorCurve.slice(i,i+4);
  const at=(t,k)=>{
    const s=1-t;return points[0][k]*s*s*s+3*points[1][k]*s*s*t+3*points[2][k]*s*t*t+points[3][k]*t*t*t;
  };
  let lo=0,hi=1;
  for(let j=0;j<16;j++){const t=(lo+hi)*.5;if(at(t,0)<x)lo=t;else hi=t;}
  return at((lo+hi)*.5,1);
}
const wetLimit=()=>globalThis.PhBenchStage?.probeDrawableThresholdMl??36.2;
const deepEnough=r=>r.hasLiquid&&r.v>=wetLimit();
// These describe the modeled apparatus, not a pH measurement. Keep the export
// and the currently drawn SVG bench on exactly the same placement rule.
const modelProbeState=r=>probeParked?'parked_manually':deepEnough(r)?'immersed':'not_immersed_shallow';
function paintProbe(r){
  const immersed=modelProbeState(r)==='immersed',atDock=!immersed,tipY=floorAt(204)-wetLimit()*.32+3.9;
  const station=probeParked?'探头已停靠在杯外':immersed?'示意探头入液':'示意探头未入液';
  $('beaker').setAttribute('aria-label',(r.hasLiquid?'虚拟烧杯，液体总体积 '+volumeText(r):'虚拟烧杯，当前没有液体')+'；'+station);
  // The actual 3D probe parks outside the cup both automatically and on
  // request. Keep the same visible apparatus in the SVG fallback; only
  // the manual latch, not the translated drawing, distinguishes the two.
  $('probe').style.display='';
  if(atDock)$('probeStem').setAttribute('transform','translate(-155 0)');
  else $('probeStem').removeAttribute('transform');
  const cable=atDock?'M49 30C49 10 83 8 126 13S261 4 320 17':'M204 30c0-16 57-25 116-13';
  for(const id of ['ph-lead-outline','ph-lead-core'])$(id).setAttribute('d',cable);
  $('ph-dock-front').style.display=atDock?'':'none';
  $('ph-dock-front').setAttribute('transform','translate(0 '+tipY+')');
  $('probestreak').setAttribute('d','M198 61h12v'+(tipY-67)+'l-2 6h-8l-2-6z');
  $('probeTip').setAttribute('cy',tipY);$('probeTip').setAttribute('fill',immersed?'#9effde':'#a6b9af');
  const button=$('ph-probe-park'),note=$('ph-probe-note');
  button.textContent=probeParked?(deepEnough(r)?'放回探头':'恢复随液位'):'停靠探头';
  button.disabled=!probeParked&&!deepEnough(r);
  button.setAttribute('aria-pressed',String(probeParked));
  button.title=button.disabled?'液位不足，探头已自动停靠':probeParked?'恢复随液位放置探头':'将虚拟电极放到杯外的支座';
  note.hidden=!r.hasLiquid||immersed;
  note.textContent=probeParked?'探头在杯外。上方 pH 来自方程计算，不是电极测量值。':'液面太浅，示意探头未入液。pH 是方程算出的模拟值。';
}
function beaker(r){
  const liquid=$('liquids'),leader=$('leader'),group=$('particles');
  const has=r.hasLiquid,thickness=has?r.v*.32:0;
  const film=Math.min(9,thickness*.4), front=has?fillProfile(thickness,0):'';
  liquid.style.display=has?'':'none';leader.style.display=has&&thickness>=1?'':'none';
  paintProbe(r);
  $('surface').setAttribute('d',has?fillProfile(thickness,thickness-film):'');
  $('fluid').setAttribute('d',front);$('ph-wet-outline').setAttribute('d',front);
  leader.setAttribute('d',has?'M'+datumX+' '+(datumY-thickness)+'h43l15 -13':'');
  group.replaceChildren();
  if(!has)return;
  const glintInset=Math.min(11,thickness/2);
  $('fluid-glint').setAttribute('y',floorAt(96)-thickness+glintInset);
  $('fluid-glint').setAttribute('height',thickness-glintInset);
  // This is the entire beaker, not a fixed-volume microscope field. Conserve
  // the family inventory under dilution; let the wet area show the lower density.
  // Half-symbol boundaries (.125, .375, ...) fall on exact thousandths of mmol.
  const [mmol,frac='']=r.inventory.totalMmolExact.split('.');
  const thousandths=Number(mmol)*1000+Number(frac.slice(0,3).padEnd(3,'0'));
  const count=Math.floor((thousandths+125)/250), acidCount=Math.round(count*(r.fracHA??0));
  // Size the stable sampling grid to the undiluted stock, not the extra water.
  // Cap the drawing size at the tighter row/column gap so dense symbols stay
  // individually legible. An exceptionally thin film can clip the symbol size.
  const stockDepth=(r.params.acidV+r.params.saltV)*.32, rows=count?Math.max(1,Math.round(Math.sqrt(count*stockDepth/192))):0;
  const inset=Math.min(5,thickness/2), colsMax=rows?Math.ceil(count/rows):1;
  const glyphScale=Math.min(1,thickness/10,192/(12.5*colsMax),rows>1?Math.max(0,stockDepth-10)/(18.8*rows):1);
  let j=0;
  for(let row=0;row<rows;row++){
    const cols=Math.floor(count/rows)+(row<count%rows?1:0);
    for(let col=0;col<cols;col++,j++){
      const dx=((j*13+7)%17/16-.5)*.22,dy=((j*17+3)%23/22-.5)*(rows===1?.84:.40);
      const px=104+(col+.5+dx)*192/cols,py=floorAt(px)-thickness+inset+(row+.5+dy)*(thickness-2*inset)/rows;
      const isAcid=(j%2===0?j/2:count-1-(j-1)/2)<acidCount;
      const tone=isAcid?'#ffb278':'#78edfd';
      const p=tag('g',{transform:'translate('+px.toFixed(2)+' '+py.toFixed(2)+')'+(glyphScale<1?' scale('+glyphScale+')':'')});
      p.append(tag('circle',{r:isAcid?3.45:4.1,fill:isAcid?tone:'#2f809c',stroke:tone,'stroke-width':1}));
      if(!isAcid)p.append(tag('path',{d:'M-1.8 0h3.6',stroke:'#ebfbff','stroke-width':.8,'stroke-linecap':'round'}));
      group.append(p);
    }
  }
  if(thickness>=2&&pendingDrop&&!reduceMotion.matches){
    dropAnimation?.cancel();
    dropAnimation=$('physicalDrop').animate([{transform:'translateY(0)',opacity:0},{opacity:.95,offset:.18},{transform:'translateY('+Math.max(20,floorAt(106)-thickness-76)+'px)',opacity:0}],{duration:360,easing:'ease-in',fill:'none'});
  }
}
function volumeText(r){
  const shown=ml(r.v,r.volumeExact);
  if(shown==='500'&&r.volumeExact!=='500')return '略低于 500 mL';
  return shown+' mL';
}
function speciesPercent(percent,other){
  if(percent===null)return '—';
  if(percent>0&&percent<.1)return '＜0.1%';
  if(other>0&&other<.1)return '＞99.9%';
  return percent.toFixed(1)+'%';
}
// A displayed 7.00 can have a known side even when the model cannot
// resolve a numerical offset from neutral. Never manufacture that offset.
function acidityCaption(r){
  if(!r.hasLiquid)return '无 pH 读数';
  const s=r.neutrality==='acidic'?'酸':r.neutrality==='basic'?'碱':'';
  return !s?'中性':r.nearNeutral?'近中性 · 偏'+s:s+'性';
}
function chartPH(r){
  if(!r.hasLiquid)return '无 pH 读数';
  const unresolved=r.pHResolution==='below-resolution';
  return '模型 pH '+r.pH.toFixed(2)+'，'+acidityCaption(r)+(unresolved?'，与中性之差小于数值分辨率':'');
}
function read(r){
  $('ph').textContent=r.hasLiquid?r.pH.toFixed(2):'—';
  $('ph').title=!r.hasLiquid?'无 pH 读数':r.pHResolution==='below-resolution'?'与中性之差小于数值分辨率':r.pH.toFixed(6);
  $('volume').textContent=r.hasLiquid?volumeText(r):'0 mL';
  $('concentration').textContent=r.hasLiquid?r.Ct>0&&r.Ct*1000<.005?'<0.01 mmol/L':(r.Ct*1000).toFixed(2)+' mmol/L':'—';
  $('indicator').textContent=r.hasLiquid?acidityCaption(r):'空杯，无读数';
  $('ph-marker').hidden=!r.hasLiquid;
  if(r.hasLiquid)$('ph-marker').style.left=(r.pH/14*100)+'%';
  for(const [id,key] of Object.entries({'ha-val':'HA','a-val':'A','h-val':'H','oh-val':'OH','na-val':'Na','res-val':'residual'})){
    $(id).textContent=!r.hasLiquid?'—':fmt.c(Math.abs(r[key]));
  }
  const ha=r.hasLiquid&&r.fracHA!==null?r.fracHA*100:null, a=r.hasLiquid&&r.fracA!==null?r.fracA*100:null;
  const haText=speciesPercent(ha,a),aText=speciesPercent(a,ha),spoken=s=>s.replace('＜','少于 ').replace('＞','多于 ');
  $('acid-frac').textContent=haText;$('salt-frac').textContent=aText;
  // Keep the plotted shares proportional; only the text distinguishes a
  // sub-tenth-percent trace from zero, instead of thickening the band.
  $('acid-band').style.width=(ha??0)+'%';$('salt-band').style.width=(a??0)+'%';
  const composition=document.querySelector('.composition');
  composition.setAttribute('role','img'); composition.setAttribute('aria-label',ha===null?'未含乙酸系物种':'乙酸 '+spoken(haText)+'，乙酸根 '+spoken(aText));
}
function plot(q,r){
  const p=$('plot');p.replaceChildren();
  const W=520,H=211,L=54,R=495,T=15,B=168,X=r.maxWaterMl;
  const series=C.series(r,61),points=series.ok?series.points.filter(p=>p.pH!==null).map(p=>[p.waterMl,p.pH,p.solution]):[];
  if(!points.length||!X){p.setAttribute('aria-label','没有可计算的稀释曲线。');return;}
  const vals=points.map(d=>d[1]),low=Math.min(...vals),high=Math.max(...vals);
  // Visible vertical span is at least 0.16 pH units. A changing scale is explicitly labelled.
  const middle=(low+high)/2, span=Math.max(high-low,.12), lo=Math.max(0,Math.floor((middle-span*.65)*100)/100),hi=Math.min(14,Math.ceil((middle+span*.65)*100)/100);
  const xp=x=>L+(R-L)*x/X, yp=y=>B-(B-T)*(y-lo)/(hi-lo);
  const g=tag('g',{'font-family':'system-ui',fill:'#2e5963','font-size':13});
  for(let i=0;i<=4;i++){
    const y=hi-(hi-lo)*i/4, yy=yp(y);
    g.append(tag('path',{d:'M'+L+' '+yy+'H'+R,stroke:'#d7e4e3',fill:'none'}), tag('text',{x:L-8,y:yy+4,'text-anchor':'end'},y.toFixed(2)));
  }
  for(let i=0;i<=4;i++){
    const x=i/4*X, xx=xp(x);
    // Use the bench's compact mL display for tick ink only. Preserve exact
    // capacity and the existing chart positions, sampling and hit mapping.
    g.append(tag('path',{d:'M'+xx+' '+T+'V'+B,stroke:'#d1e1de',fill:'none','stroke-dasharray':'4 5'}),tag('text',{x:xx,y:B+17,'text-anchor':'middle'},ml(x)));
  }
  g.append(tag('text',{x:L,y:12,fill:'#244d56','font-weight':700},'pH'),tag('text',{x:R,y:H-7,'text-anchor':'end',fill:'#244d56','font-weight':700},'加水量（mL）'));
  p.append(g);
  if(lo<7&&hi>7)p.append(tag('path',{d:'M'+L+' '+yp(7)+'H'+R,stroke:'#3c8c7d','stroke-opacity':.64,'stroke-dasharray':'5 4',fill:'none'}));
  const defs=tag('defs',{}),grad=tag('linearGradient',{id:'curveFill',x1:'0%',x2:'0%',y1:'0%',y2:'100%'});
  grad.append(tag('stop',{offset:'0%','stop-color':'#62dfc4','stop-opacity':.36}),tag('stop',{offset:'100%','stop-color':'#62dfc4','stop-opacity':0}));defs.append(grad);p.append(defs);
  const poly=points.map(([x,y])=>xp(x).toFixed(2)+','+yp(y).toFixed(2));
  p.append(tag('polygon',{points:poly[0].split(',')[0]+','+B+' '+poly.join(' ')+' '+poly.at(-1).split(',')[0]+','+B,fill:'url(#curveFill)'}));
  p.append(tag('polyline',{points:poly.join(' '),stroke:'#167c66','stroke-width':3.25,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}));
  if(r.hasLiquid){
    const x=xp(q.waterV),y=yp(r.pH);
    const dot=tag('circle',{cx:x,cy:y,r:7,fill:'#efd1a1',stroke:'#344456','stroke-width':1.6,'data-current-water-point':'true'});
    dot.append(tag('title',{},chartPH(r)));
    p.append(tag('path',{d:'M'+x+' '+y+'V'+B,stroke:'#875424','stroke-dasharray':'4 3'}),dot);
  }
  const current=r.hasLiquid?'当前 '+r.paramsExact.waterV+' mL、'+chartPH(r):'当前空杯，无 pH 读数';
  p.setAttribute('aria-label','加水量 0 至 '+X+' mL 的模型曲线；'+current);
  const first=points[0],last=points.at(-1);
  const comparison=C.compare(first[2],last[2]),pHDir=deltaText(comparison);
  $('slope').innerHTML='<div class="slope-card"><span>'+ml(first[0])+' → '+ml(last[0])+' mL 水</span><b>pH '+first[1].toFixed(3)+' → '+last[1].toFixed(3)+'</b><span>ΔpH '+pHDir+'</span></div>';
}
function deltaText(c){
  if(!c?.ok||c.kind==='no-reading')return '—';
  if(c.pHDelta===null)return (c.pHTrend==='up'?'上升，幅度':c.pHTrend==='down'?'下降，幅度':'')+'小于数值分辨率';
  if(c.pHDelta!==0&&Math.abs(c.pHDelta)<.00005)return (c.pHDelta>0?'上升':'下降')+' <0.0001';
  return fmt.d(c.pHDelta);
}
function snapRead(r){
  const el=$('snap'),host=$('ph-evidence'),note=document.createElement('span');
  if(!snap){note.textContent='先锁定起点，再加水，看变化。';el.replaceChildren(note);}
  else {
    const cmp=C.compare(snap,r),out=document.createElement('b');
    note.textContent=cmp.kind==='dilution'?(r.status==='pure-water'?'只增加水，仍是纯水。 ':'库存不变，只增加水。 '):cmp.kind==='inputs-changed'?'改了配方，不是只加水。 ':cmp.kind==='reverse-water'?'返回了较少水量的设置；不是从当前烧杯舀水。 ':cmp.kind==='no-reading'?'空杯没有可比较的 pH。 ':'起点条件与当前相同。 ';
    out.textContent='ΔpH '+deltaText(cmp);el.replaceChildren(note,out);
  }
  E?.render?.(host,{solution:r,baseline:snap});
}
function render(committed=false){
  const r=latest;read(r);beaker(r);pendingDrop=false;plot(q,r);snapRead(r);syncControls();
  // A committed sample's pH and material cannot appear beside the previous
  // physical beaker. Keep resize, camera, and unchanged observations queued.
  if(committed&&stage&&!document.hidden){
    if(frame)cancelAnimationFrame(frame);
    frame=0;paintOrbit();
  }else queue();
}
function examples(){
  const e=$('example'), types=[['仅乙酸','weak'],['等量缓冲液','buffer']];
  e.replaceChildren();
  for(const [label,key] of types){
    const a=C.solve(PRESETS[key]), b=C.solve({...PRESETS[key],waterV:80}), div=document.createElement('div');div.className='demo-row';
    const t=document.createElement('span');t.textContent=label;
    const score=document.createElement('b');score.textContent='pH '+a.pH.toFixed(3)+' → '+b.pH.toFixed(3)+'（'+fmt.d(b.pH-a.pH)+'）';
    div.append(t,score);e.append(div);
  }
  const foot=document.createElement('p');foot.className='blurb';foot.textContent='等量缓冲液的 pH 只轻微变化，因为两种形式一起被稀释，平衡比例近似不变。两杯乙酸系物质的量都保持 8 mmol，每升浓度降了三分之一。本实验没有加入强酸或强碱，不能由此测缓冲容量。';e.append(foot);
}
// Portable observation rows for the same 25 °C mathematical bench. The first
// 19 fields retain the original CSV contract; neither bench mode is a measurement.
const csvHeaders='acid_mL,acid_stock_mol_L,acetate_mL,acetate_stock_mol_L,water_mL,volume_mL,pH,HA_mol_L,Acetate_mol_L,Na_mol_L,H3O_mol_L,OH_mol_L,total_mol_L,charge_abs_residual_mol_L,mass_abs_residual_mol_L,model_T_C,pKa,Ka,Kw,pH_basis,model_probe_state,model_pH_at_immersed_tip,model_neutrality,model_pH_resolution,model_pH_minus_7,observation_role,comparison_kind';
function csvRow(r,probe,role,comparison){
  const num=v=>Number(v.toPrecision(12)).toString(),compact=num(r.pH);
  // Preserve a resolvable departure from seven otherwise rounded away by the
  // original 12-digit export; never invent a sub-resolution offset.
  const pH=r.pHResolution!=='below-resolution'&&r.pHOffsetFromNeutral!==0&&Number(compact)===C.neutralPH?String(r.pH):compact;
  return [r.paramsExact.acidV,r.paramsExact.acidC,r.paramsExact.saltV,r.paramsExact.saltC,r.paramsExact.waterV,r.volumeExact,pH,r.HA,r.A,r.Na,r.H,r.OH,r.Ct,Math.abs(r.residual),Math.abs(r.massResidual),C.temperatureC,PKA,KA,KW,
    'equilibrium_model_not_measured',probe,probe==='immersed'?pH:'',r.neutrality,r.pHResolution,r.pHOffsetFromNeutral===null?'':String(r.pHOffsetFromNeutral),role,comparison].map(x=>typeof x==='string'?x:num(x)).join(',');
}
function csv(r,includeBaseline=false){
  if(!r.hasLiquid||dirty||(includeBaseline&&(!snap||!snapProbe)))return;
  const rows=[],comparison=includeBaseline?C.compare(snap,r).kind:'';
  if(includeBaseline)rows.push(csvRow(snap,snapProbe,'locked_baseline',comparison));
  rows.push(csvRow(r,modelProbeState(r),'current',comparison));
  const file=new Blob(['\uFEFF',csvHeaders,'\r\n',rows.join('\r\n'),'\r\n'],{type:'text/csv;charset=utf-8'});
  const here=URL.createObjectURL(file),a=document.createElement('a');a.href=here;a.download=includeBaseline?'acetate-equilibrium-comparison.csv':'acetate-equilibrium.csv';a.click();setTimeout(()=>URL.revokeObjectURL(here),3000);
}
$('presets').addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(b)loadPreset(b.dataset.preset);});
$('ph-parameters').addEventListener('submit',e=>{
  e.preventDefault();apply(Object.fromEntries([...fields].map(([k,v])=>[k,v.number.value])),{fromForm:true,withDrop:true});
});
$('ph-discard').onclick=()=>{dirty=false;clearErrors();updateFields();syncControls();announce('已撤销未应用输入。');};
$('reset').onclick=()=>{probeParked=false;snap=null;snapProbe=null;$('example').hidden=true;$('show-example').setAttribute('aria-expanded','false');loadPreset(PRESETS[TEACHER.opening]?TEACHER.opening:'buffer');};
$('add-water').onclick=()=>{if(!dirty&&latest.waterRemainingExact!=='0')apply({},{optionsCommit:C.addWater(latest,nextDose()),withDrop:true,notice:'已更新加水量。'});};
$('save-snap').onclick=()=>{if(!dirty&&latest.hasLiquid){snap=latest;snapProbe=modelProbeState(latest);render();announce('已锁定起点。');}};
$('restore-snap').onclick=()=>{if(snap)apply(snap.paramsExact,{notice:'已回到起点。',restoreProbe:snapProbe});};
$('dl').onclick=()=>csv(latest);$('dl-pair').onclick=()=>csv(latest,true);
$('show-example').setAttribute('aria-controls','example');$('show-example').setAttribute('aria-expanded','false');
$('show-example').onclick=()=>{$('example').hidden=!$('example').hidden;$('show-example').setAttribute('aria-expanded',String(!$('example').hidden));if(!$('example').hidden)examples();};
$('plot').addEventListener('click',event=>{
  if(dirty){announce('先应用或撤销输入，再点曲线。');return;}
  const p=$('plot');
  // The drawn marker already represents the accepted exact sample. Only a
  // different chart hit should use the existing whole-millilitre mapping.
  const marker=p.querySelector('[data-current-water-point]');
  if(marker&&(event.target===marker||event.target?.parentNode===marker||event.target?.parentElement===marker))return;
  const matrix=p.getScreenCTM();if(!matrix)return;
  const coordinate=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  if(coordinate.x<42||coordinate.x>504||coordinate.y<10||coordinate.y>184)return;
  const move=clamp((coordinate.x-54)/(495-54),0,1),m=move*latest.maxWaterMl;
  const water=move===1||Math.round(m)>=latest.maxWaterMl?latest.maxWaterExact:String(Math.round(m));
  apply({waterV:water},{withDrop:true,notice:'已将加水量移到曲线位置。'});
});

const world=$('ph-world'),viewport=$('ph-viewport'),start={azimuth:329,elevation:20,zoom:1};
let stage=null,heldStage=null,restoreFrame=0,contextEpoch=0,camera={...start},view='orbit',pointer=null;
try{stage=globalThis.PhBenchStage?.create(world)??null;}catch(_){}
const degree=n=>((Math.round(n)%360)+360)%360;
function syncView(){
  viewport.dataset.view=stage?view:'front';viewport.dataset.webgl=String(!!stage);world.hidden=!stage;
  $('ph-free-view').disabled=$('ph-side-view').disabled=!stage;
  $('ph-free-view').setAttribute('aria-pressed',String(!!stage&&view==='orbit'));$('ph-side-view').setAttribute('aria-pressed',String(!stage||view==='front'));
  for(const id of ['ph-yaw','ph-pitch','ph-view-reset'])$(id).disabled=!stage||view!=='orbit';
  $('ph-turn').textContent=!stage?'二维刻度':view==='front'?'正视刻度':degree(camera.azimuth)+'° · 竖转 '+degree(camera.elevation)+'°';
  $('ph-render-note').textContent=stage?(view==='front'?'正视核对体积；点探头握柄切换停靠。':'拖空白处旋转；点探头握柄切换停靠。'):'二维烧杯：每个色点约表示 0.25 mmol 乙酸系物质，不是一个分子；微量组分请看浓度表。';
}
function paintOrbit(){
  if(stage)try{
    if(stage.render({solution:latest,camera,view,probe:probeParked?'parked':'auto',showScale:true})===false)loseStage();
  }catch(_){loseStage();}
}
function loseStage(recover=false){
  contextEpoch++;
  if(frame){cancelAnimationFrame(frame);frame=0;}
  if(restoreFrame){cancelAnimationFrame(restoreFrame);restoreFrame=0;}
  const old=stage;stage=null;
  if(recover){if(old)heldStage=old;}
  else{
    const held=heldStage;heldStage=null;
    for(const s of [old,held])try{s?.destroy?.();}catch(_){}
  }
  stopPointer();syncView();
}
function stopPointer(e){
  if(!pointer||(e&&pointer.id!==e.pointerId))return;
  const id=pointer.id;pointer=null;viewport.classList.remove('dragging');
  if(viewport.hasPointerCapture?.(id))try{viewport.releasePointerCapture(id);}catch(_){}
}
function look(mode){stopPointer();view=mode;syncView();queue();}
function turn(dx,dy){camera=B.turn(camera,dx,dy);syncView();queue();}
$('ph-free-view').onclick=()=>look('orbit');$('ph-side-view').onclick=()=>look('front');
$('ph-view-reset').onclick=()=>{camera={...start};look('orbit');};
$('ph-yaw').onclick=()=>{stopPointer();turn(15,0);};$('ph-pitch').onclick=()=>{stopPointer();turn(0,15);};
function toggleProbe(){
  if(!probeParked&&!deepEnough(latest))return;
  stopPointer();probeParked=!probeParked;paintProbe(latest);
  if(stage&&!document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;paintOrbit();}else queue();
}
$('ph-probe-park').onclick=toggleProbe;
const boundsKey=()=>{const r=world.getBoundingClientRect();return [r.left,r.top,r.width,r.height].join('|');};
const gripHit=e=>!frame&&!restoreFrame&&!document.hidden&&!!stage?.hitProbeGrip?.(e.clientX,e.clientY);
// A physical probe press leases one primary pointer and its capture. A
// chord, missing capture or interrupted/coalesced excursion is not a
// cup/dock command—even if the last delivered pixel is back on the cap.
const plainGrip=e=>Number.isFinite(e.pointerId)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
  e.isPrimary!==false&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
const gripButtons=(e,releasing=false)=>e.buttons===undefined||e.buttons===(releasing?0:1);
const ownsGrip=(p,e,releasing=false)=>plainGrip(e)&&gripButtons(e,releasing)&&
  (!p.pointerType||!e.pointerType||p.pointerType===e.pointerType)&&viewport.hasPointerCapture?.(p.id)===true;
viewport.addEventListener('pointerdown',e=>{
  if(pointer){if(pointer.grip)stopPointer();return;}
  if(!stage||e.button!==0||e.isPrimary===false)return;
  const grip=plainGrip(e)&&gripButtons(e)&&(probeParked||deepEnough(latest))&&gripHit(e);
  if(view!=='orbit'&&!grip)return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,grip,pointerType:e.pointerType,solution:latest,box:grip?boundsKey():''};
  try{viewport.setPointerCapture(e.pointerId);}catch(_){if(grip){stopPointer();return;}}
  if(grip&&!ownsGrip(pointer,e)){stopPointer();return;}
  if(view==='orbit')viewport.classList.add('dragging');viewport.focus({preventScroll:true});e.preventDefault();
});
viewport.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(pointer.grip){
    if(!ownsGrip(pointer,e)){stopPointer();return;}
    const distance=Math.hypot(dx,dy);
    if(distance<=6){
      const coalesced=e.getCoalescedEvents?.()??[];
      if(coalesced.some(p=>!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY)||
        Math.hypot(p.clientX-pointer.x,p.clientY-pointer.y)>6))stopPointer();
      return;
    }
    pointer.grip=false;
  }
  if(view==='orbit')turn(dx*.55,-dy*.42);
  pointer.x=e.clientX;pointer.y=e.clientY;e.preventDefault();
});
viewport.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  const activate=pointer.grip&&ownsGrip(pointer,e,true)&&e.button===0&&pointer.solution===latest&&
    Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<=6&&boundsKey()===pointer.box&&gripHit(e);
  stopPointer(e);if(activate)toggleProbe();
});
for(const name of ['pointercancel','lostpointercapture'])viewport.addEventListener(name,stopPointer);
viewport.addEventListener('pointerleave',e=>{if(pointer?.grip)stopPointer(e);});
window.addEventListener('blur',()=>stopPointer());
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPointer();else queue();});
function zoom(f){stopPointer();camera={...camera,zoom:clamp(camera.zoom*f,.85,2.2)};queue();}
viewport.addEventListener('keydown',e=>{
  if(!stage||view!=='orbit'||e.ctrlKey||e.altKey||e.metaKey)return;
  const delta={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[e.key];
  if(delta){stopPointer();turn(...delta);}else if(e.key==='Home'){stopPointer();camera={...start};syncView();queue();}else if(e.key==='+'||e.key==='=')zoom(1.18);else if(e.key==='-')zoom(1/1.18);else return;
  e.preventDefault();
});
viewport.addEventListener('wheel',e=>{if(stage&&view==='orbit'&&document.activeElement===viewport&&!e.ctrlKey){zoom(Math.exp(-clamp(e.deltaY,-180,180)*.002));e.preventDefault();}},{passive:false});
world.addEventListener('webglcontextlost',e=>{e.preventDefault();loseStage(e.isTrusted===true);});
world.addEventListener('webglcontextrestored',e=>{
  if(e.isTrusted!==true||!heldStage||restoreFrame)return;
  const epoch=contextEpoch;
  if(frame){cancelAnimationFrame(frame);frame=0;}
  // The existing stage and Three renderer receive the actual browser event
  // first. Draw the current committed liquid after their resources recover;
  // neither the saved sample, the input draft nor the virtual camera is reset.
  restoreFrame=requestAnimationFrame(()=>{
    restoreFrame=0;
    if(epoch!==contextEpoch||!heldStage)return;
    stage=heldStage;heldStage=null;syncView();paintOrbit();
  });
});
$('ph-full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('bench-id').requestFullscreen();}catch(_){announce('这个浏览器不支持页内全屏，实验仍可操作。');}};
$('ph-exit').onclick=()=>document.exitFullscreen?.();
document.addEventListener('fullscreenchange',()=>{const on=!!document.fullscreenElement;$('ph-exit').hidden=!on;if(!on)$('ph-full').focus();queue();});
new ResizeObserver(queue).observe(viewport);
updateFields();syncView();render();
