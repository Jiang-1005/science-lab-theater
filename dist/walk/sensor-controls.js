(function(g){
 'use strict';
 let limitNotes=0;
 function build({parent,onAction,onExitFocus,reader=false}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A sensor bench parent and action callback are required');
  const d=parent.ownerDocument,el=d.createElement('section');el.className='sensor-bench-controls';el.hidden=true;el.setAttribute('aria-label','模拟样本送达');
  const reads=d.createElement('dl');reads.className='sensor-bench-readouts';
  function read(title){const item=d.createElement('div'),dt=d.createElement('dt'),dd=d.createElement('dd');dt.textContent=title;dd.textContent='—';item.append(dt,dd);reads.append(item);return dd;}
  const latest=read('已收最新'),arrived=read('最后到达');
  const actions=d.createElement('div');actions.className='sensor-bench-actions';
  actions.setAttribute('role','group');actions.setAttribute('aria-label','固定模拟样本');
  const ids=['A','B','C'];
  const status=d.createElement('p');status.className='sensor-bench-sr-only';status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
  const limit=d.createElement('small');limit.id='sensor-repeat-limit-'+(++limitNotes);
  limit.className='sensor-bench-limit';limit.hidden=true;
  let busy=false,lastReceipt=null;
  const lockedRetries=new Set();
  const buttons=ids.map(id=>{
   const b=d.createElement('button');b.type='button';b.textContent=id;b.setAttribute('aria-label','送达模拟样本 '+id);b.setAttribute('aria-disabled','false');
   b.addEventListener('click',()=>{if(!busy&&!lockedRetries.has(id))onAction('press',id);});actions.append(b);return b;
  });
  const reset=d.createElement('button');reset.type='button';reset.className='sensor-bench-reset';reset.textContent='复位';
  reset.setAttribute('aria-label','复位本轮模拟样本');
  reset.addEventListener('click',()=>onAction('reset'));actions.append(reset);
  const near=reader?d.createElement('button'):null;
  if(near){
   near.type='button';near.hidden=true;near.textContent='看屏';
   near.setAttribute('aria-label','近看同一台的接收屏');
   near.addEventListener('click',()=>{if(!near.hidden&&!near.disabled)onAction('sensor-read-lcd');});
   actions.append(near);
  }
  function change(node,key,value){if(node.getAttribute(key)!==value)node.setAttribute(key,value);}
  function render(node,sample,duplicate=false){
   const valid=ids.includes(sample?.id)&&Number.isFinite(sample.value)&&sample.unit==='°C';
   const value=valid?sample.id+' '+sample.value.toFixed(1)+' °C':'—';
   const repeated=valid&&duplicate,visible=value+(repeated?' · 重到':'');
   if(node.textContent!==visible)node.textContent=visible;
   const spoken=(valid?'样本 '+value:'尚无样本')+(repeated?'，重到':'');
   change(node,'aria-label',spoken);node.title=spoken;
   return value;
  }
  function update(s={}){
   busy=s.busy===true;
   const receipt=s.lastReceipt,duplicate=receipt?.duplicate===true&&receipt.id===s.lastArrived?.id;
   const reason=s.resendBlockedReason||'';
   const limitText=!reason?'':s.pending?.length?'重送已达上限，未到样本仍可送达。':'本轮收据已满，复位后可再试。';
   const newLimit=limitText!==limit.textContent;
   if(newLimit)limit.textContent=limitText;
   limit.hidden=!reason;
   const latestValue=render(latest,s.latest),arrivedValue=render(arrived,s.lastArrived,duplicate);
   if(s.reset===true)status.textContent='已复位，可以重新送达样本。';
   else if(receipt&&receipt!==lastReceipt&&s.latest&&s.lastArrived)
    status.textContent='已收最新 '+latestValue+'；最后到达 '+arrivedValue+(duplicate?'，重到。':'。')+(newLimit?limitText:'');
   else if(!receipt&&lastReceipt)status.textContent='';
   lastReceipt=receipt||null;
   lockedRetries.clear();
   for(const [i,b] of buttons.entries()){
    const id=ids[i],received=Array.isArray(s.received)&&s.received.includes(id);
    const caption=received?'重送 '+id:id;
    if(b.textContent!==caption)b.textContent=caption;
    const blocked=received&&!!reason;
    if(blocked){lockedRetries.add(id);change(b,'aria-describedby',limit.id);}
    else if(b.getAttribute('aria-describedby'))b.removeAttribute('aria-describedby');
    b.title=blocked?reason:'';
    change(b,'aria-label',(received?'重送':'送达')+'模拟样本 '+id);
    change(b,'aria-disabled',String(busy||blocked));
   }
  }
  el.append(reads,actions,status,limit);parent.append(el);
  el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&typeof onExitFocus==='function'){e.preventDefault();e.stopPropagation();onExitFocus();}});
  return {element:el,update,...(near?{setReaderView(fit,active){
    const hidden=!fit&&!active;
    if(hidden&&!near.hidden&&d.activeElement===near&&typeof onExitFocus==='function')onExitFocus();
    near.hidden=hidden;near.textContent=active?'回原位':'看屏';
    change(near,'aria-label',active?'返回信息馆原台':'近看同一台的接收屏');
    change(near,'aria-pressed',String(!!active));
   }}:{}),
   setVisible(v){if(!v&&!el.hidden&&el.contains(d.activeElement)&&typeof onExitFocus==='function')onExitFocus();el.hidden=!v;}};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSensorControls=api;
})(globalThis);
