/* Ideal equinoctial geometry only: no date, time zone, site ephemeris or atmosphere. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.EarthRotationCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const record = (input) => input !== null && typeof input === 'object' &&
    Object.prototype.toString.call(input) === '[object Object]';
  const pair = (x, y) => freeze([x, y]);
  const defaults = freeze({
    referenceHour: 6,
    a: freeze({ longitude: 0, latitude: 0 }),
    b: freeze({ longitude: 90, latitude: 0 })
  });
  const limits = freeze({ referenceHour: pair(0, 24), longitude: pair(-180, 180), latitude: pair(-60, 60) });
  const axis = freeze({ time: limits.referenceHour, solarCosine: pair(-1, 1), solarAltitude: pair(-90, 90), localHour: limits.referenceHour });
  const degree = Math.PI / 180;
  const near24 = 24 - 2 ** -48, near180 = 180 - 2 ** -45;
  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,61})\s*\/\s*([+-]?\d{1,61})$/;
  const abs = (value) => value < 0n ? -value : value;
  const sign = (value) => value < 0n ? -1 : value > 0n ? 1 : 0;
  const zero = freeze({ n: 0n, d: 1n });
  const p10 = (count) => 10n ** BigInt(count);
  const errors = { referenceHour: '参考太阳时（h）', longitude: '经度（东正西负 °）', latitude: '纬度（北正南负 °）' };
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function q(n, d = 1n) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    let x = abs(n), y = d;
    while (y !== 0n) [x, y] = [y, x % y];
    return { n: n / x, d: d / x };
  }
  const scalar = (n) => ({ n: BigInt(n), d: 1n });
  const mul = (x, n) => q(x.n * BigInt(n), x.d);
  const divide = (x, n) => q(x.n, x.d * BigInt(n));
  const subtract = (x, y) => q(x.n * y.d - y.n * x.d, x.d * y.d);
  const order = (x, y) => sign(x.n * y.d - y.n * x.d);

  function wrap360(value) {
    const span = 360n * value.d;
    const remainder = (value.n % span + span) % span;
    return q(remainder, value.d);
  }

  function parse(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 135) return null;
    const text = raw.trim();
    const fraction = fractionPattern.exec(text);
    if (fraction) {
      const denominator = BigInt(fraction[2]);
      return denominator === 0n ? null : q(BigInt(fraction[1]), denominator);
    }
    const m = decimalPattern.exec(text);
    if (!m) return null;
    const whole = m[2] || '';
    const decimals = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || whole.length + decimals.length > 65) return null;
    let n = BigInt(whole + decimals) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return zero;
    let scale = decimals.length - exponent;
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    if (scale > 60) return null;
    return scale >= 0 ? q(n, p10(scale)) : q(n * p10(-scale));
  }

  function terminating(value) {
    const { n, d } = value;
    if (d === 1n) return n.toString();
    let left = d, twos = 0, fives = 0;
    while (left % 2n === 0n) { left /= 2n; twos += 1; }
    while (left % 5n === 0n) { left /= 5n; fives += 1; }
    if (left !== 1n) return null;
    const places = Math.max(twos, fives);
    const digits = (abs(n) * p10(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }
  const exact = (v) => terminating(v) ?? (v.n + '/' + v.d);

  function numerical(v) {
    if (v.n === 0n) return 0;
    if (v.d === 1n) return Number(v.n);
    const n = abs(v.n);
    const e = 22 + v.d.toString().length - n.toString().length;
    const numerator = e >= 0 ? n * p10(e) : n;
    const denominator = e >= 0 ? v.d : v.d * p10(-e);
    return Number((v.n < 0n ? '-' : '') + ((numerator + denominator / 2n) / denominator) + 'e' + (-e));
  }

  const wrappedHour = (value) => Math.min(near24, numerical(value));
  const hourRead = (value) => freeze({
    value: wrappedHour(value), exact: exact(value),
    numerator: value.n.toString(), denominator: value.d.toString()
  });

  function check(raw, field, key = field) {
    const value = parse(raw);
    const [lo, hi] = limits[key];
    if (!value) return fail(field, 'invalid-number', '请输入' + errors[key] + '的有效十进制数或分数。');
    if (order(value, scalar(lo)) < 0 || order(value, scalar(hi)) > 0) {
      return fail(field, 'out-of-range', errors[key] + '须在 ' + lo + ' 到 ' + hi + ' 之间。');
    }
    return { ok: true, value };
  }

  function site(input, id) {
    const value = own(input, id) ? input[id] : defaults[id];
    if (!record(value)) return fail(id, 'invalid-site', '请填写这个地点的经度和纬度。');
    for (const key of Object.keys(value)) {
      if (key !== 'longitude' && key !== 'latitude') return fail(id + '.' + key, 'unknown-field', '地点只能设经度或纬度。');
    }
    const lng = check(own(value, 'longitude') ? value.longitude : defaults[id].longitude, id + '.longitude', 'longitude');
    if (!lng.ok) return lng;
    const lat = check(own(value, 'latitude') ? value.latitude : defaults[id].latitude, id + '.latitude', 'latitude');
    if (!lat.ok) return lat;
    const longitude = lng.value, latitude = lat.value;
    const rawEvents = {};
    for (const [name, hour] of Object.entries({ dawn: 6, noon: 12, dusk: 18, midnight: 0 })) {
      rawEvents[name] = divide(wrap360(subtract(scalar(hour * 15), longitude)), 15);
    }
    return {
      ok: true, longitude, latitude, latTrig: trig(latitude), rawEvents,
      events: freeze(Object.fromEntries(Object.entries(rawEvents).map(([k, v]) => [k, hourRead(v)]))),
      params: freeze({ longitude: numerical(longitude), latitude: numerical(latitude) }),
      paramsExact: freeze({ longitude: exact(longitude), latitude: exact(latitude) })
    };
  }

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请填写参考时刻和地点。');
    for (const key of Object.keys(input)) {
      if (key !== 'referenceHour' && key !== 'a' && key !== 'b') return fail(key, 'unknown-field', '此模型不读取日期、时区、镜头或其他参数。');
    }
    const t = check(own(input, 'referenceHour') ? input.referenceHour : defaults.referenceHour, 'referenceHour');
    if (!t.ok) return t;
    const a = site(input, 'a');
    if (!a.ok) return a;
    const b = site(input, 'b');
    if (!b.ok) return b;
    const sameMeridian = wrap360(subtract(a.longitude, b.longitude)).n === 0n;
    return {
      ok: true, a, b, reference: t.value, sameMeridian,
      samePoint: sameMeridian && order(a.latitude, b.latitude) === 0,
      solarNoonReferenceOrder: order(a.rawEvents.noon, b.rawEvents.noon),
      params: freeze({ referenceHour: numerical(t.value), a: a.params, b: b.params }),
      paramsExact: freeze({ referenceHour: exact(t.value), a: a.paramsExact, b: b.paramsExact })
    };
  }

  const vector = (...numbers) => freeze(numbers.map((n) => n === 0 ? 0 : n));
  const sunward = vector(1, 0, 0), rays = vector(-1, 0, 0), axisUp = vector(0, 1, 0);
  const canon = (x) => x === 0 ? 0 : x;

  function trig(angle) {
    const w = wrap360(angle);
    const cardinal = (w.n + 45n * w.d) / (90n * w.d);
    const epsilon = numerical(subtract(w, scalar(cardinal * 90n))) * degree;
    const s = Math.sin(epsilon), c = Math.cos(epsilon);
    if (cardinal === 1n) return { sin: c, cos: canon(-s) };
    if (cardinal === 2n) return { sin: canon(-s), cos: -c };
    if (cardinal === 3n) return { sin: -c, cos: s };
    return { sin: s, cos: c };
  }

  function localOf(reference, longitude) {
    const localDegrees = wrap360(subtract(mul(reference, 15), mul(longitude, -1)));
    return { H: subtract(localDegrees, scalar(180)), localHour: divide(localDegrees, 15) };
  }

  function clockText(hour) {
    const seconds = Number(hour.n * 3600n / hour.d);
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((part) => String(part).padStart(2, '0')).join(':');
  }

  function daylight(h) {
    const left = order(h, scalar(-90)), right = order(h, scalar(90));
    if (left === 0) return { status: 'dawn', light: 'terminator', event: 'dawn' };
    if (right === 0) return { status: 'dusk', light: 'terminator', event: 'dusk' };
    if (h.n === 0n) return { status: 'noon', light: 'day', event: 'noon' };
    if (order(h, scalar(-180)) === 0) return { status: 'midnight', light: 'night', event: 'midnight' };
    const light = left > 0 && right < 0 ? 'day' : 'night';
    return { status: light, light, event: null };
  }

  function placeAt(site, reference) {
    const { H, localHour } = localOf(reference, site.longitude);
    const spin = trig(H);
    const normal = vector(site.latTrig.cos * spin.cos, site.latTrig.sin, -site.latTrig.cos * spin.sin);
    // Dot with the one shared physical light vector (+1,0,0).
    const solarCosine = normal[0];
    return freeze({
      ...site.params, normal,
      hourAngle: Math.min(near180, numerical(H)), hourAngleExact: exact(H),
      localHour: wrappedHour(localHour), localHourExact: exact(localHour), localClock: clockText(localHour),
      solarCosine, solarAltitude: canon(Math.asin(solarCosine) / degree),
      ...daylight(H), events: site.events
    });
  }

  function geometry(reference) {
    const { H } = localOf(reference, zero);
    const spin = trig(H);
    const rotationDeg = Math.min(near180, numerical(H));
    return freeze({
      sunward, rays, axisUp, rotationDeg, rotationRad: rotationDeg * degree,
      rotationCos: spin.cos, rotationSin: spin.sin, primeMeridian: vector(spin.cos, 0, -spin.sin)
    });
  }

  function solve(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const { a, b, reference, params, paramsExact, samePoint, sameMeridian, solarNoonReferenceOrder } = config;
    return freeze({
      ok: true, params, paramsExact, referenceHour: params.referenceHour, axis, geometry: geometry(reference),
      samePoint, sameMeridian, solarNoonReferenceOrder,
      groups: freeze({ a: placeAt(a, reference), b: placeAt(b, reference) })
    });
  }

  function series(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const { a, b, params, paramsExact, samePoint, sameMeridian, solarNoonReferenceOrder } = config;
    const times = new Map();
    for (let i = 0; i <= 96; i += 1) {
      const t = q(BigInt(i), 4n);
      times.set(exact(t), t);
    }
    for (const site of [a, b]) for (const t of Object.values(site.rawEvents)) times.set(exact(t), t);
    const probes = [...times.values()].sort(order);
    return freeze({
      ok: true, params, paramsExact, axis, samePoint, sameMeridian, solarNoonReferenceOrder,
      times: freeze(probes.map(numerical)), timesExact: freeze(probes.map(exact)),
      groups: freeze({ a: freeze(probes.map((t) => placeAt(a, t))), b: freeze(probes.map((t) => placeAt(b, t))) }),
      events: freeze({ a: a.events, b: b.events })
    });
  }

  return freeze({ defaults, limits, axis, solve, series });
});
