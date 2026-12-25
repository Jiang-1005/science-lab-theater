/* Ideal virtual monoprotic weak acid at fixed 25 °C. Concentrations in mol/L.
 * Textbook constants, unit activity coefficients, no equipment, preparation,
 * reaction-rate, or real-solution predictions. Dilution preserves formal acid.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.WeakAcidCore=factory();
})(typeof globalThis==='object'?globalThis:this,function weakAcidFactory(){
  'use strict';
  const freeze=Object.freeze;
  const constants=freeze({temperatureC:25,Ka:1.8e-5,Kw:1e-14});
  const {Ka,Kw}=constants, waterH=Math.sqrt(Kw);
  const defaults=freeze({initial:.1,factor:10});
  const limits=freeze({initial:freeze([1e-12,.1]),factor:freeze([1,100]),pureWater:true});
  const keys=Object.keys(defaults), own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const name={initial:'初始形式酸浓度',factor:'体积倍率'};
  const zero=freeze({n:0n,e:0,value:0});
  const known=new WeakSet();
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

  function decimal(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    const value=Number(text);
    if(!m||!Number.isFinite(value))return null;
    const frac=m[3]??m[4]??'', power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    return e < -80 ? null : {n,e,value};
  }
  function compare(a,b){
    const e=Math.min(a.e,b.e);
    return a.n*10n**BigInt(a.e-e)-b.n*10n**BigInt(b.e-e);
  }
  const bounds=Object.fromEntries(keys.map(k=>[k,limits[k].map(decimal)]));
  const failure=(code,field,message)=>freeze({ok:false,code,field,message});

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return failure('invalid-parameters','params','请填写虚拟弱酸实验参数。');
    if(known.has(input))return freeze({ok:true,params:input});
    for(const key of Object.keys(input))if(!own(defaults,key))
      return failure('unknown-parameter',key,'本模型只调整初始形式酸浓度和虚拟体积倍率。');
    const params={};
    for(const k of keys){
      const z=decimal(own(input,k)?input[k]:defaults[k]);
      if(!z)return failure('invalid-number',k,`请输入${name[k]}的有效数字。`);
      if(!(k==='initial'&&z.n===0n)&&(compare(z,bounds[k][0])<0n||compare(z,bounds[k][1])>0n))
        return failure('out-of-range',k,k==='initial'?
          '初始形式酸浓度须为 0（纯水参考），或 1×10⁻¹² 至 0.1 mol/L。':
          '虚拟体积倍率须在 1 到 100 之间。');
      params[k]=z.value;
    }
    known.add(params);
    return freeze({ok:true,params:freeze(params)});
  }

  const pure=freeze({formal:0,h:waterH,oh:waterH,anion:0,undissociated:0,alpha:null,pH:7});

  function equilibrium(formal){
    if(formal===0)return pure;
    // Charge balance h-Kw/h = C*Ka/(Ka+h). Subtracting two ~1e-7 values
    // would lose useful relative precision in C=1e-14. Solve for u=h-Hwater
    // with an analytic bracket [0,C] and a cancellation-free residual.
    let lo=0,hi=formal;
    for(let i=0;i<96;i++){
      const u=lo+(hi-lo)/2;
      if(u===lo||u===hi)break;
      if(u*(2*waterH+u)/(waterH+u)-formal*Ka/(Ka+waterH+u)>0)hi=u;
      else lo=u;
    }
    const u=lo+(hi-lo)/2,h=waterH+u,oh=Kw/h;
    const sum=Ka+h,alpha=Ka/sum,anion=formal*alpha,undissociated=formal*h/sum;
    const pH=7-Math.log1p(u/waterH)/Math.LN10;
    return freeze({formal,h,oh,anion,undissociated,alpha,pH});
  }

  function solve(input){
    const q=validate(input);if(!q.ok)return q;
    const {params}=q,{initial,factor}=params,stock=equilibrium(initial);
    return freeze({ok:true,params,stock,diluted:factor===1?stock:equilibrium(initial/factor)});
  }

  function sweep(input){
    const q=validate(input);if(!q.ok)return q;
    const {params}=q;
    // Theory samples only: even spacing in log10(D), fixed domain, plus the
    // chosen comparison point with its own exact factor label.
    const factors=new Set([1,params.factor,100]);
    for(let i=1;i<40;i++)factors.add(10**(i/20));
    const points=[...factors].sort((a,b)=>a-b).map(factor=>
      freeze({factor,...equilibrium(params.initial/factor)}));
    return freeze({ok:true,params,points:freeze(points)});
  }

  return freeze({defaults,limits,constants,validate,solve,sweep});
});
