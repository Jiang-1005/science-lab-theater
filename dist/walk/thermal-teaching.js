/* Paused ideal-water comparison. The scientific core alone solves quantities.
 * The host owns all physical input and actual displayed-frame authorization. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceThermalTeaching=api;})(globalThis,function(){'use strict';
 function create(core,evidence){
  if(!core?.solve||!evidence?.create)return null;
  const example=core.solve({...core.defaults,t:209}),journal=evidence.create();
  // Exactly the original independent page's “只改气压” modeled preset.
  const pressureExample=core.solve({a:{...core.defaults.a},b:{...core.defaults.b,power:core.defaults.a.power,pressure:70},t:'0'});
  if(!example.ok||!pressureExample.ok||!journal)return null;
  let q=example,revision=0,marked={a:null,b:null},dirty=false;
  const fail=code=>Object.freeze({ok:false,code});
  const done=changed=>Object.freeze({ok:true,changed,solution:q});
  const config=()=>({a:{...q.paramsExact.a},b:{...q.paramsExact.b}});
  function resetMarks(){marked={a:null,b:null};}
  function update(next){
   if(!next?.ok)return fail(next?.code||'invalid');
   if(JSON.stringify(next.paramsExact)===JSON.stringify(q.paramsExact))return done(false);
   q=next;revision++;resetMarks();return done(true);
  }
  const offers=new WeakSet(),fields=['mass','initialTemperature','pressure'],fullFields=['power',...fields];
  function exactKeys(o,keys){return !!o&&Object.prototype.toString.call(o)==='[object Object]'&&Object.keys(o).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(o,key));}
  function propose(kind,value,id){
   let next;
   if(kind==='seek')next=core.solve({...config(),t:value});
   else if(kind==='trial')next=core.solve({...config(),t:'0'});
   else if(kind==='example')next=example;
   else if(kind==='pressure-example')next=pressureExample;
   else if(kind==='power'){
    if(!['a','b'].includes(id)||dirty||q.paramsExact.t!=='0'||!Number.isInteger(value)||value<0||value>500||value%5!==0)return fail('not-zero-or-invalid-detent');
    const p=config();p[id].power=String(value);next=core.solve({...p,t:'0'});
   }else if(kind==='conditions'){
    // Conditions are a fresh two-cup trial, never a change to an ongoing time.
    if(dirty||!exactKeys(value,['a','b']))return fail('invalid-conditions');
    // Keep the established six-field transaction; both cups can now opt in
    // together to the exact original net-input power as a fresh trial.
    const keys=['a','b'].every(k=>exactKeys(value[k],fullFields))?fullFields:fields;
    if(!['a','b'].every(k=>exactKeys(value[k],keys)&&keys.every(field=>typeof value[k][field]==='string')))return fail('invalid-conditions');
    const p=config();for(const k of ['a','b'])for(const field of keys)p[k][field]=value[k][field];
    next=core.solve({...p,t:'0'});
    if(!next.ok)return next; // original field-specific exact range/number error
   }else return fail('bad-action');
   if(!next?.ok)return fail(next?.code||'invalid');
   const got=Object.freeze({ok:true,origin:q,next,revision,dirty,...(kind==='conditions'?{kind}:{})});offers.add(got);return got;
  }
  function apply(proposal){
   if(!offers.has(proposal)||proposal.origin!==q||proposal.revision!==revision||proposal.dirty!==dirty)return fail('stale-offer');
   offers.delete(proposal);dirty=false;return update(proposal.next);
  }
  function seek(raw){return applyOr(propose('seek',raw));}
  function newTrial(){return applyOr(propose('trial'));}
  function showExample(){return applyOr(propose('example'));}
  function showPressureExample(){return applyOr(propose('pressure-example'));}
  function setPower(id,watts){return applyOr(propose('power',watts,id));}
  // Identical adjacent 5 W rule to the independent page: use the core's
  // canonical exact power, not a rounded pointer or Float64 detent.
  function adjacentPower(id,direction){
   if(!['a','b'].includes(id)||![-1,1].includes(direction))return fail('bad-detent-direction');
   const text=q.paramsExact[id].power,[digits,exponent='0']=text.toLowerCase().split('e'),scale=(digits.split('.')[1]?.length||0)-Number(exponent);
   let n=BigInt(digits.replace('.','')),d=1n;if(scale<0)n*=10n**BigInt(-scale);else d=10n**BigInt(scale);
   const unit=5n*d;let tick=n/unit+(direction>0?1n:n%unit===0n?-1n:0n);
   tick=tick<0n?0n:tick>100n?100n:tick;
   return propose('power',Number(tick*5n),id);
  }
  function applyOr(p){return p.ok?apply(p):p;}
  function observed(id,snapshot){
   if(dirty||snapshot!==q||!['a','b'].includes(id))return false;
   marked[id]=q;return true;
  }
  function record(snapshot){
   if(dirty||snapshot!==q||marked.a!==q||marked.b!==q)return fail('pair-not-observed');
   return journal.record(q);
  }
  function draft(v){dirty=!!v;if(dirty)resetMarks();}
  function state(){const records=journal.getRecords(),recordLimit=evidence.MAX_RECORDS,full=records.length>=recordLimit;return Object.freeze({solution:q,revision,dirty,seenA:marked.a===q,seenB:marked.b===q,
    canSetPower:!dirty&&q.paramsExact.t==='0',canRecord:!dirty&&!full&&marked.a===q&&marked.b===q,records,recordLimit});}
  return Object.freeze({state,propose,apply,seek,newTrial,showExample,showPressureExample,setPower,adjacentPower,observed,record,draft,resetMarks,example});
 }
 return Object.freeze({create});
});
