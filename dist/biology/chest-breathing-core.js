/* Ideal classroom bell-jar comparison only; values are not human or clinical. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.ChestBreathingCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze = Object.freeze, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const obj = (v) => v !== null && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]';
  const defaults = freeze({ delta: 0, outerVolume: 450, compliance: 5, tau: 1 });
  const limits = freeze({ delta: freeze([-100, 180]), outerVolume: freeze([300, 700]),
    compliance: freeze([1, 10]), tau: freeze([.25, 3]), time: freeze([0, 30]), series: freeze([2, 501]) });
  const constants = freeze({ ambientPressure: 101.325, lungBaseline: 160 });
  const names = {delta:'胸廓等效体积改变量',outerVolume:'外腔初始体积',compliance:'模型肺顺应性',tau:'模型时间常数'};
  const P = constants.ambientPressure, L0 = constants.lungBaseline;
  const slots = Object.keys(defaults);
  const facts = new WeakMap();
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });
  const reject = (state, error) => freeze({ ...error, state });
  const good = (state) => freeze({ ok: true, state });
  const abs = n => n < 0n ? -n : n;
  function r(n, d = 1n) {
    if (n === 0n) return { n:0n,d:1n };
    if (d < 0n) { n=-n;d=-d; }
    let a=abs(n),b=d;while(b) [a,b]=[b,a%b];
    return { n:n/a,d:d/a };
  }
  const zero = r(0n), maximumTime = r(30n);
  const plus = (a,b) => r(a.n*b.d+b.n*a.d,a.d*b.d);
  const sub = (a,b) => r(a.n*b.d-b.n*a.d,a.d*b.d);
  const mul = (a,b) => r(a.n*b.n,a.d*b.d);
  const div = (a,b) => r(a.n*b.d,a.d*b.n);
  const cmp = (a,b) => a.n*b.d-b.n*a.d;
  const sign = (n) => n < 0n ? -1 : n > 0n ? 1 : 0;
  const ten = k => 10n ** BigInt(k);
  function parse(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const s=String(value).trim();
    if (s.length>74) return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(s);
    if (!m) return null;
    const a=m[2]||'0', b=m[3]||m[4]||'', exp=+(m[5]||0);
    if (a.length+b.length>65||Math.abs(exp)>60) return null;
    let n=BigInt(a+b)*(m[1]==='-'?-1n:1n),places=b.length-exp;
    while (places>0&&n%10n===0n){n/=10n;places--;}
    if(places>60)return null;
    return places>=0?r(n,ten(places)):r(n*ten(-places));
  }
  function exact(a){
    if(a.d===1n)return String(a.n);
    let rest=a.d,twos=0,fives=0;
    while(rest%2n===0n){rest/=2n;twos++;}
    while(rest%5n===0n){rest/=5n;fives++;}
    const places=Math.max(twos,fives);
    if(rest!==1n||places>60)return a.n+'/'+a.d;
    const digits=String(abs(a.n)*ten(places)/a.d).padStart(places+1,'0');
    return (a.n<0n?'-':'')+digits.slice(0,-places)+'.'+digits.slice(-places);
  }
  function numeric(a){
    if(a.n===0n)return 0;
    const n=abs(a.n),scale=22+String(a.d).length-String(n).length;
    const shifted=scale>=0?n*ten(scale):n,denom=scale>=0?a.d:a.d*ten(-scale);
    return Number((a.n<0n?'-':'')+((shifted+denom/2n)/denom)+'e'+(-scale));
  }
  const bounds = Object.fromEntries(slots.map((id)=>[id,limits[id].map(parse)]));
  const exactP = parse(P), two = r(2n), four = r(4n), scale = ten(330);
  function intSqrt(n) {
    if(n<2n)return n;
    let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));
    for(;;){const next=(x+n/x)/2n;if(next>=x)return x;x=next;}
  }
  function rootOf(sum, product) {
    if(product.n===0n)return zero;
    const disc=sub(mul(sum,sum),mul(four,product));
    const n=intSqrt(disc.n),d=intSqrt(disc.d);
    if(n*n===disc.n&&d*d===disc.d)return div(sub(sum,r(n,d)),two);
    const lo=intSqrt(disc.n*scale*scale/disc.d);
    return div(sub(sum,r(2n*lo+1n,2n*scale)),two);
  }
  // Compare the new and old smaller roots exactly without subtracting their
  // floating projections. A shared root of two quadratic polynomials must
  // equal (new product − old product)/(new sum − old sum).
  function rootChange(before, after) {
    const S=sub(after.sum,before.sum), Q=sub(after.product,before.product);
    let order=sign(Q.n);
    if(S.n!==0n){
      const cross=div(Q,S);
      const oldToCross=cmp(cross,div(before.sum,two))>=0n?-1:
        -sign(sub(sub(mul(before.sum,cross),mul(cross,cross)),before.product).n);
      order=-sign(S.n)*oldToCross;
    }
    if(order===0)return 0;
    const estimate=Math.abs(numeric(sub(after.root,before.root)));
    return order*(estimate||Number.MIN_VALUE);
  }
  function model(raw) {
    if (!obj(raw)) return fail('params','invalid-params','请填写模型的体积和阻尼参数。');
    for(const id of Object.keys(raw)) if(!slots.includes(id)) return fail(id,'unknown-param','该参数不属于这个教具模型。');
    const exactParams = {}, params = {}, rawParams = {};
    for(const id of slots){
      const q=parse(own(raw,id)?raw[id]:defaults[id]);
      if(!q)return fail(id,'invalid-number','请输入有效的'+names[id]+'。');
      if(cmp(q,bounds[id][0])<0n||cmp(q,bounds[id][1])>0n)
        return fail(id,'out-of-range',names[id]+'须在 '+limits[id][0]+' 到 '+limits[id][1]+' 之间。');
      params[id]=numeric(q);exactParams[id]=exact(q);rawParams[id]=q;
    }
    const k=mul(exactP,rawParams.compliance);
    const sum=plus(plus(rawParams.outerVolume,rawParams.delta),k);
    const product=mul(k,rawParams.delta),root=rootOf(sum,product);
    return {ok:true,params:freeze(params),paramsExact:freeze(exactParams),eq:numeric(root),
      otherRoot:numeric(sub(sum,root)),sum,product,root};
  }
  function timeFrom(raw, field){
    const t=parse(raw);
    if(!t)return fail(field,'invalid-time','请输入有效的模型秒数。');
    if(cmp(t,zero)<0n||cmp(t,maximumTime)>0n)
      return fail(field,'time-out-of-range','每段模型时间须在 0 到 30 秒之间。');
    return {ok:true,t};
  }
  const truthZero = n => n === 0 ? 0 : n;
  function chamber(config, start, initialGap, time, sealed, skipped) {
    const {params,eq,otherRoot}=config;
    const target=sealed?eq:0;
    // Calculate displacement and remaining distance independently: the latter
    // carries a real nonzero flow even after the display coordinates coincide.
    const rate=-time/params.tau;
    const progress=-Math.expm1(rate);
    const rawGap=initialGap*Math.exp(rate);
    const gap=initialGap===0?0:rawGap||Math.sign(initialGap)*Number.MIN_VALUE;
    const swept=initialGap*progress;
    const x=initialGap===0?target:time===0?start:start+swept;
    // Integral of the current segment's airway flux since its own baseline.
    // A direct steady-state jump does not represent elapsed airflow.
    const transfer=skipped?null:progress===0||initialGap===0?0:swept||Math.sign(initialGap)*Number.MIN_VALUE;
    const outerVolume=params.outerVolume+params.delta-x;
    const outerGauge=sealed?truthZero(-P*((params.delta-x)/outerVolume)):0;
    const elasticPressure=truthZero(x/params.compliance);
    // Same elastic/ideal-gas model, factorised (not a second independent
    // pressure rule). Near equilibrium, use the analytic remainder directly.
    const airwayGauge=sealed?truthZero(-gap*(otherRoot-x)/(params.compliance*outerVolume)):
      truthZero(-gap/params.compliance);
    const unroundedFlow=gap/params.tau;
    const flow=gap===0?0:unroundedFlow||Math.sign(gap)*Number.MIN_VALUE;
    return freeze({x:truthZero(x),equilibriumX:target,lungVolume:L0+x,outerVolume,
      outerPressure:P+outerGauge,outerGauge,elasticPressure,airwayGauge,flow,transfer,
      flowBelowPrecision:gap!==0&&(rawGap===0||unroundedFlow===0),
      direction:flow>0?'in':flow<0?'out':'zero',steady:initialGap===0});
  }
  function part(config,state,t){
    const time=numeric(t);
    return freeze({ok:true,params:config.params,paramsExact:config.paramsExact,constants,
      time,timeExact:exact(t),equilibrated:state.command,
      sealed:chamber(config,state.startS,state.gapS,time,true,state.command),open:chamber(config,state.startO,state.gapO,time,false,state.command)});
  }
  function make(config, dynamic, time){
    const q=part(config,dynamic,time);
    facts.set(q,{config,dynamic,time});
    return q;
  }
  function neutral(config){return {startS:0,startO:0,gapS:config.eq,gapO:0,command:false};}
  function initial(input=defaults){
    const config=model(input);
    return config.ok?make(config,neutral(config),zero):config;
  }
  function solve(input=defaults,time=0){
    const config=model(input);
    if(!config.ok)return config;
    const position=timeFrom(time,'time');
    return position.ok?make(config,neutral(config),position.t):position;
  }
  const missing=()=>fail('state','invalid-state','先打开虚拟胸廓模型。');
  function snapshot(state){return facts.has(state)?state:missing();}
  function configure(state,patch){
    const previous=facts.get(state);
    if(!previous)return reject(null,missing());
    if(!obj(patch))return reject(state,fail('params','invalid-params','请填写模型的体积和阻尼参数。'));
    const config=model({...previous.config.paramsExact,...patch});
    if(!config.ok)return reject(state,config);
    if(slots.every((id)=>config.paramsExact[id]===previous.config.paramsExact[id]))return good(state);
    const old=previous.dynamic;
    const tail= Math.exp(-state.time/state.params.tau);
    // A tau-only change must preserve the unrounded remaining displacement.
    // For another equilibrium, move that target, not the current lung shape.
    const gapS=truthZero(rootChange(previous.config,config)+old.gapS*tail);
    const gapO=truthZero(old.gapO*tail);
    return good(make(config,{startS:state.sealed.x,startO:state.open.x,gapS,gapO,command:false},zero));
  }
  function advance(state,dt){
    const old=facts.get(state);
    if(!old)return reject(null,missing());
    const change=timeFrom(dt,'dt');
    if(!change.ok)return reject(state,change);
    const result=plus(old.time,change.t);
    if(cmp(result,maximumTime)>0n)return reject(state,fail('dt','epoch-limit','本段模型到达 30 秒的显示窗口。'));
    return good(change.t.n===0n?state:make(old.config,old.dynamic,result));
  }
  // A real frame can straddle the epoch end. Clamp only that clock, never
  // a requested step or forecast; retain the current stroke's initial gap.
  function advanceFrame(state,seconds){
    const next=advance(state,Number.isFinite(seconds)?Math.min(seconds,limits.time[1]):seconds);
    if(next.code!=='epoch-limit')return next;
    const old=facts.get(state);
    return good(cmp(old.time,maximumTime)===0n?state:make(old.config,old.dynamic,maximumTime));
  }
  function equilibrate(state){
    const old=facts.get(state);
    if(!old)return reject(null,missing());
    return good(old.dynamic.command?state:make(old.config,{startS:old.config.eq,startO:0,gapS:0,gapO:0,command:true},old.time));
  }
  function series(state,options={}){
    const old=facts.get(state);
    if(!old)return missing();
    if(!obj(options)||Object.keys(options).some((id)=>id!=='duration'&&id!=='count'))
      return fail('options','invalid-series','只能指定预览时长和公共采样点数。');
    const count=own(options,'count')?options.count:81;
    if(!Number.isInteger(count)||count<limits.series[0]||count>limits.series[1])
      return fail('count','invalid-count','公共采样点数须是 2 到 501 的整数。');
    const remaining=sub(maximumTime,old.time);
    const defaultDuration=cmp(remaining,r(12n))<0n?remaining:r(12n);
    const duration=own(options,'duration')?timeFrom(options.duration,'duration'):{ok:true,t:defaultDuration};
    if(!duration.ok)return duration;
    if(cmp(duration.t,remaining)>0n)return fail('duration','epoch-limit','预览必须留在本段 30 秒的显示窗口。');
    const frames=duration.t.n===0n?[state]:Array.from({length:count},(_,i)=>
      i===0?state:part(old.config,old.dynamic,plus(old.time,mul(duration.t,r(BigInt(i),BigInt(count-1))))));
    return freeze({ok:true,theoretical:true,timeStart:state.time,timeEnd:frames.at(-1).time,
      params:state.params,paramsExact:state.paramsExact,frames:freeze(frames)});
  }
  return freeze({constants,defaults,limits,initial,solve,snapshot,configure,advance,advanceFrame,equilibrate,series});
});
