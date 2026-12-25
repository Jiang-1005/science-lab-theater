(function expose(factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.CirculationCore = api;
})(function circulationModel() {
  'use strict';

  const source = Object.freeze({
    anatomy: 'https://www.nhlbi.nih.gov/health/heart/anatomy',
    bloodFlow: 'https://www.nhlbi.nih.gov/health/heart/blood-flow',
    anatomyText: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy',
    curriculum: 'https://www.moe.gov.cn/srcsite/A26/s8001/202204/W020220420582359998122.pdf#page=31',
    catalogue: 'https://www.cncn.gov.cn/module/download/downfile.jsp?classid=0&filename=17df8b9fa10340c1be342c1cf3b6e63e.pdf#page=46'
  });
  const axes = Object.freeze({
    x: 'positive-anatomical-left', y: 'positive-superior', z: 'positive-anterior',
    anteriorCamera: Object.freeze([0, 0, 1]), up: Object.freeze([0, 1, 0]),
    leftOnAnteriorScreen: 'anatomical-right', rightOnAnteriorScreen: 'anatomical-left'
  });
  const oxygenLabels = Object.freeze({ lower: '含氧相对较少', higher: '含氧相对较多', exchange: '物质交换段' });
  const vesselLabels = Object.freeze({ away: '离心', toward: '回心' });
  const showLimits = Object.freeze({
    physicalHeartRate: false, bloodFlowRate: false, quantitativeOxygen: false,
    simultaneousHeartbeatPhases: false, simplifiedAdultPath: true
  });
  const node = (id, label, type, side, oxygen, direction = null, exchange = null) =>
    Object.freeze({ id, label, type, side, oxygen, direction, exchange: exchange && Object.freeze(exchange) });
  const nodes = Object.freeze([
    node('venaCavae', '上、下腔静脉（合并示意）', 'vein', null, 'lower', 'toward'),
    node('rightAtrium', '右心房', 'atrium', 'right', 'lower'),
    node('rightVentricle', '右心室', 'ventricle', 'right', 'lower'),
    node('pulmonaryArteries', '肺动脉（干及分支）', 'artery', null, 'lower', 'away'),
    node('lungCapillaries', '肺部毛细血管', 'capillaries', null, 'exchange', null,
      { from: 'lower', to: 'higher', oxygenTransfer: 'toward-blood', label: '来自肺泡的氧进入血液' }),
    node('pulmonaryVeins', '肺静脉（合并示意）', 'vein', null, 'higher', 'toward'),
    node('leftAtrium', '左心房', 'atrium', 'left', 'higher'),
    node('leftVentricle', '左心室', 'ventricle', 'left', 'higher'),
    node('aorta', '主动脉', 'artery', null, 'higher', 'away'),
    node('bodyCapillaries', '全身组织毛细血管', 'capillaries', null, 'exchange', null,
      { from: 'higher', to: 'lower', oxygenTransfer: 'toward-tissue', label: '血液中的一部分氧到达组织' })
  ]);
  const route = Object.freeze(nodes.map(n => n.id));
  const byId = new Map(nodes.map(n => [n.id, n]));
  const stepIndex = new Map(route.map((id, i) => [id, i]));
  const edgeKinds = [
    ['systemic', 'lower', null], ['heart', 'lower', 'tricuspid'],
    ['pulmonary', 'lower', 'pulmonary'], ['pulmonary', 'lower', null],
    ['pulmonary', 'higher', null], ['pulmonary', 'higher', null],
    ['heart', 'higher', 'mitral'], ['systemic', 'higher', 'aortic'],
    ['systemic', 'higher', null], ['systemic', 'lower', null]
  ];
  const edgeAt = i => edges[i];
  const edges = Object.freeze(route.map((from, i) => {
    const to = route[(i + 1) % route.length];
    const [circuit, oxygen, valve] = edgeKinds[i];
    return Object.freeze({ id: from + ':' + to, from, to, circuit, oxygen, valve, oneWay: true });
  }));
  const valveNames = Object.freeze({
    tricuspid: '三尖瓣', pulmonary: '肺动脉瓣', mitral: '二尖瓣', aortic: '主动脉瓣'
  });
  const valves = Object.freeze(edges.filter(e => e.valve !== null).map(e => Object.freeze({
    id: e.valve, label: valveNames[e.valve], from: e.from, to: e.to, oneWay: true,
    family: e.circuit === 'heart' ? 'atrioventricular' : 'semilunar', edgeId: e.id
  })));
  const loops = Object.freeze({
    pulmonary: Object.freeze({ from: 'rightVentricle', to: 'leftAtrium', label: '肺循环' }),
    systemic: Object.freeze({ from: 'leftVentricle', to: 'rightAtrium', label: '体循环' }),
    heart: Object.freeze({ from: null, to: null, label: '心房到心室' })
  });
  const defaults = Object.freeze({ step: 0, speed: 1, zoom: 1, view: 'both', showValves: true });
  const limits = Object.freeze({
    step: Object.freeze([0, 9]), speed: Object.freeze([.25, 2]), zoom: Object.freeze([.75, 3]),
    view: Object.freeze(['both', 'pulmonary', 'systemic'])
  });
  const views = Object.freeze(Object.fromEntries(limits.view.map(view => {
    const visibleEdges = view === 'both' ? edges : edges.filter(e => e.circuit === view);
    const visible = new Set(visibleEdges.flatMap(e => [e.from, e.to]));
    return [view, Object.freeze({
      nodeIds: Object.freeze(route.filter(id => visible.has(id))),
      edgeIds: Object.freeze(visibleEdges.map(e => e.id)),
      valveIds: Object.freeze(visibleEdges.filter(e => e.valve).map(e => e.valve))
    })];
  })));
  const err = (field, code, message) => ({ ok: false, field, code, message });
  const plain = x => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
    const prototype = Object.getPrototypeOf(x);
    // Accept plain cross-frame objects (no dependency on this window's Object.prototype).
    return prototype === null || Object.getPrototypeOf(prototype) === null;
  };
  function decimal(x) {
    if (typeof x !== 'string' && typeof x !== 'number') return null;
    if (typeof x === 'number' && !Number.isFinite(x)) return null;
    const s = String(x).trim();
    if (!s || s.length > 92) return null;
    const m = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/.exec(s);
    if (!m) return null;
    const fraction = m[2] === undefined ? m[4] : (m[3] || '');
    const coefficient = BigInt((m[2] || '0') + fraction) * (m[1] === '-' ? -1n : 1n);
    let n = coefficient, scale = fraction.length - Number(m[5] || 0);
    if (scale < 0) {
      n *= 10n ** BigInt(-scale);
      scale = 0;
    }
    if (n === 0n) scale = 0;
    while (scale && (n % 10n === 0n)) {
      n /= 10n;
      scale--;
    }
    const denominator = 10n ** BigInt(scale);
    const digits = (n < 0 ? -n : n).toString().padStart(scale + 1, '0');
    const exact = (n < 0 ? '-' : '') + (scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits);
    return { n, denominator, exact, number: Number(exact) };
  }
  const bound = (value, minNum, maxNum, factor) =>
    value.n * factor >= minNum * value.denominator && value.n * factor <= maxNum * value.denominator;
  function solve(input = {}) {
    if (!plain(input)) return err(null, 'input', '请提交一组课堂展示选项。');
    const unexpected = Object.keys(input).find(k => !Object.hasOwn(defaults, k));
    if (unexpected) return err(unexpected, 'unknown_option', '该项不是本教具的可调展示参数。');
    const p = { ...defaults, ...input };
    const step = decimal(p.step), speed = decimal(p.speed), zoom = decimal(p.zoom);
    if (!step || step.denominator !== 1n || !bound(step, 0n, 9n, 1n)) {
      return err('step', 'step_range', '请指定 0 至 9 的整数步骤。');
    }
    if (!speed || !bound(speed, 1n, 8n, 4n)) {
      return err('speed', 'speed_range', '追踪播放倍率应为 0.25 至 2。');
    }
    if (!zoom || !bound(zoom, 3n, 12n, 4n)) {
      return err('zoom', 'zoom_range', '观察倍率应为 0.75 至 3。');
    }
    if (!limits.view.includes(p.view)) return err('view', 'view', '请选择全图、肺循环或体循环。');
    if (typeof p.showValves !== 'boolean') return err('showValves', 'show_valves', '瓣膜标签只能打开或关闭。');
    const edge = edgeAt(step.number);
    const visible = views[p.view];
    return Object.freeze({
      ok: true, version: 1,
      params: Object.freeze({ step: step.number, speed: speed.number, zoom: zoom.number, view: p.view, showValves: p.showValves }),
      paramsExact: Object.freeze({ step: step.exact, speed: speed.exact, zoom: zoom.exact, view: p.view, showValves: p.showValves }),
      current: byId.get(edge.from), next: byId.get(edge.to), edge, loop: edge.circuit,
      visibleNodeIds: visible.nodeIds, visibleEdgeIds: visible.edgeIds,
      visibleValveIds: p.showValves ? visible.valveIds : Object.freeze([]),
      activeInView: visible.edgeIds.includes(edge.id),
      stepDurationMs: 1000 / speed.number, interpretation: showLimits
    });
  }
  function commit(state, patch) {
    if (!state || state.ok !== true || !state.paramsExact) return { ...err(null, 'state', '没有可保留的观察快照。'), state };
    if (!plain(patch)) return { ...err(null, 'input', '请提交需要改变的课堂展示选项。'), state };
    const next = solve({ ...state.paramsExact, ...patch });
    return next.ok ? { ok: true, state: next } : { ...next, state };
  }
  function advance(state, direction = 1) {
    if (!state || state.ok !== true || !state.paramsExact || !edges.includes(state.edge)) return err(null, 'state', '没有有效观察快照。');
    if (direction !== 1 && direction !== -1) return err('direction', 'direction', '只能移至下一步或回看上一步。');
    const step = (state.params.step + direction + route.length) % route.length;
    // -1 is a viewer looking back. Each returned edge still points physiologically forward.
    return solve({ ...state.paramsExact, step });
  }
  function edgeBetween(from, to) {
    const index = stepIndex.get(from);
    if (index === undefined) return null;
    const e = edgeAt(index);
    return e.to === to ? e : null;
  }
  function checkStep(from, to) {
    if (!byId.has(from) || !byId.has(to)) return { ...err(null, 'unknown_node', '有一处不在这张循环图上。'), from, to };
    const edge = edgeBetween(from, to);
    if (edge) return { ok: true, edge };
    const reversed = edgeBetween(to, from);
    const expected = edgeAt(stepIndex.get(from)).to;
    if (reversed && reversed.valve) {
      return { ...err(null, 'reverse_valve', valveNames[reversed.valve] + '这一向不通。'), from, to, expected, valve: reversed.valve };
    }
    if (reversed) return { ...err(null, 'reverse_flow', '这段的血流箭头要反过来看。'), from, to, expected };
    if (from === to) return { ...err(null, 'same_node', '原地不是一段血流路线。'), from, to, expected };
    return { ...err(null, 'not_adjacent', '这两处不能直接相连。'), from, to, expected };
  }
  function trace(start = route[0]) {
    if (!byId.has(start)) return err('start', 'unknown_node', '请选择图中的追踪起点。');
    const i = stepIndex.get(start);
    const ordered = Array.from({ length: route.length }, (_, j) => edgeAt((i + j) % route.length));
    const ids = ordered.map(e => e.from).concat(start);
    return Object.freeze({
      ok: true, start, closed: true, path: Object.freeze(ids),
      nodes: Object.freeze(ids.map(id => byId.get(id))), edges: Object.freeze(ordered)
    });
  }
  function checkRoute(path, options = {}) {
    if (!plain(options) || Object.keys(options).some(k => k !== 'closed')) {
      return err('options', 'route_options', '请指定是否要求路线走完一整圈。');
    }
    const { closed = true } = options;
    if (!Array.isArray(path) || path.length < 2 || path.length > route.length + 1 || typeof closed !== 'boolean') {
      return err('path', 'path_length', '请给出至少两处、至多一圈的观察路线。');
    }
    const matched = [];
    for (let index = 1; index < path.length; index++) {
      const step = checkStep(path[index - 1], path[index]);
      if (!step.ok) return { ...step, index, verifiedEdges: matched.length };
      matched.push(step.edge);
    }
    const complete = path.length === route.length + 1 && path[0] === path[path.length - 1];
    if (closed && !complete) {
      return { ...err('path', 'incomplete_cycle', '这段方向正确，但还没有回到起点。'), verifiedEdges: matched.length };
    }
    return { ok: true, complete, edges: Object.freeze(matched) };
  }

  return Object.freeze({
    source, axes, oxygenLabels, vesselLabels, showLimits, nodes, edges, valves, route, loops, defaults, limits,
    solve, commit, advance, edgeBetween, checkStep, trace, checkRoute
  });
});
