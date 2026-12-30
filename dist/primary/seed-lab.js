(() => {
'use strict';
const $=id=>document.getElementById('seed-'+id),C=globalThis.SeedLabCore,O=globalThis.BuoyancyOrbit,E=globalThis.SeedLabEvidence;
const view=$('view'),canvas=$('canvas'),fieldRoot=$('fields'),opts=['a','b'],params=['batch','count','water','air','temp','light'];
const meanings={batch:'种子批次',count:'起始颗数',water:'供水状态',air:'通气',temp:'温度',light:'光照'};
const boxes={batch:{title:'种子批次',values:{A:'同种 · 批次甲',B:'同种 · 批次乙',C:'同种 · 批次丙'}},count:{title:'起始颗数',min:1,max:30,step:1},water:{title:'供水状态',values:{dry:'干',moist:'湿'}},air:{title:'通气设定',values:{open:'通气',limited:'通气受限','':'未记录'}},temp:{title:'温度（°C）',min:5,max:40,step:.5},light:{title:'光照',values:{shade:'遮光',diffuse:'散射光'}}};
const home=()=>({azimuth:331,elevation:25,zoom:1}),copy=x=>JSON.parse(JSON.stringify(x));
let active={a:copy(C.defaults.a),b:copy(C.defaults.b),recA:[],recB:[],source:'manual',label:null,day:0},previous=null;
let camera=home(),orbit=true,stage=null,retainedStage=null,lossEpoch=0,restoredEpoch=-1,paint=0,ourFull=false,dirty=false,rows=[],assessment;
const pointers=new Map(), trayTapSlop=4;
let trayPress=null,pageAway=false;
const visibleForInput=()=>!pageAway&&!document.hidden&&document.visibilityState!=='hidden'&&document.visibilityState!=='prerender';
// Pending numeric input belongs to one particular round, day and tray.
// It is not an observation and never travels with the stored rounds.
const blankCountDrafts=()=>({a:new Map(),b:new Map()});
let countDrafts=blankCountDrafts(),pastCountDrafts=blankCountDrafts();
let parkedManualPair=null;
const localKey='science-theater/seed-lab/manual-round/v1';
function manualRound(entry){
 if(!entry||entry.source!=='manual'||!Number.isInteger(entry.day)||entry.day<0||entry.day>10)return null;
 const v=C.assess(entry.a,entry.b);if(!v.ok)return null;
 const a=C.validateRecords(entry.recA,v.a.count),b=C.validateRecords(entry.recB,v.b.count);
 if(!a.ok||!b.ok)return null;
 return {a:v.a,b:v.b,recA:a.records,recB:b.records,day:entry.day,source:'manual',label:null};
}
let storageBase;
function readStorage(){
 try{return {raw:localStorage.getItem(localKey)};}catch{return null;}
}
function remembered(reading=readStorage()){
 try{
   if(!reading)return null;
   const {raw}=reading,entry=JSON.parse(raw??'null'),current=manualRound(entry);
   // The active round remains in the original top-level v1 format. Only one
   // previous manual round is recognized; examples never reach localStorage.
   return current?{current,previous:manualRound(entry.previous),raw}:null;
 }catch{return null;}
}
function keepManual(round=active,older=previous){
 if(round.source!=='manual')return 'not-manual';
 try{
   const prior=manualRound(older),next=JSON.stringify(prior?{...round,previous:prior}:round);
   const reading=readStorage();
   if(!reading)return 'unavailable';
   // Never replace a newer round (or resurrect one removed elsewhere).
   // Preserve an unreadable-storage lesson as a live, unsaved session.
   if(reading.raw!==(storageBase??null))return 'changed';
   localStorage.setItem(localKey,next);storageBase=next;return 'saved';
 }catch{return 'unavailable';}
}
const changedElsewhere='此浏览器的记录已在其他页面更新。本页未写入，请刷新后再操作。';
const write=(id,t)=>{const a=$(id);if(a.textContent!==t)a.textContent=t;};
const labelNum=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(n);
const recKey=k=>k==='a'?'recA':'recB';
const nth=()=>rows.find(x=>x.day===active.day)??{day:active.day,a:null,b:null,delta:null};
const set=(id,k,v)=>$(id).setAttribute(k,String(v));
const pending=()=>{const v=C.assess(draft('a'),draft('b'));return !v.ok||opts.some(k=>params.some(p=>v[k][p]!==active[k][p]));};
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
// The comparison recipe lives only in the existing next-round disclosure.
// Copy an authored A recipe into B's draft, never into any observation.
const copyConditions=node('button','复制 A 盒条件');
copyConditions.id='seed-copy-a';copyConditions.type='button';
copyConditions.setAttribute('aria-label','复制 A 盒条件到 B 盒，仅草稿');
copyConditions.title='将 A 盒当前合法条件复制到 B 盒草稿；不会应用或复制观察记录。';
for(const k of opts){
 const f=node('fieldset'),title=node('legend',k.toUpperCase()+' 盒');f.append(title);
 for(const p of params){
   const def=boxes[p],l=node('label',def.title),c=node(def.values?'select':'input');c.id='seed-'+k+'-param-'+p;
   if(def.values){for(const [v,name] of Object.entries(def.values)){const op=node('option',name);op.value=v;c.append(op);}}
   else{c.type='number';c.min=def.min;c.max=def.max;c.step=def.step;c.inputMode=p==='count'?'numeric':'decimal';}
   l.append(c);f.append(l);
 }
 if(k==='b')f.append(copyConditions);
 fieldRoot.append(f);
}
function draft(k){
 return Object.fromEntries(params.map(p=>{const s=$(k+'-param-'+p).value;return [p,s.trim()===''?null:s];}));
}
function setFields(){for(const k of opts)for(const p of params)$(k+'-param-'+p).value=String(active[k][p]??'');dirty=false;}
function copyableRecipe(){
 const a=draft('a'),source=C.assess(a,a);
 if(!source.ok)return null;
 const pair=C.assess(a,draft('b'));
 return !pair.ok||params.some(p=>pair.a[p]!==pair.b[p])?source.a:null;
}
copyConditions.addEventListener('click',()=>{
 if(!visibleForInput()||$('next-round').open!==true||copyConditions.disabled)return;
 const a=copyableRecipe();if(!a)return;
 for(const p of params)$('b-param-'+p).value=String(a[p]??'');
 dirty=pending();
 if(document.activeElement===copyConditions)$('b-param-water').focus({preventScroll:true});
 refresh();
});
function serial(){
 rows=C.rows(active.a,active.b,active.recA,active.recB);assessment=C.assess(active.a,active.b);
}
function designNote(){
 if(dirty){write('design','条件尚未应用。应用后另开一轮，这一轮的记录不挪到新条件。');return;}
 const keys=assessment?.differing??[];
 if(assessment?.isControlled){
   const key=assessment.onlyVariable;
   // Water and air already have a corresponding mark on each real tray.
   // Show the otherwise hidden A/B values in the existing summary only.
   const label=k=>key==='temp'?labelNum(active[k].temp)+' °C':boxes.light.values[active[k].light];
   const contrast=key==='temp'||key==='light'?'：A 盒 '+label('a')+'，B 盒 '+label('b')+'。':'。';
   write('design','两组设置只改「'+meanings[key]+'」'+contrast+(key==='air'?'通气不等于实测氧量；盒盖也可能改变湿度。':'这是设计，不是实验结果。'));return;
 }
 if(assessment?.reason==='air-unrecorded'){write('design','至少一盒未记录通气，同日数字仍可比较，不能断定只改了一个条件。');return;}
 if(!keys.length){write('design','当前条件都相同。没有用于检验差异的变量。');return;}
 if(!assessment?.matched){write('design','种子批次或起始数量不一致。结果可以列出，但不能说只改了一个条件。');return;}
 write('design','这两组同时改变：'+keys.map(x=>meanings[x]).join('、')+'。不能只把差异归给其中一个。');
}
const rowValue=r=>r===null?'未记录':r.germinated+' / '+r.total+' · '+labelNum(r.rate)+'%';
const entryValue=r=>r===null?'':String(r.germinated);
const hasCountDraft=()=>active.source==='manual'&&opts.some(k=>countDrafts[k].has(active.day));
function stashCount(k,row=nth()){
 if(active.source!=='manual')return;
 const x=$(k+'-count'),value=x.value,saved=entryValue(row[k]);
 if(value===saved)countDrafts[k].delete(active.day);
 else countDrafts[k].set(active.day,value);
}
function stashCounts(){
 const row=nth();for(const k of opts)stashCount(k,row);
 return hasCountDraft();
}
// Only replace fields explicitly selected by the new view or save/delete action.
function resetCounts(keys){
 const r=nth();
 for(const k of keys){
   const x=$(k+'-count'),pending=active.source==='manual'?countDrafts[k].get(active.day):undefined;
   x.value=pending??entryValue(r[k]);x.max=active[k].count;
 }
}
function drawFlat(r){
 const host=$('flat'),wrap=node('div');wrap.className='flat-grid';
 for(const k of opts){
   const tile=node('div');tile.className='flat-tile';
   tile.append(node('strong',k.toUpperCase()+' 盒 · '+boxes.water.values[active[k].water]+' · '+(active[k].air===null?'通气未记':boxes.air.values[active[k].air])+' · '+(boxes.light.values[active[k].light]??'光照未记')));
   if(!r[k]){const u=node('p','未记录');u.className='unknown';tile.append(u);}
   else{
     tile.append(node('p',rowValue(r[k])));
     const cells=node('div');cells.className='beans';cells.setAttribute('aria-hidden','true');
     for(let i=0;i<r[k].total;i++){const bean=node('span',i<r[k].germinated?'⌁':'');if(i<r[k].germinated)bean.className='sprout';cells.append(bean);}
     tile.append(cells);
   }
   wrap.append(tile);
 }
 host.replaceChildren(wrap);
}
function releaseViewPointers(){
 const ids=[...pointers.keys()];pointers.clear();trayPress=null;
 for(const id of ids)try{if(view.hasPointerCapture?.(id))view.releasePointerCapture(id);}catch{}
}
function looseContext(){try{stage?.destroy();}catch{}stage=null;releaseViewPointers();}
let retry=0,misses=0;
const resume3D=node('button','重试 3D');
resume3D.id='seed-retry-3d';resume3D.type='button';resume3D.hidden=true;
$('full').before(resume3D);
const canRetry=()=>visibleForInput()&&!!stage&&!stage.hasLostContext?.();
function cancelRetry(){if(retry){clearTimeout(retry);retry=0;}}
function display(shown){
 canvas.hidden=!shown;$('flat').hidden=shown;view.tabIndex=shown&&orbit?0:-1;view.dataset.orbit=String(shown&&orbit);
 set('view','aria-label',shown&&orbit?'拖动或用方向键环视，按加减键缩放':shown?'正视种子盒':'平面降级，无 3D 环视');
 for(const id of ['orbit','front','reset-view'])$(id).disabled=!shown;
 if(shown&&document.activeElement===resume3D)(orbit?view:$('front')).focus({preventScroll:true});
 resume3D.hidden=shown||!canRetry()||!!retry;
 set('orbit','aria-pressed',shown&&orbit);set('front','aria-pressed',shown&&!orbit);
 const a=O?.angles(camera)??camera;
 write('angle',!shown?(stage||retainedStage?'平面布局 · 三维待恢复':'平面布局 · 不支持 3D'):orbit?'横向 '+Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°':'正视两组');
}
function parkDraw(){
 cancelRetry();if(paint){cancelAnimationFrame(paint);paint=0;}
 stage?.retirePresentation?.();retainedStage?.retirePresentation?.();releaseViewPointers();
 drawFlat(nth());display(false);
}
function draw(){
 paint=0;cancelRetry();
 if(!visibleForInput()){parkDraw();return;}
 // A genuine restore still reuses the original renderer, never a substitute.
 if(retainedStage&&restoredEpoch===lossEpoch){stage=retainedStage;retainedStage=null;restoredEpoch=-1;}
 const r=nth();let shown=false;
 if(stage){
   canvas.hidden=false;$('flat').hidden=true;
   try{shown=stage.render({a:active.a,b:active.b,row:r,source:active.source,camera:orbit?camera:{azimuth:0,elevation:11,zoom:1},view:orbit?'orbit':'front'})===true;}
   catch{looseContext();}
 }
 if(shown&&visibleForInput())misses=0;
 else{
   shown=false;stage?.retirePresentation?.();releaseViewPointers();drawFlat(r);
   if(canRetry()&&misses<4)retry=setTimeout(queue,90*++misses);
 }
 display(shown);
}
function queue(){if(visibleForInput()&&!paint)paint=requestAnimationFrame(draw);}
resume3D.addEventListener('click',()=>{if(canRetry()&&canvas.hidden&&!retry&&!resume3D.hidden)queue();});
// Compare only actual entries from two matching manual recipes.
function previousContrast(row){
 if(dirty||active.source!=='manual'||previous?.source!=='manual'||
    !assessment?.isControlled||row.delta===null)return null;
 const prior=C.assess(previous.a,previous.b);
 if(!prior.isControlled||prior.onlyVariable!==assessment.onlyVariable||
    opts.some(k=>params.some(p=>prior[k][p]!==assessment[k][p])))return null;
 return C.rows(prior.a,prior.b,previous.recA,previous.recB)[row.day]?.delta??null;
}
// The observation book owns its own responsive width, independently of
// the real tray renderer. Reflow only its existing evidence, never the
// record inputs or the persisted observation round.
const evidenceHost=$('evidence');
let evidenceWidth=0,evidenceFrame=0;
function paintEvidence(){
 if(!E?.render)return;
 evidenceWidth=evidenceHost.clientWidth;
 E.render(evidenceHost,{rows,assessment,day:active.day,source:active.source,previousDelta:previousContrast(nth())});
}
function needsEvidenceLayout(){
 const width=evidenceHost.clientWidth;
 return !!E?.render&&visibleForInput()&&Number.isFinite(width)&&width>0&&width!==evidenceWidth;
}
function cancelEvidenceLayout(){if(evidenceFrame){cancelAnimationFrame(evidenceFrame);evidenceFrame=0;}}
function queueEvidenceLayout(){
 if(evidenceFrame||!needsEvidenceLayout())return;
 evidenceFrame=requestAnimationFrame(()=>{evidenceFrame=0;if(needsEvidenceLayout())paintEvidence();});
}
function refresh(resetBoxes){
 const r=nth();$('day').value=String(active.day);write('day-read','第 '+active.day+' 天');set('day','aria-valuetext','第 '+active.day+' 天');
 write('source',active.source==='sample'?'虚构示例 · 非真实观察':'课堂自记');$('source').dataset.sample=String(active.source==='sample');$('manual').hidden=active.source!=='sample';
 const returnToRecords=active.source==='sample'&&!!parkedManualPair;
 $('restore').disabled=!dirty&&!previous&&!returnToRecords;
 write('restore',dirty?'撤销条件改动':returnToRecords?'返回课堂记录':'返回上一轮');
 $('apply').disabled=!dirty;$('empty-round').hidden=active.source==='sample';$('empty-round').disabled=dirty;
 copyConditions.disabled=!copyableRecipe();
 for(const k of opts){
   write(k+'-reading',rowValue(r[k]));
   $(k+'-count').disabled=dirty||active.source==='sample';$(k+'-save').disabled=dirty||active.source==='sample';$(k+'-drop').disabled=dirty||active.source==='sample'||r[k]===null;
 }
 if(resetBoxes)resetCounts(resetBoxes);
 designNote();
 paintEvidence();
 queue();
}
const hasObservations=r=>r?.source==='manual'&&(r.recA.length>0||r.recB.length>0);
function confirmSampleReplacement(){
 const saved=remembered(),savedNotes=!!saved&&[saved.current,saved.previous].some(hasObservations);
 const liveNotes=[previous,parkedManualPair?.current,parkedManualPair?.previous].some(hasObservations);
 if(!savedNotes&&!liveNotes)return true;
 let agreed=false;
 try{agreed=window.confirm(savedNotes?'这会清除本浏览器已保存的手填记录（最多两轮），并开始空白轮。继续？':
   '这会清除本页的手填记录（最多两轮），并开始空白轮。继续？')===true;}catch{}
 if(!agreed){write('record-mode','未替换，原实录仍保留。');return false;}
 if(saved&&remembered()?.raw!==saved.raw){write('record-mode','本机实录刚有更新，未替换。');return false;}
 return true;
}
function consentToReplaceOtherManualRound(){
 const latest=readStorage();
 if(latest&&latest.raw!==(storageBase??null)){write('record-mode',changedElsewhere);return false;}
 let agreed=false;
 try{agreed=window.confirm('只保留两轮。继续会删除另一轮已记的观察，保留当前这一轮。继续？')===true;}catch{}
 if(!agreed)write('record-mode','没有新开，两轮记录都保留。');
 return agreed; // keepManual rechecks localStorage after the dialog.
}
function newRound(next,msg){
 const preview=active.source==='manual'&&next.source==='sample',manualToManual=active.source==='manual'&&next.source==='manual';
 if(active.source==='sample'&&next.source==='manual'&&!confirmSampleReplacement())return false;
 const otherHasNotes=manualToManual&&hasObservations(previous);
 const keepOther=otherHasNotes&&!hasObservations(active);
 if(otherHasNotes&&!keepOther&&!consentToReplaceOtherManualRound())return false;
 const older=copy(keepOther?previous:active);
 if(keepManual(next,older)==='changed'){write('record-mode',changedElsewhere);return false;}
 stashCounts();
 if(preview&&previous?.source==='manual'){
   // An example can temporarily occupy the previous slot on screen.
   // Hold both real rounds and their drafts separately, without writing them.
   parkedManualPair={current:copy(active),previous:copy(previous),countDrafts,pastCountDrafts};
 }else if(active.source==='sample'&&next.source==='sample'&&!parkedManualPair&&previous?.source==='manual'){
   // The second example displaces the only remaining in-page link to a
   // single manual round. Park its ledger and drafts before reusing the slot.
   parkedManualPair={current:copy(previous),previous:null,countDrafts:pastCountDrafts,pastCountDrafts:null};
 }else if(next.source==='manual')parkedManualPair=null;
 if(!keepOther)pastCountDrafts=countDrafts;
 countDrafts=blankCountDrafts();
 previous=older;active=next;setFields();serial();
 write('record-mode',keepOther?'已开新一轮，保留已有手记，可返回。':msg);refresh(opts);return true;
}
$('conditions').addEventListener('input',()=>{dirty=pending();refresh();});
$('conditions').addEventListener('change',()=>{dirty=pending();refresh();});
$('conditions').addEventListener('submit',e=>{
 e.preventDefault();
 if(!dirty)return;
 const a=draft('a'),b=draft('b'),v=C.assess(a,b);
 if(!v.ok){const issue=v.issues?.[0];write('design',issue?.message??'请修正实验条件。');if(issue)$((issue.group==='b'?'b':'a')+'-param-'+issue.field)?.focus();return;}
 newRound({a:v.a,b:v.b,recA:[],recB:[],source:'manual',label:null,day:0},'已开新一轮，旧数据没有套到新条件。可返回上一轮。');
});
$('restore').addEventListener('click',()=>{
 if(dirty){
   setFields();
   write('record-mode',hasCountDraft()?'未应用条件已撤销，当天未保存输入仍未计入。':'未应用条件已撤销，本轮记录不变。');
   refresh();return;
 }
 if(active.source==='sample'&&parkedManualPair){
   const latest=readStorage();
   if(latest&&latest.raw!==(storageBase??null)){write('record-mode',changedElsewhere);return;}
   const lastExample=active;
   ({current:active,previous,countDrafts,pastCountDrafts}=parkedManualPair);parkedManualPair=null;
   // Revisit the most recent example only if it cannot displace a real round.
   if(!previous){previous=lastExample;pastCountDrafts=blankCountDrafts();}
   setFields();serial();
   write('record-mode',hasCountDraft()?'课堂记录已找回，当天未保存输入仍未计入。':'已返回课堂记录，虚构示例未写入。');
   refresh(opts);return;
 }
 if(!previous)return;
 const old=active;
 if(keepManual(previous,old)==='changed'){write('record-mode',changedElsewhere);return;}
 stashCounts();[countDrafts,pastCountDrafts]=[pastCountDrafts,countDrafts];
 active=previous;previous=old;
 setFields();serial();
 write('record-mode',hasCountDraft()?'这轮当天的未保存输入已找回，观察记录未变。':'已返回这一轮的条件与记录。');
 refresh(opts);
});
$('day').addEventListener('input',e=>{
 const day=Number(e.target.value);if(!Number.isInteger(day)||day<0||day>10)return;
 const oldDay=active.day,kept=stashCounts();
 active={...active,day};const saved=keepManual();
 const note=saved==='changed'?changedElsewhere:active.source==='sample'?'示例为虚构，不能改为课堂实测。':
  hasCountDraft()?'第 '+day+' 天有未保存输入，观察记录未变。':
  kept&&oldDay!==day?'第 '+oldDay+' 天的输入暂留本页，未计入记录。':'显示这一日已有的记录；空白不是 0。';
 write('record-mode',note);refresh(opts);
});
for(const k of opts){
 $(k+'-count').addEventListener('input',()=>{
   if(dirty||active.source!=='manual')return;
   stashCount(k);
   write('record-mode',hasCountDraft()?'输入还没保存，不计入观察记录。':'输入与已显示的记录一致。');
 });
 $(k+'-save').addEventListener('click',()=>{
   if(dirty||active.source==='sample')return;
   const raw=$(k+'-count').value.trim();
   if(!/^\d+$/.test(raw)){write('record-mode','先填累计颗数。观察到 0 颗就明确填 0，没观察就留空。');return;}
   const v=C.put(active[recKey(k)],{day:active.day,germinated:raw},active[k].count);
   if(!v.ok){write('record-mode',v.message??'累计颗数要在 0 和起始数量之间，且不能低于更早的已记累计。');return;}
   const next={...active,[recKey(k)]:v.records},saved=keepManual(next);
   if(saved==='changed'){write('record-mode',changedElsewhere);return;}
   countDrafts[k].delete(active.day);
   active=next;serial();write('record-mode','已记 '+k.toUpperCase()+' 盒第 '+active.day+' 天。'+(saved==='saved'?'仅保存在此浏览器。':'此浏览器不能保存，刷新前请自行记下。'));refresh([k]);
 });
 $(k+'-count').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();$(k+'-save').click();}});
 $(k+'-drop').addEventListener('click',()=>{
   if(dirty||active.source==='sample'||nth()[k]===null)return;
   const v=C.remove(active[recKey(k)],active.day,active[k].count);
   if(v.ok){
     const next={...active,[recKey(k)]:v.records};
     if(keepManual(next)==='changed'){write('record-mode',changedElsewhere);return;}
     countDrafts[k].delete(active.day);
     active=next;serial();write('record-mode','本日观察已移除，不记成 0。');refresh([k]);$(k+'-count').focus();}
 });
}
$('load').addEventListener('click',()=>{
 const key=$('sample').value,d=C.examples?.[key];if(!d||!Array.isArray(d.recA)||!Array.isArray(d.recB))return;
 const snapshot=copy(d);newRound({...snapshot,source:'sample',day:3},'这是虚构的课堂对照数据，不能当作真实观察。');
});
$('empty-round').addEventListener('click',()=>{
 if(dirty||active.source!=='manual')return;const{a,b}=active;
 if(newRound({a,b,recA:[],recB:[],source:'manual',label:null,day:0},'已在相同条件下开空白一轮，可返回上一轮。'))$('a-count').focus();
});
$('manual').addEventListener('click',()=>{
 if(active.source!=='sample')return;
 const{a,b}=active;if(newRound({a:copy(a),b:copy(b),recA:[],recB:[],source:'manual',label:null,day:0},'已开始空白手填轮，不沿用虚构计数。'))$('a-count').focus();
});
const turn=(dx,dy)=>{camera=O.turn(camera,dx,dy);queue();};
const scale=z=>{camera={...camera,zoom:Math.max(.74,Math.min(2.1,z*camera.zoom))};queue();};
const spread=()=>{const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
function visibleEditor(key){
 if(!opts.includes(key)||dirty||active.source!=='manual'||document.hidden)return null;
 const editor=$(key+'-count');
 if(editor.disabled||editor.hidden)return null;
 const card=editor.closest('.record-box'),label=card?.querySelector('label'),r=card?.getBoundingClientRect(),v=window.visualViewport;
 if(!r?.width||!r.height||!label||typeof document.elementFromPoint!=='function')return null;
 const left=v?.offsetLeft??0,top=v?.offsetTop??0,
   right=left+(v?.width||document.documentElement.clientWidth),bottom=top+(v?.height||document.documentElement.clientHeight);
 // The number and its A/B label must already be on-screen. Especially on
 // the one-column layout, never jump the teacher away from the apparatus.
 if(r.left<left+4||r.top<top+4||r.left+r.width>right-4||r.top+r.height>bottom-4)return null;
 for(const n of [label,editor]){
   const b=n.getBoundingClientRect();
   if(!b.width||!b.height||!n.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))return null;
 }
 return editor;
}
function trayAt(x,y){
 if(paint||canvas.hidden||!visibleForInput())return null;
 const badge=$('angle').getBoundingClientRect();
 if(badge.width&&badge.height&&x>=badge.left&&x<=badge.left+badge.width&&y>=badge.top&&y<=badge.top+badge.height)return null;
 return stage?.pickVisibleTray?.(x,y)??null;
}
// A short, explicit tray touch selects only the existing editor. Every
// historical sample belongs to that same visible, primary contact.
function trayPacket(p,e,ending=false){
 const valid=(s,up)=>s?.pointerId===p.id&&s.pointerType===p.kind&&s.isPrimary===true&&
   [s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)&&s.timeStamp>=p.started&&
   (up?s.button===0&&s.buttons===0:(s.button===-1||s.button===0)&&s.buttons===1);
 if(!valid(e,ending)||e.timeStamp<p.stamp)return null;
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return null;}
 if(!Array.isArray(samples))return null;
 let last=p.started,left=false;
 for(const s of samples){
   const up=ending&&s?.button===0&&s.buttons===0&&s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY;
   if(!valid(s,up)||s.timeStamp<last||s.timeStamp>e.timeStamp)return null;
   last=s.timeStamp;left=left||Math.hypot(s.clientX-p.x,s.clientY-p.y)>p.slop;
 }
 p.stamp=e.timeStamp;
 return {left:left||Math.hypot(e.clientX-p.x,e.clientY-p.y)>p.slop};
}
view.addEventListener('pointerdown',e=>{
 if(!visibleForInput()||!orbit||!stage||canvas.hidden||!stage.frameToken||(!pointers.size&&paint)||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
 const tap=['mouse','pen','touch'].includes(e.pointerType)&&e.isPrimary===true&&e.button===0&&e.buttons===1&&
   [e.pointerId,e.clientX,e.clientY,e.timeStamp].every(Number.isFinite);
 const key=!pointers.size&&tap&&!dirty&&active.source==='manual'?trayAt(e.clientX,e.clientY):null;
 trayPress=visibleEditor(key)?{id:e.pointerId,key,x:e.clientX,y:e.clientY,stage,frame:stage.frameToken,camera,round:active,
   kind:e.pointerType,started:e.timeStamp,stamp:e.timeStamp,slop:e.pointerType==='touch'?8:trayTapSlop}:null;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);}catch{}
 if(!view.hasPointerCapture?.(e.pointerId)){pointers.delete(e.pointerId);trayPress=null;return;}e.preventDefault();
});
view.addEventListener('pointermove',e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 // A held mouse may resume without a terminal event after leaving the page.
 // Its stale motion must not change the pose or be mistaken for a tray tap.
 if(!visibleForInput()||canvas.hidden||!stage||!view.hasPointerCapture?.(e.pointerId)||(e.pointerType==='mouse'&&typeof e.buttons==='number'&&!(e.buttons&1))){releaseViewPointers();return;}
 const d=spread();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){if(d>5)scale(spread()/d);return;}
 if(trayPress?.id===e.pointerId){
   const packet=trayPacket(trayPress,e);
   if(!packet){releaseViewPointers();return;}
   if(!packet.left)return;
   const dx=trayPress.x-e.clientX,dy=trayPress.y-e.clientY;
   trayPress=null;if(dx||dy)turn(dx*.55,dy*.46);return;
 }
 turn((p.x-e.clientX)*.55,(p.y-e.clientY)*.46);
});
function finishTrayPress(e){
 const press=trayPress?.id===e.pointerId?trayPress:null;
 if(press)trayPress=null;
 pointers.delete(e.pointerId);
 return press;
}
view.addEventListener('pointerup',e=>{
 const held=view.hasPointerCapture?.(e.pointerId),p=trayPress?.id===e.pointerId?trayPress:null,
  packet=p?trayPacket(p,e,true):null,press=finishTrayPress(e);
 if(!held||!press||!packet||packet.left||!visibleForInput()||stage!==press.stage||stage.frameToken!==press.frame||camera!==press.camera||active!==press.round||!orbit||
    trayAt(e.clientX,e.clientY)!==press.key)return;
 visibleEditor(press.key)?.focus({preventScroll:true});
});
// An outside second contact or a page scroll retires the tap without
// turning an unrelated target into the seed editor.
window.addEventListener('pointerdown',e=>{
 if(trayPress&&e.pointerId!==trayPress.id&&!view.contains(e.target))trayPress=null;
},true);
window.addEventListener('scroll',()=>{trayPress=null;},true);
for(const event of ['pointercancel','lostpointercapture'])view.addEventListener(event,finishTrayPress);
view.addEventListener('blur',releaseViewPointers);
window.addEventListener('blur',releaseViewPointers);
window.addEventListener('pagehide',()=>{pageAway=true;cancelEvidenceLayout();parkDraw();});
window.addEventListener('pageshow',()=>{pageAway=false;queue();queueEvidenceLayout();});
document.addEventListener('visibilitychange',()=>{if(!visibleForInput()){cancelEvidenceLayout();parkDraw();}else{queue();queueEvidenceLayout();}});
view.addEventListener('wheel',e=>{if(visibleForInput()&&orbit&&stage&&!canvas.hidden&&stage.frameToken&&document.activeElement===view&&!e.ctrlKey&&!e.metaKey&&!pointers.size){e.preventDefault();scale(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));}},{passive:false});
view.addEventListener('keydown',e=>{
 if(!visibleForInput()||!stage||canvas.hidden||!stage.frameToken||!orbit||e.altKey||e.ctrlKey||e.metaKey)return;const n=e.shiftKey?30:15;
 if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);else if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);
 else if(e.key==='+'||e.key==='=')scale(1.12);else if(e.key==='-')scale(1/1.12);else if(e.key==='Home'){camera=home();queue();}else return;e.preventDefault();
});
$('orbit').addEventListener('click',()=>{releaseViewPointers();orbit=true;queue();});$('front').addEventListener('click',()=>{releaseViewPointers();orbit=false;queue();});$('reset-view').addEventListener('click',()=>{releaseViewPointers();camera=home();orbit=true;queue();});
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();lossEpoch++;
 // Preserve the renderer that previously painted this canvas. Three rebuilds
 // its GPU allocations on the genuine restored event, while normal controls
 // and the observation ledger keep working in the flat view.
 if(stage)retainedStage=stage;
 stage=null;parkDraw();
});
canvas.addEventListener('webglcontextrestored',()=>{
 if(!retainedStage)return;
 restoredEpoch=lossEpoch;queue();
});
$('full').addEventListener('click',async()=>{write('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{write('full-note','浏览器不允许全屏，仍可直接投屏或放大页面。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{
 const entered=document.fullscreenElement===$('lab');$('exit-full').hidden=!entered;
 if(entered){ourFull=true;$('exit-full').focus();}else if(ourFull){ourFull=false;$('full').focus();}queue();queueEvidenceLayout();
});
try{stage=O&&globalThis.SeedLabStage?.create(canvas)||null;if(typeof stage?.render!=='function')stage=null;}catch{stage=null;}
if(typeof ResizeObserver==='function'){
 new ResizeObserver(queue).observe(view);
 new ResizeObserver(queueEvidenceLayout).observe(evidenceHost);
}else window.addEventListener('resize',()=>{queue();queueEvidenceLayout();});
const initial=readStorage();storageBase=initial?.raw;
const saved=remembered(initial);if(saved){active=saved.current;previous=saved.previous;write('record-mode','已恢复此浏览器保存的课堂记录。');}
setFields();serial();refresh(opts);
})();
