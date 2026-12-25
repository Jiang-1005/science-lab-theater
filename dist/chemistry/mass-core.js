/* 质量守恒的理想化记账模型，非实物实验步骤。
 * NaHCO3 + CH3COOH → CH3COONa + CO2 + H2O (1:1:1:1:1).
 * 用教学整数摩尔质量。progress 是反应进度比例，不是时间。
 * escape 只改变秤边界的 CO₂ 账，不改变反应，也不描述气压。
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MassCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function massFactory() {
  'use strict';
  const defaults = Object.freeze({ bicarbonate: 50, acid: 60, tare: 100, escape: 100 });
  const limits = Object.freeze({ bicarbonate: Object.freeze([0, 150]), acid: Object.freeze([0, 150]),
    tare: Object.freeze([50, 200]), escape: Object.freeze([0, 100]), progress: Object.freeze([0, 1]) });
  const molarMasses = Object.freeze({ bicarbonate: 84, acid: 60, acetate: 82, carbonDioxide: 44, water: 18 });
  const keys = Object.keys(defaults);
  const names = Object.freeze({ bicarbonate: '碳酸氢钠物质的量', acid: '乙酸物质的量',
    tare: '空容器质量', escape: '二氧化碳离开秤边界的百分比', progress: '已完成比例' });
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const owns = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
  const numberInput = x => typeof x === 'number' || typeof x === 'string';
  const zero = Object.freeze({ n: 0n, e: 0 }), one = Object.freeze({ n: 1n, e: 0 });
  const exactParams = new WeakMap(), nativeBalances = new WeakMap();

  // A decimal pair n×10^e is exact. Float64 is used only for the public
  // display snapshot, not for deciding the limiting reagent or balancing mass.
  function fromText(raw) {
    if (!numberInput(raw)) return null;
    const text = String(raw).trim(), m = text.length <= 96 ? pattern.exec(text) : null;
    if (!m || !Number.isFinite(Number(text))) return null;
    const exp = Number(m[5] ?? 0), fraction = m[3] ?? m[4] ?? '';
    if (Math.abs(exp) > 80) return null;
    let n = BigInt((m[2] ?? '0') + fraction) * (m[1] === '-' ? -1n : 1n), e = exp - fraction.length;
    if (!n) return zero;
    while (n % 10n === 0n) { n /= 10n; e++; }
    return e < -80 ? null : { n, e };
  }
  const out = x => x.n ? Number(`${x.n}e${x.e}`) : 0;
  const times = (a, b) => a.n && b.n ? { n: a.n * b.n, e: a.e + b.e } : zero;
  const align = (x, shift) => x * 10n ** BigInt(shift);
  function plus(a, b) {
    if (!a.n) return b;
    if (!b.n) return a;
    const e = Math.min(a.e, b.e);
    return { n: align(a.n, a.e-e) + align(b.n, b.e-e), e };
  }
  const minus = (a, b) => plus(a, { n: -b.n, e: b.e });
  const compare = (a,b) => minus(a,b).n;
  const grams = (mmol, species) => times(mmol, { n: BigInt(molarMasses[species]), e: -3 });
  const fail = (field,message) => Object.freeze({ ok: false, field, message });
  const range = Object.fromEntries(Object.entries(limits).map(([k, ends]) => [k, ends.map(fromText)]));

  function read(raw, field) {
    const q = fromText(raw);
    if (!q) return fail(field, `请输入${names[field]}的有效数字。`);
    if (compare(q, range[field][0]) < 0n || compare(q, range[field][1]) > 0n) {
      const [lo, hi] = limits[field];
      return fail(field, `${names[field]}须在 ${lo} 到 ${hi} 之间。`);
    }
    return { ok: true, q };
  }

  function validate(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('params','请填写模型参数。');
    if (exactParams.has(input)) return Object.freeze({ ok: true, params: input });
    for (const key of Object.keys(input)) if (!owns(defaults, key)) return fail(key,'这个参数不在质量守恒模型里。');
    const params = {}, exact = {};
    for (const key of keys) {
      const checked = read(owns(input,key) ? input[key] : defaults[key], key);
      if (!checked.ok) return checked;
      exact[key] = checked.q; params[key] = out(checked.q);
    }
    exactParams.set(params, exact);
    return Object.freeze({ ok: true, params: Object.freeze(params) });
  }

  function solve(input, progress = 1) {
    const validated = validate(input);
    if (!validated.ok) return validated;
    const p = read(progress, 'progress');
    if (!p.ok) return p;

    const { bicarbonate, acid, tare, escape } = exactParams.get(validated.params);
    const order = compare(bicarbonate, acid);
    const maxExtent = order <= 0n ? bicarbonate : acid;
    const extent = times(maxExtent, p.q);
    const leftB = minus(bicarbonate, extent), leftA = minus(acid, extent);
    const gas = grams(extent, 'carbonDioxide');
    const before = plus(tare, plus(grams(bicarbonate, 'bicarbonate'), grams(acid, 'acid')));
    const after = plus(tare, [grams(leftB, 'bicarbonate'), grams(leftA, 'acid'),
      grams(extent,'acetate'), gas, grams(extent,'water')].reduce(plus, zero));
    const offScale = times(gas, times(escape, { n: 1n, e: -2 }));
    const onOpenScale = minus(after, offScale);
    const recovered = plus(onOpenScale, offScale);
    if (compare(after, before) !== 0n || compare(recovered, before) !== 0n) {
      throw new Error('反应物、生成物和秤外气体的质量记账未闭合。');
    }

    const status = !maxExtent.n ? 'no-reaction' : !p.q.n ? 'ready' :
      compare(p.q, one) === 0n ? 'complete' : 'partial';
    const limiting = !bicarbonate.n && !acid.n ? 'none' : order < 0n ? 'bicarbonate' :
      order > 0n ? 'acid' : 'both';
    const finalExtent = out(extent);
    const snapshot=Object.freeze({ ok: true, params: validated.params, progress: out(p.q), status,
      before: out(before), extent: finalExtent, maxExtent: out(maxExtent), gasProduced: out(gas),
      openGasRetained: out(minus(gas,offScale)),
      retained: Object.freeze({ onScale: out(after), escaped: 0, accounted: out(after) }),
      open: Object.freeze({ onScale: out(onOpenScale), escaped: out(offScale), accounted: out(recovered) }),
      remaining: Object.freeze({ bicarbonate: out(leftB), acid: out(leftA) }),
      products: Object.freeze({ acetate: finalExtent, carbonDioxide: finalExtent, water: finalExtent }), limiting });
    nativeBalances.set(snapshot,{retained:after,open:onOpenScale});return snapshot;
  }

  // Compare only two genuine model snapshots of the exact same batch.
  // Subtracting the rounded LCDs (or the Float64 totals) can lose real debits.
  function scaleChange(reference,current) {
    const a=nativeBalances.get(reference),b=nativeBalances.get(current);
    if(!a||!b)return fail('reference','只能比较同一组已呈现的模型读数。');
    const ar=exactParams.get(reference.params),br=exactParams.get(current.params);
    if(keys.some(k=>compare(ar[k],br[k])!==0n))return fail('params','配方已变，不沿用旧称量基准。');
    const left=minus(b.retained,a.retained),right=minus(b.open,a.open);
    return Object.freeze({ok:true,referenceProgress:reference.progress,progress:current.progress,
      retained:out(left),open:out(right),retainedSign:Math.sign(Number(left.n)),openSign:Math.sign(Number(right.n))});
  }
  return Object.freeze({ defaults, limits, molarMasses, validate, solve, scaleChange });
});
