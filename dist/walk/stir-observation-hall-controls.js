/* Native stirring dock: show only the host's drawn observation, never own the clock. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirObservationControls=api;
})(globalThis,function(){
 'use strict';
 const sides=['a','b'],field=k=>'stir'+k.toUpperCase();
 const mass=/^＜?(?:[0-9]\.[0-9]|10\.0)$/;
 const nativeTime=/^[0-9]{1,2}(?:\.[0-9]0*)?$/;
 const boundary='同温同量。模型演示快慢，不测实际速率；9 克是比较线，不是全溶。';
 let seq=0;
 function build({parent,controls,onAction,onView=null,statusParent=null}={}){
  const d=parent?.ownerDocument,timeRule=controls?.time;
  if(!d||typeof onAction!=='function'||timeRule?.min!==0||timeRule?.max!==60||timeRule?.step!==.1||
   !sides.every(k=>{const g=controls[field(k)];return Array.isArray(g?.values)&&g.values.join(',')==='0,1,2,3'&&
    Array.isArray(g.labels)&&g.labels.length===4&&g.labels.every(x=>typeof x==='string');})||
   statusParent&&statusParent.ownerDocument!==d)return null;
  const id='stir-hall-'+(++seq),sidesUI={},last={seek:'0'};
  let state=null;
  const node=(tag,cls='')=>{const x=d.createElement(tag);if(cls)x.className=cls;return x;};
  const attr=(x,k,v)=>{const str=String(v);if(x.getAttribute(k)!==str)x.setAttribute(k,str);};
  const text=(x,v)=>{if(x.textContent!==v)x.textContent=v;};
  const val=(x,v)=>{const str=String(v);if(x.value!==str)x.value=str;};
  const disable=(x,v)=>{if(v)attr(x,'aria-disabled',true);else x.removeAttribute('aria-disabled');};
  const el=node('section','stir-observation-hall-controls'),status=node('p','stir-hall-observation'),
    limit=node('p','stir-hall-viewport-note');
  const thresholdLine=node('span'),statusBreak=node('br'),feedbackLine=node('span');
  const feedbackText=Object.freeze({
   '同温同量，哪杯先溶到 9 g？':'同温同量，哪杯先？',
   '同样搅拌，两杯同时溶到 9 g。':'同档同刻；快慢≠最终可溶量',
   'A 杯先溶到 9 g。更快不等于最终能溶更多。':'A先；快慢≠最终可溶量',
   'B 杯先溶到 9 g。更快不等于最终能溶更多。':'B先；快慢≠最终可溶量'
  });
  text(limit,'画面太矮。转为竖屏或加高窗口，再读数。');attr(limit,'role','status');
  const gears=node('div','stir-hall-gears'),reads=node('div','stir-hall-readings'),actions=node('div','stir-hall-actions');
  el.hidden=status.hidden=true;
  attr(el,'aria-label','搅拌与溶解：双杯对照');
  attr(el,'aria-description',boundary);
  attr(status,'role','status');attr(status,'aria-atomic',true);
  for(const k of sides){
   const name=k.toUpperCase()+' 杯',key=field(k);
   const label=node('label','stir-hall-gear'),mark=node('span'),select=node('select');
   const read=node('div','stir-hall-reading'),m=node('output'),recent=node('output');
   attr(label,'data-stir-cup',k);attr(read,'data-stir-cup',k);attr(read,'role','group');attr(read,'aria-label',name);
   text(mark,k.toUpperCase());attr(mark,'aria-hidden',true);
   select.id=id+'-'+key;attr(select,'data-stir-field',key);attr(select,'aria-label',name+'搅拌强度');
   controls[key].values.forEach((v,i)=>{
    const option=node('option');val(option,v);text(option,controls[key].labels[i]);select.append(option);
   });
   for(const [out,kind] of [[m,'mass'],[recent,'recent']]){
    attr(out,'data-stir-reading',kind);attr(out,'aria-live','off');
   }
   const dissolved=node('span'),separator=node('span','stir-hall-mass-separator'),solid=node('span'),
    recentLabel=node('span'),recentNear=node('span','stir-hall-recent-qualifier'),recentTitle=node('span'),recentValue=node('span');
   recentLabel.append(recentNear,recentTitle);
   m.append(dissolved,separator,solid);recent.append(recentLabel,recentValue);
   label.append(mark,select);gears.append(label);read.append(m,recent);reads.append(read);
   sidesUI[k]={name,select,m,recent,dissolved,separator,solid,recentNear,recentTitle,recentValue};
  }
  function button(action,label,name=label){
   const b=node('button');b.type='button';attr(b,'data-stir-action',action);
   text(b,label);if(label!==name)attr(b,'aria-label',name);return b;
  }
  const run=button('run','播放'),reset=button('reset','重来','从零秒重来，保留两杯档位'),
    back=button('back','回原位','返回馆内原位'),timeline=node('div','stir-hall-timeline');
  const seek=node('input'),clock=node('output','stir-hall-clock');
  seek.id=id+'-time';seek.type='range';attr(seek,'data-stir-field','seek');attr(seek,'aria-label','模拟时间（秒）');
  for(const key of ['min','max','step']){seek[key]=String(timeRule[key]);attr(seek,key,timeRule[key]);}
  attr(clock,'for',seek.id);attr(clock,'aria-live','off');
  timeline.append(clock,seek);actions.append(run,timeline,reset);
  // A native command picker, not a label claiming that a view was actually drawn.
  // Keep the primary one-tap orbit / exit and never replace the mounted controller.
  if(typeof onView==='function'){
   const view=node('select'),blank=node('option');
   attr(view,'data-stir-field','view');attr(view,'aria-label','选择双杯观察方向');
   text(blank,'视角');val(blank,'');blank.disabled=true;view.append(blank);
   for(const [mode,label] of [['front','正视'],['rear','背视'],['whole','环看']]){
    const opt=node('option');text(opt,label);val(opt,mode);opt.disabled=true;view.append(opt);
   }
   view.value='';blank.selected=true;view.disabled=true;
   view.addEventListener('change',()=>{
    const target=view.value,choice=Array.from(view.options).find(o=>o.value===target);
    if(!el.hidden&&!view.disabled&&choice&&!choice.disabled&&['front','rear','whole'].includes(target)&&onView(target)===true){
     // Keep the accepted camera target so a native closed picker can advance
     // through options with successive arrows. It certifies no optical read.
     attr(view,'data-stir-requested',target);
    }else val(view,view.getAttribute('data-stir-requested')??'');
   });
   attr(actions,'data-stir-views','');actions.append(view);
  }
  actions.append(back);el.append(gears,reads,actions,limit);parent.append(el);
  statusParent?.append(status);
  const shown=()=>!el.hidden;
  const finite=n=>Number.isFinite(n)&&n>=0&&n<=timeRule.max;
  const grams=x=>x.replace(/^＜/,'少于 ')+' 克';
  // Use only the original accepted observation's first REACHABLE 0.1s
  // slider tick. A continuous model sample may reach before that tick.
  // No forecast for an unreached cup, and no new computation of rates.
  function thresholdValue(r){
   if(typeof r?.reached!=='boolean'||typeof r.crossingText!=='string')return null;
   if(!r.reached)return r.crossingText==='未溶到 9 g'?'未达':null;
   const m=/^滑条 ([1-9][0-9]?\.[0-9]|0\.[1-9]) 秒首达 9 g$/.exec(r.crossingText);
   return m&&finite(Number(m[1]))?m[1]+'秒':null;
  }
  function paintStatus(next){
   const a=thresholdValue(next.readings.a),b=thresholdValue(next.readings.b);
   text(thresholdLine,'模拟9 g滑条首达：A'+a+' · B'+b);
   text(feedbackLine,Object.hasOwn(feedbackText,next.status)?feedbackText[next.status]:next.status);
   // Keep the two retained lines in the existing live region; BR is a real
   // line break even when the available width can hold both phrases.
   if(status.children.length!==3||status.children[0]!==thresholdLine||
      status.children[1]!==statusBreak||status.children[2]!==feedbackLine)
    status.replaceChildren(thresholdLine,statusBreak,feedbackLine);
  }
  function clearStatus(){
   if(status.children.length||status.textContent)status.replaceChildren();
   text(thresholdLine,'');text(feedbackLine,'');
  }
  function valid(s){
   return !!s&&Object.isFrozen(s)&&!!s.params&&Object.isFrozen(s.params)&&s.limitSec===timeRule.max&&s.thresholdG===9&&
    finite(s.t)&&finite(s.thumbSec)&&typeof s.running==='boolean'&&s.done===(s.t===s.limitSec)&&!(s.done&&s.running)&&
    typeof s.clockText==='string'&&s.ariaTime==='模拟 '+s.clockText&&typeof s.status==='string'&&
    s.runLabel===(s.done?'已结束':s.running?'暂停':s.t>0?'继续':'开始')&&sides.every(k=>{
     const r=s.readings?.[k];
     return controls[field(k)].values.includes(s.params[field(k)])&&Object.isFrozen(r)&&!!r&&
      typeof r.solid==='string'&&mass.test(r.solid)&&typeof r.dissolved==='string'&&mass.test(r.dissolved)&&
      thresholdValue(r)!==null&&(s.t<1?r.recentG===null&&r.recentText==='—':
       Number.isFinite(r.recentG)&&r.recentG>=0&&typeof r.recentText==='string'&&/^＜?\d\.\d\d g$/.test(r.recentText));
    });
  }
  function paint(next){
   if(!valid(next)){withdraw();return false;}
   state=next;
   for(const k of sides){
    const {name,select,m,recent,dissolved,separator,solid,recentNear,recentTitle,recentValue}=sidesUI[k],r=next.readings[k];
    last[field(k)]=next.params[field(k)];val(select,last[field(k)]);disable(select,false);
    text(dissolved,'溶'+r.dissolved+'g');text(separator,' · ');text(solid,'余'+r.solid+'g');
    attr(m,'aria-label',name+'已溶 '+grams(r.dissolved)+'，剩余固体 '+grams(r.solid));
    text(recentNear,'近');text(recentTitle,'1秒新增');text(recentValue,r.recentText.replace(' g','g'));
    attr(recent,'aria-label',name+'近一模拟秒新增'+(r.recentG===null?'：未满一秒':grams(r.recentText.slice(0,-2))));
   }
   last.seek=next.thumbSec;val(seek,last.seek);attr(seek,'aria-valuetext',next.ariaTime);
   text(clock,next.ariaTime);text(run,next.runLabel);paintStatus(next);
   attr(el,'data-stir-ready',true);disable(seek,false);disable(reset,false);disable(run,next.done);
   return true;
  }
  function withdraw(){
   state=null;attr(el,'data-stir-ready',false);
   for(const {name,select,m,recent,dissolved,separator,solid,recentNear,recentTitle,recentValue} of Object.values(sidesUI)){
    disable(select,true);text(dissolved,'—');text(separator,'');text(solid,'');text(recentNear,'');text(recentTitle,'');text(recentValue,'—');
    attr(m,'aria-label',name+'暂无已呈现的质量读数');attr(recent,'aria-label',name+'暂无已呈现的一秒新增量');
   }
   attr(seek,'aria-valuetext','暂无已呈现的模拟时间');text(clock,'模拟 —');text(run,'播放');
   disable(seek,true);disable(reset,true);disable(run,true);clearStatus();
  }
  function setVisible(show){
   if(show!==true)withdraw();
   el.hidden=status.hidden=show!==true;
  }
  for(const k of sides){
   const {select}=sidesUI[k],key=field(k);
   select.addEventListener('change',()=>{
    const raw=select.value,before=state?.params[key];
    if(shown()&&state&&/^[0-3]$/.test(raw)&&Number(raw)!==before)onAction(key,raw,state);
    if(Object.hasOwn(last,key))val(select,last[key]);
   });
  }
  seek.addEventListener('input',()=>{
   const raw=seek.value;
   if(shown()&&state&&raw.length<=12&&nativeTime.test(raw)&&finite(Number(raw)))onAction('seek',raw,state);
   val(seek,last.seek);
  });
  run.addEventListener('click',()=>{if(shown()&&state&&!state.done)onAction('run',undefined,state);});
  reset.addEventListener('click',()=>{if(shown()&&state)onAction('reset',undefined,state);});
  back.addEventListener('click',()=>{if(shown())onAction('back',undefined,state);});
  withdraw();
  return Object.freeze({element:el,status,paint,withdraw,setVisible});
 }
 return Object.freeze({build});
});
