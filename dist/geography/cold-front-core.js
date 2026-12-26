/* Idealized classroom cold-front comparison, not a forecast.
 * LCL ≈ 125 m/°C times the difference between the starting T and dew point.
 * This is the simple approximation discussed in Romps (2017), not his
 * exact formula. Crossing the marker alone predicts neither cloud nor rain.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.ColdFrontCore=factory();
})(typeof globalThis==='object'?globalThis:this,function frontFactory(){
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults=freeze({temperature:20,dewA:16,dewB:12,lift:700,front:30});
  const limits=freeze({temperature:freeze([16,34]),dewA:freeze([0,34]),dewB:freeze([0,34]),
    lift:freeze([0,2000]),front:freeze([10,50])});
  const viewport=freeze({xMinKm:0,xMaxKm:60,heightMinM:0,heightMaxM:2000});
  const lclPerDegree=125, keys=Object.keys(defaults), exactByParams=new WeakMap(),zero=freeze({n:0n,e:0});
  const names={temperature:'暖空气初始温度',dewA:'A 组露点',dewB:'B 组露点',lift:'名义抬升量',front:'锋线位置'};
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

  function decimal(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    return e < -80 ? null : {n,e};
  }
  function minus(a,b){
    const e=Math.min(a.e,b.e);
    return {n:a.n*10n**BigInt(a.e-e)-b.n*10n**BigInt(b.e-e),e};
  }
  const num=z=>z.n?Number(String(z.n)+'e'+z.e):0;
  const bounds=Object.fromEntries(keys.map(k=>[k,limits[k].map(decimal)]));
  const top=decimal(viewport.heightMaxM);

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return fail('invalid-parameters','params','请填写冷锋对照的起始条件。');
    if(exactByParams.has(input))return freeze({ok:true,params:input});
    for(const key of Object.keys(input))if(!own(defaults,key))
      return fail('unknown-parameter',key,'这个参数不在理想冷锋对照里。');
    const params={},exact={};
    for(const key of keys){
      const q=decimal(own(input,key)?input[key]:defaults[key]),[lo,hi]=bounds[key];
      if(!q)return fail('invalid-number',key,`请输入${names[key]}的有效数字。`);
      if(minus(q,lo).n<0n||minus(q,hi).n>0n)
        return fail('out-of-range',key,`${names[key]}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
      exact[key]=q;params[key]=num(q);
    }
    for(const key of ['dewA','dewB'])if(minus(exact[key],exact.temperature).n>0n)
      return fail('dewpoint-above-temperature',key,`${names[key]}不能高于当前暖空气温度；原输入没有自动改值。`);
    exactByParams.set(params,exact);
    return freeze({ok:true,params:freeze(params)});
  }

  function height(t,td){
    const depression=minus(t,td);
    return {n:depression.n*BigInt(lclPerDegree),e:depression.e};
  }
  // Preserve exact decimal input when moving the parcel to a threshold.
  // A value barely outside the chamber must not become a 2000 m observation.
  function threshold(input,id){
    const check=validate(input);
    if(!check.ok||!['a','b'].includes(id))return null;
    const q=exactByParams.get(check.params);
    const z=height(q.temperature,id==='a'?q.dewA:q.dewB);
    if(minus(z,top).n>0n)return null;
    if(!z.n)return '0';
    if(z.e>=0)return String(z.n)+'0'.repeat(z.e);
    const digits=String(z.n).padStart(1-z.e,'0');
    return (digits.slice(0,z.e)+'.'+digits.slice(z.e)).replace(/0+$/,'').replace(/\.$/,'');
  }

  function solve(input){
    const check=validate(input);
    if(!check.ok)return check;
    const {params}=check,q=exactByParams.get(params);
    function group(td){
      const lcl=height(q.temperature,td);
      const margin=minus(q.lift,lcl);
      const relation=margin.n<0n?'below':margin.n>0n?'above':'equal';
      const groundSaturated=lcl.n===0n,lifted=q.lift.n>0n;
      const status=groundSaturated?'initially-saturated':relation==='equal'?'at':relation;
      return freeze({dewPoint:num(td),lcl:num(lcl),margin:num(margin),status,relation,
        groundSaturated,lifted,lclInView:minus(lcl,top).n<=0n});
    }
    return freeze({ok:true,params,viewport,groups:freeze({a:group(q.dewA),b:group(q.dewB)})});
  }

  return freeze({defaults,limits,viewport,lclPerDegree,validate,solve,threshold});
});
