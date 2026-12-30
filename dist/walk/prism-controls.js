(function(g){
 'use strict';
 function build({parent,onAction,onReceiverReturn}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A prism bench control parent and action callback are required');
  const d=parent.ownerDocument,el=d.createElement('section');el.className='prism-bench-controls';el.hidden=true;el.setAttribute('aria-label','三棱镜操作');
  const metrics=d.createElement('dl');metrics.className='prism-bench-metrics';
  function metric(label){const group=d.createElement('div'),name=d.createElement('dt'),data=d.createElement('dd');name.textContent=label;data.textContent='—';group.append(name,data);metrics.append(group);return data;}
  const red=metric('红光落点'),violet=metric('紫光落点');
  const row=d.createElement('div');row.className='prism-bench-inputs';
  function range(name,action,min,max,step,start,unit){
   const label=d.createElement('label'), caption=d.createElement('span'), value=d.createElement('span'), input=d.createElement('input');
   caption.className='prism-bench-caption';caption.textContent=name;value.className='prism-bench-value';value.setAttribute('aria-hidden','true');
   input.type='range';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(start);input.setAttribute('aria-label',name);
   input.addEventListener('input',()=>{const n=Number(input.value);if(Number.isFinite(n)&&n>=min&&n<=max)onAction(action,n);});
   label.append(caption,value,input);row.append(label);
   function display(n){if(!Number.isFinite(n))return;const s=String(n),t=s+unit;if(input.value!==s)input.value=s;if(value.textContent!==t){value.textContent=t;input.setAttribute('aria-valuetext',t);}}
   display(start);return display;
  }
  const incidence=range('入射角','incidence',56,72,1,57,'°');
  const screen=range('光屏偏移','screen',-30,90,1,0,' mm');
  const reset=d.createElement('button');reset.type='button';reset.className='prism-bench-reset';reset.textContent='复位';reset.setAttribute('aria-label','复位三棱镜');reset.addEventListener('click',()=>onAction('reset'));
  el.append(metrics,reset,row);
  const receiver=typeof onReceiverReturn==='function'?d.createElement('button'):null;
  if(receiver){
   receiver.type='button';receiver.className='prism-bench-receiver';receiver.hidden=true;
   receiver.addEventListener('click',()=>onAction('prism-receiver'));
   el.append(receiver);
  }
  const tools=d.createElement('div');tools.className='prism-bench-tools';
  const spectrum=d.createElement('button');spectrum.type='button';spectrum.className='prism-bench-spectrum';spectrum.textContent='红紫对照';spectrum.setAttribute('aria-label','仅显示红光和紫光');spectrum.setAttribute('aria-pressed','false');spectrum.disabled=true;
  let spectrumMode=null;
  spectrum.addEventListener('click',()=>{if(!el.hidden&&!spectrum.disabled&&spectrumMode)onAction('mode',spectrumMode==='pair'?'white':'pair');});
  tools.append(spectrum);el.append(tools);parent.append(el);
  const noPoint=Object.freeze({'off-screen':'未落屏','screen-parallel':'平行光屏','screen-behind':'无法到屏','screen-edge':'屏边待定',tir:'全反射',grazing:'掠射'});
  function setMetric(target,n,status){
   const text=Number.isFinite(n)?n.toFixed(2)+' mm':noPoint[status]??'—';
   if(target.textContent!==text)target.textContent=text;
  }
  function update(s={}){incidence(s.incidence);screen(s.screenShift);setMetric(red,s.redMM,s.redStatus);setMetric(violet,s.violetMM,s.violetStatus);
   spectrumMode=s.mode==='white'||s.mode==='pair'?s.mode:null;
   spectrum.disabled=!spectrumMode;spectrum.setAttribute('aria-pressed',String(spectrumMode==='pair'));spectrum.title=spectrumMode==='pair'?'当前仅显示红光和紫光，点此恢复全谱。':'保留原入射角和屏距，仅显示红光和紫光。';}
  let allowed=false,looking=false;
  function reflectReceiver(){
   if(!receiver)return;
   const show=!el.hidden&&(allowed||looking);
   if(!show&&d.activeElement===receiver)onReceiverReturn();
   receiver.hidden=!show;
   if(show)el.setAttribute('data-prism-receiver','');else el.removeAttribute('data-prism-receiver');
   const title=looking?'回原台':'看光屏';
   if(receiver.textContent!==title)receiver.textContent=title;
   receiver.setAttribute('aria-label',looking?'返回同一棱镜台的原操作视角':'近看这个棱镜的原实体光屏');
   receiver.setAttribute('aria-pressed',String(looking));
  }
  return {element:el,toolsHost:tools,update,setVisible(v){el.hidden=!v;reflectReceiver();},
   ...(receiver&&{setReceiverObservation(available,active){allowed=available;looking=active;reflectReceiver();}})};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePrismControls=api;
})(globalThis);
