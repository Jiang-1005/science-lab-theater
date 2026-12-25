/* Virtual horizontal lever only: the sign predicts initial tendency, not motion or strength. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.LeverCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (ob, key) => Object.prototype.hasOwnProperty.call(ob, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const ids = freeze(['a', 'b', 'c']);
  const limits = freeze({ g: freeze([1, 20]), mass: freeze([0, 500]), position: freeze([-30, 30]) });
  const defaults = freeze({
    g: 9.8,
    loads: freeze({
      a: freeze({ mass: 200, position: -10 }),
      b: freeze({ mass: 100, position: 20 }),
      c: null
    })
  });
  const optionalLoad = freeze({ mass: 50, position: 10 });
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const zero = freeze({ n: 0n, places: 0 });
  const pow10 = (e) => 10n ** BigInt(e);

  function decimal(n, places = 0) {
    if (n === 0n) return zero;
    if (places < 0) { n *= pow10(-places); places = 0; }
    while (places > 0 && n % 10n === 0n) {
      n /= 10n;
      places -= 1;
    }
    return { n, places };
  }

  function parse(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 100) return null;
    const match = pattern.exec(raw.trim());
    if (!match) return null;
    const before = match[2] || '';
    const after = match[3] || match[4] || '';
    const exponent = Number(match[5] || 0);
    if (Math.abs(exponent) > 60 || before.length + after.length > 65) return null;
    const n = BigInt(before + after) * (match[1] === '-' ? -1n : 1n);
    const result = decimal(n, after.length - exponent);
    return result.places <= 60 ? result : null;
  }

  const negate = (v) => v.n === 0n ? zero : { n: -v.n, places: v.places };
  const times = (a, b) => decimal(a.n * b.n, a.places + b.places);
  const shiftDown = (v, places) => decimal(v.n, v.places + places);
  const sign = (value) => value.n < 0n ? -1 : value.n > 0n ? 1 : 0;

  function plus(a, b) {
    if (a.n === 0n) return b;
    if (b.n === 0n) return a;
    const places = Math.max(a.places, b.places);
    return decimal(a.n * pow10(places - a.places) + b.n * pow10(places - b.places), places);
  }

  function exactText(v) {
    if (v.places === 0) return v.n.toString();
    const negative = v.n < 0n;
    const digits = (negative ? -v.n : v.n).toString().padStart(v.places + 1, '0');
    return (negative ? '-' : '') + digits.slice(0, -v.places) + '.' + digits.slice(-v.places);
  }

  const read = (v) => Number(exactText(v));
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });
  const labels = { g: '重力场强 g（m/s²）', mass: '质量（g）', position: '挂点坐标（cm）' };

  function check(raw, key, field = key) {
    const v = parse(raw);
    if (!v) return fail(field, 'invalid-number', '请输入' + labels[key] + '的有限十进制数。');
    const [min, max] = limits[key];
    const scale = pow10(v.places);
    if (v.n < BigInt(min) * scale || v.n > BigInt(max) * scale) {
      return fail(field, 'out-of-range', labels[key] + '须在 ' + min + ' 到 ' + max + ' 之间，未改用边界值。');
    }
    return { ok: true, parsed: v };
  }

  function loadFrom(input, id) {
    const fallback = id === 'c' ? optionalLoad : defaults.loads[id];
    const field = 'loads.' + id;
    if (!record(input)) return fail(field, 'invalid-load', '请填写这个砝码的质量和挂点。');
    for (const key of Object.keys(input)) {
      if (key !== 'mass' && key !== 'position') return fail(field + '.' + key, 'invalid-field', '这个砝码没有对应的参数。');
    }
    const mass = check(has(input, 'mass') ? input.mass : fallback.mass, 'mass', field + '.mass');
    if (!mass.ok) return mass;
    const position = check(has(input, 'position') ? input.position : fallback.position, 'position', field + '.position');
    if (!position.ok) return position;
    return { ok: true, mass: mass.parsed, position: position.parsed };
  }

  const emptySide = () => ({ ids: [], weight: zero, torque: zero });
  const include = (side, id, weight, torque) => {
    side.ids.push(id);
    side.weight = plus(side.weight, weight);
    side.torque = plus(side.torque, torque);
  };
  const sideSnapshot = (side) => freeze({
    ids: freeze(side.ids),
    weight: read(side.weight),
    torque: read(side.torque),
    torqueExact: exactText(side.torque)
  });

  function solve(input = defaults) {
    if (!record(input)) return fail('input', 'invalid-input', '请填写场量和载荷参数。');
    for (const key of Object.keys(input)) {
      if (key !== 'g' && key !== 'loads') return fail(key, 'invalid-field', '这个实验没有对应的参数。');
    }
    const g = check(has(input, 'g') ? input.g : defaults.g, 'g');
    if (!g.ok) return g;
    const source = has(input, 'loads') ? input.loads : defaults.loads;
    if (!record(source)) return fail('loads', 'invalid-loads', '请分别设置 A、B 和可选的 C。');
    for (const id of Object.keys(source)) {
      if (!ids.includes(id)) return fail('loads.' + id, 'invalid-load-id', '本模型只有 A、B、C 三个载荷。');
    }
    const loads = { a: null, b: null, c: null };
    const inputs = { a: null, b: null, c: null };
    const inputsExact = { a: null, b: null, c: null };
    const sides = { left: emptySide(), right: emptySide(), pivot: emptySide() };
    let net = zero;
    let totalWeight = zero;
    for (const id of ids) {
      const setup = has(source, id) ? source[id] : defaults.loads[id];
      if (setup === null && id === 'c') continue;
      const load = loadFrom(setup, id);
      if (!load.ok) return load;
      const massKg = shiftDown(load.mass, 3);      // 1000 g = 1 kg
      const xMeters = shiftDown(load.position, 2); // 100 cm = 1 m
      const weight = times(massKg, g.parsed);
      const forceY = negate(weight);
      // +X right, +Y up, +Z toward observer: (r × F)z = x*Fy.
      const torque = times(xMeters, forceY);
      const xSign = sign(xMeters);
      const side = xSign < 0 ? 'left' : xSign > 0 ? 'right' : 'pivot';
      include(sides[side], id, weight, torque);
      net = plus(net, torque);
      totalWeight = plus(totalWeight, weight);
      const mass = read(load.mass);
      const position = read(load.position);
      inputs[id] = freeze({ mass, position });
      inputsExact[id] = freeze({ mass: exactText(load.mass), position: exactText(load.position) });
      loads[id] = freeze({
        id, mass, position, massKg: read(massKg), xMeters: read(xMeters), armMeters: Math.abs(read(xMeters)),
        weight: read(weight), weightExact: exactText(weight), forceY: read(forceY),
        torque: read(torque), torqueExact: exactText(torque)
      });
    }
    const netSign = sign(net);
    return freeze({
      ok: true,
      params: freeze({ g: read(g.parsed), loads: freeze(inputs) }),
      paramsExact: freeze({ g: exactText(g.parsed), loads: freeze(inputsExact) }),
      loads: freeze(loads),
      sides: freeze({ left: sideSnapshot(sides.left), right: sideSnapshot(sides.right), pivot: sideSnapshot(sides.pivot) }),
      net: read(net),
      netExact: exactText(net),
      sign: netSign,
      balanced: netSign === 0,
      tendency: netSign > 0 ? 'left-down' : netSign < 0 ? 'right-down' : 'balanced',
      totalWeight: read(totalWeight),
      totalWeightExact: exactText(totalWeight)
    });
  }

  // For this horizontal model all weights share the same nonzero g.
  // Solve Σ(m * x) = 0 for B, at its applied signed coordinate. Keep exact
  // ratios for reachability; a rounded 500 g or 0 g must not fake feasibility.
  function balanceInputs(solution) {
    const params = solution?.paramsExact, raw = params?.loads;
    if (solution?.ok !== true || !record(raw)) return fail('solution', 'invalid-solution', '请先应用有效参数。');
    const a = loadFrom(raw.a, 'a'), b = loadFrom(raw.b, 'b'), c = raw.c === null ? null : loadFrom(raw.c, 'c');
    const g = check(params.g, 'g');
    if (!a.ok || !b.ok || (c && !c.ok) || !g.ok) return fail('solution', 'invalid-solution', '请先应用有效参数。');
    const fixed = plus(times(a.mass, a.position), c ? times(c.mass, c.position) : zero);
    return { ok: true, b, g: exactText(g.parsed), raw, fixed };
  }
  const note = (kind) => freeze({ ok: true, kind });

  function balanceBMass(solution) {
    const inputs = balanceInputs(solution);
    if (!inputs.ok) return inputs;
    const { b, g, raw, fixed } = inputs;
    if (b.position.n === 0n) return note(fixed.n === 0n ? 'pivot-balanced' : 'pivot-blocked');
    let top = -fixed.n * pow10(b.position.places), bottom = b.position.n * pow10(fixed.places);
    if (bottom < 0n) { top = -top; bottom = -bottom; }
    if (top < 0n) return note('wrong-side');
    if (top > BigInt(limits.mass[1]) * bottom) return note('too-heavy');
    const nearest = (scale) => (2n * top * scale + bottom) / (2n * bottom);
    const grams = nearest(1n), millis = nearest(1000n);
    const trialMass = grams.toString();
    const candidate = solve({ g, loads: { ...raw, b: { ...raw.b, mass: trialMass } } });
    if (!candidate.ok) return candidate;
    return freeze({
      ok: true, kind: 'ready', trialMass, already: exactText(b.mass) === trialMass,
      // Three decimal places are a display choice, not a pre-solve clamp.
      targetDisplay: top > 0n && millis === 0n ? '＜0.001' : exactText(decimal(millis, 3)),
      targetDisplayExact: top * 1000n % bottom === 0n, rounded: top !== grams * bottom,
      trialNet: candidate.netExact
    });
  }

  // Holding the mass is a different experiment. Test the exact target before
  // rounding to the 0.1 cm drag increment; both ends are real hard limits.
  function balanceBPosition(solution) {
    const inputs = balanceInputs(solution);
    if (!inputs.ok) return inputs;
    const { b, g, raw, fixed } = inputs;
    if (b.mass.n === 0n) return note(fixed.n === 0n ? 'massless-balanced' : 'massless-blocked');
    const top = -fixed.n * pow10(b.mass.places), bottom = b.mass.n * pow10(fixed.places);
    const magnitude = top < 0n ? -top : top, direction = top < 0n ? -1n : 1n;
    if (magnitude > BigInt(limits.position[1]) * bottom) return note('off-beam');
    const nearest = (scale) => direction * ((2n * magnitude * scale + bottom) / (2n * bottom));
    const tenths = nearest(10n), millis = nearest(1000n);
    const trialPosition = exactText(decimal(tenths, 1));
    const candidate = solve({ g, loads: { ...raw, b: { ...raw.b, position: trialPosition } } });
    if (!candidate.ok) return candidate;
    return freeze({
      ok: true, kind: 'ready', trialPosition, already: exactText(b.position) === trialPosition,
      targetDisplay: exactText(decimal(millis, 3)),
      targetDisplayExact: top * 1000n % bottom === 0n,
      tiny: millis === 0n && top !== 0n ? Number(direction) : 0,
      rounded: top * 10n !== tenths * bottom, trialNet: candidate.netExact
    });
  }

  return freeze({ defaults, limits, optionalLoad, solve, balanceBMass, balanceBPosition });
});
