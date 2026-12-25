/* Ordinary mung-bean classroom comparison: validate a design and hand-entered
 * cumulative observations. Never generates, interpolates or predicts growth.
 * Count means first radicle emergence by the observation day, not survival.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.SeedLabCore=factory();
})(typeof globalThis==='object'?globalThis:this,function seedLabFactory(){
  'use strict';
  const freeze=Object.freeze,empty=freeze([]);
  const keys=freeze(['batch','count','water','air','temp','light']),variables=freeze(['water','air','temp','light']);
  const limits=freeze({batch:freeze(['A','B','C']),count:freeze([1,30]),water:freeze(['dry','moist']),air:freeze(['open','limited']),
    temp:freeze([5,40]),temperatureStep:.5,light:freeze(['shade','diffuse']),day:freeze([0,10])});
  const defaults=freeze({
    a:freeze({batch:'A',count:10,water:'dry',air:'open',temp:22,light:'diffuse'}),
    b:freeze({batch:'A',count:10,water:'moist',air:'open',temp:22,light:'diffuse'})
  });
  const record=z=>!!z&&typeof z==='object'&&!Array.isArray(z);

  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  function decimal(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim(),m=text.length<=80?pattern.exec(text):null;
    const number=Number(text);
    if(!m||!Number.isFinite(number))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>64)return null;
    const n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n);
    return {n,e:power-frac.length,number:number===0?0:number};
  }
  function cmpInt(q,n){
    return q.e>=0?q.n*10n**BigInt(q.e)-BigInt(n):q.n-BigInt(n)*10n**BigInt(-q.e);
  }
  function boundedStep(raw,lo,hi,subdiv=1n){
    const q=decimal(raw);
    if(!q||cmpInt(q,lo)<0n||cmpInt(q,hi)>0n)return null;
    if(q.e<0&&(q.n*subdiv)%10n**BigInt(-q.e)!==0n)return null;
    return q.number;
  }
  const countOf=value=>boundedStep(value,...limits.count);
  const dayOf=value=>boundedStep(value,...limits.day);
  const fail=(records,reason,message)=>freeze({ok:false,records,reason,message});
  const done=records=>freeze({ok:true,records});
  const cell=(day,germinated)=>freeze({day,germinated});

  function inspectBox(value,group){
    const issues=[],add=(field,code,message)=>issues.push(freeze({group,field,code,message}));
    if(!record(value)){add('box','invalid-box','请填写这一组的比较条件。');return {issues};}
    for(const key of Object.keys(value))if(!keys.includes(key))add(key,'unknown-condition','这个条件不在本模拟的比较设计里。');
    const count=countOf(value.count),temp=boundedStep(value.temp,...limits.temp,2n);
    if(!limits.batch.includes(value.batch))add('batch','invalid-batch','请选择同种绿豆的样本批次 A、B 或 C。');
    if(count===null)add('count','invalid-count','起始种子数须是 1 至 30 的整数。');
    if(!limits.water.includes(value.water))add('water','invalid-water','请选择干或湿润条件。');
    const air=value.air??null; // Old rounds did not record ventilation. Do not fill it in as open.
    if(air!==null&&!limits.air.includes(air))add('air','invalid-air','请选择通气、通气受限，或留作未记录。');
    if(temp===null)add('temp','invalid-temperature','温度标签须在 5 至 40 ℃，每次 0.5 ℃。');
    if(!limits.light.includes(value.light))add('light','invalid-light','请选择阴影或散射光。');
    return issues.length?{issues}:{issues,box:freeze({batch:value.batch,count,water:value.water,air,temp,light:value.light})};
  }

  function assess(a,b){
    const l=inspectBox(a,'a'),r=inspectBox(b,'b'),issues=freeze([...l.issues,...r.issues]);
    if(issues.length)return freeze({ok:false,issues,differing:empty,onlyVariable:null,matched:false,
      isControlled:false,reason:'invalid-configuration'});
    const airKnown=l.box.air!==null&&r.box.air!==null;
    const differing=freeze(keys.filter(k=>(k!=='air'||airKnown)&&l.box[k]!==r.box[k]));
    const matched=l.box.batch===r.box.batch&&l.box.count===r.box.count;
    const varied=variables.filter(k=>differing.includes(k));
    const isControlled=matched&&airKnown&&varied.length===1;
    const reason=!matched?'mismatched-controls':varied.length>1?'multiple-variables':
      !airKnown?'air-unrecorded':isControlled?'controlled':'no-variable';
    return freeze({ok:true,issues,differing,onlyVariable:isControlled?varied[0]:null,
      matched,airKnown,isControlled,reason,a:l.box,b:r.box});
  }

  function validateRecords(records,count){
    const total=countOf(count);
    if(total===null)return fail(records,'invalid-count','先填写本组起始种子数（1 至 30 的整数）。');
    if(!Array.isArray(records)||records.length>11)
      return fail(records,'invalid-records','一组只可有第 0 至 10 天各一条记录。');
    const days=new Set(),out=[];
    for(const raw of records){
      if(!record(raw))return fail(records,'invalid-record','已有观察记录的格式不正确。');
      const day=dayOf(raw.day), germinated=boundedStep(raw.germinated,0,total);
      if(day===null)return fail(records,'invalid-day','观察日须是 0 至 10 的整数。');
      if(germinated===null)return fail(records,'invalid-observation','累计出胚根数须是 0 至本组起始数的整数。');
      if(days.has(day))return fail(records,'duplicate-day','同一比较组的同一天只能有一条记录。');
      days.add(day);out.push(cell(day,germinated));
    }
    out.sort((a,b)=>a.day-b.day);
    if(out.some((z,i)=>i>0&&z.germinated<out[i-1].germinated))
      return fail(records,'decreasing-observations','累计数不能比前一次已观察的累计数少。');
    if(Object.isFrozen(records)&&out.every((z,i)=>Object.isFrozen(records[i])&&
      records[i].day===z.day&&records[i].germinated===z.germinated))return done(records);
    return done(freeze(out));
  }

  function put(records,item,count){
    const existing=validateRecords(records,count);
    if(!existing.ok)return existing;
    if(!record(item))return fail(records,'invalid-record','请填写观察日与累计出胚根数。');
    const total=countOf(count),day=dayOf(item.day),germinated=boundedStep(item.germinated,0,total);
    if(day===null)return fail(records,'invalid-day','观察日须是 0 至 10 的整数。');
    if(germinated===null)return fail(records,'invalid-observation','累计出胚根数须是 0 至本组起始数的整数；缺测不要填 0。');
    let before,after,previous;
    for(const z of existing.records){
      if(z.day<day)before=z;
      else if(z.day===day)previous=z;
      else { after=z; break; }
    }
    if(before&&germinated<before.germinated)return fail(records,'below-earlier','这天的累计数不能低于更早的已观察日；原记录未改。');
    if(after&&germinated>after.germinated)return fail(records,'above-later','这天的累计数不能超过更晚的已观察日；原记录未改。');
    if(previous?.germinated===germinated)return done(existing.records);
    return done(freeze([...existing.records.filter(z=>z.day!==day),cell(day,germinated)].sort((a,b)=>a.day-b.day)));
  }

  function remove(records,day,count){
    const existing=validateRecords(records,count);
    if(!existing.ok)return existing;
    const d=dayOf(day);
    if(d===null)return fail(records,'invalid-day','观察日须是 0 至 10 的整数。');
    if(!existing.records.some(z=>z.day===d))return done(existing.records);
    return done(freeze(existing.records.filter(z=>z.day!==d)));
  }

  function rows(a,b,recA=[],recB=[]){
    const design=assess(a,b);
    if(!design.ok)return empty;
    const x=validateRecords(recA,design.a.count),y=validateRecords(recB,design.b.count);
    if(!x.ok||!y.ok)return empty;
    const mapA=new Map(x.records.map(r=>[r.day,r.germinated]));
    const mapB=new Map(y.records.map(r=>[r.day,r.germinated]));
    function reading(map,day,total){
      if(!map.has(day))return null;
      const germinated=map.get(day);
      return freeze({germinated,total,rate:100*germinated/total});
    }
    return freeze(Array.from({length:11},(_,day)=>{
      const a=reading(mapA,day,design.a.count),b=reading(mapB,day,design.b.count);
      // Calculate B−A by cross multiplication with the actual denominators.
      const delta=a&&b?100*(b.germinated*a.total-a.germinated*b.total)/(a.total*b.total):null;
      return freeze({day,a,b,delta});
    }));
  }

  const observations=values=>freeze(values.map(([day,germinated])=>cell(day,germinated)));
  const examples=freeze({
    controlled:freeze({source:'sample',label:'虚构练习：只改水条件',a:defaults.a,b:defaults.b,
      recA:observations([[0,0],[3,0],[6,0]]),recB:observations([[0,0],[3,4],[6,8]])}),
    confounded:freeze({source:'sample',label:'虚构练习：水和温度同时变',a:defaults.a,b:freeze({...defaults.b,temp:18}),
      recA:observations([[0,0],[3,0],[6,0]]),recB:observations([[0,0],[3,3],[6,6]])})
  });
  return freeze({defaults,limits,examples,assess,validateRecords,put,remove,rows});
});
