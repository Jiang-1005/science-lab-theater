(function(g){
 'use strict';
 const freeze=Object.freeze,limit=24;
 function create(evidence){
  if(typeof evidence?.create!=='function')throw new TypeError('Original WaterFeedbackEvidence required.');
  const book=evidence.create();let rows=freeze([]),owner=null,sequence=0,message='';
  function sync(state){if(owner!==state){owner=state;message='';}}
  function save(state,view){
   sync(state);
   const q=view?.solution,snap=view?.snapshot;
   if(!view||view.state!==state||!q?.ok||!snap?.timer||!snap?.feedback||!Number.isSafeInteger(view.frame)||
      q.t!==state.t||q.groups.open.height!==snap.timer.heightCm||q.groups.feedback.height!==snap.feedback.heightCm){
    message='待两槽当前画面';return false;
   }
   if(rows.length>=limit){message='已满24条，请先清空。';return false;}
   const accepted=book.record(q);
   if(!accepted.ok){message=accepted.code==='duplicate'?'这组条件同一时刻已记录。':'模型读数不能记录。';return false;}
   const row=freeze({id:++sequence,kind:'model-observation',entry:accepted.entry,solution:q,physical:snap,frame:view.frame});
   rows=freeze([...rows,row]);message='已记'+rows.length+'/24（模型观察）';return true;
  }
  function clear(){book.clear();rows=freeze([]);message='已清空记录。';}
  function status(state,view){
   sync(state);const ready=!!(view&&view.state===state&&view.solution?.ok);
   if(ready&&message==='待两槽当前画面')message='';
   return freeze({ready,rows,limit,message,solution:ready?view.solution:null});
  }
  return freeze({save,clear,status,getRows:()=>rows});
 }
 const api=freeze({create,limit});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveWaterRecords=api;
})(globalThis);
