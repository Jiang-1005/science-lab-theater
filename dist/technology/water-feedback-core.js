/* Ideal equal-area tanks and sampled switches. Not real equipment or a safety controller. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.WaterFeedbackCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (ob, key) => Object.prototype.hasOwnProperty.call(ob, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const defaults = freeze({
    area: 100, initial: 50, target: 50, flow: 200, loss: 0,
    openStart: 0, openDuration: 0, disturbanceTime: 8, disturbanceDepth: 10,
    band: 2, sensorFaultAt: null, t: 0
  });
  const pair = (a, b) => freeze([a, b]);
  const maxTime = 120, maxHeight = 80, samplePeriod = .25;
  const clock = pair(0, maxTime);
  const limits = freeze({
    area: pair(40, 160), initial: pair(20, 70), target: pair(20, 65), flow: pair(0, 300), loss: pair(0, 300),
    openStart: clock, openDuration: clock, disturbanceTime: clock,
    disturbanceDepth: pair(0, maxHeight), band: pair(1, 5), sensorFaultAt: clock, t: clock
  });
  const axis = freeze({ time: clock, height: pair(0, maxHeight) });
  const labels = {
    area: '槽横截面积（cm²）', initial: '初始水位（cm）', target: '目标水位（cm）',
    flow: '泵流量（mL/s）', loss: '持续流失（mL/s）', openStart: '开环开始（s）', openDuration: '开环时长（s）',
    disturbanceTime: '扰动时刻（s）', disturbanceDepth: '请求移走的等效水深（cm）',
    band: '回差（cm）', sensorFaultAt: '传感器断开时刻（s）', t: '时刻（s）'
  };
  const keys = freeze(Object.keys(defaults));
  const pattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const zero = freeze({ n: 0n, scale: 0 });
  const powers = [1n];
  function ten(e) {
    while (powers.length <= e) powers.push(powers.at(-1) * 10n);
    return powers[e];
  }

  function decimal(n, scale = 0) {
    if (n === 0n) return zero;
    if (scale < 0) { n *= ten(-scale); scale = 0; }
    while (scale > 0 && n % 10n === 0n) { n /= 10n; scale -= 1; }
    return { n, scale };
  }

  function parse(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 74) return null;
    const m = pattern.exec(raw.trim());
    if (!m) return null;
    const before = m[2] || '';
    const after = m[3] || m[4] || '';
    const exponent = Number(m[5] || 0);
    if (Math.abs(exponent) > 50 || before.length + after.length > 55) return null;
    const v = decimal(BigInt(before + after) * (m[1] === '-' ? -1n : 1n), after.length - exponent);
    return v.scale <= 50 ? v : null;
  }

  function literal(v) {
    if (v.scale === 0) return v.n.toString();
    const negative = v.n < 0n;
    const digits = (negative ? -v.n : v.n).toString().padStart(v.scale + 1, '0');
    return (negative ? '-' : '') + digits.slice(0, -v.scale) + '.' + digits.slice(-v.scale);
  }
  const numeric = (v) => Number(literal(v));

  function aligned(a, b) {
    const scale = Math.max(a.scale, b.scale);
    return [a.n * ten(scale - a.scale), b.n * ten(scale - b.scale), scale];
  }
  function order(a, b) {
    if (a.scale === b.scale) return a.n > b.n ? 1 : a.n < b.n ? -1 : 0;
    const [an, bn] = aligned(a, b);
    return an > bn ? 1 : an < bn ? -1 : 0;
  }
  function plus(a, b) {
    if (a.n === 0n) return b;
    if (b.n === 0n) return a;
    const [an, bn, scale] = aligned(a, b);
    return decimal(an + bn, scale);
  }
  function minus(a, b) {
    if (b.n === 0n) return a;
    const [an, bn, scale] = aligned(a, b);
    return decimal(an - bn, scale);
  }
  const product = (a, b) => decimal(a.n * b.n, a.scale + b.scale);
  const lower = (a, b) => order(a, b) <= 0 ? a : b;
  const positive = (a) => a.n > 0n ? a : zero;
  const exactBounds = Object.fromEntries(keys.map((key) => [key, limits[key].map(parse)]));
  const heightLimit = parse(maxHeight);
  const timeLimit = parse(maxTime);
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  function prepare(input) {
    if (!record(input)) return fail('input', 'invalid-input', '请填写两槽共用的条件。');
    for (const key of Object.keys(input)) {
      if (!keys.includes(key)) return fail(key, 'unknown-field', '没有这项模拟条件。');
    }
    const exact = {};
    for (const key of keys) {
      const raw = has(input, key) ? input[key] : defaults[key];
      if (key === 'sensorFaultAt' && raw === null) { exact[key] = null; continue; }
      const parsed = parse(raw);
      if (!parsed) return fail(key, 'invalid-number', '请输入' + labels[key] + '的有限十进制数。');
      const [min, max] = exactBounds[key];
      if (order(parsed, min) < 0 || order(parsed, max) > 0) {
        return fail(key, 'out-of-range', labels[key] + '须在 ' + limits[key][0] + ' 到 ' + limits[key][1] + ' 之间。');
      }
      exact[key] = parsed;
    }
    const paramsExact = freeze(Object.fromEntries(keys.map((key) => [key, exact[key] === null ? null : literal(exact[key])])));
    const params = freeze(Object.fromEntries(keys.map((key) => [key, exact[key] === null ? null : numeric(exact[key])])));
    return {
      ok: true, exact, params, paramsExact,
      key: keys.filter((k) => k !== 't').map((k) => paramsExact[k] ?? 'null').join('|'),
      capacity: product(exact.area, heightLimit),
      initialVolume: product(exact.area, exact.initial),
      targetVolume: product(exact.area, exact.target),
      lowVolume: product(exact.area, minus(exact.target, exact.band)),
      disturbanceVolume: product(exact.area, exact.disturbanceDepth),
      openEnd: plus(exact.openStart, exact.openDuration)
    };
  }

  function initial(config, withSensor) {
    return {
      volume: config.initialVolume, pumpOn: false,
      sensor: withSensor ? { connected: true, sampleTime: null, sampleVolume: null } : null,
      ledger: {
        initial: config.initialVolume, inflow: zero, loss: zero, disturbance: zero,
        overflow: zero, unmetLoss: zero, unmetDisturbance: zero
      }
    };
  }

  function advance(config, tank, dt) {
    if (dt.n === 0n) return tank;
    const inflow = tank.pumpOn ? product(config.exact.flow, dt) : zero;
    const lossDemand = product(config.exact.loss, dt);
    const available = plus(tank.volume, inflow);
    const loss = lower(available, lossDemand);
    const unmet = minus(lossDemand, loss);
    const potentiallyRemaining = minus(available, loss);
    const volume = lower(config.capacity, potentiallyRemaining);
    const spill = minus(potentiallyRemaining, volume);
    return {
      ...tank, volume,
      ledger: { ...tank.ledger,
        inflow: plus(tank.ledger.inflow, inflow),
        loss: plus(tank.ledger.loss, loss),
        overflow: plus(tank.ledger.overflow, spill),
        unmetLoss: plus(tank.ledger.unmetLoss, unmet)
      }
    };
  }

  function disturb(config, tank) {
    const requested = config.disturbanceVolume;
    const removed = lower(tank.volume, requested);
    return {
      ...tank, volume: minus(tank.volume, removed),
      ledger: { ...tank.ledger,
        disturbance: plus(tank.ledger.disturbance, removed),
        unmetDisturbance: plus(tank.ledger.unmetDisturbance, minus(requested, removed))
      }
    };
  }

  const inOpenWindow = (config, time) =>
    order(time, config.exact.openStart) >= 0 && order(time, config.openEnd) < 0;

  function height(config, volume) {
    if (volume.n === 0n) return 0;
    if (order(volume, config.capacity) === 0) return maxHeight;
    // Avoid an out-of-box display caused only by division rounding. This is
    // projection for drawing, not the actual precise bounds or a mass update.
    return Math.min(maxHeight, numeric(volume) / config.params.area);
  }

  function observe(config, tank, time) {
    let pumpOn = tank.pumpOn;
    if (order(tank.volume, config.lowVolume) <= 0) pumpOn = true;
    else if (order(tank.volume, config.targetVolume) >= 0) pumpOn = false;
    return { ...tank, pumpOn, sensor: { connected: true, sampleTime: time, sampleVolume: tank.volume } };
  }

  function snapshot(config, tank) {
    const directFlow = tank.pumpOn ? config.exact.flow : zero;
    const dry = tank.volume.n === 0n;
    const full = order(tank.volume, config.capacity) === 0;
    const lossRate = dry ? lower(directFlow, config.exact.loss) : config.exact.loss;
    const spillRate = full ? positive(minus(directFlow, config.exact.loss)) : zero;
    const deficit = positive(minus(config.targetVolume, tank.volume));
    const sensor = tank.sensor ? freeze({
      status: tank.sensor.connected ? 'connected' : 'disconnected',
      sampledAt: tank.sensor.sampleTime === null ? null : numeric(tank.sensor.sampleTime),
      height: tank.sensor.sampleVolume === null ? null : height(config, tank.sensor.sampleVolume)
    }) : null;
    const ledgerExact = freeze(Object.fromEntries(Object.entries(tank.ledger).map(([k, v]) => [k, literal(v)])));
    const ledger = freeze(Object.fromEntries(Object.entries(tank.ledger).map(([k, v]) => [k, numeric(v)])));
    return freeze({
      height: height(config, tank.volume), volume: numeric(tank.volume), volumeExact: literal(tank.volume),
      pumpOn: tank.pumpOn, inflowRate: numeric(directFlow), actualLossRate: numeric(lossRate),
      overflowRate: numeric(spillRate), dry, full, targetDeficit: numeric(deficit), targetDeficitExact: literal(deficit),
      sensor, ledger, ledgerExact
    });
  }

  let lastSchedule = null;

  function timeline(config) {
    if (lastSchedule?.key === config.key) return lastSchedule;
    const events = new Map();
    function add(time, flag) {
      if (time === null || order(time, timeLimit) > 0) return;
      const key = literal(time);
      let entry = events.get(key);
      if (!entry) { entry = { time }; events.set(key, entry); }
      entry[flag] = true;
    }
    for (let i = 0; i <= maxTime * 4; i += 1) add(decimal(BigInt(25 * i), 2), 'sample');
    if (config.exact.openDuration.n !== 0n) {
      add(config.exact.openStart, 'startsOpen');
      add(config.openEnd, 'endsOpen');
    }
    if (config.disturbanceVolume.n !== 0n) add(config.exact.disturbanceTime, 'disturbance');
    add(config.exact.sensorFaultAt, 'fault');
    const sorted = [...events.values()].sort((u, v) => order(u.time, v.time));

    const points = [];
    const jumps = [];
    let open = initial(config, false), feedback = initial(config, true), previous = zero;
    for (const e of sorted) {
      const dt = minus(e.time, previous);
      open = advance(config, open, dt);
      feedback = advance(config, feedback, dt);
      // Order at the same exact time: removal, fail-off, command/sample.
      if (e.disturbance) {
        const beforeOpen = height(config, open.volume), beforeFeedback = height(config, feedback.volume);
        open = disturb(config, open);
        feedback = disturb(config, feedback);
        jumps.push(freeze({
          t: numeric(e.time), tExact: literal(e.time),
          open: freeze({ before: beforeOpen, after: height(config, open.volume) }),
          feedback: freeze({ before: beforeFeedback, after: height(config, feedback.volume) })
        }));
      }
      if (e.fault) feedback = { ...feedback, pumpOn: false, sensor: { connected: false, sampleTime: null, sampleVolume: null } };
      const openCommand = inOpenWindow(config, e.time);
      if (open.pumpOn !== openCommand) open = { ...open, pumpOn: openCommand };
      if (e.sample && feedback.sensor.connected) feedback = observe(config, feedback, e.time);
      points.push({ time: e.time, open, feedback });
      previous = e.time;
    }
    lastSchedule = { key: config.key, points, jumps: freeze(jumps), projected: null };
    return lastSchedule;
  }

  function at(config, schedule) {
    const t = config.exact.t;
    let lo = 0, hi = schedule.points.length - 1;
    while (lo < hi) {
      const mid = lo + Math.ceil((hi - lo) / 2);
      if (order(schedule.points[mid].time, t) <= 0) lo = mid;
      else hi = mid - 1;
    }
    const last = schedule.points[lo];
    const dt = minus(t, last.time);
    return freeze({
      open: snapshot(config, advance(config, last.open, dt)),
      feedback: snapshot(config, advance(config, last.feedback, dt))
    });
  }

  function solve(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    return freeze({
      ok: true, params: config.params, paramsExact: config.paramsExact, t: config.params.t, axis,
      groups: at(config, timeline(config))
    });
  }

  function series(input = defaults) {
    const config = prepare(input);
    if (!config.ok) return config;
    const schedule = timeline(config);
    if (schedule.projected === null) schedule.projected = freeze({
      times: freeze(schedule.points.map((p) => numeric(p.time))),
      timesExact: freeze(schedule.points.map((p) => literal(p.time))),
      groups: freeze({
        open: freeze(schedule.points.map((p) => snapshot(config, p.open))),
        feedback: freeze(schedule.points.map((p) => snapshot(config, p.feedback)))
      }),
      jumps: schedule.jumps
    });
    return freeze({ ok: true, params: config.params, paramsExact: config.paramsExact, axis, ...schedule.projected });
  }

  // The form can compare exact notation without constructing a timeline.
  function canonicalParams(input = defaults) {
    const config = prepare(input);
    return config.ok ? config.paramsExact : null;
  }

  return freeze({ defaults, limits, axis, samplePeriod, canonicalParams, solve, series });
});
