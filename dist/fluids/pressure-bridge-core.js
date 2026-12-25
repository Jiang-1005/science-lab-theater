/* Open, stationary, homogeneous liquid; one completely submerged block with
 * horizontal equal faces and vertical sides. No contact, no changing water
 * level, not an instrument. Depths cm, common face area cm², pressure Pa,
 * forces N. Top/bottom forces are magnitudes (down and up respectively).
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.PressureBridgeCore=factory();
})(typeof globalThis==='object'?globalThis:this,function bridgeFactory(){
  'use strict';
  const freeze=Object.freeze,tankDepth=18,minClearance=.5;
  const defaults=freeze({rho:1000,g:9.8,area:100,thickness:4,topDepth:2,lowering:2});
  const limits=freeze({rho:freeze([600,1500]),g:freeze([1,15]),area:freeze([4,196]),
    thickness:freeze([.5,8]),topDepth:freeze([.5,10]),lowering:freeze([0,4])});
  const keyList=Object.keys(defaults),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const names={rho:'液体密度',g:'重力加速度',area:'顶底共同面积',thickness:'块厚',topDepth:'起始顶面深度',lowering:'整体下移'};
  const exactByParams=new WeakMap(),zero=freeze({n:0n,e:0});
  const decimalRE=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});

  function decimal(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw).trim(),m=text.length<=96?decimalRE.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    return e < -80 ? null : {n,e};
  }
  const num=x=>x.n?Number(String(x.n)+'e'+x.e):0;
  function add(a,b){
    const e=Math.min(a.e,b.e);
    return {n:a.n*10n**BigInt(a.e-e)+b.n*10n**BigInt(b.e-e),e};
  }
  const sub=(a,b)=>add(a,{n:-b.n,e:b.e});
  const cmp=(a,b)=>sub(a,b).n;
  const mul=(a,b)=>({n:a.n*b.n,e:a.e+b.e});
  const shift=(a,e)=>({n:a.n,e:a.e+e});
  const liquidHeight=decimal(tankDepth),gap=decimal(minClearance);
  const maxBottom=sub(liquidHeight,gap);
  const exactLimits=Object.fromEntries(keyList.map(k=>[k,limits[k].map(decimal)]));

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return fail('invalid-parameters','params','请填写全浸没块的模型参数。');
    if(exactByParams.has(input))return freeze({ok:true,params:input});
    for(const key of Object.keys(input))if(!own(defaults,key))
      return fail('unknown-parameter',key,'这个参数不在全浸没静液体模型中。');
    const params={},exact={};
    for(const key of keyList){
      const q=decimal(own(input,key)?input[key]:defaults[key]),[lo,hi]=exactLimits[key];
      if(!q)return fail('invalid-number',key,`请输入${names[key]}的有效数字。`);
      if(cmp(q,lo)<0n||cmp(q,hi)>0n)
        return fail('out-of-range',key,`${names[key]}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
      exact[key]=q;params[key]=num(q);
    }
    const deepest=add(add(exact.topDepth,exact.thickness),exact.lowering);
    if(cmp(deepest,maxBottom)>0n)
      return fail('bottom-clearance','lowering','下移后的块底须至少高于槽底 0.5 cm。请减小起始顶深、块厚或下移量；没有自动改值。');
    exactByParams.set(params,exact);
    return freeze({ok:true,params:freeze(params)});
  }

  function solve(input){
    const check=validate(input);if(!check.ok)return check;
    const {params}=check,q=exactByParams.get(params);
    const rhoG=mul(q.rho,q.g),paPerCm=shift(rhoG,-2),areaM2=shift(q.area,-4);
    const pressureDifferencePa=num(mul(paPerCm,q.thickness));
    const volume=mul(q.area,q.thickness),volumeM3=shift(volume,-6);
    // Compute net force directly from the displaced volume. No subtraction
    // of two rounded positive readings, and no dependence on burial depth.
    const buoyantForceN=num(mul(rhoG,volumeM3));
    function state(top){
      const bottom=add(top,q.thickness);
      const topPressure=mul(paPerCm,top),bottomPressure=mul(paPerCm,bottom);
      return freeze({topDepth:num(top),bottomDepth:num(bottom),clearance:num(sub(liquidHeight,bottom)),
        topPressurePa:num(topPressure),bottomPressurePa:num(bottomPressure),pressureDifferencePa,
        topForceN:num(mul(topPressure,areaM2)),bottomForceN:num(mul(bottomPressure,areaM2)),buoyantForceN});
    }
    const increase=mul(paPerCm,q.lowering);
    const comparison=freeze({pressureIncreasePa:num(increase),forceIncreaseN:num(mul(increase,areaM2)),
      pressureDifferencePa,buoyantForceN,volumeCm3:num(volume),volumeM3:num(volumeM3),changeBuoyancyN:0});
    return freeze({ok:true,params,tankDepth,minClearance,before:state(q.topDepth),
      after:state(add(q.topDepth,q.lowering)),comparison});
  }

  return freeze({defaults,limits,tankDepth,minClearance,validate,solve});
});
