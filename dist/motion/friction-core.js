/* 水平测力计实验，SI 制；+x 向右，木块初始静止，测力计只拉不推。
 * 教学模型：干摩擦系数是示意参数，不是对某种材料的实测标定值。
 * 测力计忽略质量，无隐藏阻尼；匀速辅助只移动手柄，不设置木块速度或读数。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (root) { root.FrictionCore = core; root.FrictionCustom = core.custom; }
})(typeof globalThis === 'object' ? globalThis : this, function frictionFactory() {
  'use strict';
  const g = 9.8, K = 20, REST = .3, START_X = .3, TRACK_END = 2.4, MAX_PULL = 10;
  const HAND_MIN = START_X + REST, HAND_MAX = TRACK_END + REST + MAX_PULL / K;
  const STEADY_TIME = .6, STEADY_MIN_SPEED = .08, STEADY_MAX_ACCEL = .03;
  const profiles = Object.freeze({
    wood: Object.freeze({ name: '木板', muS: .34, muK: .25 }),
    felt: Object.freeze({ name: '毛毡', muS: .50, muK: .38 }),
    sand: Object.freeze({ name: '砂纸', muS: .66, muK: .50 })
  });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const profile = (s, fallback) => typeof s === 'string' &&
    Object.prototype.hasOwnProperty.call(profiles, s) ? s : fallback;
  const number = (x, fallback) => {
    const v = typeof x === 'string' && x.trim() ? Number(x) : x;
    return Number.isFinite(v) ? v : fallback;
  };
  const massOf = (m, fallback) => clamp(number(m, fallback), .25, 1);
  const EPS = 1e-12;
  // At 0.01 N digital precision, anything below half a digit is not a
  // visible measuring pull. This does NOT alter the dynamics near zero.
  const MIN_MEASURABLE_PULL = .005;
  const trials = new WeakMap();
  const measurablePredecessors = new WeakMap();

  function readout(t, x, v, hand, mass, surface, steadyFor, trial, measurableFor = 0) {
    const stiffness = trial?.params.K ?? K;
    const minHand = x + REST, maxHand = minHand + MAX_PULL / stiffness;
    const handCommand = hand;
    // The scale retracts freely when a moving block catches up. It cannot push.
    hand = clamp(hand, minHand, maxHand);
    const pull = trial && hand === maxHand ? MAX_PULL : clamp(stiffness * (hand - minHand), 0, MAX_PULL);
    const normal = mass * (trial?.params.g ?? g);
    const mode = x >= TRACK_END ? 'end' : v > 0 ? 'sliding' : 'rest';
    // End of usable travel: contact with a stop is NOT a friction measurement.
    const stopReaction = mode === 'end' && pull ? -pull : 0;
    const muK = trial?.params.muK ?? profiles[surface].muK;
    const friction = mode === 'sliding' ? (muK ? -normal * muK : 0) :
      mode === 'rest' && pull ? -pull : 0;
    const acceleration = (pull + friction + stopReaction) / mass;
    if (mode !== 'sliding' || v <= STEADY_MIN_SPEED || Math.abs(acceleration) > STEADY_MAX_ACCEL) {
      steadyFor = 0;
      measurableFor = 0;
    }
    const result = { t, x, v, hand, pull, friction, normal, mass, surface, mode, acceleration,
      stopReaction, steadyFor, steady: steadyFor >= STEADY_TIME - EPS };
    if (!trial) return result;
    const params = trial.params;
    Object.assign(result, params, { params, staticLimit: trial.staticLimit,
      kineticTarget: normal * params.muK, staticBlocked: trial.staticBlocked,
      handMin: HAND_MIN, handMax: TRACK_END + REST + MAX_PULL / stiffness,
      handCommand, taut: pull > 0, measurableFor: pull >= MIN_MEASURABLE_PULL ? measurableFor : 0 });
    trials.set(result, trial);
    return Object.freeze(result);
  }

  function initial(options) {
    const o = options || {};
    return readout(0, START_X, 0, HAND_MIN, massOf(o.mass, .5), profile(o.surface, 'wood'), 0);
  }

  // Time of the first crossing in a bracket. Only used at physical events.
  function crossing(hi, reached) {
    let lo = 0;
    for (let i = 0; i < 46; i++) {
      const mid = .5 * (lo + hi);
      if (reached(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  }

  // Exact elementary solution for a handle moving linearly over one frame.
  // Taut: e = hand − x − REST, (e − μkN/K)'' = −ω²(e − μkN/K).
  // Slack: x'' = −μk g. Split on slack/stop/contact events, never integrate
  // kinetic friction through zero velocity into a fictitious reverse slide.
  function advance(v, e, u, omega, ek, decel, taut, dt) {
    if (!taut) {
      const dx = dt * (v - .5 * decel * dt);
      return { dx, v: v - decel * dt, e: e + u * dt - dx };
    }
    const phase = omega * dt, sin = Math.sin(phase);
    const versine = 2 * Math.sin(.5 * phase) ** 2; // 1−cos, stable for small dt.
    const dx = v * dt + (u - v) * (dt - sin / omega) + (e - ek) * versine;
    return { dx, v: v + (u - v) * versine + omega * (e - ek) * sin, e: e + u * dt - dx };
  }

  function step(prev, controls, dt) {
    const c = controls || {}, s = prev || initial(c);
    return integrate(s, c, dt, null);
  }

  function integrate(s, c, dt, trial) {
    dt = number(dt, 0);
    if (s.mode === 'end' || dt < 1e-10) return s;
    const mass = trial?.params.mass ?? massOf(c.mass, s.mass);
    const surface = trial ? 'custom' : profile(c.surface, s.surface);
    const { muS, muK } = trial?.params ?? profiles[surface];
    const stiffness = trial?.params.K ?? K, gravity = trial?.params.g ?? g;
    const es = trial ? trial.staticLimit / stiffness : muS * mass * gravity / stiffness;
    const ek = muK * mass * gravity / stiffness;
    const omega = Math.sqrt(stiffness / mass), decel = muK * gravity;
    let x = s.x, v = s.v, elapsed = 0;
    let steadyFor = mass === s.mass && surface === s.surface ? s.steadyFor || 0 : 0;
    let measurableFor = trial ? s.measurableFor : 0;
    // A retracted sleeve is a drawing coordinate, not a user input. In a
    // slack interval, carry the actuator's own position to the next frame
    // so that subdividing the same linear command cannot create extra pulls.
    const startHand = trial ? s.handCommand : s.hand;
    const next = clamp(number(c.hand, startHand), trial ? HAND_MIN : x + REST, x + REST + MAX_PULL / stiffness);
    if (trial?.staticBlocked && !v) return readout(s.t + dt, x, 0, next, mass, surface, 0, trial);
    const u = (next - startHand) / dt;
    while (elapsed < dt) {
      const commanded = startHand + u * elapsed;
      const endOfScale = (x + REST) + MAX_PULL / stiffness;
      let e = commanded - (x + REST);
      // A validated sub-cap static threshold can round to the same binary
      // double as the cap. A sustained, genuine 10 N must still release a
      // block whose exact decimal threshold is below 10 N.
      if (trial && !trial.staticBlocked && !v && commanded === endOfScale)
        e = MAX_PULL / stiffness;
      else if (v === 0 && e <= es + EPS) {
        steadyFor = 0;
        measurableFor = 0;
        if (u <= 0 || next - (x + REST) <= es + EPS) break;
        // Stick until spring force strictly exceeds the maximum static force.
        elapsed = Math.max(elapsed, (x + REST + es - startHand) / u);
        if (elapsed >= dt) break;
        e = es;
      }
      // A small arc keeps all event brackets unambiguous, even on long frames.
      const h = Math.min(dt - elapsed, 1 / 240);
      const taut = e > EPS || (e >= -EPS && u >= v);
      const at = q => advance(v, e, u, omega, ek, decel, taut, q);
      const end = at(h);
      let amount = h, stop = false;
      // A short dip below zero can start and end between two sampled frames.
      let eMinAt = h, vMinAt = h;
      if (taut && v > u && end.v < u) eMinAt = crossing(h, q => at(q).v <= u);
      if (taut && e < ek && end.e > ek) vMinAt = crossing(h, q => at(q).e >= ek);
      if (taut && (eMinAt === h ? end.e : at(eMinAt).e) < -EPS)
        amount = crossing(eMinAt, q => at(q).e <= 0);
      if (!taut && end.e > EPS) amount = crossing(h, q => at(q).e >= 0);
      if ((vMinAt === h ? end.v : at(vMinAt).v) <= 0) {
        const zero = crossing(vMinAt, q => at(q).v <= 0);
        if (zero <= amount) { amount = zero; stop = true; }
      }
      const p = amount === h ? end : at(amount);
      if (x + p.dx >= TRACK_END - EPS) {
        const hit = elapsed + crossing(amount, q => x + at(q).dx >= TRACK_END);
        return readout(s.t + hit, TRACK_END, 0, startHand + u * hit, mass, surface, 0, trial);
      }
      // Strict solver diagnostic; classroom recording is decided independently
      // by FrictionTrials.measure over the actual observed series, not this flag.
      // Do not miss an interior peak e'(t)=0, or the lowest instantaneous v.
      const balanced = z => Math.abs((Math.max(0, z) - ek) * stiffness / mass) <= STEADY_MAX_ACCEL;
      const stable = !stop && v > STEADY_MIN_SPEED && p.v > STEADY_MIN_SPEED &&
        balanced(e) && balanced(p.e) && (eMinAt >= amount || balanced(at(eMinAt).e)) &&
        (vMinAt >= amount || at(vMinAt).v > STEADY_MIN_SPEED) &&
        (!(v < u && p.v > u) || balanced(at(crossing(amount, q => at(q).v >= u)).e));
      steadyFor = stable ? steadyFor + amount : 0;
      if (trial) {
        const minExtension = Math.min(e, p.e, eMinAt < amount ? at(eMinAt).e : Infinity);
        measurableFor = stable && taut && muK > 0 && stiffness * minExtension >= MIN_MEASURABLE_PULL
          ? measurableFor + amount : 0;
      }
      x += Math.max(0, p.dx);
      // Resolve rounding at the exact stop (sin π ≠ 0 in floating point).
      // Keep an arbitrarily small positive velocity when just breaking free.
      v = stop || (p.v <= EPS && p.e <= ek) ? 0 : Math.max(0, p.v);
      if (elapsed + amount === elapsed) break; // sub-machine-precision event.
      elapsed += amount;
    }
    const result = readout(s.t + dt, x, v, next, mass, surface, steadyFor, trial, measurableFor);
    if (trial && result.measurableFor > dt + EPS) measurablePredecessors.set(result, s);
    return result;
  }

  // Closed-loop hand guide. A literal constant handle velocity on an undamped
  // ideal spring can cause permanent stick-slip. Feedback reads v and a only,
  // never the selected surface, its coefficients, or a desired scale reading.
  // Choose gains for equal discrete poles exp(−1.35ω dt) in the taut regime.
  function constantSpeedHand(s, speed, dt) {
    return guide(s, speed, dt, K);
  }

  function guide(s, speed, dt, stiffness, startHand = s.hand) {
    dt = number(dt, 0);
    if (s.mode === 'end' || dt < 1e-10) return startHand;
    speed = Math.max(0, number(speed, 0));
    if (speed === 0) return s.x + REST;
    const omega = Math.sqrt(stiffness / s.mass), phase = clamp(omega * dt, 1e-7, 1.2);
    const gap = -Math.expm1(-1.35 * phase), versine = 2 * Math.sin(.5 * phase) ** 2;
    const kp = gap * gap / (2 * versine);
    const kd = (2 * gap - .5 * gap * gap - versine) / (omega * Math.sin(phase));
    const u = clamp(s.v + kp * (speed - s.v) - kd * s.acceleration, 0, 1.6);
    return Math.min(startHand + dt * u, s.x + REST + MAX_PULL / stiffness);
  }

  const defaults = Object.freeze({ mass: .5, muS: .34, muK: .25, g, K, speed: .32 });
  const limits = Object.freeze(Object.fromEntries(Object.entries({
    mass: [.1, 1.2], muS: [0, .9], muK: [0, .9], g: [1, 20], K: [12, 36], speed: [.10, .60]
  }).map(([k, v]) => [k, Object.freeze(v)])));
  const names = Object.freeze({ mass: '质量', muS: '静摩擦系数', muK: '动摩擦系数', g: '重力加速度', K: '弹簧劲度', speed: '辅助目标速度' });
  const decimal = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const failure = (code, field, message) => ({ ok: false, code, field, message });
  const exactByParams = new WeakMap();

  function exactValue(raw) {
    if (typeof raw !== 'number' && typeof raw !== 'string') return null;
    const text = String(raw).trim();
    const m = text.length <= 96 ? decimal.exec(text) : null;
    const n = Number(text);
    if (!m || !Number.isFinite(n)) return null;
    const fraction = m[3] ?? m[4] ?? '', power = Number(m[5] ?? 0);
    // Exact comparisons handle ordinary decimals, not unbounded notation.
    if (Math.abs(power) > 300) return null;
    const units = BigInt((m[2] ?? '0') + fraction) * (m[1] === '-' ? -1n : 1n);
    return { units, exponent: power - fraction.length, value: n === 0 ? 0 : n };
  }

  function compareExact(a, b) {
    const delta = a.exponent - b.exponent;
    const diff = delta >= 0 ? a.units * 10n ** BigInt(delta) - b.units :
      a.units - b.units * 10n ** BigInt(-delta);
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  }

  const exactLimits = Object.fromEntries(Object.entries(limits).map(([key, bounds]) => [key, bounds.map(exactValue)]));
  const exactCap = exactValue(MAX_PULL);
  const exactForce = (exact, key) => ({
    units: exact[key].units * exact.mass.units * exact.g.units,
    exponent: exact[key].exponent + exact.mass.exponent + exact.g.exponent
  });

  function validate(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      return failure('invalid-parameters', 'params', '请提供自由实验参数。');
    if (exactByParams.has(input)) return { ok: true, params: input };
    for (const name of Object.keys(input)) if (!own(limits, name))
      return failure('unknown-parameter', name, '这个参数不在自由实验里。');
    const params = {}, exact = {};
    for (const [key, [lo, hi]] of Object.entries(limits)) {
      const value = exactValue(own(input, key) ? input[key] : defaults[key]);
      if (!value) return failure('invalid-number', key, `请输入${names[key]}的有效数字。`);
      if (compareExact(value, exactLimits[key][0]) < 0 || compareExact(value, exactLimits[key][1]) > 0)
        return failure('out-of-range', key, `${names[key]}须在 ${lo} 到 ${hi} 之间。`);
      if (value.value === 0 && value.units !== 0n)
        return failure('precision-limit', key, `${names[key]}太接近零，模型算不出可靠差别；请使用可显示的小数。`);
      params[key] = value.value; exact[key] = value;
    }
    if (compareExact(exact.muK, exact.muS) > 0)
      return failure('friction-order', 'muK', '这个模型要求动摩擦系数不大于静摩擦系数。');
    const forces = {};
    for (const key of ['muS','muK']) {
      const force = params[key] * params.mass * params.g;
      forces[key] = force;
      if (exact[key].units !== 0n && (force / params.K === 0 || (params.mass * params.g) * params[key] === 0))
        return failure('precision-limit', key, `${names[key]}产生的摩擦太小，模型无法与零可靠区分；请使用较大的数值或明确填零。`);
    }
    // In this exact sub-cap case a full-scale pull should initiate motion.
    // If the float kinetic equilibrium is already at full spring extension,
    // the integrator cannot resolve that release (it repeatedly sees v=0).
    // Reject before starting instead of appearing stuck or faking displacement.
    if (forces.muK / params.K >= MAX_PULL / params.K &&
        compareExact(exactForce(exact,'muS'),exactCap) < 0)
      return failure('precision-limit', 'muK', '动摩擦太接近 10 N 上限，模型无法可靠算出起动；请略微调低动摩擦系数。');
    exactByParams.set(params, exact);
    return { ok: true, params: Object.freeze(params) };
  }

  function customInitial(input) {
    const check = validate(input);
    if (!check.ok) throw Object.assign(new RangeError(check.message), { code: check.code, field: check.field });
    const params = check.params;
    const force = params.muS * params.mass * params.g;
    const exact = exactByParams.get(params);
    const relation = Math.abs(force - MAX_PULL) < EPS
      ? compareExact(exactForce(exact,'muS'),exactCap) : Math.sign(force - MAX_PULL);
    const trial = Object.freeze({ params, staticLimit: relation === 0 ? MAX_PULL : force, staticBlocked: relation >= 0 });
    return readout(0, START_X, 0, HAND_MIN, params.mass, 'custom', 0, trial);
  }

  function customStep(prev, controls, dt) {
    const s = prev == null ? customInitial() : prev;
    const trial = trials.get(s);
    if (!trial) throw new TypeError('请从这个自由实验的初始状态开始。');
    const c = controls || {};
    if (Object.keys(c).some(key => key !== 'hand'))
      throw new TypeError('参数改变后请重新开一趟；单步只更新手柄。');
    return integrate(s, c, dt, trial);
  }

  function customGuide(s, speed, dt) {
    const trial = trials.get(s);
    if (!trial) throw new TypeError('请从这个自由实验的初始状态开始。');
    let target = trial.params.speed;
    if (speed !== undefined && speed !== target) {
      const exact = exactValue(speed);
      if (!exact || compareExact(exact, exactLimits.speed[0]) < 0 || compareExact(exact, exactLimits.speed[1]) > 0)
        throw new RangeError('辅助目标速度须在 0.1 到 0.6 m/s 之间。');
      target = exact.value;
    }
    return guide(s, target, dt, trial.params.K, s.handCommand);
  }

  function measureWindow(samples) {
    if (!Array.isArray(samples) || samples.length < 4) return null;
    const last = samples.at(-1), trial = trials.get(last);
    if (!trial || trial.staticBlocked || !trial.params.muK || last.measurableFor < STEADY_TIME - EPS)
      return null;
    const cutoff = last.t - Math.min(.70, last.measurableFor);
    let newest = last, ancestor = last, count = 1, minV = last.v, maxV = last.v, pull = 0, speed = 0, friction = 0;
    for (let i = samples.length - 2; i >= 0; i--) {
      const s = samples[i];
      if (trials.get(s) !== trial || s.t < cutoff - EPS || s.mode !== 'sliding' ||
          s.v <= STEADY_MIN_SPEED || s.pull < MIN_MEASURABLE_PULL) break;
      const dt = newest.t - s.t;
      if (dt <= 0 || dt > .18 + EPS) break;
      while (ancestor && ancestor.t > s.t) ancestor = measurablePredecessors.get(ancestor);
      if (ancestor !== s) break; // only samples on the measured trajectory; no splice or alternate pull
      // Average the observed traces, not the theoretical target. Weight by
      // time so unequal sample spacing does not bias the displayed reading.
      pull += (newest.pull + s.pull) * dt / 2;
      speed += (newest.v + s.v) * dt / 2;
      friction -= (newest.friction + s.friction) * dt / 2;
      newest = s; count++;
      minV = Math.min(minV, s.v); maxV = Math.max(maxV, s.v);
    }
    const duration = last.t - newest.t;
    if (count < 4 || duration < STEADY_TIME - EPS) return null;
    const meanPull = pull / duration, meanSpeed = speed / duration, meanFriction = friction / duration;
    if (maxV - minV > Math.max(.025, meanSpeed * .10) || Math.abs(meanPull - meanFriction) > .12) return null;
    return Object.freeze({ duration, meanPull, meanSpeed, meanFriction, normal: last.normal,
      mass: last.mass, surface: last.surface, params: trial.params, startTime: newest.t, endTime: last.t });
  }

  const custom = Object.freeze({ defaults, limits, REST, START_X, TRACK_END, MAX_PULL,
    STEADY_TIME, STEADY_MIN_SPEED, STEADY_MAX_ACCEL, MIN_MEASURABLE_PULL,
    validate, initial: customInitial, step: customStep, constantSpeedHand: customGuide, measureWindow });

  return Object.freeze({ g, K, REST, START_X, TRACK_END, MAX_PULL, HAND_MIN, HAND_MAX,
    STEADY_TIME, STEADY_MIN_SPEED, STEADY_MAX_ACCEL, profiles, initial, step, constantSpeedHand, custom });
});
