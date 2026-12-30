/* Abstract classroom sorting model only. A and B denote origin, never genes or sequences. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MeiosisCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const validStates = new WeakSet();
  const projections = new WeakMap();
  const phases = freeze(['before-copy', 'division-i', 'division-ii', 'complete']);
  const emptyMap = freeze({});
  const emptyList = freeze([]);
  const firstTargets = freeze([
    freeze({ id: 'left', parent: 'center', label: '左槽' }),
    freeze({ id: 'right', parent: 'center', label: '右槽' })
  ]);
  const secondTargets = freeze([
    freeze({ id: 'left-1', parent: 'left', label: '左槽的子格 1' }),
    freeze({ id: 'left-2', parent: 'left', label: '左槽的子格 2' }),
    freeze({ id: 'right-1', parent: 'right', label: '右槽的子格 1' }),
    freeze({ id: 'right-2', parent: 'right', label: '右槽的子格 2' })
  ]);

  function makeCatalog(n) {
    const chromosomes = [];
    const chromatids = [];
    for (let pair = 1; pair <= n; pair += 1) {
      for (const origin of ['A', 'B']) {
        const id = 'p' + pair + '-' + origin;
        const other = 'p' + pair + '-' + (origin === 'A' ? 'B' : 'A');
        chromosomes.push(freeze({ id, pair, origin, sister: null, parentId: id, partnerId: other }));
        for (const sister of [1, 2]) {
          chromatids.push(freeze({
            id: id + '-' + sister, pair, origin, sister, parentId: id,
            partnerId: id + '-' + (sister === 1 ? 2 : 1)
          }));
        }
      }
    }
    return freeze({
      chromosomes: freeze(chromosomes), chromatids: freeze(chromatids),
      chromById: freeze(Object.fromEntries(chromosomes.map((c) => [c.id, c]))),
      unitById: freeze(Object.fromEntries(chromatids.map((c) => [c.id, c])))
    });
  }

  const catalogs = freeze({ 2: makeCatalog(2), 3: makeCatalog(3) });

  function build(n, phase, roundOne = emptyMap, roundTwo = emptyMap) {
    const state = freeze({ n, phase, roundOne, roundTwo });
    validStates.add(state);
    return state;
  }

  function initial(n = 2) {
    if (n === '2') n = 2;
    if (n === '3') n = 3;
    return n === 2 || n === 3 ? build(n, 'before-copy') : null;
  }

  function isState(state) {
    return state !== null && typeof state === 'object' && validStates.has(state);
  }

  const ok = (state) => freeze({ ok: true, state });
  const fail = (state, code, message, extra = {}) => freeze({
    ok: false, state: isState(state) ? state : null, code, message, ...extra
  });
  const badState = (state) => fail(state, 'invalid-state', '请先开始 n=2 或 n=3 的新一轮模型。');

  function copy(state) {
    if (!isState(state)) return badState(state);
    if (state.phase !== 'before-copy') {
      return fail(state, 'wrong-phase', '只在分配之前复制一次；两轮之间不再复制。');
    }
    return ok(build(state.n, 'division-i'));
  }

  function rules(state) {
    const catalog = catalogs[state.n];
    if (state.phase === 'division-i') {
      return { catalog, units: catalog.chromosomes, byId: catalog.chromById, targets: firstTargets, placements: state.roundOne };
    }
    if (state.phase === 'division-ii') {
      return { catalog, units: catalog.chromatids, byId: catalog.unitById, targets: secondTargets, placements: state.roundTwo };
    }
    return null;
  }

  function assign(state, id, target) {
    if (!isState(state)) return badState(state);
    const r = rules(state);
    const details = { id, target };
    if (!r) return fail(state, 'wrong-phase', '当前没有可放置的分裂轮次。', details);
    if (typeof id !== 'string' || !has(r.byId, id)) {
      if (state.phase === 'division-i' && typeof id === 'string' && has(r.catalog.unitById, id)) {
        return fail(state, 'separate-sisters-first', '第一轮分开同源染色体；这一对姐妹还要作为一个连接单位一起移动。', details);
      }
      return fail(state, 'invalid-unit', '这不是当前轮可移动的单位。', details);
    }
    const unit = r.byId[id];
    if (target === null && !has(r.placements, id)) return ok(state);
    const slot = r.targets.find((item) => item.id === target);
    if (target !== null && !slot) return fail(state, 'invalid-target', '请选择当前轮的有效目标格。', details);
    if (target !== null) {
      if (state.phase === 'division-ii' && slot.parent !== state.roundOne[unit.parentId]) {
        return fail(state, 'wrong-parent', '姐妹只在来源槽的两个子格中分开，不能移到另一个母槽。', details);
      }
      if (r.placements[unit.partnerId] === target) {
        return state.phase === 'division-i'
          ? fail(state, 'homolog-conflict', '同一对的两条同源染色体不能去同一槽。先撤回一条，或选另一侧。', details)
          : fail(state, 'sister-conflict', '同一复制单位的两个姐妹不能去同一子格。', details);
      }
      if (r.placements[id] === target) return ok(state);
    }
    const updated = { ...r.placements };
    if (target === null) delete updated[id];
    else updated[id] = target;
    const placements = freeze(updated);
    return state.phase === 'division-i'
      ? ok(build(state.n, 'division-i', placements))
      : ok(build(state.n, 'division-ii', state.roundOne, placements));
  }

  function missing(r) {
    return freeze(r.units.filter((u) => !has(r.placements, u.id)).map((u) => u.id));
  }

  function commit(state) {
    if (!isState(state)) return badState(state);
    const r = rules(state);
    if (!r) return fail(state, 'wrong-phase', '只有完成本轮放置后才能应用分配。');
    const remainingIds = missing(r);
    if (remainingIds.length) {
      const title = state.phase === 'division-i' ? '连接的复制单位' : '姐妹染色单体';
      return fail(state, 'incomplete-round', '还有 ' + remainingIds.length + ' 个' + title + '没有安放。', {
        remaining: remainingIds.length, remainingIds
      });
    }
    return state.phase === 'division-i'
      ? ok(build(state.n, 'division-ii', state.roundOne))
      : ok(build(state.n, 'complete', state.roundOne, state.roundTwo));
  }

  // Rehearse only the second split of the same confirmed first split.
  // No new replication or reassignment of the homologs occurs.
  function repeatSecond(state) {
    if (!isState(state)) return badState(state);
    if (state.phase !== 'complete')
      return fail(state, 'wrong-phase', '先完整确认第二轮，再重做这一次分裂。');
    return ok(build(state.n, 'division-ii', state.roundOne));
  }

  function cell(id, unitIds, copiesPerChromosome) {
    return freeze({
      id, unitIds: freeze(unitIds),
      chromosomeCount: unitIds.length, chromatidCount: unitIds.length * copiesPerChromosome
    });
  }

  function model(state) {
    if (!isState(state)) return badState(state);
    if (projections.has(state)) return projections.get(state);
    const { n, phase, roundOne, roundTwo } = state;
    const catalog = catalogs[n];
    const r = rules(state);
    const early = phase === 'before-copy' || phase === 'division-i';
    let stableCells;
    if (early) {
      stableCells = [cell('center', catalog.chromosomes.map((u) => u.id), phase === 'before-copy' ? 1 : 2)];
    } else if (phase === 'division-ii') {
      stableCells = firstTargets.map(({ id }) =>
        cell(id, catalog.chromosomes.filter((u) => roundOne[u.id] === id).map((u) => u.id), 2));
    } else {
      stableCells = secondTargets.map(({ id }) =>
        cell(id, catalog.chromatids.filter((u) => roundTwo[u.id] === id).map((u) => u.id), 1));
    }

    const units = freeze((early ? catalog.chromosomes : catalog.chromatids).map((unit) => {
      const source = early ? 'center' : roundOne[unit.parentId];
      const placements = early ? roundOne : roundTwo;
      const target = has(placements, unit.id) ? placements[unit.id] : null;
      return freeze({
        ...unit, source, target, location: target ?? source, interactive: r !== null,
        kind: phase === 'division-ii' ? 'chromatid' : 'chromosome',
        copies: phase === 'division-i' ? 2 : 1
      });
    }));

    const targets = r ? freeze(r.targets.map((slot) => freeze({
      ...slot, assignedCount: units.filter((u) => u.target === slot.id).length, capacity: n
    }))) : emptyList;
    const remainingIds = r ? missing(r) : emptyList;
    const totals = freeze(stableCells.reduce((sum, actual) => ({
      chromosomeCount: sum.chromosomeCount + actual.chromosomeCount,
      chromatidCount: sum.chromatidCount + actual.chromatidCount
    }), { chromosomeCount: 0, chromatidCount: 0 }));
    const projection = freeze({
      ok: true, n, phase, units, targets, stableCells: freeze(stableCells), totals,
      remaining: remainingIds.length, remainingIds, canCommit: r !== null && remainingIds.length === 0
    });
    projections.set(state, projection);
    return projection;
  }

  return freeze({ phases, initial, copy, assign, commit, repeatSecond, model });
});
