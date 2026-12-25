/* Pure classroom strong monoprotic acid/base model. No practical reagent or device operations. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.TitrationCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const pair = (lo, hi) => freeze([lo, hi]);
  const defaults = freeze({
    acidVolume: 20, acidConcentration: .05, baseConcentration: .05, addedVolume: 0, indicator: true
  });
  const limits = freeze({
    acidVolume: pair(5, 50), acidConcentration: pair(.005, .100), baseConcentration: pair(.005, .100),
    addedVolume: pair(0, 60)
  });
  const constants = freeze({ temperatureC: 25, Kw: 1e-14, indicatorPH: pair(8.2, 10) });
  const axis = freeze({ volume: limits.addedVolume, pH: pair(0, 14) });
  const numericFields = freeze(Object.keys(limits));
  const fields = freeze([...numericFields, 'indicator']);
  const names = {
    acidVolume: '初始酸液体积（mL）', acidConcentration: '初始酸浓度（mol/L）',
    baseConcentration: '碱浓度（mol/L）', addedVolume: '累计加入的碱液体积（mL）'
  };
  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,150})\s*\/\s*([+-]?\d{1,150})$/;
  const zero = freeze({ n: 0n, d: 1n });
  const abs = (x) => x < 0n ? -x : x;
  const sign = (x) => x < 0n ? -1 : x > 0n ? 1 : 0;
  const ten = (places) => 10n ** BigInt(places);
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function q(n, d = 1n) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    let a = abs(n), b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }

  const add = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
  const subtract = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
  const multiply = (a, b) => q(a.n * b.n, a.d * b.d);
  const divide = (a, b) => q(a.n * b.d, a.d * b.n);
  const order = (a, b) => sign(a.n * b.d - b.n * a.d);

  function parse(raw, rationalVolume = false) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > (rationalVolume ? 308 : 86)) return null;
    const text = raw.trim();
    if (rationalVolume) {
      const f = fractionPattern.exec(text);
      if (f) {
        const denominator = BigInt(f[2]);
        return denominator === 0n ? null : q(BigInt(f[1]), denominator);
      }
    }
    const m = decimalPattern.exec(text);
    if (!m) return null;
    const before = m[2] || '';
    const after = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || before.length + after.length > 65) return null;
    let n = BigInt(before + after) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let scale = after.length - exponent;
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    if (scale > 60) return null;
    return scale >= 0 ? q(n, ten(scale)) : q(n * ten(-scale));
  }

  function exact(value) {
    const { n, d } = value;
    if (d === 1n) return n.toString();
    let rest = d, two = 0, five = 0;
    while (rest % 2n === 0n) { rest /= 2n; two += 1; }
    while (rest % 5n === 0n) { rest /= 5n; five += 1; }
    const places = Math.max(two, five);
    // Keep exact volume samples replayable through the same strict parser
    // even when an accepted fraction needs a very long terminating decimal.
    if (rest !== 1n || places > 60) return n + '/' + d;
    const digits = (abs(n) * ten(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }

  function numeric(value) {
    if (value.n === 0n) return 0;
    if (value.d === 1n) return Number(value.n);
    const n = abs(value.n), e = 22 + value.d.toString().length - n.toString().length;
    const a = e >= 0 ? n * ten(e) : n, b = e >= 0 ? value.d : value.d * ten(-e);
    return Number((value.n < 0n ? '-' : '') + ((a + b / 2n) / b) + 'e' + (-e));
  }

  const exactLimits = Object.fromEntries(numericFields.map((key) => [key, limits[key].map((v) => parse(v))]));
  const maxAdded = exactLimits.addedVolume[1];
  const sqrtKw = 1e-7;
  const kw = constants.Kw;
  const firstPH = constants.indicatorPH[0];
  const lastPH = constants.indicatorPH[1];
  const hAtStart = 10 ** -firstPH;
  // Fix a decimal coefficient for the *approximate* first endpoint, following
  // d = [H+] - Kw/[H+] at pH 8.2. This avoids display rounding moving its edge.
  const firstD = parse(hAtStart - kw / hAtStart);
  const lastD = q(-999999n, 10000000000n); // pH 10: d = 10^-10 − 10^-4, exact in this model.
  const within = (v) => order(v, zero) >= 0 && order(v, maxAdded) <= 0;
  const event = (v) => freeze({ volume: numeric(v), exact: exact(v), inWindow: within(v) });

  function check(raw, key) {
    const value = parse(raw, key === 'addedVolume');
    if (!value) return fail(key, 'invalid-number', '请输入' + names[key] + '的有效数值。');
    const [lo, hi] = exactLimits[key];
    if (order(value, lo) < 0 || order(value, hi) > 0) {
      return fail(key, 'out-of-range', names[key] + '须在 ' + limits[key][0] + ' 到 ' + limits[key][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请设置虚拟溶液条件和加入量。');
    for (const key of Object.keys(input)) {
      if (!fields.includes(key)) return fail(key, 'unknown-field', '这个理想模型不包含所填条件。');
    }
    const enabled = own(input, 'indicator') ? input.indicator : defaults.indicator;
    if (typeof enabled !== 'boolean') return fail('indicator', 'invalid-indicator', '请选择是否显示指示剂的示意。');
    const raw = {};
    for (const key of numericFields) {
      const val = check(own(input, key) ? input[key] : defaults[key], key);
      if (!val.ok) return val;
      raw[key] = val.value;
    }
    // mol/L × mL is exactly mmol. Differ and divide by the same mL volume
    // to get concentration in mol/L; the factor 1000 cancels.
    const acid = multiply(raw.acidVolume, raw.acidConcentration);
    const equiv = divide(acid, raw.baseConcentration);
    // For a fixed target net concentration d:
    // d(Va+Vb)=na-Cb*Vb, hence Vb=(na-d*Va)/(Cb+d).
    const atNet = (d) => divide(subtract(acid, multiply(d, raw.acidVolume)), add(raw.baseConcentration, d));
    const start = enabled ? atNet(firstD) : null, end = enabled ? atNet(lastD) : null;
    return {
      ok: true, raw, acid, equiv, start, end,
      params: freeze({ ...Object.fromEntries(numericFields.map((k) => [k, numeric(raw[k])])), indicator: enabled }),
      paramsExact: freeze({ ...Object.fromEntries(numericFields.map((k) => [k, exact(raw[k])])), indicator: enabled }),
      events: freeze({
        equivalence: event(equiv),
        indicator: freeze({ enabled, transitionPH: constants.indicatorPH,
          start: start === null ? null : event(start), end: end === null ? null : event(end) })
      })
    };
  }

  function indicatorAt(config, d, pH) {
    const meta = config.events.indicator;
    if (!meta.enabled) return freeze({ ...meta, phase: 'off', level: 0 });
    const first = order(d, firstD), last = order(d, lastD);
    if (first > 0) return freeze({ ...meta, phase: 'colorless', level: 0 });
    if (last <= 0) return freeze({ ...meta, phase: 'pink', level: 1 });
    // This is visual interpolation for the ideal indicator band, not a colorimeter.
    const level = first === 0 ? 0 : Math.max(0, Math.min(1, (pH - firstPH) / (lastPH - firstPH)));
    return freeze({ ...meta, phase: 'transition', level });
  }

  const observedNet = new WeakMap();
  function parallelDye(sample) {
    const d = observedNet.get(sample);
    if (!d) return null;
    // Read only the optical response of the counterfactual aliquot. The
    // original amount, net excess, pH, dose, and endpoint are not solved again.
    const ink = sample.indicator.enabled ? sample.indicator :
      indicatorAt({events:{indicator:{enabled:true}}}, d, sample.pH);
    return freeze({enabled:true, phase:ink.phase, level:ink.level});
  }
  function calculate(config, added, captureNet) {
    const total = add(config.raw.acidVolume, added);
    const base = multiply(config.raw.baseConcentration, added);
    const net = subtract(config.acid, base), d = divide(net, total);
    if (captureNet) captureNet(d);
    const delta = numeric(d), difference = sign(net.n);
    const discriminant = Math.hypot(delta, 2 * sqrtKw);
    // [H+]−[OH−]=d, [H+][OH−]=Kw; the second expression avoids
    // cancellation on the base-excess side.
    const h = difference === 0 ? sqrtKw : difference > 0 ? (delta + discriminant) / 2 :
      (2 * kw) / (discriminant - delta);
    const oh = difference === 0 ? sqrtKw : kw / h;
    // Equivalent logarithmic form preserves the very small *offset* from pH 7
    // even when the public pH itself rounds to 7 in Float64.
    const pHDeltaFrom7 = difference === 0 ? 0 : -Math.asinh(delta / (2 * sqrtKw)) / Math.LN10;
    const pH = 7 + pHDeltaFrom7;
    return freeze({
      addedVolume: numeric(added), addedVolumeExact: exact(added), totalVolume: numeric(total),
      acidMmol: numeric(config.acid), baseMmol: numeric(base),
      excessMmol: numeric(net), excessMmolExact: exact(net),
      netStrongConcentration: delta, netStrongConcentrationExact: exact(d),
      h, oh, pH, pHDeltaFrom7,
      status: difference > 0 ? 'acid-excess' : difference < 0 ? 'base-excess' : 'equivalence',
      equivalence: config.events.equivalence,
      indicator: indicatorAt(config, d, pH)
    });
  }

  function solve(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    let d;
    const sample = freeze({
      ok: true, params: config.params, paramsExact: config.paramsExact, axis,
      ...calculate(config, config.raw.addedVolume, v => { d = v; })
    });
    observedNet.set(sample, d);
    return sample;
  }

  function series(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const positions = new Map();
    const anchor = (v) => { if (v !== null && within(v)) positions.set(exact(v), v); };
    for (let i = 0; i <= 240; i += 1) anchor(q(BigInt(i), 4n));
    for (const v of [config.equiv, config.start, config.end, config.raw.addedVolume]) anchor(v);
    // Preserve the steep section around equivalence rather than interpolate it
    // from two image-width-dependent samples.
    for (const step of [.5, .1, .05, .01, .005, .001, .0001].map((v) => parse(v))) {
      anchor(subtract(config.equiv, step)); anchor(add(config.equiv, step));
    }
    const values = [...positions.values()].sort(order);
    return freeze({
      ok: true, params: config.params, paramsExact: config.paramsExact, axis, theoretical: true,
      volumes: freeze(values.map(numeric)), volumesExact: freeze(values.map(exact)),
      points: freeze(values.map((v) => calculate(config, v))),
      equivalence: config.events.equivalence, indicator: config.events.indicator
    });
  }

  return freeze({ defaults, limits, constants, axis, solve, series, parallelDye });
});
