/* Same-canvas Seed observation dock. Only the host owns cameras, tray
 * selection, committed frames and the SeedObservationSession ledger. */
(function(g,f){
 'use strict';const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedObservationControls=api;
})(globalThis,function(){
 'use strict';
 let seq=0;
 const GROUPS=['a','b'],group=k=>GROUPS.includes(k),day=d=>Number.isInteger(d)&&d>=0&&d<=10;
 const LOOKS=[['front','正面'],['back','背面'],['whole','环看']],modelLook=k=>k==='whole'||k==='spatial';
 const water=['dry','moist'],air=['open','limited'],airOf=x=>x?.air??null;
 function boxOk(x){return !!x&&Number.isInteger(x.count)&&x.count>=1&&x.count<=30&&water.includes(x.water)&&(airOf(x)===null||air.includes(airOf(x)));}
 function cellOk(x,n){return x===null||x?.total===n&&Number.isInteger(x.germinated)&&x.germinated>=0&&x.germinated<=n;}
 function valid(s){
  return !!s&&['manual','sample'].includes(s.source)&&day(s.day)&&s.row?.day===s.day&&
   [s.dirty,s.readOnly,s.canRestore].every(x=>typeof x==='boolean')&&
   (!s.dirty||s.readOnly)&&(s.source!=='sample'||s.readOnly)&&GROUPS.every(k=>boxOk(s[k])&&cellOk(s.row[k],s[k].count)&&
    typeof s.draft?.[k]==='string'&&typeof s.pending?.[k]==='boolean');
 }
 function build({parent,onAction,onTray,onNear,onView,onExitFocus,spatial=false}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function'||typeof onTray!=='function'||typeof onNear!=='function')return null;
  const viewChoice=typeof onView==='function',lookOptions=spatial?[...LOOKS,['spatial','双轴看盒']]:LOOKS,lookOk=k=>lookOptions.some(([id])=>id===k);
  const doc=parent.ownerDocument,prefix='seed-hall-dock-'+(++seq);
  const node=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
  const attr=(el,k,x)=>{const s=String(x);if(el.getAttribute(k)!==s)el.setAttribute(k,s);};
  const text=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
  const value=(el,s)=>{if(el.value!==String(s))el.value=String(s);};
  const button=(k,txt,name=txt)=>{const n=node('button','',txt);n.type='button';attr(n,'data-seed-action',k);attr(n,'aria-label',name);return n;};
  function select(k,name,options){
   const n=node('select');attr(n,'data-seed-field',k);attr(n,'aria-label',name);
   for(const [v,s] of options){const o=node('option','',s);o.value=String(v);n.append(o);}return n;
  }
  const el=node('section','seed-observation-hall-controls'),status=node('p','seed-hall-observation');
  el.hidden=true;el.tabIndex=-1;attr(el,'aria-label','种子盒同日观察');
  attr(status,'role','status');attr(status,'aria-atomic','true');
  const bar=node('div','seed-hall-row');
  const days=select('day','观测日',Array.from({length:11},(_,i)=>[i,'第'+i+'天']));
  const boxes=select('tray','观察盒',[['','选盒'],...GROUPS.map(k=>[k,k.toUpperCase()+'盒'])]);
  boxes.options[0].disabled=true;
  const looks=select('look','观察视角',[['','视角'],...lookOptions]);
  looks.options[0].disabled=true;
  const near=button('near','近看','近看所选的真实种子盒');
  const record=button('record','记数','记录该盒当天的累计露胚根颗数');
  const setupToggle=button('setup','条件','设置种子盒对照条件');
  let form,input,submit,remove;
  bar.append(days,boxes,looks,near,record,setupToggle);

  const setup=node('div','seed-hall-setup');
  setup.id=prefix+'-setup';attr(setup,'role','group');attr(setup,'aria-label','供水、起始数量与通气条件，不会生成萌发数据');
  const sides={a:select('water-a','A 盒供水',[['dry','A 干'],['moist','A 湿']]),
   b:select('water-b','B 盒供水',[['dry','B 干'],['moist','B 湿']])};
  const apply=button('apply','应用','应用条件和起始种子数并开始空白轮');
  const example=button('example','看示例','显式查看虚构示例，不导入课堂观察');
  const countOptions=k=>Array.from({length:30},(_,i)=>[i+1,k.toUpperCase()+' '+(i+1)+' 粒']);
  const counts={a:select('count-a','A 盒起始种子数（粒）',countOptions('a')),
   b:select('count-b','B 盒起始种子数（粒）',countOptions('b'))};
  const airOptions=k=>[['',k+' 未录'],['open',k+' 通气'],['limited',k+' 限气']];
  const vents={a:select('air-a','A 盒通气条件（带孔盖表示通气受限，不密封）',airOptions('A')),
   b:select('air-b','B 盒通气条件（带孔盖表示通气受限，不密封）',airOptions('B'))};
  setup.append(sides.a,sides.b,apply,example,counts.a,counts.b,vents.a,vents.b);
  el.append(status,bar,setup);parent.append(el);

  let state=null,panel='closed',owner=null,feedback='',conditions=null,ticket,applyPress=null;
  const editKeys=new Set(),retiredKeys=new Set();
  const blankView=()=>({tray:null,near:null,available:[],busy:false,readable:false,look:null});
  let view=blankView();
  const context=()=>state?state.source+'|'+state.day+'|'+view.tray:'';
  const shown=()=>!el.hidden&&!!state,stale=()=>!!state?.stale;
  const writable=()=>shown()&&!stale()&&!state.readOnly&&state.source==='manual'&&!view.busy;
  const readingReady=()=>!stale()&&(!view.near||!modelLook(view.look)&&view.readable&&(!viewChoice||!!view.look&&!view.busy));
  const recording=()=>writable()&&readingReady();
  const editing=()=>recording()&&panel==='entry'&&owner===context();
  const copyOnly=()=>shown()&&stale()&&state.source==='manual'&&group(view.tray)&&(state.pending[view.tray]||state.stale==='local');
  const copying=()=>copyOnly()&&panel==='entry'&&owner===context();
  const countKey=k=>k==='a'?'countA':'countB';
  const airKey=k=>k==='a'?'airA':'airB';
  const initialConditions=()=>({a:state.a.water,b:state.b.water,countA:state.a.count,countB:state.b.count,airA:airOf(state.a),airB:airOf(state.b)});
  const draftSignature=()=>conditions?JSON.stringify(conditions):null;
  const hasLocalDraft=()=>panel==='setup'&&!!conditions&&!!state&&GROUPS.some(k=>conditions[k]!==state[k].water||conditions[countKey(k)]!==state[k].count||conditions[airKey(k)]!==airOf(state[k]));
  const configuring=()=>writable()&&panel==='setup'&&!view.near;
  const restoringRound=()=>configuring()&&state.source==='manual'&&state.canRestore&&!hasLocalDraft();
  const canNear=()=>!!view.near||!stale()&&view.available.includes(view.tray);
  function focus(n){if(n?.focus)n.focus({preventScroll:true});}
  function leaveFocus(){
   if(typeof onExitFocus==='function')onExitFocus();else focus(el);
  }
  function resetPanel(){
   panel='closed';owner=null;conditions=null;feedback='';
  }
  function statusLine(){
   if(!state)return '暂不能观察';
   const type=state.source==='sample'?'虚构示例 · ':'';
   if(stale())return type+({draft:'记录有更新 · 先留存草稿再刷新',local:'本页记录未同步 · 先留存再刷新',
    example:'实录已更新 · 暂停读取',storage:'共享记录不可用 · 暂停读取'}[state.stale]??'记录待刷新 · 暂停读取');
   if(!group(view.tray))return type+'第'+state.day+'天 · 选盒观察';
   if(modelLook(view.look))return type+'第'+state.day+'天 · '+view.tray.toUpperCase()+'盒 · 环看（不记数）';
   if(!readingReady())return type+'第'+state.day+'天 · '+view.tray.toUpperCase()+'盒 · 近看未就绪';
   const r=state.row[view.tray],base=type+'第'+state.day+'天 '+view.tray.toUpperCase()+'盒 · '+(r===null?'未记录 · 设'+state[view.tray].count+'粒':r.germinated+'/'+r.total);
   const detail=feedback||(state.dirty?'条件未应用':state.pending[view.tray]?'输入未保存':
    panel==='setup'&&conditions?.countA!==conditions?.countB?'草稿非等量':state.a.count!==state.b.count?'非等量对照':
    (panel==='setup'&&conditions?(conditions.airA===null||conditions.airB===null):GROUPS.some(k=>airOf(state[k])===null))?'通气未记录':'');
   return base+(detail?' · '+detail:'');
  }
  function recoverFocus(preferSetup=false){
   const target=[preferSetup?setupToggle:null,record,near,boxes,looks,days,setupToggle].find(x=>x&&!x.hidden&&!x.disabled);
   if(target)focus(target);else leaveFocus();
  }
  function paint(restoreFocus=true){
   const prev=doc.activeElement;
   if(panel==='entry'&&!editing()&&!copying())resetPanel();
   if(panel==='setup'&&!configuring()&&!(stale()&&hasLocalDraft()))resetPanel();
   const edit=panel==='entry',settings=panel==='setup',isExample=state?.source==='sample',hasView=!!view.near&&viewChoice,
    copy=copyOnly(),pending=copy&&state.pending[view.tray],missing=copy&&!pending&&state.row[view.tray]===null;
   attr(el,'data-seed-panel',panel);attr(el,'data-seed-view',view.near?'near':'bench');attr(el,'data-seed-source',isExample?'sample':'manual');
   attr(el,'data-seed-look',view.look??'');
   text(status,statusLine());
   days.hidden=edit||settings;boxes.hidden=days.hidden||hasView;looks.hidden=days.hidden||!hasView;
   days.disabled=!state||(!view.near&&view.busy);boxes.disabled=!state||!!view.near||view.busy;
   looks.disabled=!state||!hasView||!view.look||view.busy;
   if(state){value(days,state.day);value(boxes,view.tray??'');}
   value(looks,view.look??'');
   near.hidden=settings||!canNear();
   near.disabled=!state||(!view.near&&view.busy);
   text(near,view.near?'回原位':'近看');
   attr(near,'aria-label',view.near?'回到同一张桌前原位':group(view.tray)?'近看 '+view.tray.toUpperCase()+' 盒':'近看所选的真实种子盒');
   setupToggle.hidden=edit||!!view.near||!state||!group(view.tray)||state.readOnly||stale()&&!settings;
   setupToggle.disabled=!state||view.busy;
   text(setupToggle,settings?'收起':'条件');attr(setupToggle,'aria-expanded',settings);attr(setupToggle,'aria-controls',setup.id);
   record.hidden=settings||!state||(stale()?!copy&&!isExample:!isExample&&(!group(view.tray)||state.readOnly));
   record.disabled=!state||view.busy||(!copy&&!isExample&&(modelLook(view.look)||!readingReady()));
   text(record,copy?(edit?'收起':pending?'草稿':'留存'):isExample?'返回实录':edit?'收起':'记数');
   attr(record,'aria-label',copy?(edit?'收起本页留存输入':pending?'查看未保存的本页输入，不可提交':'查看本页未同步记录，不可提交'):
    isExample?'返回课堂实录，不复制示例数据':edit?'收起记录输入':'记录所选盒当天的累计露胚根数');
   attr(record,'aria-expanded',edit);attr(record,'aria-controls',form.id);
   form.hidden=!edit;setup.hidden=!settings;
   input.readOnly=copying();input.disabled=!editing()&&!copying();
   input.placeholder=missing?'未记录':'颗数';
   attr(input,'aria-label',copying()?(pending?'未保存的本页输入，只读':missing?'本页留存未记录，只读，不是零':'本页留存颗数，只读，未同步'):
    '累计露胚根颗数：没观察留空，观察到零填 0');
   submit.disabled=!editing();remove.disabled=!editing()||state.row[view.tray]===null;
   if(edit) value(input,state.draft[view.tray]);
   else value(input,'');
   sides.a.disabled=sides.b.disabled=counts.a.disabled=counts.b.disabled=vents.a.disabled=vents.b.disabled=example.disabled=!configuring();
   // Reuse the existing inactive Apply slot: no second row, and no
   // accidental switch while a different supply condition is still a draft.
   const restore=restoringRound();
   text(apply,restore?'上轮':'应用');attr(apply,'aria-label',restore?'返回上一轮观察，当前轮仍保留':'应用条件和起始种子数并开始空白轮');
   if(settings){
    for(const k of GROUPS){value(sides[k],conditions[k]);value(counts[k],conditions[countKey(k)]);
     // 未记录只来自旧条件；不把它默认当通气，也不把已知条件改为未记录。
     vents[k].options[0].disabled=airOf(state[k])!==null;value(vents[k],conditions[airKey(k)]??'');}
    apply.disabled=!configuring()||!restore&&!hasLocalDraft();
   }else apply.disabled=true;
   if(restoreFocus&&!el.hidden&&prev&&el.contains(prev)){
    const lost=(form.hidden&&form.contains(prev))||(setup.hidden&&setup.contains(prev))||prev.hidden||prev.disabled;
    if(lost)recoverFocus(prev===apply||setup.contains(prev));
   }
  }
  function setVisible(open){
   if(open===true){el.hidden=false;paint();return;}
   if(el.contains(doc.activeElement)){if(typeof onExitFocus==='function')onExitFocus();else doc.activeElement?.blur?.();}
   el.hidden=true;state=null;view=blankView();resetPanel();paint();
  }
  function update(next,{ticket:frame,retire=false,restoreFocus=true}={}){
   const old=context(),scope=state?.source,row=state?.row;
   const lost=retire?retireEntry():null;
   state=valid(next)?next:null;
   ticket=state?frame:undefined;
   if(retire&&panel==='setup'&&state)conditions=initialConditions();
   // The session preserves row identity for text-only drafts. A new committed
   // row needs fresh visual proof, even before the host pairs this update with setView.
   if(view.near&&(row!==state?.row||scope!==state?.source))view={...view,readable:false};
   if(!state||context()!==old||state.source!==scope)resetPanel();
   paint(restoreFocus);
   const active=doc.activeElement;
   if(restoreFocus&&lost&&!el.hidden&&(!active||active===lost||active===doc.body))recoverFocus();
   return !!state;
  }
  function setView({tray=view.tray,near:current=view.near,available=view.available,busy=view.busy,readable=false,look=null}={}){
   const actual=group(current)?current:null;
   const selected=actual??(group(tray)?tray:null);
   if(selected!==view.tray||panel==='setup'&&actual)resetPanel();
   view={tray:selected,near:actual,available:Array.isArray(available)?GROUPS.filter(k=>available.includes(k)):[],
    busy:busy===true,readable:!!actual&&readable===true,look:actual&&lookOk(look)?look:null};
   paint();
  }
  const smallMessage={
   'invalid-observation':'核对颗数，空白不计零','confirmation-required':'实录未替换',
   'storage-changed':'其他页面已更新，未写入','below-earlier':'少于较早记录','above-later':'超过较晚记录',
   'invalid-configuration':'请核对条件','stale-view':'此盒已切换，未写入','read-only':'此处只读'
  };
  function action(k,payload,frame){
   const old=context();
   const result=onAction(k,payload,frame);
   if(shown()&&context()===old){
    feedback=result?.ok===false?(smallMessage[result.reason]??'未保存'):
     result?.persistence==='changed'?'其他页面已更新，未写入':
     result?.persistence==='unavailable'&&['save','remove','conditions'].includes(k)?'仅此会话':'';
    paint();
   }
   return result?.ok===true;
  }
  function backNear(){
   if(!shown()||!view.near)return false;
   return onNear(null)===true;
  }
  function activatePanel(next,canFocus=true){
   resetPanel();panel=next;owner=context();
   if(panel==='setup')conditions=initialConditions();
   paint();
   if(canFocus){
    if(next==='entry')focus(input);else if(next==='setup')focus(sides.a);
    else if(!record.hidden&&!record.disabled)focus(record);else if(!setupToggle.hidden&&!setupToggle.disabled)focus(setupToggle);
   }
  }
  days.addEventListener('change',()=>{
   if(shown()&&!days.hidden&&!days.disabled&&/^\d+$/.test(days.value)&&day(+days.value)&&Number(days.value)!==state.day)
    action('day',days.value);
   if(state)value(days,state.day);
  });
  boxes.addEventListener('change',()=>{
   if(shown()&&!boxes.hidden&&!boxes.disabled&&group(boxes.value)&&boxes.value!==view.tray)onTray(boxes.value);
   value(boxes,view.tray??'');
  });
  looks.addEventListener('change',()=>{
   if(shown()&&!looks.hidden&&!looks.disabled&&lookOk(looks.value)&&looks.value!==view.look)onView(looks.value);
   // A request, even if accepted, does not identify the actually displayed view.
   value(looks,view.look??'');
  });
  near.addEventListener('click',()=>{
   if(!shown()||near.hidden)return;
   if(view.near)backNear();else if(!view.busy&&view.available.includes(view.tray))onNear(view.tray);
  });
  record.addEventListener('click',()=>{
   if(!shown()||record.hidden||record.disabled)return;
   if(copyOnly()){activatePanel(panel==='entry'?'closed':'entry');return;}
   if(state.source==='sample'){action('restore',undefined,ticket);return;}
   if(stale())return;
   if(recording())activatePanel(panel==='entry'?'closed':'entry');
  });
  function countAction(k){
   if(!editing())return false;
   return action(k,{group:view.tray,day:state.day,...(k==='remove'?{}:{value:input.value})},ticket);
  }
  function mountEntry(){
   const n=form=node('form','seed-hall-entry'),oldInput=input=node('input');
   form.id=prefix+'-entry';form.hidden=true;form.noValidate=true;attr(form,'aria-label','记录选中种子盒的当天累计露胚根数');
   input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=80;input.placeholder='颗数';
   attr(input,'data-seed-field','germinated');attr(input,'aria-label','累计露胚根颗数：没观察留空，观察到零填 0');
   submit=button('save','保存','保存当天实录');submit.type='submit';
   remove=button('remove','删除','删除该盒当天的记录，不记成零');
   input.disabled=submit.disabled=remove.disabled=true;
   oldInput.addEventListener('input',()=>{if(form===n)countAction('draft');});
   n.addEventListener('submit',e=>{e.preventDefault();if(form===n)countAction('save');});
   remove.addEventListener('click',()=>{
    if(form===n&&editing()&&state.row[view.tray]!==null&&countAction('remove'))focus(input);
   });
   form.append(input,submit,remove);bar.append(form);
  }
  function retireEntry(){
   const before=doc.activeElement,lost=form.contains(before)?before:null;
   for(const k of editKeys)retiredKeys.add(k);
   editKeys.clear();
   if(panel==='entry')resetPanel();
   // A release or submit belongs to these nodes, never the replacement form.
   form.hidden=true;input.disabled=submit.disabled=remove.disabled=true;
   form.remove();mountEntry();return lost;
  }

  setupToggle.addEventListener('click',()=>{
   if(!shown()||setupToggle.hidden||view.busy)return;
   if(panel==='setup'){activatePanel('closed',false);focus(setupToggle);}
   else if(writable()&&!view.near)activatePanel('setup');
  });
  for(const k of GROUPS)sides[k].addEventListener('change',()=>{
   if(configuring()&&water.includes(sides[k].value))conditions[k]=sides[k].value;
   paint();
  });
  for(const k of GROUPS)counts[k].addEventListener('change',()=>{
   const raw=counts[k].value,n=Number(raw);
   if(configuring()&&Number.isInteger(n)&&n>=1&&n<=30&&String(n)===raw)conditions[countKey(k)]=n;
   paint();
  });
  for(const k of GROUPS)vents[k].addEventListener('change',()=>{
   const raw=vents[k].value;
   if(configuring()&&(air.includes(raw)||raw===''&&airOf(state[k])===null))conditions[airKey(k)]=raw||null;
   paint();
  });
  function applyIntent(kind){applyPress={kind,restore:restoringRound(),ticket,draft:draftSignature()};}
  apply.addEventListener('pointerdown',e=>{if(e.isPrimary===true&&e.button===0)applyIntent('pointer');else applyPress=null;});
  apply.addEventListener('pointercancel',()=>{applyPress=null;});
  apply.addEventListener('keydown',e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' '))applyIntent('key');});
  apply.addEventListener('click',e=>{
   const pressed=applyPress;applyPress=null;
   if(!configuring()||apply.disabled)return;
   const restore=restoringRound();
   // A press on the former action must not become a different action
   // after its label or real committed frame has changed.
   if(pressed&&(pressed.kind!=='pointer'||e.detail!==0)&&(pressed.restore!==restore||pressed.ticket!==ticket||pressed.draft!==draftSignature()))return;
   if(restore){if(action('restore',undefined,ticket)&&panel==='setup')activatePanel('closed');return;}
   if(action('conditions',{a:{...state.a,water:conditions.a,count:conditions.countA,air:conditions.airA},b:{...state.b,water:conditions.b,count:conditions.countB,air:conditions.airB}})&&panel==='setup')activatePanel('closed');
  });
  example.addEventListener('click',()=>{if(configuring())action('example','controlled');});
  function editActivate(e){
   return (e.key==='Enter'||e.key===' '&&e.target!==input)&&(e.target===record||form.contains(e.target));
  }
  el.addEventListener('keyup',e=>{
   if(retiredKeys.delete(e.key)&&editActivate(e))e.preventDefault();
   editKeys.delete(e.key);
  });
  el.addEventListener('keydown',e=>{
   if(!shown()||e.defaultPrevented)return;
   if(editActivate(e)){
    if(e.repeat){if(retiredKeys.has(e.key))e.preventDefault();}
    else{retiredKeys.delete(e.key);editKeys.add(e.key);}
    return;
   }
   if(e.key!=='Escape')return;
   if(panel!=='closed'){
    e.preventDefault();e.stopPropagation();
    if(panel==='setup'){activatePanel('closed',false);focus(setupToggle);}else activatePanel('closed');
   }else if(backNear()){e.preventDefault();e.stopPropagation();}
  });
  mountEntry();paint();
  return Object.freeze({element:el,update,setVisible,setView,backNear,hasLocalDraft});
 }
 return Object.freeze({build});
});
