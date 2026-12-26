(() => {
 'use strict';
 const Core=globalThis.SaltCustom, Orbit=globalThis.BuoyancyOrbit, Zoom=globalThis.OpticsOrbit, E=globalThis.SaltCustomEvidence;
 const id=k=>document.getElementById('sf-'+k), set=(k,v)=>{const n=id(k);if(n.textContent!==v)n.textContent=v;};
 const v=id('viewport'),canvas=id('canvas'),svg=id('svg'),lab=id('experiment');
 const message=(s,kind='quiet',title='')=>{
  set('status',s);const n=id('status');n.hidden=!s;n.dataset.tone=kind===true?'error':kind;
  if(title)n.setAttribute('title',title);else n.removeAttribute('title');
 };
 if(!Core||!Orbit||!Zoom||!E){message('自由实验没有加载完整，请重新打开这一页。',true);return;}
 const initial=Core.prepare(Core.defaults);
 if(!initial.ok){message('默认配方未能加载。',true);return;}
 const START={...Zoom.DEFAULT,azimuth:330,elevation:27};
 let state=initial.state,camera={...START},stage=null,parkedStage=null,epoch=0,view='orbit',show=false,move=null,frame=0,dirty=false,history=[];
 let offPage=false;
 const pointers=new Map();
 let armedVessel=null,armedWater=null,physicalPress=null,pickRev=0,gestureLearned=false;
 const vesselName={a:'A 杯',b:'B 杯',supply:'清水杯',waste:'废液杯'};
 try{stage=globalThis.SaltCustomStage?.create(canvas)??null;}catch(_){}
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const MAX_PRESENTED_FRAME_MS=160;
 const fmt=(n,k=2)=>Number(n).toFixed(k);
 const displayed=(n,k,unit)=>n>0&&n<10**(-k)?'＜'+fmt(10**(-k),k)+unit:fmt(n,k)+unit;
 const g=n=>displayed(n,2,' g'), pc=n=>Number.isFinite(n)?displayed(n*100,2,'%'):'—';
 const textNumber=n=>String(Number(fmt(n,5)));
 const name=x=>x==='a'?'A 杯':'B 杯',other=x=>x==='a'?'b':'a';
 const field=['salt','water','portion','kind','from','amount'];
 const cue=(key,val)=>{if(val)id(key).setAttribute('aria-invalid','true');else id(key).removeAttribute('aria-invalid');};
 const raw=k=>id(k).value.trim();
 const dec=/^([+-]?)(\d*(?:\.\d*)?)(?:[eE]([+-]?\d+))?$/;
 function shiftDecimal(s,places){
  const m=s.match(dec);
  return m&&/\d/.test(m[2])?m[1]+m[2]+'e'+(Number(m[3]??0)+places):s;
 }
 function canon(s){
  const m=String(s).match(dec);if(!m||!/\d/.test(m[2]))return 'bad:'+s;
  const [integer,fraction='']=m[2].split('.');
  let digits=(integer+fraction).replace(/^0+/,'');
  if(!digits)return '0';
  let exponent=Number(m[3]??0)-fraction.length;
  const tail=digits.match(/0+$/)?.[0]?.length??0;
  if(tail){digits=digits.slice(0,-tail);exponent+=tail;}
  return (m[1]==='-'?'-':'')+digits+'e'+exponent;
 }
 // Preserve the actual chosen percentages, not a rounded mass fraction.
 // A nonempty cup must never share the receipt of an empty cup.
 function exactSplit(percent){
  const value=canon(percent);
  if(value==='0')return ['0','100'];
  const m=/^(\d+)e(-?\d+)$/.exec(value),exp=Number(m?.[2]);
  if(!m||!Number.isSafeInteger(exp)||Math.abs(exp)>560)return null;
  const scale=Math.max(0,-exp),whole=100n*10n**BigInt(scale),left=BigInt(m[1])*10n**BigInt(Math.max(0,exp));
  if(left>whole)return null;
  const decimal=x=>{
   if(!scale)return String(x);
   const digits=String(x).padStart(scale+1,'0'),tail=digits.slice(-scale).replace(/0+$/,'');
   return digits.slice(0,-scale)+(tail?'.'+tail:'');
  };
  return [decimal(left),decimal(whole-left)];
 }
 function portionText(exact){
  if(exact.length<=20)return exact;
  const n=Number(Number(exact).toPrecision(9));
  if(n===100)return '＜100';
  if(n<.00001)return '＜0.00001';
  return '约 '+n;
 }
 const splitTitle=p=>`A 杯 ${p[0]}%；B 杯 ${p[1]}%`;
 function readDraft(){return {salt:raw('salt'),water:raw('water'),portionA:shiftDecimal(raw('portion'),-2)};}
 const recipeKey=p=>[p.salt,p.water,p.portionA].map(canon).join('|');
 let acceptedRecipe=recipeKey(Core.defaults),acceptedInputs={salt:'10',water:'90',portion:'50'};
 const recipeInputs=()=>Object.fromEntries(['salt','water','portion'].map(k=>[k,raw(k)]));
 function setInputs(values){for(const k of ['salt','water','portion'])id(k).value=values[k];}
 function applyInputs(raw){setInputs({salt:textNumber(raw.salt),water:textNumber(raw.water),portion:textNumber(raw.portionA*100)});}
 function restoreRecipe(){setInputs(acceptedInputs);for(const k of ['salt','water','portion'])cue(k,false);edited();id('prepare-options')?.querySelector?.('summary')?.focus?.({preventScroll:true});}
 let previewKey=null,previewPair=null;
 function prepLabel(){
  const p=readDraft(),percent=raw('portion'),key=JSON.stringify([p.salt,p.water,p.portionA,percent]);
  if(key!==previewKey){
   previewKey=key;
   // Follow the unchanged model's validity gate (including precision and
   // capacity), without committing a recipe, moving a cup or logging it.
   previewPair=Core.prepare(p).ok?exactSplit(percent):null;
  }
  set('portion-b',previewPair?portionText(previewPair[1])+'%':'—');
  const outlet=id('portion-b');
  if(previewPair)outlet.setAttribute('title',splitTitle(previewPair));else outlet.removeAttribute('title');
 }
 function edited(){
  clearPick();const p=readDraft();
  dirty=recipeKey(p)!==acceptedRecipe;
  if(dirty)message('配方未应用。','visible');
  else message('');
  sync();queue();
 }
 function direction(){
  const k=id('kind').value,from=id('from').value;
  set('apply', k==='addWater'?'给 '+name(from)+'加水':k==='discard'?'从 '+name(from)+'倒出':name(from)+' → '+name(other(from)));
  set('direction',k==='addWater'?'清水 → '+name(from):k==='discard'?name(from)+' → 废液杯':name(from)+' → '+name(other(from)));
 }
 function publishCards(){
  // A rounded alias must not hide the model's exact order in the same A/B cards.
  const comparison=show&&['<','>'].includes(state.concentrationRelation)&&state.a.mass>0&&state.b.mass>0&&pc(state.a.fraction)===pc(state.b.fraction)?state.concentrationRelation:null;
  for(const k of ['a','b']){
   const q=state[k];set(k+'-mass',g(q.mass));
   const affected=move&&(move.kind==='prepare'||move.from===k||move.to===k);
   set(k+'-measure-label',affected?'上次总质量':'总质量');
   set(k+'-salt',show?g(q.salt):'—');set(k+'-water',show?g(q.water):'—');
   const fraction=id(k+'-fraction'), shown=pc(q.fraction);
   const lower=comparison&&((k==='a')===(comparison==='<'));
   const qualifier=comparison?(lower?' 较低':' 较高'):'';
   set(k+'-fraction',q.mass===0?(affected?'上次为空杯':'空杯'):show?(comparison&&!shown.startsWith('＜')?'≈':'')+shown+qualifier:'未揭晓');
   if(comparison)fraction.setAttribute('title','两杯显示值经舍入相同；按模型未舍入值，本杯的盐质量分数'+(lower?'低于':'高于')+'另一杯。');else fraction.removeAttribute('title');
   fraction.hidden=!show&&q.mass!==0;
  }
  const l=state.ledger,w=l.addedWater,d=l.discarded,p=l.retained;
  const cent=x=>Math.round(Number(fmt(x,2))*100);
  const join=(a,b,c,d)=>cent(a)+cent(b)===cent(c)+cent(d)&&![a,b,c,d].some(n=>n>0&&n<.01)?' ＝ ':' ≈ ';
  set('ledger-mass',g(state.stock.mass)+' 初配 + '+g(w)+' 补水'+join(state.stock.mass,w,p.mass,d.mass)+g(p.mass)+' 杯内 + '+g(d.mass)+' 倒出'+(show&&d.mass>0?' · 累计倒出液质量分数 '+pc(d.fraction):''));
  set('ledger-salt',g(state.stock.salt)+' 初配'+join(state.stock.salt,0,p.salt,d.salt)+g(p.salt)+' 杯内 + '+g(d.salt)+' 倒出');
  set('ledger-water',g(state.stock.water)+' 初配 + '+g(w)+' 补水'+join(state.stock.water,w,p.water,d.water)+g(p.water)+' 杯内 + '+g(d.water)+' 倒出');
  id('ledger').hidden=!show;
  if(id('readouts'))id('readouts').dataset.reveal=String(show);
 }
 function log(){
  const body=id('log');body.replaceChildren();
  for(const r of history){
   const tr=document.createElement('tr'),t=r.state,l=t.ledger;
   const comparison=show&&['<','>'].includes(t.concentrationRelation)&&t.a.mass>0&&t.b.mass>0&&pc(t.a.fraction)===pc(t.b.fraction)?t.concentrationRelation:null;
   const historicalFraction=k=>{
    const q=t[k];
    if(!q.mass)return '空杯';
    const shown=pc(q.fraction);
    if(!comparison)return shown;
    const lower=(k==='a')===(comparison==='<');
    return (shown.startsWith('＜')?'':'≈')+shown+(lower?' 较低':' 较高');
   };
   const cells=[r.label,g(t.a.mass)+(show?' · '+historicalFraction('a'):''),g(t.b.mass)+(show?' · '+historicalFraction('b'):''),g(l.addedWater),g(l.discarded.mass)];
   for(const [i,value] of cells.entries()){
    const td=document.createElement('td');td.textContent=value;
    if(i===0&&r.portions)td.setAttribute('title',splitTitle(r.portions));
    tr.appendChild(td);
   }
   body.appendChild(tr);
  }
  id('journal').hidden=!history.length;
  if(id('extra'))id('extra').hidden=!show&&!history.length;
 }
 function sync(){
  prepLabel();direction();publishCards();log();
  for(const k of field)id(k).disabled=!!move||(dirty&&['kind','from','amount'].includes(k));
  id('defaults').disabled=id('prepare').disabled=!!move;id('apply').disabled=!!move||dirty;
  if(id('undo')){id('undo').hidden=!dirty;id('undo').disabled=!!move;}
  id('all').hidden=id('kind').value==='addWater';id('all').disabled=!!move||dirty||!state[id('from').value].mass;
  id('clear').disabled=!!move;id('cancel').hidden=!move;
  syncView();
 }
 function paintSide(a){
  if(svg.getAttribute('hidden')===null){E.render(svg,a);return;}
  if(offPage||document.hidden)return;
  // The diagram fills the board, but has no client size while hidden.
  // Publish matching geometry and accessible text before exposing it.
  const width=v.clientWidth,height=v.clientHeight;
  if(!(width>0&&height>0))return;
  E.render(svg,{...a,boardSize:{width,height}});
  svg.removeAttribute('hidden');
 }
 const samples=globalThis.SaltSamples?.controls(lab,()=>{release();syncView();queue();});
 function syncView(){
  const three=!!stage&&view==='orbit',a=Orbit.angles(camera);
  id('orbit').disabled=id('view-reset').disabled=!stage;
  id('orbit').setAttribute('aria-pressed',String(three));
  id('side').setAttribute('aria-pressed',String(!three));
  canvas.hidden=!three;if(three)svg.toggleAttribute('hidden',true);
  set('angle',three?Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°':parkedStage&&view==='orbit'?'暂用正侧':stage?'固定正侧':'2D 正侧');
  samples?.update(three&&show&&!dirty&&!move,state.a,state.b,state.concentrationRelation);
  const hint=id('hint'),hasPicking=three&&!samples?.data&&!!stage.vesselAt;
  hint.hidden=!three||!!samples?.data||dirty||!!move||(gestureLearned&&!armedVessel);
  set('hint',hasPicking?(armedVessel?vesselName[armedVessel]+' → 点接收杯 · '+(raw('amount')||'—')+' g':'先点来源，再点接收杯'):'拖动画面环视');
  id('angle').dataset.notice=String(!stage&&view==='orbit');
  const label=samples?.data?'A、B 杯离子示意。拖动或用方向键环视。':three?'盐水自由实验。拖画面或按方向键环视。'+(hasPicking?'点来源、点接收杯；也可用旁边的操作表单。':''):'盐水实验正侧，按同一质量刻度观察两杯。';
  if(v.getAttribute('aria-label')!==label)v.setAttribute('aria-label',label);
  if(!three)paintSide({state,showLedger:show,motion:move});
 }
 function append(actionLabel,portions){
  history.push({label:actionLabel,state,portions});if(history.length>12)history.shift();
 }
 function finish(){
  if(!move)return;
  const m=move;move=null;state=m.after;
  const handBack=document.activeElement===id('cancel');
  if(m.kind==='prepare'){dirty=false;acceptedRecipe=m.recipe;acceptedInputs=m.inputs;}
  append(m.label,m.portions);message(m.resultLabel,'quiet',m.portions?splitTitle(m.portions):'');sync();
  if(handBack)focusAfter(m.kind);
 }
 function fail(result,isPrep=false){
  const k=result?.field==='portionA'?'portion':result?.field;
  if(field.includes(k))cue(k,true);
  if(isPrep)dirty=true;
  message((result?.message||'这次操作不符合当前配方或杯量。')+' 没有改动上次有效实验。',true);sync();queue();
 }
 function begin(a){
  if(move)return;clearPick();
  move={...a,before:state,lastFrame:null,presentedMs:0,progress:0};
  if(reduced?.matches){
   finish();
   // With no animation to present, publish the final vessel and its
   // readings in this same action instead of showing an empty reading
   // beside the preceding, still-filled instrument until the next RAF.
   if(!offPage&&!document.hidden){
    if(frame)cancelAnimationFrame(frame);
    render();
   }else queue();
   return;
  }
  const focusAtStart=document.activeElement;
  const fromControl=['apply','prepare','all',...field].some(k=>id(k)===focusAtStart);
  message(a.runningLabel+'；完成后更新读数。');sync();
  if(fromControl)id('cancel').focus?.({preventScroll:true});
  queue();
 }
 function render(t){
  frame=0;
  if(offPage||document.hidden)return;
  const elapsed=move?.presentedMs;
  if(move&&Number.isFinite(t)){
   if(move.lastFrame===null)move.lastFrame=t;
   else if(t>move.lastFrame){
    // A late visible callback can advance, but cannot erase the in-flight
    // observation and commit the entire action after an unpainted interval.
    move.presentedMs=Math.min(move.ms,move.presentedMs+Math.min(t-move.lastFrame,MAX_PRESENTED_FRAME_MS));
    move.lastFrame=t;
   }
   move.progress=move.presentedMs/move.ms;
  }
  const a={state,view:stage?view:'side',camera,samples:samples?.data,showLedger:show,showResults:show,motion:move,armedVessel,armedWater};
  if(stage&&view==='orbit'){
   try{
    const active=stage,drawn=active.render(a);
    const current=stage===active&&view==='orbit'&&a.camera===camera&&a.state===state&&
      a.motion===move&&a.showResults===show&&!offPage&&!document.hidden;
    if(!samples.present(a.samples,drawn&&current)){
     // Do not charge a skipped frame to the running transfer or commit
     // an unobserved change in mass. The teacher can still cancel.
     if(move&&move===a.motion){
      move.lastFrame=null;move.presentedMs=elapsed;move.progress=elapsed/move.ms;queue();
     }
     return;
    }
   }catch(_){try{stage?.destroy();}catch(__){}stage=null;release();sync();}
  }else paintSide(a);
  if(move?.progress>=1){finish();return render();}
  if(move)queue();
 }
 function queue(){if(!frame&&!offPage&&!document.hidden)frame=requestAnimationFrame(render);}
 function parkFrame(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;samples?.withdraw();
  // Hidden time must never complete a transaction the teacher has not seen.
  if(move)move.lastFrame=null;
 }
 function prepare(e){
  e.preventDefault();if(move)return;clearPick();
  const p=readDraft();
  for(const k of field)cue(k,false);
  const r=Core.prepare(p);if(!r.ok){fail(r,true);return;}
  const inputs=recipeInputs(),portions=exactSplit(inputs.portion);
  if(!portions){fail({field:'portionA',message:'这组分杯比例不能可靠显示。'},true);return;}
  const split=portions.map(portionText).join(':');
  begin({kind:'prepare',before:state,after:r.state,amount:r.state.stock.mass,recipe:recipeKey(p),inputs,portions,
   label:'重新配制 · '+split+' 分杯',runningLabel:'正在配制并分杯',resultLabel:'已按 '+split+' 分到 A、B 两杯。',ms:3750});
 }
 function operate(e,all=false){
  e.preventDefault();if(move||dirty)return;clearPick();
  const kind=id('kind').value,from=id('from').value,typed=all?'all':raw('amount'),to=kind==='transfer'?other(from):undefined;
  if(all&&kind==='addWater')return;
  cue('amount',false);
  const r=Core.act(state,{kind,from,to,amount:typed});
  if(!r.ok){fail(r);return;}
  const amount=r.moved?.mass??typed;
  const what=kind==='addWater'?'向'+name(from)+'加 '+g(amount)+' 清水':kind==='discard'?'从'+name(from)+'倒出 '+g(amount)+(r.moved.salt>0?' 盐水':' 水'):name(from)+'向'+name(to)+'倒入 '+g(amount);
  begin({kind,from,to,amount,after:r.state,moved:r.moved,label:what,runningLabel:what,resultLabel:'已完成：'+what+'。',ms:1750});return true;
 }
 function focusAfter(kind){
  const opts=id('prepare-options'),target=kind==='prepare'?(opts&&!opts.open?(opts.querySelector?.('summary')||id('prepare')):id('prepare')):id('apply');
  target?.focus?.({preventScroll:true});
 }
 function cancel(restoreFocus=true){
  if(!move)return;
  const previous=move;move=null;
  message('已取消，杯内质量和记录都没有改变。');sync();
  // Retire the cancelled jet and return the cups to their actual scales
  // before another action can see this transaction as settled.
  if(!offPage&&!document.hidden){
   if(frame)cancelAnimationFrame(frame);
   render();
  }else queue();
  if(restoreFocus!==false)focusAfter(previous.kind);
 }
 function clearPick(){
  pickRev++;physicalPress=null;
  if(armedVessel){armedVessel=null;armedWater=null;message('');syncView();queue();}
 }
 function measureSupply(){
  armedWater=null;if(armedVessel!=='supply')return;
  // Measuring an external dose is a preview, never an addition to the
  // students' A/B mass ledger. The original core accepts the exact input.
  for(const from of ['a','b']){
   const trial=Core.act(state,{kind:'addWater',from,amount:raw('amount')});
   if(trial.ok){armedWater=trial.moved;break;}
  }
 }
 function surface(e){
  if(!stage?.vesselAt||samples?.data||canvas.style.visibility==='hidden'||dirty||move||view!=='orbit'||document.hidden||offPage)return undefined;
  return stage.vesselAt(e.clientX,e.clientY,camera,state,armedVessel,armedWater);
 }
 function choose(k,e){
  if(!k||k===armedVessel){clearPick();return;}
  if(!armedVessel||(k==='supply'&&armedVessel!=='supply')){
   if(k==='waste'){message('废液杯只接收。请先点来源杯。',true);return;}
   if(k!=='supply'&&!state[k].mass){message(vesselName[k]+'是空杯，请点有液体的来源。',true);return;}
   armedVessel=k;measureSupply();pickRev++;message('已选'+vesselName[k]+'，请点接收杯。');syncView();queue();return;
  }
  const src=armedVessel,sourceCup=src==='a'||src==='b',targetCup=k==='a'||k==='b';
  const kind=src==='supply'&&targetCup?'addWater':sourceCup&&targetCup?'transfer':sourceCup&&k==='waste'?'discard':null;
  if(!kind){message('清水只能加到 A 杯或 B 杯。',true);return;}
  id('kind').value=kind;id('from').value=kind==='addWater'?k:src;direction();
  // As with submitting the form, the one chemistry authority checks the
  // user's exact mass, capacity, provenance, in-flight packet and receipts.
  if(operate(e)){gestureLearned=true;syncView();}
 }
 function mode(k){view=k;release();syncView();queue();}
 function turn(x,y){camera=Orbit.turn(camera,x,y);syncView();queue();}
 const unmodifiedTap=e=>!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.isPrimary!==false;
 const primaryButtons=(e,ending=false)=>e.buttons===undefined||e.buttons===(ending?0:1);
 function tapSamplesFit(e,p){
  const fits=n=>Number.isFinite(n.clientX)&&Number.isFinite(n.clientY)&&
    Math.hypot(n.clientX-p.x,n.clientY-p.y)<p.slop;
  // Every delivered sample is part of the same gesture even if the last
  // coordinate returns to the cup. A temporary auxiliary button also
  // retires the existing physical tap, not the already selected source.
  return fits(e)&&(e.getCoalescedEvents?.()??[]).every(n=>
    fits(n)&&unmodifiedTap(n)&&primaryButtons(n)&&
    (n.pointerType===undefined||n.pointerType===p.kind));
 }
 function start(e){
  if(!stage||view!=='orbit'||e.button!==0||pointers.size>=2)return;
  if(pointers.size)physicalPress=null;
  else if(unmodifiedTap(e)&&primaryButtons(e)&&Number.isFinite(e.pointerId)&&
          Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
   const k=surface(e);
   if(k!==undefined&&(k||armedVessel))physicalPress={id:e.pointerId,k,kind:e.pointerType,x:e.clientX,y:e.clientY,
     slop:e.pointerType==='touch'?6:3,rev:pickRev,rig:camera,state,rect:canvas.getBoundingClientRect()};
  }
  pointers.set(e.pointerId,[e.clientX,e.clientY]);v.classList.add('active');
  try{v.focus({preventScroll:true});v.setPointerCapture(e.pointerId);}catch(_){}
  if(physicalPress?.id===e.pointerId&&v.hasPointerCapture?.(e.pointerId)!==true)physicalPress=null;
  e.preventDefault();
 }
 function pointerMove(e){
  if(!pointers.has(e.pointerId))return;
  const pending=physicalPress;
  if(pending&&pending.id===e.pointerId){
   if(unmodifiedTap(e)&&e.pointerType===pending.kind&&primaryButtons(e)&&
      v.hasPointerCapture?.(e.pointerId)===true&&tapSamplesFit(e,pending)){e.preventDefault();return;}
   physicalPress=null;
  }
  const old=pointers.get(e.pointerId),n=[e.clientX,e.clientY],p=[...pointers].find(([k])=>k!==e.pointerId)?.[1];
  if(p){const d=z=>Math.hypot(z[0]-p[0],z[1]-p[1]);if(d(old)>2){camera=Zoom.magnify(camera,d(n)/d(old));queue();}}
  else turn((n[0]-old[0])*.5,(old[1]-n[1])*.35);
  pointers.set(e.pointerId,n);e.preventDefault();
 }
 function release(e){
  if(!e)clearPick();
  const pending=physicalPress;let picked;
  if(e&&pending&&pending.id===e.pointerId){
   physicalPress=null;const r=canvas.getBoundingClientRect();
   if(e.type==='pointerup'&&v.hasPointerCapture?.(e.pointerId)===true&&pointers.size===1&&pointers.has(e.pointerId)&&
     unmodifiedTap(e)&&e.button===0&&primaryButtons(e,true)&&e.pointerType===pending.kind&&
     pending.rev===pickRev&&pending.rig===camera&&pending.state===state&&
     ['left','top','width','height'].every(c=>Math.abs(pending.rect[c]-r[c])<.51)&&tapSamplesFit(e,pending)&&
     surface(e)===pending.k)picked=pending.k;
  }
  const keys=e&&e.pointerId!=null?[e.pointerId]:[...pointers.keys()];
  for(const k of keys){
   pointers.delete(k);
   if(e?.type!=='lostpointercapture')try{if(v.hasPointerCapture?.(k))v.releasePointerCapture(k);}catch(_){}
  }
  if(!pointers.size)v.classList.remove('active');
  if(picked!==undefined)choose(picked,e);
 }
 id('prepare-form').addEventListener('submit',prepare);
 id('operation-form').addEventListener('submit',operate);
 id('all').addEventListener('click',e=>operate(e,true));
 id('defaults').addEventListener('click',()=>{applyInputs(Core.defaults);for(const k of ['salt','water','portion'])cue(k,false);edited();});
 id('undo')?.addEventListener('click',restoreRecipe);
 for(const k of ['salt','water','portion'])id(k).addEventListener('input',()=>{cue(k,false);edited();});
 for(const k of ['kind','from'])id(k).addEventListener('change',()=>{clearPick();cue('amount',false);sync();});
 id('amount').addEventListener('input',()=>{
  pickRev++;physicalPress=null;measureSupply();cue('amount',false);
  if(armedVessel){syncView();queue();}
 });
 id('cancel').addEventListener('click',cancel);
 id('reveal').addEventListener('change',e=>{
  if(!e.target.checked)samples?.withdraw();
  show=e.target.checked;sync();queue();
 });
 id('clear').addEventListener('click',()=>{clearPick();history=[];log();id(dirty?'prepare':'apply').focus();message('对照记录已清空，杯内盐水不变。');});
 id('orbit').addEventListener('click',()=>mode('orbit'));id('side').addEventListener('click',()=>mode('side'));
 id('view-reset').addEventListener('click',()=>{camera={...START};mode('orbit');});
 id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){message('当前浏览器不允许页面全屏。',true);}});
 id('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
 document.addEventListener('fullscreenchange',()=>{clearPick();id('exit').hidden=!document.fullscreenElement;queue();});
 v.addEventListener('pointerdown',start);v.addEventListener('pointermove',pointerMove);
 for(const k of ['pointerup','pointercancel','lostpointercapture'])v.addEventListener(k,release);
 for(const k of ['pointerup','pointercancel'])window.addEventListener(k,e=>{
  if(pointers.has(e.pointerId)){physicalPress=null;release(e);}
 });
 window.addEventListener('blur',()=>release());
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){release();parkFrame();}
  else queue();
 });
 window.addEventListener('pagehide',()=>{
  offPage=true;release();parkFrame();cancel(false);
 });
 window.addEventListener('pageshow',()=>{offPage=false;queue();});
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();epoch++;
  if(stage)parkedStage=stage;
  stage=null;release();
  const focused=document.activeElement===id('orbit')||document.activeElement===id('view-reset');
  syncView();queue();
  if(focused)v.focus?.({preventScroll:true});
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  const ticket=epoch;
  requestAnimationFrame(()=>{
   if(ticket!==epoch||!parkedStage)return;
   stage=parkedStage;parkedStage=null;release();syncView();queue();
  });
 });
 v.addEventListener('keydown',e=>{if(e.key==='Escape'&&(armedVessel||physicalPress)){clearPick();e.preventDefault();return;}if(!stage||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];if(d){turn(...d);e.preventDefault();}});
 v.addEventListener('wheel',e=>{if(!stage||view!=='orbit'||document.activeElement!==v||e.ctrlKey)return;camera=Zoom.magnify(camera,Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.0017));e.preventDefault();queue();},{passive:false});
 new ResizeObserver(queue).observe(v);applyInputs(Core.defaults);sync();queue();
})();
