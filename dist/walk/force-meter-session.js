/* Private mechanical snapshots and public classroom answers have separate interfaces. */
(function(root,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceForceMeterSession=api;
})(globalThis,function(){
 'use strict';
 const freeze=Object.freeze;
 // Match original force-meter.html order/labels without carrying the Core
 // reference force in picker IDs or using Core.loads[*].name as a label.
 const choices=freeze([
  ['refA','force1_2','A · 蓝色挂件'],['refC','force2','C · 银色挂件'],
  ['refB','force2_1','B · 橙色挂件'],['refD','force2_01','D · 银色边界对照挂件'],
  ['mass200','mass200','标有 200 g 的挂件'],['refE','force5','E · 边界对照挂件'],
  ['refF','force5_01','F · 边界对照挂件']
 ].map(([id,core,label])=>freeze({id,core,label})));
 const resolve=value=>choices.find(a=>a.id===value||a.core===value);
 const n=value=>value.toFixed(1),atMark=q=>Math.abs(q.needle/q.division-Math.round(q.needle/q.division))<1e-7;
 const explain=q=>{
  const steps=q.needle/q.division;
  if(atMark(q))return '从 0 数 '+Math.round(steps)+' 小格，每小格 '+n(q.division)+' N，读数 '+n(q.estimate)+' N。';
  const low=Math.max(0,Math.floor(steps)*q.division);
  return '指针在 '+n(low)+' N 与 '+n(low+q.division)+' N 之间，约读 '+n(q.estimate)+' N。';
 };
 function create(Core,Evidence){
  // The original Evidence is a drawing API (render/zeroDelta), not a
  // numeric solver. The session never makes an SVG; the renderer uses q.
  if(!['initial','step','solve'].every(k=>typeof Core?.[k]==='function')||
     !Core.meters?.two||!Core.meters?.five||!choices.every(x=>Core.loads?.[x.core])||
     typeof Evidence?.render!=='function'||typeof Evidence?.zeroDelta!=='function')
   throw new TypeError('Use the original ForceMeterCore and ForceMeterEvidence.');
  const options=freeze({
   meters:freeze(['two','five'].map(id=>freeze({id, label:'0–'+Core.meters[id].max+' N'}))),
   loads:freeze(choices.map(({id,label})=>freeze({id,label})))
  });
  let physical=Core.initial(),q=Core.solve(physical),selected=choices[0];
  let visible=false,epoch=0,frame,painted=null,ui,feedback=null,reveal=null,journal=freeze([]);
  const ready=()=>visible&&painted===frame&&q.recordable===true;
  function publish(){
   const recordable=ready();
   ui=freeze({
    visible,meter:q.meter,max:q.max,division:q.division,readStep:q.readStep,trimStep:q.trimStep,
    selectedLoad:selected.id,selectedLabel:selected.label,attached:q.attached,attempted:q.overload,offScale:q.offScale,
    calibrated:q.calibrated,canAdjust:visible&&!q.loaded,mode:q.mode,presented:visible&&painted===frame,
    recordable,feedback:recordable?feedback:null,reveal:recordable?reveal:null,journal
   });
   return ui;
  }
  function invalidatePresentation(){
   // For the trusted mesh renderer only. Never pass solution to the dock:
   // it contains force, precise needle displacement and the rounded answer.
   frame=freeze({solution:q,selectedLoad:selected.core,epoch:++epoch});
   painted=feedback=reveal=null;publish();return frame;
  }
  function setVisible(value){
   if(typeof value!=='boolean'||value===visible)return ui;
   visible=value;invalidatePresentation();return ui;
  }
  function markPresented(ticket,proof){
   if(!visible||ticket!==frame)return false;
   if(proof?.steady!==true){invalidatePresentation();return false;}
   // The host calls this after actual delivery of this exact, steady frame.
   // Before preview, hide, surface loss or a gesture it invalidates the ticket.
   if(painted!==frame){painted=frame;publish();}
   return true;
  }
  function change(type,value){
   const next=Core.step(physical,{type,value});
   if(next===physical)return ui;
   physical=next;q=Core.solve(next);invalidatePresentation();return ui;
  }
  function check(raw){
   if(!ready())return ui;
   const text=typeof raw==='string'?raw.normalize('NFKC').trim().replace(/\s*N$/i,''):'';
   if(!/^\d+(?:\.\d+)?$/.test(text))
    feedback=freeze({kind:'caution',message:'填一个数字，按要求读到小数点后一位。不用输入单位。'});
   else if(Math.abs(Number(text)-q.estimate)>1e-8)
    feedback=freeze({kind:'caution',message:'再找相邻的两条有数字的长线，看看中间每小格表示多少。'});
   else{
    feedback=freeze({kind:'ready',message:'这次读对了。'+explain(q)});
    const range='0–'+q.max+' N',division=n(q.division)+' N',estimate=n(q.estimate)+' N',approx=!atMark(q);
    const key=q.meter+'|'+selected.id,label=selected.label;
    const record=freeze({key,label,range,division,estimate,approx,
     text:label+' · '+range+' 表 · 每格 '+division+' · '+(approx?'约 ':'')+estimate});
    journal=freeze([...journal.filter(r=>r.key!==key),record].slice(-8));
   }
   return publish();
  }
  function dispatch(action,value,ticket){
   // A pointer-owner may pass its captured ticket. A late release cannot
   // attach the now-selected specimen or affect a different seated visit.
   if(!visible||(ticket!==undefined&&ticket!==frame))return ui;
   switch(action){
    case 'selectLoad':{
     const next=resolve(value);
     if(q.loaded||!next||next===selected)return ui;
     selected=next;invalidatePresentation();return ui;
    }
    case 'attach':
     return !q.loaded&&(value===undefined||resolve(value)===selected)?change('load',selected.core):ui;
    case 'detach':return q.loaded?change('load','empty'):ui;
    case 'clear':return q.overload?change('load','empty'):ui;
    case 'meter':return change('meter',value);
    case 'trim':return change('trim',value);
    case 'trim-by':
     return !q.loaded&&Number.isSafeInteger(value)?change('trim',Number((q.trim+value*q.trimStep).toFixed(12))):ui;
    case 'reset':
     selected=choices[0];journal=freeze([]);return change('reset');
    case 'check-reading':return check(value);
    case 'reveal':
     if(!ready()||typeof value!=='boolean')return ui;
     reveal=value?explain(q):null;return publish();
    default:return ui;
   }
  }
  invalidatePresentation();
  return freeze({options,getState:()=>ui,getRenderState:()=>frame,dispatch,setVisible,markPresented,invalidatePresentation});
 }
 return freeze({create});
});
