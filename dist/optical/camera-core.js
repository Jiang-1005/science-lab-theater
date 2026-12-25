/* 简易照相机 · 理想薄透镜、几何近轴模型；所有长度均为 cm。
 * 物体在 −u，镜头固定在 0，感光面可沿 +x 滑动至 s。像面 v 不由 s 决定。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (root) root.CameraCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function cameraFactory() {
  'use strict';

  const defaults = Object.freeze({ u: 30, s: 7.5 });
  const f = 6, uMin = 3, uMax = 36, sMin = 6, sMax = 17;
  const aperture = 1.3, screenHalf = 3.6; // 入瞳半径、感光面半高。
  const focusTolerance = 0.05; // 半个 0.1 cm 刻度，不是镜头的景深。
  const nearestU = f * sMax / (sMax - f);
  const roundoff = 8 * Number.EPSILON * sMax;

  function read(x, fallback, min, max) {
    const n = typeof x === 'string' && x.trim() ? Number(x) : x;
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function solve(input) {
    const raw = input || {};
    const u = read(raw.u, defaults.u, uMin, uMax);
    const s = read(raw.s, defaults.s, sMin, sMax);
    const gap = u - f;
    const kind = gap === 0 ? 'parallel' : gap > 0 ? 'real' : 'virtual';
    const v = gap === 0 ? null : f * u / gap;
    const m = gap === 0 ? null : -f / gap;

    // 实像总在焦点以外 (v > f = sMin)；v ≤ sMax 等价于 u ≥ nearestU。
    // 先判断行程，再考虑读数公差，不能把超出机身的像判成合焦。
    const reach = kind !== 'real' ? kind : u >= nearestU ? 'in-range' : 'out-of-range';
    const focus = reach === 'in-range' && Math.abs(s - v) <= focusTolerance + roundoff;

    // 高度 h 的物点发出的光若穿过镜面高度 p，在感光面上落到
    // y = -h·s/u + p·(1 + s/u − s/f)。圆形入瞳映成弥散圆。
    // 其中心与半径对三种物距都有限；不要把虚像放大率 m 用来绘制感光面。
    const projectionScale = -s / u;
    const blurRadius = s === v ? 0 : aperture * Math.abs(1 + s / u - s / f);
    return { u, s, f, v, m, kind, reach, focus, blurRadius, projectionScale };
  }

  return Object.freeze({
    solve, defaults, f, uMin, uMax, sMin, sMax, aperture, screenHalf, focusTolerance
  });
});
