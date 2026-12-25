/* Two finite cups of homogeneous salt solution. All masses are grams.
 * SaltCore owns preparation/range checking and public measurement.
 * Exact rational bookkeeping prevents repeated decimal pours from making or losing salt or water.
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) {
    let local;
    try { local = require('./salt-core.js'); }
    catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND' || !e.message.includes("Cannot find module './salt-core.js'")) throw e;
    }
    module.exports = factory(() => local || root.SaltCore);
  } else if (typeof define === 'function' && define.amd) {
    define(['./salt-core'], core => factory(() => core));
  } else {
    root.SaltCustom = factory(() => root.SaltCore);
  }
})(typeof globalThis === 'object' ? globalThis : this, function factory(getCore) {
  'use strict';
  const freeze = Object.freeze, defaults = freeze({salt:10,water:90,portionA:.5});
  const capacity = 180, off = new WeakMap();
  const zero = freeze({n:0n,d:1n}), one = freeze({n:1n,d:1n}), cap = freeze({n:180n,d:1n});
  const cup0 = freeze({s:zero,m:zero});
  const abs = n => n < 0n ? -n : n;
  function gcd(n,d) {
    n = abs(n);
    while (d) [n,d] = [d,n%d];
    return n;
  }
  function rat(n,d=1n) {
    if (n===0n) return zero;
    const g=gcd(n,d);
    return {n:n/g,d:d/g};
  }
  function sum(a,b) {
    if (!a.n) return b;
    if (!b.n) return a;
    const g=gcd(a.d,b.d);
    return rat(a.n*(b.d/g)+b.n*(a.d/g),a.d/g*b.d);
  }
  const minus=(a,b)=>sum(a,{n:-b.n,d:b.d});
  function times(a,b) {
    if (!a.n||!b.n) return zero;
    const i=gcd(a.n,b.d), j=gcd(b.n,a.d);
    return {n:a.n/i*(b.n/j),d:a.d/j*(b.d/i)};
  }
  const divide=(a,b)=>times(a,{n:b.d,d:b.n}); // denominator is a positive measured mass
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const joined=(a,b)=>({s:sum(a.s,b.s),m:sum(a.m,b.m)});
  const remainder=(a,b)=>({s:minus(a.s,b.s),m:minus(a.m,b.m)});
  const isCup=k=>k==='a'||k==='b';
  const other=k=>k==='a'?'b':'a';
  const kinds=new Set(['addWater','discard','transfer']);

  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  function read(raw) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return null;
    const value=String(raw).trim();
    if (value.length>160 || !Number.isFinite(Number(value))) return null;
    const m=pattern.exec(value);
    if (!m) return null;
    const fraction=m[3]??m[4]??'', exponent=Number(m[5]??0);
    if (Math.abs(exponent)>400) return null;
    const n=BigInt((m[2]??'0')+fraction)*(m[1]==='-'?-1n:1n);
    const shift=exponent-fraction.length;
    return shift>=0 ? rat(n*10n**BigInt(shift)) : rat(n,10n**BigInt(-shift));
  }

  function numeric(r) {
    if (!r.n) return 0;
    if (r.d===1n) return Number(r.n);
    // Avoid Infinity/Infinity when a long chain yields a large numerator and
    // denominator. Round to 20 decimal significant digits before conversion.
    const n=abs(r.n), d=r.d, scale=20+d.toString().length-n.toString().length;
    const a=scale>=0?n*10n**BigInt(scale):n, b=scale>=0?d:d*10n**BigInt(-scale);
    const digit=(a+b/2n)/b;
    return Number((r.n<0n?'-':'')+digit+'e'+(-scale));
  }
  // The original scale exposes Numbers. Check they still describe the exact
  // internal mixture before displaying them; subnormal salt and water can both
  // be nonzero yet make a legal 1:5 mixture appear to contain 25% salt.
  const minNormal=2**-1022;
  const isSubnormal=x=>x>0&&x<minNormal;
  const readingAgrees=(shown,ideal)=>shown===ideal||
    Math.abs(shown-ideal)<=32*Number.EPSILON*Math.max(Math.abs(shown),Math.abs(ideal));
  function measure(C,cup) {
    const w=minus(cup.m,cup.s);
    if (cup.s.n<0n||w.n<0n) return null;
    const q=C.measure(numeric(cup.s),numeric(w));
    if (!q||(cup.s.n>0n&&!(q.salt>0&&q.fraction>0))||(w.n>0n&&!(q.water>0))) return null;
    if (!cup.m.n||![q.salt,q.water,q.mass,q.fraction].some(isSubnormal)) return q;
    const ratio=numeric(divide(cup.s,cup.m)),mass=numeric(cup.m);
    return readingAgrees(q.mass,mass)&&readingAgrees(q.fraction,ratio)?q:null;
  }
  function concentrationRelation(a,b) {
    if (!a.m.n||!b.m.n) return null;
    // Compare the exact fractions without building/reducing two new ratios.
    const order=a.s.n*a.m.d*b.s.d*b.m.n-b.s.n*b.m.d*a.s.d*a.m.n;
    return order<0n?'<':order>0n?'>':'=';
  }
  function snapshot(C, model) {
    const pair=joined(model.a,model.b);
    if (cmp(sum(pair.s,model.d.s),model.stock.s)!==0n ||
        cmp(sum(pair.m,model.d.m),sum(model.stock.m,model.added))!==0n) return null;
    const a=measure(C,model.a), b=measure(C,model.b), discarded=measure(C,model.d), retained=measure(C,pair);
    const addedWater=numeric(model.added);
    if (!a||!b||!discarded||!retained||!Number.isFinite(addedWater)) return null;
    const ledger=freeze({addedWater,discarded,retained});
    // Pure water still has a zero fraction; no comparison exists for an empty cup.
    const state=freeze({stock:model.original,a,b,portionA:numeric(model.ratio),capacity,ledger,
      concentrationRelation:concentrationRelation(model.a,model.b)});
    off.set(state,model);
    return state;
  }
  const fail=(state,code,message,field)=>freeze({ok:false,code,message,state,...(field?{field}:{})});
  const precision=state=>fail(state,'precision-limit','这个量太小或太细，现有读数不能可靠表示；请换一个可测的小数。');
  const overflow=(state,k,field)=>fail(state,'cup-overflow',k.toUpperCase()+' 杯装不下这次液体；上限是 180 g，不是体积刻度。',field);
  const ready=C=>typeof C?.measure==='function'&&typeof C.prepare==='function'&&!!C.limits;

  function prepare(raw=defaults) {
    const C=getCore();
    if (!ready(C)) return fail(null,'missing-core','原盐水配制模型未加载。');
    if (!raw||typeof raw!=='object'||Array.isArray(raw)) return fail(null,'invalid-params','请填写盐、水以及 A 杯分得的比例。');
    const s=read(raw.salt), w=read(raw.water), ratio=read(raw.portionA);
    for(const [value,field,label] of [[s,'salt','盐质量'],[w,'water','水质量'],[ratio,'portionA','A 杯比例']])
      if(!value||value.n<0n) return fail(null,'invalid-number',label+'须填写非负的有限数字。',field);
    if(cmp(ratio,one)>0n) return fail(null,'invalid-portion','A 杯比例须在 0 到 1；B 杯分得其余。','portionA');
    const p=numeric(ratio);
    if(ratio.n>0n&&cmp(ratio,one)<0n&&(p===0||p===1)) return precision(null);
    if(!w.n||cmp(s,read(C.limits.saltMax))>0n||cmp(w,read(C.limits.waterMax))>0n||
        cmp(s,times(w,read(C.limits.ratioMax)))>0n)
      return fail(null,'invalid-recipe','这组盐和水超出配制范围。要有水，盐不超过 20 g、水不超过 180 g，盐与水不高于 1∶5。');
    const stock={s,m:sum(s,w)};
    if(!measure(C,stock)) return precision(null);
    const original=C.prepare(numeric(s),numeric(w));
    if(!original) return precision(null);
    // Both endpoints are genuine empty cups. For any interior share the two
    // rational components are preserved, including the small cup near an endpoint.
    const a={s:times(s,ratio),m:times(stock.m,ratio)}, b=remainder(stock,a);
    for(const [id,cup] of [['a',a],['b',b]]) if(cmp(cup.m,cap)>0n) return overflow(null,id,'portionA');
    const state=snapshot(C,{stock,original,a,b,ratio,added:zero,d:cup0});
    return state?freeze({ok:true,state}):precision(null);
  }

  function act(state,action) {
    const old=off.get(state), C=getCore();
    if(!old) return fail(null,'invalid-state','请先配制并分杯，再选择操作。');
    if(!ready(C)) return fail(state,'missing-core','原盐水配制模型未加载。');
    if(!action||!kinds.has(action.kind)) return fail(state,'invalid-action','请选择加水、倒出或倒到另一杯。','kind');
    const {kind,from,amount}=action;
    if(!isCup(from)) return fail(state,'invalid-cup','请选择 A 杯或 B 杯。','from');
    const to=kind==='transfer' ? (action.to===undefined?other(from):action.to) : kind==='addWater'?from:'waste';
    if(kind==='transfer'&&(!isCup(to)||to===from))
      return fail(state,'invalid-destination','倒到另一杯，源杯和接收杯不能相同。','to');
    if(kind!=='addWater'&&!old[from].m.n)
      return fail(state,'empty-source','所选杯是空的，没有可倒出的液体。','from');
    const m=amount==='all'&&kind!=='addWater'?old[from].m:read(amount);
    if(!m||m.n<=0n) return fail(state,'invalid-amount','操作量须大于 0 g。','amount');
    if(!numeric(m)) return precision(state);
    if(kind!=='addWater'&&cmp(m,old[from].m)>0n)
      return fail(state,'insufficient-liquid','杯中液体不够，不能倒出这个质量。','amount');

    const next={...old};
    let moving;
    if(kind==='addWater') {
      moving={s:zero,m};
      next[from]=joined(old[from],moving);
      if(cmp(next[from].m,cap)>0n) return overflow(state,from,'amount');
      next.added=sum(old.added,m);
    } else {
      moving={s:divide(times(old[from].s,m),old[from].m),m};
      next[from]=remainder(old[from],moving);
      if(kind==='transfer') {
        next[to]=joined(old[to],moving);
        if(cmp(next[to].m,cap)>0n) return overflow(state,to,'amount');
      } else next.d=joined(old.d,moving);
    }
    const moved=measure(C,moving), fresh=moved&&snapshot(C,next);
    if(!fresh) return precision(state);
    const motion=freeze({kind,from:kind==='addWater'?'supply':from,to,amount:numeric(m)});
    return freeze({ok:true,state:fresh,moved,motion});
  }

  return freeze({defaults,capacity,prepare,act});
});
