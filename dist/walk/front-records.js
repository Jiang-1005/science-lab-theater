(function(g){
 'use strict';
 const keys=['temperature','dewA','dewB','lift','front'],modes=['ruler','section'],limit=24;
 // The core already accepted these exact decimal strings. Canonicalize
 // only for duplicate prevention; preserve the original strings in rows.
 function decimalKey(raw){
  const t=String(raw).trim(),m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(t);
  if(!m||t.length>96)return null;
  const fraction=m[3]??m[4]??'',power=Number(m[5]??0);if(Math.abs(power)>80)return null;
  let n=BigInt((m[2]??'0')+fraction)*(m[1]==='-'?-1n:1n),e=power-fraction.length;
  if(!n)return '0';while(n%10n===0n){n/=10n;e++;}return e>=-80?String(n)+'e'+e:null;
 }
 const freeze=Object.freeze;
 function create(){
  let owner=null,layout=null,gl=null,lastFrame=null,seen={},rows=freeze([]),sequence=0,message='';
  function revoke(){layout=null;gl=null;lastFrame=null;seen={};}
  function sync(state){if(state!==owner){revoke();owner=state;message='';}}
  function note(state,mode,proof){
   sync(state);
   if(!state?.solution?.ok||state.feedback||!modes.includes(mode)||!proof||proof.state!==state||
      proof.mode!==mode||!Number.isSafeInteger(proof.frame)||!proof.layout||!proof.gl||!proof.ticket)return false;
   if(layout!==proof.layout||gl!==proof.gl||lastFrame!==null&&proof.frame<lastFrame){seen={};layout=proof.layout;gl=proof.gl;lastFrame=null;}
   const other=mode==='ruler'?'section':'ruler';
   if(seen[other]?.frame===proof.frame)return false;
   seen[mode]=proof;lastFrame=proof.frame;return true;
  }
  function allowed(state,mode,proof){
   sync(state);return !!(!state?.feedback&&proof&&seen.ruler&&seen.section&&seen[mode]===proof&&
    proof.state===owner&&proof.mode===mode&&layout===proof.layout&&gl===proof.gl&&seen.ruler.frame!==seen.section.frame);
  }
  function save(state,mode,proof){
   if(!allowed(state,mode,proof)){message='先同条件看量尺和锋面。';return false;}
   const exact=Object.fromEntries(keys.map(k=>[k,String(state.inputs[k])])),values=keys.map(k=>decimalKey(exact[k]));
   if(values.some(k=>k===null)){message='条件不能记录。';return false;}
   const identity=values.join('|');
   if(rows.some(r=>r.identity===identity)){message='这组条件已记录。';return false;}
   if(rows.length>=limit){message='已满24条，请先清空。';return false;}
   const q=state.solution;
   const group=k=>{const x=q.groups[k];return freeze({lcl:x.lcl,margin:x.margin,relation:x.relation,
    groundSaturated:x.groundSaturated,lclInView:x.lclInView});};
   const row=freeze({id:++sequence,identity,kind:'model-estimate',inputs:freeze(exact),params:freeze({...q.params}),
    groups:freeze({a:group('a'),b:group('b')}),viewport:freeze({...q.viewport}),
    views:freeze({rulerFrame:seen.ruler.frame,sectionFrame:seen.section.frame,rulerFlags:freeze([...seen.ruler.flags]),sectionWitness:freeze([...seen.section.flags])})});
   rows=freeze([...rows,row]);message='已记'+rows.length+'/24（模型估算）';return true;
  }
  function clear(){rows=freeze([]);message='已清空记录。';revoke();}
  function status(state,mode,proof){
   const ready=allowed(state,mode,proof);if(ready&&message==='先同条件看量尺和锋面。')message='';
   return freeze({ready,rows,limit,seenRuler:!!seen.ruler,seenSection:!!seen.section,message});
  }
  return freeze({note,save,status,clear,revoke,sync,getRows:()=>rows});
 }
 const api=freeze({create,limit,decimalKey});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFrontRecords=api;
})(globalThis);
