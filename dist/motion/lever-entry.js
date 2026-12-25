/* Form submission and drag input stay distinct; LeverCore remains the sole physics engine. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory(require('./lever-core.js'));
  else if (typeof define === 'function' && define.amd) define(['./lever-core'], factory);
  else root.LeverEntry = factory(root.LeverCore);
})(typeof globalThis === 'object' ? globalThis : this, function (Core) {
  'use strict';

  if (!Core || typeof Core.solve !== 'function') throw new Error('Load LeverCore before LeverEntry.');
  const freeze = Object.freeze;
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const fields = freeze(['g', 'aMass', 'aPosition', 'bMass', 'bPosition', 'cEnabled', 'cMass', 'cPosition']);
  const fieldMap = freeze({
    g: 'g',
    'loads.a': 'aMass',
    'loads.b': 'bMass',
    'loads.c': 'cEnabled',
    'loads.a.mass': 'aMass',
    'loads.a.position': 'aPosition',
    'loads.b.mass': 'bMass',
    'loads.b.position': 'bPosition',
    'loads.c.mass': 'cMass',
    'loads.c.position': 'cPosition'
  });
  const ids = freeze(['a', 'b', 'c']);
  const defaultSolution = Core.solve();
  const replacements = freeze({ '＋': '+', '－': '-', '−': '-', '﹣': '-', '．': '.', 'ｅ': 'e', 'Ｅ': 'E' });

  // Convert glyphs, not numbers: no thousands separators, no scientific rounding,
  // and no broad Unicode compatibility folding (e.g. ② is not a signed digit).
  function normalizeNumber(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : null;
    if (typeof raw !== 'string' || raw.length > 128) return null;
    return raw.trim().replace(/[０-９＋－−﹣．ｅＥ]/g, (char) =>
      has(replacements, char) ? replacements[char] : String.fromCharCode(char.charCodeAt(0) - 0xFEE0));
  }

  function validInputLoad(load) {
    return record(load) && typeof load.mass === 'string' && typeof load.position === 'string';
  }

  function validSnapshot(solution) {
    if (!solution || solution.ok !== true || !record(solution.paramsExact)) return false;
    const { g, loads } = solution.paramsExact;
    return typeof g === 'string' && record(loads) && validInputLoad(loads.a) && validInputLoad(loads.b) &&
      (loads.c === null || validInputLoad(loads.c));
  }

  // An editable form is a detached copy. Returning it does not edit a live snapshot.
  function draft(solution = defaultSolution) {
    if (!validSnapshot(solution)) return null;
    const { g, loads: { a, b, c } } = solution.paramsExact;
    return {
      g,
      aMass: a.mass,
      aPosition: a.position,
      bMass: b.mass,
      bPosition: b.position,
      cEnabled: c !== null,
      cMass: c === null ? String(Core.optionalLoad.mass) : c.mass,
      cPosition: c === null ? String(Core.optionalLoad.position) : c.position
    };
  }

  const fail = (solution, field, code, message, extra = {}) => freeze({
    ok: false, solution: validSnapshot(solution) ? solution : null, field, code, message, ...extra
  });
  const fromCore = (solution, result, extra) =>
    fail(solution, fieldMap[result.field] || result.field, result.code, result.message, { coreField: result.field, ...extra });
  function sameParameters(a, b) {
    const x = a.paramsExact, y = b.paramsExact;
    return x.g === y.g && ids.every((id) => {
      const p = x.loads[id], q = y.loads[id];
      return p === null || q === null ? p === q : p.mass === q.mass && p.position === q.position;
    });
  }
  const success = (previous, next, extra = {}) =>
    freeze({ ok: true, solution: sameParameters(previous, next) ? previous : next, ...extra });

  // App calls this explicitly on Apply. Reject the full proposed form atomically.
  function apply(solution, changes = {}) {
    const current = draft(solution);
    if (!validSnapshot(solution) || current === null) {
      return fail(solution, 'solution', 'invalid-solution', '请先打开一个有效的杠杆模型。');
    }
    if (!record(changes)) return fail(solution, 'draft', 'invalid-draft', '请填写要应用的杠杆参数。');
    for (const key of Object.keys(changes)) {
      if (!fields.includes(key)) return fail(solution, key, 'invalid-field', '没有这项表单参数。');
    }
    const values = { ...current, ...changes };
    if (typeof values.cEnabled !== 'boolean') {
      return fail(solution, 'cEnabled', 'invalid-toggle', '请明确启用或关闭砝码 C。');
    }
    const raw = (field) => normalizeNumber(values[field]);
    const next = Core.solve({
      g: raw('g'),
      loads: {
        a: { mass: raw('aMass'), position: raw('aPosition') },
        b: { mass: raw('bMass'), position: raw('bPosition') },
        c: values.cEnabled ? { mass: raw('cMass'), position: raw('cPosition') } : null
      }
    });
    return next.ok ? success(solution, next) : fromCore(solution, next);
  }

  // Pointer geometry provides a number in cm, not an input box literal.
  // The rail restricts drag reach; text input never silently clamps.
  function move(solution, id, signedCm) {
    const notClamped = { clamped: false };
    if (!validSnapshot(solution)) return fail(solution, 'solution', 'invalid-solution', '请先打开一个有效的杠杆模型。', notClamped);
    if (!ids.includes(id)) return fail(solution, 'id', 'invalid-load-id', '只有 A、B、C 的挂点可以移动。', notClamped);
    const positionField = id + 'Position';
    const oldLoad = solution.paramsExact.loads[id];
    if (oldLoad === null) return fail(solution, positionField, 'disabled-load', '请先启用这个砝码，再移动挂点。', notClamped);
    if (typeof signedCm !== 'number' || !Number.isFinite(signedCm)) {
      return fail(solution, positionField, 'invalid-drag-position', '拖动必须提供有限的厘米坐标。', notClamped);
    }
    const [min, max] = Core.limits.position;
    const position = Math.max(min, Math.min(max, signedCm));
    const dragStatus = { clamped: position !== signedCm };
    const exact = solution.paramsExact;
    const modeled = Core.solve({
      g: exact.g,
      loads: { ...exact.loads, [id]: { ...oldLoad, position: String(position) } }
    });
    return modeled.ok ? success(solution, modeled, dragStatus) : fromCore(solution, modeled, dragStatus);
  }

  return freeze({ fields, normalizeNumber, draft, apply, move });
});
