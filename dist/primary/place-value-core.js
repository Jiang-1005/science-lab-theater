/* Classroom place value: count the same physical rod IDs before and after bundling. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.PlaceValueCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (x) => x !== null && typeof x === 'object' && Object.prototype.toString.call(x) === '[object Object]';
  const defaults = freeze({ bundles: 2, loose: 13 });
  const bundleSize = 10;
  const maxTotal = 99;
  const limits = freeze({ bundles: freeze([0, 9]), loose: freeze([0, 99]), total: freeze([0, 99]) });
  const sequences = new WeakMap();
  const projections = new WeakMap();
  const empty = freeze([]);

  function known(state) {
    return state !== null && typeof state === 'object' && sequences.has(state);
  }

  function build(bundles, loose, sequence) {
    const state = freeze({ bundles: freeze(bundles), loose: freeze(loose) });
    sequences.set(state, sequence);
    return state;
  }

  const total = (state) => state.bundles.length * bundleSize + state.loose.length;
  const error = (field, code, message) => ({ field, code, message });
  const fail = (state, detail) => freeze({ ok: false, state: known(state) ? state : null, ...detail });
  const invalidState = (state) => fail(state, error('state', 'invalid-state', '请先摆一个 0 到 99 的模型。'));

  function integer(raw) {
    if (typeof raw === 'number') return Number.isSafeInteger(raw) ? raw : null;
    if (typeof raw !== 'string' || raw.length > 24) return null;
    const text = raw.trim().replace(/[０-９＋－−]/g, (char) => {
      if (char === '＋') return '+';
      if (char === '－' || char === '−') return '-';
      return String.fromCharCode(char.charCodeAt(0) - 0xFEE0);
    });
    return /^[+-]?\d{1,3}$/.test(text) ? Number(text) : null;
  }

  function checkedSetup(source, fallback) {
    if (!record(source)) return { ok: false, ...error('setup', 'invalid-count', '请填写捆数和散根数。') };
    for (const key of Object.keys(source)) {
      if (key !== 'bundles' && key !== 'loose') return { ok: false, ...error(key, 'invalid-field', '没有这项小棒参数。') };
    }
    const counts = {};
    for (const key of ['bundles', 'loose']) {
      const count = integer(has(source, key) ? source[key] : fallback[key]);
      const name = key === 'bundles' ? '捆数' : '散根数';
      const [min, max] = limits[key];
      if (count === null) return { ok: false, ...error(key, 'invalid-count', name + '要填整数。') };
      if (count < min || count > max) return { ok: false, ...error(key, 'out-of-range', name + '须在 ' + min + ' 到 ' + max + ' 之间。') };
      counts[key] = count === 0 ? 0 : count;
    }
    if (counts.bundles * bundleSize + counts.loose > maxTotal) {
      return { ok: false, ...error('total', 'total-out-of-range', '把捆里的也数上，合计不能超过 99 根。') };
    }
    return { ok: true, counts };
  }

  function byStickCreation(a, b) {
    // Suffixes are unpadded integers. No loss of ID order after many rounds.
    return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
  }

  const newBundle = (id, stickIds) => freeze({ id: 'b' + id, stickIds: freeze(stickIds) });

  function layout(state, wanted) {
    const sequence = sequences.get(state);
    let { nextStick, nextBundle } = sequence;
    const retained = state.bundles.slice(0, wanted.bundles);
    const pool = [...state.loose, ...state.bundles.slice(wanted.bundles).flatMap((item) => item.stickIds)]
      .sort(byStickCreation);
    const neededNewBundles = wanted.bundles - retained.length;
    const neededSticks = bundleSize * neededNewBundles + wanted.loose;
    while (pool.length < neededSticks) {
      pool.push('r' + nextStick);
      nextStick += 1n;
    }
    for (let i = 0; i < neededNewBundles; i += 1) {
      retained.push(newBundle(nextBundle, pool.splice(0, bundleSize)));
      nextBundle += 1n;
    }
    return build(retained, pool.slice(0, wanted.loose), { nextStick, nextBundle });
  }

  function initial(setup = defaults) {
    const result = checkedSetup(setup, defaults);
    if (!result.ok) return null;
    const baseline = build(empty, empty, { nextStick: 1n, nextBundle: 1n });
    return layout(baseline, result.counts);
  }

  const success = (before, after, kind, details = {}) => freeze({
    ok: true, state: after, kind, beforeTotal: total(before), afterTotal: total(after), ...details
  });

  function configure(state, setup = {}) {
    if (!known(state)) return invalidState(state);
    const current = { bundles: state.bundles.length, loose: state.loose.length };
    const result = checkedSetup(setup, current);
    if (!result.ok) {
      const { field, code, message } = result;
      return fail(state, { field, code, message });
    }
    const { counts } = result;
    if (counts.bundles === current.bundles && counts.loose === current.loose) {
      return success(state, state, 'configure');
    }
    return success(state, layout(state, counts), 'configure');
  }

  function bundle(state, ids) {
    if (!known(state)) return invalidState(state);
    if (!Array.isArray(ids)) return fail(state, error('selection', 'invalid-selection', '请选当前散放的小棒。'));
    if (ids.length !== bundleSize) {
      return fail(state, error('selection', 'wrong-selection-count', '恰好选十根散棒，才能扎一捆。'));
    }
    const seen = new Set();
    const loose = new Set(state.loose);
    for (let i = 0; i < ids.length; i += 1) {
      if (!has(ids, i) || typeof ids[i] !== 'string') {
        return fail(state, error('selection', 'invalid-selection', '选项只能是实际的小棒，不能有空位。'));
      }
      const id = ids[i];
      if (seen.has(id)) return fail(state, error('selection', 'duplicate-stick', '同一根小棒只能算一次。'));
      if (!loose.has(id)) return fail(state, error('selection', 'not-loose', '这根棒不在当前的散棒里，请重新选。'));
      seen.add(id);
    }
    const sequence = sequences.get(state);
    // Sort by physical inventory order, not by click order.
    const made = newBundle(sequence.nextBundle, state.loose.filter((id) => seen.has(id)));
    const next = build([...state.bundles, made], state.loose.filter((id) => !seen.has(id)),
      { ...sequence, nextBundle: sequence.nextBundle + 1n });
    return success(state, next, 'bundle', { bundleId: made.id, stickIds: made.stickIds });
  }

  function unbundle(state, bundleId) {
    if (!known(state)) return invalidState(state);
    const selected = state.bundles.find((item) => item.id === bundleId);
    if (!selected) return fail(state, error('bundleId', 'invalid-bundle', '只能拆当前实际存在的一捆。'));
    const next = build(state.bundles.filter((item) => item !== selected),
      [...state.loose, ...selected.stickIds].sort(byStickCreation), sequences.get(state));
    return success(state, next, 'unbundle', { bundleId: selected.id, stickIds: selected.stickIds });
  }

  function model(state) {
    if (!known(state)) return invalidState(state);
    if (projections.has(state)) return projections.get(state);
    const bundleCount = state.bundles.length;
    const looseCount = state.loose.length;
    const standard = looseCount < bundleSize;
    const view = freeze({
      ok: true, bundles: state.bundles, loose: state.loose, bundleCount, looseCount, total: total(state),
      standard, digits: standard ? freeze({ tens: bundleCount, ones: looseCount }) : null,
      canBundle: looseCount >= bundleSize
    });
    projections.set(state, view);
    return view;
  }

  return freeze({ defaults, limits, bundleSize, initial, configure, bundle, unbundle, model });
});
