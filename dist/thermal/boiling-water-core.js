/* Ideal net heating of water. Not an experimental recipe, appliance model or safety tool. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.BoilingWaterCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (input) => input !== null && typeof input === 'object' &&
    Object.prototype.toString.call(input) === '[object Object]';
  const pair = (x, y) => freeze([x, y]);
  const defaults = freeze({
    a: freeze({ power: 80, mass: 100, initialTemperature: 20, pressure: 101.325 }),
    b: freeze({ power: 160, mass: 100, initialTemperature: 20, pressure: 101.325 }),
    t: 0
  });
  const constants = freeze({
    specificHeat: 4180, latentHeat: 2260000, waterVaporGas: 461.52,
    boilingAtReferenceK: 373.15, referencePressure: 101.325
  });
  const limits = freeze({
    power: pair(0, 500), mass: pair(20, 250), initialTemperature: pair(15, 70),
    pressure: pair(70, 101.325), t: pair(0, 1800)
  });
  const axis = freeze({ time: limits.t, temperature: pair(0, 100), mass: pair(0, 250) });
  const fields = freeze(['power', 'mass', 'initialTemperature', 'pressure']);
  const labels = {
    power: '净输入功率（W）', mass: '初始水量（g）', initialTemperature: '初温（°C）',
    pressure: '环境气压（kPa）', t: '共享时间（s）'
  };
  const abs = (x) => x < 0n ? -x : x;
  const sign = (x) => x < 0n ? -1 : x > 0n ? 1 : 0;
  const zero = freeze({ n: 0n, d: 1n });
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });
  const power10 = (x) => 10n ** BigInt(x);

  function ratio(n, d = 1n) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    let a = abs(n), b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }
  const scalar = (n) => ({ n: BigInt(n), d: 1n });
  const plus = (a, b) => ratio(a.n * b.d + b.n * a.d, a.d * b.d);
  const minus = (a, b) => ratio(a.n * b.d - b.n * a.d, a.d * b.d);
  const times = (a, b) => ratio(a.n * b.n, a.d * b.d);
  const divide = (a, b) => ratio(a.n * b.d, a.d * b.n);
  const order = (a, b) => sign(a.n * b.d - b.n * a.d);
  const minimum = (a, b) => order(a, b) <= 0 ? a : b;

  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,160})\s*\/\s*([+-]?\d{1,160})$/;

  function decimal(raw, readFraction = false, rawPrecision = 60) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > (readFraction ? 326 : 85)) return null;
    const text = raw.trim();
    if (readFraction) {
      const fraction = fractionPattern.exec(text);
      if (fraction) {
        const denominator = BigInt(fraction[2]);
        return denominator === 0n ? null : ratio(BigInt(fraction[1]), denominator);
      }
    }
    const m = decimalPattern.exec(text);
    if (!m) return null;
    const whole = m[2] || '';
    const frac = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > rawPrecision || whole.length + frac.length > 65) return null;
    let n = BigInt(whole + frac) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let scale = frac.length - exponent;
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    if (scale > rawPrecision) return null;
    return scale >= 0 ? ratio(n, power10(scale)) : ratio(n * power10(-scale));
  }

  function number(q) {
    if (q.n === 0n) return 0;
    if (q.d === 1n) return Number(q.n);
    const n = abs(q.n), e = 22 + q.d.toString().length - n.toString().length;
    const numerator = e >= 0 ? n * power10(e) : n;
    const denominator = e >= 0 ? q.d : q.d * power10(-e);
    return Number((q.n < 0n ? '-' : '') + ((numerator + denominator / 2n) / denominator) + 'e' + (-e));
  }

  function exact(q) {
    const { n, d } = q;
    if (d === 1n) return n.toString();
    let rest = d, twos = 0, fives = 0;
    while (rest % 2n === 0n) { rest /= 2n; twos += 1; }
    while (rest % 5n === 0n) { rest /= 5n; fives += 1; }
    if (rest !== 1n) return n + '/' + d;
    const places = Math.max(twos, fives);
    const digits = (abs(n) * power10(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }

  function replayTime(q) {
    const text=exact(q);
    // Legal condition inputs can multiply into a longer terminating time
    // decimal than the raw text editor accepts. Export an equivalent ratio
    // (already supported by the time reader), without changing its value.
    if(text.length<=60||text.includes('/')||decimal(text,true))return text;
    return q.n+'/'+q.d;
  }

  const bounds = Object.fromEntries(Object.entries(limits).map(([key, items]) => [key, items.map((v) => decimal(v))]));
  const referencePressure = decimal(constants.referencePressure);
  const referenceTemperature = scalar(100);
  const tMax = scalar(limits.t[1]);
  const kilogram = scalar(1000);
  const specificHeat = scalar(constants.specificHeat);
  const latentHeat = scalar(constants.latentHeat);

  function check(raw, name, field = name) {
    const value = decimal(raw, name === 't');
    if (!value) return fail(field, 'invalid-number', '请输入' + labels[name] + '的有效十进制数。');
    const [min, max] = bounds[name];
    if (order(value, min) < 0 || order(value, max) > 0) {
      return fail(field, 'out-of-range', labels[name] + '须在 ' + limits[name][0] + ' 到 ' + limits[name][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  function boilingPoint(pressure) {
    // Fixed latent heat Clausius–Clapeyron approximation. Express the
    // *difference* from 100°C stably; do not subtract 273.15 from large K.
    const pressureDifference = minus(pressure, referencePressure);
    if (pressureDifference.n === 0n) return referenceTemperature;
    const logRatio = Math.log1p(number(divide(pressureDifference, referencePressure)));
    const invTerm = (constants.waterVaporGas / constants.latentHeat) * logRatio;
    const T = constants.boilingAtReferenceK;
    const delta = (T * T * invTerm) / (1 - T * invTerm);
    // The transcendental approximation is finite precision. Thereafter freeze
    // that model coefficient as its decimal value; event and energy comparisons
    // use exact rational arithmetic under this fixed approximation.
    return plus(referenceTemperature, decimal(delta, false, 100));
  }

  const readEvent = (moment) => moment === null ? null : freeze({
    time: number(moment), exact: replayTime(moment), inWindow: order(moment, tMax) <= 0
  });

  function plate(input, id) {
    const source = own(input, id) ? input[id] : defaults[id];
    if (!record(source)) return fail(id, 'invalid-plate', '请填写这一杯的四项初始条件。');
    for (const item of Object.keys(source)) {
      if (!fields.includes(item)) return fail(id + '.' + item, 'unknown-field', '这项不是可调的加热条件。');
    }
    const raw = {};
    for (const key of fields) {
      const v = check(own(source, key) ? source[key] : defaults[id][key], key, id + '.' + key);
      if (!v.ok) return v;
      raw[key] = v.value;
    }
    const massKg = divide(raw.mass, kilogram);
    const heatCapacity = times(massKg, specificHeat);
    const Tb = boilingPoint(raw.pressure);
    const warmEnergy = times(heatCapacity, minus(Tb, raw.initialTemperature));
    const dryEnergy = plus(warmEnergy, times(massKg, latentHeat));
    const noPower = raw.power.n === 0n;
    const toBoil = noPower ? null : divide(warmEnergy, raw.power);
    const toDry = noPower ? null : divide(dryEnergy, raw.power);
    return {
      ok: true, raw, Tb, heatCapacity, warmEnergy, dryEnergy, toBoil, toDry, noPower,
      TbExact: exact(Tb), TbNumber: number(Tb), vaporRate: noPower ? 0 : number(divide(times(raw.power, kilogram), latentHeat)),
      params: freeze(Object.fromEntries(fields.map((key) => [key, number(raw[key])]))),
      paramsExact: freeze(Object.fromEntries(fields.map((key) => [key, exact(raw[key])]))),
      events: freeze({ boil: readEvent(toBoil), dry: readEvent(toDry) })
    };
  }

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请选择两杯的条件和共同时间。');
    for (const key of Object.keys(input)) {
      if (key !== 'a' && key !== 'b' && key !== 't') return fail(key, 'unknown-field', '没有这项模型条件。');
    }
    const t = check(own(input, 't') ? input.t : defaults.t, 't');
    if (!t.ok) return t;
    const a = plate(input, 'a');
    if (!a.ok) return a;
    const b = plate(input, 'b');
    if (!b.ok) return b;
    return {
      ok: true, a, b, t: t.value,
      params: freeze({ a: a.params, b: b.params, t: number(t.value) }),
      paramsExact: freeze({ a: a.paramsExact, b: b.paramsExact, t: replayTime(t.value) }),
      changed: freeze(fields.filter((key) => order(a.raw[key], b.raw[key]) !== 0)),
      pressureOrder: order(a.raw.pressure, b.raw.pressure),
      boilingPointOrder: order(a.Tb, b.Tb)
    };
  }

  function at(plate, t) {
    const potential = times(plate.raw.power, t);
    const energyIn = minimum(potential, plate.dryEnergy);
    const sensible = minimum(energyIn, plate.warmEnergy);
    const latent = minus(energyIn, sensible);
    const vaporMass = divide(times(latent, kilogram), latentHeat);
    const remainingMass = minus(plate.raw.mass, vaporMass);
    const phase = plate.noPower ? 'unpowered' :
      order(potential, plate.dryEnergy) >= 0 ? 'dry' :
      order(potential, plate.warmEnergy) === 0 ? 'at-boil' :
      order(potential, plate.warmEnergy) > 0 ? 'boiling' : 'heating';
    const heaterOn = phase !== 'dry' && phase !== 'unpowered';
    const temperature = phase === 'dry' ? null : phase === 'boiling' || phase === 'at-boil'
      ? plate.TbNumber : number(plus(plate.raw.initialTemperature, divide(sensible, plate.heatCapacity)));
    return freeze({
      ...plate.params, phase, heaterOn, effectivePower: heaterOn ? plate.params.power : 0,
      temperature, boilingPoint: plate.TbNumber, boilingPointExact: plate.TbExact,
      energyIn: number(energyIn), sensibleEnergy: number(sensible), latentEnergy: number(latent),
      remainingMass: number(remainingMass), vaporMass: number(vaporMass),
      vaporRate: phase === 'boiling' ? plate.vaporRate : 0, events: plate.events
    });
  }

  function shared(config) {
    const { params, paramsExact, changed, pressureOrder, boilingPointOrder } = config;
    return { params, paramsExact, axis, changed, pressureOrder, boilingPointOrder };
  }

  function solve(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    return freeze({
      ok: true, ...shared(config), t: config.params.t,
      groups: freeze({ a: at(config.a, config.t), b: at(config.b, config.t) })
    });
  }

  function series(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const { a, b } = config;
    const times = new Map();
    for (let t = 0; t <= limits.t[1]; t += 10) times.set(String(t), scalar(t));
    for (const plate of [a, b]) for (const moment of [plate.toBoil, plate.toDry]) {
      if (moment !== null && order(moment, tMax) <= 0) times.set(replayTime(moment), moment);
    }
    const samples = [...times.values()].sort(order);
    return freeze({
      ok: true, ...shared(config),
      times: freeze(samples.map(number)),
      timesExact: freeze(samples.map(replayTime)),
      groups: freeze({ a: freeze(samples.map((time) => at(a, time))), b: freeze(samples.map((time) => at(b, time))) }),
      events: freeze({ a: a.events, b: b.events })
    });
  }

  return freeze({ defaults, limits, constants, axis, solve, series });
});
