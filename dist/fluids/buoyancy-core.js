/* 测力计悬挂长方体，逐次静止后读数。长度 cm、面积 cm²、体积 cm³、质量 g、
 * 液体密度 kg/m³、力 N。忽略细线排液、空气浮力、表面张力与液面波动。
 * 换液体时保持初始体积不变；1120 是对照液密度，不代表具体溶液配方。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof define === 'function' && define.amd) define([], () => core);
  if (root) root.BuoyancyCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function buoyancyFactory() {
  'use strict';

  const g = 9.8, blockArea = 4 * 5, blockHeight = 4, tankArea = 12 * 12, initialWaterline = 8;
  const defaults = Object.freeze({ bottom: 10, mass: 160, density: 1000 });
  const limits = Object.freeze({
    bottomMin: 3, bottomMax: 12, massMin: 160, massMax: 240, densityMin: 1000, densityMax: 1120
  });

  // 部分浸入时 h = 液面高度 − 物块底高，且 水槽底面积 × 液面升幅 = 物块底面积 × h。
  // 因此物块每下降 1 cm，浸入高度增加约 1.161 cm，不能沿用初始液面。
  const freeFraction = 1 - blockArea / tankArea;
  const halfBottom = initialWaterline - blockHeight / 2 * freeFraction;
  const fullBottom = initialWaterline - blockHeight * freeFraction;

  function read(value, fallback, min, max) {
    const n = typeof value === 'string' && value.trim() ? Number(value) : value;
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function solve(input) {
    const raw = input || {};
    const bottom = read(raw.bottom, defaults.bottom, limits.bottomMin, limits.bottomMax);
    const mass = read(raw.mass, defaults.mass, limits.massMin, limits.massMax);
    const density = read(raw.density, defaults.density, limits.densityMin, limits.densityMax);
    const mode = bottom >= initialWaterline ? 'air' : bottom <= fullBottom ? 'submerged' : 'partial';
    const immersed = mode === 'air' ? 0 : mode === 'submerged' ? blockHeight :
      (initialWaterline - bottom) / freeFraction;
    const volume = blockArea * immersed;
    const waterline = initialWaterline + volume / tankArea;
    const weight = mass * g / 1000;
    const buoyancy = density * g * volume / 1e6;
    // 全行程悬空；最大排液质量 89.6 g < 最小物块质量 160 g，细线始终受拉。
    const tension = weight - buoyancy;
    return { bottom, mass, density, immersed, volume, waterline, weight, buoyancy, tension, mode };
  }

  return Object.freeze({ solve, defaults, limits, g, blockArea, blockHeight, tankArea,
    initialWaterline, halfBottom, fullBottom });
});
