/* The native bench carries original DayShadowCore solutions (cm and true
 * solar minutes). The original Evidence formats numbers for the dock. */
(function(g,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceLiveDayShadowSession=api;
})(globalThis,function(){
 'use strict';
 const fields=Object.freeze(['latitudeDeg','rodCm','minutes']);
 const lessonPresets=Object.freeze([540,720,900]); // Original 09:00 / 12:00 / 15:00 controls.
 const recordLimit=3;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

 function create(core,evidence){
  if(typeof core?.solve!=='function'||typeof evidence?.reading!=='function'||
     !core.DEFAULTS||!fields.every(k=>Array.isArray(core.LIMITS?.[k])))
   throw new TypeError('Day shadow session requires the original DayShadowCore and DayShadowEvidence.');
  const baseline=core.solve(core.DEFAULTS);
  if(!baseline?.ok)throw new Error('Original day-shadow default could not be solved.');
  const range=(k,step)=>Object.freeze({min:core.LIMITS[k][0],max:core.LIMITS[k][1],step,commitStep:1});
  const controls=Object.freeze({
   latitudeDeg:range('latitudeDeg',1),rodCm:range('rodCm',1),minutes:range('minutes',1)
  });
  const presets=Object.freeze(lessonPresets.map(minutes=>{
   const sample=core.solve({...baseline.params,minutes});
   if(!sample?.ok)throw new Error('Original day-shadow preset could not be solved.');
   return Object.freeze({minutes,timeLabel:sample.timeLabel});
  }));
  let solution=baseline, reading=Object.freeze(evidence.reading(solution)),
    records=Object.freeze([]), notice='', state;

  function publish(error=null){
   const {params,timeLabel}=solution;
   const presetMinutes=lessonPresets.includes(params.minutes)?params.minutes:null;
   const recordStatus=error?'draft-invalid':records.length>=recordLimit?'full':
     records.some(row=>row.params.minutes===params.minutes)?'duplicate':'ready';
   state=Object.freeze({
    params,solution,reading,timeLabel,presetMinutes,records,recordStatus,
    model:core.MODEL,canRecord:recordStatus==='ready',notice,error
   });
   return state;
  }
  const reject=result=>publish(Object.freeze({field:result.field,message:result.message}));
  function commit(values,preset=false){
   const next=core.solve({...solution.params,...values});
   if(!next.ok)return reject(next);
   if(preset&&!lessonPresets.includes(next.params.minutes))
    return reject({field:'minutes',message:'请选择 09:00、12:00 或 15:00。'});
   // An invalid setup draft is not erased by changing only the observation
   // time, and a failed submit cannot add the last valid frame to the table.
   const error=state.error&&!own(values,state.error.field)?state.error:null;
   if(fields.every(key=>next.params[key]===solution.params[key]))
    return error===state.error?state:publish(error);
   const changedCondition=next.params.latitudeDeg!==solution.params.latitudeDeg||next.params.rodCm!==solution.params.rodCm;
   if(changedCondition&&records.length){
    records=Object.freeze([]);
    notice='地点或杆高变了，重新记录才好比较。';
   }else notice='';
   solution=next;reading=Object.freeze(evidence.reading(next));
   return publish(error);
  }
  function record(){
   if(!state.canRecord)return state;
   const {params,timeLabel}=solution;
   const row=Object.freeze({params,timeLabel,solution,reading});
   records=Object.freeze([...records,row].sort((a,b)=>a.params.minutes-b.params.minutes));
   const compared=lessonPresets.every(minutes=>records.some(entry=>entry.params.minutes===minutes));
   notice=compared?'9 点和 15 点一样长，但方向不同；正午最短。':'记下 '+timeLabel+' 的影子。';
   return publish();
  }
  function dispatch(action,value){
   if(fields.includes(action))return commit({[action]:value});
   switch(action){
    case 'preset':return commit({minutes:value},true);
    case 'conditions':{
     const get=k=>value&&typeof value==='object'&&!Array.isArray(value)&&own(value,k)?value[k]:undefined;
     const setup={latitudeDeg:get('latitudeDeg'),rodCm:get('rodCm')};
     // The existing folded condition form can include an exact integer
     // solar minute. Older two-field callers keep their current time.
     if(value&&typeof value==='object'&&!Array.isArray(value)&&own(value,'minutes'))setup.minutes=get('minutes');
     return commit(setup);
    }
    case 'record':return record();
    case 'clear-records':
     if(!records.length&&!notice)return state;
     records=Object.freeze([]);notice='';return publish(state.error);
    case 'reset':
     if(solution===baseline&&!records.length&&!notice&&!state.error)return state;
     solution=baseline;reading=Object.freeze(evidence.reading(solution));
     records=Object.freeze([]);notice='';return publish();
    default:return state;
   }
  }

  publish();
  return Object.freeze({getState:()=>state,dispatch,controls,presets});
 }
 return Object.freeze({create});
});
