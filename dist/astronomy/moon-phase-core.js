/* A non-eclipse, parallel-light geometry model, not an ephemeris or a sky renderer. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MoonPhaseCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (input) => input !== null && typeof input === 'object' &&
    Object.prototype.toString.call(input) === '[object Object]';
  const defaults = freeze({ angle: 90 });
  const limits = freeze({ angle: freeze([0, 360]) });
  const degree = Math.PI / 180;
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const abs = (value) => value < 0n ? -value : value;

  function literal(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 84) return null;
    const m = pattern.exec(raw.trim());
    if (!m) return null;
    const whole = m[2] || '';
    const fraction = m[3] || m[4] || '';
    let exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 60 || whole.length + fraction.length > 65) return null;
    let n = BigInt(whole + fraction) * (m[1] === '-' ? -1n : 1n);
    if (n === 0n) return { n: 0n, d: 1n, scale: 0, text: '0' };
    exponent -= fraction.length;
    while (exponent < 0 && n % 10n === 0n) { n /= 10n; exponent += 1; }
    if (exponent < -60) return null;
    if (exponent >= 0) {
      n *= 10n ** BigInt(exponent);
      return { n, d: 1n, scale: 0, text: n.toString() };
    }
    const scale = -exponent;
    const d = 10n ** BigInt(scale);
    const digits = abs(n).toString().padStart(scale + 1, '0');
    const text = (n < 0n ? '-' : '') + digits.slice(0, -scale) + '.' + digits.slice(-scale);
    return { n, d, scale, text };
  }

  const canonicalZero = (num) => num === 0 ? 0 : num;
  const vector = (...values) => freeze(values.map(canonicalZero));
  const moonToSun = vector(1, 0, 0);
  const rays = vector(-1, 0, 0);
  const up = vector(0, 1, 0);
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });
  const scaledNumber = (n, scale) => Number(n.toString() + 'e-' + scale);

  function phaseName(angle, quarter) {
    if (angle === 0n || angle === 4n * quarter) return 'new';
    if (angle < quarter) return 'waxing-crescent';
    if (angle === quarter) return 'first-quarter';
    if (angle < 2n * quarter) return 'waxing-gibbous';
    if (angle === 2n * quarter) return 'full';
    if (angle < 3n * quarter) return 'waning-gibbous';
    if (angle === 3n * quarter) return 'last-quarter';
    return 'waning-crescent';
  }

  function direction(angle, quarter, scale) {
    // Reduce about its *nearest* exact quarter turn. For 90° ± 10⁻²⁰°,
    // direct cos(90° ± ε) would use a rounded angle and lose the side of zero.
    const nearest = (angle + quarter / 2n) / quarter;
    const theta = scaledNumber(angle - nearest * quarter, scale) * degree;
    const s = Math.sin(theta), c = Math.cos(theta);
    switch (Number(nearest % 4n)) {
      case 0: return { sin: s, cos: c };
      case 1: return { sin: c, cos: -s };
      case 2: return { sin: -s, cos: -c };
      default: return { sin: -c, cos: s };
    }
  }

  function solve(input = defaults) {
    if (!record(input)) return fail('input', 'invalid-input', '请填写月相模型角度。');
    for (const key of Object.keys(input)) {
      if (key !== 'angle') return fail(key, 'unknown-field', '该模型只用日地月夹角来计算月相。');
    }
    const raw = literal(own(input, 'angle') ? input.angle : defaults.angle);
    if (!raw) return fail('angle', 'invalid-number', '请输入 0 到 360 的有限十进制角度。');
    const { n, d, scale } = raw;
    if (n < 0n || n > 360n * d) return fail('angle', 'out-of-range', '模型角须在 0° 到 360° 之间。');
    const quarter = 90n * d;
    const full = quarter * 4n;
    const half = quarter * 2n;
    const phase = phaseName(n, quarter);
    const { sin, cos } = direction(n, quarter, scale);
    const isNew = phase === 'new';
    const isFull = phase === 'full';
    const isQuarter = phase === 'first-quarter' || phase === 'last-quarter';
    const alpha = scaledNumber(n > half ? full - n : n, scale) * degree / 2;
    const beta = scaledNumber(abs(n - half), scale) * degree / 2;
    // sin² stays positive near a new moon. The complement is computed
    // independently so it does not round a nearly full dark sliver to zero.
    const visibleFraction = isNew ? 0 : isFull ? 1 : isQuarter ? .5 : Math.sin(alpha) ** 2;
    const darkFraction = isNew ? 1 : isFull ? 0 : isQuarter ? .5 : Math.sin(beta) ** 2;
    const earthToMoon = vector(cos, 0, -sin);
    const moonToEarth = vector(-cos, 0, sin);
    // Fixed classroom observer's Up = +Y; right = sightline × up. The
    // global stage camera has no input or effect in this coordinate model.
    const right = vector(sin, 0, cos);
    const lightDirection = vector(sin, 0, -cos);
    const noSide = isNew || isFull;
    const brightSide = noSide ? 'none' : n < half ? 'right' : 'left';
    // On the unit projected disk, the lighting boundary at height y is
    // x = terminator * sqrt(1-y²). The lit pixels are on brightSide of it.
    const terminator = noSide ? null : canonicalZero(brightSide === 'right' ? cos : -cos);
    return freeze({
      ok: true, params: freeze({ angle: Number(raw.text) }), angleExact: raw.text,
      phase, visibleFraction, darkFraction, surfaceLitFraction: .5,
      geometry: freeze({ earthToMoon, moonToEarth, moonToSun, rays }),
      view: freeze({ right, up, towardsEarth: moonToEarth, lightDirection, brightSide, terminator, isNew, isFull })
    });
  }

  return freeze({ defaults, limits, solve });
});
