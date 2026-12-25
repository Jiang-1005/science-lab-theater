/* Pure model for a crate released from rest. Input precision is checked before conversion. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else root.InclineParameters = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze = Object.freeze;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const defaults = freeze({angle:20, mass:1, ms:0.45, mk:0.30, g:9.8});
  const limits = freeze({
    angle:freeze([0,50]), mass:freeze([0.5,5]),
    ms:freeze([0,0.9]), mk:freeze([0,0.9]), g:freeze([1,20])
  });
  const keys = Object.keys(limits);
  const names = {angle:'倾角 θ', mass:'质量 m', ms:'静摩擦系数 μₛ', mk:'动摩擦系数 μₖ', g:'重力加速度 g'};
  const precision = 60, unit = 10n ** BigInt(precision);
  const error = (field, code, message) => freeze({ok:false, field, code, message});
  const object = v => v !== null && typeof v === 'object' && Object.prototype.toString.call(v)==='[object Object]';
  const authentic = new WeakSet();

  function parse(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    if (typeof value === 'number' && !Number.isFinite(value)) return null;
    const raw = String(value);
    if (raw.length > 96) return null;
    const m = /^([+\-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+\-]?\d{1,2}))?$/i.exec(raw.trim());
    if (!m) return null;
    const [whole, fraction=''] = m[2].split('.');
    const exponent = Number(m[3] || 0);
    if (Math.abs(exponent)>precision || whole.length+fraction.length>72) return null;
    let n = BigInt(whole + fraction), shift = fraction.length - exponent;
    if (!n) return {units:0n, exact:'0', value:0};
    while (shift>0 && n%10n===0n) {n/=10n; shift--;}
    if (shift>precision) return null;
    const digits = String(n).padStart(shift+1,'0');
    const exact = (m[1]==='-' ? '-' : '') + (shift>0 ?
      digits.slice(0,-shift)+'.'+digits.slice(-shift) : digits+'0'.repeat(-shift));
    return {units: (m[1] === '-' ? -n : n) * 10n ** BigInt(precision-shift), exact, value:Number(exact)};
  }
  const boundUnits = Object.fromEntries(keys.map(key=>[key,limits[key].map(n=>parse(n).units)]));

  function inputs(draft) {
    if (!object(draft)) return error('params','invalid-input','请填写一组斜面参数。');
    for (const k of Object.keys(draft)) if (!keys.includes(k)) return error('params','unknown-field','含有本斜面实验不支持的参数。');
    const decimal = {}, params = {}, paramsExact = {};
    for (const k of keys) {
      const number = parse(own(draft,k) ? draft[k] : defaults[k]);
      if (!number) return error(k,'invalid-number',names[k]+'须输入有效十进制数，最多保留 60 位小数。');
      if (number.units < boundUnits[k][0] || number.units > boundUnits[k][1]) {
        return error(k,'out-of-range',names[k]+'须介于 '+limits[k][0]+' 与 '+limits[k][1]+' 之间（含端点）。');
      }
      decimal[k]=number.units; params[k]=number.value; paramsExact[k]=number.exact;
    }
    if (decimal.mk>decimal.ms) return freeze({...error('mk','kinetic-above-static','动摩擦系数 μₖ 不能大于静摩擦系数 μₛ。'), relatedField:'ms'});
    return {ok:true, decimal, params:freeze(params), paramsExact:freeze(paramsExact)};
  }

  // For ill-conditioned differences only, carry a fixed-point enclosure.
  // On [0,50°], consecutive Taylor terms shrink by < .39. Flooring pi and
  // the angle costs < 2 scale ticks; combined truncated tail and terms < 512.
  const scale = 10n ** 120n, scaleSq = scale*scale;
  const piFloor = BigInt('3141592653589793238462643383279502884197169399375105820974944592307816406286208998628034825342117067982148086513282306647');
  const enclosure = 512n;
  function fineTrig(angleUnits) {
    if (!angleUnits) return [0n,scale];
    const x=angleUnits*piFloor/(180n*unit), xx=x*x;
    function terms(first, offset) {
      let term=first, sum=first;
      for (let i=1n;i<=128n;i++) {
        term=term*xx/(scaleSq*(2n*i)*(2n*i+offset));
        if (!term) break;
        sum+=(i%2n===0n?term:-term);
      }
      return sum;
    }
    return [terms(x,1n),terms(scale,-1n)];
  }
  const DEG=Math.PI/180;

  function solve(draft=defaults) {
    const entry=inputs(draft);
    if (!entry.ok) return entry;
    const {decimal,params,paramsExact}=entry, {angle,mass,ms,mk,g}=params;
    const rad=angle*DEG, G=mass*g, sin=Math.sin(rad), cos=Math.cos(rad);
    const N=G*cos, par=G*sin, fmax=ms*N;
    let staticDiff=sin-ms*cos, kineticDiff=sin-mk*cos;
    let comparison=staticDiff>0?'>':'<';
    if (!decimal.angle && !decimal.ms) comparison='=';
    else if (Math.abs(staticDiff)<1e-12 || Math.abs(kineticDiff)<1e-12) {
      const [s,c]=fineTrig(decimal.angle), staticN=s*unit-decimal.ms*c, kineticN=s*unit-decimal.mk*c;
      const errorN=enclosure*(unit+decimal.ms);
      if (staticN>=-errorN&&staticN<=errorN) return error('angle','threshold-unresolved','当前倾角与临界值过近，模型暂不能可靠分辨。可把倾角稍调开。');
      comparison=staticN>0n?'>':'<';
      if (comparison==='>') kineticDiff=Number(kineticN)/Number(scale*unit);
    }
    const slides=comparison==='>', F=slides?mk*N:par, net=slides?G*kineticDiff:0;
    const result = freeze({ok:true,params,paramsExact,G,N,par,fmax,F,net,slides,
      a:slides?g*kineticDiff:0,critical:Math.atan(ms)/DEG,rad,comparison});
    authentic.add(result);
    return result;
  }

  function commit(previous, patch) {
    if (!authentic.has(previous)) return freeze({...error('params','invalid-previous','当前没有可保留的有效实验。'),solution:null});
    if (!object(patch)) return freeze({...error('params','invalid-input','请填写一组斜面参数。'),solution:previous});
    const next=solve({...previous.paramsExact,...patch});
    if (!next.ok) return freeze({...next,solution:previous});
    return freeze({ok:true,solution:next});
  }
  return freeze({defaults,limits,solve,commit});
});
