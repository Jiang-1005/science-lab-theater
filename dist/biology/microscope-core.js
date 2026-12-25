/* 普通复合显微镜 · 同轴换镜、平面标本、无附加变倍镜。
 * 载物台和标本坐标均以 µm 计，向右、向上为正；调焦零点为本教具自定义基准。
 * 视野数与视野直径：https://www.microscopyu.com/microscopy-basics/field-of-view
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof define === 'function' && define.amd) define([], () => core);
  if (root) root.MicroscopeCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function microscopeFactory() {
  'use strict';

  const ocular = 10, fieldNumberMm = 18;
  const defaults = Object.freeze({ objective: 4, x: 0, y: 0, z: 0, light: 75 });
  const limits = Object.freeze({ x: 2400, y: 1700, z: 200, light: 100 });
  // One mounted specimen in scene units, shared by the stained object and
  // the ocular raster. The surrounding slide is clear glass, not more cells.
  // The stage/lens outlines are teaching models, not a calibrated ruler.
  const mount = Object.freeze({ scenePerUm:.000225, widthScene:1.41, depthScene:1.002, edgeUm:14 });

  // 为练习调焦设定的焦面偏移与容差，并非实物校准值。实际景深还受数值孔径等影响。
  // https://www.microscopyu.com/microscopy-basics/depth-of-field-and-depth-of-focus
  const profiles = Object.freeze({
    4: Object.freeze({ focusTarget: 0, focusTolerance: 10 }),
    10: Object.freeze({ focusTarget: 15, focusTolerance: 4 }),
    40: Object.freeze({ focusTarget: 32, focusTolerance: 1 })
  });

  function read(value, fallback, min = -Infinity, max = Infinity) {
    const n = typeof value === 'string' && value.trim() ? Number(value) : value;
    return Number.isFinite(n) ? (Math.min(max, Math.max(min, n)) || 0) : fallback;
  }

  function solve(input) {
    const raw = input || {};
    const candidate = read(raw.objective, defaults.objective);
    const objective = Object.prototype.hasOwnProperty.call(profiles, candidate) ? candidate : defaults.objective;
    const x = read(raw.x, defaults.x, -limits.x, limits.x);
    const y = read(raw.y, defaults.y, -limits.y, limits.y);
    const z = read(raw.z, defaults.z, -limits.z, limits.z);
    const light = read(raw.light, defaults.light, 0, limits.light);
    const magnification = objective * ocular;
    // FN 指中间像面的直径。换算物方直径时只除以物镜倍率，不再除以目镜倍率。
    const fovUm = fieldNumberMm * 1000 / objective;
    // 光轴固定；标本点 (sx,sy) 移台后位于 (sx+x,sy+y)，轴心对应两者都为零。
    const fieldX = 0 - x, fieldY = 0 - y;
    const { focusTarget, focusTolerance } = profiles[objective];
    const focusError = z - focusTarget;
    const sharp = Math.abs(focusError) <= focusTolerance;

    // 几何离焦斑近焦时随轴向偏差线性增大。用高斯 σ / 目镜画面直径近似表现，
    // 每偏一档容差约 0.15%，远焦平滑压至 7% 以内；不是实测点扩散函数。
    // 亮度不参与合焦判定；零照明时应由绘制层遮黑，而非改变焦面。
    const sigma = 0.0015 * (Math.abs(focusError) / focusTolerance);
    const blurRatio = sigma / Math.hypot(1, sigma / 0.07);
    return { objective, x, y, z, light, magnification, fovUm, fieldX, fieldY,
      focusTarget, focusTolerance, focusError, sharp, blurRatio };
  }

  // q 为 solve 的输出。画布右、下为正，dx、dy 相对目镜圆心，默认以直径为单位。
  // 实物的右、上成像到左、下。保留圆外坐标，便于裁剪跨越视野边界的标本。
  function valid(q, a, b, diameter) {
    return q && Number.isFinite(q.fieldX) && Number.isFinite(q.fieldY) &&
      Number.isFinite(q.fovUm) && q.fovUm > 0 && Number.isFinite(a) && Number.isFinite(b) &&
      Number.isFinite(diameter) && diameter > 0;
  }
  function toOcular(q, sx, sy, diameter = 1) {
    if (!valid(q, sx, sy, diameter)) return null;
    const dx = (q.fieldX - sx) / q.fovUm * diameter;
    const dy = (sy - q.fieldY) / q.fovUm * diameter;
    return Number.isFinite(dx) && Number.isFinite(dy) ? { dx, dy } : null;
  }
  function fromOcular(q, dx, dy, diameter = 1) {
    if (!valid(q, dx, dy, diameter)) return null;
    const sx = q.fieldX - dx / diameter * q.fovUm;
    const sy = q.fieldY + dy / diameter * q.fovUm;
    return Number.isFinite(sx) && Number.isFinite(sy) ? { sx, sy } : null;
  }

  return Object.freeze({ solve, toOcular, fromOcular, defaults, limits, profiles, ocular, fieldNumberMm, mount });
});
