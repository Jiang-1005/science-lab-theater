/* Ideal photoelectric energy model only. No current, quantum yield or real laboratory instruction. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.PhotoelectricCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const range = (a, b) => freeze([a, b]);
  const defaults = freeze({ frequency: 500, workFunction: 2.30, flux: 20, reverseVoltage: 0 });
  const limits = freeze({
    frequency: range(350, 1100), workFunction: range(1.5, 4.2), flux: range(0, 100), reverseVoltage: range(0, 3)
  });
  const axis = freeze({ frequency: limits.frequency, kMax: range(0, 3.1) });
  const fields = freeze(Object.keys(defaults));
  const names = { frequency: '频率（THz）', workFunction: '逸出功（eV）', flux: '相对光子通量（%）', reverseVoltage: '反向电压大小（V）' };
  const inputDecimalDigits = 65, inputFractionalPlaces = 60;
  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,140})\s*\/\s*([+-]?\d{1,140})$/;
  const zero = freeze({ n: 0n, d: 1n });
  const abs = (n) => n < 0n ? -n : n;
  const sign = (n) => n < 0n ? -1 : n > 0n ? 1 : 0;
  const p10 = (e) => 10n ** BigInt(e);
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function q(n, d = 1n) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    let a = abs(n), b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }
  const multiply = (a, b) => q(a.n * b.n, a.d * b.d);
  const subtract = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
  const divide = (a, b) => q(a.n * b.d, a.d * b.n);
  const compare = (a, b) => sign(a.n * b.d - b.n * a.d);
  const relationTo = (sign) => sign < 0 ? 'below' : sign > 0 ? 'above' : 'equal';

  function rational(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 288) return null;
    const text = raw.trim();
    const mFraction = fractionPattern.exec(text);
    if (mFraction) {
      const d = BigInt(mFraction[2]);
      return d === 0n ? null : q(BigInt(mFraction[1]), d);
    }
    const m = decimalPattern.exec(text);
    if (!m) return null;
    const integral = m[2] || '';
    const fractional = m[3] || m[4] || '';
    const exp = Number(m[5] || 0);
    if (Math.abs(exp) > 60 || integral.length + fractional.length > inputDecimalDigits) return null;
    let n = BigInt(integral + fractional) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let places = fractional.length - exp;
    while (places > 0 && n % 10n === 0n) { n /= 10n; places -= 1; }
    if (places > inputFractionalPlaces) return null;
    return places >= 0 ? q(n, p10(places)) : q(n * p10(-places));
  }

  function exact(value, editableInput = false) {
    const { n, d } = value;
    if (d === 1n) return n.toString();
    let rest = d, two = 0, five = 0;
    while (rest % 2n === 0n) { rest /= 2n; two += 1; }
    while (rest % 5n === 0n) { rest /= 5n; five += 1; }
    if (rest !== 1n) return n + '/' + d;
    const places = Math.max(two, five);
    // Keep an accepted fraction editable even when its terminating decimal
    // exceeds the exact input parser's budgets. Its reduced n/d fits the
    // original fraction grammar without rounding or widening either limit.
    if (editableInput && places > inputFractionalPlaces) return n + '/' + d;
    const text = (abs(n) * p10(places) / d).toString().padStart(places + 1, '0');
    if (editableInput && text.length > inputDecimalDigits) return n + '/' + d;
    return (n < 0n ? '-' : '') + text.slice(0, -places) + '.' + text.slice(-places);
  }

  function numeric(value) {
    if (value.n === 0n) return 0;
    if (value.d === 1n) return Number(value.n);
    const n = abs(value.n), e = 22 + value.d.toString().length - n.toString().length;
    const p = e >= 0 ? n * p10(e) : n;
    const d = e >= 0 ? value.d : value.d * p10(-e);
    return Number((value.n < 0n ? '-' : '') + ((p + d / 2n) / d) + 'e' + (-e));
  }

  // SI defines h=6.62607015e−34 J·s, e=1.602176634e−19 C.
  // (h/e)·10¹² [eV/THz] = (662607015/1602176634)·10⁻² exactly.
  const hOverE = q(662607015n, 160217663400n);
  const cNmTHz = q(299792458n, 1000n);
  const constants = freeze({
    planckJSecond: '6.62607015e-34', elementaryChargeCoulomb: '1.602176634e-19',
    lightSpeedMSecond: 299792458, electronVoltTHz: numeric(hOverE), electronVoltTHzExact: exact(hOverE)
  });
  const exactBounds = Object.fromEntries(fields.map((field) => [field, limits[field].map(rational)]));

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请填写模型的四项输入参数。');
    for (const key of Object.keys(input)) if (!fields.includes(key)) return fail(key, 'unknown-field', '该模型不读这项条件。');
    const raw = {};
    for (const key of fields) {
      const val = rational(own(input, key) ? input[key] : defaults[key]);
      if (!val) return fail(key, 'invalid-number', '请输入' + names[key] + '的有限十进制数或分数。');
      const [lower, upper] = exactBounds[key];
      if (compare(val, lower) < 0 || compare(val, upper) > 0) {
        return fail(key, 'out-of-range', names[key] + '须在 ' + limits[key][0] + ' 到 ' + limits[key][1] + ' 之间。');
      }
      raw[key] = val;
    }
    return {
      ok: true, raw,
      params: freeze(Object.fromEntries(fields.map((k) => [k, numeric(raw[k])]))),
      paramsExact: freeze(Object.fromEntries(fields.map((k) => [k, exact(raw[k], true)]))),
      threshold: divide(raw.workFunction, hOverE)
    };
  }

  function common(prepared) {
    return {
      params: prepared.params, paramsExact: prepared.paramsExact,
      thresholdFrequency: numeric(prepared.threshold), thresholdFrequencyExact: exact(prepared.threshold)
    };
  }

  function solve(input = defaults) {
    const ready = prepare(input);
    if (!ready.ok) return ready;
    const { frequency, workFunction, flux, reverseVoltage } = ready.raw;
    const energy = multiply(hOverE, frequency);
    const excess = subtract(energy, workFunction);
    const condition = sign(excess.n);
    const hasLight = flux.n > 0n;
    const thresholdOnly = hasLight && condition === 0;
    const emitted = hasLight && condition > 0;
    // At the threshold of stopping, even the highest-K electron cannot
    // contribute to the collector in this ideal model.
    const stoppingOrder = emitted ? compare(reverseVoltage, excess) : null;
    const collected = emitted && stoppingOrder < 0;
    const status = !hasLight ? 'no-light' : condition < 0 ? 'below-threshold' :
      condition === 0 ? 'at-threshold' : collected ? 'collected' : 'emitted-blocked';
    const kMax = emitted ? numeric(excess) : thresholdOnly ? 0 : null;
    const kMaxExact = emitted ? exact(excess) : thresholdOnly ? '0' : null;
    return freeze({
      ok: true, ...common(ready), axis, status, relation: relationTo(condition), hasLight, emitted, collected,
      photonEnergy: numeric(energy), photonEnergyExact: exact(energy),
      excess: numeric(excess), excessExact: exact(excess), wavelengthNm: numeric(divide(cNmTHz, frequency)),
      relativePhotonFlux: numeric(divide(flux, q(100n))),
      kMax, kMaxExact, kMaxMeaning: emitted ? 'model-upper-bound' : thresholdOnly ? 'threshold-only' : 'unavailable',
      stoppingVoltage: emitted ? kMax : null, stoppingVoltageExact: emitted ? kMaxExact : null,
      stoppingInRange: emitted ? compare(excess, exactBounds.reverseVoltage[1]) <= 0 : null,
      stoppingRelation: stoppingOrder === null ? null : relationTo(stoppingOrder)
    });
  }

  function curve(input = defaults) {
    const ready = prepare(input);
    if (!ready.ok) return ready;
    const upper = exactBounds.frequency[1];
    const high = subtract(multiply(hOverE, upper), ready.raw.workFunction);
    const point = (f, k) => freeze({ frequency: numeric(f), frequencyExact: exact(f), kMax: numeric(k), kMaxExact: exact(k) });
    // All allowed work functions put the physical threshold inside the chart
    // frequency domain. A conditional model line has no below-threshold
    // "zero measured energy" and no invented observation at zero light.
    return freeze({
      ok: true, ...common(ready), axis, theoretical: true,
      points: freeze([point(ready.threshold, zero), point(upper, high)])
    });
  }

  return freeze({ defaults, limits, axis, constants, solve, curve });
});
