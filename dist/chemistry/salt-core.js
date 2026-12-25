/* 配制并稀释盐水。质量单位 g；fraction 为质量分数，显示百分数时才乘 100。
 * 假设盐全部溶解、搅拌均匀、无蒸发损耗。1 : 5 是课堂配方边界，不是饱和点。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof define === 'function' && define.amd) define([], () => core);
  if (root) root.SaltCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function saltFactory() {
  'use strict';

  const defaults = Object.freeze({ salt: 10, water: 90 });
  const limits = Object.freeze({ saltMax: 20, waterMax: 180, ratioMax: 1 / 5 });
  const grams = value => Number.isFinite(value) && value >= 0;
  // 仅容纳十进制输入和连续分液带来的二进制舍入误差，不拿显示精度判定倒空。
  const same = (a, b) => a === b || (grams(a) && grams(b) &&
    Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(a, b));

  // 称量与配制分开：可以称空杯、干盐或水，称量本身不等于已得到溶液。
  function measure(salt, water) {
    if (!grams(salt) || !grams(water)) return null;
    salt = salt || 0; // 归一化 -0
    water = water || 0;
    const mass = salt + water;
    if (!Number.isFinite(mass)) return null;
    return Object.freeze({ salt, water, mass, fraction: mass === 0 ? null : salt / mass });
  }

  function inRange(q) {
    const max = q.water * limits.ratioMax;
    return q.water > 0 && (q.salt <= max || same(q.salt, max));
  }

  function prepare(salt, water) {
    const q = measure(salt, water);
    return q && q.salt <= limits.saltMax && q.water <= limits.waterMax && inRange(q)
      ? q : null;
  }

  // 后续操作只依赖两种质量；总质量和质量分数如有传入，必须与它们一致。
  // 配制时的称量上限并非杯子容量，加水后允许超过称量上限。
  function readCup(sol) {
    if (!sol || typeof sol !== 'object') return null;
    const q = measure(sol.salt, sol.water);
    if (!q || (q.mass > 0 && !inRange(q))) return null;
    if ('mass' in sol && !same(sol.mass, q.mass)) return null;
    if ('fraction' in sol && !same(sol.fraction, q.fraction)) return null;
    return q;
  }

  function split(sol) {
    const q = readCup(sol);
    if (!q || !q.mass) return null;
    const salt = q.salt / 2, water = q.water / 2;
    if (salt * 2 !== q.salt || water * 2 !== q.water) return null;
    return Object.freeze({ a: measure(salt, water), b: measure(salt, water) });
  }

  function addWater(sol, amount) {
    const q = readCup(sol);
    if (!q || !grams(amount)) return null;
    const water = q.water + amount;
    if (amount > 0 && water === q.water) return null;
    return measure(q.salt, water);
  }

  // 倒出的是均匀溶液，盐、水均按相同比例减少。返回值是杯中剩余量。
  function decant(sol, amount) {
    const q = readCup(sol);
    if (!q || !grams(amount)) return null;
    if (amount === 0) return q;
    if (same(amount, q.mass)) return measure(0, 0);
    if (amount > q.mass) return null;
    // 先扣总质量，再由质量分数分配。若两种组分各自连乘留存比例，
    // 反复倒出 0.25 g 后会在最后一次留下“有浓度的空杯”或假报超量。
    const remaining = q.mass - amount;
    const salt = remaining * q.fraction, water = remaining - salt;
    if (remaining === q.mass || (q.salt > 0 && !salt) || !water) return null;
    return measure(salt, water);
  }

  return Object.freeze({ defaults, limits, measure, prepare, split, addWater, decant });
});
