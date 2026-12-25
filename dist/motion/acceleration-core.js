/* Ideal horizontal cart, SI units, right positive.
 * A force is the signed net horizontal force for this trial. The first
 * track-end contact terminates the model; no impact motion is simulated.
 */
(function attach(root,factory) {
  if (typeof module==='object'&&module.exports) module.exports=factory();
  else if (typeof define==='function'&&define.amd) define([],factory);
  else root.AccelerationCore=factory();
})(typeof globalThis==='object'?globalThis:this,function accelerationFactory(){
  'use strict';
  const freeze=Object.freeze, track=freeze({min:0,max:4});
  const defaults=freeze({mass:1,force:2,x0:1,v0:0,duration:2});
  const limits=freeze({mass:freeze([.20,3]),force:freeze([-8,8]),x0:freeze([.25,3.75]),
    v0:freeze([-2,2]),duration:freeze([.5,5]),count:freeze([2,600])});
  const defaultsKeys=Object.keys(defaults);
  const names={mass:'小车质量',force:'水平净力',x0:'初始位置',v0:'初速度',duration:'观察时长'};
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const zero=freeze({n:0n,d:1n}), two=freeze({n:2n,d:1n}), four=freeze({n:4n,d:1n});
  const exactByParams=new WeakMap();
  const abs=n=>n<0n?-n:n, sign=n=>n<0n?-1:n>0n?1:0, pow=n=>10n**BigInt(n);
  function gcd(a,b) { a=abs(a); while(b) [a,b]=[b,a%b]; return a; }
  function q(n,d=1n){
    if(!n)return zero;
    if(d<0n){n=-n;d=-d;}
    const g=gcd(n,d);
    return {n:n/g,d:d/g};
  }
  function decimal(raw){
    if(typeof raw!=='string'&&typeof raw!=='number') return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    if(e < -80)return null;
    return e>=0?q(n*pow(e)):q(n,pow(-e));
  }
  const neg=a=>({n:-a.n,d:a.d});
  const plus=(a,b)=>q(a.n*b.d+b.n*a.d,a.d*b.d);
  const minus=(a,b)=>plus(a,neg(b));
  const times=(a,b)=>q(a.n*b.n,a.d*b.d);
  const divide=(a,b)=>q(a.n*b.d,a.d*b.n);
  const cmp=(a,b)=>sign(a.n*b.d-b.n*a.d);
  const sq=a=>times(a,a);
  function number(v){
    if(!v.n)return 0;
    if(v.d===1n)return Number(v.n);
    const n=abs(v.n),width=21+v.d.toString().length-n.toString().length;
    const numerator=width>=0?n*pow(width):n,denominator=width>=0?v.d:v.d*pow(-width);
    const digits=(numerator+denominator/2n)/denominator;
    return Number((v.n<0n?'-':'')+digits+'e'+(-width));
  }
  function sqrt(v){
    if(!v.n)return 0;
    const k=Math.floor((v.n.toString().length-v.d.toString().length)/2);
    const scaled=k>=0?{n:v.n,d:v.d*pow(2*k)}:{n:v.n*pow(-2*k),d:v.d};
    return Math.sqrt(number(scaled))*10**k;
  }
  const exactLimits=Object.fromEntries(Object.entries(limits).map(([k,ends])=>[k,ends.map(decimal)]));
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return fail('invalid-parameters','params','请填写理想轨道的初始条件。');
    if(exactByParams.has(input))return freeze({ok:true,params:input});
    for(const key of Object.keys(input))if(!own(defaults,key))
      return fail('unknown-parameter',key,'这个参数不在理想水平轨道模型里。');
    const params={}, exact={};
    for(const key of defaultsKeys){
      const raw=decimal(own(input,key)?input[key]:defaults[key]);
      if(!raw)return fail('invalid-number',key,`请输入${names[key]}的有效数字。`);
      const [lo,hi]=exactLimits[key];
      if(cmp(raw,lo)<0||cmp(raw,hi)>0)
        return fail('out-of-range',key,`${names[key]}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
      exact[key]=raw; params[key]=number(raw);
    }
    exactByParams.set(params,exact);
    return freeze({ok:true,params:freeze(params)});
  }

  // Compare the rational signed number x with s√D exactly, without ever
  // subtracting nearly identical floating roots.
  function againstRoot(x,s,d){
    if(s===0)return sign(x.n);
    const xSign=sign(x.n);
    if(xSign!==s)return xSign<s?-1:1;
    return s*cmp(sq(x),d);
  }

  function firstAtEnd(exact,B,end){
    // Multiply x(t)=end by 2m:
    // force * t² + (2m*v0)*t + 2m*(x0-end) = 0.
    const twiceMass=times(two,exact.mass);
    const A=exact.force,C=times(twiceMass,minus(exact.x0,q(BigInt(end))));
    if(!A.n){
      if(!B.n)return null;
      const t=divide(neg(C),B);
      if(t.n<=0n)return null;
      return {ode:'linear',t,time:number(t),end,approachVelocity:number(exact.v0),kind:'moving-contact'};
    }
    const D=minus(sq(B),times(four,times(A,C)));
    if(D.n<0n)return null;
    const a=number(A),b=number(B);
    if(!D.n){
      const t=divide(neg(B),times(two,A));
      if(t.n<=0n)return null;
      return {ode:'linear',t,time:number(t),end,approachVelocity:0,kind:'tangent-contact'};
    }
    const root=sqrt(D), denominator=times(two,A), stableSign=B.n<0n?1:-1;
    const stable=-.5*(b-stableSign*root);
    const direct=stable/a, reciprocal=number(C)/stable;
    // Root order follows the sign of 2A. Ordering by sign, rather than by an
    // approximate time, distinguishes the *first* of two near-tangent roots.
    for(const side of A.n>0n?[-1,1]:[1,-1]){
      const time=side===stableSign?direct:reciprocal;
      if(time<=0||!Number.isFinite(time))continue;
      return {ode:'quadratic',D,B,denominator,side,time,end,
        approachVelocity:side*root/number(twiceMass),kind:'moving-contact'};
    }
    return null;
  }

  function context(params){
    const exact=exactByParams.get(params), twoMass=times(two,exact.mass);
    const B=times(twoMass,exact.v0);
    // The two ends are 4 m apart. Within the allowed observation window even
    // the fastest cart takes far longer to cover that than floating precision.
    const candidates=[firstAtEnd(exact,B,track.min),firstAtEnd(exact,B,track.max)]
      .filter(e=>e&&reached(e,exact.duration)).sort((a,b)=>a.time-b.time);
    const end=candidates[0]??null;
    const terminal=end?freeze({time:end.time,end:end.end,approachVelocity:end.approachVelocity,kind:end.kind}):null;
    return {params,exact,twoMass,end,terminal,a:number(divide(exact.force,exact.mass))};
  }

  function reached(e,t){
    if(e.ode==='linear')return cmp(t,e.t)>=0;
    const projection=plus(times(e.denominator,t),e.B);
    const relation=againstRoot(projection,e.side,e.D);
    return e.denominator.n>0n?relation>=0:relation<=0;
  }

  function frame(ctx,t){
    const {params,exact,end,terminal,twoMass,a}=ctx;
    if(end&&reached(end,t))return freeze({ok:true,params,time:terminal.time,x:terminal.end,
      v:terminal.approachVelocity,a,status:'track-end',terminal});
    const v=divide(plus(times(exact.mass,exact.v0),times(exact.force,t)),exact.mass);
    const x=divide(plus(times(twoMass,plus(exact.x0,times(exact.v0,t))),times(exact.force,sq(t))),twoMass);
    return freeze({ok:true,params,time:number(t),x:number(x),v:number(v),a,
      status:t.n===0n?'ready':cmp(t,exact.duration)===0?'window-end':'running',terminal:null});
  }

  function solve(input,t=0){
    const checked=validate(input);if(!checked.ok)return checked;
    const exact=exactByParams.get(checked.params),time=decimal(t);
    if(!time)return fail('invalid-time','time','请输入有效的观察时刻。');
    if(time.n<0n||cmp(time,exact.duration)>0)
      return fail('time-out-of-range','time','观察时刻须在 0 至本次设定时长之间。');
    return frame(context(checked.params),time);
  }

  function series(input,count=80){
    const checked=validate(input);if(!checked.ok)return checked;
    const samples=decimal(count),[lo,hi]=exactLimits.count;
    if(!samples||samples.d!==1n||cmp(samples,lo)<0||cmp(samples,hi)>0)
      return fail('invalid-count','count','取样点数须是 2 至 600 的整数。');
    const ctx=context(checked.params),frames=[];
    for(let i=0n;i<samples.n;i++){
      const t=times(ctx.exact.duration,q(i,samples.n-1n)),state=frame(ctx,t);
      // An exactly earlier sample and an irrational contact may round to the
      // same public Number. Do not publish two observations at that timestamp.
      if(state.status==='track-end'&&frames.length&&state.time<=frames.at(-1).time)frames.pop();
      frames.push(state);
      if(state.status==='track-end')break;
    }
    return freeze({ok:true,params:checked.params,frames:freeze(frames),terminal:frames.at(-1).terminal});
  }

  function sameSettings(first,second){
    const a=exactByParams.get(first),b=exactByParams.get(second);
    return !!a&&!!b&&defaultsKeys.every(k=>cmp(a[k],b[k])===0);
  }

  function sameSettingsExceptMass(first,second){
    // Observations retain their validated, exact decimals even when both
    // public Number readouts display the same force, position or duration.
    const a=exactByParams.get(first),b=exactByParams.get(second);
    return !!a&&!!b&&defaultsKeys.every(k=>k==='mass'||cmp(a[k],b[k])===0);
  }

  return freeze({defaults,limits,track,validate,solve,series,sameSettingsExceptMass,sameSettings});
});
