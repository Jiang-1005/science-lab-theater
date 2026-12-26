/* Virtual, ideal DC target-resistance lesson. Nothing here controls a real device. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory(null);
  else if (typeof define === 'function' && define.amd) define([], () => factory(root.MeterCore || null));
  else root.ResistanceMeasureCore = factory(root.MeterCore || null);
})(typeof globalThis === 'object' ? globalThis : this, function (meters) {
  'use strict';
  const freeze = Object.freeze, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const originalPorts = ['BP', 'BM', 'RP', 'RM', 'AC', 'A06', 'A3', 'VC', 'V3', 'V15'];
  const PORTS = freeze([...(meters?.PORTS || originalPorts), 'LP', 'LM']);
  const ranges = freeze(Object.fromEntries(Object.entries({ A06: .6, A3: 3, V3: 3, V15: 15 })
    .map(([id, range]) => [id, meters?.RED?.[id]?.range ?? range])));
  const referenceResistance = 10, limiterChoices = freeze([5, 10, 30]);
  // Match the coarsest public log (four decimal places). The underlying
  // readings stay exact; only the distinct-observation gate uses the log.
  const readoutDigits = 4, readoutScale = 10n ** BigInt(readoutDigits);
  // Round the exact meter fraction once, not its binary floating approximation.
  // The projected number has at most four decimal places, distinct from the
  // underlying value used by the needle, graph and resistance verification.
  function displayedValue(q) {
    const n = q.n < 0n ? -q.n : q.n;
    const ticks = (2n * n * readoutScale + q.d) / (2n * q.d);
    return Number(q.n < 0n ? -ticks : ticks) / Number(readoutScale);
  }
  const catalog = freeze({ x1: 20, x2: 5, x3: 35 });
  const samples = freeze(Object.keys(catalog));
  const defaults = freeze({ volts: 3, sampleId: 'x1', limiterOhms: referenceResistance });
  const limits = freeze({ volts: freeze([1.5, 6]), wires: 16 });
  const wireList = (w) => freeze(w.map((pair) => freeze([...pair])));
  const presets = freeze({ correct: wireList([
    ['BP', 'LP'], ['LM', 'A06'], ['AC', 'RP'], ['RM', 'BM'], ['V15', 'RP'], ['VC', 'RM']
  ]), blank: freeze([]) });
  const asObject = (v) => v !== null && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]';
  const bad = (field, code, message) => freeze({ ok: false, field, code, message });
  const configs = new WeakMap(), recorded = new WeakMap();
  const reasons = freeze({
    'switch-open': '开关断开；两只表没有本组读数。',
    short: '导线短接了虚拟电源，不能记读数。',
    conflict: '同一只表同时占用了两个量程接线柱。',
    'ammeter-across': '理想电流表跨接电源，形成短接。',
    'target-shorted': '样品两端被理想导线短接，不能由本组读数确定电阻。',
    'ammeter-indeterminate': '表的两端另有理想导线通路，该表中的电流未定。',
    'unwired-meter': '两只表都需要连好各自选定的两个接线柱。',
    'target-floating': '样品所在部分没有接到电源的参考节点；支路值未定。',
    'floating-meter': '至少一只表的接点浮空，不能记读数。',
    'zero-current': '电流表读到 0 A，不能用它作除数。',
    'limiter-not-series': '已知电阻不在样品的串联通路内。',
    'ammeter-wrong-branch': '这只电流表没有独自测到样品支路中的全部电流。',
    'voltmeter-wrong-nodes': '电压表读到的不是样品两端的电压差。',
    'meter-overload': '至少一只表的示数超出所选量程，不记录。',
    'meter-reversed': '至少一只表接反；方向示意不能作正向读数。',
    'zero-target-voltage': '没有非零的样品压降可作对照。',
    ready: '两只表都读到了样品支路上的非零量，可以记录这组 U、I。'
  });
  const abs = (n) => n < 0n ? -n : n;
  function r(n, d = 1n) {
    if (n === 0n) return { n: 0n, d: 1n };
    if (d < 0n) { n = -n; d = -d; }
    let x = abs(n), y = d;
    while (y) [x, y] = [y, x % y];
    return { n: n / x, d: d / x };
  }
  const ZERO = r(0n);
  const plus = (x, y) => r(x.n * y.d + y.n * x.d, x.d * y.d);
  const minus = (x, y) => r(x.n * y.d - y.n * x.d, x.d * y.d);
  const times = (x, y) => r(x.n * y.n, x.d * y.d);
  const over = (x, y) => r(x.n * y.d, x.d * y.n);
  const cmp = (x, y) => x.n * y.d - y.n * x.d;
  const absR = (a) => r(abs(a.n), a.d);
  function num(a) {
    if (a === null) return null;
    if (a.n === 0n) return 0;
    const n = abs(a.n), scale = 22 + String(a.d).length - String(n).length;
    const scaled = scale >= 0 ? n * 10n ** BigInt(scale) : n;
    const divisor = scale >= 0 ? a.d : a.d * 10n ** BigInt(-scale);
    return Number((a.n < 0n ? '-' : '') + ((scaled + divisor / 2n) / divisor) + 'e' + (-scale));
  }
  const fraction = (a) => a === null ? null : a.d === 1n ? String(a.n) : a.n + '/' + a.d;

  function voltage(raw) {
    if (typeof raw !== 'number' && typeof raw !== 'string') return null;
    const text = String(raw).trim();
    if (text.length > 70) return null;
    const m = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(text);
    if (!m) return null;
    const head = m[2] || '0', tail = m[3] || m[4] || '', exp = +(m[5] || 0);
    if (Math.abs(exp) > 60 || head.length + tail.length > 65) return null;
    let n = BigInt(head + tail) * (m[1] === '-' ? -1n : 1n), places = tail.length - exp;
    while (places > 0 && n % 10n === 0n) { n /= 10n; places -= 1; }
    if (places > 60) return null;
    let d = 1n;
    if (places < 0) { n *= 10n ** BigInt(-places); places = 0; }
    else d = 10n ** BigInt(places);
    const digits = String(abs(n)).padStart(places + 1, '0');
    const exact = (n < 0n ? '-' : '') + (places ? digits.slice(0, -places) + '.' + digits.slice(-places) : digits);
    return { value: r(n, d), exact };
  }
  const exactRanges = Object.fromEntries(Object.entries(ranges).map(([id, v]) => [id, voltage(v).value]));

  function checkedWires(w) {
    if (!Array.isArray(w) || w.length > limits.wires)
      return bad('wires', 'invalid-wires', '虚拟台最多使用 ' + limits.wires + ' 根导线。');
    const seen = new Set();
    for (const ends of w) {
      if (!Array.isArray(ends) || ends.length !== 2 || ends[0] === ends[1] ||
          !PORTS.includes(ends[0]) || !PORTS.includes(ends[1]))
        return bad('wires', 'invalid-wire', '导线须连接不同的有效接线柱。');
      const key = [...ends].sort().join(':');
      if (seen.has(key)) return bad('wires', 'duplicate-wire', '这两个接线柱已经由一根导线连接。');
      seen.add(key);
    }
    return { ok: true, wires: wireList(w) };
  }

  function config(o) {
    if (!asObject(o)) return bad('input', 'invalid-input', '请设置虚拟接线台。');
    for (const k of Object.keys(o)) if (!['volts', 'sampleId', 'limiterOhms', 'wires', 'closed'].includes(k))
      return bad(k, 'unknown-field', '虚拟台不接受这个设置。');
    const source = voltage(own(o, 'volts') ? o.volts : defaults.volts);
    if (!source) return bad('volts', 'invalid-number', '请输入有效的电动势。');
    if (cmp(source.value, r(3n, 2n)) < 0n || cmp(source.value, r(6n)) > 0n)
      return bad('volts', 'out-of-range', '电动势须在 1.5 到 6 V 之间。');
    const sampleId = own(o, 'sampleId') ? o.sampleId : defaults.sampleId;
    if (typeof sampleId !== 'string' || !own(catalog, sampleId)) return bad('sampleId', 'invalid-sample', '请选择在位的虚拟电阻样品。');
    const rawLimiter = own(o, 'limiterOhms') ? o.limiterOhms : referenceResistance;
    const limiterOhms = typeof rawLimiter === 'string' && /^(5|10|30)$/.test(rawLimiter) ? Number(rawLimiter) : rawLimiter;
    if (!limiterChoices.includes(limiterOhms))
      return bad('limiterOhms', 'invalid-limiter', '请选择 5、10 或 30 Ω 的已知串联电阻。');
    const closed = own(o, 'closed') ? o.closed : false;
    if (typeof closed !== 'boolean') return bad('closed', 'invalid-switch', '请选择合上或断开虚拟开关。');
    const wires = checkedWires(own(o, 'wires') ? o.wires : presets.correct);
    if (!wires.ok) return wires;
    return { ok: true, source, sampleId, limiterOhms, closed, wires: wires.wires };
  }

  function metal(wires) {
    const groups = new Map(PORTS.map((id) => [id, id]));
    function net(id) {
      while (id !== groups.get(id)) { groups.set(id, groups.get(groups.get(id))); id = groups.get(id); }
      return id;
    }
    function join(a, b) { groups.set(net(a), net(b)); }
    for (const [a, b] of wires) join(a, b);
    return { net, join };
  }

  function network(start, end, branches) {
    const paths = [];
    function visit(node, seen, trail) {
      if (node === end) { paths.push(trail); return; }
      for (const e of branches) {
        const next = e.a === node ? e.b : e.b === node ? e.a : null;
        if (next !== null && !seen.has(next)) visit(next, new Set([...seen, next]), [...trail, { e, dir: e.a === node ? 1 : -1 }]);
      }
    }
    if (start !== end) visit(start, new Set([start]), []);
    return paths;
  }

  function calculate(s) {
    const { wires, closed, sampleId, limiterOhms } = s, E = s.source.value;
    const used = new Set(wires.flat()), original = metal(wires), nodes = metal(wires);
    const { net, join } = nodes;
    function meter(com, choices) {
      const selected = choices.filter((id) => used.has(id));
      const red = selected.length === 1 ? selected[0] : null;
      return { com, red, conflict: selected.length > 1, wired: red !== null && used.has(com) };
    }
    const A = meter('AC', ['A06', 'A3']), V = meter('VC', ['V3', 'V15']);
    const directShort = original.net('BP') === original.net('BM');
    if (A.wired) join(A.red, A.com); // ideal ammeter: use only after excluding a source short.
    const bp = net('BP'), bm = net('BM');
    const hazard = directShort ? 'short' : (A.conflict || V.conflict) ? 'conflict' : bp === bm ? 'ammeter-across' : null;
    const safety = closed ? hazard || 'ok' : 'off', energized = safety === 'ok';
    const branch = (name, p, m, ohms) => ({ name, p, m, a: net(p), b: net(m), R: r(BigInt(ohms)) });
    const x = branch('target', 'RP', 'RM', catalog[sampleId]);
    const limit = branch('limiter', 'LP', 'LM', limiterOhms);
    const branches = [x, limit];
    const paths = energized ? network(bp, bm, branches) : [];
    const potential = new Map(energized ? [[bp, E], [bm, ZERO]] : []);
    const iBranch = new Map(branches.map((e) => [e, ZERO]));
    let sourceI = ZERO;
    for (const path of paths) {
      // The live passive network contains *exactly two* elements: each is
      // shared by at most one source path (series or two parallel one-branches).
      const I = over(E, path.reduce((sum, { e }) => plus(sum, e.R), ZERO));
      sourceI = plus(sourceI, I);
      let v = E;
      for (const { e, dir } of path) {
        const i = dir === 1 ? I : minus(ZERO, I);
        iBranch.set(e, i);
        v = minus(v, times(I, e.R));
        potential.set(dir === 1 ? e.b : e.a, v);
      }
    }
    // A branch with no route back to the source draws no DC current. Propagate
    // its zero drop only if attached to a node with a meaningful reference.
    for (let pass = 0; pass < branches.length; pass += 1) for (const e of branches) {
      if (potential.has(e.a) && !potential.has(e.b)) potential.set(e.b, potential.get(e.a));
      else if (potential.has(e.b) && !potential.has(e.a)) potential.set(e.a, potential.get(e.b));
    }
    const vBetween = (p, m) => {
      const a = potential.get(net(p)), b = potential.get(net(m));
      return a === undefined || b === undefined ? null : minus(a, b);
    };
    const pathForX = paths.filter((trail) => trail.some(({ e }) => e === x));
    const redSubnetwork = A.wired ? original.net(A.red) : null;
    const sameMetalA = A.wired && original.net(A.com) === redSubnetwork;
    const redSide = (p) => original.net(p) === redSubnetwork;
    function pathUsesA(trail) {
      if (!A.wired || sameMetalA) return false;
      let p = 'BP';
      for (const { e, dir } of trail) {
        const from = dir === 1 ? e.p : e.m, to = dir === 1 ? e.m : e.p;
        if (redSide(p) !== redSide(from)) return true;
        p = to;
      }
      return redSide(p) !== redSide('BM');
    }
    const seriesA = pathForX.length > 0 && paths.every((trail) =>
      pathUsesA(trail) === trail.some(({ e }) => e === x));
    const seriesLimiter = pathForX.length > 0 && pathForX.every((trail) => trail.some(({ e }) => e === limit));
    const across = (meter, p, m) => meter.wired && net(p) !== net(m) &&
      ((net(meter.red) === net(p) && net(meter.com) === net(m)) ||
       (net(meter.red) === net(m) && net(meter.com) === net(p)));
    const vPlacement = !V.wired ? 'unwired' : across(V, 'RP', 'RM') ? 'target' : across(V, 'BP', 'BM') ? 'source' : 'other';
    const aPlacement = !A.wired ? 'unwired' : seriesA ? 'target-series' : 'other';
    let aI = null;
    if (energized && A.wired && !sameMetalA && potential.has(net(A.red))) {
      aI = ZERO;
      if (redSide('BP')) aI = plus(aI, sourceI);
      if (redSide('BM')) aI = minus(aI, sourceI);
      for (const e of branches) {
        if (redSide(e.p)) aI = minus(aI, iBranch.get(e));
        if (redSide(e.m)) aI = plus(aI, iBranch.get(e));
      }
    }
    const vI = energized && V.wired ? vBetween(V.red, V.com) : null;
    function reading(m, exact, placement, indecisive) {
      const relation = exact === null || !m.red ? null : cmp(absR(exact), exactRanges[m.red]);
      const status = !closed ? 'off' : hazard ? m.conflict ? 'conflict' : 'blocked' :
        !m.wired ? 'unwired' : indecisive ? 'indeterminate' : exact === null ? 'floating' :
        relation > 0n ? 'overload' : exact.n < 0n ? 'reversed' : 'reading';
      const readable = status === 'reading';
      return freeze({ status, range: m.red === null ? null : ranges[m.red], value: readable ? num(exact) : null,
        displayValue: readable ? displayedValue(exact) : null,
        port: m.red, com: m.com, wired: m.wired, connected: exact !== null, readable, placement,
        reversed: status === 'reversed', overload: status === 'overload', fullScale: readable && relation === 0n });
    }
    const devices = freeze({ A: reading(A, aI, aPlacement, sameMetalA), V: reading(V, vI, vPlacement, false) });
    function element(e) {
      const U = vBetween(e.p, e.m), I = U === null ? null : iBranch.get(e);
      const status = !closed ? 'off' : hazard ? 'blocked' : e.a === e.b ? 'shorted' : U === null ? 'floating' :
        I.n === 0n ? 'open' : 'driven';
      return freeze({ status, voltage: num(U), current: num(I), connected: status === 'driven' });
    }
    const target = element(x), limiter = element(limit);
    // A zero on the ammeter's branch is not a zero through a driven sample.
    const code = !closed ? 'switch-open' : hazard ? hazard : target.status === 'shorted' ? 'target-shorted' :
      devices.A.status === 'indeterminate' ? 'ammeter-indeterminate' : !A.wired || !V.wired ? 'unwired-meter' :
      target.status === 'floating' ? 'target-floating' : aI === null || vI === null ? 'floating-meter' :
      aI.n === 0n ? (target.status === 'driven' ? 'ammeter-wrong-branch' : 'zero-current') :
      !seriesLimiter ? 'limiter-not-series' : !seriesA ? 'ammeter-wrong-branch' :
      vPlacement !== 'target' ? 'voltmeter-wrong-nodes' : devices.A.overload || devices.V.overload ? 'meter-overload' :
      devices.A.reversed || devices.V.reversed ? 'meter-reversed' : vI.n === 0n ? 'zero-target-voltage' : 'ready';
    const result = freeze({ ok: true, volts: num(E), voltsExact: s.source.exact, sampleId, wires,
      closed, safety, hazard, energized, devices,
      source: freeze({ voltage: energized ? num(E) : null, current: energized ? num(sourceI) : null, internalResistance: 0 }),
      target, load: target, limiter: freeze({ ...limiter, resistance: limiterOhms }),
      nodes: freeze(Object.fromEntries(PORTS.map((p) => [p, freeze({ net: net(p), voltage: num(potential.get(net(p)) ?? null) })]))),
      experiment: freeze({ code, recordable: code === 'ready', message: reasons[code] }), valid: code === 'ready' });
    return { result, aI, vI };
  }

  const solve = (raw = {}) => { const s = config(raw); return s.ok ? calculate(s).result : s; };
  function makeState(s, records = freeze([])) {
    const q = calculate(s);
    const state = freeze({ volts: q.result.volts, voltsExact: q.result.voltsExact, sampleId: s.sampleId,
      limiterOhms: s.limiterOhms, wires: s.wires, closed: s.closed, solution: q.result, records });
    configs.set(state, { s, q });
    return state;
  }
  function initial(raw = {}) {
    if (!asObject(raw)) return bad('input', 'invalid-input', '请设置虚拟接线台。');
    if (own(raw, 'closed')) return bad('closed', 'initial-open', '虚拟台从断电开始。');
    const s = config(raw);
    return s.ok ? makeState(s) : s;
  }
  const invalidState = () => ({ ...bad('state', 'invalid-state', '请先打开虚拟接线台。'), state: null });
  const accept = (state, extra = {}) => freeze({ ok: true, state, ...extra });
  const reject = (state, field, code, message) => freeze({ ...bad(field, code, message), state });
  function configure(state, patch) {
    const prior = configs.get(state);
    if (!prior) return invalidState();
    if (state.closed) return reject(state, 'closed', 'switch-closed', '先断开虚拟开关，再改接线、样品、电源或已知电阻。');
    if (!asObject(patch) || own(patch, 'closed')) return reject(state, 'input', 'invalid-patch', '只调整样品、接线、电源或已知电阻；开关请单独操作。');
    const next = config({ volts: state.voltsExact, sampleId: state.sampleId, limiterOhms: state.limiterOhms, wires: state.wires, ...patch });
    return next.ok ? accept(makeState(next, next.sampleId === state.sampleId ? state.records : freeze([]))) : freeze({ ...next, state });
  }
  function power(state, closed) {
    const prior = configs.get(state);
    if (!prior) return invalidState();
    if (typeof closed !== 'boolean') return reject(state, 'closed', 'invalid-switch', '请选择合上或断开虚拟开关。');
    return accept(closed === state.closed ? state : makeState({ ...prior.s, closed }, state.records));
  }
  function record(state) {
    const prior = configs.get(state);
    if (!prior) return invalidState();
    const q = state.solution;
    if (!q.experiment.recordable) return reject(state, 'experiment', q.experiment.code, q.experiment.message);
    if (state.records.some((old) => old.voltsExact === q.voltsExact && old.limiterOhms === state.limiterOhms))
      return reject(state, 'volts', 'duplicate-excitation', '这组电源与串联电阻已记录，任选一项调整后重测。');
    if (state.records.some((old) => old.displayVoltage === q.devices.V.displayValue &&
        old.displayCurrent === q.devices.A.displayValue))
      return reject(state, 'volts', 'indistinguishable-readings', '设置不同，但两只表的示数没有可区分的变化。请换一组条件。');
    const row = freeze({ sampleId: state.sampleId, volts: q.volts, voltsExact: q.voltsExact, limiterOhms: state.limiterOhms,
      voltage: q.devices.V.value, current: q.devices.A.value,
      displayVoltage: q.devices.V.displayValue, displayCurrent: q.devices.A.displayValue,
      voltageExact: fraction(prior.q.vI), currentExact: fraction(prior.q.aI), voltagePort: q.devices.V.port, currentPort: q.devices.A.port });
    recorded.set(row, { U: prior.q.vI, I: prior.q.aI, wires: state.wires });
    return accept(makeState(prior.s, freeze([...state.records, row])), { record: row });
  }
  // Restore the actual topology, including unused leads and range jacks.
  // Observations stay immutable. No recorded number drives a fresh needle.
  function restore(state, row) {
    if (!configs.has(state)) return invalidState();
    if (!state.records.includes(row) || !recorded.has(row))
      return reject(state, 'records', 'unknown-reading', '只能复接当前样品已保存的一组。');
    return configure(state, { volts: row.voltsExact, limiterOhms: row.limiterOhms, wires: recorded.get(row).wires });
  }
  function verify(state) {
    if (!configs.has(state)) return invalidState();
    if (state.records.length < 2) return reject(state, 'records', 'need-two-readings', '同一件样品需在不同激励下各记录一组有效 U 和 I。');
    const ratios = state.records.map((row) => {
      const v = recorded.get(row); return over(v.U, v.I);
    });
    const common = ratios[0];
    if (ratios.some((value) => cmp(value, common) !== 0n))
      return reject(state, 'records', 'inconsistent-readings', '各组 U/I 不一致，不能核出同一个欧姆电阻。');
    return freeze({ ok: true, sampleId: state.sampleId, resistance: num(common), resistanceExact: fraction(common),
      ratios: freeze(ratios.map(num)), records: state.records });
  }
  function verifyEstimate(state, raw) {
    const verified = verify(state);
    if (!verified.ok) return verified;
    const text = typeof raw === 'string' ? raw.trim() : '';
    const guess = /^(?:\d+(?:\.\d*)?|\.\d+)$/u.test(text) ? voltage(text)?.value : null;
    if (!guess || guess.n <= 0n)
      return reject(state, 'guess', 'invalid-estimate', '填入用同一组表格 U ÷ I 算出的正数。');
    const first = recorded.get(verified.records[0]), exact = over(first.U, first.I);
    const approximate = cmp(guess, exact) !== 0n;
    if (approximate) {
      // A student has the displayed decimals, not the hidden fractions.
      // Accept a ratio consistent with either recorded pair's last-place
      // rounding, but only after the original two-trial validity check.
      // This bounds *table rounding*, not simulated or physical meter error.
      const half = r(1n, 2n * 10n ** BigInt(readoutDigits));
      const consistent = verified.records.some(row => {
        const U = voltage(row.displayVoltage).value;
        const I = voltage(row.displayCurrent).value;
        const minI = minus(I, half);
        if (minI.n <= 0n) return false;
        const low = over(minus(U, half), plus(I, half)), high = over(plus(U, half), minI);
        return cmp(guess, low) >= 0n && cmp(guess, high) <= 0n;
      });
      if (!consistent) return reject(state, 'guess', 'estimate-outside-display', '还没对上。请用同一组表格中的 U ÷ I，不要把两轮读数混用。');
    }
    return freeze({ ...verified, approximate });
  }
  return freeze({ defaults, limits, PORTS, ranges, samples, referenceResistance, limiterChoices, readoutDigits,
    presets, solve, initial, configure, power, record, restore, verify, verifyEstimate });
});
