(function(g){
 'use strict';
 function build({parent,onAction,onExitFocus,withPaper=false,inspectionHost}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A separation bench parent and action callback are required');
  const d=parent.ownerDocument, el=d.createElement('section');el.className='filter-bench-controls';el.hidden=true;
  el.setAttribute('aria-label','过滤实验操作');
  const inspection=inspectionHost?.ownerDocument===d?d.createElement('button'):null;
  let canLook=false,looking=false;
  if(inspection){
   inspection.type='button';inspection.className='filter-bench-inspect';inspection.hidden=true;
   inspection.addEventListener('pointerdown',e=>e.stopPropagation());
   inspection.addEventListener('click',()=>onAction('filter-look'));
   inspectionHost.append(inspection);
  }
  function refreshLook(){
   if(!inspection)return;
   const hide=el.hidden||(!looking&&!canLook);
   if(hide&&!inspection.hidden&&d.activeElement===inspection)onExitFocus?.();
   inspection.hidden=hide;
   const label=looking?'回台前':'看滤纸';
   if(inspection.textContent!==label)inspection.textContent=label;
   inspection.setAttribute('aria-label',looking?'返回同一过滤台的原操作视角':'近看同台滤纸内的截留物');
   inspection.setAttribute('aria-pressed',String(looking));
  }
  const readouts=d.createElement('dl');readouts.className='filter-bench-readouts';
  function reading(label,fullLabel=label){const cell=d.createElement('div'),title=d.createElement('dt'),value=d.createElement('dd');title.textContent=label;title.setAttribute('aria-label',fullLabel);value.textContent='—';cell.append(title,value);readouts.append(cell);return value;}
  const held=reading('截留矿物','滤纸截留的矿物质量'),passed=reading('透过矿物','进入滤液的矿物质量'),salt=reading('溶解盐','滤液中溶解盐');
  const inputs=d.createElement('div');inputs.className='filter-bench-inputs';
  function range(title,action,min,max,step,start,unit,format,position=n=>n){
   const label=d.createElement('label'),name=d.createElement('span'),value=d.createElement('span'),input=d.createElement('input');
   name.textContent=title;value.className='filter-bench-value';value.setAttribute('aria-hidden','true');
   input.type='range';input.min=''+min;input.max=''+max;input.step=''+step;input.value=''+start;input.setAttribute('aria-label',title);
   input.addEventListener('input',()=>{const n=Number(input.value);if(Number.isFinite(n)&&n>=min&&n<=max)onAction(action,n);});
   label.append(name,value,input);inputs.append(label);
   function reflect(n){if(!Number.isFinite(n))return;const mark=position(n);if(Number(input.value)!==mark)input.value=''+mark;const text=format(n)+unit;if(value.textContent!==text){value.textContent=text;input.setAttribute('aria-valuetext',text);}}
   reflect(start);return reflect;
  }
  const pores=d.createElement('fieldset');pores.className='filter-bench-pores';
  const cap=d.createElement('legend');cap.textContent='理想孔径 (mm)';pores.append(cap);
  let maySwap=false;
  const presets=['0.02','0.10'];
  const buttons=presets.map(value=>{
   const b=d.createElement('button');b.type='button';b.textContent=value;
   b.setAttribute('aria-label',value+' 毫米理想孔径');b.setAttribute('aria-pressed','false');
   b.addEventListener('click',()=>onAction(withPaper&&maySwap?'paper':'pore',value));pores.append(b);return b;
  });
  inputs.append(pores);
  function pore(value){for(const [i,b] of buttons.entries()){const pressed=String(value!=null&&Number(value)===Number(presets[i]));if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);}}
  pore('0.10');
  const progressStop=n=>n===0?0:n===100?100:Math.min(99,Math.max(1,Math.round(n)));
  const progressText=n=>n>0&&n<1?'<1':n>99&&n<100?'>99':String(progressStop(n));
  const progress=range('转移进度','progress',0,100,1,0,'%',progressText,progressStop);
  const reset=d.createElement('button');reset.type='button';reset.className='filter-bench-reset';reset.textContent='复位';reset.setAttribute('aria-label','复位过滤实验');reset.addEventListener('click',()=>onAction('reset'));
  const commands=d.createElement('div');commands.className='filter-bench-commands';
  const play=d.createElement('button');play.type='button';play.className='filter-bench-play';play.textContent='开始';
  play.setAttribute('aria-label','开始模拟过滤');play.addEventListener('click',()=>onAction('toggle'));
  commands.append(play,reset);el.append(readouts,commands,inputs);parent.append(el);
  if(typeof onExitFocus==='function')el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();onExitFocus();}});
  const render=(node,n)=>{const text=!Number.isFinite(n)?'—':n>0&&n<.01?'<0.01 g':n.toFixed(2)+' g';if(node.textContent!==text)node.textContent=text;};
  function update(s={},paper){
   pore(s.pore);progress(s.progress);render(held,s.filter?.mineral);render(passed,s.filtrate?.mineral);render(salt,s.filtrate?.containsLiquid===true?s.filtrate?.salt:null);
   maySwap=withPaper&&s.paperExchangeAllowed===true;
   if(withPaper){
    const comparing=paper?.counterfactual===true&&Number.isFinite(paper.installedPore);
    const showCompare=comparing&&(s.running===true||s.progressExact==='100');
    const contrast=showCompare&&(s.pore<paper.installedPore?'细纸对照·已装粗纸 (mm)':'粗纸对照·已装细纸 (mm)');
    const label=maySwap?'换干滤纸 (mm)':contrast||'同进度对照 (mm)';
    if(cap.textContent!==label)cap.textContent=label;
    // Paused, the pressed option is a model comparison, not the seated
    // paper. Name those two roles in the existing buttons, not a new row.
    for(const [i,b] of buttons.entries()){
     const value=presets[i],installed=Number(value)===paper?.installedPore;
     const role=comparing&&!showCompare&&!maySwap?(installed?'已装':'对照'):'';
     const visible=role?value+' '+role:value;
     if(b.textContent!==visible)b.textContent=visible;
     const aria=value+' 毫米理想孔径，'+(role?(installed?'实际已装，':'当前对照，'):'')+(maySwap?'换干滤纸':'同进度对照，不换滤纸');
     if(b.getAttribute('aria-label')!==aria)b.setAttribute('aria-label',aria);
    }
   }
   const compare=withPaper&&paper?.counterfactual===true&&s.progressExact!=='100';
   const verb=s.running?'暂停':withPaper&&s.progressExact==='100'?'重来':compare?'对照':'开始';
   const spoken=compare?(s.running?'暂停':'播放')+'对照模拟，不更换滤纸':verb+'模拟过滤';
   if(play.textContent!==verb)play.textContent=verb;
   if(play.getAttribute('aria-label')!==spoken)play.setAttribute('aria-label',spoken);
  }
  return {element:el,update,setVisible(v){if(!v&&!el.hidden&&el.contains(d.activeElement)&&typeof onExitFocus==='function')onExitFocus();el.hidden=!v;refreshLook();},
    ...(inspection&&{setFilterLook(can,active){canLook=can;looking=active;refreshLook();}})};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFilterControls=api;
})(globalThis);
