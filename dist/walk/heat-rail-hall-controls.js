/* The hall owns the camera and session. The dock only presents accepted samples and forwards input. */
(function(g){
'use strict';
let seq=0;
function build({parent,onAction,onExitFocus,core=g.HeatRailCore}={}){
 if(!parent?.ownerDocument||typeof onAction!=='function'||!core?.DEFAULTS||!core.LIMITS||!core.MATERIALS||!Array.isArray(core.TARGETS))return null;
 const d=parent.ownerDocument,id='heat-rail-hall-'+(++seq);
 const el=d.createElement('section');el.className='heat-rail-hall-controls';el.hidden=true;el.setAttribute('aria-label','双轨热传导操作');
 const node=(tag,cls,txt)=>{const e=d.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
 const button=(txt,action)=>{const e=node('button','',txt);e.type='button';e.setAttribute('data-heat-action',action);return e;};
 const text=(n,next)=>{if(n.textContent!==next)n.textContent=next;};
 const attr=(n,key,value)=>{const s=String(value);if(n.getAttribute(key)!==s)n.setAttribute(key,s);};
 const value=(n,next)=>{const s=String(next);if(n.value!==s)n.value=s;};
 const cm=m=>String(Number((m*100).toFixed(3)))+' cm';
 const fields={},rows={};
 let state=null,panel='closed',inspection={available:false,active:false,returning:false,endAvailable:false,endActive:false};
 let recordStatus=null;
 const readings=node('div','heat-rail-hall-measurements'),head=node('div','heat-rail-hall-summary');
 for(const side of ['a','b']){
   const key=side.toUpperCase(),row=node('div','heat-rail-hall-measurement'),name=node('span','',key),meta=node('span','heat-rail-hall-meta','—');
   const sample=node('output','heat-rail-hall-temperature','—');
   attr(row,'data-heat-probe',key);attr(row,'aria-label',key+' 轨');attr(sample,'aria-live','off');
   const body=node('div','heat-rail-hall-probe-data'),heading=node('div','heat-rail-hall-probe-title');
   heading.append(name,meta);body.append(heading,sample);row.append(body);
   readings.append(row);rows[side]={row,meta,sample};
 }
 const pair=node('span','heat-rail-hall-pair','—'),time=node('output','heat-rail-hall-time','—');
 attr(pair,'data-heat-comparison','');attr(time,'aria-live','off');attr(time,'aria-label','模拟时间');
 head.append(pair,time);readings.append(head);
 const setup=node('div','heat-rail-hall-setup'),probe=node('div','heat-rail-hall-fields'),conditions=node('div','heat-rail-hall-fields');
 setup.id=id+'-setup';probe.id=id+'-probe';conditions.id=id+'-conditions';setup.hidden=true;conditions.hidden=true;
 attr(probe,'role','group');attr(probe,'aria-label','两轨材料与探夹距离');
 attr(conditions,'role','group');attr(conditions,'aria-label','共同温度、到温目标与播放速度');

 function field(k,label,section,configure){
   const wrapper=node('label'),caption=node('span','heat-rail-hall-field-label',label);
   const [input,read]=configure(caption);
   input.id=id+'-'+k;attr(input,'aria-label',label);attr(input,'data-heat-field',k);
   value(input,core.DEFAULTS[k]);fields[k]={input,read,section,wrapper};
   wrapper.append(caption,input);return wrapper;
 }
 const materialChoices=['copper','aluminum','steel'].map(id=>[id,core.MATERIALS[id]?.label]).filter(x=>x[1]);
 function select(k,label,section,choices){
   return field(k,label,section,()=>{
     const input=node('select');
     for(const [v,l] of choices){const option=node('option','',l);option.value=String(v);input.append(option);}
     return [input,null];
   });
 }
 function range(k,label,section,step,unit){
   return field(k,label,section,caption=>{
     const input=node('input');input.type='range';
     const [min,max]=core.LIMITS[k].map(String);
     for(const [name,v] of Object.entries({min,max,step:String(step)})){input[name]=v;attr(input,name,v);}
     const read=node('span','heat-rail-hall-field-value');
     attr(read,'aria-hidden','true');caption.append(read);
     attr(input,'aria-description',unit==='cm'?'每步半厘米':'每步一摄氏度');
     return [input,read];
   });
 }
 // Material choices replace their compact readout text in place. The short
 // screen therefore needs only one extra row to see either probe move.
 for(const side of ['a','b']){
   const wrapper=select('material'+side.toUpperCase(),side.toUpperCase()+' 轨材料','probe',materialChoices);
   wrapper.className='heat-rail-hall-inline-material';wrapper.hidden=true;rows[side].row.append(wrapper);
 }
 probe.append(range('distA','A 轨距热端','probe',.005,'cm'),range('distB','B 轨距热端','probe',.005,'cm'));
 const speed=button('10×','speed'),speedField=node('div','heat-rail-hall-speed');
 speedField.append(node('span','heat-rail-hall-field-label','播放速度'),speed);
 conditions.append(range('bathC','共同热端','conditions',1,'C'),range('startC','两轨初温','conditions',1,'C'),
   select('targetC','到温目标','conditions',core.TARGETS.map(v=>[v,v+'°C'])),speedField);
 setup.append(probe,conditions);
 const actions=node('div','heat-rail-hall-actions'),run=button('开始','toggle'),reset=button('重来','reset'),
   tab=button('条件','view'),parameters=button('参数','parameters'),inspect=button('近看','inspect'),endView=button('看端部','heat-end-view');endView.hidden=true;
 attr(parameters,'aria-controls',setup.id);attr(parameters,'aria-expanded','false');
 attr(tab,'aria-controls',conditions.id);attr(tab,'aria-expanded','false');tab.hidden=true;inspect.hidden=true;
 attr(reset,'aria-label','从零秒重来，保留参数');
 const save=button('记录','record-save'),history=button('对照','record-history');
 attr(save,'aria-label','暂停后保存当前双轨模型读数');attr(history,'aria-label','查看同刻双轨的模型记录');
 save.disabled=history.disabled=true;
 const recordPanel=node('section','heat-rail-hall-history'),choose=node('select'),result=node('output','heat-rail-hall-observation'),clear=button('清空','record-clear'),returnButton=button('返回','record-return'),repeat=button('同刻复测','record-repeat');
 let clearArmed=false;
 attr(choose,'aria-label','选择一条同刻双轨记录');attr(recordPanel,'aria-label','双轨模型记录，非实测');attr(result,'aria-live','polite');
 const journalHead=node('div','heat-rail-hall-history-actions');journalHead.append(choose,clear,returnButton,repeat);recordPanel.append(journalHead,result);
 recordPanel.hidden=true;
 function renderRecords(){
  const all=recordStatus?.rows||[],last=all.at(-1),current=choose.value;
  save.hidden=history.hidden=panel!=='closed'||inspection.active;
  save.disabled=!recordStatus?.ready||!!state?.running;history.disabled=!all.length||!!state?.running;
  text(save,recordStatus?.message?.startsWith('已记')?'已记 '+all.length:recordStatus?.message?.includes('已记录')?'已记录':recordStatus?.message?.includes('已满')?'已满':'记录');
  attr(save,'aria-description',recordStatus?.message||'记录当前 HUD 的同刻模型数值，非实测');
  if(panel!=='history')return;
  if(choose.children.length!==all.length||[...choose.children].some((n,i)=>n.value!==String(all[i].id))){
   while(choose.firstChild)choose.removeChild(choose.firstChild);
   for(const row of all){const op=node('option','',row.id+' · '+String(Number(row.timeSec.toFixed(3)))+' s');op.value=String(row.id);choose.append(op);}
   if(all.some(r=>String(r.id)===current))choose.value=current;else if(last)choose.value=String(last.id);
  }
  const row=all.find(r=>String(r.id)===choose.value)||last;
  if(row){
   const label=k=>{const v=row.observations[k],m=core.MATERIALS[v.material]?.label;return k+' '+m+' · '+cm(v.distanceM)+' · '+v.display+'°C'+(v.reachedAtSec===null?'':(' · 已到温 '+String(Number(v.reachedAtSec.toFixed(2)))+' s'));};
   const q=row.exactSetup;
   text(result,String(Number(row.timeSec.toFixed(3)))+' s · 热端 '+q.bathC+'°C · 初温 '+q.startC+'°C · 目标 '+q.targetC+'°C\n'+label('A')+'\n'+label('B')+'\n'+(row.pairedDistance?'同距、同刻；非材料因果结论':'不同距，不比较材料快慢')+' · 原模型，非实测');
  }else text(result,'记录已清空。');
  clear.disabled=!all.length;
  repeat.disabled=!row||!state||state.running||!(row.timeSec>state.t);
  attr(repeat,'aria-description',repeat.disabled?'先从较早时刻开始（可重来）':'按当前条件实跑至所选记录时刻，暂停后自行记录');
 }
 function hideJournal(returnFocus=false){
  if(panel!=='history')return;
  panel='closed';recordPanel.hidden=true;readings.hidden=actions.hidden=false;clearArmed=false;text(clear,'清空');
  attr(el,'data-heat-panel','closed');paintInspection();paint();
  onAction('heat-record-refresh');if(returnFocus&&!el.hidden)history.focus({preventScroll:true});renderRecords();
 }
 function setRecordStatus(next){recordStatus=next;renderRecords();}
 function recordFieldsApplied(){
  return shown()&&panel==='closed'&&!inspection.active&&!inspection.returning&&
    Object.entries(fields).every(([k,v])=>{const raw=v.input.value;return raw!==''&&(k.startsWith('material')?raw===state.params[k]:Number(raw)===state.params[k]);});
 }
 function recordHudMatches(s){
  return state===s&&recordFieldsApplied()&&time.getAttribute('data-heat-time')===String(s.t)&&time.textContent===clock(s.t,s.limitSec,s.referenceTime)+' s'&&
    ['a','b'].every(k=>rows[k].meta.textContent===core.MATERIALS[s.params['material'+k.toUpperCase()]].label+' · '+cm(s.frame[k].xM)&&rows[k].sample.textContent===s.reading[k]+'°C'&&rows[k].row.getAttribute('data-heat-c')===String(s.frame[k].tempC)&&
    rows[k].row.getAttribute('data-heat-m')===String(s.frame[k].xM)&&rows[k].row.getAttribute('data-heat-threshold-status')===s.frame[k].status);
 }
 save.addEventListener('click',()=>{if(shown()&&!save.hidden&&!save.disabled)onAction('heat-record-save');});
 history.addEventListener('click',()=>{if(!shown()||history.hidden||history.disabled)return;panel='history';attr(el,'data-heat-panel','history');
  recordPanel.hidden=false;actions.hidden=readings.hidden=setup.hidden=true;clearArmed=false;text(clear,'清空');renderRecords();
  onAction('heat-record-refresh');returnButton.focus({preventScroll:true});});
 choose.addEventListener('change',()=>{clearArmed=false;text(clear,'清空');renderRecords();});
 clear.addEventListener('click',()=>{if(panel!=='history'||clear.disabled||!shown()||state.running)return;
  if(!clearArmed){clearArmed=true;text(clear,'确认清空');return;}clearArmed=false;text(clear,'清空');onAction('heat-record-clear');renderRecords();});
 repeat.addEventListener('click',()=>{
  if(panel!=='history'||!shown()||repeat.disabled)return;
  const row=recordStatus?.rows?.find(r=>String(r.id)===choose.value);
  if(!row||!(row.timeSec>state.t))return;
  hideJournal();onAction('heat-record-repeat',row.id);
  if(!el.hidden)run.focus({preventScroll:true});
 });
 returnButton.addEventListener('click',()=>hideJournal(true));
 actions.append(run,reset,tab,parameters,inspect,endView,save,history);el.append(readings,setup,actions,recordPanel);parent.append(el);

 function fieldText(k,p){
   if(k==='distA'||k==='distB')return cm(p[k]);
   if(k==='bathC'||k==='startC')return p[k]+'°C';
   return '';
 }
 function syncField(k,p){
   const {input,read}=fields[k];value(input,p[k]);
   if(read){const label=fieldText(k,p);text(read,label);attr(input,'aria-valuetext',label.replace(' cm',' 厘米').replace('°C',' 摄氏度'));}
 }
 function clock(t,limit,referenceTime){
   if(referenceTime===t)return String(Number(t.toFixed(3)));
   if(t>0&&t<.05)return '＜0.1';
   const v=t.toFixed(1);
   return t<limit&&Number(v)>=limit?'＜'+limit:v;
 }
 function canExchange(){
   return shown()&&panel==='probe'&&!state.running&&!state.error&&!inspection.returning&&
     state.params.materialA!==state.params.materialB&&Object.entries(fields).every(([k,v])=>{
       const raw=v.input.value;return raw!==''&&(k.startsWith('material')?raw===state.params[k]:Number(raw)===state.params[k]);
     });
 }
 function paintExchange(ready){
   // Reuse the existing restart slot only while the material/probe fields
   // are already open. Outside that context the original restart is intact.
   const context=panel==='probe',allowed=context&&canExchange();
   if(context&&!allowed&&d.activeElement===reset&&!el.hidden)parameters.focus({preventScroll:true});
   text(reset,context?'互换':'重来');attr(reset,'data-heat-action',context?'material-swap':'reset');
   attr(reset,'aria-label',context?'互换两轨材料，保留各测距，从共同初温重来':'从零秒重来，保留参数');
   reset.hidden=panel!=='closed'&&!allowed;reset.disabled=!ready||context&&!allowed;
 }
 function paint(sync=false){
   const p=state?.params,frame=state?.frame,ready=!!state;
   for(const [side,info] of Object.entries(rows)){
     if(!ready){
       text(info.meta,'—');text(info.sample,'—');
       for(const key of ['data-heat-m','data-heat-c','data-heat-threshold-status'])info.row.removeAttribute(key);
       continue;
     }
     const k=side.toUpperCase(),data=frame[side];
     const material=panel==='probe'?'':core.MATERIALS[p['material'+k]].label+' · ';
     text(info.meta,material+cm(data.xM));
     const shown=state.reading[side];
     text(info.sample,shown==='—'?shown:shown+'°C');
     attr(info.row,'data-heat-m',data.xM);attr(info.row,'data-heat-c',data.tempC);
     attr(info.row,'data-heat-threshold-status',data.status);
   }
   const paired=ready&&state.solution.sameDistance;
   text(pair,ready?(paired?'同距':'不同距'):'—');
   attr(pair,'data-heat-comparison',ready?(paired?'same':'different'):'');
   attr(pair,'aria-label',ready?(paired?'两轨同距，可以控制距离比较材料':'两轨不同距，不比较材料快慢'):'尚无距离读数');
   if(ready){
     attr(time,'data-heat-time',frame.t);text(time,clock(frame.t,state.limitSec,state.referenceTime)+' s');
     attr(time,'aria-label',state.referenceTime===frame.t?'已到同刻复测时间':'模拟时间');
     if(sync)for(const k of Object.keys(fields))syncField(k,p);
   }else{time.removeAttribute('data-heat-time');text(time,'—');}
   const rate=ready?state.speed:10;
   text(speed,rate+'×');attr(speed,'aria-label','播放速度：'+rate+' 倍');attr(speed,'aria-pressed',rate===10);
   if(ready&&state.done&&!el.hidden&&d.activeElement===run){
     const replacement=panel==='closed'?reset:parameters;
     replacement.focus({preventScroll:true});
   }
   text(run,!ready?'开始':state.done?'已完成':state.running?'暂停':frame.t>0?'继续':'开始');
   attr(run,'aria-pressed',ready&&state.running);run.disabled=!ready||state.done;
   parameters.disabled=speed.disabled=!ready;paintExchange(ready);
   for(const {input} of Object.values(fields))input.disabled=!ready;
   if(!endView.hidden)endView.disabled=inspection.returning||(!inspection.endActive&&(!inspection.endAvailable||state?.running));
   renderRecords();
 }
 function paintInspection(){
   const {available,active,returning}=inspection,hide=panel!=='closed'||!available;
   if(hide&&d.activeElement===inspect&&!el.hidden)parameters.focus({preventScroll:true});
   inspect.hidden=hide;
   text(inspect,active?'回原位':'近看');
   attr(inspect,'aria-label',active?'返回热传导台原位置':'近看同一台的两轨探夹');
   attr(inspect,'aria-pressed',active);
   endView.hidden=hide||!active;endView.disabled=returning||(!inspection.endActive&&(!inspection.endAvailable||state?.running));text(endView,inspection.endActive?'看双轨':'看端部');attr(endView,'aria-pressed',inspection.endActive);attr(endView,'aria-label',inspection.endActive?'回同一台双轨全景':'近看真实两轨冷端并选择原材料');
   if(returning)attr(inspect,'aria-disabled','true');else inspect.removeAttribute('aria-disabled');
   renderRecords();
 }
 function setInspection({available=false,active=false,returning=false,endAvailable=false,endActive=false}={}){
   inspection={available:available===true,active:available===true&&active===true,returning:available===true&&returning===true,endAvailable:endAvailable===true,endActive:endActive===true};
   paintInspection();
 }
 function shown(){return !el.hidden&&!!state;}
 function requestInspection(want){
   if(!shown()||!inspection.available||inspection.returning||inspection.active===want)return false;
   return onAction('inspect',want)===true;
 }
 function backInspection(){
   if(!shown()||!inspection.available||!inspection.active)return false;
   return inspection.returning||requestInspection(false);
 }
 function setPanel(next,moveFocus=false){
   if(panel==='history')hideJournal();
   const close=next==='closed',advanced=next==='conditions';
   const focus=d.activeElement;
   if(close&&moveFocus&&(setup.contains(focus)||focus===tab||focus===reset&&panel==='probe'||focus===fields.materialA.input||focus===fields.materialB.input))
     parameters.focus({preventScroll:true});
   panel=next;attr(el,'data-heat-panel',panel);
   fields.materialA.wrapper.hidden=fields.materialB.wrapper.hidden=panel!=='probe';
   if(close){setup.hidden=true;probe.hidden=false;conditions.hidden=true;}
   else{setup.hidden=false;probe.hidden=advanced;conditions.hidden=!advanced;}
   reset.hidden=!close;tab.hidden=close;
   text(parameters,close?'参数':'收起');attr(parameters,'aria-expanded',!close);
   text(tab,advanced?'探头':'条件');attr(tab,'aria-controls',advanced?probe.id:conditions.id);attr(tab,'aria-expanded',advanced);
   paintInspection();paint();
   onAction('heat-record-refresh');
   if(!close&&moveFocus)(advanced?fields.bathC.input:fields.distA.input).focus({preventScroll:true});
 }
 function takeInput(k){
   const {input,section}=fields[k];
   if(!shown()||panel!==section)return;
   const raw=input.value,original=state.params[k];
   let next=raw;
   if(k==='materialA'||k==='materialB'){
     if(!materialChoices.some(([value])=>value===raw)){syncField(k,state.params);return;}
   }else{
     next=raw===''?NaN:Number(raw);
     if(k==='targetC'){
       if(!core.TARGETS.includes(next)){syncField(k,state.params);return;}
     }else{
       const [lo,hi]=core.LIMITS[k],stride=(k==='distA'||k==='distB') ? .005 : 1,steps=(next-lo)/stride;
       if(!Number.isFinite(next)||next<lo||next>hi||Math.abs(steps-Math.round(steps))>1e-7){syncField(k,state.params);return;}
     }
   }
   if(next===original)return;
   // Keep the native input's exact decimal for the original validator.
   // Never turn a nearly-on-grid synthetic value into a different reading.
   onAction(k,raw);
   if(state)syncField(k,state.params);
 }
 for(const [k,{input}] of Object.entries(fields)){
   if(input.type==='range')input.addEventListener('input',()=>takeInput(k));
   input.addEventListener('change',()=>takeInput(k));
 }
 run.addEventListener('click',()=>{if(shown()&&!state.done)onAction('toggle');});
 reset.addEventListener('click',()=>{
   if(!shown()||reset.hidden||reset.disabled)return;
   if(panel==='closed')onAction('reset');
   else if(canExchange())onAction('material-swap',state);
 });
 speed.addEventListener('click',()=>{if(shown()&&panel==='conditions')onAction('speed');});
 inspect.addEventListener('click',()=>{if(!inspect.hidden)requestInspection(!inspection.active);});
 endView.addEventListener('click',()=>{if(shown()&&!endView.hidden&&!endView.disabled)onAction('heat-end-view');});
 function openMaterial(side){if(!['A','B'].includes(side)||!shown()||!inspection.active||panel!=='closed')return false;setPanel('probe');const input=fields['material'+side].input;if(input.disabled||fields['material'+side].wrapper.hidden)return false;input.focus({preventScroll:true});try{input.showPicker?.();}catch(_){}return true;}
 parameters.addEventListener('click',()=>{if(shown())setPanel(panel==='closed'?'probe':'closed',true);});
 tab.addEventListener('click',()=>{if(shown()&&panel!=='closed')setPanel(panel==='conditions'?'probe':'conditions',true);});
 el.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.key!=='Escape'||!shown())return;
   if(panel==='history'){e.preventDefault();e.stopPropagation();hideJournal(true);return;}
   if(panel!=='closed'||backInspection()){
     e.preventDefault();e.stopPropagation(); if(panel!=='closed')setPanel('closed',true);return;
   }
   if(typeof onExitFocus==='function'){e.preventDefault();e.stopPropagation();onExitFocus();}
 });
 el.addEventListener('focusout',e=>{if(panel==='history'&&e.relatedTarget&&!el.contains(e.relatedTarget))hideJournal();else if(panel!=='closed'&&e.relatedTarget&&!el.contains(e.relatedTarget))setPanel('closed');});

 function update(next){
   const {params:p,solution:q,frame,reading}=next||{};
   if(!q?.ok||!frame?.ok||!p||p!==q.params||!core.MATERIALS[p.materialA]||!core.MATERIALS[p.materialB]||
      typeof reading?.a!=='string'||typeof reading?.b!=='string'||frame.a?.xM!==p.distA||frame.b?.xM!==p.distB||
      !Number.isFinite(frame.t)||frame.t!==next.t||![1,10].includes(next.speed)||q.limitSec!==next.limitSec||typeof q.sameDistance!=='boolean'){
     state=null;paint();return false;
   }
   const sync=p!==state?.params;
   state=next;paint(sync);return true;
 }
 attr(el,'data-heat-panel','closed');paint();paintInspection();
 function setVisible(show){
   if(show){el.hidden=false;return;}
   if(el.contains(d.activeElement))onExitFocus?.();
   el.hidden=true;setPanel('closed');setInspection();
 }
 return Object.freeze({element:el,update,setVisible,setInspection,backInspection,openMaterial,setRecordStatus,recordFieldsApplied,recordHudMatches,recordHistoryOpen:()=>panel==='history'});
}
const api=Object.freeze({build});
if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRailControls=api;
})(globalThis);
