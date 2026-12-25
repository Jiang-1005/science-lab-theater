/* Exact rational secants and a separate mathematical limit, with an explicit plot projection. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SecantCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (input) => input !== null && typeof input === 'object' &&
    Object.prototype.toString.call(input) === '[object Object]';
  const defaults = freeze({ kind: 'square', a: 1, h: .5 });
  const limits = freeze({ a: freeze([-1.5, 1.5]), h: freeze([-1, 1]) });
  const viewport = freeze({ xMin: -3, xMax: 3, yMin: -1, yMax: 7 });
  const onPlot = freeze({ xMin: [-3n, 1n], xMax: [3n, 1n], yMin: [-1n, 1n], yMax: [7n, 1n] });
  const empty = freeze([]);
  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fractionPattern = /^([+-]?\d{1,101})\s*\/\s*([+-]?\d{1,101})$/;
  const hasRead = new WeakMap();
  const zero = freeze([0n, 1n]);
  const abs = (integer) => integer < 0n ? -integer : integer;
  const sign = (integer) => integer < 0n ? -1 : integer > 0n ? 1 : 0;
  const power10 = (places) => 10n ** BigInt(places);

  function gcd(a, b) {
    a = abs(a);
    while (b !== 0n) [a, b] = [b, a % b];
    return a;
  }

  function ratio(n, d = 1n) {
    if (d === 0n) throw new RangeError('Zero denominator');
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    const common = gcd(n, d);
    return [n / common, d / common];
  }

  function parse(raw) {
    if (raw && typeof raw === 'object' && hasRead.has(raw)) return hasRead.get(raw);
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 218) return null;
    const text = raw.trim();
    const fraction = fractionPattern.exec(text);
    if (fraction) {
      const denominator = BigInt(fraction[2]);
      return denominator === 0n ? null : ratio(BigInt(fraction[1]), denominator);
    }
    const decimal = decimalPattern.exec(text);
    if (!decimal) return null;
    const before = decimal[2] || '';
    const after = decimal[3] || decimal[4] || '';
    const exponent = Number(decimal[5] || '0');
    if (before.length + after.length > 110 || Math.abs(exponent) > 100) return null;
    let n = BigInt(before + after);
    let scale = exponent - after.length;
    if (n === 0n) return zero;
    if (decimal[1] === '-') n = -n;
    while (scale < 0 && n % 10n === 0n) {
      n /= 10n;
      scale += 1;
    }
    if (scale < -100) return null;
    return scale >= 0 ? ratio(n * power10(scale)) : ratio(n, power10(-scale));
  }

  const order = (a, b) => sign(a[0] * b[1] - b[0] * a[1]);
  const plus = (a, b) => ratio(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
  const minus = (a, b) => ratio(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
  const product = (a, b) => ratio(a[0] * b[0], a[1] * b[1]);
  const divide = (a, b) => ratio(a[0] * b[1], a[1] * b[0]);
  const rationalBounds = { a: [[-3n, 2n], [3n, 2n]], h: [[-1n, 1n], [1n, 1n]] };

  function asDecimal([n, d]) {
    if (d === 1n) return n.toString();
    let left = d;
    let twos = 0;
    let fives = 0;
    while (left % 2n === 0n) { left /= 2n; twos += 1; }
    while (left % 5n === 0n) { left /= 5n; fives += 1; }
    if (left !== 1n) return null;
    const places = Math.max(twos, fives);
    const digits = (abs(n) * power10(places) / d).toString().padStart(places + 1, '0');
    return (n < 0n ? '-' : '') + digits.slice(0, -places) + '.' + digits.slice(-places);
  }

  function projection([n, d]) {
    if (n === 0n) return 0;
    if (d === 1n) return Number(n);
    const magnitude = abs(n);
    const offset = 22 + d.toString().length - magnitude.toString().length;
    const scaledN = offset > 0 ? magnitude * power10(offset) : magnitude;
    const scaledD = offset < 0 ? d * power10(-offset) : d;
    const approximation = (scaledN + scaledD / 2n) / scaledD;
    return Number((n < 0n ? '-' : '') + approximation + 'e' + (-offset));
  }

  function read(value) {
    const [n, d] = value;
    const decimal = asDecimal(value);
    const numerator = n.toString();
    const denominator = d.toString();
    const exact = decimal ?? (numerator + '/' + denominator);
    const out = freeze({ value: projection(value), exact, decimal, numerator, denominator });
    hasRead.set(out, value);
    return out;
  }

  const point = (x, y) => freeze({ x: read(x), y: read(y) });
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });
  const validKind = (kind) => kind === 'square' || kind === 'absolute';

  function check(raw, field) {
    const value = parse(raw);
    const label = field === 'a' ? '基点 a' : '步长 h';
    if (!value) return fail(field, 'invalid-number', '请输入' + label + '的有限十进制数或分数（分母非零）。');
    const [lower, upper] = rationalBounds[field];
    if (order(value, lower) < 0 || order(value, upper) > 0) {
      return fail(field, 'out-of-range', label + '须在 ' + limits[field][0] + ' 到 ' + limits[field][1] + ' 之间。');
    }
    return { ok: true, value };
  }

  function common(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请选择函数并填写基点。');
    const kind = own(input, 'kind') ? input.kind : defaults.kind;
    if (!validKind(kind)) return fail('kind', 'invalid-kind', '请选择 x² 或 |x|。');
    const a = check(own(input, 'a') ? input.a : defaults.a, 'a');
    if (!a.ok) return a;
    return { ok: true, kind, a: a.value };
  }

  function f(kind, x) {
    if (kind === 'square') return product(x, x);
    return ratio(abs(x[0]), x[1]);
  }

  function lineThrough(m, x, y) {
    const b = minus(y, product(m, x));
    const yAt = (x) => plus(product(m, x), b);
    let start = onPlot.xMin;
    let end = onPlot.xMax;
    if (m[0] !== 0n) {
      const xAtBottom = divide(minus(onPlot.yMin, b), m);
      const xAtTop = divide(minus(onPlot.yMax, b), m);
      const lo = m[0] > 0n ? xAtBottom : xAtTop;
      const hi = m[0] > 0n ? xAtTop : xAtBottom;
      if (order(lo, start) > 0) start = lo;
      if (order(hi, end) < 0) end = hi;
    }
    // Both supported curves have a base point strictly inside the plot.
    return {
      slope: read(m),
      intercept: read(b),
      segment: freeze([point(start, yAt(start)), point(end, yAt(end))])
    };
  }

  function solve(input = defaults) {
    const shared = common(input);
    if (!shared.ok) return shared;
    const { kind, a } = shared;
    const step = check(own(input, 'h') ? input.h : defaults.h, 'h');
    if (!step.ok) return step;
    const h = step.value;
    const xB = plus(a, h);
    const yA = f(kind, a);
    const yB = f(kind, xB);
    const aPoint = point(a, yA);
    const bPoint = point(xB, yB);
    let secant;
    if (h[0] === 0n) {
      // No subtraction of approximated points and no derivative back-fill at h=0.
      secant = freeze({ exists: false, slope: null, intercept: null, segment: empty });
    } else {
      const m = kind === 'square' ? plus(plus(a, a), h) : divide(minus(yB, yA), h);
      secant = freeze({ exists: true, ...lineThrough(m, a, yA) });
    }
    return freeze({
      ok: true,
      params: freeze({ kind, a: aPoint.x, h: read(h) }),
      viewport,
      points: freeze({ a: aPoint, b: bPoint }),
      secant,
      displayCoincident: aPoint.x.value === bPoint.x.value && aPoint.y.value === bPoint.y.value
    });
  }

  function limit(input = defaults) {
    const shared = common(input);
    if (!shared.ok) return shared;
    const { kind, a } = shared;
    const left = kind === 'square' ? plus(a, a) : ratio(a[0] > 0n ? 1n : -1n);
    const right = kind === 'square' ? left : ratio(a[0] < 0n ? -1n : 1n);
    const exists = order(left, right) === 0;
    const tangent = exists ? freeze(lineThrough(left, a, f(kind, a))) : null;
    return freeze({
      ok: true, kind, a: read(a), left: read(left), right: read(right), exists,
      slope: tangent ? tangent.slope : null,
      tangent
    });
  }

  const curves = freeze({
    square: freeze(Array.from({ length: 193 }, (_, i) => {
      const x = -3 + i / 32;
      return freeze({ x, y: x * x });
    })),
    absolute: freeze([freeze({ x: -3, y: 3 }), freeze({ x: 0, y: 0 }), freeze({ x: 3, y: 3 })])
  });

  function curve(kind = defaults.kind) {
    return validKind(kind) ? curves[kind] : empty;
  }

  return freeze({ defaults, limits, viewport, solve, limit, curve });
});
