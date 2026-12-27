(function(g){
 'use strict';
 function build({parent,onAction,onExitFocus,withInspect=false}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A trapped-air bench parent and action callback are required');
  const d=parent.ownerDocument,el=d.createElement('section');el.className='trapped-air-bench-controls';el.hidden=true;el.setAttribute('aria-label','倒扣杯纸片当前触水对照');
  const reads=d.createElement('dl');reads.className='trapped-air-bench-readouts';
  function read(label,full){const item=d.createElement('div'),dt=d.createElement('dt'),dd=d.createElement('dd');dt.textContent=label;dt.setAttribute('aria-label',full);dd.textContent='—';item.append(dt,dd);reads.append(item);return dd;}
  const sealed=read('困气纸','困气杯纸片此刻的触水状态'),open=read('通气纸','通气杯纸片此刻的触水状态');
  const label=d.createElement('label'),name=d.createElement('span'),value=d.createElement('output'),input=d.createElement('input');
  name.textContent='杯口深度';value.setAttribute('aria-hidden','true');value.setAttribute('aria-live','off');
  input.type='range';input.min='0';input.max='45';input.step='0.1';input.value='0';input.setAttribute('aria-label','两杯共同杯口深度，厘米');
  let thumb=0,view='original',busy=false,pending=false,inspect=null;
  const modes={
   original:{shown:'看纸片',state:'原视角',next:'sealed',nextLabel:'查看困气杯纸面'},
   sealed:{shown:'困气纸',state:'正查看困气杯纸面',next:'open',nextLabel:'查看通气杯纸面'},
   open:{shown:'通气纸',state:'正查看通气杯纸面',next:'original',nextLabel:'返回原视角'}
  };
  function paintInspect(){
   if(!inspect)return;const {shown,state,nextLabel}=modes[view];
   if(inspect.textContent!==shown)inspect.textContent=shown;
   const prompt=state+'；'+nextLabel;if(inspect.getAttribute('aria-label')!==prompt)inspect.setAttribute('aria-label',prompt);
   if(inspect.title!==prompt)inspect.title=prompt;
   const locked=String(busy||pending);if(inspect.getAttribute('aria-disabled')!==locked)inspect.setAttribute('aria-disabled',locked);
  }
  if(withInspect){
   el.className+=' trapped-air-with-inspect';inspect=d.createElement('button');inspect.type='button';inspect.className='trapped-air-inspect';
   inspect.addEventListener('click',()=>{
    if(busy||pending)return;
    pending=true;paintInspect();
    if(onAction('inspect',modes[view].next)===false){pending=false;paintInspect();}
   });
   paintInspect();
  }
  // Low-frequency, explicit paired height selection within the original
  // readout group. No additional default primary action or free pick area.
  const heightItem=d.createElement('div'),heightTerm=d.createElement('dt'),heightValue=d.createElement('dd'),heightBox=d.createElement('details'),heightTitle=d.createElement('summary'),heightLabel=d.createElement('label'),heightName=d.createElement('span'),heightChoice=d.createElement('select'),heightMessage=d.createElement('span');
  heightItem.className='trapped-air-height-row';heightTerm.hidden=true;heightTerm.textContent='共用杯内高';heightBox.className='trapped-air-height-options';heightTitle.textContent='两杯高 8 cm';heightName.textContent='两杯同高';heightChoice.setAttribute('aria-label','共同杯内高，保持杯口深度及内径不变');heightMessage.setAttribute('role','status');heightMessage.hidden=true;
  for(const n of ['8','12']){const o=d.createElement('option');o.value=n;o.textContent=n+' cm';heightChoice.append(o);}heightChoice.value='8';heightChoice.disabled=true;
  let shownHeight='8';
  function heightState(ready,working=false,message){const locked=!ready||working;if(heightChoice.disabled!==locked)heightChoice.disabled=locked;if(message!==undefined){heightMessage.hidden=!message;if(heightMessage.textContent!==message)heightMessage.textContent=message;}if(!working&&heightChoice.value!==shownHeight)heightChoice.value=shownHeight;}
  heightChoice.addEventListener('change',()=>{const n=heightChoice.value;heightChoice.value=shownHeight;if(heightChoice.disabled||n===shownHeight)return;if(onAction('cup-height',n)!==true)heightState(false,false,'先看清两杯，再换杯');});
  heightBox.addEventListener('toggle',()=>{heightState(false,false,'');onAction('cup-height-open',heightBox.open===true);});
  heightLabel.append(heightName,heightChoice);heightBox.append(heightTitle,heightLabel,heightMessage);heightValue.append(heightBox);heightItem.append(heightTerm,heightValue);reads.append(heightItem);
  input.addEventListener('input',()=>{
   const raw=input.value,n=Number(raw);
   if(raw&&Number.isFinite(n)&&n>=0&&n<=45&&Math.abs(n*10-Math.round(n*10))<1e-8)onAction('depth',n);
   else input.value=String(thumb);
  });
  function contact(node,b){const t=b?.topContact===true?'正触水':b?.topContact===false?'未触水':'—';if(node.textContent!==t)node.textContent=t;}
  function update(s={}){
   const n=s.depth;if(Number.isFinite(n)&&n>=0&&n<=45){
    thumb=Math.floor(n*10+1e-9)/10;
    if(Number(input.value)!==thumb)input.value=String(thumb);
    const exact=typeof s.depthExact==='string'&&/^\d+(?:\.\d+)?$/.test(s.depthExact)&&Number(s.depthExact)===n?s.depthExact:String(n);
    const shown=/^\d+(?:\.\d{1,2})?$/.test(exact)?exact:'≈'+Math.floor(n*100)/100;
    const text=shown+' cm';if(value.textContent!==text)value.textContent=text;
    const accessible=exact+' 厘米';if(input.getAttribute('aria-valuetext')!==accessible)input.setAttribute('aria-valuetext',accessible);
   }
   contact(sealed,s.sealed);contact(open,s.open);
   if(s.height===8||s.height===12){shownHeight=String(s.height);const title='两杯高 '+shownHeight+' cm';if(heightTitle.textContent!==title)heightTitle.textContent=title;if(heightChoice.value!==shownHeight)heightChoice.value=shownHeight;}
   if(inspect){
    if((busy&&s.inspectBusy===false)||s.inspectRejected===true)pending=false;
    if(Object.hasOwn(modes,s.inspectView)&&s.inspectView!==view){view=s.inspectView;pending=false;}
    if(typeof s.inspectBusy==='boolean')busy=s.inspectBusy;
    paintInspect();
   }
  }
  label.append(name,value,input);el.append(reads,label);if(inspect)el.append(inspect);parent.append(el);update({depth:0});
  el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&typeof onExitFocus==='function'){e.preventDefault();e.stopPropagation();onExitFocus();}});
  return {element:el,update,heightOpen:()=>!el.hidden&&heightBox.open===true,heightState,setVisible(v){if(!v){heightBox.open=false;heightState(false,false);}if(!v&&!el.hidden&&el.contains(d.activeElement)&&typeof onExitFocus==='function')onExitFocus();el.hidden=!v;}};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTrappedAirControls=api;
})(globalThis);
