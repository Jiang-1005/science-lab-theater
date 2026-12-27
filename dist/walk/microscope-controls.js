(function(g){
 'use strict';
 function build({parent,onAction,onExitFocus,onOcular}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A microscope bench parent and action callback are required');
  const d=parent.ownerDocument, el=d.createElement('section');el.className='micro-bench-controls';el.hidden=true;el.setAttribute('aria-label','显微镜操作');
  function group(name,cls){const x=d.createElement('div');x.className=cls;x.setAttribute('role','group');x.setAttribute('aria-label',name);return x;}
  function button(p,caption,label,type,value) {
   const b=d.createElement('button');b.type='button';b.textContent=caption;b.setAttribute('aria-label',label);b.addEventListener('click',()=>{if(!b.disabled&&type!=='ocular')onAction(type,value);});p.append(b);return b;
  }
  const objectives=group('物镜倍率','micro-bench-objectives');
  const opts=[4,10,40].map(n=>[n,button(objectives,n+'×',n+'倍物镜','objective',n)]);
  const readout=d.createElement('dl');readout.className='micro-bench-reading';
  const label=d.createElement('dt'),value=d.createElement('dd');label.textContent='调焦位置';value.textContent='—';readout.append(label,value);
  const focus=group('调焦','micro-bench-focus');
  const coarse=[button(focus,'粗调 −','粗调焦减20微米','focusBy',-20)];
  button(focus,'细调 −','细调焦减2微米','focusBy',-2);
  button(focus,'细调 ＋','细调焦加2微米','focusBy',2);
  coarse.push(button(focus,'粗调 ＋','粗调焦加20微米','focusBy',20));
  const ocular=typeof onOcular==='function'?button(readout,'看目镜','显示或收起目镜视野','ocular'):null;
  if(ocular){ocular.addEventListener('click',onOcular);ocular.dataset.ocular='true';ocular.setAttribute('aria-pressed','false');}
  let illumination=null,lightInput=null,lightReadout=null;
  if(ocular){
   illumination=d.createElement('label');illumination.className='micro-bench-illumination';illumination.hidden=true;
   const name=d.createElement('span');name.textContent='照明';
   lightReadout=d.createElement('output');lightReadout.setAttribute('aria-hidden','true');
   lightInput=d.createElement('input');lightInput.type='range';lightInput.min='0';lightInput.max='100';lightInput.step='1';
   lightInput.setAttribute('aria-label','显微镜照明');
   lightInput.addEventListener('input',()=>{
    const raw=lightInput.value,n=Number(raw);
    if(!illumination.hidden&&raw!==''&&Number.isInteger(n)&&n>=0&&n<=100)onAction('light',n);
   });
   illumination.append(name,lightInput,lightReadout);
  }
  function setOcularVisible(open){
   if(!ocular)return;
   ocular.setAttribute('aria-pressed',String(open));
   if(!open&&d.activeElement===lightInput)ocular.focus({preventScroll:true});
   illumination.hidden=!open;
  }
  const lower=d.createElement('div');lower.className='micro-bench-lower';lower.append(focus);
  const exitFocus=typeof onExitFocus==='function'?()=>{
   slide?.cancelDrag?.();
   onExitFocus();
  }:undefined;
  const slide=g.ScienceMicroscopeSlideControl?.build({parent:lower,onAction,onExitFocus:exitFocus});
  el.append(objectives,readout,lower);if(illumination)el.append(illumination);parent.append(el);
  el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&exitFocus){e.preventDefault();e.stopPropagation();exitFocus();}});
  function update(s={}){
   slide?.update(s);
   if(lightInput&&Number.isFinite(s.light)){
    const v=String(s.light),label=v+'%';
    if(lightInput.value!==v)lightInput.value=v;
    if(lightReadout.textContent!==label){lightReadout.textContent=label;lightInput.setAttribute('aria-valuetext',label);}
   }
   for(const [n,b] of opts){const active=String(s.objective===n);if(b.getAttribute('aria-pressed')!==active)b.setAttribute('aria-pressed',active);}
   for(const b of coarse){if(s.objective===40&&d.activeElement===b)opts[2][1].focus({preventScroll:true});b.disabled=s.objective===40;}
   const prompt=s.error?.field==='specimen'&&s.error.code==='use-low-power-for-exchange'?'先换4×':'调焦位置';
   if(label.textContent!==prompt)label.textContent=prompt;
   const n=s.z,txt=Number.isFinite(n)?(n>0?'+':'')+n+' μm':'—';if(value.textContent!==txt)value.textContent=txt;
  }
  update();
  return {element:el,ocular,update,setOcularVisible,setVisible(v){
   if(!v){
    // The same control survives leave/re-entry. A hidden slide button
    // must neither retain a pointer nor change the retained specimen.
    slide?.cancelDrag?.();
    if(!el.hidden&&el.contains(d.activeElement)&&exitFocus)onExitFocus();
   }
   el.hidden=!v;
  }};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMicroscopeControls=api;
})(globalThis);
