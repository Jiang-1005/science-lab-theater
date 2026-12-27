(() => {
'use strict';
const C=globalThis.CrystalFreeCore,E=globalThis.CrystalFreeEvidence,S=globalThis.CrystalFreeStage,B=globalThis.BuoyancyOrbit;
const $=id=>document.getElementById(id),text=(id,s)=>{$(id).textContent=s;},pressed=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
const CONFIG={firstText:'一个晶胞里，平均有几个 Na⁺？',cornerText:'8 个角上的氯离子，能全部算给这个晶胞吗？',colorCl:'#459e90',colorNa:'#db955d',size:100,start:0};
const steps=['先猜','顶点','棱心','面心','体心','揭晓'];
const parts=['all','corner','edge','face','body','all'];
const species={Cl:'Cl⁻',Na:'Na⁺',X:'X'};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const world=$('crystal-canvas'),plan=$('crystal-plan'),vp=$('viewport'),flatPlan=$('studio-plan');
if(!C||!B){$('error').hidden=false;text('error','晶胞模型未能加载完整，请刷新。');return;}
let cfg={...CONFIG},solution=C.solve(),neighbor='single',layout=C.layout(solution,neighbor),phase=0,
  mode='whole',scene=null,view='orbit',camera={azimuth:325,elevation:23,zoom:1},choice=null,transfer=null,
  expanding=0,expanded=true,anim=0,frame=0,paintSerial=0,pointer=null,paramsDirty=false,inspectSource='';
const startCamera={...camera};
const SLICE_GRIP_NOTE=' · 当前机位不宜拖截面夹，转侧面或用滑杆。';
function clearSliceGripNote(){const out=$('studio-supplement');if(out?.textContent.endsWith(SLICE_GRIP_NOTE))out.textContent=out.textContent.slice(0,-SLICE_GRIP_NOTE.length);}
let heldScene=null,restoreFrame=0,parkedShare=false,flatPick=null,retriedView=false;
let pairPageAway=false,pairFrameFloor=0;
// A flat cut is all the fallback can actually draw. Keep the teacher's
// requested sharing view separately while native WebGL can still recover.
const presentedMode=()=>!scene&&mode==='share'?'cut':mode;
try{scene=S?.create(world)??null;}catch(_){}
const inspector=globalThis.CrystalInspectUI?.create({
 state:()=>({solution,neighbor,mode:presentedMode(),phase,scene}),
 changed:(normalize,source)=>{
   if(pointer?.coordPick||pointer?.pairPick||pointer?.owner||pointer?.slice&&source!=='grip')stopPointer();dropFlatPick();inspectSource=source??'';
   if(normalize){stopAnimation();mode='whole';}
   visible();updateReading();
 },
 block:()=>{
   if(pointer?.coordPick||pointer?.pairPick)stopPointer();
   neighbor=neighbor==='block'?'single':'block';layout=C.layout(solution,neighbor);
   if(mode==='share'){inspector?.setMode('whole');}
   $('crystal-neighbors').value=neighbor==='block'?'2':'1';visible();updateReading();
 },
 home:goHome
});
// The true 2D orthographic pair projection has separated visible sites.
 // Pick those same sites, never an old frame, a decorative line, or a scroll.
 function dropFlatPick(){
   const p=flatPick;flatPick=null;
   if(p)try{if(flatPlan.hasPointerCapture?.(p.id))flatPlan.releasePointerCapture(p.id);}catch(_){}
 }
 const flatSite=n=>n?.closest?.('[data-crystal-pair-site]');
 const flatRect=()=>{const r=flatPlan.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
 const flatReady=()=>!scene&&!frame&&!restoreFrame&&!paramsDirty&&!document.hidden&&!$('dialog').open&&
   !flatPlan.hasAttribute('hidden')&&inspector?.mode()==='pair'&&flatRect().slice(2).every(x=>x>=30);
 const flatModified=e=>e.altKey||e.ctrlKey||e.metaKey;
 const flatMover=(p,e)=>e.isPrimary===false||flatModified(e)||Number.isInteger(e.buttons)&&e.buttons!==1||
   Number.isInteger(e.button)&&e.button>0||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
   Math.hypot(e.clientX-p.x,e.clientY-p.y)>=5;
 flatPlan.addEventListener('pointerdown',e=>{
   if(flatPick){dropFlatPick();return;}
   const site=flatSite(e.target);
   if(!flatReady()||!site||!flatPlan.contains(site)||e.button!==0||!Number.isFinite(e.pointerId)||
      flatMover({x:e.clientX,y:e.clientY},e))return;
   flatPick={id:e.pointerId,kind:e.pointerType,site,x:e.clientX,y:e.clientY,rect:flatRect()};
   try{flatPlan.setPointerCapture(e.pointerId);}catch(_){dropFlatPick();return;}
   if(!flatPlan.hasPointerCapture?.(e.pointerId))dropFlatPick();
 });
 flatPlan.addEventListener('pointermove',e=>{
   const p=flatPick;if(!p||p.id!==e.pointerId)return;
   if(!flatReady()||e.pointerType!==p.kind||!flatPlan.hasPointerCapture?.(p.id)||
      !flatPlan.contains(p.site)||flatRect().some((x,i)=>x!==p.rect[i])||
      flatMover(p,e)||e.getCoalescedEvents?.().some(v=>flatMover(p,v)))dropFlatPick();
 });
 flatPlan.addEventListener('pointerup',e=>{
   const p=flatPick;if(!p||p.id!==e.pointerId)return;
   const ok=flatReady()&&e.pointerType===p.kind&&e.isPrimary!==false&&!flatModified(e)&&e.button===0&&
      (!Number.isInteger(e.buttons)||e.buttons===0)&&flatPlan.hasPointerCapture?.(p.id)&&
      flatPlan.contains(p.site)&&flatRect().every((x,i)=>x===p.rect[i])&&
      Math.hypot(e.clientX-p.x,e.clientY-p.y)<5&&
      !e.getCoalescedEvents?.().some(v=>v.isPrimary===false||flatModified(v)||Number.isInteger(v.buttons)&&![0,1].includes(v.buttons)||
        Number.isInteger(v.button)&&v.button>0||!Number.isFinite(v.clientX)||!Number.isFinite(v.clientY)||
        Math.hypot(v.clientX-p.x,v.clientY-p.y)>=5)&&flatSite(document.elementFromPoint?.(e.clientX,e.clientY))===p.site;
   dropFlatPick();if(ok)inspector.choosePair(p.site.getAttribute('data-crystal-pair-site'));
 });
 for(const k of ['pointercancel','lostpointercapture'])flatPlan.addEventListener(k,e=>{if(flatPick?.id===e.pointerId)dropFlatPick();});
 globalThis.addEventListener?.('blur',dropFlatPick);
 globalThis.addEventListener?.('pagehide',dropFlatPick);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)dropFlatPick();});
 const group=()=>phase>0&&phase<5?solution.ledger[phase-1]:null;
const clause=r=>r.count+' × '+r.fraction.text+' = '+r.contribution.text;
const symbol=x=>species[x]??'—';
const elementCounts=r=>Object.fromEntries(Object.keys(solution.totals).map(x=>[x,r.filter(q=>q.element===x).reduce((v,q)=>v+q.contribution.value,0)]));
const el=(tag,body)=>{let n=document.createElement(tag);if(body!=null)n.textContent=body;return n;};
const committed=()=>{
 $('crystal-kind').dataset.committedKind=solution.structure;
 const h=$('legend'),markers=[];
 for(const k of Object.keys(solution.totals)){
  const s=el('span'),i=el('i');
  if(k==='Na')i.className='na';else if(k==='X')i.className='x';
  i.setAttribute('aria-hidden','true');
  s.append(i,document.createTextNode(k==='Cl'?'Cl⁻ 氯离子':k==='Na'?'Na⁺ 钠离子':'X 抽象粒子'));
  markers.push(s);
 }
 const hint=el('small','');hint.id='crystal-view-hint';h.replaceChildren(...markers,hint);
 $('stage').setAttribute('aria-label',solution.model.label+'晶胞教具');
};

const opts=()=>({solution,phase,revealThrough:phase,revealed:phase===5,layout,highlight:parts[phase],neighborView:neighbor,slice:presentedMode()==='cut'});
function renderColor(){
  document.documentElement.style.setProperty('--cl',cfg.colorCl);
  document.documentElement.style.setProperty('--na',cfg.colorNa);
}
function renderLedger(){
  const host=$('ledger');host.hidden=phase===0;
  if(!phase){host.replaceChildren();return;}
  const table=el('table'),cap=el('caption','选中晶胞的计数'),head=el('thead'),h=el('tr'),body=el('tbody');
  for(const label of ['位置','粒子','位置数','每处份额','计入个数']){const th=el('th',label);th.scope='col';h.append(th);}
  head.append(h);
  const active=solution.ledger.filter(r=>r.phase<=phase);
  for(const r of solution.ledger){
    const visible=r.phase<=phase,tr=el('tr');tr.className=r.phase===phase?'is-current':visible?'':'is-ahead';
    for(const s of [r.label,symbol(r.element),visible?String(r.count):'—',visible&&r.count?r.fraction.text:'—',visible?r.contribution.text:'—'])tr.append(el('td',s));
    body.append(tr);
  }
  table.append(cap,head,body);
  const sums=elementCounts(active), total=el('div',phase===5?'本晶胞合计　':'本晶胞累计　');total.className='total';
  if(solution.structure==='nacl')total.append(document.createTextNode('Cl⁻ '),el('b',sums.Cl),document.createTextNode('　｜　Na⁺ '),el('b',sums.Na));
  else total.append(document.createTextNode('X '),el('b',sums.X));
  host.replaceChildren(table,total);
}
function formula(){
  const host=$('math');host.hidden=phase===0;host.replaceChildren();
  if(phase===0)return;
  const calc=el('div');calc.className='calc';host.append(calc);
  const r=group();
  if(r){
    calc.append(el('small','位置数 × 每处所占份额'),el('b',r.count?clause(r)+' 个 '+symbol(r.element):'该位置没有粒子，不计入。'));return;
  }
  for(const k of Object.keys(solution.totals)){
    const terms=solution.ledger.filter(q=>q.element===k&&q.count).map(r=>r.fraction.denominator===1?String(r.count):r.count+' × '+r.fraction.text);
    const b=el('b',terms.join(' ＋ ')+' = '+solution.totals[k]);b.className='pair';
    calc.append(el('small',k==='Cl'?'Cl⁻　顶点 ＋ 面心':k==='Na'?'Na⁺　棱心 ＋ 体心':'抽象粒子 X'),b);
  }
}
function updateReading(){
 const nat=solution.structure==='nacl',r=group();
 $('options').hidden=phase!==0||!nat;$('exercise').hidden=phase!==5||!nat;
 $('back').disabled=phase===0;text('next',phase===5?'再猜一次':phase===0?'从顶点开始':phase===4?'揭晓答案':'下一步：'+steps[phase+1]);
 for(const [i,b] of [...$('steps').children].entries())if(i===phase)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
 if(!phase){
  text('kicker',nat?'NaCl':'比较结构');text('question',nat?cfg.firstText:'这个晶胞里，X 一共计入几个？');
  text('description','同一个位置可能被多个晶胞共用。先猜，再把边界上的份额逐步加起来。');
  text('footnote',choice===null?'先观察，或直接从顶点开始。':'已记下预测：'+choice+' 个；揭晓时核对。');
  for(const b of $('options').children)b.setAttribute('aria-pressed',String(Number(b.value)===choice));
 }else if(r){
  text('kicker',r.label+' · '+symbol(r.element));
  text('question',phase===1&&nat?cfg.cornerText:r.count?'这里共有几个晶胞分这一颗？':'这个结构的'+r.label+'有粒子吗？');
  text('description',r.count?(r.fraction.denominator===1?'这是晶胞内部的粒子，完整计入。':'共有 '+r.fraction.denominator+' 个晶胞相邻，本格只占 '+r.fraction.text+'。'):'这里没有被占据。不能拿 NaCl 的位置套算。');
  text('footnote',r.count?'切开的是图示，不是把离子切碎。亮框圈出当前计数的晶胞。':'下一步观察其他位置。');
 }else{
  text('kicker',nat&&choice!==null?(choice===solution.totals.Na?'预测正确':'先前预测：'+choice+' 个'):'核对结果');
  text('question',nat?'每个晶胞有 '+solution.totals.Na+' 个 Na⁺ 和 '+solution.totals.Cl+' 个 Cl⁻。':'一个'+solution.model.label+'晶胞计入 '+solution.totals.X+' 个 X。');
  text('description',nat?'离子最简个数比 1∶1，不等于一个晶胞只含一对。':'只在占据的格点上按共享份额计数。外面显示的邻格没有并入这个小结。');
  const modelCountDensity=nat?Number((solution.formulaUnits/solution.volumeNm3).toPrecision(4)):null;
  text('footnote',nat?'合计 '+solution.formulaUnits+' 个化学式单位，不是独立的 NaCl 分子。'+
    '模型数密度 ≈ '+modelCountDensity+' 个 NaCl 化学式单位/nm³（本晶胞计数 ÷ 体积）。':'边长会改变体积，不改变格点占据。');
 }
 const a=solution.aExact.length<=18?'= '+solution.aExact:'≈ '+solution.a.toFixed(5);
 const v=solution.volumeExact.length<=18?'= '+solution.volumeExact:'≈ '+solution.volume.toFixed(8);
 text('crystal-dimension','a '+a+' nm，V '+v+' nm³。'+(presentedMode()==='share'?'共享放大仅展示这个位置涉及的邻格。':''));
 $('crystal-dimension').title='模型边长 '+solution.aExact+' nm；模型体积 '+solution.volumeExact+' nm³';
 renderLedger();formula();
 E?.render?.($('crystal-evidence'),opts());
}
function shareControl(){
 const b=$('separation'),partial=parkedShare&&expanding>1e-6&&expanding<1-1e-6;
 b.setAttribute('aria-pressed',partial?'mixed':String(expanded));text('separation',expanded?'合回去':'拉开看');
}
function parkShareAt(t){
 if(t===expanding)return;
 expanding=t;expanded=t>1e-6;parkedShare=true;shareControl();paint();
}
function visible(){
 dropFlatPick();
 clearSliceGripNote();
 const inspect=inspector?.update(inspectSource);inspectSource='';
 const r=group(),shown=presentedMode(),sharing=shown==='share'&&r?.count&&scene;
 $('stage').classList.toggle('is-share',!!sharing);$('shareStrip').hidden=!sharing;
 for(const m of ['whole','cut','share'])pressed(m,shown===m);
 $('share').disabled=!scene||!r?.count;
 $('vp-label').hidden=!scene||!r||inspector?.full()===true;
 if(r)text('vp-label',r.count?r.label+' · '+r.count+' 处'+(sharing?' · 放大一处':''):'该位置未占据');
 if(sharing){
  const host=$('shareInfo');host.replaceChildren(el('b','亮框：本晶胞'),document.createTextNode(r.fraction.denominator===1?' · 体心不跨边界':' · 其余 '+(r.fraction.denominator-1)+' 个相邻晶胞'));
  $('separation').hidden=r.fraction.denominator===1;shareControl();
 }
 $('error').hidden=!!scene;world.hidden=!scene;plan.toggleAttribute('hidden',!!scene||!!inspect);
 $('studio-plan')?.toggleAttribute('hidden',!!scene||!inspect);
 for(const id of ['crystal-yaw','crystal-pitch','crystal-front','home'])$(id).disabled=!scene;
 pressed('crystal-front',view==='front');
 vp.setAttribute('aria-label',scene?(view==='front'?'晶胞正视图。按方向键返回自由旋转。':'晶胞三维观察。拖动空白处或用方向键旋转；聚焦后滚轮或加减键缩放，Home复位。'):'晶胞固定投影。计数与参数仍然可用。');
 if(sharing&&r.fraction.denominator>1&&scene){
   vp.setAttribute('aria-label',vp.getAttribute('aria-label')+' 拖动球块可分合；按左、右方括号逐次合拢、分开。');
   vp.setAttribute('aria-keyshortcuts','[ ]');
 }else vp.removeAttribute('aria-keyshortcuts');
 vp.tabIndex=scene?0:-1;
 if($('crystal-view-hint'))text('crystal-view-hint',scene?inspect?.mode==='slice'?view==='front'?inspect.axis==='z'?'正对截面，转到斜视可拖截面夹':'沿 '+inspect.axis.toUpperCase()+' 轴拖紫色截面夹':'沿晶轴拖紫色截面夹 · 拖空白处转向':sharing&&r.fraction.denominator>1?'拖球块分合 · [ ] 微调 · 拖空白处转向': '拖动或按方向键旋转 · 视角不改计数':'固定投影 · 可继续读计数');
 vp.dataset.sliceAxis=scene&&inspect?.mode==='slice'?inspect.axis:'';vp.dataset.free=String(!!scene&&view==='orbit');const d=n=>((Math.round(n)%360)+360)%360;
 text('crystal-turn',!scene?'二维示意（没有三维交互）':view==='front'?'正视':d(camera.azimuth)+'° · 竖转 '+d(camera.elevation)+'°'+(camera.zoom===1?'':' · '+camera.zoom.toFixed(2)+'×'));
 queue();
}
function queue(){if(!frame)frame=requestAnimationFrame(paint);}
function paint(){
 frame=0;
 let inspection=inspector?.model();const colors={Cl:cfg.colorCl,Na:cfg.colorNa,X:'#779dcc'};
 if(scene){
  const active=scene;
  try{
   const accepted=active.render({solution,layout:neighbor,camera:view==='front'?{...camera,zoom:1}:camera,view,mode:inspection?'whole':mode,phase,focus:inspection||inspector?.full()?'all':parts[phase],siteId:solution.samples[parts[phase]],
    expansion:expanding,ballScale:cfg.size/100,colors,showLabels:!inspection,inspection});
   if(scene!==active)return;
   if(accepted===true){retriedView=false;paintSerial++;return;}
   const lost=active.contextLost?.()===true;
   lose(lost||accepted!==false);
   if(heldScene&&!lost&&!retriedView&&!document.hidden){retriedView=true;restoreView();}
  }catch(_){if(scene===active)lose(active.contextLost?.()===true);}
  inspection=inspector?.model();
 }
 if(inspection)inspector.fallback($('studio-plan'),solution,neighbor,{ballScale:cfg.size/100,colorCl:cfg.colorCl,colorNa:cfg.colorNa});
 else {
  // Whole-cell observation clears only the viewport focus, not the lesson ledger.
  const evidence={...opts(),colors};
  E?.renderDiagram?.(plan,inspector?.full()?{...evidence,highlight:'all'}:evidence);
 }
}
function lose(recover=false){
 if(frame){cancelAnimationFrame(frame);frame=0;}
 if(restoreFrame){cancelAnimationFrame(restoreFrame);restoreFrame=0;}
 const old=scene;scene=null;stopPointer();stopAnimation();
 if(recover){if(old)heldScene=old;}
 else{
   const held=heldScene;heldScene=null;
   for(const stage of [old,held])try{stage?.destroy?.();}catch(_){}
   if(mode==='share')mode='cut';
 }
 visible();updateReading();
}
function stopAnimation(){if(anim){cancelAnimationFrame(anim);anim=0;}}
function expand(to){
 parkedShare=false;stopAnimation();
 if(!scene||motion.matches){expanding=to;queue();return;}
 const start=expanding;let t0=null;
 const tick=now=>{t0??=now;const t=Math.min(1,(now-t0)/390);expanding=start+(to-start)*(1-(1-t)**3);queue();anim=t<1?requestAnimationFrame(tick):0;};
 anim=requestAnimationFrame(tick);
}
function setMode(m,enter=false){
 if(pointer?.coordPick||pointer?.pairPick||pointer?.owner)stopPointer();parkedShare=false;stopAnimation();const r=group();
 mode=m==='share'&&(!r?.count||!scene)?'cut':m;
 if(mode==='share'&&enter){expanded=r.fraction.denominator>1;expanding=0;expand(expanded?1:0);}
 visible();updateReading();
}
function go(n){
 inspector?.clear();
 phase=Math.max(0,Math.min(5,n));const r=group();
 setMode(r&&r.count?scene?'share':'cut':'whole',true);
}
function goHome(){stopPointer();view='orbit';camera={...startCamera};visible();}
function turn(a,b){if(pointer?.owner)stopPointer();view='orbit';camera=B.turn(camera,a,b);visible();}
// Use the existing orthographic magnification only for deliberate free observation.
const zoomReady=()=>!!scene&&view==='orbit'&&!pointer&&document.activeElement===vp&&!document.hidden&&!world.hidden&&!$('dialog').open&&!scene.contextLost?.()&&world.clientWidth>=30&&world.clientHeight>=30;
function observeZoom(factor){
 const zoom=Math.round(Math.max(.60,Math.min(2.3,camera.zoom*factor))*1e6)/1e6;
 if(zoom!==camera.zoom){camera={...camera,zoom};visible();}
}
function syncParams(){
 $('crystal-kind').value=solution.structure;$('crystal-a').value=solution.aExact;$('crystal-neighbors').value=neighbor==='block'?'2':'1';
 $('crystal-a').removeAttribute('aria-invalid');committed();paramsDirty=false;
}
$('crystal-form').addEventListener('input',()=>{if(pointer?.coordPick||pointer?.pairPick||pointer?.slice||pointer?.owner)stopPointer();paramsDirty=true;text('crystal-error','草稿未应用；仍显示上一次实验。');});
$('crystal-form').addEventListener('submit',e=>{
 e.preventDefault();const result=C.commit(solution,{structure:$('crystal-kind').value,a:$('crystal-a').value});
 if(!result.ok){text('crystal-error',result.message+' 上一组保留。');if(result.field==='a'){$('crystal-a').setAttribute('aria-invalid','true');$('crystal-a').focus();}return;}
 const changed=result.solution.structure!==solution.structure,inspection=inspector?.mode();
 if(changed&&inspection==='coord')inspector.retainCoordinationCenter(result.solution);
 solution=result.solution;neighbor=$('crystal-neighbors').value==='2'?'block':'single';layout=C.layout(solution,neighbor);syncParams();text('crystal-error','');
 if(changed){
   choice=null;trans(null);
   // Compare on the same section or coordination view. Reset the lesson
   // answer without discarding the teacher's active measurement.
   if(inspection==='slice'||inspection==='coord'||inspection==='pair'){phase=0;setMode('whole');}
   else go(0);
 }else{visible();updateReading();}
});
function trans(value){
 transfer=value;
 for(const b of $('transferOptions').children)b.setAttribute('aria-pressed',String(b.value===transfer));
 text('feedback',!value?'':value==='1∶3'?'对。X：8 × 1/8 = 1；Y：6 × 1/2 = 3。':'分别按顶点 1/8、面心 1/2 计入，再写最简比。');
}
for(const [i,name] of steps.entries()){const b=el('button',name);b.type='button';b.onclick=()=>go(i);$('steps').append(b);$('start').add(new Option(name,i));}
for(const value of [1,4,13]){const b=el('button',value+' 个');b.type='button';b.value=value;b.onclick=()=>{choice=value;go(0);};$('options').append(b);}
for(const value of ['1∶1','1∶3','8∶6']){const b=el('button',value);b.type='button';b.value=value;b.onclick=()=>trans(value);$('transferOptions').append(b);}
for(const m of ['whole','cut','share'])$(m).onclick=()=>{inspector?.clear();setMode(m,true);};
$('separation').onclick=()=>{if(pointer?.owner)stopPointer();expanded=!expanded;visible();expand(expanded?1:0);};
$('back').onclick=()=>go(phase-1);
$('next').onclick=()=>{if(phase===5){choice=null;trans(null);go(0);}else go(phase+1);};
$('home').onclick=goHome;$('reset').onclick=()=>{inspector?.restore();solution=C.solve();neighbor='single';layout=C.layout(solution,neighbor);syncParams();text('crystal-error','');choice=null;trans(null);goHome();go(cfg.start);};
const newFields=['firstText','cornerText','colorCl','colorNa','size','start'];
function fill(o){for(const id of newFields)$(id).value=o[id];text('sizeLabel',o.size+'%');}
$('settings').onclick=()=>{if(pointer?.coordPick||pointer?.pairPick||pointer?.owner)stopPointer();fill(cfg);$('dialog').showModal();};$('defaults').onclick=()=>fill(CONFIG);$('cancel').onclick=()=>$('dialog').close();
$('size').oninput=()=>text('sizeLabel',$('size').value+'%');
$('configForm').onsubmit=e=>{
 e.preventDefault();
 const priorStart=cfg.start;
 for(const id of newFields)cfg[id]=id==='size'||id==='start'?Number($(id).value):$(id).value.trim()||CONFIG[id];
 $('dialog').close();renderColor();
 // A different opening step is a lesson navigation; editing its appearance
 // or wording must repaint the current observation without clearing it.
 if(cfg.start!==priorStart){choice=null;trans(null);go(cfg.start);goHome();}
 else{stopPointer();visible();updateReading();}
};
$('crystal-yaw').onclick=()=>turn(15,0);$('crystal-pitch').onclick=()=>turn(0,15);
$('crystal-front').onclick=()=>{stopPointer();view=view==='front'?'orbit':'front';visible();};
function stopPointer(e){
 if(!pointer||(e&&pointer.id!==e.pointerId))return;
 const id=pointer.id;pointer=null;vp.classList.remove('dragging');if(vp.hasPointerCapture?.(id))try{vp.releasePointerCapture(id);}catch(_){}
}
const fixedRect=()=>{const {left,top,width,height}=vp.getBoundingClientRect();return [left,top,width,height];};
// A directly selected coordination ion belongs to its captured, primary contact
// on the current real 3D frame. An ambiguous mouse/stylus chord is not a pick.
const coordModified=e=>e.ctrlKey||e.altKey||e.metaKey||e.shiftKey;
function coordInput(e,release=false){
 return e.isPrimary!==false&&!coordModified(e)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
   (release?e.button===0&&(!Number.isInteger(e.buttons)||e.buttons===0):
     !(Number.isInteger(e.button)&&e.button>0)&&(!Number.isInteger(e.buttons)||e.buttons===1))&&
   !(e.getCoalescedEvents?.()??[]).some(v=>v.isPrimary===false||coordModified(v)||
     !Number.isFinite(v.clientX)||!Number.isFinite(v.clientY)||Number.isInteger(v.button)&&v.button>0||
     Number.isInteger(v.buttons)&&!(release?[0,1]:[1]).includes(v.buttons));
}
function coordOwner(p,e,release=false){
 const pick=p?.coordPick;
 return !!pick&&pointer===p&&scene===pick.stage&&solution===pick.solution&&inspector?.mode()==='coord'&&
   !scene.contextLost?.()&&!document.hidden&&!paramsDirty&&!$('dialog').open&&!world.hidden&&
   e.pointerType===pick.kind&&vp.hasPointerCapture?.(p.id)===true&&
   fixedRect().every((value,i)=>value===pick.rect[i])&&coordInput(e,release);
}
// The two-point ruler needs the same real contact authorization as a
// coordination pick, without changing which lattice sites the model offers.
const stalePair=(p,e)=>!!p?.pairPick&&p.id===e.pointerId&&(
 (e.pointerType&&e.pointerType!==p.pairPick.kind)||
 (Number.isFinite(e.timeStamp)&&Number.isFinite(p.pairPick.stamp)&&e.timeStamp<p.pairPick.stamp));
function pairOwner(p,e,release=false){
 const pick=p?.pairPick;
 return !!pick&&pointer===p&&scene===pick.stage&&solution===pick.solution&&inspector?.mode()==='pair'&&
   !pairPageAway&&paintSerial>=pairFrameFloor&&!scene.contextLost?.()&&!document.hidden&&!paramsDirty&&!$('dialog').open&&!world.hidden&&
   e.pointerType===pick.kind&&vp.hasPointerCapture?.(p.id)===true&&
   fixedRect().every((value,i)=>value===pick.rect[i])&&coordInput(e,release);
}
vp.addEventListener('pointerdown',e=>{if(!scene||scene.contextLost?.()||e.button!==0)return;
 const pairTool=inspector?.mode()==='pair',coordination=inspector?.mode()==='coord'||pairTool;
 if(pairTool&&(pairPageAway||paintSerial<pairFrameFloor||paramsDirty||document.hidden||$('dialog').open||e.ctrlKey||e.altKey||e.metaKey))return;
 if(pointer){
   if((pointer.coordPick||pointer.pairPick)&&e.pointerId!==pointer.id){stopPointer();return;}
   // A two-finger observation is ambiguous in either camera mode;
   // never let the first contact's eventual release choose an ion.
   if((pointer.rect||coordination||pointer.slice||pointer.owner)&&e.pointerType==='touch'&&e.pointerId!==pointer.id)stopPointer();
   return;
 }
 const fixed=view==='front';
 // Once an ambiguous touch is canceled, an already-held non-primary
 // finger must not create a new ion-selection gesture of its own.
 if((fixed||(coordination||inspector?.mode()==='slice'||mode==='share')&&e.pointerType==='touch')&&e.isPrimary===false)return;
 clearSliceGripNote();
 const site=coordination&&!frame?scene.pickSite(e.clientX,e.clientY):null;
 const coordPick=site&&!pairTool&&inspector?.mode()==='coord'?{stage:scene,solution,kind:e.pointerType,rect:fixedRect()}:null;
 const pairPick=site&&pairTool?{stage:scene,solution,kind:e.pointerType,stamp:e.timeStamp,rect:fixedRect()}:null;
 if((coordPick||pairPick)&&(!['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||paramsDirty||document.hidden||$('dialog').open||!coordInput(e)))return;
 // A fixed view is still the real instrument. Select a visible ion
 // here without taking ownership of a pan, orbit, or blank surface.
 let unresolvedSlice=false;
 const slice=!frame&&!paramsDirty&&!document.hidden&&!$('dialog').open&&e.isPrimary!==false&&inspector?.mode()==='slice'&&$('slice-depth-num').getAttribute('aria-invalid')!=='true'?scene.beginSliceGrip?.(e.clientX,e.clientY,inspector.model(),e.pointerType==='touch',()=>{unresolvedSlice=true;}):null;
 if(unresolvedSlice){const out=$('studio-supplement');if(out)out.textContent+=SLICE_GRIP_NOTE;vp.focus({preventScroll:true});e.preventDefault();return;}
 const owner=!frame&&!anim&&!slice&&!coordination&&mode==='share'&&!paramsDirty&&!document.hidden&&!$('dialog').open&&
   e.isPrimary!==false&&!e.ctrlKey&&!e.metaKey&&!e.altKey?scene.beginOwnerDrag?.(e.clientX,e.clientY):null;
 if(fixed&&!site&&!slice&&!owner)return;
 pointer={slice,owner,pairTool,coordPick,pairPick,id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,site,paintSerial,view,rect:fixed?fixedRect():null};
 const armed=pointer;
 try{vp.setPointerCapture(e.pointerId);}catch(_){}
 if(coordPick&&!coordOwner(armed,e)||pairPick&&!pairOwner(armed,e)){
   if(pointer===armed)stopPointer(e);
   else if(!pointer&&vp.hasPointerCapture?.(e.pointerId))try{vp.releasePointerCapture(e.pointerId);}catch(_){}
   return;
 }
 if((slice||owner)&&vp.hasPointerCapture?.(e.pointerId)===false){stopPointer();return;}
 if(!fixed||slice||owner){vp.focus({preventScroll:true});vp.classList.add('dragging');e.preventDefault();}
});
function samplePointer(e){
 if(pointer.owner){
   if(frame||paramsDirty||document.hidden||$('dialog').open||scene?.contextLost?.()||e.ctrlKey||e.altKey||e.metaKey||
      e.type==='pointermove'&&e.pointerType==='mouse'&&e.buttons!==undefined&&!(e.buttons&1)||
      e.type==='pointerup'&&e.button!==0||vp.hasPointerCapture?.(e.pointerId)===false){
     stopPointer();return;
   }
   const t=pointer.owner(e.clientX,e.clientY);
   if(t===null){stopPointer();return;}
   parkShareAt(t);
   return;
 }
 if(pointer.slice){
   // A slice is a real held instrument, not an orphaned camera gesture.
   // The native context can be lost before its DOM event is delivered.
   if(frame||paramsDirty||document.hidden||$('dialog').open||scene?.contextLost?.()||
      $('slice-depth-num').getAttribute('aria-invalid')==='true'||e.ctrlKey||e.altKey||e.metaKey||
      e.type==='pointermove'&&e.pointerType==='mouse'&&e.buttons!==undefined&&!(e.buttons&1)||
      e.type==='pointerup'&&e.button!==0||vp.hasPointerCapture?.(e.pointerId)===false){stopPointer();return;}
   const v=pointer.slice(e.clientX,e.clientY);if(v!==null&&Number($('slice-depth').value)!==v){
     inspector.setGripDepth(v);if(frame){cancelAnimationFrame(frame);frame=0;paint();}
   }return;
 }
 const dx=e.clientX-pointer.x,dy=pointer.y-e.clientY;
 // Preserve travel hidden by input batching or by a final release with no
 // delivered move. A return to the starting point is still a drag, not a pick.
 if(pointer.travel<5){
   let x=pointer.x,y=pointer.y;
   for(const point of e.getCoalescedEvents?.()??[]){
     if(!Number.isFinite(point.clientX)||!Number.isFinite(point.clientY))continue;
     pointer.travel+=Math.hypot(point.clientX-x,point.clientY-y);
     x=point.clientX;y=point.clientY;
     if(pointer.travel>=5)break;
   }
   if(pointer.travel<5)pointer.travel+=Math.hypot(e.clientX-x,e.clientY-y);
 }
 if(pointer.view==='orbit'&&(dx||dy)&&(!['coord','pair'].includes(inspector?.mode())||pointer.travel>=5))turn(dx*.55,dy*.42);
 pointer.x=e.clientX;pointer.y=e.clientY;
}
vp.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;
 if(stalePair(pointer,e))return;
 if(pointer.coordPick&&!coordOwner(pointer,e)||pointer.pairPick&&!pairOwner(pointer,e)){stopPointer(e);return;}
 const orbiting=pointer.view==='orbit'||pointer.slice||pointer.owner;
 samplePointer(e);if(orbiting)e.preventDefault();
});
vp.addEventListener('pointerup',e=>{
 if(pointer?.id!==e.pointerId||stalePair(pointer,e))return;
 if(pointer.owner){samplePointer(e);stopPointer(e);return;}
 if(pointer.slice)samplePointer(e);
 if(inspector?.mode()==='coord'&&pointer.coordPick||inspector?.mode()==='pair'&&pointer.pairTool){
   if(pointer.coordPick&&!coordOwner(pointer,e,true)){stopPointer(e);return;}
   if(pointer.pairPick&&!pairOwner(pointer,e,true)){stopPointer(e);return;}
   if(pointer.pairTool&&!pointer.pairPick&&(paramsDirty||document.hidden||$('dialog').open||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||vp.hasPointerCapture?.(e.pointerId)===false)){stopPointer(e);return;}
   samplePointer(e);
   // A held press cannot select a different ion if a model edit or keyboard
   // turn changes the rendered target underneath it, even with zero travel.
   const rect=pointer.rect;
   if(pointer.travel<5&&pointer.site&&!frame&&pointer.paintSerial===paintSerial&&pointer.view===view&&
      (!rect||fixedRect().every((value,i)=>value===rect[i]))&&
      scene?.pickSite(e.clientX,e.clientY)===pointer.site){
     if(pointer.pairTool)inspector.choosePair(pointer.site);else inspector.chooseSite(pointer.site);
     if(rect)vp.focus({preventScroll:true});
   }
 }
 stopPointer(e);
});
for(const event of ['pointercancel','lostpointercapture'])vp.addEventListener(event,e=>{
 if(pointer?.pairPick&&(stalePair(pointer,e)||event==='lostpointercapture'&&vp.hasPointerCapture?.(e.pointerId)===true))return;
 stopPointer(e);
});
window.addEventListener('blur',()=>stopPointer());
window.addEventListener('pagehide',()=>{pairPageAway=true;if(pointer?.coordPick||pointer?.pairTool)stopPointer();});
window.addEventListener('pageshow',()=>{
 if(!pairPageAway)return;
 pairPageAway=false;pairFrameFloor=paintSerial+1;
 if(scene&&inspector?.mode()==='pair')queue();
});
vp.addEventListener('dblclick',goHome);
vp.addEventListener('blur',()=>{if(pointer?.coordPick||pointer?.owner||pointer?.slice||pointer?.pairTool)stopPointer();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(pointer?.coordPick||pointer?.slice||pointer?.owner||pointer?.pairTool)stopPointer();}
 else if(heldScene&&!heldScene.contextLost?.()){retriedView=true;restoreView();}
 else if(scene)queue();
});
vp.addEventListener('wheel',e=>{
 if(!zoomReady()||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!Number.isFinite(e.deltaY)||!e.deltaY)return;
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?world.clientHeight:1);
 e.preventDefault();observeZoom(Math.exp(-Math.max(-145,Math.min(145,delta))*.0018));
},{passive:false});
vp.addEventListener('keydown',e=>{
 const held=!!pointer;
 if(pointer?.coordPick||pointer?.slice||pointer?.owner||pointer?.pairTool){stopPointer();if(e.key==='Escape'){e.preventDefault();return;}}
 if(!scene||e.ctrlKey||e.metaKey||e.altKey)return;
 if(['+','=','-'].includes(e.key)){
   if(!held&&zoomReady()){observeZoom(e.key==='-'?1/1.12:1.12);e.preventDefault();e.stopPropagation();}return;
 }
 if((e.key==='['||e.key===']')&&mode==='share'&&group()?.fraction.denominator>1&&!frame&&!anim&&
   !paramsDirty&&!document.hidden&&!world.hidden&&!$('dialog').open&&!scene.contextLost?.()&&world.clientWidth>=30&&world.clientHeight>=30){
   const increment=e.key===']'?.1:-.1;
   parkShareAt(Math.max(0,Math.min(1,Math.round((expanding+increment)*1e6)/1e6)));
   e.preventDefault();e.stopPropagation();return;
 }
 const t={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[e.key];
 if(t)turn(...t);else if(e.key==='Home')goHome();else return;e.preventDefault();e.stopPropagation();
});
document.addEventListener('keydown',e=>{
 if($('dialog').open||e.target===vp||e.target.closest?.('input,select,button,form')||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(phase+(e.key==='ArrowLeft'?-1:1));}
});
world.addEventListener('webglcontextlost',e=>{e.preventDefault();lose(e.isTrusted===true);});
function restoreView(trusted=false){
 if(!heldScene||restoreFrame||!trusted&&(document.hidden||heldScene.contextLost?.()))return;
 // A transient missing frame receives one bounded retry. A native restore
 // reuses the same rig. The real fallback remains until this turn can paint.
 restoreFrame=requestAnimationFrame(()=>{
   restoreFrame=0;
   if(!heldScene||document.hidden||heldScene.contextLost?.())return;
   scene=heldScene;heldScene=null;
   if(mode==='share'&&!parkedShare)expand(expanded?1:0);
   visible();updateReading();
   if(frame){cancelAnimationFrame(frame);frame=0;}
   paint();
 });
}
world.addEventListener('webglcontextrestored',e=>{
 if(e.isTrusted!==true)return;
 retriedView=false;restoreView(true);
});
new ResizeObserver(()=>{if(pointer?.coordPick||pointer?.slice||pointer?.owner||pointer?.pairTool)stopPointer();clearSliceGripNote();queue();}).observe(vp);
renderColor();syncParams();trans(null);go(cfg.start);
})();
