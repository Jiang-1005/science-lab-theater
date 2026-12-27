/* Same-canvas instrument dock. The hall owns the pointer, camera, accepted state and grading. */
(function(g){
'use strict';
let serial=0;
const VIEWS=Object.freeze(['whole','scale','local-zero','local-mid','local-end']);
const LENS_NAMES=Object.freeze({whole:'全台',scale:'整段刻度','local-zero':'零点刻度','local-mid':'中段刻度','local-end':'量程末端'});
// Public menu identities, never the hidden reference's measured force.
const SPECIMEN_SHORT=Object.freeze({refA:'A',refB:'B',refC:'C',refD:'D',mass200:'200 g',refE:'E',refF:'F'});
const PHASES=Object.freeze(['empty','uncalibrated','offscale','overload','ready']);
const gradeCopy=Object.freeze({correct:'核对正确',retry:'检查输入，再读针'});
function build({parent,session,onAction,onLens,onExitFocus,core=g.ForceMeterCore,options=session?.options??g.ScienceForceMeterSession?.options}={}){
 const dispatch=typeof onAction==='function'?onAction:
  typeof session?.dispatch==='function'?session.dispatch.bind(session):null;
 if(!parent?.ownerDocument||!dispatch||!core?.meters||!Array.isArray(options?.loads))return null;
 const seen=new Set();
 const allowedLoads=[];
 for(const entry of options.loads){
  const {id,label}=entry??{};
  const privateForceLeak=typeof label==='string'&&id!=='mass200'&&/\p{Nd}/u.test(label);
  if(typeof id!=='string'||!Object.hasOwn(SPECIMEN_SHORT,id)||seen.has(id)||typeof label!=='string'||!label||privateForceLeak)return null;
  seen.add(id);allowedLoads.push([id,label]);
 }
 if(seen.size!==Object.keys(SPECIMEN_SHORT).length)return null;
 const d=parent.ownerDocument,id='force-hall-'+(++serial);
 const el=d.createElement('section');
 el.className='force-meter-hall-controls';el.hidden=true;el.tabIndex=-1;
 el.setAttribute('aria-label','弹簧测力计操作');
 const set=(n,k,v)=>{if(n.getAttribute(k)!==String(v))n.setAttribute(k,String(v));};
 const text=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
 const make=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
 const button=(k,txt,label)=>{const n=make('button','',txt);n.type='button';set(n,'data-force-action',k);if(label)set(n,'aria-label',label);return n;};
 function select(k,label,choices){
  const n=make('select');set(n,'data-force-field',k);set(n,'aria-label',label);
  for(const [key,title] of choices){const opt=make('option','',title);opt.value=key;n.append(opt);}
  return n;
 }
 const rangeKeys=['two','five'];
 const rangeText=Object.fromEntries(rangeKeys.map(k=>[k,'0–'+core.meters[k]?.max+' N']));
 if(rangeKeys.some(k=>!Number.isFinite(core.meters[k]?.max)))return null;
 const statuses=make('p','force-meter-hall-status');
 set(statuses,'role','status');set(statuses,'aria-atomic','true');
 const row=make('div','force-meter-hall-tools');
 const primary=button('hook','挂上');
 const wholeButton=button('whole','全台','返回全台视角');
 const scaleButton=button('scale','全刻度','看整段刻度');
 const lensPicker=select('view','读尺视角',[]);
 wholeButton.hidden=scaleButton.hidden=lensPicker.hidden=true;
 const context=button('context','设置');
 const book=button('journal','手记','查看已核对的示数手记');book.hidden=true;
 const review=make('section','force-meter-hall-journal'),reviewList=make('ol');review.id=id+'-journal';review.hidden=true;
 set(review,'aria-label','此前已核对的示数手记');set(book,'aria-controls',review.id);review.append(reviewList);
 row.append(primary,wholeButton,scaleButton,lensPicker,context,book);
 const setup=make('div','force-meter-hall-setup');setup.id=id+'-setup';setup.hidden=true;
 set(setup,'role','group');set(setup,'aria-label','量程、挂件与调零');
 const meter=select('meter','量程',rangeKeys.map(k=>[k,rangeText[k]]));
 const load=select('load','挂件',allowedLoads);
 const up=button('zero-up','零↑','空载指针上移一小格'),down=button('zero-down','零↓','空载指针下移一小格');
 setup.append(meter,load,up,down);
 const form=make('form','force-meter-hall-read');form.id=id+'-read';form.hidden=true;form.noValidate=true;
 set(form,'aria-label','核对从实体刻度读出的示数');
 const raw=make('input');raw.type='text';raw.inputMode='decimal';raw.autocomplete='off';raw.maxLength=12;
 raw.placeholder='示数 N';set(raw,'aria-label','输入示数（牛）');set(raw,'data-force-field','answer');
 const submit=button('check','核对','核对示数');submit.type='submit';form.append(raw,submit);
 el.append(statuses,row,setup,form,review);parent.append(el);
 const emptyJournal=Object.freeze([]);let journal=emptyJournal,shownJournal=null;
 let state=null,panel='closed',grade=null,readToken=0;
 let camera={mode:'whole',available:[],active:false,busy:false},lensMenuKey=null;

 const hasLoad=k=>typeof k==='string'&&Object.hasOwn(SPECIMEN_SHORT,k);
 // Accept only the host's semantic *presented* snapshot. Never pass the
 // private renderer snapshot or derive eligibility from numeric needle data.
 function normalize(s,pending){
  const {visible,meter,selectedLoad:load,attached,mode:outcome,attempted,offScale,calibrated,canAdjust,recordable}=s??{};
  if(visible!==true||!rangeKeys.includes(meter)||!hasLoad(load)||!PHASES.includes(outcome)||
    ![attached,calibrated,recordable,offScale,canAdjust,attempted].every(v=>typeof v==='boolean')||
    attempted!==(outcome==='overload')||offScale!==(outcome==='offscale')||
    (canAdjust&&(attached||attempted))||
    ![null,'pickup','unload','trim'].includes(pending)||(pending==='trim'&&(!canAdjust||attached||attempted))||
    (pending==='pickup'&&attached)||(pending==='unload'&&!attached)||
    (outcome==='empty'&&(attached||!calibrated))||
    (outcome==='uncalibrated'&&calibrated)||(outcome==='overload'&&(attached||pending))||
    (outcome==='ready'&&(!attached||!calibrated))||
    (recordable&&(!attached||!calibrated||outcome!=='ready')))return null;
  return {meter,load,attached,outcome,calibrated,canAdjust,recordable:recordable&&!pending,pending};
 }
 const sig=s=>s&&[s.meter,s.load,s.attached,s.outcome,s.calibrated,s.canAdjust,s.recordable,s.pending].join('|');
 const active=()=>!el.hidden&&!!state;
 // Only the original immutable public entries produced by a correct check.
 // Never look up a specimen's private force or promote this view to a reading.
 function publicJournal(rows){
  if(!Array.isArray(rows)||!Object.isFrozen(rows)||rows.length>8)return emptyJournal;
  const seen=new Set();
  for(const r of rows){
   const [k,l]=typeof r?.key==='string'?r.key.split('|'):[];
   const label=allowedLoads.find(([id])=>id===l)?.[1],m=rangeKeys.includes(k)?core.meters[k]:null;
   if(!m||!label||!Object.isFrozen(r)||r.key!==k+'|'+l||seen.has(r.key)||r.label!==label||
      r.range!==rangeText[k]||r.division!==m.division.toFixed(1)+' N'||typeof r.approx!=='boolean'||
      typeof r.estimate!=='string'||!/^\d\.\d N$/.test(r.estimate)||Number.parseFloat(r.estimate)>m.max||
      r.text!==label+' · '+r.range+' 表 · 每格 '+r.division+' · '+(r.approx?'约 ':'')+r.estimate)return emptyJournal;
   seen.add(r.key);
  }
  return rows;
 }
 const canReview=()=>active()&&!state.pending&&!camera.active&&!camera.busy&&journal.length>0;
 function paintJournal(){
  const opened=panel==='journal';
  book.hidden=!canReview()||(panel!=='closed'&&!opened);book.disabled=book.hidden;
  text(book,opened?'返回':'手记'+journal.length);
  set(book,'aria-label',opened?'收起手记，返回测力计操作':'查看已核对的示数手记，共 '+journal.length+' 条');
  set(book,'aria-expanded',opened);review.hidden=!opened;
  if(opened){
   if(shownJournal!==journal){
    reviewList.replaceChildren(...journal.map(r=>{
     const li=make('li');set(li,'data-force-journal-key',r.key);
     li.append(make('strong','',r.label),make('span','',r.range+' · 每格 '+r.division+' · '+(r.approx?'约 ':'')+r.estimate));return li;
    }));
    shownJournal=journal;
   }
   // A deliberate, read-only review replaces the controls just while open.
   primary.hidden=context.hidden=wholeButton.hidden=scaleButton.hidden=lensPicker.hidden=true;
  }else if(shownJournal){reviewList.replaceChildren();shownJournal=null;}
 }
 const rejected=()=>state?.outcome==='overload';
 const canSetup=()=>!!state&&!state.attached&&!rejected()&&camera.mode==='whole';
 const canRead=()=>!!state&&state.recordable&&!state.pending&&!camera.busy&&
  (!camera.active||camera.available.includes(camera.mode));
 const setupInput=()=>active()&&panel==='setup'&&canSetup()&&!state.pending;
 function focus(n){n?.focus({preventScroll:true});}
 function cleanRead(){raw.value='';grade=null;readToken++;}
 function moveFocus(preferred){
  if(preferred&&!preferred.hidden&&!preferred.disabled){focus(preferred);return;}
  if(typeof onExitFocus==='function'){onExitFocus();return;}
  focus(el);
 }
 function shortStatus(){
  if(!state)return ['暂不能操作','caution'];
  if(state.pending==='pickup')return ['拖到挂钩再松手','neutral'];
  if(state.pending==='unload')return ['挂件移动中，暂不读数','caution'];
  if(state.pending==='trim')return ['空载调零中','neutral'];
  if(rejected())return ['超过量程，未挂上','caution'];
  if(state.outcome==='offscale')return [state.attached?'指针越刻线，先取下':'空载越刻线，先调零','caution'];
  if(state.outcome==='uncalibrated')return [state.attached?'先取下挂件再调零':rangeText[state.meter]+' · 先调零','caution'];
  if(!state.attached)return [rangeText[state.meter]+' · '+SPECIMEN_SHORT[state.load]+' 待挂','neutral'];
  if(!canRead())return [camera.mode!=='whole'&&!camera.available.includes(camera.mode)?'此镜位暂不可读':'等指针停稳','neutral'];
  if(panel==='read'&&grade)return [gradeCopy[grade],grade==='correct'?'ready':'caution'];
  return ['挂件停稳，可读针','ready'];
 }
 const directReturn=()=>camera.active&&camera.mode!=='whole'&&camera.available.includes(camera.mode)&&camera.available.includes('whole')?'whole':'walk';
 function paintLens(pending){
  const {mode,available,active:orbit,busy}=camera,detail=orbit&&mode!=='whole';
  const unlisted=orbit&&!available.includes(mode),reading=detail&&panel==='read';
  // Direct return is not a view choice: whole is the real orbit, walk the
  // underlying standing camera. A withdrawn optic never hides the return.
  wholeButton.hidden=!orbit;
  const goWhole=directReturn()==='whole';
  text(wholeButton,goWhole?'全台':'回原位');
  set(wholeButton,'aria-label',goWhole?'返回全台环看':'回原位');
  // A validated full-scale view is one direct click away if not already
  // there; don't list it a second time among the per-window choices.
  scaleButton.hidden=!available.includes('scale')||(orbit&&mode==='scale')||reading;
  const menu=available.filter(v=>v!=='scale'||scaleButton.hidden);
  const key=[orbit,unlisted,...menu].join('|');
  if(key!==lensMenuKey){
   const opts=[];
   if((unlisted||!orbit)&&menu.length){
    const neutral=make('option','',unlisted?'此镜位暂不可用':'读尺视角');neutral.value='';neutral.disabled=true;opts.push(neutral);
   }
   for(const v of menu){
    const o=make('option','',v==='whole'&&!orbit?'环看全台':LENS_NAMES[v]);o.value=v;opts.push(o);
   }
   lensPicker.replaceChildren(...opts);lensMenuKey=key;
  }
  restoreLensPicker();
  const alternate=!orbit?menu.length>0:menu.some(x=>x!==mode&&x!=='whole');
  lensPicker.hidden=!alternate||reading;
  wholeButton.disabled=scaleButton.disabled=lensPicker.disabled=!state||pending;
  for(const n of [wholeButton,scaleButton,lensPicker]){
   if(busy&&(goWhole||n!==wholeButton))set(n,'aria-disabled','true');else n.removeAttribute('aria-disabled');
  }
 }
 function restoreLensPicker(){
  const selected=camera.active&&camera.available.includes(camera.mode)?camera.mode:'';
  if(lensPicker.value!==selected)lensPicker.value=selected;
 }
 function paint(){
  // Only hidden auxiliary fields move focus. The single main button stays
  // focused when changing from attach to clear or unload after activation.
  const prevFocus=d.activeElement,whole=camera.mode==='whole';
  if(panel==='setup'&&!canSetup())panel='closed';
  if(panel==='read'&&!canRead()){panel='closed';cleanRead();}
  if(panel==='journal'&&!canReview())panel='closed';
  setup.hidden=panel!=='setup';form.hidden=panel!=='read';
  set(el,'data-force-view',camera.mode);set(el,'data-force-inspection',camera.active);set(el,'data-force-detail',camera.active&&!whole);set(el,'data-force-panel',panel);
  const isPending=!!state?.pending,isRejection=rejected();
  primary.hidden=!whole&&!isRejection;
  text(primary,isRejection?(whole?'清除尝试':'清除'):state?.attached?'取下':'挂上');
  set(primary,'aria-label',isRejection?'清除超量程尝试':state?.attached?'取下挂件':'挂上所选挂件');
  primary.disabled=!state||isPending;
  context.hidden=!(canSetup()||canRead());
  text(context,panel==='closed'?(canRead()?'读数':'设置'):'收起');
  context.disabled=!state||isPending;
  set(context,'aria-expanded',panel!=='closed');
  set(context,'aria-controls',canRead()?form.id:setup.id);
  meter.disabled=load.disabled=!state||isPending||!canSetup();
  up.disabled=down.disabled=meter.disabled||!state?.canAdjust;
  if(state){
   if(meter.value!==state.meter)meter.value=state.meter;
   if(load.value!==state.load)load.value=state.load;
  }
  paintLens(isPending);
  raw.disabled=submit.disabled=!canRead()||panel!=='read';
  paintJournal();
  const [s,tone]=shortStatus();set(statuses,'data-tone',tone);text(statuses,s);
  // Avoid an invisible keyboard trap when a real physical change closes a pane.
  if(!el.hidden&&prevFocus&&el.contains(prevFocus)){
   const hidden=(setup.hidden&&setup.contains(prevFocus))||(form.hidden&&form.contains(prevFocus))||(review.hidden&&review.contains(prevFocus))||prevFocus.hidden||prevFocus.disabled;
   if(hidden){
    const preferred=prevFocus===wholeButton||prevFocus===scaleButton||prevFocus===lensPicker
      ?[lensPicker,wholeButton,scaleButton,context,primary,book]:[context,wholeButton,lensPicker,scaleButton,primary,book];
    moveFocus(preferred.find(n=>!n.hidden&&!n.disabled));
   }
  }
 }
 function activatePanel(next,wantFocus){
  const prior=panel;if(next!=='read')cleanRead();panel=next;paint();
  if(wantFocus){
   if(next==='setup')focus(meter);else if(next==='read')focus(raw);else if(next==='journal'||prior==='journal')moveFocus(!book.hidden?book:context);else moveFocus(context);
  }
 }
 function update(next,{pending=null}={}){
  const s=normalize(next,pending),prior=journal;
  journal=s?publicJournal(next.journal):emptyJournal;
  // A newly accepted row must not invalidate a successful read form's token.
  if(sig(s)===sig(state)){if(prior!==journal)paint();return !!state;}
  cleanRead();state=s;paint();return !!state;
 }
 function setLens({mode=camera.mode,available=camera.available,active:orbit=camera.active,busy=false}={}){
  // Explicit physics capabilities only. No resize action can itself request
  // an optic or reflect where the needle might be. The owner acknowledges
  // actual orbit vs standing separately even if both refer to an entire rig.
  const allowed=typeof onLens==='function'&&Array.isArray(available)&&available.includes('whole')
   ?VIEWS.filter(v=>available.includes(v)):[];
  const visibleOrbit=orbit===true;
  const accepted=visibleOrbit&&VIEWS.includes(mode)&&(allowed.includes(mode)||mode===camera.mode)?mode:'whole';
  if(accepted!==camera.mode&&panel==='setup')panel='closed';
  camera={mode:accepted,available:allowed,active:visibleOrbit,busy:busy===true};paint();
 }
 function setVisible(show){
  if(show===true){el.hidden=false;paint();return;}
  if(el.contains(d.activeElement)){
   if(typeof onExitFocus==='function')onExitFocus();else d.activeElement?.blur?.();
  }
  el.hidden=true;state=null;panel='closed';journal=emptyJournal;cleanRead();
  camera={mode:'whole',available:[],active:false,busy:false};paint();
 }
 function requestLens(view){
  if(!active()||state.pending||typeof onLens!=='function')return false;
  if(view==='walk')return camera.active&&onLens('walk')===true;
  if(camera.busy||!camera.available.includes(view)||(camera.active&&camera.mode===view))return false;
  return onLens(view)===true;
 }
 function backLens(){
  if(!active()||!camera.active)return false;
  return requestLens(camera.busy?'walk':directReturn());
 }
 primary.addEventListener('click',()=>{
  if(!active()||primary.hidden||state.pending)return;
  if(rejected())dispatch('clear');
  else if(state.attached)dispatch('detach');
  else dispatch('attach');
 });
 book.addEventListener('click',()=>{
  if(book.hidden||book.disabled||!canReview())return;
  if(panel==='closed')activatePanel('journal',true);else if(panel==='journal')activatePanel('closed',true);
 });
 context.addEventListener('click',()=>{
  if(!active()||context.hidden||state.pending)return;
  if(panel!=='closed')activatePanel('closed',true);
  else if(canRead())activatePanel('read',true);
  else if(canSetup())activatePanel('setup',true);
 });
 wholeButton.addEventListener('click',()=>{
  if(!wholeButton.hidden)requestLens(directReturn());
 });
 scaleButton.addEventListener('click',()=>{if(!scaleButton.hidden)requestLens('scale');});
 lensPicker.addEventListener('change',()=>{
  const wanted=lensPicker.value;
  if(!lensPicker.hidden&&Array.from(lensPicker.options).some(o=>!o.disabled&&o.value===wanted))requestLens(wanted);
  // No visual or accessible self-assertion before the real optic acknowledges.
  restoreLensPicker();
 });
 meter.addEventListener('change',()=>{
  if(setupInput()&&rangeKeys.includes(meter.value)&&meter.value!==state.meter)dispatch('meter',meter.value);
  if(state&&meter.value!==state.meter)meter.value=state.meter;
 });
 load.addEventListener('change',()=>{
  if(setupInput()&&hasLoad(load.value)&&load.value!==state.load)dispatch('selectLoad',load.value);
  if(state&&load.value!==state.load)load.value=state.load;
 });
 up.addEventListener('click',()=>{if(setupInput()&&state.canAdjust)dispatch('trim-by',-1);});
 down.addEventListener('click',()=>{if(setupInput()&&state.canAdjust)dispatch('trim-by',1);});
 raw.addEventListener('input',()=>{if(grade){grade=null;paint();}});
 form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!active()||panel!=='read'||!canRead())return;
  const stamp=++readToken;
  const result=dispatch('check-reading',raw.value);
  // Only consume the explicit grade from a submitted action. Drop all arbitrary
  // message text from the session so no result or measurement can leak here.
  if(stamp===readToken&&active()&&panel==='read'&&canRead()){
   const kind=result?.feedback?.kind;
   grade=kind==='ready'?'correct':kind==='caution'?'retry':null;
   paint();
  }
 });
 el.addEventListener('keydown',e=>{
  if(!active()||state.pending||e.defaultPrevented||e.key!=='Escape')return;
  if(panel!=='closed'){e.preventDefault();e.stopPropagation();activatePanel('closed',true);}
  else if(backLens()){e.preventDefault();e.stopPropagation();}
 });
 paint();
 return Object.freeze({element:el,update,setVisible,setLens,backLens});
}
const api=Object.freeze({build});
if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterControls=api;
})(globalThis);
