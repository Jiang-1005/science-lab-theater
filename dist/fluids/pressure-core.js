/* Open tank of homogeneous fluid at rest. Gauge pressure relative to the
 * same free surface for both probes; geometry in cm, pressure in Pa.
 * The pressure tap point is independent of probe orientation. This ideal
 * model does not represent flowing liquid or validate a real instrument.
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.PressureCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function pressureFactory() {
  'use strict';
  const freeze = Object.freeze, rangePa = 3000;
  const defaults = freeze({rho:1000,g:9.8,level:12,aHeight:10,bHeight:8,aAngle:0,bAngle:90});
  const limits = freeze({rho:freeze([600,1500]),g:freeze([1,15]),level:freeze([3,18]),
    aHeight:freeze([.5,17.5]),bHeight:freeze([.5,17.5]),aAngle:freeze([0,360]),bAngle:freeze([0,360])});
  const exclusiveMax = freeze(['aAngle','bAngle']);
  const names = freeze({rho:'液体密度',g:'重力加速度',level:'液面高度',aHeight:'A 取压点高度',
    bHeight:'B 取压点高度',aAngle:'A 朝向角',bAngle:'B 朝向角'});
  const namesInOrder = Object.keys(defaults);
  const owns = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const exactByParams = new WeakMap();
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const zero = freeze({ n:0n,e:0 });

  // Parse once into a decimal pair. Crossing the surface or the full-scale
  // mark is not decided by the rounded labels or the Float64 output.
  function decimal(raw) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return null;
    const text = String(raw).trim(), m = text.length <= 96 ? pattern.exec(text) : null;
    if (!m || !Number.isFinite(Number(text))) return null;
    const fraction = m[3] ?? m[4] ?? '', power = Number(m[5] ?? 0);
    if (Math.abs(power) > 80) return null;
    let n = BigInt((m[2] ?? '0') + fraction) * (m[1] === '-' ? -1n : 1n), e = power-fraction.length;
    if (!n) return zero;
    while (n%10n === 0n) { n /= 10n; e++; }
    return e < -80 ? null : {n,e};
  }
  const number = d => d.n ? Number(`${d.n}e${d.e}`) : 0;
  const scale = (z,power) => z * 10n ** BigInt(power);
  function minus(a,b) {
    const e = Math.min(a.e,b.e);
    return {n:scale(a.n,a.e-e)-scale(b.n,b.e-e),e};
  }
  const compare = (a,b) => minus(a,b).n;
  const ends = Object.fromEntries(Object.entries(limits).map(([k,v]) => [k,v.map(decimal)]));
  const cap = decimal(rangePa), fail = (code,field,message) => freeze({ok:false,code,field,message});

  function validate(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      return fail('invalid-parameters','params','请填写静水压强实验参数。');
    if (exactByParams.has(input)) return freeze({ok:true,params:input});
    for (const key of Object.keys(input)) if (!owns(defaults,key))
      return fail('unknown-parameter',key,'这个参数不在静水压强实验里。');
    const params = {}, exact = {};
    for (const key of namesInOrder) {
      const raw = decimal(owns(input,key) ? input[key] : defaults[key]);
      if (!raw) return fail('invalid-number',key,`请输入${names[key]}的有效数字。`);
      const [lo,hi]=ends[key], topIsExcluded=exclusiveMax.includes(key);
      const high=compare(raw,hi);
      if (compare(raw,lo)<0n || high>0n || (topIsExcluded && high===0n))
        return fail('out-of-range',key,topIsExcluded ? `${names[key]}须大于等于 0° 且小于 360°。` :
          `${names[key]}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
      const value = number(raw);
      if (topIsExcluded && value >= 360)
        return fail('precision-limit',key,`${names[key]}太接近 360°，无法在该范围内用数字表示；请输入精度较低的角度。`);
      params[key] = value; exact[key] = raw;
    }
    exactByParams.set(params, exact);
    return freeze({ok:true,params:freeze(params)});
  }

  const gradient = exact => ({n:exact.rho.n*exact.g.n,e:exact.rho.e+exact.g.e-2});
  const atDepth = (perCm,depth) => ({n:perCm.n*depth.n,e:perCm.e+depth.e});
  const compareRange = p => {const order=compare(p,cap);return order>0n?'above':order<0n?'below':'at';};

  function probe(exact, perCm, key, rangeRelation) {
    const height = number(exact[key+'Height']), angle = number(exact[key+'Angle']);
    const depth = minus(exact.level,exact[key+'Height']);
    if (depth.n < 0n) {
      rangeRelation[key]=null;
      return freeze({height,depth:null,angle,status:'dry',physicalPa:null,readingPa:null});
    }
    if (depth.n === 0n) {
      rangeRelation[key]='below';
      return freeze({height,depth:0,angle,status:'surface',physicalPa:0,readingPa:0});
    }
    const q=atDepth(perCm,depth), side=compareRange(q), physicalPa=number(q), overrange=side==='above';
    rangeRelation[key]=side;
    return freeze({height,depth:number(depth),angle,status:overrange?'overrange':'reading',
      physicalPa,readingPa:overrange?null:physicalPa});
  }

  function solve(input) {
    const checked = validate(input);
    if (!checked.ok) return checked;
    const exact = exactByParams.get(checked.params), perCm=gradient(exact), rangeRelation={};
    const a=probe(exact,perCm,'a',rangeRelation), b=probe(exact,perCm,'b',rangeRelation);
    // Two different depths or an under-scale value can have identical
    // Float64 readouts. Expose only the exact comparisons the display needs.
    const order=compare(exact.bHeight,exact.aHeight);
    const depthOrder=a.depth===null||b.depth===null?null:order>0n?'a-deeper':order<0n?'b-deeper':'equal';
    const precision=freeze({depthOrder,rangeRelation:freeze(rangeRelation)});
    // A rounded pressure exactly on an axis boundary can expand or suppress
    // the whole chart band. Classify the theoretical floor before converting
    // either coordinate to float, exactly as for the two measured taps.
    const floor=atDepth(perCm,exact.level);
    let axisMaxPa=rangePa;
    while(compare(floor,decimal(axisMaxPa))>0n)axisMaxPa+=1000;
    const theory=freeze({slopePaPerCm:number(perCm),floorPa:number(floor),floorRange:compareRange(floor),axisMaxPa});
    return freeze({ok:true,params:checked.params,probes:freeze({a,b}),precision,theory});
  }

  // The notebook identifies an applied condition, not the way its inputs
  // were spelled. These are the same normalized decimal pairs that decided
  // contact and full scale: never key by rounded meters or Float64 params.
  function observationKey(params) {
    const exact=exactByParams.get(params);
    if(!exact)return null;
    return namesInOrder.map(k=>exact[k].n+'e'+exact[k].e).join('|');
  }
  return freeze({defaults,limits,exclusiveMax,rangePa,validate,solve,observationKey});
});
