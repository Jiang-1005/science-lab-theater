/* Native optics dock: display and input only; the caller owns the lens session. */
(function(g){
 'use strict';
 const limits=['u','s','f','h'], labels={u:'物距',s:'光屏',f:'焦距',h:'物高'};
 function lensReadings({light,theory,receiver}){
  if(!light||!theory||!receiver)return ['理论像：—','屏：—'];
  const kind=theory.kind==='real'?'倒立实像':theory.kind==='virtual'?'正立虚像':'';
  return ['理论像：'+theory.positionText+(kind?' · '+kind+' '+theory.magnificationText:''),
          '屏：'+receiver.label];
 }
 function build({parent,onAction,onExitFocus,rules=g.ImagingParameters,withScreenView=false,withRecords=false}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function'||typeof rules?.validate!=='function')
   throw new TypeError('Lens controls require a parent, action callback and ImagingParameters');
  const d=parent.ownerDocument;
  function node(tag,cls,text){const e=d.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
  function btn(text){const e=node('button','',text);e.type='button';return e;}
  const el=node('section','lens-hall-controls');
  el.hidden=true;el.setAttribute('aria-label','凸透镜成像操作');
  const live=node('div','lens-hall-live'),setup=node('form','lens-hall-setup'),footer=node('div','lens-hall-footer');
  setup.hidden=true;setup.id='lens-hall-setup';setup.setAttribute('novalidate','');
  const lamp=btn('光路：关');lamp.setAttribute('aria-label','光路');lamp.setAttribute('aria-pressed','false');
  const parameters=btn('参数');parameters.className='lens-hall-parameters';parameters.setAttribute('aria-expanded','false');parameters.setAttribute('aria-controls',setup.id);
  parameters.setAttribute('aria-label','自由参数：焦距与物高');
  const apply=btn('应用');apply.type='submit';
  const aux=node('div','lens-hall-aux'),guides=btn('辅助线'),align=btn('对准像面');
  aux.setAttribute('role','group');aux.setAttribute('aria-label','观察辅助');
  aux.append(guides,align);
  const reset=btn('复位');reset.className='lens-hall-reset';reset.setAttribute('aria-label','恢复课堂预设');
  const view=withScreenView?btn('看光屏'):null;
  if(view){view.className='lens-hall-screen-view';view.hidden=true;}
  const output=node('output','lens-hall-results'),a=node('span'),b=node('span');
  output.id='lens-hall-results';output.setAttribute('role','status');output.setAttribute('aria-atomic','true');output.append(a,b);
  const inputs={},dirty=new Set();
  const journal=withRecords?node('section','lens-hall-journal'):null,
    record=journal?btn('记一次'):null,showRecords=journal?btn('记录 0'):null,
    history=journal?node('div','lens-hall-history'):null,rows=history?node('div','lens-hall-record-rows'):null,
    clear=history?btn('清空记录'):null;
  let recordReady=false,recordAuthority=null,recordIntent=null,stored=Object.freeze([]),historyOpen=false,clearConfirm=false,recordMessage='';
  function clearEligible(){return !!journal&&!el.hidden&&setup.hidden&&!viewActive&&historyOpen&&clearConfirm&&!!stored.length&&!d.hidden;}
  function recordEligible(){return !!journal&&!el.hidden&&setup.hidden&&!viewActive&&!historyOpen&&dirty.size===0&&!issue&&!state.error&&state.light===true&&recordReady&&!!recordAuthority;}
  function paintRecord(){if(!journal)return;
   journal.hidden=el.hidden||!setup.hidden||viewActive;
   history.hidden=!historyOpen;
   record.disabled=!recordEligible();
   setText(record,record.disabled?'记一次':recordMessage.startsWith('已记录一组')?'已记录':recordMessage.includes('已记录')?'已记录过':recordMessage.includes('已满')?'记录已满':recordMessage?'暂不能记':'记一次');
   record.title=recordMessage||(!state.light?'请先点亮光路':dirty.size||issue?'请先应用合法参数':record.disabled?'等待已呈现的光具座':'保存当前模型计算示意');
   setText(showRecords,'记录 '+stored.length);
   showRecords.setAttribute('aria-expanded',String(historyOpen));
   clear.disabled=stored.length===0;setText(clear,clearConfirm?'确认清空':'清空记录');
  }
  function paintRows(){if(!rows)return;rows.replaceChildren();
   for(const q of stored){const line=node('p','lens-record-row');line.textContent='u '+q.u+' · s '+q.s+' · f '+q.f+' · h '+q.h+' cm ｜ '+q.position+'，'+q.property+'；'+q.seen;rows.append(line);}
   if(!stored.length)rows.append(node('p','','暂无对照记录'));
  }
  const plainRecord=e=>!!e&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
  function invalidateRecordIntent(){if(recordIntent)recordIntent.invalid=true;}
  function armRecord(e,source){
   const ok=recordEligible()&&plainRecord(e)&&!e.repeat&&Number.isFinite(e.timeStamp)&&
    (source==='key'||e.isPrimary===true&&e.button===0&&e.buttons===1&&Number.isFinite(e.pointerId)&&['mouse','touch','pen'].includes(e.pointerType));
   recordIntent={source,invalid:!ok,authority:recordAuthority,state,stamp:e.timeStamp,id:e.pointerId,type:e.pointerType,key:e.key,released:source==='key'&&e.key==='Enter'};
  }
  function releaseRecord(e,source){
   const i=recordIntent;if(!i||i.source!==source)return;
   if(i.invalid||!plainRecord(e)||!Number.isFinite(e.timeStamp)||e.timeStamp<i.stamp||
    (source==='pointer'?e.pointerId!==i.id||e.pointerType!==i.type||e.isPrimary!==true||e.button!==0||e.buttons!==0:e.key!==i.key)){i.invalid=true;return;}
   i.released=true;i.stamp=e.timeStamp;
  }
  function authorizedRecord(e){
   const i=recordIntent;recordIntent=null;if(!plainRecord(e)||!recordEligible())return false;
   if(!i)return e.detail===0;
   if(i.invalid||!i.released||i.authority!==recordAuthority||i.state!==state||!Number.isFinite(e.timeStamp)||e.timeStamp<i.stamp)return false;
   if(i.source==='key')return e.detail===0;
   return e.detail>0&&(!Number.isFinite(e.pointerId)||e.pointerId<0||e.pointerId===i.id)&&(!e.pointerType||e.pointerType===i.type);
  }
  if(journal){journal.setAttribute('aria-label','模型对照记录');record.setAttribute('aria-label','记一次模型观察');history.append(rows,clear);journal.append(record,showRecords,history);
   record.addEventListener('pointerdown',e=>armRecord(e,'pointer'));record.addEventListener('pointerup',e=>releaseRecord(e,'pointer'));
   record.addEventListener('pointercancel',invalidateRecordIntent);record.addEventListener('lostpointercapture',()=>{if(recordIntent&&!recordIntent.released)invalidateRecordIntent();});
   record.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')armRecord(e,'key');});record.addEventListener('keyup',e=>{if(e.key===' ')releaseRecord(e,'key');});
   record.addEventListener('blur',invalidateRecordIntent);
   record.onclick=e=>{if(!authorizedRecord(e))return;const result=onAction('lens-record',recordAuthority);recordMessage=result?.message||'';paintRecord();};
   showRecords.onclick=()=>{invalidateRecordIntent();historyOpen=!historyOpen;clearConfirm=false;recordMessage='';paintRecord();};
   clear.onclick=()=>{if(!historyOpen||!stored.length||el.hidden||d.hidden)return;if(!clearConfirm){clearConfirm=true;paintRecord();return;}if(clearEligible())onAction('lens-clear-records');clearConfirm=false;paintRecord();};
  }
  let state={params:rules.defaults,light:false},issue=null,viewReady=false,viewActive=false;
  function write(field){const i=inputs[field],v=String(state.params[field]);if(i.value!==v)i.value=v;dirty.delete(field);}
  function setText(n,v){if(n.textContent!==v)n.textContent=v;}
  const canAlign=()=>state.light===true&&state.receiver?.canAlign===true;
  function paint(){
   const failure=issue?.message||(typeof state.error==='string'?state.error:state.error?.message);
   const [first,second]=failure?[failure,'']:lensReadings(state);
   setText(a,first);setText(b,second);setText(lamp,state.light?'光路：开':'光路：关');
   lamp.setAttribute('aria-pressed',String(!!state.light));
   const lit=state.light===true;
   if(view&&lit)el.setAttribute('data-lens-optical-light','');
   else if(view)el.removeAttribute('data-lens-optical-light');
   guides.setAttribute('aria-pressed',String(state.guides===true));
   guides.setAttribute('aria-label',lit?'辅助线':'辅助线，点亮光路后可见');
   guides.title=lit?'':'点亮光路后可见';
   align.disabled=!canAlign();
   const reason=!lit?'请先点亮光路':align.disabled?'导轨内没有实像面':'';
   align.setAttribute('aria-label',reason?'对准像面，'+reason:'对准像面');
   align.title=reason||'按已应用的参数移动光屏';paintRecord();
  }
  function mark(next){
   if(issue?.field&&inputs[issue.field]){
    const old=inputs[issue.field];old.removeAttribute('aria-invalid');old.removeAttribute('aria-describedby');
   }
   issue=next;
   if(next?.field&&inputs[next.field]){
    const i=inputs[next.field];i.setAttribute('aria-invalid','true');i.setAttribute('aria-describedby',output.id);
   }
   paint();
  }
  function commit(k){
   const q=rules.validate({...state.params,[k]:inputs[k].value});
   if(!q.ok){mark(q);return;}
   if(issue?.field&&issue.field!==k)write(issue.field);
   const value=q.params[k];
   dirty.delete(k);inputs[k].value=String(value);mark(null);
   if(value!==state.params[k])onAction(k,value);
  }
  function showSetup(open,returnFocus=false){
   invalidateRecordIntent();
   if(!open&&returnFocus&&setup.contains(d.activeElement))parameters.focus({preventScroll:true});
   if(open&&viewActive)onAction('lens-stop-screen');if(open){historyOpen=false;clearConfirm=false;}
   if(open){write('u');write('s');}
   write('f');write('h');mark(null);
   setup.hidden=!open;live.hidden=open;parameters.setAttribute('aria-expanded',String(open));
   paintScreenView();paintRecord();
  }
  function escape(e){
   if(e.key!=='Escape'||e.defaultPrevented)return false;
   e.preventDefault();e.stopPropagation();return true;
  }
  function field(k){
   const spec=rules.limits[k],label=node('label'),caption=node('span','',labels[k]+' cm'),i=node('input');
   inputs[k]=i;i.type='number';i.min=String(spec.min);i.max=String(spec.max);
   i.step=String(spec.step);i.inputMode='decimal';i.setAttribute('aria-label',spec.label+'，厘米');
   i.setAttribute('data-lens-field',k);write(k);
   i.addEventListener('input',()=>{invalidateRecordIntent();dirty.add(k);if(issue?.field===k)mark(null);paintRecord();});
   if(k==='u'||k==='s'){
    i.addEventListener('change',()=>commit(k));
    i.addEventListener('keydown',e=>{
     if(escape(e)){write(k);mark(null);onExitFocus?.();}
     else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();commit(k);}
    });
   }
   label.append(caption,i);return label;
  }
  live.append(lamp,field('u'),field('s'));
  setup.append(field('f'),field('h'),apply,aux);footer.append(output,parameters);if(view)footer.append(view);
  el.append(live,footer,setup,reset);if(journal)el.append(journal);parent.append(el);
  function paintScreenView(){
   if(!view)return;
   const show=!el.hidden&&setup.hidden&&(viewReady||viewActive);
   if(!show&&!view.hidden&&d.activeElement===view)onExitFocus?.();
   view.hidden=!show;
   setText(view,viewActive?'回原台':'看光屏');
   view.setAttribute('aria-pressed',String(viewActive));
  }
  if(view)view.addEventListener('click',()=>{
   if(!view.hidden&&setup.hidden&&(viewReady||viewActive))onAction('lens-screen-view');
  });
  guides.addEventListener('click',()=>{if(!el.hidden&&!setup.hidden)onAction('guides',state.guides!==true);});
  align.addEventListener('click',()=>{if(!el.hidden&&!setup.hidden&&canAlign())onAction('align');});
  reset.addEventListener('click',()=>{for(const k of limits)write(k);mark(null);onAction('reset');if(!setup.hidden)showSetup(false,true);});
  lamp.addEventListener('click',()=>onAction('light',!state.light));
  parameters.addEventListener('click',()=>showSetup(setup.hidden,true));
  setup.addEventListener('keydown',e=>{if(escape(e))showSetup(false,true);});
  setup.addEventListener('submit',e=>{
   e.preventDefault();
   const r=rules.validate({...state.params,f:inputs.f.value,h:inputs.h.value});
   if(!r.ok){mark(r);inputs[r.field]?.focus({preventScroll:true});return;}
   const {f,h}=r.params;
   if(f!==state.params.f||h!==state.params.h){
    onAction('parameters',{f,h});
    if(state.params.f!==f||state.params.h!==h){mark({message:state.error?.message||'参数未应用。'});return;}
   }
   showSetup(false,true);
  });
  el.addEventListener('focusout',e=>{if(!setup.hidden&&e.relatedTarget&&!el.contains(e.relatedTarget))showSetup(false);});
  function update(next){
   const before=state;
   if(before!==next){invalidateRecordIntent();recordReady=false;recordAuthority=null;recordMessage='';}state=next;
   for(const k of limits)if(!dirty.has(k)||before.params[k]!==next.params[k])write(k);
   paint();
  }
  paint();
  return {element:el,update,setVisible(v){
   if(!v){invalidateRecordIntent();recordReady=false;recordAuthority=null;historyOpen=false;clearConfirm=false;write('u');write('s');showSetup(false);}
   el.hidden=!v;paintScreenView();paintRecord();
  },...(view?{setScreenObservation(available,active){
   viewReady=available===true;viewActive=active===true;if(viewActive){invalidateRecordIntent();recordAuthority=null;recordReady=false;historyOpen=false;clearConfirm=false;}paintScreenView();paintRecord();
  }}:{}),...(journal?{recordEligible,clearEligible,cancelClear(){clearConfirm=false;paintRecord();},setRecordStatus(ready,items=stored,authority=null){if(!ready||authority!==recordAuthority)invalidateRecordIntent();recordReady=ready===true&&!!authority;recordAuthority=recordReady?authority:null;if(items!==stored){stored=items;paintRows();}paintRecord();}}:{})};
 }
 const api=Object.freeze({build});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLensHallControls=api;
})(globalThis);
