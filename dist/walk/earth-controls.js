(function(g){
 'use strict';
 let nextRangeId=0;
 const NARROW='data-earth-compact',FIT='data-earth-compact-fit';
 const px=v=>typeof v==='string'&&/^\d+(?:\.\d+)?px$/.test(v)?Number.parseFloat(v):NaN;
 function build({parent,onAction,onExitFocus,withPair=false}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('An earth bench parent and action callback are required');
  const d=parent.ownerDocument,el=d.createElement('section');el.className='earth-bench-controls';el.hidden=true;el.setAttribute('aria-label','地球自转操作');
  const reads=d.createElement('dl');reads.className='earth-bench-readouts';
  function read(label,full,site){const cell=d.createElement('div'),dt=d.createElement('dt'),dd=d.createElement('dd');dt.textContent=label;if(site)dt.setAttribute('data-earth-site',site);dt.setAttribute('aria-label',full);dd.textContent='—';cell.append(dt,dd);reads.append(cell);return {dt,dd,label,full};}
  const ref=read('参考','零度经线参考太阳时'),a=read('甲','甲地地方太阳时','a'),b=read('乙','乙地地方太阳时','b');
  const input=d.createElement('input');input.type='range';input.min='0';input.max='24';input.step='0.05';input.value='6';
  const rangeName='参考太阳时，零度经线，零至二十四时';
  input.setAttribute('aria-label',rangeName);
  input.title='拖动调时；Enter 精确输入到分钟';
  ref.dd.setAttribute('role','button');ref.dd.tabIndex=0;ref.dd.style.cursor='pointer';ref.dd.style.textDecoration='underline dotted';
  ref.dd.title='精确调时（时:分）';
  let editing=null,placeEdit=null,currentState=null,confirmedHour=6,visibleClock='06:00';
  function closeExact(focus,compact=true){
   const old=editing;if(!old)return false;editing=null;
   input.type='range';input.inputMode='';input.enterKeyHint='';input.placeholder='';input.style.font='';input.style.textAlign='';
   input.setCustomValidity?.('');input.removeAttribute('aria-invalid');input.setAttribute('aria-label',rangeName);
   input.title='拖动调时；Enter 精确输入到分钟';input.value=String(visibleStop);input.setAttribute('aria-valuetext',visibleClock);
   if(profile&&compact&&!old.adjust&&adjust)present(false);
   if(focus)(profile&&!adjust?ref.dd:input).focus?.({preventScroll:true});
   return true;
  }
  function openExact(from){
   if(placeEdit)closePlace(false);
   if(el.hidden||editing||from===input&&input.hidden||from===ref.dd&&profile&&adjust)return false;
   editing={hour:confirmedHour,adjust};
   if(profile&&!adjust)present(true);
   input.type='text';input.inputMode='text';input.enterKeyHint='done';input.placeholder='时:分';input.style.font='inherit';input.style.textAlign='center';
   input.removeAttribute('aria-valuetext');input.setAttribute('aria-label','精确参考太阳时，时:分，零至二十四时');
   input.title='输入时:分，Enter 确认，Esc 取消';input.value=visibleClock;input.focus?.({preventScroll:true});input.select?.();return true;
  }
  const placeLabels={a,b};
  function paintPlace(){
   if(!withPair)return;
   for(const [site,item] of Object.entries(placeLabels)){
    const enabled=!pairActive&&(!profile||!adjust),selected=placeEdit?.site===site;
    const cell=item.dt.parentElement;cell.setAttribute('data-earth-place-cell','');cell.setAttribute('data-earth-place-enabled',String(enabled));cell.setAttribute('data-earth-place-active',String(selected));
    item.dt.tabIndex=enabled?0:-1;item.dt.setAttribute('role','button');item.dt.setAttribute('aria-pressed',String(selected));
    item.dt.setAttribute('aria-disabled',String(!enabled));
    if(currentState?.[site])updateLocal(item,currentState[site]);
   }
   if(control&&profile&&placeEdit){word.textContent='取消';control.setAttribute('aria-label','取消'+placeLabels[placeEdit.site].label+'选点');}
  }
  function closePlace(focus,restore=true){
   const old=placeEdit;if(!old)return false;placeEdit=null;
   input.type='range';input.inputMode='';input.enterKeyHint='';input.placeholder='';input.style.font='';input.style.textAlign='';
   input.setCustomValidity?.('');input.removeAttribute('aria-invalid');input.setAttribute('aria-label',rangeName);
   input.title='拖动调时；Enter 精确输入到分钟';input.value=String(visibleStop);input.setAttribute('aria-valuetext',visibleClock);
   if(profile&&restore)present(old.adjust);
   paintPlace();
   if(focus){const node=profile&&adjust?input:placeLabels[old.site].dt;node.focus?.({preventScroll:true});}
   return true;
  }
  function openPlace(site,keyboard=false){
   if(!withPair||el.hidden||pairActive||profile&&adjust||!currentState?.solution?.ok)return false;
   if(placeEdit?.site===site)return closePlace(true);
   if(placeEdit)closePlace(false);
   if(editing)closeExact(false);
   if(onAction('earth-place-arm',site)!==true)return false;
   placeEdit={site,state:currentState,adjust};
   if(profile&&!adjust)present(true);
   input.type='text';input.inputMode='text';input.enterKeyHint='done';input.placeholder=placeLabels[site].label+' 点球/经,纬';
   input.style.font='inherit';input.style.textAlign='center';input.removeAttribute('aria-valuetext');
   const p=currentState.solution.paramsExact[site];input.value=placeLabels[site].label+' '+p.longitude+','+p.latitude;
   input.setAttribute('aria-label','换'+placeLabels[site].label+'地点，点球或输入经度,纬度；再点取消。当前 '+p.longitude+','+p.latitude);
   input.title='东正西负、北正南负；经度−180至180，纬度−60至60。点真实球面或输入经度,纬度，Enter确认；再次点取消。当前 '+p.longitude+','+p.latitude;
   paintPlace();
   if(keyboard){input.focus?.({preventScroll:true});input.select?.();}
   else (profile?control:placeLabels[site].dt)?.focus?.({preventScroll:true});
   return true;
  }
  if(withPair)for(const [site,item] of Object.entries(placeLabels)){
   item.dt.parentElement.addEventListener('click',event=>{if(openPlace(site)){event.preventDefault();event.stopPropagation();}});
   item.dt.addEventListener('keydown',event=>{
    if(!event.defaultPrevented&&!event.isComposing&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&(event.key==='Enter'||event.key===' ')&&openPlace(site,true)){
     event.preventDefault();event.stopPropagation();
    }
   });
  }
  ref.dd.addEventListener('click',e=>{if(openExact(ref.dd)){e.preventDefault();e.stopPropagation();}});
  ref.dd.addEventListener('keydown',e=>{if(!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key==='Enter'||e.key===' ')&&openExact(ref.dd)){e.preventDefault();e.stopPropagation();}});
  input.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing)return;
   if(placeEdit){
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();closePlace(true);return;}
    if(e.key!=='Enter'||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const old=placeEdit,params=old.state.solution.paramsExact,prefix=placeLabels[old.site].label;
    const raw=input.value.trim(),parts=(raw.startsWith(prefix)?raw.slice(prefix.length).trim():raw).split(/[,，]/).map(v=>v.trim());
    const point=parts.length===2&&parts.every(Boolean)?{longitude:parts[0],latitude:parts[1]}:null;
    const q=point&&g.EarthRotationCore?.solve({...params,[old.site]:point});
    if(!q?.ok){
     input.setAttribute('aria-invalid','true');input.setCustomValidity?.(q?.message||'请输入经度,纬度（东正西负，北正南负）。');input.reportValidity?.();return;
    }
    if(onAction('earth-place-commit',{site:old.site,...q.paramsExact[old.site],expected:old.state})===true)closePlace(true);
    return;
   }
   if(!editing){if(e.key==='Enter'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&openExact(input)){e.preventDefault();e.stopPropagation();}return;}
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();closeExact(true);return;}
   if(e.key!=='Enter'||e.altKey||e.ctrlKey||e.metaKey)return;
   e.preventDefault();
   const parts=/^(?:([01]?\d|2[0-4])):([0-5]\d)$/.exec(input.value.trim());
   if(!parts||Number(parts[1])===24&&Number(parts[2])!==0){
    input.setAttribute('aria-invalid','true');input.setCustomValidity?.('请输入时:分，允许 00:00 至 24:00。');input.reportValidity?.();return;
   }
   const minute=Number(parts[1])*60+Number(parts[2]);closeExact(true);onAction('minute',minute);
  });
  input.addEventListener('blur',()=>closeExact(false));
  let control=null,word=null,profile='',adjust=false,observer=null,watching=false,fitCache=null;
  const pair=withPair?d.createElement('button'):null;
  let pairAvailable=false,pairActive=false;
  if(pair){
   pair.type='button';pair.hidden=true;pair.className='earth-pair-look';
   pair.addEventListener('click',()=>{if(!el.hidden&&!pair.hidden){closePlace(false);onAction('earth-pair');}});
  }
  function paintPair(){
   if(!pair)return;
   const show=!el.hidden&&!profile&&(pairAvailable||pairActive);
   if(!show&&d.activeElement===pair)onExitFocus?.();
   pair.hidden=!show;
   if(show)el.setAttribute('data-earth-pair-controls','');else el.removeAttribute?.('data-earth-pair-controls');
   pair.textContent=pairActive?'回原位':'看两地';
   pair.setAttribute('aria-label',pairActive?'返回地球仪原台视角':'在同一地球仪上看甲乙两地');
   pair.setAttribute('aria-pressed',String(pairActive));
  }
  input.addEventListener('input',()=>{
   if(editing||placeEdit){input.removeAttribute('aria-invalid');input.setCustomValidity?.('');return;}
   if(profile&&(!adjust||el.hidden)){input.value=String(visibleStop);return;}
   const raw=input.value,n=Number(raw);
   if(raw&&Number.isFinite(n)&&n>=0&&n<=24&&Math.abs(n*20-Math.round(n*20))<1e-8)onAction('hour',n);
   else input.value=String(visibleStop);
  });
  let visibleStop=6;
  const clip=n=>Math.min(24,Math.max(0,n));
  function shortRef(n){const total=n===24?1440:Math.min(1439,Math.floor(n*60+1e-7));return [Math.floor(total/60),total%60].map(x=>String(x).padStart(2,'0')).join(':');}
  const sunlight=Object.freeze({dawn:['晨','日出'],dusk:['昏','日落'],day:['昼','白昼'],night:['夜','黑夜']});
  function updateLocal({dt,dd:node,label,full},group){
   const time=group?.localClock;if(typeof time!=='string')return;
   // Use the solved light at the marker's surface, not the apparent cap position.
   const state=sunlight[group.status==='dawn'||group.status==='dusk'?group.status:group.light];
   const site=dt.getAttribute('data-earth-site'),mark=placeEdit?.site===site?label+'取消':state?label+' '+state[0]:label;
   if(dt.textContent!==mark)dt.textContent=mark;
   const name=state?full+'，'+state[1]:full;
   const exact=withPair&&site&&currentState?.solution?.paramsExact?.[site];
   const named=exact?name+'；'+(placeEdit?.site===site?'取消选点':'点选更换地点')+'，经度 '+exact.longitude+'°，纬度 '+exact.latitude+'°':name;
   if(dt.getAttribute('aria-label')!==named)dt.setAttribute('aria-label',named);
   if(exact)dt.title=named;
   const match=/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time),txt=match?time.slice(0,5):'—';
   if(node.textContent!==txt)node.textContent=txt;
   if(match&&node.getAttribute('aria-label')!==time){node.setAttribute('aria-label',time);node.title=time;}
  }
  function update(s={}){
   if(placeEdit&&placeEdit.state!==s)closePlace(false);
   currentState=s;
   const n=s.referenceHour;if(Number.isFinite(n)&&n>=0&&n<=24){visibleStop=n===24?24:n===0?0:Math.max(.05,Math.min(23.95,Math.round(n*20)/20));
    confirmedHour=n;visibleClock=shortRef(clip(n));
    if(editing&&editing.hour!==n)closeExact(false);
    if(!editing&&!placeEdit&&Number(input.value)!==visibleStop)input.value=String(visibleStop);
    const time=visibleClock;if(ref.dd.textContent!==time)ref.dd.textContent=time;
    const title='参考太阳时 '+time+'，精确调时';
    if(ref.dd.getAttribute('aria-label')!==title)ref.dd.setAttribute('aria-label',title);
    if(!editing&&!placeEdit&&input.getAttribute('aria-valuetext')!==time)input.setAttribute('aria-valuetext',time);
   }
   updateLocal(a,s.a);updateLocal(b,s.b);
  }
  // Measure actual browser text/grid widths, not a font-scale or device guess.
  // The ruler is inert, transient and outside the live panel's grid. It uses
  // the same font, styling and 0..24/.05 h values as the original Earth control.
  function fitsMeasuredConsole(width){
   const ruler=d.createElement('section');ruler.className='earth-bench-controls';
   ruler.setAttribute('data-earth-fit-ruler','');ruler.setAttribute('aria-hidden','true');ruler.setAttribute('inert','');
   ruler.style.inlineSize=width+'px';
   const grid=d.createElement('dl');grid.className='earth-bench-readouts';
   for(const item of [ref,a,b]){
    const cell=d.createElement('div'),name=d.createElement('dt'),value=d.createElement('dd');
    if(item!==ref)name.setAttribute('data-earth-site',item===a?'a':'b');
    name.textContent=item.label;value.textContent='00:00';cell.append(name,value);grid.append(cell);
   }
   const handle=d.createElement('input');handle.type='range';handle.tabIndex=-1;
   const flip=d.createElement('button');flip.type='button';flip.className='earth-bench-mode';flip.tabIndex=-1;flip.hidden=true;
   const caption=d.createElement('span');caption.className='earth-bench-mode-word';caption.textContent='调时';flip.append(caption);
   const samples=d.createElement('dl');samples.className='earth-bench-readouts earth-fit-samples';
   const clocks=d.createElement('dd');clocks.setAttribute('data-earth-fit-clocks','');
   // One preformatted text node gives the max-content width of every legal
   // clock line with one layout, without constructing a DOM node per value.
   clocks.textContent=Array.from({length:481},(_,i)=>shortRef(i/20)).concat('—').join('\n');samples.append(clocks);
   const headings=[ref,a,b].flatMap(item=>(item===ref?['']:['',...Object.values(sunlight).map(pair=>' '+pair[0])]).map(suffix=>{
    const dt=d.createElement('dt');dt.textContent=item.label+suffix;
    if(item!==ref)dt.setAttribute('data-earth-site',item===a?'a':'b');
    samples.append(dt);return dt;
   }));
   ruler.append(grid,handle,flip,samples);parent.append(ruler);
   const dims=n=>n.getBoundingClientRect();
   const narrowest=()=>Math.min(...Array.from(grid.children,n=>dims(n).width));
   const valid=(...nums)=>nums.every(n=>Number.isFinite(n)&&n>0);
   try{
    const stock=dims(ruler),stockCell=narrowest(),clockWidth=dims(clocks).width;
    if(!valid(stock.width,stock.height,stockCell,clockWidth)||Math.abs(stock.width-width)>.1||clockWidth<=stockCell+.25)return false;
    ruler.setAttribute(FIT,'read');handle.hidden=true;flip.hidden=false;
    const readBox=dims(ruler),cell=narrowest(),wordWidth=Math.max(...headings.map(n=>dims(n).width));
    const toggle=dims(flip);
    ruler.setAttribute(FIT,'adjust');handle.hidden=false;
    const editBox=dims(ruler),range=dims(handle);
    return valid(cell,wordWidth,readBox.height,editBox.height,toggle.width,toggle.height,range.width,range.height)&&
      Math.max(clockWidth,wordWidth)+2<=cell&&toggle.width>=44&&toggle.height>=44&&range.width>=200&&range.height>=44&&
      Math.abs(readBox.width-width)<.1&&Math.abs(editBox.width-width)<.1&&
      readBox.height<=stock.height+.1&&editBox.height<=stock.height+.1&&Math.abs(readBox.height-editBox.height)<.1;
   }catch{return false;}finally{ruler.remove();}
  }
  function qualifies(){
   const w=g.innerWidth;
   if(el.hidden||!(g.innerHeight>=640)||!d.documentElement||typeof g.getComputedStyle!=='function'||
     (w!==320&&!(w>=360&&w<=390)))return '';
   const style=g.getComputedStyle(el),width=el.getBoundingClientRect?.()?.width??0,rootStyle=g.getComputedStyle(d.documentElement);
   if(w===320)return style?.getPropertyValue?.('--earth-compact-css')?.trim()==='earth-read-1'&&
      Math.abs(px(rootStyle?.fontSize)-32)<.01&&Math.abs(px(style.fontSize)-24)<.01&&Math.abs(width-300)<.1?NARROW:'';
   if(style?.getPropertyValue?.('--earth-fit-css')?.trim()!=='earth-fit-1'||!Number.isFinite(width)||Math.abs(width-312)>=.1)return '';
   const key=[w,width,g.devicePixelRatio,rootStyle?.fontSize,style.font,style.fontSize,style.fontFamily,style.fontWeight,style.lineHeight,
      style.fontKerning,style.fontFeatureSettings,style.fontVariationSettings,style.letterSpacing,style.wordSpacing].join('|');
   if(!fitCache||fitCache.key!==key)fitCache={key,valid:fitsMeasuredConsole(width)};
   return fitCache.valid?FIT:'';
  }
  function present(next){
   if(!next&&placeEdit)closePlace(false,false);
   if(!next&&editing)closeExact(false,false);
   ref.dd.tabIndex=next?-1:0;if(next)ref.dd.setAttribute('aria-disabled','true');else ref.dd.removeAttribute('aria-disabled');
   adjust=next;el.setAttribute(profile,next?'adjust':'read');
   input.hidden=!next;control.hidden=false;
   // Expand the actual native range. The readings stay in the
   // accessibility tree even when their visual column is occupied.
   control.setAttribute('aria-expanded',String(next));
   control.setAttribute('aria-label',next?'读时，查看三组太阳时':'调时，打开参考太阳时滑杆');
   word.textContent=next?'读时':'调时';
   paintPlace();
  }
  function install(){
   const id='walk-earth-reference-'+(++nextRangeId);
   input.setAttribute('id',id);
   control=d.createElement('button');control.type='button';control.className='earth-bench-mode';control.hidden=true;
   control.setAttribute('aria-controls',id);
   word=d.createElement('span');word.className='earth-bench-mode-word';word.setAttribute('aria-hidden','true');
   control.append(word);el.append(control);
   control.addEventListener('click',()=>{
    if(!profile||el.hidden||control.hidden)return;
    if(placeEdit){closePlace(true);return;}
    refreshCompact();
    if(!profile)return;
    present(!adjust);
    (adjust?input:control).focus?.({preventScroll:true});
   });
  }
  function refreshCompact(){
   const next=qualifies();
   if(next===profile)return;
   if(next){
    if(!control)install();
    const nextAdjust=placeEdit?true:profile?adjust:d.activeElement===input;
    if(profile)el.removeAttribute(profile);
    profile=next;
    // A focused native slider is never hidden by a font/size change.
    present(nextAdjust);paintPair();return;
   }
   if(el.hidden)return;
   const restore=d.activeElement===control;
   el.removeAttribute(profile);profile='';adjust=false;input.hidden=false;control.hidden=true;ref.dd.tabIndex=0;ref.dd.removeAttribute('aria-disabled');
   if(restore)input.focus?.({preventScroll:true});
   paintPair();paintPlace();
  }
  function fontSettled(){fitCache=null;refreshCompact();}
  function watch(){
   if(watching||typeof g.getComputedStyle!=='function')return;
   watching=true;g.addEventListener?.('resize',refreshCompact);
   d.fonts?.addEventListener?.('loadingdone',fontSettled);d.fonts?.addEventListener?.('loadingerror',fontSettled);
   if(typeof g.ResizeObserver==='function'){
    if(!observer)observer=new g.ResizeObserver(refreshCompact);
    observer.observe(el);
   }
  }
  function unwatch(){
   if(!watching)return;
   observer?.disconnect();g.removeEventListener?.('resize',refreshCompact);
   d.fonts?.removeEventListener?.('loadingdone',fontSettled);d.fonts?.removeEventListener?.('loadingerror',fontSettled);
   fitCache=null;watching=false;
  }
  el.append(reads,input);if(pair)el.append(pair);parent.append(el);update({referenceHour:6});paintPair();paintPlace();
  el.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!e.defaultPrevented&&placeEdit){e.preventDefault();e.stopPropagation();closePlace(true);return;}
   if(e.key!=='Escape'||e.defaultPrevented||typeof onExitFocus!=='function')return;
   e.preventDefault();e.stopPropagation();
   if(profile&&adjust)present(false);
   onExitFocus();
  });
  return {element:el,update,...(withPair&&{placeSelection:()=>!el.hidden&&placeEdit?.state===currentState?placeEdit:null,cancelPlace:focus=>closePlace(!!focus)}), ...(pair&&{setPairObservation(available,active){
   const a=available===true,b=active===true;
   if(a===pairAvailable&&b===pairActive)return;
   pairAvailable=a;pairActive=b;if(b)closePlace(false);paintPair();paintPlace();
  }}),setVisible(v){
   if(v){el.hidden=false;refreshCompact();watch();paintPair();paintPlace();return;}
   const restore=!el.hidden&&el.contains(d.activeElement)&&typeof onExitFocus==='function';
   closePlace(false,false);closeExact(false,false);
   if(profile)adjust=false;
   if(restore)onExitFocus();
   el.hidden=true;
   if(profile)present(false);
   pairAvailable=pairActive=false;paintPair();unwatch();
  }};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceEarthControls=api;
})(globalThis);
