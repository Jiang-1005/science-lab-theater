/* Ideal classroom sieve. Dissolved salt travels in the liquid; this is not a water treatment model. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.WaterFiltrationCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const bounds = (min, max) => freeze([min, max]);
  const defaults = freeze({ water: 100, salt: 10, mineral: 9, diameters: freeze([.05, .20, .60]), pore: .10, progress: 0 });
  const limits = freeze({
    water: bounds(100, 300), salt: bounds(0, 20), mineral: bounds(0, 45),
    diameter: bounds(.01, 1.20), pore: bounds(.02, .80), progress: bounds(0, 100)
  });
  const labels = {
    water: '水质量（g）', salt: '已溶盐质量（g）', mineral: '不溶矿物质量（g）',
    diameter: '颗粒直径（mm）', pore: '理想筛孔（mm）', progress: '转移进度（%）'
  };
  const fields = freeze(['water', 'salt', 'mineral', 'pore', 'progress']);
  const parts = freeze(['water', 'salt', 'mineral']);
  const batchIds = freeze(['a', 'b', 'c']);
  const zero = freeze({ n: 0n, d: 1n }), one = freeze({ n: 1n, d: 1n });
  const three = freeze({ n: 3n, d: 1n }), hundred = freeze({ n: 100n, d: 1n });
  const p10 = (i) => 10n ** BigInt(i);
  const abs = (x) => x < 0n ? -x : x;
  const sign = (x) => x < 0n ? -1 : x > 0n ? 1 : 0;
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function ratio(n, d = 1n) {
    if (n === 0n) return zero;
    let a = abs(n), b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }
  const plus = (a, b) => ratio(a.n * b.d + b.n * a.d, a.d * b.d);
  const minus = (a, b) => ratio(a.n * b.d - b.n * a.d, a.d * b.d);
  const times = (a, b) => ratio(a.n * b.n, a.d * b.d);
  const over = (a, b) => ratio(a.n * b.d, a.d * b.n);
  const compare = (a, b) => sign(a.n * b.d - b.n * a.d);

  function parse(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 84) return null;
    const m = pattern.exec(raw.trim());
    if (!m) return null;
    const whole = m[2] || '';
    const frac = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || whole.length + frac.length > 65) return null;
    let n = BigInt(whole + frac) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let scale = frac.length - exponent;
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    if (scale > 60) return null;
    return scale >= 0 ? ratio(n, p10(scale)) : ratio(n * p10(-scale));
  }

  function exact(value) {
    const { n, d } = value;
    if (d === 1n) return n.toString();
    let rest = d, twos = 0, fives = 0;
    while (rest % 2n === 0n) { rest /= 2n; twos += 1; }
    while (rest % 5n === 0n) { rest /= 5n; fives += 1; }
    if (rest !== 1n) return n + '/' + d;
    const places = Math.max(twos, fives);
    const digits = (abs(n) * p10(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }

  function numeric(value) {
    if (value.n === 0n) return 0;
    if (value.d === 1n) return Number(value.n);
    const n = abs(value.n);
    const e = 22 + value.d.toString().length - n.toString().length;
    const p = e >= 0 ? n * p10(e) : n;
    const q = e >= 0 ? value.d : value.d * p10(-e);
    return Number((value.n < 0n ? '-' : '') + ((p + q / 2n) / q) + 'e' + (-e));
  }

  const exactBounds = Object.fromEntries(Object.entries(limits).map(([key, range]) => [key, range.map(parse)]));

  function validate(raw, key, field = key) {
    const value = parse(raw);
    if (!value) return fail(field, 'invalid-number', '请输入' + labels[key] + '的有限十进制数。');
    const [min, max] = exactBounds[key];
    if (compare(value, min) < 0 || compare(value, max) > 0) {
      return fail(field, 'out-of-range', labels[key] + '须在 ' + limits[key][0] + ' 到 ' + limits[key][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  function inputFrom(source) {
    if (!record(source)) return fail('input', 'invalid-input', '请设置投料、三个粒径和理想筛孔。');
    for (const field of Object.keys(source)) {
      if (!fields.includes(field) && field !== 'diameters') return fail(field, 'unknown-field', '不是这个简化模型的参数。');
    }
    const raw = {};
    for (const field of fields) {
      const result = validate(own(source, field) ? source[field] : defaults[field], field);
      if (!result.ok) return result;
      raw[field] = result.value;
    }
    const items = own(source, 'diameters') ? source.diameters : defaults.diameters;
    if (!Array.isArray(items) || items.length !== 3) {
      return fail('diameters', 'invalid-diameters', '请分别填写三批颗粒，每批一个直径。');
    }
    const diameters = [];
    for (let i = 0; i < 3; i += 1) {
      const field = 'diameters.' + i;
      const result = validate(own(items, i) ? items[i] : undefined, 'diameter', field);
      if (!result.ok) return result;
      diameters.push(result.value);
    }
    return { ok: true, raw, diameters };
  }

  function contents(water, salt, mineral) {
    return { water, salt, mineral, total: plus(plus(water, salt), mineral) };
  }

  function materialsExact(stock) {
    return freeze(Object.fromEntries(Object.entries(stock).map(([key, value]) => [key, exact(value)])));
  }

  function materials(stock) {
    const liquid = plus(stock.water, stock.salt);
    const containsLiquid = liquid.n !== 0n;
    const containsParticles = stock.mineral.n !== 0n;
    return freeze({
      ...Object.fromEntries(Object.entries(stock).map(([k, v]) => [k, numeric(v)])),
      containsLiquid, containsParticles, containsDissolvedSalt: stock.salt.n !== 0n,
      clearWithinModel: containsLiquid ? !containsParticles : null,
      dissolvedSaltFraction: containsLiquid ? numeric(over(stock.salt, liquid)) : null
    });
  }

  function counts(data, observer) {
    return freeze({
      ...Object.fromEntries(fields.map((field) => [field, observer(data.raw[field])])),
      diameters: freeze(data.diameters.map(observer))
    });
  }

  function solve(input = defaults) {
    const data = inputFrom(input);
    if (!data.ok) return data;
    const { water, salt, mineral, pore, progress } = data.raw;
    // Progress is the processed fraction, and not filter duration or drip count.
    const done = over(progress, hundred);
    const waiting = minus(one, done);
    const waterOut = times(water, done), saltOut = times(salt, done);
    const batchMass = over(mineral, three);
    const advancedMass = times(batchMass, done), waitingMass = times(batchMass, waiting);
    let through = zero, retained = zero;
    const batches = freeze(data.diameters.map((diameter, index) => {
      const how = compare(diameter, pore);
      const relation = how === 0 ? 'equal' : how < 0 ? 'smaller' : 'larger';
      const passes = how < 0; // Exact equality stops in this model.
      const caught = passes ? zero : advancedMass, out = passes ? advancedMass : zero;
      through = plus(through, out);
      retained = plus(retained, caught);
      return freeze({
        id: batchIds[index], diameter: numeric(diameter), diameterExact: exact(diameter), relation, passes,
        initial: numeric(batchMass), feed: numeric(waitingMass), filter: numeric(caught), filtrate: numeric(out),
        exact: freeze({ initial: exact(batchMass), feed: exact(waitingMass), filter: exact(caught), filtrate: exact(out) })
      });
    }));
    const initial = contents(water, salt, mineral);
    const feed = contents(minus(water, waterOut), minus(salt, saltOut), times(mineral, waiting));
    const filter = contents(zero, zero, retained);
    const filtrate = contents(waterOut, saltOut, through);
    const residual = Object.fromEntries([...parts, 'total'].map((k) =>
      [k, minus(initial[k], plus(plus(feed[k], filter[k]), filtrate[k]))]
    ));
    return freeze({
      ok: true, params: counts(data, numeric), paramsExact: counts(data, exact),
      status: done.n === 0n ? 'ready' : compare(done, one) === 0 ? 'complete' : 'transferring',
      initial: materials(initial), feed: materials(feed), filter: materials(filter), filtrate: materials(filtrate), batches,
      ledgerExact: freeze({ initial: materialsExact(initial), feed: materialsExact(feed), filter: materialsExact(filter),
        filtrate: materialsExact(filtrate), residual: materialsExact(residual) })
    });
  }

  return freeze({ defaults, limits, solve });
});
