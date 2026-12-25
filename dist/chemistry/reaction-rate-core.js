/* Virtual, irreversible A + B → P in a fixed ideal volume. This is not a recipe. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.ReactionRateCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (object, name) => Object.prototype.hasOwnProperty.call(object, name);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const defaults = freeze({
    alpha: freeze({ a0: .5, b0: .5, temperature: 25 }),
    beta: freeze({ a0: .5, b0: 1, temperature: 25 }),
    t: 0
  });
  const limits = freeze({
    a0: freeze([0, 1.5]), b0: freeze([0, 1.5]), temperature: freeze([10, 50]),
    t: freeze([0, 120]), intervals: freeze([2, 480])
  });
  const constants = freeze({ R: 8.31446261815324, Ea: 30000, kRef: .1, TrefK: 298.15 });
  const conversionPercents = freeze([25, 50, 75]);
  const labels = { a0: 'A 初始浓度（mol/L）', b0: 'B 初始浓度（mol/L）', temperature: '温度（°C）', t: '同一时刻（s）' };
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const zero = freeze({ n: 0n, scale: 0 });
  const pow10 = (e) => 10n ** BigInt(e);
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function decimal(n, scale = 0) {
    if (n === 0n) return zero;
    if (scale < 0) {
      n *= pow10(-scale);
      scale = 0;
    }
    while (scale > 0 && n % 10n === 0n) {
      n /= 10n;
      scale -= 1;
    }
    return { n, scale };
  }

  function parse(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 90) return null;
    const m = pattern.exec(raw.trim());
    if (!m) return null;
    const before = m[2] || '';
    const after = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || before.length + after.length > 65) return null;
    const v = decimal(BigInt(before + after) * (m[1] === '-' ? -1n : 1n), after.length - exponent);
    return v.scale <= 60 ? v : null;
  }

  function difference(a, b) {
    const scale = Math.max(a.scale, b.scale);
    return decimal(a.n * pow10(scale - a.scale) - b.n * pow10(scale - b.scale), scale);
  }

  function literal(v) {
    if (v.scale === 0) return v.n.toString();
    const neg = v.n < 0n;
    const digits = (neg ? -v.n : v.n).toString().padStart(v.scale + 1, '0');
    return (neg ? '-' : '') + digits.slice(0, -v.scale) + '.' + digits.slice(-v.scale);
  }

  const numeric = (v) => Number(literal(v));
  const exactBounds = Object.fromEntries(Object.entries(limits).map(([key, values]) => [key, values.map(parse)]));
  const referenceK = parse(constants.kRef), referenceC = String(constants.TrefK - 273.15);
  function referenceTransfer(amount, time) {
    return { unity: pow10(amount.scale + referenceK.scale + time.scale),
      transfer: referenceK.n * amount.n * time.n };
  }
  const isNegative = (value) => value.n < 0n;
  function check(raw, key, field = key) {
    const value = parse(raw);
    if (!value) return fail(field, 'invalid-number', '请输入' + labels[key] + '的有效十进制数。');
    const [lo, hi] = exactBounds[key];
    if (isNegative(difference(value, lo)) || isNegative(difference(hi, value))) {
      return fail(field, 'out-of-range', labels[key] + '须在 ' + limits[key][0] + ' 到 ' + limits[key][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  const plateKeys = freeze(['a0', 'b0', 'temperature']);
  function plate(input, key) {
    const source = has(input, key) ? input[key] : defaults[key];
    if (!record(source)) return fail(key, 'invalid-group', '请填写该盘的两种初始浓度和温度。');
    for (const field of Object.keys(source)) {
      if (!plateKeys.includes(field)) return fail(key + '.' + field, 'invalid-field', '该盘没有这项可调条件。');
    }
    const exact = {};
    for (const field of plateKeys) {
      const normalized = check(has(source, field) ? source[field] : defaults[key][field], field, key + '.' + field);
      if (!normalized.ok) return normalized;
      exact[field] = normalized.value;
    }
    const params = freeze(Object.fromEntries(plateKeys.map((field) => [field, numeric(exact[field])])));
    const paramsExact = freeze(Object.fromEntries(plateKeys.map((field) => [field, literal(exact[field])])));
    const deltaAB = difference(exact.b0, exact.a0);
    const limiting = deltaAB.n > 0n ? 'A' : deltaAB.n < 0n ? 'B' : 'equal';
    const d = Math.abs(numeric(deltaAB));
    // Use a stable form of (1/Tref − 1/T) around 25°C.
    const deltaT = numeric(difference(exact.temperature, parse(25)));
    const k = constants.kRef * Math.exp(constants.Ea / constants.R * deltaT /
      (constants.TrefK * (constants.TrefK + deltaT)));
    return {
      ok: true, params, paramsExact, k, d, limiting,
      initialRate: k * params.a0 * params.b0,
      low: limiting === 'B' ? params.b0 : params.a0,
      lowExact: limiting === 'B' ? exact.b0 : exact.a0,
      high: limiting === 'B' ? params.a0 : params.b0,
      empty: exact.a0.n === 0n || exact.b0.n === 0n
    };
  }

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请选择两盘的条件和共同时间。');
    for (const key of Object.keys(input)) {
      if (key !== 'alpha' && key !== 'beta' && key !== 't') return fail(key, 'invalid-field', '没有这项可调条件。');
    }
    const t = check(has(input, 't') ? input.t : defaults.t, 't');
    if (!t.ok) return t;
    const alpha = plate(input, 'alpha');
    if (!alpha.ok) return alpha;
    const beta = plate(input, 'beta');
    if (!beta.ok) return beta;
    const limitDiff = difference(alpha.lowExact, beta.lowExact).n;
    return {
      ok: true, alpha, beta,
      limitOrder: limitDiff < 0n ? -1 : limitDiff > 0n ? 1 : 0,
      params: freeze({ alpha: alpha.params, beta: beta.params, t: numeric(t.value) }),
      paramsExact: freeze({ alpha: alpha.paramsExact, beta: beta.paramsExact, t: literal(t.value) }),
      axis: freeze({
        time: limits.t,
        concentration: limits.a0,
        // Rates decay from their respective initial values. A positive floor keeps
        // both empty/very dilute plates on a finite, readable shared axis.
        rate: freeze([0, Math.max(.01, alpha.initialRate, beta.initialRate)])
      })
    };
  }

  function at(plate, t) {
    const { a0, b0, temperature } = plate.params;
    const { k, d, low, high, empty, initialRate, limiting } = plate;
    let a = a0, b = b0, p = 0, remainingToLimit = low;
    let status = 'empty';
    if (!empty) {
      status = t === 0 ? 'initial' : 'running';
      if (t > 0) {
        const kt = k * t;
        // u smoothly tends to kt as d tends to zero. Survival of the limiting
        // species is exp(-dkt)/(1+low*u). Using its logarithm lets us retain
        // both the tiny positive product early and the tiny remainder late.
        const u = d === 0 ? kt : -Math.expm1(-d * kt) / d;
        const logSurvival = -d * kt - Math.log1p(low * u);
        remainingToLimit = low * Math.exp(logSurvival);
        p = low * (-Math.expm1(logSurvival));
        // Avoid cancellation whichever species quantity is small.
        const other = 2 * p <= high ? high - p : remainingToLimit + d;
        a = limiting === 'B' ? other : remainingToLimit;
        b = limiting === 'B' ? remainingToLimit : other;
      }
    }
    return freeze({
      a0, b0, temperature, k, a, b, p, initialRate, rate: k * a * b,
      pMax: low, pMaxExact: literal(plate.lowExact), remainingToLimit, limiting, status
    });
  }

  function conversionTimes(plate) {
    if (plate.empty) return null;
    const { k, d, low, high } = plate;
    return freeze(Object.fromEntries(conversionPercents.map(percent => {
      const odds = percent / (100 - percent);
      // Invert the same remaining-limiting-species law as at(). A zero
      // limiting amount has no conversion target; this is not completion.
      const time = d === 0 ? odds / (k * low) : Math.log1p(odds * (d / high)) / (k * d);
      return [percent, time];
    })));
  }

  // At equal reference conditions the conversion fraction is exactly
  // transfer/(unity+transfer). Compare the accepted time and the observation
  // horizon without turning a just-short whole symbol into a reached target.
  // In all other regimes the existing numeric event times remain in use.
  function referenceConversionStatuses(plate, time) {
    if (plate.empty || plate.limiting !== 'equal' || plate.paramsExact.temperature !== referenceC) return null;
    const now = referenceTransfer(plate.lowExact, time);
    const horizon = referenceTransfer(plate.lowExact, exactBounds.t[1]);
    const reached = ({ unity, transfer }, percent) => BigInt(100 - percent) * transfer >= BigInt(percent) * unity;
    return freeze(Object.fromEntries(conversionPercents.map(percent => [percent,
      !reached(horizon, percent) ? 'outside' : reached(now, percent) ? 'seen' : 'pending'])));
  }

  function solve(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const { params, paramsExact, axis } = config;
    const t = params.t, acceptedTime = parse(paramsExact.t);
    return freeze({
      ok: true, params, paramsExact, t, axis, limitOrder: config.limitOrder,
      groups: freeze({ alpha: at(config.alpha, t), beta: at(config.beta, t) }),
      conversionTimes: freeze({ alpha: conversionTimes(config.alpha), beta: conversionTimes(config.beta) }),
      conversionStatuses: freeze({ alpha: referenceConversionStatuses(config.alpha, acceptedTime),
        beta: referenceConversionStatuses(config.beta, acceptedTime) })
    });
  }

  function series(input = defaults, intervals = 120) {
    const [min, max] = limits.intervals;
    if (!Number.isInteger(intervals) || intervals < min || intervals > max) {
      return fail('intervals', 'invalid-intervals', '请选择 ' + min + ' 到 ' + max + ' 个等长时间间隔。');
    }
    const config = prepare(input);
    if (!config.ok) return config;
    const { params, paramsExact, axis } = config;
    const times = freeze(Array.from({ length: intervals + 1 }, (_, i) => i * limits.t[1] / intervals));
    return freeze({
      ok: true, params, paramsExact, times, axis, limitOrder: config.limitOrder,
      groups: freeze({
        alpha: freeze(times.map((t) => at(config.alpha, t))),
        beta: freeze(times.map((t) => at(config.beta, t)))
      })
    });
  }

  // Presentation only: for equal starting amounts at the exact reference
  // temperature, c(t)=c0/(1+kRef*c0*t) is rational in the accepted decimals.
  // Count complete symbols without the rounding of the plotted trajectory.
  // Other kinetic regimes have no such proof and keep their usual samples.
  function equalReferenceSymbolBins(solution, group, perMolar) {
    if (solution?.ok !== true || (group !== 'alpha' && group !== 'beta') ||
        !Number.isSafeInteger(perMolar) || perMolar <= 0) return null;
    const exact = solution.paramsExact?.[group];
    if (!exact || exact.a0 !== exact.b0 ||
        exact.temperature !== referenceC) return null;
    const amount = parse(exact.a0), atTime = parse(solution.paramsExact.t);
    if (!amount || !atTime || amount.n < 0n || atTime.n < 0n) return null;
    const stockScale = pow10(amount.scale);
    const { unity, transfer } = referenceTransfer(amount, atTime);
    const denominator = stockScale * (unity + transfer);
    const units = BigInt(perMolar) * amount.n;
    const remaining = Number(units * unity / denominator);
    const product = Number(units * transfer / denominator);
    return freeze({ a: remaining, b: remaining, p: product });
  }

  // Compare exact classroom inputs without running either reaction or series.
  function canonicalParams(input = defaults) {
    const config = prepare(input);
    return config.ok ? config.paramsExact : null;
  }

  return freeze({ defaults, limits, constants, canonicalParams, solve, series, equalReferenceSymbolBins });
});
