(function(g){
 'use strict';
 const relation={below:'未到',equal:'刚到',above:'超过'};
 const displayHeight=value=>Number(value.toPrecision(7));
 function build({parent,onAction,onExitFocus,withRuler=false,withRecords=false}){
  const doc=parent.ownerDocument,panel=doc.createElement('section');
  panel.hidden=true;panel.className='live-front';panel.setAttribute('aria-label','冷锋与抬升对照');
  const fields=doc.createElement('div');fields.className='front-fields';
  const extra=doc.createElement('div');extra.className='front-fields front-condition-fields';extra.id='front-condition-fields';extra.hidden=true;
  const inputs={},applied={},advancedKeys=new Set(['temperature','front']);
  const limits=g.ColdFrontCore?.limits??{temperature:[16,34],dewA:[0,34],dewB:[0,34],lift:[0,2000],front:[10,50]};
  let advanced=false,reading=false,historyOpen=false,recordState=null,selectedRows=null,clearArmed=false;
  for(const [key,name,unit] of [['dewA','A 露点','°C'],['lift','共同抬升','m'],['dewB','B 露点','°C'],['temperature','暖空气初温','°C'],['front','锋线位置','km']]){
   const [min,max]=limits[key],secondary=advancedKeys.has(key);
   const l=doc.createElement('label'),i=doc.createElement('input');
   const caption=doc.createElement('span');if(!secondary)caption.dataset.rack=key;caption.textContent=name+' '+unit;l.append(caption);
   i.type='number';i.step='any';i.min=min;i.max=max;i.inputMode='decimal';i.setAttribute('aria-label',name+'，'+unit);
   const available=()=>!panel.hidden&&!historyOpen&&!i.disabled&&secondary===advanced;
   i.addEventListener('change',()=>{if(available()&&i.value!==applied[key])onAction(key,i.value);});
   i.addEventListener('input',()=>{reflectRecord();if(withRecords&&reading&&!panel.hidden)onAction('front-record-refresh');});
   i.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();if(available())onAction(key,i.value);}
    else if(e.key==='Escape'){
     e.preventDefault();e.stopPropagation();
     // Leaving the native field can synchronously fire change. Restore the
     // exact applied string first so Escape cannot submit a half-written edit.
     i.value=applied[key];onExitFocus();
    }
   });
   l.append(i);(secondary?extra:fields).append(l);inputs[key]=i;
  }
  const read=doc.createElement('output');read.setAttribute('role','status');
  const scope=doc.createElement('small');scope.className='front-scope';scope.textContent='暖空气 20°C · 竖向×10 · 到达条件不等于成云或下雨';
  const actions=doc.createElement('div');actions.className='front-condition-actions';
  const switcher=doc.createElement('button');switcher.type='button';switcher.className='front-condition-switch';switcher.setAttribute('aria-controls','front-condition-fields');switcher.setAttribute('aria-label','调整原暖空气温度与锋线位置');switcher.setAttribute('aria-expanded','false');
  switcher.textContent='条件';switcher.addEventListener('click',()=>{if(!panel.hidden&&!reading&&!switcher.disabled)setMode(!advanced);});actions.append(switcher);
  panel.append(fields,extra,read,actions,scope);
  const ruler=withRuler?doc.createElement('button'):null;
  if(ruler){
   ruler.type='button';ruler.className='front-ruler-look';ruler.hidden=true;
   ruler.addEventListener('click',()=>{if(!panel.hidden&&!advanced&&!ruler.hidden)onAction('front-ruler');});
   actions.append(ruler);
  }
  const section=ruler?doc.createElement('button'):null;
  if(section){section.type='button';section.className='front-section-look';section.hidden=true;section.disabled=true;
   section.addEventListener('click',()=>{if(!panel.hidden&&reading&&!section.hidden&&!section.disabled)onAction('front-section');});actions.append(section);}
  // Reuse one small action: near view records the current source; ordinary
  // seat opens the model-estimate comparison in place of the input row.
  const record=withRecords&&ruler?doc.createElement('button'):null;
  let history=null,historyCount=null,historyBack=null,historyClear=null,historyRecall=null,pickA=null,pickB=null,viewA=null,viewB=null;
  let historySide=null,historyDraft=null;
  if(record){
   record.type='button';record.className='front-record';record.hidden=true;record.disabled=true;
   record.addEventListener('click',()=>{
    if(panel.hidden||record.disabled||record.hidden)return;
    if(reading)onAction('front-record-save');
    else openHistory(true);
   });actions.append(record);
   history=doc.createElement('div');history.className='front-record-history';history.hidden=true;
   history.setAttribute('aria-label','模型估算记录对照，非实测或天气预测');
   const heading=doc.createElement('div');heading.className='front-record-heading';
   historyCount=doc.createElement('strong');historyCount.textContent='模型估算 0/24';
   historyBack=doc.createElement('button');historyBack.type='button';historyBack.textContent='返回';historyBack.addEventListener('click',()=>openHistory(false));
   historyClear=doc.createElement('button');historyClear.type='button';historyClear.textContent='清空';
   historyClear.addEventListener('click',()=>{
    if(!historyOpen||panel.hidden||historyClear.disabled)return;
    if(!clearArmed){clearArmed=true;historyClear.textContent='确认清空';return;}
    clearArmed=false;onAction('front-record-clear');refreshHistory(true);
   });
   historyRecall=doc.createElement('button');historyRecall.type='button';historyRecall.className='front-history-recall';historyRecall.hidden=true;historyRecall.disabled=true;
   historyRecall.addEventListener('click',()=>{const row=recallSelection();if(recallAllowed(row)&&onAction('front-record-recall',row)===true)openHistory(false);});
   heading.append(historyCount,historyRecall,historyClear,historyBack);history.append(heading);
   const pair=doc.createElement('div');pair.className='front-record-pair';
   function column(label,side){const column=doc.createElement('div'),select=doc.createElement('select'),output=doc.createElement('output');
    select.setAttribute('aria-label','选择'+label+'模型估算记录');output.setAttribute('aria-label',label+'记录详情');
    const choose=()=>{if(historyOpen&&!panel.hidden&&!select.disabled){historySide=side;refreshHistory(false);}};
    select.addEventListener('focus',choose);select.addEventListener('change',choose);
    column.append(select,output);pair.append(column);return [select,output];
   }
   [pickA,viewA]=column('左侧','a');[pickB,viewB]=column('右侧','b');history.append(pair);
   const scopeLabel=doc.createElement('small');scopeLabel.textContent='LCL≈125×（起温−露点），不代表实测、成云或降雨。';history.append(scopeLabel);
   panel.append(history);
  }
  parent.append(panel);
  // Physical lift keeps the source read-only during history and preserves
  // all current visible input drafts. Clean advanced conditions stay live.
  function liftInputsApplied(){
   return !panel.hidden&&!historyOpen&&Object.entries(inputs).every(([k,i])=>i.disabled||i.value===applied[k]);
  }
  function recordInputsApplied(){return !advanced&&liftInputsApplied();}
  function recallSelection(){const sel=historySide==='a'?pickA:historySide==='b'?pickB:null;
   return sel&&!sel.disabled?(recordState?.rows??[]).find(r=>String(r.id)===sel.value)??null:null;
  }
  function recallAllowed(row){return !!(row&&historyRecall&&!panel.hidden&&historyOpen&&!reading&&!historyDraft&&
   !clearArmed&&row===recallSelection()&&Object.entries(inputs).every(([k,i])=>i.value===applied[k]));}
  function reflectRecall(){if(!historyRecall)return;
   const row=recallSelection(),side=historySide==='a'?'左侧':'右侧';historyRecall.hidden=!historyOpen||!row;
   historyRecall.disabled=!recallAllowed(row);historyRecall.textContent=historySide==='a'?'回看左组':'回看右组';
   historyRecall.setAttribute('aria-label',row?'回看'+side+'记录 '+row.id+' 的原模型条件':'回看原模型条件');
   historyRecall.title=historyDraft?'先返回处理未提交的原条件草稿。':'整组恢复原条件至同一个模型，不新增或改写历史。';
  }
  function refreshHistory(force=false){
   if(!history)return;
   const rows=recordState?.rows??[],count=rows.length;
   if(force||selectedRows!==rows){
    const oldA=pickA.value,oldB=pickB.value;selectedRows=rows;
    for(const sel of [pickA,pickB]){
     sel.replaceChildren();
     for(const row of rows){const option=doc.createElement('option');option.value=String(row.id);option.textContent='#'+row.id+' · 抬升 '+row.inputs.lift+' m';sel.append(option);}
     sel.disabled=!count;
    }
    pickA.value=rows.some(r=>String(r.id)===oldA)?oldA:String(rows[Math.max(0,count-2)]?.id??'');
    pickB.value=rows.some(r=>String(r.id)===oldB)?oldB:String(rows[count-1]?.id??'');
   }
   historyCount.textContent='模型估算 '+count+'/24';historyClear.disabled=!historyOpen||!count;
   historyClear.textContent=clearArmed?'确认清空':'清空';
   const view=(selector,out)=>{
    const row=rows.find(r=>String(r.id)===selector.value);
    if(!row){out.textContent='暂无记录';return;}
    const i=row.inputs,q=row.groups;
    const text=(k,a)=>{
     const shown=displayHeight(a.lcl),lift=displayHeight(row.params.lift),top=displayHeight(row.viewport.heightMaxM);
     let height=String(shown);
     if(!a.lclInView&&shown===top)height='略高于 '+top;
     else if(a.lclInView&&!a.groundSaturated&&a.relation!=='equal'&&shown===lift)height='约 '+height;
     return k+' '+height+' m（'+(a.groundSaturated?'起始饱和':relation[a.relation])+(a.lclInView?'':'，尺外估算')+'）';
    };
    out.textContent='起温 '+i.temperature+'°C · 锋线 '+i.front+' km\nA露点 '+i.dewA+'°C · B露点 '+i.dewB+'°C\n抬升 '+i.lift+' m\n'+text('A',q.a)+'\n'+text('B',q.b);
   };view(pickA,viewA);view(pickB,viewB);reflectRecall();
  }
  function openHistory(v){
   if(!history||panel.hidden||reading)return;
   const entering=!!v;clearArmed=false;historySide=null;
   if(entering){
    // Viewing the old records is read-only. Preserve an unsubmitted draft
    // across this detour and require the teacher to finish/cancel it first.
    const draft=Object.entries(inputs).filter(([k,i])=>!i.disabled&&applied[k]!=null&&i.value!==applied[k]);
    historyDraft=draft.length?Object.fromEntries(draft.map(([k,i])=>[k,i.value])):null;
    for(const [k,i] of Object.entries(inputs))if(applied[k]!=null)i.value=applied[k];advanced=false;selectedRows=null;pickA.value='';pickB.value='';
   }
   historyOpen=entering;setMode(false);
   if(!entering&&historyDraft){for(const [k,value] of Object.entries(historyDraft))if(!inputs[k].disabled)inputs[k].value=value;historyDraft=null;reflectRecord();}
   refreshHistory(true);
   if(historyOpen)historyBack.focus({preventScroll:true});else if(!record.hidden)record.focus({preventScroll:true});else switcher.focus({preventScroll:true});
  }
  function reflectRecord(){
   if(!record)return;
   const count=recordState?.rows?.length??0,show=!panel.hidden&&!historyOpen&&!advanced&&(reading||count>0);
   record.hidden=!show;record.disabled=!show||(reading&&(!recordState?.ready||!recordInputsApplied()));
   const message=recordState?.message??'';
   let label='记录'+count,detail='比较已保存的模型估算记录';
   if(reading){
    if(!recordState?.seenRuler)label='待量尺';
    else if(!recordState?.seenSection)label='待锋面';
    else if(!recordState?.ready||!recordInputsApplied())label='待画面';
    else if(message.startsWith('这组'))label='已记';
    else if(message.startsWith('已满'))label='已满';
    else if(message.startsWith('已记'))label='已记'+count;
    else label='记一次';
    detail=record.disabled?'先于同一组条件下实际看量尺与锋面，待当前画面呈现':(message||'记录此组模型估算，不是实测或天气预测');
   }
   if(record.textContent!==label)record.textContent=label;
   record.setAttribute('title',detail);record.setAttribute('aria-label',label+'：'+detail);
  }
  let mayRead=false,maySwitch=false,switchReady=false,sectionActive=false;
  function setMode(v){const next=!!v&&!reading&&!panel.hidden&&!historyOpen;if(advanced!==next){
   // Restore unsubmitted input before hiding its native field, as with
   // Escape. A hidden field or route's delayed change cannot apply.
   for(const [key,i] of Object.entries(inputs))if(applied[key]!=null&&i.value!==applied[key])i.value=applied[key];
   advanced=next;
  }
  fields.hidden=advanced||historyOpen;extra.hidden=!advanced||historyOpen;
  for(const [key,i] of Object.entries(inputs))i.disabled=panel.hidden||historyOpen||advancedKeys.has(key)!==advanced;
  read.hidden=historyOpen;actions.hidden=historyOpen;scope.hidden=historyOpen;if(history)history.hidden=!historyOpen;
  switcher.hidden=reading||historyOpen;switcher.disabled=panel.hidden||reading||historyOpen;switcher.setAttribute('aria-expanded',String(advanced));
  const label=advanced?'回对照':'条件';if(switcher.textContent!==label)switcher.textContent=label;
  switcher.setAttribute('aria-label',advanced?'返回原 A、B 露点与共同抬升对照':'调整原暖空气温度与锋线位置');
  reflectRuler();reflectRecord();
  }
  function reflectRuler(){
   if(!ruler)return;
   const open=!panel.hidden&&!advanced&&!historyOpen&&(mayRead||reading);
   if(!open&&doc.activeElement===ruler)onExitFocus();
   ruler.hidden=!open;
   if(open)panel.setAttribute?.('data-front-ruler','');else panel.removeAttribute?.('data-front-ruler');
   const title=reading?'回原台':'看量尺';
   if(ruler.textContent!==title)ruler.textContent=title;
   ruler.setAttribute('aria-label',reading?'返回同一冷锋台原位':'近看原立体冷锋台的共同高度量尺');
   ruler.setAttribute('aria-pressed',String(reading));
   if(section){
    const shown=reading&&open&&maySwitch;
    if(!shown&&doc.activeElement===section)ruler.focus({preventScroll:true});
    section.hidden=!shown;section.disabled=!shown||!switchReady;
    const title=sectionActive?'看量尺':'看锋面';if(section.textContent!==title)section.textContent=title;
    section.setAttribute('aria-label',sectionActive?'切回原立体共同高度量尺':'近看同一冷锋台原锋面与暖空气小团');
   }
  }
  function update(state){
   for(const [key,i] of Object.entries(inputs)){const v=String(state.inputs[key]);applied[key]=v;if(i.value!==v)i.value=v;}
   const {groups:{a,b},params,viewport}=state.solution;
   for(const key of ['dewA','dewB'])inputs[key].max=String(params.temperature);
   // The physical model uses the same original exact condition object;
   // keep a compact visible value and the unshortened exact value on the
   // field/title rather than silently retaining the obsolete 20°C label.
   const short=(k)=>String(state.inputs[k]).length<=11?String(state.inputs[k]):'≈'+displayHeight(params[k]);
   const sentence='暖空气 '+short('temperature')+'°C · 锋线 '+short('front')+' km · 竖向×10 · 到达条件不等于成云或下雨';
   if(scope.textContent!==sentence)scope.textContent=sentence;
   const label='已应用精确暖空气温度 '+state.inputs.temperature+'°C；锋线位置 '+state.inputs.front+' km';
   scope.setAttribute('title',label);switcher.setAttribute('title',label+'；切换条件与抬升对照');
   const lift=displayHeight(params.lift),top=displayHeight(viewport.heightMaxM);
   const hint=(key,r)=>{
    const shown=displayHeight(r.lcl),outside=!r.lclInView;
    let height=String(shown);
    if(outside&&shown===top)height='略高于 '+top;
    else if(!outside&&!r.groundSaturated&&r.relation!=='equal'&&shown===lift)height='约 '+height;
    const status=r.groundSaturated?'起始饱和':relation[r.relation];
    return key+' '+height+' m（'+status+(outside?'，尺外不画':'')+'）';
   };
   const text=state.feedback||'近似凝结高度：'+hint('A',a)+' · '+hint('B',b);if(read.textContent!==text)read.textContent=text;
   reflectRecord();
  }
  setMode(false);
  return Object.freeze({element:panel,update,liftInputsApplied,setVisible(v){panel.hidden=!v;if(!v){reading=false;maySwitch=false;switchReady=false;sectionActive=false;historyOpen=false;clearArmed=false;historySide=null;historyDraft=null;setMode(false);}else setMode(advanced);},
   ...(ruler&&{setRulerObservation(allowed,active,canSwitch=false,sectionMode=false,switchPresented=false){mayRead=allowed;reading=active;maySwitch=canSwitch;switchReady=switchPresented;sectionActive=sectionMode;if(reading&&(advanced||historyOpen)){historyOpen=false;setMode(false);}else{switcher.hidden=reading||historyOpen;switcher.disabled=panel.hidden||reading||historyOpen;reflectRuler();reflectRecord();}}}),
   ...(record&&{recordInputsApplied,recordHistoryOpen:()=>historyOpen&&!panel.hidden,recordRecallAllowed:recallAllowed,setRecordStatus(status){recordState=status;reflectRecord();if(historyOpen)refreshHistory(false);}})});
 }
 const api=Object.freeze({build});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFrontControls=api;
})(globalThis);
