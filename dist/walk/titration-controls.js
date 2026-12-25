(function(g){
 'use strict';
 const region={'acid-excess':'酸过量','equivalence':'恰好等量','base-excess':'碱过量'};
 const color={off:'关闭',colorless:'无色',transition:'变色过渡',pink:'粉色'};
 function formatPH(q){
  const rounded=q.pH.toFixed(2);
  if(rounded==='7.00'&&q.status!=='equivalence')return q.status==='acid-excess'?'略低于 7':'略高于 7';
  const indicator=q.indicator;
  if(!indicator.enabled)return rounded;
  const [first,last]=indicator.transitionPH,start=rounded===first.toFixed(2);
  if(!start&&rounded!==last.toFixed(2))return rounded;
  const boundary=start?first:last,point=start?indicator.start:indicator.end;
  // At the model endpoints, exact volume and phase survive pH rounding.
  if(q.addedVolumeExact===point.exact)return rounded;
  const detail=q.pH.toFixed(3);
  if(detail!==boundary.toFixed(3))return detail;
  const below=start?indicator.phase==='colorless':indicator.phase!=='pink';
  return (below?'< ':'> ')+boundary;
 }
 function build({parent,onAction,onExitFocus,withMeniscus=false,withValve=false}){
  const doc=parent.ownerDocument,panel=doc.createElement('section');panel.hidden=true;panel.className='live-titration';
  panel.setAttribute('aria-label','酸碱滴定操作');
  const label=doc.createElement('label'),i=doc.createElement('input');label.textContent='累计加碱液 mL';
  i.type='number';i.min='0';i.max='60';i.step='any';i.inputMode='decimal';
  i.setAttribute('aria-label','累计加碱液，毫升');label.append(i);
  const result=doc.createElement('output');result.setAttribute('role','status');
  const scope=doc.createElement('small');scope.textContent='虚拟强酸强碱 · 酸 20 mL · 两液 0.05 mol/L';
  panel.append(label,result,scope);
  const tools=withValve?doc.createElement('div'):panel;if(withValve)tools.className='titration-physical-tools';
  const look=withMeniscus?doc.createElement('button'):null;
  if(look){
   look.type='button';look.className='titration-meniscus-view';look.hidden=true;look.textContent='平视刻度';
   look.setAttribute('aria-pressed','false');
   look.addEventListener('click',()=>{if(!look.hidden&&!look.disabled)onAction('titration-meniscus');});
   tools.append(look);
  }
  const valve=withValve?doc.createElement('button'):null;
  let valveOn=false,valveReady=false;const baseScope=scope.textContent;
  if(valve){valve.type='button';valve.className='titration-valve-view';valve.hidden=true;
   valve.setAttribute('aria-label','近看并操作滴定管旋塞');valve.setAttribute('aria-pressed','false');
   valve.title='按住阀柄或空格缓慢加液，松开停止。模拟速度，不代表真实流量。';
   valve.textContent='近看旋塞';valve.addEventListener('click',()=>{if(!valve.hidden&&!valve.disabled)onAction('titration-valve');});
   tools.append(valve);panel.append(tools);}
  function setValve(available,active=false){
   if(!valve||valveOn===active&&valveReady===available)return;valveOn=active;valveReady=available;
   scope.textContent=active?'按住阀柄或空格给液，松开即停 · 模拟慢速 0.5 mL/s':baseScope;tools.classList.toggle('operating',!!active);valve.setAttribute('aria-keyshortcuts','Space');valve.setAttribute('aria-label',active?'返回滴定台；按住阀柄或空格加液，松开停止':'近看并操作滴定管旋塞');valve.hidden=!available;valve.disabled=!available;
   const text=active?'返回滴定台':'近看旋塞',pressed=String(active);
   if(valve.textContent!==text)valve.textContent=text;
   if(valve.getAttribute('aria-pressed')!==pressed)valve.setAttribute('aria-pressed',pressed);
   if(look&&active){look.hidden=true;look.disabled=true;}
  }
  parent.append(panel);
  function setMeniscus(available,active=false){
   if(!look)return;if(valveOn){look.hidden=true;look.disabled=true;return;}
   if(!available&&doc.activeElement===look)onExitFocus?.();
   look.hidden=!available;look.disabled=!available;
   const text=active?'回到滴定台':'平视刻度',pressed=String(active);
   if(look.textContent!==text)look.textContent=text;
   if(look.getAttribute('aria-pressed')!==pressed)look.setAttribute('aria-pressed',pressed);
  }
  let appliedDose='',hasFeedback=false;
  i.addEventListener('change',()=>{if(i.value!==appliedDose)onAction('dose',i.value);});
  i.addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();onAction('dose',i.value);}
   else if(e.key==='Escape'){
    e.preventDefault();e.stopPropagation();
    // Focus transfer can synchronously fire change. Restore the exact applied
    // value before leaving the editor so an Escape cannot submit the draft.
    i.value=appliedDose;onExitFocus();
   }
  });
  return Object.freeze({element:panel,setMeniscus,setValve,setVisible(v){
   if(!v)setValve(false);
   if(!v)setMeniscus(false);
   // A rejected edit was already reverted to the accepted dose. Re-enter
   // the station with that dose's readout, not the previous visit's error.
   if(v&&panel.hidden&&hasFeedback)onAction('resume-readout');
   panel.hidden=!v;
  },update(state){
   appliedDose=String(state.dose);if(i.value!==appliedDose)i.value=appliedDose;
   hasFeedback=!!state.feedback;
   const q=state.solution,ph=formatPH(q);
   const text=state.feedback||'pH '+ph+' · '+region[q.status]+' · '+(q.indicator.enabled?'酚酞：'+color[q.indicator.phase]:'未启用酚酞');
   if(result.textContent!==text)result.textContent=text;
  }});
 }
 g.ScienceTitrationHallControls=Object.freeze({build});
})(globalThis);
