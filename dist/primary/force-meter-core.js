/* 小学科学：先调零，再测力。理想静态弹簧、同一量程内位移与力成正比。
 * 内部以整数 mN 判断量程，公共力值单位 N；质量仅以 g 给出，g = 9.8 N/kg。
 * 此处「已调零」只指空载对准零刻度，不是对实体仪器的全量程标定。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof define === 'function' && define.amd) define([], () => core);
  if (root) root.ForceMeterCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function createCore() {
  'use strict';
  const g = 9.8;
  const N = mN => mN / 1000;
  const trimMinTick = -4, trimMaxTick = 2, readStepMn = 100;
  const own = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
  const boundedSpec = (max, division, zeroTicks) => Object.freeze({max, division, zeroTicks});
  const sensors = Object.freeze({
    two: boundedSpec(2000, 100, 2),
    five: boundedSpec(5000, 200, 2)
  });
  const meters = Object.freeze(Object.fromEntries(Object.entries(sensors).map(([id, s]) => {
    return [id, Object.freeze({
      id, max:N(s.max), division:N(s.division), zeroError:N(s.zeroTicks * s.division),
      trimMin:N(trimMinTick * s.division), trimMax:N(trimMaxTick * s.division),
      trimStep:N(s.division), readStep:N(readStepMn)
    })];
  })));

  // A hanging mass and a reference load specified in newtons are different inputs.
  const massLoad = grams => [grams + ' g 挂件', grams, Math.round(grams * g)];
  const presetLoads = Object.freeze({
    empty: ['空载', null, 0],
    mass100: massLoad(100),
    mass120: massLoad(120),
    mass200: massLoad(200),
    mass300: massLoad(300),
    force1_2: ['1.20 N 对照件', null, 1200],
    force2: ['2.00 N 对照件', null, 2000],
    force2_01: ['2.01 N 边界对照件', null, 2010],
    force2_1: ['2.10 N 对照件', null, 2100],
    force5: ['5.00 N 对照件', null, 5000],
    force5_01: ['5.01 N 边界对照件', null, 5010]
  });
  const loads = Object.freeze(Object.fromEntries(Object.entries(presetLoads).map(([id, a]) => {
    return [id, Object.freeze({id, name:a[0], mass:a[1], force:N(a[2]), kind:id === 'empty'
      ? 'empty' : a[1] === null ? 'reference' : 'mass'})];
  })));

  // Only this reducer can produce a trusted state. Copying a shown value into a
  // new object cannot retroactively certify zero-setting while the hook is loaded.
  const authentic = new WeakSet();
  function stateOf(meter, load, trimTicks) {
    const s = Object.freeze({meter, load, trimTicks:Object.freeze(trimTicks)});
    authentic.add(s);
    return s;
  }
  function initial() {
    return stateOf('two', 'empty', {two:0, five:0});
  }

  function detent(value, step) {
    const n = typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())
      ? Number(value) : value;
    if (!Number.isFinite(n)) return null;
    const ticks = n / N(step), integer = Math.round(ticks);
    // Only ordinary binary decimal error is tolerated; 0.001 N is not a valid detent.
    if (integer < trimMinTick || integer > trimMaxTick ||
        Math.abs(ticks - integer) > 16 * Number.EPSILON) return null;
    return integer || 0;
  }

  function step(raw, action) {
    const s = authentic.has(raw) ? raw : initial();
    const a = action || {};
    switch (a.type) {
      case 'reset':
        return initial();
      case 'meter':
        return s.load === 'empty' && own(meters, a.value) && a.value !== s.meter
          ? stateOf(a.value, s.load, s.trimTicks) : s;
      case 'load':
        return own(loads, a.value) && a.value !== s.load
          ? stateOf(s.meter, a.value, s.trimTicks) : s;
      case 'trim': {
        if (s.load !== 'empty') return s;
        const tick = detent(a.value, sensors[s.meter].division);
        return tick !== null && tick !== s.trimTicks[s.meter]
          ? stateOf(s.meter, s.load, {...s.trimTicks, [s.meter]:tick}) : s;
      }
      default:
        return s;
    }
  }

  function solve(raw) {
    const s = authentic.has(raw) ? raw : initial();
    const m = sensors[s.meter], meta = meters[s.meter], item = loads[s.load];
    const forceMn = presetLoads[s.load][2], trimMn = s.trimTicks[s.meter] * m.division;
    const zeroMn = m.zeroTicks * m.division + trimMn;
    const loaded = s.load !== 'empty'; // includes proposed, rejected overloads
    const overload = forceMn > m.max;
    const attached = loaded && !overload;
    const calibrated = zeroMn === 0;
    const needleMn = overload ? null : forceMn + zeroMn;
    // A correct load can exceed the printed graduations when the zero is wrong.
    // It did not become a mechanically excessive load, so retain its pointer.
    const offScale = needleMn !== null && (needleMn < 0 || needleMn > m.max);
    const mode = overload ? 'overload' : offScale ? 'offscale' : !calibrated ? 'uncalibrated' :
      attached ? 'ready' : 'empty';

    return Object.freeze({
      meter:s.meter, load:s.load, loadName:item.name, mass:item.mass, trim:N(trimMn),
      max:meta.max, division:meta.division, trimMin:meta.trimMin, trimMax:meta.trimMax,
      trimStep:meta.trimStep, readStep:meta.readStep, zeroError:meta.zeroError, zeroOffset:N(zeroMn),
      force:N(forceMn), needle:needleMn === null ? null : N(needleMn),
      estimate:needleMn === null || offScale ? null : N(Math.round(needleMn / readStepMn) * readStepMn),
      loaded, attached, calibrated, overload, offScale, recordable:mode === 'ready',
      atLimit:forceMn === m.max, mode
    });
  }

  return Object.freeze({g, meters, loads, initial, step, solve});
});
