/* Classroom solid density by displacement. No density output until the three ordered records exist. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.DensityMeasureCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const limits = freeze({
    mass: freeze([5, 500]), volume: freeze([5, 120]), water: freeze([20, 180]),
    capacity: freeze([200, 250]), immersion: freeze([0, 100])
  });
  const defaults = freeze({ mass: 84, volume: 30, water: 70, capacity: 200 });
  const fields = freeze(Object.keys(defaults));
  const descriptions = { mass: '干样质量（g）', volume: '整块体积（cm³）', water: '初水量（mL）', capacity: '量筒容量（mL）', immersion: '浸没体积比例（%）' };
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,140})\s*\/\s*([+-]?\d{1,140})$/;
  const zero = freeze({ n: 0n, d: 1n });
  const hundred = freeze({ n: 100n, d: 1n });
  const graduationMl = 5; // The shortest mark on either virtual cylinder.
  const tickMl = BigInt(graduationMl);
  const archivedNone = freeze([]);
  const observationsNone = freeze({ mass: null, initial: null, final: null });
  const active = new WeakMap();
  const snapshots = new WeakMap();
  const abs = (x) => x < 0n ? -x : x;
  const sign = (x) => x < 0n ? -1 : x > 0n ? 1 : 0;
  const p10 = (places) => 10n ** BigInt(places);

  function ratio(n, d = 1n) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    let a = abs(n), b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }

  const plus = (a, b) => ratio(a.n * b.d + b.n * a.d, a.d * b.d);
  const minus = (a, b) => ratio(a.n * b.d - b.n * a.d, a.d * b.d);
  const times = (a, b) => ratio(a.n * b.n, a.d * b.d);
  const divide = (a, b) => ratio(a.n * b.d, a.d * b.n);
  const order = (a, b) => sign(a.n * b.d - b.n * a.d);
  const known = (state) => state !== null && typeof state === 'object' && active.has(state);
  const error = (field, code, message, extra = {}) => freeze({ ok: false, field, code, message, ...extra });
  const failure = (state, field, code, message, extra = {}) =>
    error(field, code, message, { state: known(state) ? state : null, ...extra });
  const wrongState = (state) => failure(state, 'state', 'invalid-state', '请先开始一个有效的虚拟密度测量。');
  const success = (state, extra = {}) => freeze({ ok: true, state, ...extra });

  function parse(raw, allowFraction = false) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > (allowFraction ? 288 : 84)) return null;
    const text = raw.trim();
    if (allowFraction) {
      const fraction = fractionPattern.exec(text);
      if (fraction) return BigInt(fraction[2]) === 0n ? null : ratio(BigInt(fraction[1]), BigInt(fraction[2]));
    }
    const m = pattern.exec(text);
    if (!m) return null;
    const whole = m[2] || '', frac = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || whole.length + frac.length > 65) return null;
    let n = BigInt(whole + frac) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let scale = frac.length - exponent;
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    if (scale > 60) return null;
    return scale < 0 ? ratio(n * p10(-scale)) : ratio(n, p10(scale));
  }
  function exact(value) {
    const { n, d } = value;
    if (d === 1n) return n.toString();
    let rest = d, two = 0, five = 0;
    while (rest % 2n === 0n) { rest /= 2n; two += 1; }
    while (rest % 5n === 0n) { rest /= 5n; five += 1; }
    if (rest !== 1n) return n + '/' + d;
    const places = Math.max(two, five);
    const digits = (abs(n) * p10(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }

  function numeric(value) {
    if (value.n === 0n) return 0;
    if (value.d === 1n) return Number(value.n);
    const n = abs(value.n), e = 22 + value.d.toString().length - n.toString().length;
    const scaledN = e >= 0 ? n * p10(e) : n, scaledD = e >= 0 ? value.d : value.d * p10(-e);
    return Number((value.n < 0n ? '-' : '') + ((scaledN + scaledD / 2n) / scaledD) + 'e' + (-e));
  }
  const exactLimits = Object.fromEntries(Object.entries(limits).map(([key, bounds]) => [key, bounds.map((x) => parse(x))]));

  function check(raw, field) {
    const value = parse(raw);
    if (!value) return error(field, 'invalid-number', '请输入' + descriptions[field] + '的有限十进制数。');
    if (field === 'water' && value.n === 0n) {
      return error(field, 'empty-cylinder', '空量筒没有可读的初始液面，请设一个有效初水量。');
    }
    const [lo, hi] = exactLimits[field];
    if (field === 'capacity') {
      if (order(value, lo) !== 0 && order(value, hi) !== 0) return error(field, 'invalid-capacity', '请选择 200 mL 或 250 mL 量筒。');
    } else if (order(value, lo) < 0 || order(value, hi) > 0) {
      return error(field, 'out-of-range', descriptions[field] + '须在 ' + limits[field][0] + ' 到 ' + limits[field][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  const vesselKey = setup => setup.vessel === 'wide' ? { vessel: 'wide' } : {};
  function prepare(input, fallback = defaults, fallbackVessel = 'standard') {
    if (!record(input)) return error('input', 'invalid-input', '请填写样品和量筒条件。');
    for (const field of Object.keys(input)) {
      if (!fields.includes(field) && field !== 'vessel') return error(field, 'unknown-field', '这不是样品和量筒的可设参数。');
    }
    const raw = {};
    for (const field of fields) {
      const value = check(own(input, field) ? input[field] : fallback[field], field);
      if (!value.ok) return value;
      raw[field] = value.value;
    }
    const vessel = own(input, 'vessel') ? input.vessel : fallbackVessel;
    if(vessel !== 'standard' && vessel !== 'wide')
      return error('capacity', 'invalid-vessel', '请选择现有的量筒规格。');
    if(vessel === 'wide'){
      if(order(raw.capacity,ratio(250n))!==0)
        return error('capacity','invalid-vessel','宽筒规格仅为 250 mL。');
      // Same original cylindrical specimen: A*h = V+17 in its original
      // narrow vessel. The wide vessel radius is 28/25 times the datum.
      // Reserve the original 3 mL-equivalent model-space clearance; this
      // is not a real-world safety rule. Never resize the specimen or water.
      const needed=minus(times(plus(raw.volume,ratio(20n)),ratio(784n,625n)),raw.volume);
      if(order(raw.water,needed)<0)
        return error('water','wide-water-clearance','宽筒中原样品无足够深度全浸；请自行把初水量设为至少 '+exact(needed)+' mL。');
    }
    return {
      ok: true, raw, vessel, params: freeze(Object.fromEntries(fields.map((k) => [k, numeric(raw[k])]))),
      paramsExact: freeze(Object.fromEntries(fields.map((k) => [k, exact(raw[k])])))
    };
  }

  function validate(input = defaults) {
    const setup = prepare(input);
    return setup.ok ? freeze({ ok: true, params: setup.params, paramsExact: setup.paramsExact, ...vesselKey(setup) }) : setup;
  }

  const publicObservation = (value, trial) => value === null ? null : freeze({ value: numeric(value), exact: exact(value), trial });

  function make(setup, trial, history, immersion = zero, samples = observationsNone) {
    const state = freeze({
      trial, params: setup.params, paramsExact: setup.paramsExact, history, ...vesselKey(setup),
      immersion: numeric(immersion), immersionExact: exact(immersion),
      records: freeze({
        mass: publicObservation(samples.mass, trial), initial: publicObservation(samples.initial, trial),
        final: publicObservation(samples.final, trial)
      })
    });
    active.set(state, { setup, immersion, samples });
    return state;
  }

  function initial(input = defaults) {
    const setup = prepare(input);
    return setup.ok ? make(setup, 1, archivedNone) : null;
  }

  function reading(meta, immersion = meta.immersion) {
    const displaced = times(meta.setup.raw.volume, divide(immersion, hundred));
    return { displaced, now: plus(meta.setup.raw.water, displaced) };
  }

  function measured(meta, trial) {
    // Derive the answer only from independently acquired records of this trial.
    const { mass, initial, final } = meta.samples;
    if (mass === null || initial === null || final === null) return null;
    const volume = minus(final, initial);
    if (volume.n <= 0n) return null;
    const density = divide(mass, volume);
    return freeze({
      trial, mass: numeric(mass), initial: numeric(initial), final: numeric(final),
      volume: numeric(volume), volumeExact: exact(volume), density: numeric(density), densityExact: exact(density)
    });
  }

  function archived(state) {
    const { samples } = active.get(state);
    if (samples.mass === null && samples.initial === null && samples.final === null) return state.history;
    const measurement = measured(active.get(state), state.trial);
    return freeze([...state.history, freeze({
      trial: state.trial, params: state.params, paramsExact: state.paramsExact, ...vesselKey(state),
      records: state.records, complete: measurement !== null, measurement
    })]);
  }

  function configure(state, changes = {}) {
    if (!known(state)) return wrongState(state);
    const current = active.get(state).setup;
    const setup = prepare(changes, current.paramsExact, current.vessel);
    if (!setup.ok) return failure(state, setup.field, setup.code, setup.message);
    if (current.vessel===setup.vessel && fields.every((key) => order(current.raw[key], setup.raw[key]) === 0)) return success(state);
    return success(make(setup, state.trial + 1, archived(state)));
  }

  function reset(state) {
    if (!known(state)) return wrongState(state);
    return success(make(active.get(state).setup, state.trial + 1, archived(state)));
  }

  const trialComplete = (state) => failure(state, 'trial', 'trial-complete', '本轮三个读数已齐。重新开始后可再做一轮。');
  const needWeigh = (state) => failure(state, 'mass', 'weigh-first', '请先称干样质量，不能把浸水时读数当成干样质量。');
  const needBaseline = (state) => failure(state, 'initial', 'baseline-first', '先记下未浸入样品时的初水液面。');

  function weighDry(state) {
    if (!known(state)) return wrongState(state);
    const meta = active.get(state);
    if (meta.samples.final !== null) return trialComplete(state);
    if (meta.samples.mass !== null) return failure(state, 'mass', 'already-weighed', '这一轮已有干样质量记录。');
    if (meta.immersion.n !== 0n) return failure(state, 'mass', 'sample-wet', '这一步不采用浸水时的读数。');
    return success(make(meta.setup, state.trial, state.history, zero, { ...meta.samples, mass: meta.setup.raw.mass }));
  }

  function recordBaseline(state) {
    if (!known(state)) return wrongState(state);
    const meta = active.get(state);
    if (meta.samples.final !== null) return trialComplete(state);
    if (meta.samples.mass === null) return needWeigh(state);
    if (meta.samples.initial !== null) return failure(state, 'initial', 'already-recorded-baseline', '这一轮已有未浸入时的初水记录。');
    if (meta.immersion.n !== 0n) return failure(state, 'initial', 'baseline-not-empty-of-sample', '初水读数不能含样品排开的体积。');
    return success(make(meta.setup, state.trial, state.history, zero, { ...meta.samples, initial: reading(meta).now }));
  }

  function overflow(state, now, capacity) {
    return failure(state, 'immersion', 'overflow', '这次会超出量筒容量，操作未执行、读数未改变。请换量筒或减少初水。', {
      wouldRead: numeric(now), wouldReadExact: exact(now), capacity: numeric(capacity)
    });
  }

  function setImmersion(state, percent) {
    if (!known(state)) return wrongState(state);
    const meta = active.get(state);
    if (meta.samples.final !== null) return trialComplete(state);
    const value = check(percent, 'immersion');
    if (!value.ok) return failure(state, value.field, value.code, value.message);
    const p = value.value;
    if (order(p, meta.immersion) === 0) return success(state);
    if (meta.samples.mass === null) return needWeigh(state);
    if (meta.samples.initial === null) return needBaseline(state);
    const { now } = reading(meta, p);
    const capacity = meta.setup.raw.capacity;
    if (order(now, capacity) > 0) return overflow(state, now, capacity);
    return success(make(meta.setup, state.trial, state.history, p, meta.samples));
  }

  function recordFinal(state) {
    if (!known(state)) return wrongState(state);
    const meta = active.get(state);
    if (meta.samples.final !== null) return trialComplete(state);
    if (meta.samples.mass === null) return needWeigh(state);
    if (meta.samples.initial === null) return needBaseline(state);
    if (order(meta.immersion, hundred) !== 0) {
      return failure(state, 'immersion', 'partial-immersion', '当前只排开了浸入部分的体积。样品完全浸没才可记录用于测密度的末读。');
    }
    const { now } = reading(meta), capacity = meta.setup.raw.capacity;
    if (order(now, capacity) > 0) return overflow(state, now, capacity);
    return success(make(meta.setup, state.trial, state.history, meta.immersion, { ...meta.samples, final: now }));
  }

  // Snap each recorded meniscus to the closest engraved mark. Exactly halfway
  // goes toward the higher mark. Do not round the difference or use an epsilon.
  function closestGraduation({ n, d }) {
    return Number(tickMl * ((2n * n + tickMl * d) / (2n * tickMl * d)));
  }

  function checkMeasuredVolume(state, guess, byMarks) {
    if (!known(state)) return wrongState(state);
    const { samples, setup } = active.get(state);
    if (samples.final === null) return failure(state, 'volume-answer', 'incomplete-measurement', '三个有序读数都记录后，才能核对体积。');
    const answer = parse(guess, true);
    if (!answer || answer.n < 0n || order(answer, setup.raw.capacity) > 0) {
      return failure(state, 'volume-answer', 'invalid-volume-answer', '请填写量筒范围内的非负体积数值。');
    }
    const estimate = byMarks ? (() => {
      const initial = closestGraduation(samples.initial), final = closestGraduation(samples.final);
      return freeze({ initial, final, volume: final - initial });
    })() : null;
    const expected = estimate ? ratio(BigInt(estimate.volume)) : minus(samples.final, samples.initial);
    if (expected.n > 0n && order(answer, expected) === 0) {
      if (estimate) {
        const delta = minus(expected, minus(samples.final, samples.initial));
        return success(state, { correct: true, estimate,
          estimateDelta: freeze({ sign: sign(delta.n), magnitudeExact: exact(ratio(abs(delta.n), delta.d)) }) });
      }
      return success(state, { correct: true, volume: numeric(expected), volumeExact: exact(expected) });
    }
    if (order(answer, samples.final) === 0 || estimate && order(answer, ratio(BigInt(estimate.final))) === 0) {
      return failure(state, 'volume-answer', 'final-is-not-displaced', '末读包含原有的水量。物体体积要用末读减去初读。', { correct: false });
    }
    return failure(state, 'volume-answer', byMarks ? 'incorrect-estimate' : 'incorrect-volume', byMarks ?
      '初读、末读各取最近的 '+graduationMl+' mL 刻线，正中取高，再相减。' : '试试用同一轮的末读减初读。', { correct: false });
  }

  const checkVolume = (state, guess) => checkMeasuredVolume(state, guess, false);
  const checkEstimatedVolume = (state, guess) => checkMeasuredVolume(state, guess, true);

  function model(state) {
    if (!known(state)) return wrongState(state);
    if (snapshots.has(state)) return snapshots.get(state);
    const meta = active.get(state);
    const { immersion, samples, setup } = meta;
    const done = samples.final !== null, weighed = samples.mass !== null, baseline = samples.initial !== null;
    const full = order(immersion, hundred) === 0;
    const current = reading(meta), whole = reading(meta, hundred);
    const phase = done ? 'measured' : !weighed ? 'awaiting-mass' : !baseline ? 'awaiting-baseline' :
      full ? 'ready-final' : immersion.n === 0n ? 'ready-to-immerse' : 'immersing';
    const data = freeze({
      ok: true, ...state, phase, graduationMl,
      displacedVolume: numeric(current.displaced), displacedVolumeExact: exact(current.displaced),
      cylinderReading: numeric(current.now), cylinderReadingExact: exact(current.now),
      measurement: measured(meta, state.trial),
      canFullyImmerse: order(whole.now, setup.raw.capacity) <= 0,
      canWeigh: !weighed, canRecordInitial: weighed && !baseline,
      canImmerse: baseline && !done, canRecordFinal: full && baseline && !done
    });
    snapshots.set(state, data);
    return data;
  }

  return freeze({ defaults, limits, validate, initial, configure, reset, weighDry, recordBaseline, setImmersion, recordFinal, checkVolume, checkEstimatedVolume, model });
});
