/* 自己接上电表 · 仅用于虚拟直流实验。电压 V，电流 A，电阻 Ω。
 * 电池电动势 volts 与内阻串联（默认 0.20 Ω）；导线理想，表内阻为教学设定。
 * load 以 RP → RM 为正，仪表以红柱 → COM 为正；不按屏幕左右猜极性。
 * hazard 可在开关断开时预检。只有 valid 表示本题接法和读数全对。
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else { const api = factory(); root.MeterCore = api; root.MeterCustom = api.custom; }
})(typeof globalThis === 'object' ? globalThis : this, function meterFactory() {
  'use strict';
  const PORTS = Object.freeze(['BP', 'BM', 'RP', 'RM', 'AC', 'A06', 'A3', 'VC', 'V3', 'V15']);
  const INTERNAL = .20;
  const RED = Object.freeze({
    A06: Object.freeze({ range: .6, resistance: .20 }),
    A3: Object.freeze({ range: 3, resistance: .05 }),
    V3: Object.freeze({ range: 3, resistance: 100000 }),
    V15: Object.freeze({ range: 15, resistance: 100000 })
  });
  function input(x, fallback, min, max) {
    const n = typeof x === 'string' && x.trim() ? Number(x) : x;
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function wiring(wires) {
    const parent = new Map(PORTS.map(p => [p, p])), used = new Set();
    function net(p) {
      while (parent.get(p) !== p) {
        parent.set(p, parent.get(parent.get(p)));
        p = parent.get(p);
      }
      return p;
    }
    for (const pair of Array.isArray(wires) ? wires : []) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [x, y] = pair;
      if (!parent.has(x) || !parent.has(y) || x === y) continue;
      used.add(x); used.add(y);
      parent.set(net(x), net(y));
    }
    return { net, used };
  }

  // All simple source-to-return paths in a network with at most 3 passive
  // branches. A pendant loop has no external drive, even if both plugs are in.
  function pathsBetween(plus, minus, edges) {
    const paths = [], anchored = new Set([plus, minus]);
    function visit(node, seen, chain) {
      if (node === minus) { paths.push(chain); return; }
      for (const e of edges) {
        const next = node === e.a ? e.b : node === e.b ? e.a : null;
        if (next !== null && !seen.has(next))
          visit(next, new Set([...seen, next]), [...chain, e]);
      }
    }
    if (plus !== minus) visit(plus, new Set([plus]), []);
    // Separately identify islands, including a same-net pair of probes.
    for (const node of anchored) {
      for (const e of edges) {
        if (node === e.a) anchored.add(e.b);
        if (node === e.b) anchored.add(e.a);
      }
    }
    for (const e of edges) e.live = paths.some(path => path.includes(e));
    return { paths, anchored };
  }

  // Stamp only driven branches. Floaters and pendant loops cannot draw DC
  // current here: there is no second source. No fictitious grounding resistor.
  function nodal(plus, minus, edges, emf, internal) {
    const live = edges.filter(e => e.live);
    const nodes = new Set([plus]);
    for (const e of live) { nodes.add(e.a); nodes.add(e.b); }
    nodes.delete(minus); // BM is the reference.
    const index = new Map([...nodes].map((p, j) => [p, j]));
    const n = index.size;
    const matrix = Array.from({ length: n }, () => new Float64Array(n + 1));
    // BP is separated from the ideal, fixed-potential source by internal.
    matrix[0][0] = 1 / internal;
    matrix[0][n] = emf / internal;
    for (const e of live) {
      const i = index.get(e.a), j = index.get(e.b), g = 1 / e.r;
      if (i !== undefined) matrix[i][i] += g;
      if (j !== undefined) matrix[j][j] += g;
      if (i !== undefined && j !== undefined) {
        matrix[i][j] -= g;
        matrix[j][i] -= g;
      }
    }
    // Grounded positive conductances ⇒ positive definite. Partial pivoting
    // also keeps the 0.05 Ω / 100 kΩ scale separation tame.
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++)
        if (Math.abs(matrix[i][k]) > Math.abs(matrix[p][k])) p = i;
      [matrix[p], matrix[k]] = [matrix[k], matrix[p]];
      for (let i = k + 1; i < n; i++) {
        const factor = matrix[i][k] / matrix[k][k];
        for (let j = k + 1; j <= n; j++) matrix[i][j] -= factor * matrix[k][j];
      }
    }
    const v = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let total = matrix[i][n];
      for (let j = i + 1; j < n; j++) total -= matrix[i][j] * v[j];
      v[i] = total / matrix[i][i];
    }
    const potential = p => p === minus ? 0 : v[index.get(p)];
    const drop = e => e.live ? potential(e.a) - potential(e.b) : 0;
    return { drop, voltage: live.length ? v[0] : emf, current: live.length ? (emf - v[0]) / internal : 0 };
  }

  function solve(options) {
    const o = options || {};
    const volts = input(o.volts, 3, 1.5, 6);
    const resistance = input(o.resistance, 10, 5, 50);
    const internal = input(o.internal, INTERNAL, .05, 2);
    return evaluate(o.wires, o.closed === true, volts, resistance, internal);
  }

  function evaluate(wires, closed, volts, resistance, internal, exact, dial) {
    const { net, used } = wiring(wires);
    const plus = net('BP'), minus = net('BM');
    const load = { a: net('RP'), b: net('RM'), r: resistance };
    function instrument(com, reds) {
      const chosen = reds.filter(port => used.has(port));
      const red = chosen.length === 1 ? chosen[0] : null;
      const spec = red ? RED[red] : null;
      return {
        conflict: chosen.length > 1, range: spec ? spec.range : null,
        r: spec ? spec.resistance : null, wired: !!red && used.has(com),
        a: red ? net(red) : null, b: net(com)
      };
    }
    const A = instrument('AC', ['A06', 'A3']), V = instrument('VC', ['V3', 'V15']);
    const across = (e, a, b) => a !== b &&
      ((e.a === a && e.b === b) || (e.b === a && e.a === b));
    const hazard = plus === minus ? 'short'
      : A.conflict || V.conflict ? 'conflict'
      : A.wired && across(A, plus, minus) ? 'ammeter-across' : null;
    const safety = closed ? hazard || 'ok' : 'off';
    const branches = [load, ...[A, V].filter(e => e.wired)];
    const { paths, anchored } = pathsBetween(plus, minus, branches);
    const throughLoad = paths.filter(path => path.includes(load));
    // Block before solving, not after producing a hazardous simulated value.
    const dc = safety === 'ok' ? nodal(plus, minus, branches, volts, internal) : null;

    // The exact potential matrix is built at most once per powered action,
    // only when a driven meter needs a decision. Rendering consumes it as data.
    let exactNetwork;
    function meter(e, kind) {
      // wired: both plugs present. floating: their entire network has no
      // source reference. A complete, source-referenced passive branch
      // off all driven paths is equipotential: it can yield a genuine
      // zero even when the two probes are not on the same wire net.
      const floating = e.wired && !anchored.has(e.a);
      const bypassed = e.wired && !floating && e.a === e.b;
      const connected = e.wired && !floating;
      const placement = !e.wired ? 'unwired'
        : across(e, load.a, load.b) ? 'parallel'
        : throughLoad.length && throughLoad.every(path => path.includes(e)) ? 'series' : 'other';
      let value = dc && connected ? dc.drop(e) / (e === A ? e.r : 1) : null;
      // Do not turn rounding noise at the exact full-scale mark into overload.
      let overload = value !== null && Math.abs(value) > e.range + 1e-10;
      let fullScale = false;
      let ticks=null;
      if (exact && value !== null) {
        if(e.live) {
          exactNetwork ??= exactPotentials(plus,minus,branches,load,exact);
          const {drop,denominator}=exactNetwork, signed=drop(e.a,e.b), r=e===A?quantity(e.r):null;
          const read={n:(signed<0n?-signed:signed)*(r?r.d:1n),d:denominator*(r?r.n:1n)};
          const range=quantity(e.range), relation=compare(read,range);
          overload=relation>0n;
          fullScale=relation===0n;
          // A true just-below-range reading may round to the full-scale mark.
          if(fullScale||(!overload&&Math.abs(value)>e.range))value=value<0?-e.range:e.range;
          if(!overload&&signed>=0n)ticks=dialTicks(read,range);
        }else if(connected)ticks=dialTicks({n:0n,d:1n},quantity(e.range));
      }
      const reversed = value !== null && value < 0;
      const status = !closed ? 'off' : e.conflict ? 'conflict' : hazard ? 'blocked'
        : !connected ? 'unwired' : overload ? 'overload' : reversed ? 'reversed' : 'reading';
      if(dial&&status==='reading')dial[kind]=ticks;
      return { status, range: e.range, value, resistance: e.r, wired: e.wired,
        connected, floating, bypassed, placement, reversed, overload, ...(exact ? { fullScale } : {}) };
    }
    const devices = { A: meter(A,'A'), V: meter(V,'V') };
    const valid = !!dc && load.live && devices.A.placement === 'series' &&
      devices.V.placement === 'parallel' && devices.A.status === 'reading' &&
      devices.V.status === 'reading' && devices.A.value > 0 && devices.V.value > 0;
    const voltage = dc && anchored.has(load.a) ? dc.drop(load) : null;
    return {
      safety, hazard, devices, valid, volts, resistance, closed,
      load: { voltage, current: voltage === null ? null : voltage / resistance, connected: load.live },
      source: { voltage: dc ? dc.voltage : null, current: dc ? dc.current : null,
        internalResistance: internal }
    };
  }

  const defaults = Object.freeze({ volts: 3, resistance: 10, internal: INTERNAL });
  const limits = Object.freeze({ volts: Object.freeze([1.5, 6]),
    resistance: Object.freeze([5, 50]), internal: Object.freeze([.05, 2]) });
  const labels = Object.freeze({ volts: '电池电动势', resistance: '负载电阻', internal: '电池内阻' });
  const configKeys = Object.keys(defaults);
  const exactByParams = new WeakMap(), states = new WeakSet();
  const own = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const decimal = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

  function quantity(raw) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return null;
    const text = String(raw).trim(), m = text.length <= 96 ? decimal.exec(text) : null;
    const value = Number(text);
    if (!m || !Number.isFinite(value)) return null;
    const fraction = m[3] ?? m[4] ?? '', power = Number(m[5] ?? 0);
    if (Math.abs(power) > 300) return null;
    const n = BigInt((m[2] ?? '0') + fraction) * (m[1] === '-' ? -1n : 1n);
    const ex = power - fraction.length;
    return ex >= 0 ? { n: n * 10n ** BigInt(ex), d: 1n, value, text } :
      { n, d: 10n ** BigInt(-ex), value, text };
  }

  const compare = (a, b) => a.n * b.d - b.n * a.d;
  const bounds = Object.fromEntries(configKeys.map(key => [key, limits[key].map(quantity)]));
  const failure = (code, field, message) => ({ ok: false, code, field, message });

  function validate(raw = {}) {
    if (!record(raw)) return failure('invalid-parameters', 'params', '请填写自由接线参数。');
    if (exactByParams.has(raw)) return { ok: true, params: raw };
    for (const key of Object.keys(raw)) if (!own(defaults, key))
      return failure('unknown-parameter', key, '允许调整电动势、负载电阻和电池内阻。');
    const params = {}, exact = {};
    for (const key of configKeys) {
      const q = quantity(own(raw, key) ? raw[key] : defaults[key]);
      if (!q) return failure('invalid-number', key, `请输入${labels[key]}的有效数字。`);
      if (compare(q, bounds[key][0]) < 0n || compare(q, bounds[key][1]) > 0n) {
        return failure('out-of-range', key, `${labels[key]}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
      }
      params[key] = q.value; exact[key] = q;
    }
    exactByParams.set(params, exact);
    return { ok: true, params: Object.freeze(params) };
  }

  // Same driven network with integer-scaled conductances: the exact
  // rational comparisons do not replace/round the Float64 numeric readings.
  function exactPotentials(plus, minus, branches, load, exact) {
    const live = branches.filter(e => e.live);
    const nodes = new Set([plus]);
    for (const e of live) { nodes.add(e.a); nodes.add(e.b); }
    nodes.delete(minus);
    const index = new Map([...nodes].map((p, j) => [p, j]));
    const n = index.size;
    const ohms = e => e === load ? exact.resistance : quantity(e.r);
    const scale = live.reduce((product, e) => product * ohms(e).n, exact.volts.d * exact.internal.n);
    const matrix = Array.from({ length: n }, () => Array(n).fill(0n));
    matrix[0][0] = scale * exact.internal.d / exact.internal.n;
    for (const e of live) {
      const i = index.get(e.a), j = index.get(e.b), r = ohms(e), conductance = scale * r.d / r.n;
      if (i !== undefined) matrix[i][i] += conductance;
      if (j !== undefined) matrix[j][j] += conductance;
      if (i !== undefined && j !== undefined) {
        matrix[i][j] -= conductance;
        matrix[j][i] -= conductance;
      }
    }
    // At most 3 unknown nodes; Cramer's rule here never approximates the
    // comparison. Only the first RHS entry is nonzero.
    function det(rows) {
      if (rows.length === 0) return 1n;
      return rows[0].reduce((acc, v, j) => acc + (j % 2 ? -v : v) *
        det(rows.slice(1).map(row => row.filter((_, k) => k !== j))), 0n);
    }
    const denominator = det(matrix);
    const rhs = scale * exact.internal.d * exact.volts.n / (exact.internal.n * exact.volts.d);
    const cache=new Map([[minus,0n]]);
    function potentialNumerator(port) {
      if (cache.has(port)) return cache.get(port);
      const col = index.get(port);
      const numerator=(col % 2 ? -rhs : rhs) * det(matrix.slice(1).map(row => row.filter((_, j) => j !== col)));
      cache.set(port,numerator);
      return numerator;
    }
    return {denominator,drop:(from,to)=>potentialNumerator(from)-potentialNumerator(to)};
  }

  function dialTicks(read,range) {
    // Both scale faces divide their full range into 30 intervals. Compute
    // the exact relative remainder before any conversion to display Numbers.
    const num=read.n*range.d*30n, den=read.d*range.n, lo=num/den, rem=num%den;
    const lowerTick=Number(lo), between=rem!==0n, twice=2n*rem;
    return Object.freeze({nearestTick:Number(lo+(twice>=den?1n:0n)),
      exactTick:between?null:lowerTick,lowerTick,upperTick:between?lowerTick+1:lowerTick,
      half:!between?null:twice<den?'below':twice>den?'above':'exact'});
  }

  function checkedWires(wires) {
    if (!Array.isArray(wires) || wires.length > 12)
      return failure('invalid-wires', 'wires', '最多使用 12 根导线。');
    const seen = new Set(), fresh = [];
    for (const pair of wires) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] ||
          !PORTS.includes(pair[0]) || !PORTS.includes(pair[1])) {
        return failure('invalid-wire', 'wires', '每根导线必须连接两个不同的有效接线柱。');
      }
      const key = [...pair].sort().join(':');
      if (seen.has(key)) return failure('duplicate-wire', 'wires', '这两个接线柱之间已经有导线。');
      seen.add(key); fresh.push(Object.freeze([...pair]));
    }
    return { ok: true, wires: Object.freeze(fresh) };
  }

  function snapshot(params, wires, closed) {
    const dial={A:null,V:null};
    const base = evaluate(wires, closed, params.volts, params.resistance, params.internal, exactByParams.get(params),dial);
    const overload = base.safety === 'ok' && Object.values(base.devices).some(d => d.overload);
    const safety = overload ? 'overload' : base.safety;
    const energized = safety === 'ok', trip = closed && !energized ? safety : null;
    const devices = {};
    for (const [kind, old] of Object.entries(base.devices)) {
      const status = overload && !old.overload ? 'blocked' : old.status;
      devices[kind] = Object.freeze({ ...old, status, value: energized ? old.value : null,
        readable: energized && status === 'reading', fullScale: energized && old.fullScale,
        correctPlacement: old.placement === (kind === 'A' ? 'series' : 'parallel') });
    }
    const loadActive = energized && base.load.connected;
    const load = Object.freeze({ ...base.load, voltage: loadActive ? base.load.voltage : null,
      current: loadActive ? base.load.current : null });
    const source = Object.freeze({ ...base.source, voltage: energized ? base.source.voltage : null,
      current: energized ? base.source.current : null });
    const precision=Object.freeze({dial:Object.freeze({A:devices.A.readable?dial.A:null,V:devices.V.readable?dial.V:null})});
    const solution = Object.freeze({ ...base, safety, load, source, devices: Object.freeze(devices),
      valid: energized && base.valid, precision });
    const state = Object.freeze({ params, wires, closed, energized, trip, solution });
    states.add(state);
    return state;
  }

  const invalidState = () => ({ ...failure('invalid-state', 'state', '请先打开虚拟接线台。'), state: null });
  const locked = state => ({ ...failure('switch-closed', 'closed', '先断开开关，再改参数或接线。'), state });
  function checked(check) {
    if (!check.ok) throw Object.assign(new RangeError(check.message), { code: check.code, field: check.field });
    return check;
  }

  function initial(o = {}) {
    if (!record(o)) checked(failure('invalid-parameters', 'params', '请填写自由接线参数。'));
    for (const key of Object.keys(o)) if (!['params', 'wires'].includes(key))
      checked(failure('unknown-option', key, '接线台只能从断开开关开始。'));
    const params = checked(validate(o.params)).params;
    const wires = checked(checkedWires(own(o, 'wires') ? o.wires : [])).wires;
    return snapshot(params, wires, false);
  }

  function configure(state, patch) {
    if (!states.has(state)) return invalidState();
    if (state.closed) return locked(state);
    if (!record(patch)) return { ...failure('invalid-parameters', 'params', '请填写自由接线参数。'), state };
    // Preserve earlier raw decimals when editing only one of the three fields.
    const taken = exactByParams.get(state.params);
    const prior = Object.fromEntries(configKeys.map(k => [k, taken[k].text]));
    const patchSource = exactByParams.get(patch);
    const changes = patchSource ? Object.fromEntries(configKeys.map(k => [k, patchSource[k].text])) : patch;
    const check = validate({ ...prior, ...changes });
    return check.ok ? { ok: true, state: snapshot(check.params, state.wires, false) } : { ...check, state };
  }

  function setWires(state, newWires) {
    if (!states.has(state)) return invalidState();
    if (state.closed) return locked(state);
    const check = checkedWires(newWires);
    return check.ok ? { ok: true, state: snapshot(state.params, check.wires, false) } : { ...check, state };
  }

  function setPower(state, closed) {
    if (!states.has(state)) return invalidState();
    if (typeof closed !== 'boolean') return { ...failure('invalid-switch', 'closed', '请选择合上或断开虚拟开关。'), state };
    return { ok: true, state: closed === state.closed ? state : snapshot(state.params, state.wires, closed) };
  }

  function recordedConditions(state) {
    if(!states.has(state))return null;
    // These inputs are positive and use exact base-10 denominators. Collapse
    // alternative spellings of one quantity without rounding small changes.
    const exact=exactByParams.get(state.params);
    const written=Object.fromEntries(configKeys.map(k=>{
      const {n,d}=exact[k],places=d.toString().length-1;
      if(!places)return [k,n.toString()];
      const digits=n.toString().padStart(places+1,'0'),rest=digits.slice(-places).replace(/0+$/u,'');
      return [k,digits.slice(0,-places)+(rest?'.'+rest:'')];
    }));
    return Object.freeze(written);
  }
  const custom = Object.freeze({ defaults, limits, PORTS, RED, validate, initial, configure, setWires, setPower, recordedConditions });
  return Object.freeze({ solve, PORTS, INTERNAL, RED, custom });
});
